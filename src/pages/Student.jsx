import React,{useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {Search,FileUp,FileText,Plus,CalendarDays,CheckCircle2} from 'lucide-react'
import {Head,Tags,Badge,Panel,Empty,Button,Field,Modal,usePortal,useTask} from '../components/UI'
import {JobRow,JobModal,Mark} from '../components/Opportunity'
import {csv,labels,day,live,upcoming,overlap} from '../lib/metrics'
import {upload,savePdf} from '../lib/client'

export function Listings(){
  const {data,me}=usePortal(),{pathname,search}=useLocation()
  const saved=pathname==='/saved'
  const [query,setQuery]=useState(''),[kind,setKind]=useState(''),[sort,setSort]=useState('match')
  const [selected,setSelected]=useState(()=>data.opportunities.find(j=>j.id===new URLSearchParams(search).get('job')))
  const filtered=data.opportunities.filter(j=>(saved?data.bookmarks.some(b=>b.opportunity_id===j.id):live(j))
    &&(!kind||j.type===kind)&&[j.company,j.title,j.location,...j.required_skills].join(' ').toLowerCase().includes(query.toLowerCase()))
  filtered.sort((a,b)=>sort==='date'?a.deadline.localeCompare(b.deadline):overlap(me.skills,b.required_skills).percent-overlap(me.skills,a.required_skills).percent)
  return <><Head title={saved?'Saved jobs':'Explore opportunities'} sub="Match percentages show how many required skills appear in the student profile."/>
    <div className="filters"><label className="search"><Search size={18}/><input aria-label="Find opportunities" placeholder="Search by role, company, location or skill" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <select aria-label="Opportunity type" value={kind} onChange={e=>setKind(e.target.value)}><option value="">All types</option><option>Internship</option><option>Placement</option></select>
      <select aria-label="Sort" value={sort} onChange={e=>setSort(e.target.value)}><option value="match">Best match</option><option value="date">Deadline first</option></select></div>
    <Panel title={filtered.length+(filtered.length===1?' opportunity':' opportunities')}>{filtered.map(job=><JobRow job={job} key={job.id} open={setSelected}/>)}
      {!filtered.length&&<Empty title={saved?'No saved jobs found':'No matching opportunities'}>{saved?<Link to="/opportunities" className="more">Explore open roles</Link>:<button className="more" onClick={()=>{setQuery('');setKind('')}}>Reset filters</button>}</Empty>}
    </Panel>
    {selected&&<JobModal job={selected} close={()=>setSelected(null)}/>}
  </>
}
export function Applications(){
  const {data,mutate}=usePortal(),{search}=useLocation()
  const [filter,setFilter]=useState(new URLSearchParams(search).get('status')||'')
  const [id,setId]=useState(new URLSearchParams(search).get('id')),[busy,run]=useTask()
  const apps=data.applications.filter(a=>!filter||filter===a.status)
  const selected=apps.find(a=>a.id===id)
  return <><Head title="My applications" sub="Review progress, interviews and ATS feedback.">
    <select aria-label="Status" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All statuses</option>{Object.keys(labels).slice(0,6).map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></Head>
    <Panel>{apps.map(a=>{
      const job=data.opportunities.find(j=>j.id===a.opportunity_id)
      return <button key={a.id} className="listrow" onClick={()=>setId(a.id)}><Mark company={job?.company}/><div className="grow"><h3>{job?.title}</h3><p>{job?.company} · {day(a.created_at)} · ATS {a.ats_score??'—'}%</p>{a.interview_at&&<p>Interview · {day(a.interview_at,true)}</p>}</div><Badge status={a.status}/></button>
    })}{!apps.length&&<Empty title="No applications here"><Link to="/opportunities" className="more">Explore opportunities</Link></Empty>}</Panel>
    {selected&&<Modal title={data.opportunities.find(j=>j.id===selected.opportunity_id)?.title||'Application'} close={()=>setId(null)}><div className="stack">
      <Badge status={selected.status}/><h2>ATS match · {selected.ats_score}%</h2><p>{selected.ai_feedback_json?.summary}</p>
      {selected.ai_feedback_json?.missing_skills?.length>0&&<div><h3>Missing skills</h3><Tags items={selected.ai_feedback_json.missing_skills}/></div>}
      {selected.ai_feedback_json?.improvement_tips?.map((tip,i)=><p key={i}>{i+1}. {tip}</p>)}
      {selected.interview_at&&<p>Interview · {day(selected.interview_at,true)}</p>}
      {['applied','shortlisted','interview'].includes(selected.status)&&<Button kind="danger" busy={busy} onClick={()=>{if(confirm('Withdraw this application permanently?'))run(async()=>{await mutate('change_application',{app_id:selected.id,decision:'withdrawn'},'Application withdrawn');setId(null)})}}>Withdraw application</Button>}
    </div></Modal>}
  </>
}
export function Profile(){
  const {me,mutate,notify,refresh,demo}=usePortal(),[busy,run]=useTask()
  function save(e){
    e.preventDefault()
    const fields=Object.fromEntries(new FormData(e.currentTarget))
    run(()=>mutate('profile',{...fields,full_name:fields.full_name.trim(),department:fields.department.trim(),skills:csv(fields.skills),cgpa:Number(fields.cgpa),graduation_year:Number(fields.graduation_year)},'Profile saved'))
  }
  function add(e){
    const file=e.target.files[0];e.target.value=''
    if(file)run(async()=>{await upload(file,me);await refresh();notify('Resume uploaded')})
  }
  return <><Head title="My profile" sub="Academic changes require a new verification. Skill updates do not.">
    <Badge tone={me.verified?'green':'pending'}>{me.verified&&<CheckCircle2 size={14}/>}{me.verified?'Academics verified':'Awaiting verification'}</Badge></Head>
    <div className="split"><Panel title="Academic details">
      <form onSubmit={save} className="pad stack"><Field name="full_name" label="Full name" required maxLength={100} defaultValue={me.full_name}/><Field label="Email" disabled value={me.email}/>
        <div className="pair"><Field name="department" label="Department" defaultValue={me.department} required maxLength={100}/><Field name="degree" label="Degree" defaultValue={me.degree} required placeholder="B.Tech"/></div>
        <div className="pair"><Field name="graduation_year" label="Graduation year" defaultValue={me.graduation_year??''} type="number" min="1990" max="2100" required/><Field name="cgpa" label="CGPA (out of 10)" defaultValue={me.cgpa??''} type="number" min={0} max={10} step=".01" required/></div>
        <Field label="Skills, separated by commas"><textarea name="skills" rows="3" defaultValue={me.skills.join(', ')} placeholder="React, SQL, Git"/></Field>
        <Button busy={busy}>Save changes</Button>
      </form>
    </Panel><div className="stack"><Panel title="Resume"><div className="pad stack">
      <label className="drop"><FileUp/><b>{me.resume_url?'Replace PDF':'Upload resume'}</b><span>PDF · 5 MB maximum</span><input type="file" accept=".pdf,application/pdf" onChange={add} disabled={busy}/></label>
      {me.resume_url&&<Button kind="secondary" onClick={()=>run(()=>savePdf(me.resume_url))}><FileText size={17}/>Download resume</Button>}
      <p className="hint">{demo?'Local demo files stay in memory until reload.':'Use selectable text and up to 15 pages. Existing applications retain the PDF submitted.'}</p>
      <Link to="/scanner" className="more">Open ATS scanner →</Link>
    </div></Panel><Panel title="Skill map"><div className="pad"><Tags items={me.skills}/></div></Panel></div></div>
  </>
}
export function Calendar(){
  const {me,data,mutate}=usePortal(),[creating,setCreating]=useState(false),[busy,run]=useTask()
  const admin=me.role==='admin',events=upcoming(data)
  function create(e){
    e.preventDefault()
    const fields=Object.fromEntries(new FormData(e.currentTarget))
    run(async()=>{
      if(Date.parse(fields.starts_at)<=Date.now())throw Error('Choose a future date.')
      await mutate('drive',{...fields,starts_at:new Date(fields.starts_at).toISOString()},'Campus drive added')
      setCreating(false)
    })
  }
  return <><Head title="Campus drives" sub="Upcoming drives and scheduled interviews in local time.">{admin&&<Button onClick={()=>setCreating(true)}><Plus size={16}/>Add drive</Button>}</Head>
    <Panel>{events.map(e=><div key={e.id} className="listrow wrap"><CalendarDays size={22}/><div className="grow"><h3>{e.title}</h3><p>{day(e.starts_at,true)} · {e.venue}</p><p>{e.details}</p></div>
      {admin&&e.type==='Drive'?<Button kind="danger" busy={busy} onClick={()=>{if(confirm('Cancel this drive?'))run(()=>mutate('cancel',{id:e.id},'Drive cancelled'))}}>Cancel drive</Button>:<Badge tone="blue">{e.type}</Badge>}
    </div>)}{!events.length&&<Empty title="Nothing scheduled"/>}</Panel>
    {creating&&<Modal title="New campus drive" close={()=>setCreating(false)}><form className="stack" onSubmit={create}><Field label="Title" name="title" required maxLength={120}/><Field label="Venue" name="venue" required maxLength={150}/><Field label="Start time" name="starts_at" type="datetime-local" required/><Field label="Details" name="details" maxLength={1000}/><Button busy={busy}>Publish drive</Button></form></Modal>}
  </>
}
