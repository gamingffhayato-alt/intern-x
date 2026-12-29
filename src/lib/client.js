import {checkFile} from './resume'
const {VITE_SUPABASE_URL:url,VITE_SUPABASE_ANON_KEY:key}=import.meta.env
export const demo=!url&&!key&&(import.meta.env.DEV||import.meta.env.VITE_DEMO==='true')
export const configured=!!(url&&key)
let client
export async function supabase(){
  if(!configured) throw Error('Add the Supabase URL and public key to the environment.')
  if(!client){
    const {createClient}=await import('@supabase/supabase-js')
    client??=createClient(url,key)
  }
  return client
}
const sample=()=>import('./demo')
export async function unwrap(query) {
  const {data,error}=await query
  if(error) throw error
  return data
}
async function all(db,table){
  const items=[]
  for(let offset=0;;offset+=500){
    const rows=await unwrap(db.from(table).select('*').order(table==='bookmarks'?'opportunity_id':table==='drives'?'starts_at':'created_at',{ascending:table==='drives'}).order(table==='bookmarks'?'student_id':'id').range(offset,offset+499))
    items.push(...rows)
    if(rows.length<500)return items
  }
}
export async function load(uid) {
  if(demo)return (await sample()).snapshot(uid)
  const db=await supabase()
  const me=await unwrap(db.from('profiles').select('*').eq('id',uid).single())
  const tables=['profiles','opportunities','applications','drives','assessments','bookmarks']
  const result=await Promise.all(tables.map(async t=>[t,await all(db,t)]))
  return {me,...Object.fromEntries(result)}
}
export async function write(action,p,me,data) {
  if(demo){
    if(action==='reset')localPdf=null
    return (await sample()).mutate(action,p,me.id)
  }
  const db=await supabase()
  switch(action){
    case 'profile': return unwrap(db.from('profiles').update(p).eq('id',me.id).select('id').single())
    case 'post': return unwrap(db.from('opportunities').insert(p))
    case 'drive': return unwrap(db.from('drives').insert(p))
    case 'cancel':return unwrap(db.from('drives').delete().eq('id',p.id))
    case 'bookmark':{
      const table=db.from('bookmarks')
      return unwrap(data.bookmarks.some(b=>b.opportunity_id===p.id)?table.delete().eq('student_id',me.id).eq('opportunity_id',p.id):table.insert({opportunity_id:p.id}))
    }
    default:return unwrap(db.rpc(action,p))
  }
}
let localPdf
export async function upload(file,me){
  await checkFile(file)
  const path=me.id+'/'+crypto.randomUUID()+'.pdf'
  if(demo)localPdf=file
  else await unwrap((await supabase()).storage.from('resumes').upload(path,file,{contentType:'application/pdf',upsert:false}))
  await write('profile',{resume_url:path},me)
}
export async function download(path){
  if(demo)return localPdf
  const blob=await unwrap((await supabase()).storage.from('resumes').download(path))
  return new File([blob],'Resume.pdf',{type:'application/pdf'})
}
export async function savePdf(path){
  const file=await download(path)
  if(!file)throw Error('No resume uploaded.')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file);a.download='Resume.pdf';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export async function ai(route,p,role){
  if(demo)return (await sample()).simulate(route,p,role)
  const {session}=await unwrap((await supabase()).auth.getSession())
  if(!session)throw Error('Sign in again.')
  const response=await fetch('/api/ai/'+route,{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify(p)})
  const data=await response.json().catch(()=>({error:'The server did not return JSON.'}))
  if(!response.ok||data.error)throw Error(data.error||'AI request failed.')
  return data
}

