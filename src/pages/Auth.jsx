import React,{useState} from 'react'
import {ArrowRight,Clock3,ShieldCheck} from 'lucide-react'
import {supabase,unwrap,configured} from '../lib/client'
import {Logo,ThemeToggle,Panel,Field,Button,usePortal,useTask} from '../components/UI'
export default function Auth({pending}){
  const [signup,setSignup]=useState(false)
  const [sent,setSent]=useState(false)
  const {logout,refresh}=usePortal()
  const [busy,run]=useTask()
  function submit(e){
    e.preventDefault()
    const {email,password,...data}=Object.fromEntries(new FormData(e.currentTarget))
    run(async()=>{
      const {auth}=await supabase()
      if(signup){
        const result=await unwrap(auth.signUp({email,password,options:{data}}))
        if(!result.session)setSent(true)
      } else await unwrap(auth.signInWithPassword({email,password}))
    })
  }
  return <main className="center auth"><Panel><div className="between"><Logo/><ThemeToggle/></div>
    {!configured?<><h1>Connect Supabase</h1><p>Set both public Supabase variables and rebuild. Local demo mode is available through the development server without credentials.</p></>:pending?<><Clock3/><h1>Approval pending</h1><p>The placement cell must verify this account before access is enabled.</p><Button onClick={()=>run(refresh)} busy={busy}>Check approval</Button><Button kind="ghost" onClick={logout}>Sign out</Button></>:sent?<><ShieldCheck/><h1>Check email</h1><p>Follow the confirmation link, then sign in to Intern X.</p><Button onClick={()=>{setSent(false);setSignup(false)}}>Back to sign in</Button></>:<>
    <h1>{signup?'Create an account':'Sign in to Intern X'}</h1>
    <form onSubmit={submit} className="stack">
      {signup&&<><Field name="full_name" label="Full name" required maxLength={100}/>
      <Field label="Role"><select name="role"><option value="student">Student</option><option value="recruiter">Industry partner</option><option value="faculty">Academician</option></select></Field>
      <Field name="department" label="Department or organization" required maxLength={100}/></>}
      <Field type="email" label="Email" name="email" required autoComplete="email"/>
      <Field type="password" label="Password" minLength={8} name="password" required autoComplete={signup?'new-password':'current-password'}/>
      <Button busy={busy}>{signup?'Create account':'Sign in'}<ArrowRight size={16}/></Button>
    </form>
    <button className="more" onClick={()=>setSignup(!signup)}>{signup?'Already registered? Sign in':'New to Intern X? Create an account'}</button>
    </>}
  </Panel></main>
}

