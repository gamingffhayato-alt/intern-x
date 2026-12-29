import React,{useState} from 'react'
import {Link} from 'react-router-dom'
import {Bookmark,ArrowUpRight,ScanLine,Building2} from 'lucide-react'
import {usePortal,useTask,Modal,Badge,Tags,Button,Empty} from './UI'
import {Table} from './Table'
import {overlap,day,live} from '../lib/metrics'
import {ai} from '../lib/client'

export function Mark({company}){
  const logos={
    Google:<path d="M21.8 12.2c0-.7-.05-1.32-.2-1.97H12v3.77h5.52c-.66 2.74-2.7 4.23-5.52 4.23a6.25 6.25 0 1 1 4.21-10.85l2.89-2.86A10.27 10.27 0 1 0 12 22.3c6.22 0 9.8-4.3 9.8-10.1Z"/>,
    Microsoft:<path d="M2 2h9.25v9.25H2zm10.75 0H22v9.25h-9.25zM2 12.75h9.25V22H2zm10.75 0H22V22h-9.25z"/>,
    Spotify:<g><circle cx="12" cy="12" r="11"/><path d="M5 8.6Q12 6 19 10M6 12Q12 10 18 13.4M7 15.6Q12 14 16.8 16.9" stroke="var(--surface)" fill="none" strokeWidth="1.8" strokeLinecap="round"/></g>,
    Figma:<g stroke="currentColor" strokeWidth="1.8" fill="none"><rect x="5" y="1.5" width="14" height="7" rx="3.5"/><path d="M12 1.5v17.5a3.5 3.5 0 1 1-3.5-3.5H12M8.5 15.5a3.5 3.5 0 1 1 0-7"/><circle cx="15.5" cy="12" r="3.5"/></g>,
    Amazon:<g><text x="5" y="16" fontSize="22" fontWeight="750">a</text><path d="M3 18Q11 23 21 17" stroke="currentColor" strokeWidth="1.5" fill="none"/></g>,
    Adobe:<path d="M1 2h9L1 22zm22 0h-9l9 20zm-11 8 5 12h-4l-2-4H8z"/>,
    Netflix:<path d="M5 2h5l4 11V2h5v20h-5L10 11v11H5z"/>,
    Stripe:<text x="6" y="20" fontSize="24" fontWeight="900">s</text>
  }
  return <span className="mark" aria-hidden="true">{Object.hasOwn(logos,company)?<svg viewBox="0 0 24 24" fill="currentColor">{logos[company]}</svg>:<Building2 size={17}/>}</span>
}
function Save({job}){
  const {data,mutate}=usePortal(),[busy,run]=useTask()
  const saved=data.bookmarks.some(b=>b.opportunity_id===job.id)
  return <button className={'icon save '+(saved?'saved':'')} disabled={busy} onClick={()=>run(()=>mutate('bookmark',{id:job.id},saved?'Removed from saved jobs':'Job saved'))} aria-pressed={saved} aria-label={(saved?'Unsave ':'Save ')+job.title}><Bookmark fill={saved?'currentColor':'none'}/></button>
}
export function RoleTitle({job}){
  return <><Mark company={job?.company}/><span className="titletext">{job?.title||'Archived role'}<small>{job?.company}</small></span></>
}
export function JobTable({jobs,open,compact=false,empty}){
  const {me,data}=usePortal()
  const states=new Map(data.applications.map(a=>[a.opportunity_id,a.status]))
  const rows=jobs.map(j=>({...j,fit:overlap(me.skills,j.required_skills).percent,state:states.get(j.id)||(live(j)?'open':'closed')}))
  const columns=[
    {key:'title',label:'Opportunity',sort:j=>j.title,render:j=><RoleTitle job={j}/>},
    {key:'type',label:'Type',sort:j=>j.type,render:j=>j.type},
    {key:'location',label:'Location',sort:j=>j.location,render:j=>j.location},
    {key:'pay',label:'Compensation',className:'num',sort:j=>j.compensation?.replaceAll(',','')||null,render:j=>j.compensation||'—'},
    {key:'deadline',label:'Deadline',className:'num',sort:j=>j.deadline,render:j=>day(j.deadline)},
    {key:'fit',label:'Skill match',className:'num',sort:j=>j.fit,direction:'desc',render:j=><span className="fit">{j.fit}%</span>},
    {key:'state',label:'Status',sort:j=>j.state,render:j=><Badge status={j.state}/>},
    {key:'save',label:<span className="sr-only">Save</span>,className:'end',render:j=><Save job={j}/>}
  ]
  return <Table label="Opportunities" compact={compact} initial={['fit','desc']} onOpen={open} rows={rows}
    columns={columns.filter(c=>!compact||c.key!=='state')} empty={empty||<Empty title="No opportunities available."/>}/>
}
export function JobModal({job,close}){
  const {me,data,notify,refresh,demo}=usePortal(),[busy,run]=useTask()
  const [consent,setConsent]=useState(false)
  const app=data.applications.find(a=>a.opportunity_id===job.id)
  const {matched,missing,percent}=overlap(me.skills,job.required_skills)
  const eligible=me.verified && me.cgpa!=null && me.cgpa>=job.min_cgpa && (demo||me.resume_url)
  function apply(){run(async()=>{
    await ai('ats-scan',{opportunity_id:job.id,submit:true},me.role)
    await refresh();notify('Application submitted');close()
  })}
  return <Modal drawer title="Opportunity details" close={close}><div className="stack">
    <div className="rowline"><Mark company={job.company}/><div className="grow"><h2>{job.title}</h2><p>{job.company} · {job.location}</p></div>{live(job)&&<Save job={job}/>}</div>
    <dl className="specs">
      <dt>Type</dt><dd>{job.type}</dd><dt>Compensation</dt><dd>{job.compensation||'Undisclosed'}</dd>
      <dt>Apply by</dt><dd>{day(job.deadline)} IST</dd><dt>Skill match</dt><dd>{percent}%</dd>
    </dl>
    <section><h3>Description</h3><p className="pre">{job.description}</p></section>
    <section><h3>Eligibility</h3><p>{job.eligibility||'All departments'} · Minimum CGPA <span className="mono">{job.min_cgpa}</span></p></section>
    <section><h3>Matched skills</h3>{matched.length?<Tags items={matched} tone="matched"/>:<p>No matching profile skills.</p>}</section>
    {!!missing.length&&<section><h3>Missing from profile</h3><Tags items={missing}/></section>}
    {app?<Badge status={app.status}/>:!live(job)?<p>Applications have closed.</p>:!eligible?<Link className="more" to="/profile">Check verification, CGPA and resume <ArrowUpRight/></Link>:<label className="consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{demo?'Use the sample profile for this demo application.':'Share my application and resume with this employer and send resume text to Groq or OpenRouter for ATS screening.'}</label>}
    {live(job)&&<div className="actions"><Link className="btn secondary" to={'/scanner?job='+job.id}><ScanLine/>Scan resume</Link>
    {!app&&<Button busy={busy} disabled={!eligible||!consent} onClick={apply}>Apply now <ArrowUpRight/></Button>}</div>}
  </div></Modal>
}
