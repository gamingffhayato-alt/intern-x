import React,{useState,useEffect,useRef} from 'react'
import {Send,Sparkles} from 'lucide-react'
import {Modal,Button,usePortal,useTask} from './UI'
import {ai} from '../lib/client'
const tips={student:'Which skills should I practise next?',recruiter:'Build a fair shortlist rubric.',faculty:'Which lab would address a skill gap?',admin:'Help prioritize campus drives.'}
export default function Copilot({open}){
  const {me,setChat,demo}=usePortal(),[messages,setMessages]=useState([]),[draft,setDraft]=useState('')
  const [busy,run]=useTask(),end=useRef()
  useEffect(()=>{end.current?.scrollIntoView({block:'nearest'})},[messages,busy,open])
  function send(e){
    e.preventDefault()
    if(!draft.trim())return
    const message=draft.trim()
    setMessages([...messages,{role:'user',text:message}]);setDraft('')
    run(async()=>{
      try{
        const {reply}=await ai('copilot',{message,history:messages.slice(-6)},me.role)
        setMessages(list=>[...list,{role:'assistant',text:reply}])
      }catch(error){setMessages(messages);setDraft(message);throw error}
    })
  }
  if(!open)return null
  return <Modal drawer title="AI Copilot" close={()=>setChat(false)}>
    <p className="hint">{demo?'Demo uses a sample answer for each role.':'Messages and relevant campus data go to Groq or OpenRouter. Avoid sensitive information.'}</p>
    <div className="chat">{!messages.length&&<><Sparkles size={18}/><h3>Suggested question</h3><button className="prompt" onClick={()=>setDraft(tips[me.role])}>{tips[me.role]}</button></>}
      {messages.map((m,i)=><p key={i} className={m.role}>{m.text}</p>)}{busy&&<div className="pulse" aria-label="Preparing response"/>}<div ref={end}/>
    </div>
    <form className="flex gap-2" onSubmit={send}><input aria-label="Ask Copilot" placeholder="Ask Copilot…" value={draft} maxLength={3000} onChange={e=>setDraft(e.target.value)}/><Button disabled={busy||!draft.trim()} aria-label="Send message"><Send size={17}/></Button></form>
  </Modal>
}