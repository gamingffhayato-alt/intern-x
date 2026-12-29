import React,{useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {Plus,Download,CalendarPlus} from 'lucide-react'
import {usePortal,useTask,Field,Panel,Head,Tags,Button,Modal,Badge,Empty} from '../components/UI'
import {Mark} from '../components/Opportunity'
import {ranking,csv,day,today} from '../lib/metrics'
import {savePdf} from '../lib/client'

export function Postings(){
  const {data,mutate}=usePortal(),[show,setShow]=useState(false),[busy,run]=useTask()
  function create(e){
    e.preventDefault()
    const fields=Object.fromEntries(new FormData(e.currentTarget))
    const required_skills=csv(fields.required_skills)
    run(async()=>{
      if(!required_skills.length||required_skills.length>30)throw Error('Enter 1–30 required skills.')
      await mutate('post',{...fields,required_skills,min_cgpa:+fields.min_cgpa},'Submitted for placement cell review')
      setShow(false)
    })
  }
  return <><Head title="My listings" sub="New listings go to the placement cell for approval."><Button onClick={()=>setShow(true)}><Plus size={17}/>Post opportunity</Button></Head>
    <Panel>{data.opportunities.map(j=><div className="listrow wrap" key={j.id}><Mark company={j.company}/><div className="grow"><h3>{j.title}</h3><p>{j.company} · {j.type} · Due {day(j.deadline)}</p></div><Badge status={j.status}/>
      <Link className="btn secondary" to={'/applicants?job='+j.id}>Applicants ({data.applications.filter(a=>a.opportunity_id===j.id).length})</Link>
      {['pending','open'].includes(j.status)&&<Button kind="ghost" busy={busy} onClick={()=>{if(confirm('Close this listing?'))run(()=>mutate('moderate_job',{job_id:j.id,decision:'closed'},'Listing closed'))}}>Close</Button>}</div>)}
      {!data.opportunities.length&&<Empty title="No listings yet"/>}
    </Panel>
    {show&&<Modal title="Post an opportunity" close={()=>setShow(false)}><form className="stack" onSubmit={create}>
      <Field label="Role title" name="title" minLength={2} maxLength={120} required/>
      <div className="pair"><Field label="Company" name="company" required maxLength={100}/><Field label="Type"><select name="type"><option>Internship</option><option>Placement</option></select></Field></div>
      <div className="pair"><Field label="Location" name="location" required maxLength={100}/><Field label="Stipend or salary" name="compensation" maxLength={80}/></div>
      <Field label="Required skills, separated by commas" name="required_skills" required/>
      <Field label="Description"><textarea name="description" rows={4} required minLength={20} maxLength={10000}/></Field>
      <Field label="Eligibility criteria" name="eligibility" maxLength={1000} required/>
      <div className="pair"><Field label="Minimum CGPA" name="min_cgpa" type="number" defaultValue="0" min={0} max={10} step=".01" required/><Field type="date" name="deadline" label="Deadline (IST)" min={today()} required/></div>
      <Button busy={busy}>Submit for review</Button>
    </form></Modal>}
  </>
}
export function Applicants(){
  const {data,mutate}=usePortal(),{search}=useLocation()
  const [job,setJob]=useState(new URLSearchParams(search).get('job')||'')
  const [selectedId,select]=useState(null),[time,setTime]=useState(''),[busy,run]=useTask()
  const rows=data.applications.filter(a=>!job||a.opportunity_id===job).map(a=>{
    const person=data.profiles.find(p=>p.id===a.student_id)
    const j=data.opportunities.find(o=>o.id===a.opportunity_id)
    return {...a,person,j,...ranking(a,person,j)}
  }).sort((a,b)=>b.rank-a.rank)
  const selection=rows.find(a=>a.id===selectedId)
  function decide(decision){
    run(async()=>{
      if(decision==='interview'&&(!time||Date.parse(time)<=Date.now()))throw Error('Select a future time.')
      if(['rejected','placed'].includes(decision)&&!confirm('Confirm final decision?'))return
      await mutate('change_application',{app_id:selection.id,decision,interview_time:decision==='interview'?new Date(time).toISOString():null},'Application updated')
      select(null)
    })
  }
  return <><Head title="Applicants" sub="Rank uses 60% ATS score and 40% profile skill match. Review the evidence before deciding."/>
    <div className="filters"><select aria-label="Filter by listing" value={job} onChange={e=>setJob(e.target.value)}><option value="">All listings</option>{data.opportunities.map(j=><option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}</select></div>
    <Panel title="Ranked applicants">{rows.map((a,i)=><button key={a.id} className="listrow wrap" onClick={()=>{select(a.id);setTime('')}}>
      <span className="rank">{i+1}</span><div className="grow"><h3>{a.person?.full_name}</h3><p>{a.j?.title} · {a.j?.company}</p></div>
      <p>ATS {a.ats_score}% · Skills {a.fit}%</p><Badge status={a.status}/><b>{a.rank}%</b>
    </button>)}{!rows.length&&<Empty title="No applicants yet"/>}</Panel>
    {selection&&<Modal title={selection.person?.full_name||'Applicant'} close={()=>select(null)}><div className="stack">
      <div><h3>{selection.j?.title} · {selection.j?.company}</h3><p>{selection.person?.email}</p><p>{selection.person?.degree} · {selection.person?.department} · CGPA {selection.person?.cgpa}</p></div>
      <Tags items={selection.person?.skills||[]}/><Badge status={selection.status}/>
      <p>{selection.ai_feedback_json?.summary}</p>
      {!!selection.ai_feedback_json?.missing_skills?.length&&<p>Missing skills · {selection.ai_feedback_json.missing_skills.join(', ')}</p>}
      {selection.resume_path&&<Button kind="secondary" onClick={()=>run(()=>savePdf(selection.resume_path))}><Download size={15}/>Download submitted PDF</Button>}
      {selection.interview_at&&<p>Interview scheduled for {day(selection.interview_at,true)}.</p>}
      {!['rejected','placed','withdrawn'].includes(selection.status)&&<>
        <Field type="datetime-local" label="Interview time (local)" value={time} onChange={e=>setTime(e.target.value)}/>
        <Button kind="secondary" busy={busy} onClick={()=>decide('interview')}><CalendarPlus size={17}/>Schedule interview</Button>
        <div className="actions"><Button busy={busy} onClick={()=>decide('shortlisted')}>Shortlist</Button><Button kind="secondary" busy={busy} onClick={()=>decide('placed')}>Mark placed</Button><Button kind="danger" busy={busy} onClick={()=>decide('rejected')}>Reject</Button></div>
      </>}
    </div></Modal>}
  </>
}
