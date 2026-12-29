import React,{useEffect,useState} from 'react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import {LayoutDashboard,BriefcaseBusiness,Bookmark,Files,CalendarDays,ScanLine,ListChecks,UserRound,UsersRound,ShieldCheck,ChartNoAxesCombined,PanelLeft,Search,Bell,ChevronRight,LogOut,RefreshCw,Menu,X,MessageSquareText,GraduationCap,Check,ClipboardCheck,ChevronsUpDown,Layers,Command} from 'lucide-react'
import {Logo,ThemeToggle,usePortal,Modal,Empty} from './UI'
import {roles,upcoming,day} from '../lib/metrics'
import Copilot from './Copilot'

const work={
  student:[['opportunities','Opportunities',BriefcaseBusiness],['applications','Applications',Files],['saved','Saved jobs',Bookmark]],
  recruiter:[['postings','My listings',BriefcaseBusiness],['applicants','Applicants',UsersRound]],
  faculty:[['students','Student records',GraduationCap]],
  admin:[['approvals','Approvals',ShieldCheck],['moderation','Listing review',ClipboardCheck],['students','Student records',GraduationCap]]
}
const analytics={
  student:[['scanner','ATS scanner',ScanLine],['assessments','Assessments',ListChecks]],
  faculty:[['analytics','Skill gaps',ChartNoAxesCombined]],
  admin:[['analytics','Placements',ChartNoAxesCombined]]
}
export default function Layout({children}){
  const {me,data,demo,switchRole,logout,setChat,chat,refresh,notify}=usePortal()
  const [collapsed,setCollapsed]=useState(()=>{try{return localStorage.getItem('internx.compact')==='1'}catch{return false}})
  const [mobile,setMobile]=useState(false)
  const [popup,setPopup]=useState(''),[read,setRead]=useState(false),[query,setQuery]=useState(''),[cursor,setCursor]=useState(0)
  const {pathname,search}=useLocation(),navigate=useNavigate()
  const student=me.role==='student'
  const groups=[
    ['Workspace',[['','Overview',LayoutDashboard],...work[me.role],['calendar','Campus drives',CalendarDays]]],
    ['Analytics',[...(analytics[me.role]||[]),['copilot','Copilot',MessageSquareText]]],
    ['System',student?[['profile','My profile',UserRound]]:[]]
  ]
  const items=groups.flatMap(([group,links])=>links.map(([key,label,icon])=>({key,label,icon,group})))
  const current=items.find(item=>'/'+item.key===pathname)||items[0]
  const events=upcoming(data)
  const initials=me.full_name.split(' ').map(s=>s[0]).filter(Boolean).slice(0,2).join('')
  const counts={saved:data.bookmarks.filter(b=>data.opportunities.some(j=>j.id===b.opportunity_id)).length,
    approvals:data.profiles.filter(p=>!p.verified&&['recruiter','faculty'].includes(p.role)).length,
    moderation:data.opportunities.filter(j=>j.status==='pending').length}
  const open=name=>setPopup(old=>old===name?'':name)
  const quick=()=>{setQuery('');setCursor(0);setPopup('search');setMobile(false)}
  useEffect(()=>{setPopup('');setMobile(false);window.scrollTo(0,0);document.title=current.label+' · Intern X'},[pathname,search,current.label])
  useEffect(()=>{
    const key=e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();quick()}
      if(e.key==='Escape'){setPopup('');setMobile(false)}
    }
    const outside=e=>{if(!e.target.closest('.poproot,dialog'))setPopup('')}
    const desktop=window.matchMedia('(min-width:961px)')
    const closeMobile=()=>setMobile(false)
    desktop.addEventListener('change',closeMobile)
    document.addEventListener('keydown',key);document.addEventListener('pointerdown',outside)
    return ()=>{desktop.removeEventListener('change',closeMobile);document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside)}
  },[])
  const matches=s=>s.toLowerCase().includes(query.trim().toLowerCase())
  const results=[
    ...items.filter(item=>matches(item.label)).map(item=>({name:item.label,to:'/'+item.key,icon:item.icon})),
    ...data.opportunities.filter(j=>matches([j.company,j.title,...j.required_skills].join(' '))).map(j=>({
      name:j.title+' · '+j.company,icon:BriefcaseBusiness,
      to:student?'/opportunities?job='+j.id:me.role==='admin'?'/moderation?job='+j.id:me.role==='faculty'?'/analytics':'/applicants?job='+j.id
    }))
  ].slice(0,9)
  function go(result){
    setPopup('')
    if(result.to==='/copilot')setChat(true)
    else navigate(result.to)
  }
  function toggleRail(){
    try{localStorage.setItem('internx.compact',collapsed?'0':'1')}catch{}
    setCollapsed(!collapsed)
  }
  const refreshData=()=>{setPopup('');setMobile(false);refresh().then(()=>notify('Workspace refreshed')).catch(()=>{})}
  return <div className={'shell '+(collapsed?'collapsed ':'')+(mobile?'mobile-open':'')}>
    {mobile&&<button className="scrim" aria-label="Close navigation" onClick={()=>setMobile(false)}/>}
    <aside>
      <div className="brand"><Link to="/" onClick={()=>setMobile(false)}><Logo/></Link><button className="icon mobile" onClick={()=>setMobile(false)} aria-label="Close menu"><X/></button></div>
      <nav aria-label="Main">
        {groups.map(([group,links])=><section key={group}>
          <h2 className="navtitle">{group}</h2>
          {links.map(([path,label,Icon])=>path==='copilot'?
            <button key={path} title={label} aria-label={label} className="navlink" onClick={()=>{setMobile(false);setChat(true)}}><Icon/><span>{label}</span></button>:
            <Link title={label} aria-label={label} key={path} to={'/'+path} onClick={()=>setMobile(false)} className="navlink" aria-current={pathname==='/'+path?'page':undefined}>
              <Icon/><span>{label}</span>{counts[path]>0&&<small>{counts[path]}</small>}
            </Link>)}
          {group==='System'&&<button className="navlink" title="Refresh data" onClick={refreshData}><RefreshCw/><span>Refresh data</span></button>}
        </section>)}
      </nav>
      <div className="sidebar-foot">
        {demo&&<div className="poproot">
          <button className="switch" title="Switch demo role" aria-expanded={popup==='roles'} onClick={()=>open('roles')}><Layers/><span>Demo workspace</span><ChevronsUpDown/></button>
          {popup==='roles'&&<div className="popover roles"><b>Preview role</b>{Object.entries(roles).map(([k,v])=><button key={k} onClick={()=>{setPopup('');setMobile(false);if(me.role!==k)switchRole(k)}}>{v}{me.role===k&&<Check size={15}/>}</button>)}</div>}
        </div>}
        <div className="poproot"><button className="identity" aria-label="Account menu" onClick={()=>open('account')}><span className="avatar">{initials}</span><span><b>{me.full_name}</b><small>{roles[me.role]}</small></span><ChevronsUpDown size={15}/></button>
          {popup==='account'&&<div className="popover account"><b>{me.full_name}<small>{me.email}</small></b>{student&&<Link to="/profile" onClick={()=>setPopup('')}>My profile</Link>}
            <button onClick={()=>{setPopup('');logout()}}>{demo?'Reset demo':'Sign out'}{demo?<RefreshCw size={15}/>:<LogOut size={15}/>}</button>
          </div>}
        </div>
      </div>
    </aside>
    <div className="workspace" inert={mobile||undefined}>
      <header>
        <button className="icon desktop" aria-expanded={!collapsed} aria-label="Toggle sidebar" onClick={toggleRail}><PanelLeft/></button>
        <button className="icon mobile" aria-label="Open menu" onClick={()=>setMobile(true)}><Menu/></button>
        <i className="rule"/><span className="crumb">{current.group}<ChevronRight size={14}/></span><strong>{current.label}</strong>
        <div className="spacer"/>
        <button className="search-trigger" onClick={quick} aria-label="Search workspace" title="Search (Ctrl or Command + K)"><Search size={15}/><span>Search workspace</span><kbd><Command size={11}/> K</kbd></button>
        <ThemeToggle/>
        <div className="poproot"><button className="icon alert" aria-label="Notifications" onClick={()=>{open('notices');setRead(true)}}><Bell/>{!read&&events.length>0&&<i/>}</button>
          {popup==='notices'&&<div className="popover notices"><b>Upcoming events</b>{events.slice(0,4).map(e=><Link to="/calendar" key={e.id} onClick={()=>setPopup('')}><span>{e.title}<small className="mono">{day(e.starts_at,true)}</small></span><ChevronRight size={15}/></Link>)}{!events.length&&<Link to="/calendar" onClick={()=>setPopup('')}>No events scheduled. Open calendar</Link>}</div>}
        </div>
      </header>
      <main className="content" key={pathname+search}>{children}</main>
    </div>
    {popup==='search'&&<Modal title="Search workspace" close={()=>setPopup('')}>
      <input type="search" autoFocus aria-label="Search pages and roles" placeholder="Find pages, roles or companies" value={query} onChange={e=>{setQuery(e.target.value);setCursor(0)}} onKeyDown={e=>{
        if(!results.length)return
        if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();setCursor((cursor+(e.key==='ArrowDown'?1:-1)+results.length)%results.length)}
        if(e.key==='Enter')go(results[cursor]||results[0])
      }}/>
      <div className="search-results">{results.map(({name,icon:Icon},i)=><button key={i} className={cursor===i?'highlight':''} onClick={()=>go(results[i])}><Icon size={15}/>{name}<ChevronRight size={14}/></button>)}
      {!results.length&&<Empty title="No results for this search."><button className="btn secondary" onClick={quick}>Clear search</button></Empty>}</div></Modal>}
    <Copilot open={chat}/>
  </div>
}
