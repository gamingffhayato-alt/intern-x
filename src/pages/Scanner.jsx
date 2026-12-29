import React,{useState} from 'react'
import {useLocation} from 'react-router-dom'
import {ScanLine,FileUp,CheckCircle2} from 'lucide-react'
import {Field,Panel,Head,Tags,Button,useTask,usePortal} from '../components/UI'
import {ai,download} from '../lib/client'
import {parseFile} from '../lib/resume'
import {live} from '../lib/metrics'

export default function Scanner(){
  const {me,data,demo}=usePortal(),{search}=useLocation()
  const [job,setJob]=useState(new URLSearchParams(search).get('job')||'')
  const [resume,setResume]=useState(''),[description,setDescription]=useState(''),[result,setResult]=useState(null)
  const [busy,run]=useTask(),jobs=data.opportunities.filter(live)
  const offline=import.meta.env.VITE_OFFLINE_PREVIEW==='true'
  function read(file){
    run(async()=>{setResult(null);setResume(await parseFile(file||await download(me.resume_url)))})
  }
  function scan(e){
    e.preventDefault()
    run(async()=>{
      setResult(null)
      setResult(await ai('ats-scan',{resume_text:resume,...(job?{opportunity_id:job}:{job_description:description})},me.role))
    })
  }
  return <><Head title="ATS resume scanner" sub="Check a resume against a campus listing or paste a job description."/>
    <div className="split equal"><Panel title="Scan details"><form onSubmit={scan} className="pad stack">
      <fieldset disabled={busy} className="stack">
      <div className="actions">{!offline&&<label className="btn secondary file"><FileUp size={16}/>Import PDF<input type="file" accept=".pdf" onChange={e=>{if(e.target.files[0])read(e.target.files[0]);e.target.value=''}}/></label>}
      {me.resume_url&&!offline&&<Button type="button" kind="secondary" onClick={()=>read()}>Use saved PDF</Button>}
      {demo&&<Button type="button" kind="secondary" onClick={()=>{setResult(null);setResume('Computer science student with experience building a React dashboard and JavaScript, HTML, CSS and SQL projects using Git.');setJob(jobs[0]?.id||'')}}>Try sample</Button>}</div>
      <Field label="Resume text"><textarea value={resume} rows="7" onChange={e=>{setResume(e.target.value);setResult(null)}} placeholder={offline?'Paste a resume or choose Try sample':'Paste a resume or import a text-based PDF'} minLength={40} maxLength={24000} required/></Field>
      <Field label="Target role"><select value={job} onChange={e=>{setJob(e.target.value);setResult(null)}}><option value="">Custom job description</option>{jobs.map(j=><option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}</select></Field>
      {job?<Tags items={jobs.find(j=>j.id===job)?.required_skills||[]}/>:<Field label="Job description"><textarea required rows="4" minLength={20} maxLength={12000} placeholder="Paste responsibilities and required skills" value={description} onChange={e=>{setDescription(e.target.value);setResult(null)}}/></Field>}
      </fieldset>
      <p className="hint">{demo?'Demo checks local keywords. No data leaves the browser.':'Resume text and job details are sent to Groq or OpenRouter. Remove private information before scanning.'}</p>
      <Button busy={busy}><ScanLine size={18}/>Scan resume</Button>
    </form></Panel>
    <Panel title="Match report"><div className="pad stack" aria-live="polite">
      {!result?<div className="scan-placeholder"><ScanLine size={46}/><h2>{busy?'Processing…':'Ready for a scan'}</h2><p>See matching skills, gaps and suggested edits here.</p></div>:<>
      <div className="score"><strong>{result.score}%</strong><b>{demo?'Keyword match':'ATS match'}</b></div><p>{result.summary}</p>
      <div><h3>Matched skills</h3><Tags items={result.matched_skills.length?result.matched_skills:['None identified']}/></div>
      <div><h3>Missing skills</h3><Tags items={result.missing_skills.length?result.missing_skills:['None identified']}/></div>
      <h3>Suggested improvements</h3>{result.improvement_tips.map((tip,i)=><div className="flex gap-2" key={i}><CheckCircle2 size={18} color="#17a879"/><p>{tip}</p></div>)}</>}
    </div></Panel></div>
  </>
}
