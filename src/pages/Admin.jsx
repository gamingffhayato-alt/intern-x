import React from 'react'
import {Head,Panel,Empty,Badge,Button,Tags,usePortal,useTask} from '../components/UI'
import {day,roles} from '../lib/metrics'
import {Mark} from '../components/Opportunity'
export function Approvals(){
  const {data,mutate}=usePortal(),[busy,run]=useTask()
  const users=data.profiles.filter(p=>['recruiter','faculty'].includes(p.role)).sort((a,b)=>Number(a.verified)-Number(b.verified))
  return <><Head title="Account approvals" sub="Confirm employer identity or faculty department before granting access."/>
    <Panel>{users.map(p=><div key={p.id} className="listrow wrap"><div className="grow"><h3>{p.full_name}</h3><p>{p.email} · {roles[p.role]} · {p.department}</p></div>
      <Badge tone={p.verified?'green':'pending'}>{p.verified?'Approved':'Pending'}</Badge>
      <Button kind={p.verified?'danger':'primary'} busy={busy} onClick={()=>{
        if(!p.verified||confirm('Revoke access? Open listings from this partner will close.'))run(()=>mutate('verify_profile',{target:p.id,approved:!p.verified},'Account status updated'))
      }}>{p.verified?'Revoke':'Approve'}</Button>
    </div>)}{!users.length&&<Empty title="No partner or faculty accounts"/>}</Panel></>
}
export function Moderation(){
  const {data,mutate}=usePortal(),[busy,run]=useTask()
  const jobs=data.opportunities.slice().sort((a,b)=>Number(b.status==='pending')-Number(a.status==='pending'))
  function decide(job_id,decision){run(()=>mutate('moderate_job',{job_id,decision},'Listing updated'))}
  return <><Head title="Listing moderation" sub="Review eligibility and posting details before publication."/>
    <Panel>{jobs.map(j=><div className="listrow wrap" key={j.id}><Mark company={j.company}/><div className="grow"><h3>{j.title} · {j.company}</h3>
      <p>{j.type} · {j.location} · {j.compensation} · Apply by {day(j.deadline)}</p><p>{data.profiles.find(p=>p.id===j.recruiter_id)?.email}</p>
      <details><summary>Review details</summary><p>{j.description}</p><p>{j.eligibility} · Minimum CGPA {j.min_cgpa}</p><Tags items={j.required_skills}/></details>
      </div><Badge status={j.status}/><div className="actions">
      {j.status!=='open'&&<Button busy={busy} onClick={()=>decide(j.id,'open')}>Publish</Button>}
      {j.status==='pending'&&<Button kind="danger" busy={busy} onClick={()=>decide(j.id,'rejected')}>Reject</Button>}
      {j.status==='open'&&<Button kind="secondary" busy={busy} onClick={()=>decide(j.id,'closed')}>Close</Button>}</div>
    </div>)}{!jobs.length&&<Empty title="No listings to review"/>}</Panel></>
}
