import React,{createContext,useContext,useEffect,useRef,useState} from 'react'
import {X,CheckCircle2,AlertCircle,LoaderCircle,Inbox,ArrowRight} from 'lucide-react'
import {Link} from 'react-router-dom'
import {labels} from '../lib/metrics'

export const Context=createContext(null)
export const usePortal=()=>useContext(Context)
export function Logo({small=false}){
  return <div className="logo"><svg width="35" height="35" viewBox="0 0 40 40" aria-hidden="true">
    <path fill="#6947ec" d="M1 3h12l25 34H26L1 3Z"/><path fill="#977bff" d="M26 3h12L26 19l-6-8z"/>
    <path fill="#5030ce" d="M13 37H1l12-16 6 8z"/>
  </svg>{!small&&<span>Intern <b>X</b></span>}</div>
}
export function Badge({status,children,tone=''}){return <span className={'badge '+(tone||status)}>{children||labels[status]||status}</span>}
export function Empty({title='Nothing here yet',children}){return <div className="empty"><Inbox size={27}/><strong>{title}</strong>{children}</div>}
export function Loading(){return <div className="loading" aria-label="Loading workspace" role="status"><div/><div/><div/><div/><div/><div/></div>}
export function Toast({message,clear}){
  const Icon=message?.error?AlertCircle:CheckCircle2
  return message&&<div className={'toast '+(message.error?'fail':'')} role="status"><Icon size={20}/><span>{message.text}</span><button onClick={clear} aria-label="Dismiss"><X size={16}/></button></div>
}
export function Button({children,className='',busy,kind='primary',...props}){
  return <button {...props} disabled={busy||props.disabled} className={'btn '+kind+' '+className}>{busy?<><LoaderCircle className="animate-spin" size={16}/>Working…</>:children}</button>
}
export function More({to,children='View all'}){return <Link className="more" to={to}>{children}<ArrowRight size={15}/></Link>}
export function Head({title,sub,children}){return <div className="page-head"><div><h1>{title}</h1>{sub&&<p>{sub}</p>}</div>{children}</div>}
export function Panel({title,action,children,className=''}){return <section className={'panel '+className}>{title&&<div className="panel-head"><h2>{title}</h2>{action}</div>}{children}</section>}
export function Field({label,children,...props}){return <label className="field"><span>{label}</span>{children||<input {...props}/>}</label>}
export function Tags({items}){return <div className="tags">{items.map(s=><span key={s}>{s}</span>)}</div>}
export function Modal({title,close,children}){
  const {toast,setToast}=usePortal()
  const ref=useRef()
  useEffect(()=>{const node=ref.current;node.showModal();return ()=>node.close()},[])
  return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}} aria-label={title}>
    <div className="modal-content"><div className="panel-head"><h2>{title}</h2><button className="icon" aria-label="Close" onClick={close}><X size={19}/></button></div>{children}</div>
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
  render(){return this.state.failed?<main className="center"><Panel><h2>Something went wrong</h2><p>Reload the workspace to try again.</p><Button onClick={()=>location.reload()}>Reload</Button></Panel></main>:this.props.children}
}

