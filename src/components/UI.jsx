import React,{createContext,useContext,useEffect,useRef,useState} from 'react'
import {X,CheckCircle2,AlertCircle,Inbox,ArrowUpRight,Sun,Moon,RefreshCw} from 'lucide-react'
import {Link,useLocation} from 'react-router-dom'
import {labels} from '../lib/metrics'

export const Context=createContext(null)
export const usePortal=()=>useContext(Context)

export function Logo(){
  return <div className="logo" aria-label="Intern X">
    <svg viewBox="0 0 32 28" width="27" height="24" aria-hidden="true" fill="currentColor">
      <path d="M0 1h9l23 26h-9zM23 1h9L21 13l-4.5-5zM9 27H0l11-12 4.5 5z"/>
    </svg><span>Intern X</span>
  </div>
}
export function ThemeToggle(){
  const [light,setLight]=useState(()=>typeof document!=='undefined'&&document.documentElement.dataset.theme==='light')
  function toggle(){
    const next=light?'dark':'light'
    document.documentElement.dataset.theme=next
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',light?'#09090b':'#ffffff')
    try{localStorage.setItem('internx.theme',next)}catch{}
    setLight(!light)
  }
  const label='Use '+(light?'dark':'light')+' theme'
  return <button type="button" className="icon" title={label} aria-label={label} onClick={toggle}>{light?<Moon/>:<Sun/>}</button>
}
export function Badge({status,children,tone=''}){
  return <span className={'badge '+(tone||status||'')}>{children||labels[status]||status}</span>
}
export function Empty({title,children,icon:Icon=Inbox}){
  const {refresh,notify}=usePortal()
  return <div className="empty"><Icon size={22}/><p>{title}</p>
    {children||<Button kind="secondary" onClick={()=>refresh().then(()=>notify('Data refreshed')).catch(()=>{})}><RefreshCw/>Refresh</Button>}
  </div>
}
export function SkeletonRows({count=5,cols=5}){
  return <div aria-hidden="true">{Array.from({length:count},(_,i)=><div className="skrow" key={i} style={{gridTemplateColumns:'2fr repeat('+(cols-1)+',1fr)'}}>{Array.from({length:cols},(_,n)=><i className="pulse" key={n}/>)}</div>)}</div>
}
export function Loading({role}){
  const {pathname}=useLocation()
  const home=pathname==='/',analytics=pathname==='/analytics',scan=pathname==='/scanner'
  const paired=['/profile','/assessments','/scanner','/analytics'].includes(pathname)
  const columns={'/opportunities':8,'/saved':8,'/applications':6,'/applicants':7,'/postings':7,'/moderation':7,'/approvals':5,'/students':7}
  const cols=columns[pathname]||({student:7,recruiter:7,admin:5,faculty:7}[role]||5)
  const chart=<Panel><div className="pulse mockchart"/></Panel>
  return <div className="shell loading" role="status" aria-label="Loading workspace">
    <aside><div className="brand"><Logo/></div><SkeletonRows count={8} cols={2}/></aside>
    <div className="workspace"><header><i className="pulse"/></header><main className="content">
      <div className="page-head"><i className="pulse"/><i className="pulse"/></div>
      {(home||analytics)&&<div className="stats">{[1,2,3,4].map(i=><div className="stat" key={i}><i className="pulse"/><i className="pulse"/><i className="pulse"/></div>)}</div>}
      {home&&<div className="charts">{chart}<Panel><SkeletonRows count={5} cols={2}/></Panel></div>}
      {paired?<div className={scan?'workbench':'split'}>{[0,1].map(i=><Panel key={i}><div className="panel-head"><i className="pulse"/></div>
        {scan&&i===0?<><div className="pulse mockchart"/><SkeletonRows count={4} cols={2}/></>:<SkeletonRows count={scan?9:6} cols={2}/>}
      </Panel>)}</div>:<Panel>
        {pathname!=='/calendar'&&<><div className="panel-head"><i className="pulse"/></div><div className="skhead"><SkeletonRows count={1} cols={cols}/></div></>}
        <SkeletonRows count={home?5:10} cols={pathname==='/calendar'?2:cols}/>
      </Panel>}
    </main></div>
  </div>
}
export function Toast({message,clear}){
  const Icon=message?.error?AlertCircle:CheckCircle2
  return message&&<div className="toast" role={message.error?'alert':'status'}><Icon size={16}/><span>{message.text}</span><button onClick={clear} aria-label="Dismiss"><X size={15}/></button></div>
}
export function Button({children,className='',busy,kind='primary',...props}){
  return <button {...props} disabled={busy||props.disabled} aria-busy={!!busy} className={'btn '+kind+' '+className}>{busy?'Working…':children}</button>
}
export function More({to,children='View all'}){return <Link className="more" to={to}>{children}<ArrowUpRight size={14}/></Link>}
export function Head({title,sub,children}){return <div className="page-head"><div><h1>{title}</h1>{sub&&<p>{sub}</p>}</div>{children}</div>}
export function Panel({title,action,children,className=''}){return <section className={'panel '+className}>{title&&<div className="panel-head"><h2>{title}</h2>{action}</div>}{children}</section>}
export function Field({label,children,...props}){return <label className="field"><span>{label}</span>{children||<input {...props}/>}</label>}
export function Tags({items,tone=''}){return <div className={'tags '+tone}>{items.map((s,i)=><span key={i}>{s}</span>)}</div>}
export function Modal({title,close,children,drawer=false}){
  const {toast,setToast}=usePortal()
  const ref=useRef()
  useEffect(()=>{
    const node=ref.current,previous=document.activeElement
    node.showModal()
    node.querySelector('[autofocus],input[type="search"]')?.focus()
    return ()=>{node.close();previous?.focus({preventScroll:true})}
  },[])
  return <dialog ref={ref} className={drawer?'drawer':''} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{
    if(e.target!==ref.current)return
    const box=e.target.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)close()
  }} aria-label={title}>
    <div className="modal-content"><div className="panel-head"><h2>{title}</h2><button className="icon" aria-label="Close" onClick={close}><X/></button></div>{children}</div>
    <Toast message={toast} clear={()=>setToast(null)}/>
  </dialog>
}
export function useTask(){
  const {notify}=usePortal()
  const [busy,setBusy]=useState(false)
  const lock=useRef(false)
  const run=async fn=>{
    if(lock.current)return
    lock.current=true;setBusy(true)
    try{return await fn()}catch(e){notify(e.message||'Please try again.',true)}
    finally{lock.current=false;setBusy(false)}
  }
  return [busy,run]
}
export class Boundary extends React.Component{
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<main className="center"><Panel><h2>Workspace unavailable</h2><p>Reload to try again.</p><Button onClick={()=>location.reload()}>Reload</Button></Panel></main>:this.props.children}
}
