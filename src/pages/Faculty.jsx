import React,{useState} from 'react'
import {Head,Panel,Empty,Badge,usePortal} from '../components/UI'
import {cohort} from '../lib/metrics'
import People from '../components/People'
import {Users,GraduationCap,CheckCheck,ListChecks} from 'lucide-react'

export function Records({compact=false}){
  const {me}=usePortal()
  return <>{!compact&&<Head title="Student records" sub={(me.role==='admin'?'All departments':me.department)+' · Verify academic details against institutional records.'}/>}<People students compact={compact}/></>
}
export function Analytics(){
  const {me,data}=usePortal(),[department,setDepartment]=useState('')
  const departments=[...new Set(data.profiles.filter(p=>p.role==='student').map(p=>p.department).filter(Boolean))]
  const {students,apps,active,placed,assessment,demand}=cohort({...data,profiles:data.profiles.filter(p=>!department||p.department===department)})
  const n=students.length
  return <><Head title="Placement analytics" sub={me.role==='faculty'?me.department:'Campus-wide outcomes and department comparisons'}>
    {me.role==='admin'&&<select aria-label="Department" value={department} onChange={e=>setDepartment(e.target.value)}><option value="">All departments</option>{departments.map(d=><option key={d}>{d}</option>)}</select>}</Head>
    <div className="stats">{[['Students',n,GraduationCap],['Applied',active,Users],['Placed',placed,CheckCheck],['Avg. quiz',assessment,ListChecks]].map(([title,val,Icon])=><section key={title} className="stat"><h3><Icon/>{title}</h3><strong className="reading">{val}</strong></section>)}</div>
    <div className="split"><Panel title="Skill gaps against open roles">
      {demand.map(s=><div className="listrow" key={s.name}><div className="grow"><h3>{s.name}</h3><p>{s.jobs} open roles · <span className="mono">{s.coverage} of {n}</span> students list this skill</p><progress aria-label={s.name+' coverage'} max={n||1} value={s.coverage}/></div><Badge tone="neutral"><span className="mono">{n-s.coverage}</span> missing</Badge></div>)}
      {!demand.length&&<Empty title="No open roles to compare"/>}
    </Panel><Panel title="Placement outcomes"><div className="pad stack"><div className="score"><strong>{n?Math.round(100*placed/n)+'%':'—'}</strong>Placement rate</div><p>{placed} distinct students placed out of {n} enrolled.</p><p>{apps.length} applications excluding withdrawals.</p><p>{apps.filter(a=>a.status==='interview').length} applications at interview stage.</p><p className="hint">Skill coverage uses self-reported skills. Unlisted skills are possible gaps that need further assessment.</p></div></Panel></div>
  </>
}
