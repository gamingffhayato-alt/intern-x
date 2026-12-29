import {endpoint,jobFor} from '../../server/auth.js'
import {complete} from '../../server/ai.js'
import {ApiError,string,validateScan,redact} from '../../server/validation.js'

export default endpoint(['student'],async ({body,database,actor,profile})=>{
  const submit = body.submit===true
  const job = body.opportunity_id || submit ? await jobFor(database,body.opportunity_id) : null
  if(submit && (!profile.verified || !profile.resume_url || profile.cgpa==null || profile.cgpa<job.min_cgpa))
    throw new ApiError(422,'Check academic verification, CGPA and the uploaded resume.')
  // A practice scan accepts pasted text. A submitted application always re-reads both records.
  const resume=submit ? await database.resume(profile.resume_url) : string(body.resume_text,'Resume',40,24000)
  const description=job ? {title:job.title,description:job.description,required_skills:job.required_skills,eligibility:job.eligibility}
    : string(body.job_description,'Job description',20,12000)
  const result=await complete(
    'Assess job-relevant evidence only. Score required skill coverage (60), demonstrated experience (30), and clarity (10). Return {"score":integer 0 to 100,"matched_skills":string[],"missing_skills":string[],"summary":string,"improvement_tips":string[]}. Include three specific truthful improvements. Do not decide whether to hire.',
    {resume:redact(resume),job:description},validateScan)
  if(submit) await database.rpc('submit_screened',{actor,job_id:job.id,pdf:profile.resume_url,feedback:result})
  return result
})

