import React,{useState,useRef,useEffect} from 'react'
import {Link} from 'react-router-dom'
import {LineChart,Line,CartesianGrid,XAxis,YAxis,Tooltip,ReferenceLine,BarChart,Bar} from 'recharts'
import {ArrowUpRight,ArrowDownRight,Minus,CalendarDays,Files,ScanLine,BookmarkCheck,MessagesSquare,ChevronDown,ArrowRight,ChartNoAxesCombined} from 'lucide-react'
import {Head,Panel,Empty,More,usePortal} from '../components/UI'
import {JobModal,JobTable} from '../components/Opportunity'
import {live,overlap,labels} from '../lib/metrics'
import {windowsFor,average,seriesFor} from '../lib/insights'
import {ApplicationTable} from './Student'
import {ApplicantTable} from './Recruiter'
import {Records} from './Faculty'
import {Approvals} from './Admin'

const actions={
  student:['Explore opportunities','/opportunities'],recruiter:['Manage listings','/postings'],
  faculty:['View skill gaps','/analytics'],admin:['Review listings','/moderation']
}
const metrics=[
  ['Applications',Files,rows=>rows.length],
  ['Shortlisted',BookmarkCheck,rows=>rows.filter(r=>r.status==='shortlisted').length],
  ['Interviews',MessagesSquare,rows=>rows.filter(r=>r.status==='interview').length],
  ['Avg. ATS score',ScanLine,average]
]
function Stats({current,previous,days}){
  return <div className="stats">{metrics.map(([label,Icon,compute])=>{
    const value=compute(current),before=compute(previous),pct=compute===average
    const diff=before==null||value==null?null:value-before
    const Arrow=diff===0?Minus:diff>0?ArrowUpRight:ArrowDownRight
    return <section className="stat" key={label}>
      <h3><Icon/>{label}</h3>
      <div className="reading">{value==null?'—':value+(pct?'%':'')}</div>
      <div className="trend">{diff==null?'Insufficient data':<>
        <span className="mono" aria-label={(diff>0?'Increase of ':diff<0?'Decrease of ':'No change, ')+Math.abs(diff)+(pct?' points':'')}><Arrow size={13}/>{Math.abs(diff)}{pct?' pts':''}</span> vs prev. {days}d
      </>}</div>
    </section>
  })}</div>
}
function ChartTip({active,payload,label}){
  const point=payload?.[0]
  if(!active||point?.value==null)return null
  return <div className="chart-tip"><span>{label}</span><b>{point.value}{point.dataKey==='score'?'% ATS':' applications'}</b></div>
}
function Performance({rows,days,now,action}){
  const [type,setType]=useState('score'),ref=useRef(null)
  const [width,setWidth]=useState(540)
  const isScore=type==='score',avg=average(rows)
  useEffect(()=>{
    const node=ref.current
    const measure=()=>setWidth(Math.max(180,Math.floor(node.getBoundingClientRect().width)))
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(node)
    return ()=>observer.disconnect()
  },[])
  const points=seriesFor(rows,days,now)
  const min=Math.min(...points.filter(p=>p.score!==null).map(p=>p.score),70)
  const floor=Math.max(0,Math.floor(min/10)*10-10)
  const Chart=isScore?LineChart:BarChart
  const ticks=points.filter((p,i)=>i===0||i===days-1||i%Math.ceil((days-1)/(width>460?5:3))===0).map(p=>p.label)
  const empty=!rows.length||(isScore&&avg==null)
  return <Panel className="performance" title={isScore?'ATS performance':'Application volume'} action={
    <div className="segmented">{[['score','ATS score'],['count','Volume']].map(([key,label])=>
      <button key={key} aria-pressed={type===key} onClick={()=>setType(key)}>{label}</button>)}</div>}>
    <div className="plot" ref={ref}>
      {empty?<Empty icon={ChartNoAxesCombined} title={isScore?'No scored applications in this period.':'No applications in this period.'}>{action}</Empty>:
      <div role="img" aria-label={isScore?'Daily average ATS scores, period average '+avg+'%':'Daily volume, '+rows.length+' applications total'}>
        <Chart width={width} height={181} data={points} margin={{top:12,right:24,bottom:0,left:0}}>
          <CartesianGrid stroke="var(--line)" vertical={false} strokeDasharray="3 4"/>
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} height={30} ticks={ticks} minTickGap={12} stroke="var(--sub)" padding={{left:10,right:0}}/>
          <YAxis tickLine={false} axisLine={false} tickMargin={8} width={40} stroke="var(--sub)" allowDecimals={false} unit={isScore?'%':''} domain={isScore?[floor,100]:[0,'auto']} tickCount={5}/>
          <Tooltip content={<ChartTip/>} isAnimationActive={false} cursor={isScore?{stroke:'var(--muted)',strokeDasharray:'3 4'}:{fill:'var(--hover)'}}/>
          {isScore&&<ReferenceLine y={avg} stroke="var(--muted)" strokeDasharray="5 5"/>}
          {isScore?<Line dataKey="score" type="monotone" strokeWidth={2} dot={{r:3,fill:'var(--surface)',strokeWidth:1.7}} activeDot={{r:4,fill:'var(--fg)',stroke:'var(--surface)'}} connectNulls stroke="var(--fg)" isAnimationActive={false}/>:
            <Bar dataKey="count" fill="var(--fg)" maxBarSize={20} radius={[2,2,0,0]} isAnimationActive={false}/>}
        </Chart>
      </div>}
    </div>
    {!empty&&<div className="legend"><i/>{isScore?'Daily average':'Applications'}{isScore&&<><i className="dashed"/>Period average <b className="mono">{avg}%</b></>}</div>}
  </Panel>
}
function Distribution({rows,role,days,action}){
  const grouped=['applied','shortlisted','interview','placed','rejected','withdrawn'].map((key,i)=>({
    key,color:'var(--stage'+i+')',count:rows.filter(r=>r.status===key).length
  })).filter(item=>item.count||['applied','shortlisted','interview','placed'].includes(item.key))
  const to=role==='student'?'/applications':role==='recruiter'?'/applicants':null
  return <Panel title="Application status" className="distribution" action={<More to={to||'/analytics'}>{to?'View all':'Analytics'}</More>}>
    {rows.length?<div className="distribution-body">
      <div className="segments" aria-hidden="true">{grouped.filter(g=>g.count).map(g=><span key={g.key} style={{flex:g.count,background:g.color}}/>)}</div>
      <div className="stage-list">{grouped.map(({key,color,count})=>{
        const content=<><i style={{background:color}}/><span className="grow">{labels[key]}</span><b>{count}</b><small>{Math.round(100*count/rows.length)}%</small></>
        return to?<Link key={key} to={to+'?status='+key+'&days='+days}>{content}</Link>:<div key={key}>{content}</div>
      })}</div>
    </div>:<Empty title="No applications in this period.">{action}</Empty>}
  </Panel>
}
function StudentQueue(){
  const {me,data}=usePortal()
  const [job,setJob]=useState(null),[recent,setRecent]=useState(false)
  const submitted=new Set(data.applications.map(a=>a.opportunity_id))
  const fit=j=>overlap(me.skills,j.required_skills).percent
  const jobs=data.opportunities.filter(j=>live(j)&&!submitted.has(j.id)).sort((a,b)=>fit(b)-fit(a)).slice(0,5)
  return <Panel className="queue">
    <div className="panel-head"><div className="tabs">
      <button aria-pressed={!recent} onClick={()=>setRecent(false)}>Recommended roles</button>
      <button aria-pressed={recent} onClick={()=>setRecent(true)}>Recent applications</button>
    </div><More to={recent?'/applications':'/opportunities'}/></div>
    {recent?<ApplicationTable compact/>:<JobTable jobs={jobs} open={setJob} compact empty={<Empty title="No new roles available."><Link className="btn secondary" to="/opportunities">All opportunities</Link></Empty>}/>}
    {job&&<JobModal job={job} close={()=>setJob(null)}/>}
  </Panel>
}
export default function Dashboard(){
  const {me,data}=usePortal(),[days,setDays]=useState(30)
  const now=new Date(),{current,previous}=windowsFor(data.applications,days,now)
  const [label,to]=actions[me.role]
  const action=days<90?<button className="btn secondary" onClick={()=>setDays(90)}>Show last 90 days</button>:<Link className="btn secondary" to={to}>{label}</Link>
  return <>
    <Head title="Overview"><div className="actions">
      <label className="range"><CalendarDays/><select aria-label="Overview period" value={days} onChange={e=>setDays(Number(e.target.value))}>
        {[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}</select><ChevronDown/></label>
      <Link to={to} className="btn primary">{label}<ArrowRight/></Link>
    </div></Head>
    <Stats current={current} previous={previous} days={days}/>
    <div className="charts"><Performance rows={current} days={days} now={now} action={action}/><Distribution rows={current} days={days} role={me.role} action={action}/></div>
    {me.role==='student'?<StudentQueue/>:me.role==='recruiter'?<ApplicantTable compact/>:me.role==='faculty'?<Records compact/>:<Approvals compact/>}
  </>
}
