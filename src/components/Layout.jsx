import React,{useEffect,useState} from 'react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import {LayoutDashboard,BriefcaseBusiness,Bookmark,Files,CalendarDays,ScanLine,ListChecks,UserRound,UsersRound,ShieldCheck,ChartNoAxesCombined,PanelLeft,Search,Bell,ChevronDown,ChevronRight,LogOut,RefreshCw,Menu,X,Sparkles,GraduationCap,Check,ClipboardCheck,ChevronsUpDown,FlaskConical} from 'lucide-react'
import {Logo,usePortal,Modal,Empty} from './UI'
import {roles,upcoming,day} from '../lib/metrics'
import Copilot from './Copilot'

const nav={
  student:[['opportunities','Opportunities',BriefcaseBusiness],['applications','My applications',Files],['saved','Saved jobs',Bookmark]],
  recruiter:[['postings','My listings',BriefcaseBusiness],['applicants','Applicants',UsersRound]],
  faculty:[['students','Student records',GraduationCap],['analytics','Skill gaps',ChartNoAxesCombined]],
  admin:[['approvals','Approvals',ShieldCheck],['moderation','Listings',ClipboardCheck],['students','Student records',GraduationCap],['analytics','Analytics',ChartNoAxesCombined]]
}
export default function Layout({children}){
  const {me,data,demo,switchRole,logout,setChat,chat,refresh,notify}=usePortal()
  const [collapsed,setCollapsed]=useState(false),[mobile,setMobile]=useState(false)
  const [popup,setPopup]=useState(''),[read,setRead]=useState(false),[query,setQuery]=useState('')
  const {pathname,search}=useLocation(),navigate=useNavigate()
  const student=me.role==='student'
  const main=[['','Dashboard',LayoutDashboard],...nav[me.role],['calendar','Campus drives',CalendarDays]]
  const extra=student?[['scanner','ATS scanner',ScanLine],['assessments','Assessments',ListChecks],['profile','My profile',UserRound]]:[]
  const items=[...main,...extra]
  const current=items.find(([key])=>'/'+key===pathname)?.[1]||'Dashboard'
  const events=upcoming(data)
  const initials=me.full_name.split(' ').map(s=>s[0]).filter(Boolean).slice(0,2).join('')
  function open(name){setPopup(old=>old===name?'':name)}
  useEffect(()=>{setPopup('');setMobile(false);window.scrollTo(0,0);document.title=current+' · Intern X'},[pathname,search,current])
  useEffect(()=>{
    const key=e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();setPopup('search');setQuery('')}
      if(e.key==='Escape'){setPopup('');setMobile(false)}
    }
    const outside=e=>{if(!e.target.closest('.poproot')&&!e.target.closest('dialog'))setPopup('')}
    document.addEventListener('keydown',key);document.addEventListener('pointerdown',outside)
    return ()=>{document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside)}
  },[])
  function links(group){return group.map(([path,label,Icon])=><Link title={label} key={path} to={'/'+path} onClick={()=>setMobile(false)} className={'navlink '+(pathname==='/'+path?'active':'')}>
    <Icon size={19}/><span>{label}</span>{path==='scanner'&&<small>AI</small>}
  </Link>)}
  const matches=s=>s.toLowerCase().includes(query.trim().toLowerCase())
  const results=[...items.filter(([,name])=>matches(name)).map(([k,name])=>({name,to:'/'+k})),...data.opportunities.filter(j=>matches(j.company+' '+j.title)).map(j=>({name:j.title+' · '+j.company,to:student?'/opportunities?job='+j.id:me.role==='admin'?'/moderation':me.role==='faculty'?'/analytics':'/applicants?job='+j.id}))].slice(0,9)
  return <div className={'shell '+(collapsed?'collapsed ':'')+(mobile?'mobile-open':'')}>
    {mobile&&<button className="scrim" aria-label="Close menu" onClick={()=>setMobile(false)}/>}
    <aside>
      <div className="brand"><Link to="/"><Logo/></Link><button className="icon mobile" onClick={()=>setMobile(false)} aria-label="Close menu"><X/></button></div>
      <nav><div className="navtitle">Workspace</div>{links(main)}
        <div className="navtitle">Career tools</div>{links(extra)}
        <button title="AI Copilot" className="navlink" onClick={()=>{setMobile(false);setChat(true)}}><Sparkles size={19}/><span>AI Copilot</span></button>
      </nav>
      <div className="sidebar-foot">
        {demo&&<div className="poproot"><button className="switch" title="Switch demo role" onClick={()=>open('roles')}><FlaskConical size={19}/><span><small>Demo workspace</small>{roles[me.role]}</span><ChevronsUpDown size={16}/></button>
          {popup==='roles'&&<div className="popover roles"><b>Preview as</b>{Object.entries(roles).map(([k,v])=><button key={k} onClick={()=>{setPopup('');if(me.role!==k)switchRole(k)}}>{v}{me.role===k&&<Check size={15}/>}</button>)}</div>}</div>}
        <button className="navlink" title={demo?'Reset demo':'Sign out'} onClick={logout}>{demo?<RefreshCw size={17}/>:<LogOut size={17}/>}<span>{demo?'Reset demo':'Sign out'}</span></button>
      </div>
    </aside>
    <div className="workspace">
      <header>
        <button className="icon desktop" aria-label="Toggle sidebar" onClick={()=>setCollapsed(!collapsed)}><PanelLeft size={20}/></button>
        <button className="icon mobile" aria-label="Open menu" onClick={()=>setMobile(true)}><Menu size={22}/></button>
        <i className="rule"/><strong>{current}</strong>
        <div className="spacer"/>
        <button className="search-trigger" onClick={()=>{setQuery('');open('search')}} aria-label="Search workspace"><Search size={17}/><span>Search workspace...</span><kbd>Ctrl K</kbd></button>
        <div className="poproot"><button className="icon alert" aria-label="Notifications" onClick={()=>{open('notices');setRead(true)}}><Bell size={20}/>{!read&&events.length>0&&<i/>}</button>
          {popup==='notices'&&<div className="popover notices"><b>Upcoming events</b>{events.slice(0,4).map(e=><Link to="/calendar" key={e.id} onClick={()=>setPopup('')}><span>{e.title}<small>{day(e.starts_at,true)}</small></span><ChevronRight size={15}/></Link>)}{!events.length&&<p>No upcoming events</p>}</div>}
        </div>
        <i className="rule"/>
        <div className="poproot"><button className="identity" aria-label="Account menu" onClick={()=>open('account')}><span className="avatar">{initials}</span><span><b>{me.full_name.split(' ')[0]}</b><small>{roles[me.role]}</small></span><ChevronDown size={15}/></button>
          {popup==='account'&&<div className="popover account"><b>{me.full_name}<small>{me.email}</small></b>{student&&<Link to="/profile" onClick={()=>setPopup('')}>My profile</Link>}<button onClick={()=>{setPopup('');refresh().then(()=>notify('Workspace updated')).catch(()=>{})}}>Refresh data</button>
          {demo&&Object.entries(roles).filter(([k])=>k!==me.role).map(([k,v])=><button key={k} onClick={()=>switchRole(k)}>Preview {v.toLowerCase()}</button>)}<button onClick={logout}>{demo?'Reset demo':'Sign out'}</button></div>}
        </div>
      </header>
      <main className="content" key={pathname+search}>{children}</main>
    </div>
    {popup==='search'&&<Modal title="Search workspace" close={()=>setPopup('')}><input autoFocus placeholder="Find pages, roles or companies" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&results[0]){navigate(results[0].to);setPopup('')}}}/>
      <div className="search-results">{results.map((r,i)=><Link key={i} to={r.to} onClick={()=>setPopup('')}>{r.name}<ChevronRight size={16}/></Link>)}{!results.length&&<Empty title="No results"/>}</div></Modal>}
    <Copilot open={chat}/>
  </div>
}
