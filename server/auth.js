import { ApiError, uuid } from './validation.js'

const timeout = () => AbortSignal.timeout(10000)
function db(userToken) {
  const base = process.env.VITE_SUPABASE_URL?.replace(/\/$/,'')
  const anon = process.env.VITE_SUPABASE_ANON_KEY
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!base || !anon || !secret) throw new ApiError(503,'Server configuration is incomplete.')
  const headers = {apikey:anon,Authorization:'Bearer '+userToken}
  const request = (path,init={}) => fetch(base+path,{headers,signal:timeout(),...init})
  return {
    async identity() {
      const response = await request('/auth/v1/user')
      if (!response.ok) throw new ApiError(401,'Sign in again.')
      return uuid((await response.json()).id)
    },
    async read(path) {
      const response = await request('/rest/v1/'+path)
      if (!response.ok) throw new ApiError(502,'Could not read campus data.')
      return response.json()
    },
    async rpc(name,fields) {
      // Only explicitly selected procedures receive privileged credentials.
      const response = await request('/rest/v1/rpc/'+name,{
        method:'POST',headers:{apikey:secret,...(!secret.startsWith('sb_secret_')?{Authorization:'Bearer '+secret}:{}),'Content-Type':'application/json'},
        body:JSON.stringify(fields)
      })
      if (!response.ok) {
        const e=await response.json().catch(()=>({}))
        if (e.code==='23505') throw new ApiError(409,'Already submitted. Refresh to view the record.')
        if (e.code==='P0002') throw new ApiError(409,'Record missing or already completed.')
        if (e.code==='P0001') throw new ApiError(409,e.message)
        throw new ApiError(502,'Could not save the result.')
      }
      return response.json()
    },
    async resume(path) {
      const r = await request('/storage/v1/object/authenticated/resumes/'+path)
      if(!r.ok) throw new ApiError(422,'Upload a readable PDF before applying.')
      const bytes = new Uint8Array(await r.arrayBuffer())
      if (bytes.length>5242880 || String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')
        throw new ApiError(422,'Expected a PDF up to 5 MB.')
      try {
        const {extractText,getDocumentProxy}=await import('unpdf')
        const doc=await getDocumentProxy(bytes)
        try {
          if(doc.numPages>15) throw new Error()
          const {text}=await extractText(doc,{mergePages:true})
          if(text.trim().length<40) throw new Error()
          return text.slice(0,24000)
        } finally {
  if (typeof doc.destroy === 'function') {
    await doc.destroy()
  } else if (typeof doc.loadingTask?.destroy === 'function') {
    await doc.loadingTask.destroy()
  }
}
      } catch { throw new ApiError(422,'Use a text-based, unlocked PDF of up to 15 pages.') }
    }
  }
}
export async function jobFor(database, value) {
  const [job] = await database.read('opportunities?select=*&id=eq.'+uuid(value)+'&status=eq.open')
  if (!job || job.deadline < new Date(Date.now()+19800000).toISOString().slice(0,10))
    throw new ApiError(404,'This opportunity is unavailable.')
  return job
}
export function endpoint(roles, handle, metered=true) {
  return async (req,res) => {
    res.setHeader('Cache-Control','no-store')
    try {
      if(req.method!=='POST') { res.setHeader('Allow','POST'); throw new ApiError(405,'POST required.') }
      const token=req.headers.authorization?.match(/^Bearer ([^\s]+)$/i)?.[1]
      if(!token) throw new ApiError(401,'Sign in to continue.')
      if(!/^application\/json\b/i.test(req.headers['content-type']||'')) throw new ApiError(415,'Expected JSON.')
      const body=req.body
      if(!body || typeof body!=='object' || Array.isArray(body)) throw new ApiError(400,'Invalid JSON body.')
      if(Buffer.byteLength(JSON.stringify(body))>160000) throw new ApiError(413,'Request too large.')
      const database=db(token)
      const actor=await database.identity()
      const [profile]=await database.read('profiles?select=*&id=eq.'+actor)
      if(!profile || !roles.includes(profile.role) || (profile.role!=='student' && !profile.verified))
        throw new ApiError(403,'This action requires an approved account with the correct role.')
      if(metered && !await database.rpc('ai_budget',{actor})) throw new ApiError(429,'Hourly AI limit reached. Try again next hour.')
      return res.status(200).json(await handle({body,database,profile,actor}))
    } catch (e) {
      return res.status(e instanceof ApiError?e.status:500).json({error:e instanceof ApiError?e.message:'Request failed. Try again shortly.'})
    }
  }
}

