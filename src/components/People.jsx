import React,{useState} from 'react'
import {Badge,Button,Panel,Tags,More,Empty,Modal,usePortal,useTask} from './UI'
import {SearchBox,Table,Filter,ClearFilters} from './Table'
import {roles} from '../lib/metrics'

export default function People({students=false,compact=false}){
  const {data,mutate}=usePortal(),[busy,run]=useTask()
  const [q,setQ]=useState(''),[status,setStatus]=useState(''),[id,setId]=useState(null)
  const people=data.profiles.filter(p=>students?p.role==='student':['recruiter','faculty'].includes(p.role))
  const filtered=people.filter(p=>(!status||(p.verified?'verified':'pending')===status)&&[p.full_name,p.department,p.email,p.id].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  const p=people.find(p=>p.id===id)
  const title=students?'Student records':'Account approvals'
  const fields=students?[['degree','Degree'],['graduation_year','Graduation'],['cgpa','CGPA']]:[]
  const columns=[
    {key:'name',label:students?'Student':'Account',sort:r=>r.full_name,render:r=><span className="titletext">{r.full_name}<small>{r.email}</small></span>},
    {key:'department',label:'Department',sort:r=>r.department,render:r=>r.department||'—'},
    ...(students?fields.map(([key,label])=>({key,label,className:key==='degree'?'':'num',sort:r=>r[key],render:r=>r[key]??'—'})):
      [{key:'role',label:'Role',sort:r=>r.role,render:r=>roles[r.role]}]),
    {key:'verified',label:'Status',sort:r=>Number(r.verified),render:r=><Badge tone={r.verified?'green':'pending'}>{r.verified?'Verified':'Pending'}</Badge>},
    {key:'open',label:'',className:'end',render:r=><button className="more" onClick={()=>setId(r.id)}>Review</button>}
  ]
  function change(){
    if(p.verified&&!confirm(students?'Revoke academic verification?':'Revoke access? Open listings from this partner will close.'))return
    run(async()=>{await mutate('verify_profile',{target:p.id,approved:!p.verified},'Verification updated');setId(null)})
  }
  return <Panel title={compact?title:null} action={<More to={students?'/students':'/approvals'}/>}>
    {!compact&&<div className="filters"><SearchBox value={q} onChange={setQ} placeholder="Find a name, email, ID or department"/>
      <Filter label="Verification" value={status} onChange={setStatus}><option value="">All statuses</option><option value="verified">Verified</option><option value="pending">Pending</option></Filter></div>}
    <Table columns={columns} label={title} compact={compact} rows={compact?filtered.sort((a,b)=>Number(a.verified)-Number(b.verified)).slice(0,5):filtered}
      initial={['verified','asc']} onOpen={r=>setId(r.id)} empty={people.length?<ClearFilters onClear={()=>{setQ('');setStatus('')}}/>:<Empty title={students?'No student records available.':'No partner or faculty accounts yet.'}/>}/>
    {p&&<Modal drawer title={students?'Academic verification':'Account review'} close={()=>setId(null)}><div className="stack">
      <div><h2>{p.full_name}</h2><p>{p.email}</p></div>
      <dl className="specs"><dt>{students?'Student ID':'Account ID'}</dt><dd>{p.id}</dd>
        <dt>Role</dt><dd>{roles[p.role]}</dd><dt>Department</dt><dd>{p.department||'—'}</dd>
        {fields.map(([key,label])=><React.Fragment key={key}><dt>{label}</dt><dd>{p[key]??'—'}</dd></React.Fragment>)}
      </dl>
      {students&&<Tags items={p.skills}/>}
      <p>{students?'Check academic details against institutional records before verification.':'Confirm the employer identity or faculty department before approval.'}</p>
      <Button kind={p.verified?'danger':'primary'} disabled={students&&!p.verified&&(!p.degree||p.cgpa==null||!p.graduation_year)} busy={busy} onClick={change}>{p.verified?'Revoke verification':students?'Verify record':'Approve'}</Button>
    </div></Modal>}
  </Panel>
}
