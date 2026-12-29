import {csv,overlap,live} from './metrics.js'

const at=(d,h=11)=>{const t=new Date();t.setDate(t.getDate()+d);t.setHours(h,0,0,0);return t.toISOString()}
const studentSkills='React,JavaScript,HTML,CSS,Git,SQL,Python,Node.js,TypeScript,Figma'
const person=(id,full_name,role='student',department='Computer Science',verified=true,skills=studentSkills)=>({
  id,full_name,email:id+'@campus.example',role,department,verified,skills:role==='student'?csv(skills):[],
  resume_url:null,degree:role==='student'?'B.Tech':'',cgpa:role==='student'?8.4:null,graduation_year:role==='student'?2030:null
})
const job=(id,company,title,location,pay,skills,type='Internship',recruiter_id='recruiter',status='open')=>({
  id,title,company,type,recruiter_id,status,location,compensation:pay,required_skills:csv(skills),
  description:'Join the '+company+' team to work on real product challenges. Collaborate with a mentor, build and test a small project using '+skills.split(',').slice(0,3).join(', ')+', and present the results to the team.',
  eligibility:'Undergraduate students with a relevant project or coursework.',min_cgpa:7,deadline:at(10+Number(id)).slice(0,10)
})
function seed(){
  const profiles=[person('student','Saksham V.'),person('recruiter','Naina Kapoor','recruiter','Talent acquisition'),
    person('faculty','Dr Meera Sharma','faculty'),person('admin','Arjun Desai','admin','Placement cell'),
    person('s2','Aditi Das','student','Computer Science',false,'CSS,React,JavaScript,SQL'),
    person('s3','Rohan Kumar','student','Computer Science',true,'React,Python,HTML,SQL,Git'),
    person('s4','Ananya Shah','student','Electronics',true,'C++,Python,SQL'),
    person('r2','Vikram Rai','recruiter','Engineering'),person('r3','Priya Roy','recruiter','Talent acquisition',false),
    person('f2','Dr Kabir Khan','faculty','Electronics',false)]
  const opportunities=[
    job('1','Google','Frontend Developer Intern','Bengaluru','₹80,000 / mo','React,JavaScript,HTML,CSS,Git,TypeScript,Testing'),
    job('2','Microsoft','Software Engineer Intern','Hyderabad','₹75,000 / mo','Python,SQL,Git,JavaScript,TypeScript,Azure','Internship','r2'),
    job('3','Spotify','Product Design Intern','Remote','₹45,000 / mo','Figma,CSS,HTML,Prototyping'),
    job('4','Amazon','Cloud Support Associate','Pune','₹12 LPA','Python,SQL,AWS','Placement','r2'),
    job('5','Adobe','UI Engineer','Noida','₹16 LPA','React,TypeScript,CSS,WebGL','Placement'),
    job('6','Stripe','Full Stack Developer','Remote','₹18 LPA','Node.js,React,SQL,Go','Placement'),
    job('7','Figma','Design Engineer Intern','Remote','₹55,000 / mo','React,Figma,CSS'),
    job('8','Netflix','Platform Intern','Mumbai','₹72,000 / mo','Node.js,Git,Python'),
    job('9','Microsoft','Data Analyst Intern','Noida','₹48,000 / mo','SQL,Python,Power BI'),
    job('10','Google','UX Research Intern','Bengaluru','₹64,000 / mo','Figma,Research'),
    job('11','Amazon','SDE Intern','Chennai','₹58,000 / mo','SQL,Java,Git'),
    job('12','Spotify','Backend Developer','Remote','₹15 LPA','Node.js,SQL,REST','Placement'),
    job('13','Stripe','Data Engineer','Remote','₹16 LPA','SQL,Python,Spark','Placement'),
    job('14','Adobe','Research Intern','Noida','₹50,000 / mo','Python,Pandas,Git'),
    job('15','Figma','Community Intern','Remote','₹32,000 / mo','Figma,Writing'),
    job('16','Netflix','QA Engineer','Remote','₹10 LPA','Python,QA','Placement'),
    job('17','Amazon','Operations Intern','Pune','₹34,000 / mo','SQL,Excel'),
    job('18','Adobe','Web Developer Intern','Remote','₹44,000 / mo','HTML,CSS,JavaScript','Internship','recruiter','pending')]
  const app=(n,status,student_id='student',ats_score=82,i=0)=>({id:student_id+n,student_id,opportunity_id:String(n),status,ats_score,
    interview_at:status==='interview'?at(i+1,14):null,created_at:at(-([1,3,5,8,10,13,16,19,21,24,26,29][i]??(i+1))),ai_feedback_json:{summary:'Strong project experience. Quantify results for the most relevant work.',improvement_tips:['Add a measurable outcome to a recent project.']}})
  const applications=['shortlisted','interview','applied','applied','shortlisted','applied','interview','shortlisted','applied','rejected','applied','applied'].map((s,i)=>app(i+6,s,'student',[92,86,89,80,83,77,85,73,78,81,70,74][i],i))
  applications.push(app(1,'applied','s3',87,3),app(1,'shortlisted','s4',76,4),app(3,'placed','s3',93,6),app(2,'applied','s4',72,8))
  const history=['UI Developer','UX Assistant','Web Engineer','Cloud Intern','Data Intern','Backend Intern','Design Intern','QA Analyst']
  history.forEach((title,i)=>{
    const j=job(String(i+19),['Adobe','Microsoft','Stripe','Google'][i%4],title,'Remote','₹48,000 / mo','React,Git','Internship','recruiter','closed')
    j.deadline=at(-27-i*3).slice(0,10)
    opportunities.push(j)
    applications.push(app(i+19,i%3===2?'withdrawn':'rejected','student',[76,82,79,68,77,73,71,75][i],31+i*3))
  })
  const drives=[{id:'d1',title:'Microsoft campus drive',venue:'Main auditorium',starts_at:at(3,10),details:'Bring a student ID and a copy of the resume.'},
    {id:'d2',title:'Portfolio review workshop',venue:'Innovation lab',starts_at:at(5,12),details:'Bring a project to present to a mentor.'}]
  const assessments=[{id:'q1',opportunity_id:'6',student_id:'student',score:80,completed_at:at(-1)},{id:'q2',opportunity_id:'8',student_id:'student',score:100,completed_at:at(-5)}]
  return {profiles,opportunities,applications,assessments,drives,bookmarks:['2','4','5','7','10'].map(opportunity_id=>({opportunity_id,student_id:'student'}))}
}
let db=seed()
const id=()=>crypto.randomUUID()
const lookup=(table,key)=>db[table].find(x=>x.id===key)
export function snapshot(role) {
  const me=lookup('profiles',role),admin=role==='admin',faculty=role==='faculty'
  const owns=jid=>lookup('opportunities',jid)?.recruiter_id===role
  const peer=sid=>lookup('profiles',sid)?.department===me.department
  const applications=db.applications.filter(a=>admin||a.student_id===role||faculty&&peer(a.student_id)||owns(a.opportunity_id)&&a.status!=='withdrawn')
  const profiles=db.profiles.filter(p=>admin||p===me||p.role==='student'&&(faculty&&peer(p.id)||applications.some(a=>a.student_id===p.id)))
  const opportunities=db.opportunities.filter(j=>admin||owns(j.id)||role!=='recruiter'&&live(j)||applications.some(a=>a.opportunity_id===j.id))
  const assessments=db.assessments.filter(a=>admin||a.student_id===role||faculty&&peer(a.student_id))
  return structuredClone({me,profiles,opportunities,applications,assessments,drives:db.drives,bookmarks:db.bookmarks.filter(b=>b.student_id===role)})
}
export function mutate(action,p,role) {
  if(action==='reset') db=seed()
  if(action==='bookmark'){
    const ix=db.bookmarks.findIndex(b=>b.opportunity_id===p.id)
    if(ix>=0)db.bookmarks.splice(ix,1)
    else db.bookmarks.push({student_id:role,opportunity_id:p.id})
  }
  if(action==='profile'){
    const me=lookup('profiles',role)
    if(['full_name','department','degree','cgpa','graduation_year'].some(k=>k in p && p[k]!==me[k])) me.verified=false
    Object.assign(me,p)
  }
  if(action==='post')db.opportunities.unshift({...p,recruiter_id:role,status:'pending',id:id()})
  if(action==='moderate_job')lookup('opportunities',p.job_id).status=p.decision
  if(action==='verify_profile'){
    const target=lookup('profiles',p.target)
    if(p.approved&&target.role==='student'&&(!target.degree||target.cgpa==null||!target.graduation_year))throw Error('Incomplete academic record.')
    target.verified=p.approved
    if(!p.approved)db.opportunities.filter(j=>j.recruiter_id===target.id&&j.status==='open').forEach(j=>j.status='closed')
  }
  if(action==='change_application')Object.assign(lookup('applications',p.app_id),{status:p.decision,interview_at:p.interview_time||null})
  if(action==='drive')db.drives.push({...p,id:id()})
  if(action==='cancel')db.drives=db.drives.filter(d=>d.id!==p.id)
}
const bank=[
 ['Which tool records changes to a codebase?','Git','Figma','CSS','HTML'],
 ['Which statement retrieves rows from a database?','INSERT','SELECT','DROP','UPDATE'],
 ['What protects an existing feature from breaking after a change?','A colour palette','A user persona','A regression test','A project name'],
 ['What does HTTP 404 normally mean?','Unauthorized','Created','Server error','Not found'],
 ['Which practice makes a form more accessible?','Associated labels','Low contrast','Hidden focus','Placeholder-only inputs'],
 ['Which CSS property adds space inside a border?','margin','padding','gap','display'],
 ['What is a useful first step when debugging?','Rewrite everything','Ignore the error','Reproduce the issue','Remove tests'],
 ['Which helps prevent duplicated database records?','Sorting','Filtering','Caching','A unique constraint'],
 ['Which artifact communicates a user flow before implementation?','Prototype','Log file','Lockfile','Query plan'],
 ['What is a typical purpose of an index in SQL?','Change passwords','Speed up lookups','Back up files','Delete duplicates']
]
export function simulate(route,p,role){
  const me=lookup('profiles',role),job=lookup('opportunities',p.opportunity_id)
  if(route==='ats-scan'){
    const terms=job?.required_skills||csv(p.job_description.match(/\b(?:javascript|python|java|sql|react|css|html|aws|git|typescript|node\.js|figma|communication|design|excel|docker|testing|cloud|research|analytics|leadership|azure|go)\b/gi)?.join(',')||'')
    const text=(p.resume_text||me.skills.join(' ')).toLowerCase()
    const known=terms.filter(s=>text.includes(s.toLowerCase()))
    const {matched,missing,percent}=overlap(known,terms)
    const result={matched_skills:matched,missing_skills:missing,score:percent,summary:terms.length?'Local keyword check found '+matched.length+' of '+terms.length+' listed skills.':'No sample keywords recognized. Choose a campus listing to try a structured match.',
      improvement_tips:['Describe one project using '+(matched[0]||'a relevant skill')+' and state the result.',missing.length?'If applicable, add evidence of '+missing.join(', ')+'.':'Include measurable outcomes and a link to a working project.']}
    if(p.submit)db.applications.unshift({id:id(),student_id:role,opportunity_id:job.id,status:'applied',ats_score:percent,ai_feedback_json:result,created_at:new Date().toISOString()})
    return result
  }
  if(route==='generate-assessment'){
    let q=db.assessments.find(x=>x.student_id===role&&!x.completed_at&&x.opportunity_id===job.id)
    if(!q){
      q={id:id(),student_id:role,opportunity_id:job.id,questions_json:bank.slice(0,p.count).map(([question,...options])=>({question,options}))}
      db.assessments.unshift(q)
    }
    return {id:q.id,questions:q.questions_json}
  }
  if(route==='grade-assessment'){
    const q=lookup('assessments',p.id)
    q.completed_at=new Date().toISOString()
    q.score=Math.round(100*p.answers.filter((v,i)=>v===i%4).length/p.answers.length)
    return {score:q.score}
  }
  return {reply:({student:'Try the Frontend Developer Intern role at Google. The sample profile covers React and TypeScript. Add a tested component to a portfolio project and describe how the tests prevented a regression.',
    recruiter:'For a frontend role, ask for a small accessible form and a test. Score correctness, keyboard support and error handling separately.',
    faculty:'Compare React, SQL and Python coverage in Skill gaps. A useful lab would pair a searchable React interface with a SQL query.',
    admin:'Check pending employers and listings first. Confirm the venue and eligibility before adding a campus drive.'})[role]}
}

