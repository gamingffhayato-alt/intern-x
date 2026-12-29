import React,{useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {FileUp,FileText,Plus,CalendarDays,CheckCircle2,ArrowUpRight} from 'lucide-react'
import {Head,Tags,Badge,Panel,Empty,Button,Field,Modal,usePortal,useTask} from '../components/UI'
import {JobTable,JobModal,RoleTitle} from '../components/Opportunity'
import {Table,SearchBox,Filter,ClearFilters,StatusFilter,PeriodFilter} from '../components/Table'
import {csv,day,live,upcoming} from '../lib/metrics'
import {windowsFor} from '../lib/insights'
import {upload,savePdf} from '../lib/client'

export function Listings(){
  const {data}=usePortal(),{pathname,search}=useLocation()
  const saved=pathname==='/saved'
  const [query,setQuery]=useState(''),[kind,setKind]=useState(''),[state,setState]=useState('')
  const [selected,setSelected]=useState(()=>data.opportunities.find(j=>j.id===new URLSearchParams(search).get('job')))
  const jobs=data.opportunities.filter(j=>saved?data.bookmarks.some(b=>b.opportunity_id===j.id):live(j))
  const submitted=new Set(data.applications.map(a=>a.opportunity_id))
  const filtered=jobs.filter(j=>(!kind||j.type===kind)&&(!state||(state==='applied'?submitted.has(j.id):!submitted.has(j.id)))
    &&[j.company,j.title,j.location,...j.required_skills].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <><Head title={saved?'Saved jobs':'Opportunities'} sub="Skill match compares the required skills with the skills on the profile."/>
    <Panel>
      <div className="filters">
        <SearchBox value={query} onChange={setQuery} placeholder="Search roles, companies, locations or skills"/>
        <Filter label="Opportunity type" value={kind} onChange={setKind}><option value="">All types</option><option>Internship</option><option>Placement</option></Filter>
        <Filter label="Application status" value={state} onChange={setState}><option value="">All statuses</option><option value="new">Not applied</option><option value="applied">Applied</option></Filter>
      </div>
      <JobTable jobs={filtered} open={setSelected} empty={jobs.length?<ClearFilters onClear={()=>{setQuery('');setKind('');setState('')}}/>:saved?<Empty title="No saved roles yet."><Link to="/opportunities" className="btn secondary">Explore opportunities</Link></Empty>:<Empty title="No open roles at the moment."/>}/>
    </Panel>
    {selected&&<JobModal job={selected} close={()=>setSelected(null)}/>}
  </>
}
export function Applications(){
  return <><Head title="Applications" sub="Review progress, interview times and ATS feedback."/><Panel><ApplicationTable/></Panel></>
}
export function ApplicationTable({compact=false}){
  const {data,mutate}=usePortal(),{search}=useLocation()
  const params=new URLSearchParams(compact?'':search)
  const [filter,setFilter]=useState(params.get('status')||''),[q,setQ]=useState(''),[days,setDays]=useState(params.get('days')||'')
  const [id,setId]=useState(params.get('id')),[busy,run]=useTask()
  const jobs=new Map(data.opportunities.map(j=>[j.id,j]))
  const all=days?windowsFor(data.applications,Number(days)).current:data.applications
  const apps=all.map(a=>({...a,job:jobs.get(a.opportunity_id)})).filter(a=>(!filter||filter===a.status)&&
    [a.job?.title,a.job?.company].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  const selected=apps.find(a=>a.id===id)
  const columns=[
    {key:'title',label:'Opportunity',sort:a=>a.job?.title,render:a=><RoleTitle job={a.job}/>},
    {key:'date',label:'Applied',className:'num',sort:a=>a.created_at,render:a=>day(a.created_at)},
    {key:'ats',label:'ATS score',className:'num',sort:a=>a.ats_score,render:a=>a.ats_score==null?'—':a.ats_score+'%'},
    {key:'interview',label:'Interview',className:'num',sort:a=>a.interview_at,render:a=>day(a.interview_at,true)},
    {key:'status',label:'Status',sort:a=>a.status,render:a=><Badge status={a.status}/>},
    {key:'go',label:'',className:'end',render:()=> <ArrowUpRight size={15}/>}
  ]
  return <>
    {!compact&&<div className="filters"><SearchBox value={q} onChange={setQ} placeholder="Search roles or companies"/><StatusFilter value={filter} onChange={setFilter}/><PeriodFilter value={days} onChange={setDays}/></div>}
    <Table label="Applications" compact={compact} rows={compact?apps.sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,5):apps}
      columns={columns} initial={['date','desc']} onOpen={row=>setId(row.id)}
      empty={data.applications.length?<ClearFilters onClear={()=>{setQ('');setFilter('');setDays('')}}/>:<Empty title="No applications submitted yet."><Link to="/opportunities" className="btn secondary">Explore opportunities</Link></Empty>}/>
    {selected&&<Modal drawer title="Application details" close={()=>setId(null)}><div className="stack">
      <div className="rowline"><RoleTitle job={selected.job}/></div>
      <Badge status={selected.status}/>
      <dl className="specs"><dt>Applied</dt><dd>{day(selected.created_at,true)}</dd><dt>ATS match</dt><dd>{selected.ats_score==null?'—':selected.ats_score+'%'}</dd>
        {selected.interview_at&&<><dt>Interview</dt><dd>{day(selected.interview_at,true)}</dd></>}</dl>
      <p>{selected.ai_feedback_json?.summary}</p>
      {selected.ai_feedback_json?.missing_skills?.length>0&&<div><h3>Missing skills</h3><Tags items={selected.ai_feedback_json.missing_skills}/></div>}
      {selected.ai_feedback_json?.improvement_tips?.map((tip,i)=><p key={i}>{i+1}. {tip}</p>)}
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
      <Link to="/scanner" className="more">Open ATS scanner <ArrowUpRight size={14}/></Link>
    </div></Panel><Panel title="Skill map"><div className="pad">{me.skills.length?<Tags items={me.skills}/>:<Empty title="No skills listed."><Button kind="secondary" onClick={()=>document.querySelector('textarea[name=skills]').focus()}>Add skills</Button></Empty>}</div></Panel></div></div>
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
    <Panel>{events.map(e=><div key={e.id} className="listrow wrap"><CalendarDays size={22}/><div className="grow"><h3>{e.title}</h3><p><time>{day(e.starts_at,true)}</time> · {e.venue}</p><p>{e.details}</p></div>
      {admin&&e.type==='Drive'?<Button kind="danger" busy={busy} onClick={()=>{if(confirm('Cancel this drive?'))run(()=>mutate('cancel',{id:e.id},'Drive cancelled'))}}>Cancel drive</Button>:<Badge tone="neutral">{e.type}</Badge>}
    </div>)}{!events.length&&<Empty title="Nothing scheduled"/>}</Panel>
    {creating&&<Modal drawer title="New campus drive" close={()=>setCreating(false)}><form className="stack" onSubmit={create}><Field label="Title" name="title" required maxLength={120}/><Field label="Venue" name="venue" required maxLength={150}/><Field label="Start time" name="starts_at" type="datetime-local" required/><Field label="Details" name="details" maxLength={1000}/><Button busy={busy}>Publish drive</Button></form></Modal>}
  </>
}
