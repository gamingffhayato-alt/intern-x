import React,{useState} from 'react'
import {Link} from 'react-router-dom'
import {Bookmark,MapPin,Wallet,ArrowUpRight,ScanLine,Building2} from 'lucide-react'
import {usePortal,useTask,Modal,Badge,Tags,Button} from './UI'
import {overlap,day,live} from '../lib/metrics'
import {ai} from '../lib/client'

export function Mark({company}){
  const logos={
    Google:<g><path fill="#4285f4" d="M38 20c0-1.4-.15-2.6-.36-3.6H20v7.1h10.1a8.7 8.7 0 0 1-3.7 5.6l6 4.7C36 30.5 38 25.7 38 20Z"/><path fill="#34a853" d="M20 39c5 0 9.2-1.6 12.4-5.2l-6-4.7A11.2 11.2 0 0 1 9.5 23l-6.4 5A19 19 0 0 0 20 39Z"/><path fill="#fbbc05" d="M9.5 23a11 11 0 0 1 0-6.5l-6.4-5a19 19 0 0 0 0 16.5z"/><path fill="#ea4335" d="M20 1A19 19 0 0 0 3.1 11.5l6.4 5C11 12 15.2 8.4 20 8.4c3 0 5.6 1.1 7.7 3l5.5-5.3C29.8 2.9 25.4 1 20 1Z"/></g>,
    Microsoft:<g>{['#f35325','#81bc06','#05a6f0','#ffba08'].map((c,i)=><rect key={c} fill={c} width="16.7" height="16.7" x={2+i%2*19} y={2+Math.floor(i/2)*19}/>)}</g>,
    Spotify:<g><circle cx="20" cy="20" r="19" fill="#1ed760"/><path d="M8 14Q21 10 32 16 M10 20Q20 17 30 22 M11 26Q20 23 28 28" stroke="#111" fill="none" strokeWidth="3.2" strokeLinecap="round"/></g>,
    Figma:<g>{['#f24e1e','#ff7262','#a259ff','#1abcfe','#0acf83'].map((c,i)=><rect key={c} x={8+i%2*12} y={2+Math.floor(i/2)*12} rx={6} width="12" height="12" fill={c}/>)}</g>,
    Amazon:<g><text x="8" y="27" fontWeight="900" fontSize="35">a</text><path d="M5 30Q19 40 35 28" stroke="#fb9f1b" strokeWidth="3" fill="none"/></g>,
    Adobe:<path fill="#f22" d="M2 2h14L2 37zm36 0H24l14 35zM19 16 28 37h-6l-3-7h-6z"/>,
    Netflix:<path stroke="#e50914" d="M11 37V3l18 34V3" strokeWidth="7" fill="none"/>,
    Stripe:<text x="9" y="33" fill="#625afa" fontSize="38" fontWeight="1000">S</text>
  }
  return <span className="mark">{Object.hasOwn(logos,company)?<svg viewBox="0 0 40 40" aria-hidden="true">{logos[company]}</svg>:<Building2/>}</span>
}
function Save({job}){
  const {data,mutate}=usePortal(),[busy,run]=useTask()
  const saved=data.bookmarks.some(b=>b.opportunity_id===job.id)
  return <button className={'icon save '+(saved?'saved':'')} disabled={busy} onClick={()=>run(()=>mutate('bookmark',{id:job.id},saved?'Removed from saved jobs':'Job saved'))} aria-pressed={saved} aria-label={(saved?'Unsave ':'Save ')+job.title}><Bookmark size={19} fill={saved?'currentColor':'none'}/></button>
}
export function JobRow({job,open}){
  const {me}=usePortal()
  const fit=overlap(me.skills,job.required_skills).percent
  return <div className="jobrow">
    <button className="jobmain" onClick={()=>open(job)}>
      <Mark company={job.company}/><span className="jobtext"><b>{job.title}</b><span className="meta"><span>{job.company}</span><i/><span><MapPin/>{job.location}</span>{job.compensation&&<><i/><span><Wallet/>{job.compensation}</span></>}</span></span>
      {live(job)?<Badge tone={fit>=70?'green':'blue'}>{fit}% match</Badge>:<Badge status="closed"/>}
    </button>
    <Save job={job}/>
  </div>
}
export function JobModal({job,close}){
  const {me,data,notify,refresh,demo}=usePortal(),[busy,run]=useTask()
  const [consent,setConsent]=useState(false)
  const app=data.applications.find(a=>a.opportunity_id===job.id)
  const {matched,missing}=overlap(me.skills,job.required_skills)
  const eligible=me.verified && me.cgpa!=null && me.cgpa>=job.min_cgpa && (demo||me.resume_url)
  function apply(){run(async()=>{
    await ai('ats-scan',{opportunity_id:job.id,submit:true},me.role)
    await refresh();notify('Application submitted');close()
  })}
  return <Modal title="Opportunity details" close={close}><div className="stack">
    <div className="flex items-center gap-3"><Mark company={job.company}/><div className="grow"><h2>{job.title}</h2><p>{job.company} · {job.location} · {job.type}</p></div>{live(job)&&<Save job={job}/>}</div>
    <p>{job.compensation||'Compensation to be discussed'} · Apply by {day(job.deadline)}</p>
    <p className="pre">{job.description}</p>
    <div><h3>Eligibility</h3><p>{job.eligibility||'Open to all departments'} · Minimum CGPA {job.min_cgpa}</p></div>
    <div><h3>Required skills</h3><Tags items={job.required_skills}/><p className="hint">{matched.length} of {job.required_skills.length} skills match the profile.{missing.length?' Skills to develop include '+missing.join(', ')+'.':''}</p></div>
    {app?<Badge status={app.status}/>:!live(job)?<p>Applications have closed.</p>:!eligible?<Link className="more" to="/profile">Check academic verification, CGPA and resume →</Link>:<label className="consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{demo?'Use the sample skill profile for this demo application.':'Share my application and resume with this employer and send resume text to Groq or OpenRouter for ATS screening.'}</label>}
    {live(job)&&<div className="actions"><Link className="btn secondary" to={'/scanner?job='+job.id}><ScanLine size={16}/>Scan resume</Link>
    {!app&&<Button busy={busy} disabled={!eligible||!consent} onClick={apply}>Apply now <ArrowUpRight size={16}/></Button>}</div>}
  </div></Modal>
}
