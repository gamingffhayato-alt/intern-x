import {endpoint,jobFor} from '../../server/auth.js'
import {complete} from '../../server/ai.js'
import {integer,validateQuiz} from '../../server/validation.js'

export default endpoint(['student'],async ({body,database,actor})=>{
  const job=await jobFor(database,body.opportunity_id)
  const [existing]=await database.read('assessments?select=id,questions_json&student_id=eq.'+actor+'&opportunity_id=eq.'+job.id+'&completed_at=is.null')
  if(existing) return {id:existing.id,questions:existing.questions_json}
  const count=integer(body.count??5,5,10)
  const {questions,answers}=await complete(
    'Create exactly '+count+' unique applied technical multiple-choice questions based on the supplied skills and job. Use four distinct options, one correct answer and a zero-based answer index. Do not reveal the answer in question or option text. Vary the correct index. JSON shape {"questions":[{"question":"...","options":["...","...","...","..."],"answer":0}]}',
    {role:job.title,skills:job.required_skills},json=>validateQuiz(json,count))
  const id=await database.rpc('save_assessment',{actor,job_id:job.id,questions,answers})
  return {id,questions}
})

