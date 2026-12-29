import React,{useState} from 'react'
import {Head,Panel,Field,Tags,Button,Badge,Empty,usePortal,useTask} from '../components/UI'
import {live,day} from '../lib/metrics'
import {ai} from '../lib/client'
export default function Assessments(){
  const {data,me,demo,refresh,notify}=usePortal(),jobs=data.opportunities.filter(live)
  const [job,setJob]=useState(jobs[0]?.id||''),[count,setCount]=useState(5),[quiz,setQuiz]=useState(),[answers,setAnswers]=useState({})
  const [busy,run]=useTask(),history=data.assessments.filter(q=>q.completed_at).sort((a,b)=>Date.parse(b.completed_at)-Date.parse(a.completed_at))
  const start=()=>run(async()=>{
    setQuiz(await ai('generate-assessment',{opportunity_id:job,count},me.role));setAnswers({});await refresh()
  })
  function submit(e){
    e.preventDefault()
    run(async()=>{
      const {score}=await ai('grade-assessment',{id:quiz.id,answers:quiz.questions.map((_,i)=>answers[i])},me.role)
      setQuiz(null);await refresh();notify('Assessment score · '+score+'%');window.scrollTo(0,0)
    })
  }
  return <><Head title="Skill assessments" sub={demo?'Demo quizzes use a fixed sample question bank.':'Practise with role-specific questions generated from required skills.'}/>
    <div className="split"><Panel title={quiz?'Assessment in progress':'Choose a role'}>
      {!quiz?<div className="pad stack">{jobs.length?<><Field label="Opportunity"><select onChange={e=>setJob(e.target.value)} value={job}>{jobs.map(j=><option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}</select></Field>
        <Tags items={jobs.find(j=>j.id===job)?.required_skills||[]}/>
        <Field label="Number of questions"><select value={count} onChange={e=>setCount(+e.target.value)}>{[5,6,7,8,9,10].map(n=><option key={n}>{n}</option>)}</select></Field>
        <Button onClick={start} busy={busy}>{data.assessments.some(q=>!q.completed_at&&q.opportunity_id===job)?'Resume assessment':'Start assessment'}</Button></>:<Empty title="No open roles"/>}</div>:
        <form onSubmit={submit} className="pad stack">{quiz.questions.map((q,i)=><fieldset key={i} disabled={busy}>
          <legend>{i+1}. {q.question}</legend>{q.options.map((s,k)=><label key={k} className="option"><input required type="radio" name={'q'+i} checked={answers[i]===k} onChange={()=>setAnswers({...answers,[i]:k})}/>{s}</label>)}
        </fieldset>)}<Button busy={busy}>Submit answers</Button></form>}
    </Panel><Panel title="Completed assessments">{history.map(q=><div key={q.id} className="listrow"><div className="grow"><h3>{data.opportunities.find(j=>j.id===q.opportunity_id)?.title||'Assessment'}</h3><p><time>{day(q.completed_at)}</time></p></div><Badge tone="green"><span className="mono">{q.score}%</span></Badge></div>)}{!history.length&&<Empty title="No completed assessments yet.">{jobs.length>0&&!quiz&&<Button busy={busy} kind="secondary" onClick={start}>Start assessment</Button>}</Empty>}</Panel></div>
  </>
}
