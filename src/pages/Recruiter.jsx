import React,{useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {Plus,Download,CalendarPlus} from 'lucide-react'
import {usePortal,useTask,Field,Panel,Head,Tags,Button,Modal,Badge,Empty} from '../components/UI'
import {ListingTable} from '../components/ListingTable'
import {Table,SearchBox,Filter,ClearFilters,StatusFilter,PeriodFilter} from '../components/Table'
import {windowsFor} from '../lib/insights'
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
    <ListingTable create={()=>setShow(true)}/>
    {show&&<Modal drawer title="Post an opportunity" close={()=>setShow(false)}><form className="stack" onSubmit={create}>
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
  return <><Head title="Applicants" sub="Rank uses 60% ATS score and 40% profile skill match. Review each application before deciding."/><ApplicantTable/></>
}
export function ApplicantTable({compact=false}){
  const {data,mutate}=usePortal(),{search}=useLocation(),params=new URLSearchParams(compact?'':search)
  const [job,setJob]=useState(params.get('job')||''),[q,setQ]=useState(''),[status,setStatus]=useState(params.get('status')||'')
  const [days,setDays]=useState(params.get('days')||'')
  const [selectedId,select]=useState(params.get('id')),[time,setTime]=useState(''),[busy,run]=useTask()
  const apps=days?windowsFor(data.applications,Number(days)).current:data.applications
  const profiles=new Map(data.profiles.map(p=>[p.id,p])),jobs=new Map(data.opportunities.map(j=>[j.id,j]))
  const rows=apps.filter(a=>(!job||a.opportunity_id===job)&&(!status||a.status===status)).map(a=>{
    const person=profiles.get(a.student_id),j=jobs.get(a.opportunity_id)
    return {...a,person,j,...ranking(a,person,j)}
  }).filter(a=>[a.person?.full_name,a.person?.email,a.j?.title,...(a.person?.skills||[])].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  const selection=rows.find(a=>a.id===selectedId)
  const columns=[
    {key:'name',label:'Applicant',sort:r=>r.person?.full_name,render:r=><span className="titletext">{r.person?.full_name||'Applicant'}<small>{r.person?.department}</small></span>},
    {key:'job',label:'Role',sort:r=>r.j?.title,render:r=>r.j?.title||'—'},
    {key:'date',label:'Applied',className:'num',sort:r=>r.created_at,render:r=>day(r.created_at)},
    {key:'ats',label:'ATS',className:'num',sort:r=>r.ats_score,direction:'desc',render:r=>r.ats_score==null?'—':r.ats_score+'%'},
    {key:'fit',label:'Skill match',className:'num',sort:r=>r.fit,direction:'desc',render:r=>r.fit+'%'},
    {key:'rank',label:'Rank score',className:'num',sort:r=>r.rank,direction:'desc',render:r=><b>{r.rank}%</b>},
    {key:'status',label:'Status',sort:r=>r.status,render:r=><Badge status={r.status}/>}
  ]
  function decide(decision){
    run(async()=>{
      if(decision==='interview'&&(!time||Date.parse(time)<=Date.now()))throw Error('Select a future time.')
      if(['rejected','placed'].includes(decision)&&!confirm('Confirm final decision?'))return
      await mutate('change_application',{app_id:selection.id,decision,interview_time:decision==='interview'?new Date(time).toISOString():null},'Application updated')
      select(null)
    })
  }
  return <Panel title={compact?'Top applicants':null} action={<Link className="more" to="/applicants">View all</Link>}>
    {!compact&&<div className="filters">
      <SearchBox value={q} onChange={setQ} placeholder="Find a name, skill or role"/>
      <Filter label="Listing" value={job} onChange={setJob}><option value="">All listings</option>{data.opportunities.map(j=><option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}</Filter>
      <StatusFilter value={status} onChange={setStatus}/><PeriodFilter value={days} onChange={setDays}/>
    </div>}
    <Table label="Applicants" columns={columns} initial={['rank','desc']} compact={compact}
      rows={compact?rows.sort((a,b)=>b.rank-a.rank).slice(0,5):rows} onOpen={a=>{select(a.id);setTime('')}}
      empty={data.applications.length?<ClearFilters onClear={()=>{setJob('');setQ('');setStatus('');setDays('')}}/>:<Empty title="No applicants yet."><Link className="btn secondary" to="/postings">Manage listings</Link></Empty>}/>
    {selection&&<Modal drawer title={selection.person?.full_name||'Applicant'} close={()=>select(null)}><div className="stack">
      <dl className="specs"><dt>ATS score</dt><dd>{selection.ats_score==null?'—':selection.ats_score+'%'}</dd>
        <dt>Skill match</dt><dd>{selection.fit}%</dd><dt>Rank score</dt><dd>{selection.rank}%</dd></dl>
      <div><h3>{selection.j?.title} · {selection.j?.company}</h3><p>{selection.person?.email}</p><p>{selection.person?.degree} · {selection.person?.department} · CGPA <span className="mono">{selection.person?.cgpa}</span></p></div>
      <Tags items={selection.person?.skills||[]}/><Badge status={selection.status}/>
      <p>{selection.ai_feedback_json?.summary}</p>
      {!!selection.ai_feedback_json?.missing_skills?.length&&<p>Missing skills · {selection.ai_feedback_json.missing_skills.join(', ')}</p>}
      {selection.resume_path&&<Button kind="secondary" onClick={()=>run(()=>savePdf(selection.resume_path))}><Download size={15}/>Download submitted PDF</Button>}
      {selection.interview_at&&<p>Interview scheduled for <time>{day(selection.interview_at,true)}</time>.</p>}
      {!['rejected','placed','withdrawn'].includes(selection.status)&&<>
        <Field type="datetime-local" label="Interview time (local)" value={time} onChange={e=>setTime(e.target.value)}/>
        <Button kind="secondary" busy={busy} onClick={()=>decide('interview')}><CalendarPlus size={17}/>Schedule interview</Button>
        <div className="actions"><Button busy={busy} onClick={()=>decide('shortlisted')}>Shortlist</Button><Button kind="secondary" busy={busy} onClick={()=>decide('placed')}>Mark placed</Button><Button kind="danger" busy={busy} onClick={()=>decide('rejected')}>Reject</Button></div>
      </>}
    </div></Modal>}
  </Panel>
}
