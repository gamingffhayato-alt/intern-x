import React,{useCallback,useEffect,useRef,useState} from 'react'
import {Route,Routes,Navigate,useNavigate} from 'react-router-dom'
import {Context,Loading,Toast,Button,Panel} from './components/UI'
import {demo,configured,supabase,unwrap,load,write} from './lib/client'
import Layout from './components/Layout'
import Auth from './pages/Auth'
import Dashboard from './pages/Dashboard'
import {Profile,Listings,Applications,Calendar} from './pages/Student'
import Scanner from './pages/Scanner'
import Assessments from './pages/Assessments'
import {Postings,Applicants} from './pages/Recruiter'
import {Analytics,Records} from './pages/Faculty'
import {Moderation,Approvals} from './pages/Admin'

const pages={
  student:{opportunities:Listings,saved:Listings,applications:Applications,profile:Profile,scanner:Scanner,assessments:Assessments},
  recruiter:{postings:Postings,applicants:Applicants},
  faculty:{students:Records,analytics:Analytics},
  admin:{approvals:Approvals,moderation:Moderation,analytics:Analytics,students:Records}
}
export default function App(){
  const [uid,setUid]=useState(demo?'student':configured?undefined:null)
  const [data,setData]=useState(null),[error,setError]=useState(''),[toast,setToast]=useState(null)
  const [chat,setChat]=useState(false)
  const timer=useRef(),request=useRef(0),navigate=useNavigate()
  const notify=useCallback((text,error=false)=>{
    clearTimeout(timer.current)
    setToast({text,error})
    timer.current=setTimeout(()=>setToast(null),4500)
  },[])
  useEffect(()=>{
    if(!configured)return
    let alive=true,subscription
    supabase().then(db=>{
      if(!alive)return
      subscription=db.auth.onAuthStateChange((event,session)=>{
        setUid(session?.user.id||null)
        if(!session){setData(null);setChat(false);setError('')}
      }).data.subscription
    }).catch(e=>setError(e.message))
    return ()=>{alive=false;subscription?.unsubscribe()}
  },[])
  const refresh=useCallback(async()=>{
    if(!uid)return
    const key=++request.current
    try{
      const next=await load(uid)
      if(key===request.current){setData(next);setError('')}
    }catch(e){if(key===request.current)setError(e.message);throw e}
  },[uid])
  useEffect(()=>{
    refresh().catch(()=>{})
    const sync=()=>{if(!document.hidden&&!demo)refresh().catch(()=>{})}
    document.addEventListener('visibilitychange',sync)
    return ()=>{request.current++;document.removeEventListener('visibilitychange',sync)}
  },[refresh])
  function switchRole(role){
    if(!demo)return
    setChat(false);setData(null);navigate('/');setUid(role)
    if(uid===role)refresh().catch(()=>{})
  }
  async function logout(){
    try{
      if(demo){await write('reset',{},data?.me||{id:uid});switchRole('student');notify('Demo reset')}
      else {await unwrap((await supabase()).auth.signOut());navigate('/')}
    }catch(e){notify(e.message,true)}
  }
  async function mutate(action,params,message){
    await write(action,params,data.me,data)
    await refresh()
    if(message)notify(message)
  }
  const me=data?.me
  let body
  if(error)body=<main className="center"><Panel><h2>Workspace unavailable</h2><p>{error}</p><Button onClick={()=>location.reload()}>Retry</Button><Button kind="ghost" onClick={logout}>Sign out</Button></Panel></main>
  else if(uid===null)body=<Auth/>
  else if(!me||me.id!==uid)body=<Loading role={demo?uid:null}/>
  else if(me.role!=='student'&&!me.verified)body=<Auth pending/>
  else body=<Layout key={uid}><Routes>
    <Route path="/" element={<Dashboard/>}/>
    <Route path="/calendar" element={<Calendar/>}/>
    {Object.entries(pages[me.role]).map(([path,Page])=><Route key={path} path={'/'+path} element={<Page key={path}/>}/>)}
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></Layout>
  return <Context.Provider value={{data,me,refresh,mutate,notify,logout,switchRole,chat,setChat,demo,toast,setToast}}>
    {body}<Toast message={toast} clear={()=>setToast(null)}/>
  </Context.Provider>
}
