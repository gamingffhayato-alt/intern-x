import React,{useState} from 'react'
import {Head,Panel,Empty,Badge,Button,Tags,usePortal,useTask} from '../components/UI'
import {cohort} from '../lib/metrics'
import {Users,GraduationCap,CheckCheck,ListChecks} from 'lucide-react'
import {Stats} from './Dashboard'

export function Records(){
  const {me,data,mutate}=usePortal(),[busy,run]=useTask()
  const {students}=cohort(data)
  return <><Head title="Student records" sub={(me.role==='admin'?'All departments':me.department)+' · Verify academic details against institutional records.'}/>
    <Panel>{students.map(s=><div className="listrow wrap" key={s.id}><div className="grow"><h3>{s.full_name}</h3><p>{s.email} · {s.department}</p><p>{s.degree||'No degree'} · {s.graduation_year||'Year missing'} · CGPA {s.cgpa??'—'}</p><Tags items={s.skills}/></div>
      <Badge tone={s.verified?'green':'pending'}>{s.verified?'Verified':'Pending'}</Badge>
      <Button kind={s.verified?'secondary':'primary'} disabled={!s.degree||s.cgpa==null||!s.graduation_year} busy={busy} onClick={()=>run(()=>mutate('verify_profile',{target:s.id,approved:!s.verified},'Academic status updated'))}>{s.verified?'Revoke':'Verify record'}</Button>
    </div>)}{!students.length&&<Empty title="No matching department records"/>}</Panel>
  </>
}
export function Analytics(){
  const {me,data}=usePortal(),[department,setDepartment]=useState('')
  const departments=[...new Set(data.profiles.filter(p=>p.role==='student').map(p=>p.department).filter(Boolean))]
  const {students,apps,active,placed,assessment,demand}=cohort({...data,profiles:data.profiles.filter(p=>!department||p.department===department)})
  const n=students.length
  return <><Head title="Placement analytics" sub={me.role==='faculty'?me.department:'Campus-wide outcomes and department comparisons'}>
    {me.role==='admin'&&<select aria-label="Department" value={department} onChange={e=>setDepartment(e.target.value)}><option value="">All departments</option>{departments.map(d=><option key={d}>{d}</option>)}</select>}</Head>
    <Stats items={[[ 'Students',n,GraduationCap,'purple'],['Applied',active,Users,'mint'],['Placed',placed,CheckCheck,'sky'],['Avg. quiz',assessment,ListChecks,'peach']]}/>
    <div className="split"><Panel title="Skill gaps against open roles">
      {demand.map(s=><div className="listrow" key={s.name}><div className="grow"><h3>{s.name}</h3><p>{s.jobs} open roles · {s.coverage} of {n} students list this skill</p><progress max={n||1} value={s.coverage}/></div><Badge tone="blue">{n-s.coverage} missing</Badge></div>)}
      {!demand.length&&<Empty title="No open roles to compare"/>}
    </Panel><Panel title="Placement outcomes"><div className="pad stack"><div className="score"><strong>{n?Math.round(100*placed/n)+'%':'—'}</strong>Placement rate</div><p>{placed} distinct students placed out of {n} enrolled.</p><p>{apps.length} applications excluding withdrawals.</p><p>{apps.filter(a=>a.status==='interview').length} applications at interview stage.</p><p className="hint">Skill coverage uses self-reported skills. Unlisted skills are possible gaps that need further assessment.</p></div></Panel></div>
  </>
}
