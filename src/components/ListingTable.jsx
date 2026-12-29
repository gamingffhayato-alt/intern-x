import React,{useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {Table,Filter,SearchBox,ClearFilters} from './Table'
import {Panel,Modal,Badge,Tags,Empty,Button,usePortal,useTask} from './UI'
import {RoleTitle} from './Opportunity'
import {day} from '../lib/metrics'

export function ListingTable({create}){
  const {me,data,mutate}=usePortal(),[busy,run]=useTask(),{search}=useLocation()
  const [id,setId]=useState(new URLSearchParams(search).get('job'))
  const [query,setQuery]=useState(''),[state,setState]=useState('')
  const admin=me.role==='admin'
  const jobs=data.opportunities.filter(j=>(!state||state===j.status)&&[j.title,j.company,j.location,...j.required_skills].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const selected=data.opportunities.find(j=>j.id===id)
  const count=j=>data.applications.filter(a=>a.opportunity_id===j.id).length
  function decide(decision){
    if(decision==='closed'&&!confirm('Close this listing?'))return
    run(async()=>{await mutate('moderate_job',{job_id:id,decision},'Listing updated');setId(null)})
  }
  const columns=[
    {key:'title',label:'Opportunity',sort:j=>j.title,render:j=><RoleTitle job={j}/>},
    {key:'type',label:'Type',sort:j=>j.type,render:j=>j.type},
    {key:'location',label:'Location',sort:j=>j.location,render:j=>j.location},
    {key:'deadline',label:'Deadline',className:'num',sort:j=>j.deadline,render:j=>day(j.deadline)},
    {key:'count',label:'Applicants',className:'num',sort:count,render:count},
    {key:'state',label:'Status',sort:j=>j.status==='pending'?'0':j.status,render:j=><Badge status={j.status}/>},
    {key:'open',label:'',className:'end',render:j=>admin?<button className="more" onClick={()=>setId(j.id)}>Review</button>:<Link className="more" to={'/applicants?job='+j.id}>Applicants</Link>}
  ]
  return <Panel>
    <div className="filters"><SearchBox value={query} onChange={setQuery} placeholder="Find a role, company or skill"/>
      <Filter label="Listing status" value={state} onChange={setState}><option value="">All statuses</option>
        {['Pending','Open','Closed','Rejected'].map(s=><option key={s} value={s.toLowerCase()}>{s}</option>)}</Filter></div>
    <Table label="Listings" columns={columns} rows={jobs} initial={['state','asc']} onOpen={j=>setId(j.id)}
      empty={data.opportunities.length?<ClearFilters onClear={()=>{setQuery('');setState('')}}/>:<Empty title="No listings yet.">{create&&<Button onClick={create}>Post opportunity</Button>}</Empty>}/>
    {selected&&<Modal drawer title={admin?'Review listing':'Listing details'} close={()=>setId(null)}><div className="stack">
      <div className="rowline"><RoleTitle job={selected}/></div><Badge status={selected.status}/>
      {admin&&<p>{data.profiles.find(p=>p.id===selected.recruiter_id)?.email}</p>}
      <dl className="specs"><dt>Location</dt><dd>{selected.location}</dd><dt>Type</dt><dd>{selected.type}</dd>
        <dt>Compensation</dt><dd>{selected.compensation||'Undisclosed'}</dd><dt>Deadline</dt><dd>{day(selected.deadline)} IST</dd>
        <dt>Minimum CGPA</dt><dd>{selected.min_cgpa}</dd></dl>
      <p className="pre">{selected.description}</p><p>{selected.eligibility}</p><Tags items={selected.required_skills}/>
      <div className="actions">
        {!admin&&<Link className="btn primary" to={'/applicants?job='+id}>View applicants</Link>}
        {admin&&selected.status!=='open'&&<Button busy={busy} onClick={()=>decide('open')}>Publish</Button>}
        {admin&&selected.status==='pending'&&<Button kind="danger" busy={busy} onClick={()=>decide('rejected')}>Reject</Button>}
        {(selected.status==='open'||!admin&&selected.status==='pending')&&<Button kind="secondary" busy={busy} onClick={()=>decide('closed')}>Close listing</Button>}
      </div>
    </div></Modal>}
  </Panel>
}
