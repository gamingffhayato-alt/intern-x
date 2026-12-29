import {defineConfig,loadEnv} from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Run the same Vercel handlers locally. Only allow these four routes.
function localApi() {
  const names=['ats-scan','generate-assessment','grade-assessment','copilot']
  return {
    name:'intern-x-api',
    configureServer(server) {
      const env=loadEnv(server.config.mode,process.cwd(),'')
      for(const key of ['VITE_SUPABASE_URL','VITE_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','GROQ_API_KEY','OPENROUTER_API_KEY'])
        if(env[key]) process.env[key]=env[key]
      server.middlewares.use('/api/ai',async(req,res)=>{
        res.status=code=>{res.statusCode=code;return res}
        res.json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value))}
        const route=req.url.split('?')[0].slice(1)
        if(!names.includes(route)) return res.status(404).json({error:'Unknown endpoint.'})
        try {
          let raw=''
          req.setEncoding('utf8')
          for await(const chunk of req){
            raw+=chunk
            if(raw.length>160000) return res.status(413).json({error:'Request too large.'})
          }
          req.body=JSON.parse(raw||'{}')
          const handler=await server.ssrLoadModule('/api/ai/'+route+'.js')
          await handler.default(req,res)
        } catch { res.status(400).json({error:'Could not process the request.'}) }
      })
    }
  }
}
export default defineConfig({plugins:[react(),tailwindcss(),localApi()],build:{target:'es2022'}})

