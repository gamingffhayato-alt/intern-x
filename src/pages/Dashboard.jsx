import React,{useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,Files,Bookmark,CalendarCheck,UserRoundCheck,BriefcaseBusiness,Users,GraduationCap,CheckCheck,CalendarDays,Building2,Clock,ClipboardList} from 'lucide-react'
import {usePortal,Panel,More,Empty,Badge,Head} from '../components/UI'
import {JobRow,JobModal,Mark} from '../components/Opportunity'
import {cohort,upcoming,day,labels,live,overlap} from '../lib/metrics'

function Flight(){
  return <svg className="flight" viewBox="0 0 490 196" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="paper" x1="180" y1="35" x2="397" y2="170" gradientUnits="userSpaceOnUse"><stop stopColor="#ab95ff"/><stop offset="1" stopColor="#5330d9"/></linearGradient>
      <linearGradient id="paper2" x1="212" y1="79" x2="364" y2="118" gradientUnits="userSpaceOnUse"><stop stopColor="#8464f7"/><stop offset="1" stopColor="#4d24ca"/></linearGradient>
    </defs>
    <circle cx="324" cy="107" r="137" stroke="#d9cdff" strokeOpacity=".7"/>
    <circle cx="324" cy="107" r="108" stroke="white" strokeOpacity=".78"/>
    <circle cx="324" cy="107" r="84" fill="#daccff" opacity=".53"/>
    <path d="M0 181C72 105 157 195 189 130C210 87 133 83 153 126C178 180 253 110 275 95" stroke="#9478ed" strokeWidth="2" strokeDasharray="5 7" strokeLinecap="round"/>
    <path d="M64 69a14 14 0 0 1 14-13 24 24 0 0 1 46-1 17 17 0 0 1 19 14Z M380 147a13 13 0 0 1 14-13 26 26 0 0 1 50 1 15 15 0 0 1 17 12Z" fill="white" opacity=".8"/>
    <path d="M197 79 394 27 270 107Z" fill="url(#paper)"/>
    <path d="M270 107 394 27 281 163Z" fill="#4620b7"/>
    <path d="M281 163 298 113 394 27Z" fill="#7455e9"/>
    <path d="M298 113 394 27 341 153Z" fill="url(#paper2)"/>
    <path d="M197 79 394 27 270 107M298 113 394 27" stroke="#fbfaff" strokeOpacity=".65" strokeWidth="1.6" strokeLinejoin="round"/>
    {[[177,38,10],[230,144,7],[425,64,12],[366,174,6],[84,110,6]].map(([x,y,r],i)=><path key={i} transform={'translate('+x+' '+y+') scale('+r/10+')'} d="M0-11Q1-1 10 0Q1 1 0 11Q-1 1-10 0Q-1-1 0-11" fill={i%2?'white':'#9476ff'}/>)}
  </svg>
}
export function Stats({items}){
  return <div className="stats">{items.map(([label,n,Icon,color,path])=>{
    const Item=path?Link:'div'
    return <Item key={label} className={'panel stat '+color} to={path}><span><Icon size={22}/></span><div><p>{label}</p><strong>{n}</strong></div></Item>
  })}</div>
}
function Breakdown({apps}){
  const groups=[['applied','#7655ec'],['shortlisted','#27b789'],['interview','#508bfa'],['placed','#16a2b7'],['rejected','#ff9a66'],['withdrawn','#a8afc1']]
  let pos=0
  const values=groups.map(([key,color])=>{
    const count=apps.filter(a=>a.status===key).length
    const start=pos
    pos+=apps.length?count*100/apps.length:0
    return {key,color,count,start,end:pos}
  }).filter(v=>v.count)
  return <Panel title="Application status" className="breakdown">
    <div className="chartwrap"><div className="donut" style={{background:values.length?'conic-gradient('+values.map(v=>v.color+' '+v.start+'% '+v.end+'%').join(',')+')':'#f1f1fa'}}><div><strong>{apps.length}</strong><span>Total</span></div></div>
    <div className="legend">{values.map(({key,color,count})=><Link key={key} to={'/applications?status='+key}><i style={{background:color}}/>{labels[key]}<b>{count}</b></Link>)}{!values.length&&<p>No applications yet</p>}</div></div>
    <Link className="chartlink" to="/applications">Track applications <ArrowRight size={15}/></Link>
  </Panel>
}
function Agenda(){
  const {data}=usePortal()
  const next=upcoming(data).slice(0,3)
  return <Panel title="Upcoming events" action={<More to="/calendar"/>}><div className="events">{next.map(e=><Link key={e.id} to="/calendar">
    <span className="date"><small>{new Date(e.starts_at).toLocaleString('en',{month:'short'})}</small><b>{new Date(e.starts_at).getDate()}</b></span>
    <div><h3>{e.title}</h3><p>{new Date(e.starts_at).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})} · {e.venue}</p></div>
  </Link>)}{!next.length&&<Empty title="No upcoming events"/>}</div></Panel>
}
function StudentHome(){
  const {me,data}=usePortal(),[selected,setSelected]=useState()
  const apps=data.applications,count=s=>apps.filter(a=>a.status===s).length
  const jobs=data.opportunities.filter(j=>live(j)&&!apps.some(a=>a.opportunity_id===j.id))
    .sort((a,b)=>overlap(me.skills,b.required_skills).percent-overlap(me.skills,a.required_skills).percent)
  const saved=data.bookmarks.filter(b=>data.opportunities.some(j=>j.id===b.opportunity_id))
  return <>
    <div className="hero"><Flight/><div><h1>Welcome back, {me.full_name.split(' ')[0]}! <span>👋</span></h1>
      <p>{me.verified?'Here’s what’s happening with your campus placements.':'Complete your academic profile to get verified for applications.'}</p>
      <Link className="btn primary" to={me.verified?'/opportunities':'/profile'}>{me.verified?'Explore opportunities':'Complete profile'}<ArrowRight size={16}/></Link>
    </div></div>
    <Stats items={[[ 'Applications',apps.length,Files,'purple','/applications'],['Shortlisted',count('shortlisted'),UserRoundCheck,'mint','/applications?status=shortlisted'],['Interviews',count('interview'),CalendarCheck,'sky','/applications?status=interview'],['Saved jobs',saved.length,Bookmark,'peach','/saved']]}/>
    <div className="split">
      <div className="stack">
        <Panel title="Recommended for you" action={<More to="/opportunities"/>}>
          {jobs.slice(0,3).map(job=><JobRow key={job.id} job={job} open={setSelected}/>)}
          {!jobs.length&&<Empty title="No new matches yet">Open listings will appear here.</Empty>}
        </Panel>
        <Panel title="Recent applications" action={<More to="/applications"/>}>
          {apps.slice(0,4).map(a=>{const j=data.opportunities.find(job=>job.id===a.opportunity_id);return <Link key={a.id} to={'/applications?id='+a.id} className="listrow"><Mark company={j?.company}/><div className="grow"><h3>{j?.title}</h3><p>{j?.company} · {day(a.created_at)}</p></div><Badge status={a.status}/></Link>})}
          {!apps.length&&<Empty title="No applications yet"/>}
        </Panel>
      </div>
      <div className="stack"><Breakdown apps={apps}/><Agenda/></div>
    </div>
    {selected&&<JobModal job={selected} close={()=>setSelected(null)}/>}
  </>
}
export default function Dashboard(){
  const {me,data}=usePortal()
  if(me.role==='student')return <StudentHome/>
  const recruit=me.role==='recruiter',admin=me.role==='admin'
  const jobs=data.opportunities,apps=data.applications,{students,placed,verified,demand}=cohort(data)
  const approvals=data.profiles.filter(p=>['recruiter','faculty'].includes(p.role)&&!p.verified)
  const items=recruit?[
    ['Live listings',jobs.filter(live).length,BriefcaseBusiness,'purple','/postings'],['Applicants',apps.length,Users,'mint','/applicants'],
    ['Interviews',apps.filter(a=>a.status==='interview').length,CalendarDays,'sky','/calendar'],['In review',jobs.filter(j=>j.status==='pending').length,Clock,'peach','/postings']
  ]:[
    ['Students',students.length,GraduationCap,'purple','/students'],['Placed',placed,CheckCheck,'mint','/analytics'],
    [admin?'Pending approvals':'Verified',admin?approvals.length:verified,Users,'sky',admin?'/approvals':'/students'],
    ['Open roles',jobs.filter(live).length,Building2,'peach',admin?'/moderation':'/analytics']
  ]
  return <><Head title={recruit?'Recruitment overview':admin?'Placement overview':me.department+' overview'} sub={me.full_name+' · '+(recruit?'Industry partner':admin?'Placement cell':'Faculty')}>
    <Link className="btn primary" to={recruit?'/postings':admin?'/approvals':'/students'}>{recruit?'Manage listings':admin?'Review accounts':'Verify records'}<ArrowRight size={16}/></Link>
  </Head><Stats items={items}/><div className="split"><div className="stack">
    {recruit||admin?<Panel title={admin?'Listing review':'Recent listings'} action={<More to={admin?'/moderation':'/postings'}/>}>
      {jobs.slice().sort((a,b)=>Number(b.status==='pending')-Number(a.status==='pending')).slice(0,6).map(j=><Link className="listrow" key={j.id} to={admin?'/moderation':'/applicants?job='+j.id}><Mark company={j.company}/><div className="grow"><h3>{j.title}</h3><p>{j.company} · {apps.filter(a=>a.opportunity_id===j.id).length} applications</p></div><Badge status={j.status}/></Link>)}
      {!jobs.length&&<Empty title="No listings yet"/>}
    </Panel>:<Panel title="Industry demand" action={<More to="/analytics"/>}>{demand.slice(0,6).map(s=><div className="listrow" key={s.name}><ClipboardList size={18}/><div className="grow"><b>{s.name}</b><p>{s.coverage} of {students.length} students list this skill</p></div><Badge tone="blue">{s.jobs} jobs</Badge></div>)}{!demand.length&&<Empty title="No live demand"/>}</Panel>}
    </div><div className="stack"><Agenda/></div></div></>
}
