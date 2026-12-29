import test from 'node:test'
import assert from 'node:assert/strict'
import {csv,ranking,cohort,overlap} from '../src/lib/metrics.js'
import {snapshot,mutate,simulate} from '../src/lib/demo.js'
import {checkFile} from '../src/lib/resume.js'

test('Skill names ignore case, duplicates and whitespace',()=>{
  assert.deepEqual(csv('React, Java,react, ,JAVA'),['react','JAVA'])
  assert.deepEqual(overlap([' REACT ','JavaScript'],['React','Java']),{matched:['React'],missing:['Java'],percent:50})
})
test('Ranking weights and absent scores',()=>{
  assert.deepEqual(ranking({ats_score:80},{skills:['SQL']},{required_skills:['sql','CSS']}),{fit:50,rank:68})
  assert.equal(ranking({ats_score:null},{skills:[]},{required_skills:[]}).rank,0)
})
test('Only distinct students count toward placement and only live jobs count toward gaps',()=>{
  const result=cohort({profiles:[{role:'student',id:'s',skills:['SQL']}],assessments:[],
    applications:[{status:'placed',student_id:'s'},{status:'placed',student_id:'s'},{status:'placed',student_id:'unrelated'}],
    opportunities:[{deadline:'2001-01-01',status:'open',required_skills:['Git']},{deadline:'2099-01-01',status:'open',required_skills:['sql']}]})
  assert.equal(result.placed,1)
  assert.deepEqual(result.demand,[{name:'sql',coverage:1,jobs:1}])
})
test('Local PDF screening rejects renamed and oversized files',async()=>{
  await checkFile(new File(['%PDF-1.5'],'test.pdf'))
  await assert.rejects(checkFile(new File(['invalid'],'test.pdf')))
  await assert.rejects(checkFile(new File(['%PDF-1.5',new Uint8Array(5242880)],'test.pdf')))
})
test('Demo workflow connects all four roles',()=>{
  mutate('reset',{},'student')
  const title='Data Assistant'
  mutate('post',{title,deadline:'2099-01-01',required_skills:['SQL','Power BI'],min_cgpa:6},'recruiter')
  const job=snapshot('admin').opportunities.find(o=>o.title===title)
  assert.equal(job.status,'pending')
  assert(!snapshot('student').opportunities.some(o=>o.id===job.id))
  mutate('moderate_job',{job_id:job.id,decision:'open'},'admin')
  assert(snapshot('student').opportunities.some(o=>o.id===job.id))
  simulate('ats-scan',{opportunity_id:job.id,submit:true},'student')
  const app=snapshot('recruiter').applications.find(a=>a.opportunity_id===job.id)
  assert.equal(app.ats_score,50)
  mutate('change_application',{app_id:app.id,decision:'shortlisted'},'recruiter')
  assert.equal(snapshot('student').applications[0].status,'shortlisted')
  assert(snapshot('faculty').applications.some(a=>a.id===app.id))
  mutate('change_application',{app_id:app.id,decision:'withdrawn'},'student')
  assert(!snapshot('recruiter').applications.some(a=>a.id===app.id))
  mutate('profile',{cgpa:9.5},'student')
  assert.equal(snapshot('student').me.verified,false)
  mutate('verify_profile',{target:'student',approved:true},'faculty')
  assert.equal(snapshot('student').me.verified,true)
})
test('Demo resumes quiz and tracks completed scores',()=>{
  const params={opportunity_id:'1',count:5}
  const quiz=simulate('generate-assessment',params,'student')
  assert.equal(simulate('generate-assessment',params,'student').id,quiz.id)
  assert.equal(simulate('grade-assessment',{id:quiz.id,answers:[0,1,2,3,0]},'student').score,100)
  assert(snapshot('student').assessments.find(q=>q.id===quiz.id).completed_at)
})
