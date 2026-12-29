import React,{useRef,useState} from 'react'
import {useLocation} from 'react-router-dom'
import {ScanLine,FileUp,FileText,ArrowUpLeft} from 'lucide-react'
import {Field,Panel,Head,Tags,Button,Empty,SkeletonRows,useTask,usePortal} from '../components/UI'
import {ai,download} from '../lib/client'
import {parseFile} from '../lib/resume'
import {lineFixes} from '../lib/review'
import {live} from '../lib/metrics'

export const example=`Computer Science · B.Tech
Frontend engineering

Skills: React, JavaScript, HTML, CSS, Git

Campus dashboard
- Worked on the application tracker in React.
- Built accessible HTML forms and CSS layouts.
- Reduced loading time by 24% using lazy loading.

Student coding club
- Responsible for weekly code reviews.
- Maintained several shared Git repositories.`

export function Report({result,resume,jump,demo}){
  const {matched_skills:matched,missing_skills:missing}=result
  const total=matched.length+missing.length
  const notes=lineFixes(resume)
  return <div className="report">
    <section className="stack">
      <div className="between"><h3>{demo?'Keyword match':'ATS match'}</h3><strong className="reading">{result.score}%</strong></div>
      <progress aria-label="Match score" max="100" value={result.score}/>
      <p>{result.summary}</p>
      <div className="between"><span>Required skills found</span><b className="mono">{total?matched.length+' / '+total+' · '+Math.round(100*matched.length/total)+'%':'—'}</b></div>
    </section>
    {[[matched,'Matched skills','matched'],[missing,'Missing skills','missing']].map(([group,name,tone])=>
      <section key={name}><h3>{name} <small className="mono">{group.length}</small></h3>{group.length?<Tags items={group} tone={tone}/>:<p>None identified.</p>}</section>)}
    <section><h3>Line edits</h3>
      {notes.map(n=><button key={n.line} type="button" className="linefix" onClick={()=>jump(n)}>
        <code>L{n.line}</code><span><b>{n.value}</b>{n.tip}</span><ArrowUpLeft size={14}/></button>)}
      {!notes.length&&<p>No line-specific wording issues detected.</p>}
    </section>
    <section><h3>Recommendations</h3><ol>{result.improvement_tips.map((tip,i)=><li key={i}>{tip}</li>)}</ol></section>
  </div>
}
export default function Scanner(){
  const {me,data,demo}=usePortal(),{search}=useLocation()
  const jobs=data.opportunities.filter(live)
  const [job,setJob]=useState(new URLSearchParams(search).get('job')||jobs[0]?.id||'')
  const target=jobs.find(j=>j.id===job)
  const [resume,setResume]=useState(''),[description,setDescription]=useState(''),[result,setResult]=useState(null)
  const [busy,run]=useTask(),editor=useRef(null),gutter=useRef(null),upload=useRef(null)
  const offline=import.meta.env.VITE_OFFLINE_PREVIEW==='true'
  const update=value=>{setResult(null);setResume(value.replace(/\r\n?/g,'\n'))}
  function read(file){
    run(async()=>{setResult(null);update(await parseFile(file||await download(me.resume_url)))})
  }
  function jump({start,end,line}){
    const node=editor.current
    node.focus()
    node.setSelectionRange(start,end)
    node.scrollTop=Math.max(0,(line-3)*22)
    node.scrollLeft=0
    node.scrollIntoView({block:'nearest'})
  }
  function runExample(){
    const role=target||jobs[0]
    update(example)
    if(!role)return
    setJob(role.id)
    run(async()=>setResult(await ai('ats-scan',{resume_text:example,opportunity_id:role.id},me.role)))
  }
  function scan(e){
    e.preventDefault()
    if(!resume.trim())return editor.current.focus()
    run(async()=>{
      setResult(null)
      setResult(await ai('ats-scan',{resume_text:resume,...(target?{opportunity_id:job}:{job_description:description})},me.role))
    })
  }
  return <><Head title="ATS resume scanner" sub="Compare resume text with a listing or a custom job description."/>
    <div className="workbench">
      <Panel title="Resume" action={<div className="actions">
        {demo&&<Button type="button" disabled={busy} kind="ghost" onClick={()=>{update(example);if(!target)setJob(jobs[0]?.id||'')}}>Try sample</Button>}
        {!offline&&<><input ref={upload} type="file" hidden accept=".pdf,application/pdf" onChange={e=>{if(e.target.files[0])read(e.target.files[0]);e.target.value=''}}/>
          <Button type="button" disabled={busy} kind="secondary" onClick={()=>upload.current.click()}><FileUp/>Import PDF</Button></>}
      </div>}>
        <form onSubmit={scan} className="pad stack">
          <fieldset disabled={busy} className="stack">
            {me.resume_url&&!offline&&<Button type="button" kind="secondary" onClick={()=>read()}><FileText/>Load saved resume</Button>}
            <div className="editor">
              <div ref={gutter} aria-hidden="true">{resume.split('\n').map((_,i)=>i+1).join('\n')}</div>
              <textarea ref={editor} aria-label="Resume text" wrap="off" value={resume} onChange={e=>update(e.target.value)} onScroll={e=>{gutter.current.scrollTop=e.currentTarget.scrollTop}}
                placeholder={offline?'Paste resume text or try the sample':'Paste resume text or import a PDF'} minLength={40} maxLength={24000} required/>
            </div>
            <div className="between hint"><span>Editable text · 40 character minimum</span><span className="mono">{resume.length} / 24000</span></div>
            <Field label="Target role"><select value={target?job:''} onChange={e=>{setJob(e.target.value);setResult(null)}}><option value="">Custom job description</option>{jobs.map(j=><option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}</select></Field>
            {target?<Tags items={target.required_skills}/>:<Field label="Job description"><textarea required rows="4" minLength={20} maxLength={12000} placeholder="Paste responsibilities and required skills" value={description} onChange={e=>{setDescription(e.target.value);setResult(null)}}/></Field>}
          </fieldset>
          <p className="hint">{demo?'Demo scans compare keywords locally.':'Groq or OpenRouter processes the resume text and job details. Remove private information before scanning.'}</p>
          <Button type="submit" busy={busy}><ScanLine/>{result?'Scan again':'Scan resume'}</Button>
        </form>
      </Panel>
      <Panel title="Match report" className="result" action={result&&<span className="mono hint">{result.matched_skills.length} matched</span>}>
        <div aria-live="polite" aria-busy={busy}>
          {busy?<SkeletonRows cols={2} count={9}/>:result?<Report result={result} resume={resume} jump={jump} demo={demo}/>:
            <Empty icon={ScanLine} title={resume?'Scan the resume to see the score and suggested edits.':'Add resume text to check the match.'}>
              <Button kind="secondary" onClick={()=>{if(!resume&&demo)runExample();else if(!resume&&!offline)upload.current.click();else if(resume)editor.current.form.requestSubmit();else editor.current.focus()}}>
                {resume?'Run scan':demo?(jobs.length?'Run sample scan':'Use sample resume'):offline?'Paste text':'Import PDF'}</Button>
            </Empty>}
        </div>
      </Panel>
    </div>
  </>
}
