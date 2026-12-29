export const roles={student:'Student',recruiter:'Industry partner',faculty:'Academician',admin:'Placement cell'}
export const labels={applied:'Applied',shortlisted:'Shortlisted',interview:'Interview',rejected:'Rejected',placed:'Placed',withdrawn:'Withdrawn',open:'Open',pending:'Pending',closed:'Closed'}
export const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
export const live=job=>job.status==='open' && job.deadline>=today()
export const day=(value,time=false)=>value?new Date(/^\d{4}-\d{2}-\d{2}$/.test(value)?value+'T00:00:00':value).toLocaleString('en-IN',{day:'numeric',month:'short',...(time?{hour:'numeric',minute:'2-digit'}:{})}):'—'
export const csv=s=>[...new Map(s.split(',').map(v=>v.trim()).filter(Boolean).map(v=>[v.toLowerCase(),v])).values()]
export const overlap=(skills,required)=>{
  const known=new Set(skills.map(s=>s.trim().toLowerCase()))
  const matched=required.filter(s=>known.has(s.trim().toLowerCase()))
  return {matched,missing:required.filter(s=>!matched.includes(s)),percent:required.length?Math.round(100*matched.length/required.length):0}
}
export function ranking(app,person,job){
  const fit=overlap(person?.skills||[],job?.required_skills||[]).percent
  return {fit,rank:app.ats_score==null?fit:Math.round(app.ats_score*.6+fit*.4)}
}
export function cohort(data) {
  const students=data.profiles.filter(p=>p.role==='student')
  const ids=new Set(students.map(p=>p.id))
  const apps=data.applications.filter(a=>ids.has(a.student_id)&&a.status!=='withdrawn')
  const demand=new Map()
  for(const job of data.opportunities.filter(live)){
    for(const skill of csv(job.required_skills.join(','))){
      const key=skill.toLowerCase()
      if(!demand.has(key)) demand.set(key,{name:skill,jobs:0,coverage:students.filter(p=>overlap(p.skills,[skill]).percent).length})
      demand.get(key).jobs++
    }
  }
  const placed=new Set(apps.filter(a=>a.status==='placed').map(a=>a.student_id)).size
  const active=new Set(apps.map(a=>a.student_id)).size
  const verified=students.filter(p=>p.verified).length
  const completed=data.assessments.filter(q=>q.score!=null&&ids.has(q.student_id))
  return {students,apps,placed,active,verified,assessment:completed.length?Math.round(completed.reduce((n,q)=>n+q.score,0)/completed.length)+'%':'—',
    demand:[...demand.values()].sort((a,b)=>b.jobs-a.jobs||a.coverage-b.coverage)}
}
export function upcoming(data) {
  return [...data.drives.map(d=>({...d,type:'Drive'})),...data.applications.filter(a=>a.status==='interview').map(a=>{
    const j=data.opportunities.find(o=>o.id===a.opportunity_id)
    return {id:a.id,title:(j?.company||'Campus')+' interview',venue:j?.title,starts_at:a.interview_at,type:'Interview'}
  })].filter(e=>Date.parse(e.starts_at)>Date.now()).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at))
}

