import {endpoint} from '../../server/auth.js'
import {complete} from '../../server/ai.js'
import {redact,string} from '../../server/validation.js'

const prompts={
  student:'Coach a student on career paths, skills, projects, interview practice and truthful resume improvements.',
  recruiter:'Help a recruiter write job descriptions, structure interviews and design fair job-related candidate filters. Leave individual decisions to a human.',
  faculty:'Help an academician compare cohort skill coverage with industry demand and recommend concrete curriculum exercises.',
  admin:'Help a placement cell plan campus drives, track outcomes and improve employer participation.'
}
export default endpoint(Object.keys(prompts),async ({body,profile,database})=>{
  const message=redact(string(body.message,'Message',1,3000))
  const jobs=await database.read('opportunities?select=title,required_skills,status,deadline&order=created_at.desc&limit=20')
  const context={department:profile.department,skills:profile.skills,jobs}
  if(profile.role!=='student'){
    const apps=await database.read('applications?select=status&limit=1000')
    context.application_counts=apps.reduce((out,a)=>({...out,[a.status]:(out[a.status]||0)+1}),{})
    if(profile.role!=='recruiter'){
      const students=await database.read('profiles?select=skills&role=eq.student&limit=1000')
      context.students=students.length
      context.skill_counts=Object.create(null)
      for(const s of students) for(const key of new Set(s.skills)) context.skill_counts[key]=(context.skill_counts[key]||0)+1
    }
  }
  const history=Array.isArray(body.history)?body.history.slice(-6).map(item=>({
    role:item?.role==='assistant'?'assistant':'user',text:redact(string(item?.text,'History',1,4000))
  })):[]
  return complete(prompts[profile.role]+' Use concise plain text. Data are a sample of up to 20 jobs and 1000 records. No tools or write access. Return {"reply":"..."} only.',
    {context,history,message},out=>({reply:string(out.reply,'Reply',1,4000)}))
})

