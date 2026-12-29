import test from 'node:test'
import assert from 'node:assert/strict'
import scan from '../api/ai/ats-scan.js'
import quiz from '../api/ai/generate-assessment.js'
import grade from '../api/ai/grade-assessment.js'
import copilot from '../api/ai/copilot.js'
import {validateScan,validateQuiz} from '../server/validation.js'

const actor='10000000-0000-4000-8000-000000000001'
const job='10000000-0000-4000-8000-000000000002'
const input={resume_text:'A student with two years of practical JavaScript project experience.',job_description:'Build a JavaScript website.'}
const report={score:85,matched_skills:['JS'],missing_skills:['SQL'],summary:'Good JavaScript coverage',improvement_tips:['Include a database example.']}
const questions=Array.from({length:5},(_,i)=>({question:'Which item is number '+i+'?',options:['a','b','c','d'],answer:i%4}))
const json=data=>new Response(JSON.stringify(data),{status:200})
const model=data=>json({choices:[{message:{content:JSON.stringify(data)}}]})
Object.assign(process.env,{VITE_SUPABASE_URL:'https://test.invalid',VITE_SUPABASE_ANON_KEY:'public',GROQ_API_KEY:'a',OPENROUTER_API_KEY:'b',SUPABASE_SERVICE_ROLE_KEY:'server'})
async function request(handler,body,headers={},method='POST'){
  const res={setHeader(){},status(code){this.code=code;return this},json(payload){this.body=payload}}
  await handler({body,method,headers:{authorization:'Bearer token','content-type':'application/json',...headers}},res)
  return res
}
function mock(t,respond,profile={role:'student'},allowed=true){
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url.endsWith('/auth/v1/user'))return json({id:actor})
    if(url.includes('/profiles?'))return json([{id:actor,...profile}])
    if(url.endsWith('ai_budget'))return json(allowed)
    if(url.includes('/opportunities?'))return json([{id:job,title:'Engineer',required_skills:['SQL'],deadline:'2099-01-01'}])
    if(url.includes('/assessments?'))return json([])
    return respond(url,JSON.parse(options.body))
  })
}
test('Reject invalid method, missing session and oversized input',async()=>{
  assert.equal((await request(scan,input,{},'GET')).code,405)
  assert.equal((await request(scan,input,{authorization:''})).code,401)
  assert.equal((await request(scan,{text:'x'.repeat(161000)})).code,413)
})
test('Reject invalid provider schemas',()=>{
  assert.throws(()=>validateScan({...report,score:101}))
  assert.throws(()=>validateQuiz({questions:questions.slice(0,4)},5))
})
test('Malformed primary response triggers fallback and strips extra fields',async t=>{
  const hosts=[]
  mock(t,url=>{hosts.push(new URL(url).hostname);return model(hosts.length===1?{score:111}:{...report,junk:1})})
  const r=await request(scan,input)
  assert.equal(r.code,200)
  assert.deepEqual(r.body,report)
  assert.deepEqual(hosts,['api.groq.com','openrouter.ai'])
})
test('Provider failures return a safe error without upstream details',async t=>{
  mock(t,()=>new Response('private message',{status:500}))
  const r=await request(scan,input)
  assert.equal(r.code,502)
  assert(!r.body.error.includes('private'))
})
test('Pending faculty cannot access AI',async t=>{
  mock(t,()=>{}, {role:'faculty',verified:false})
  assert.equal((await request(copilot,{message:'Hi'})).code,403)
})
test('Rate limit blocks inference',async t=>{
  mock(t,()=>{throw Error()},undefined,false)
  assert.equal((await request(scan,input)).code,429)
})
test('Role comes from authenticated profile',async t=>{
  let prompt
  mock(t,(_,body)=>{prompt=body.messages[0].content;return model({reply:'Hello'})})
  assert.equal((await request(copilot,{role:'admin',message:'Hello'})).code,200)
  assert.match(prompt,/Coach a student/)
})
test('Quiz key is submitted separately and never returned to client',async t=>{
  let saved
  mock(t,(url,data)=>{
    if(url.endsWith('save_assessment')){saved=data;return json(job)}
    return model({questions})
  })
  const response=await request(quiz,{opportunity_id:job})
  assert.equal(response.code,200)
  assert.equal(response.body.questions.length,5)
  assert.ok(!JSON.stringify(response.body).includes('answer'))
  assert.equal(saved.actor,actor)
  assert.deepEqual(saved.answers,[0,1,2,3,0])
})
test('Server selects student and ignores client scores when grading',async t=>{
  let saved
  mock(t,(_,body)=>{saved=body;return json(60)})
  const r=await request(grade,{id:job,actor:job,score:100,answers:[0,0,2,0,1]})
  assert.equal(r.body.score,60)
  assert.equal(saved.actor,actor)
  assert.ok(!('score' in saved))
})
test('Application refuses unverified profile even with score supplied',async t=>{
  mock(t,()=>model(report))
  assert.equal((await request(scan,{...input,opportunity_id:job,score:100,submit:true})).code,422)
})
test('Submission reads the stored resume even if the client sends practice text',async t=>{
  const path=actor+'/10000000-0000-4000-8000-000000000003.pdf'
  let storageRead=false
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url.endsWith('/auth/v1/user'))return json({id:actor})
    if(url.includes('/profiles?'))return json([{role:'student',verified:true,resume_url:path,cgpa:8}])
    if(url.endsWith('ai_budget'))return json(true)
    if(url.includes('/opportunities?'))return json([{id:job,min_cgpa:7,deadline:'2099-01-01'}])
    if(url.endsWith('/storage/v1/object/authenticated/resumes/'+path)){
      storageRead=options.headers.Authorization==='Bearer token'
      return new Response('Invalid PDF')
    }
    throw Error('Unexpected request')
  })
  const r=await request(scan,{...input,opportunity_id:job,submit:true,ats_score:100})
  assert(storageRead)
  assert.equal(r.code,422)
})
test('A recruiter cannot request a student quiz',async t=>{
  mock(t,()=>{}, {role:'recruiter',verified:true})
  assert.equal((await request(quiz,{opportunity_id:job})).code,403)
})
test('A rejected access token stops before loading profiles',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async url=>{calls.push(url);return new Response(null,{status:401})})
  assert.equal((await request(scan,input)).code,401)
  assert.deepEqual(calls,['https://test.invalid/auth/v1/user'])
})
