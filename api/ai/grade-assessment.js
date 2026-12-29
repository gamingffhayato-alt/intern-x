import {endpoint} from '../../server/auth.js'
import {ApiError,integer,uuid} from '../../server/validation.js'

export default endpoint(['student'],async ({body,database,actor})=>{
  if(!Array.isArray(body.answers) || body.answers.length<5 || body.answers.length>10) throw new ApiError(400,'Expected 5–10 answers.')
  const choices=body.answers.map(a=>integer(a,0,3))
  const score=await database.rpc('grade_assessment',{actor,quiz_id:uuid(body.id),choices})
  return {score}
},false)

