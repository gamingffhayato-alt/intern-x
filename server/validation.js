export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
export function string(value, name, min, max) {
  if (typeof value !== 'string' || value.trim().length < min || value.length > max)
    throw new ApiError(400, name+' must contain '+min+'–'+max+' characters.')
  return value.trim()
}
export function uuid(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
    throw new ApiError(400, 'Invalid record ID.')
  return id
}
export function integer(value, low, high) {
  if (!Number.isInteger(value) || value < low || value > high) throw new ApiError(400, 'Invalid integer.')
  return value
}
function list(input, min, max, size) {
  if (!Array.isArray(input) || input.length < min || input.length > max) throw new Error('Invalid array')
  return input.map(x=>string(x,'Entry',1,size))
}
export function validateScan(input) {
  return {
    score: integer(input.score,0,100),
    matched_skills: list(input.matched_skills,0,60,100),
    missing_skills: list(input.missing_skills,0,60,100),
    summary: string(input.summary,'Summary',1,2000),
    improvement_tips: list(input.improvement_tips,1,10,750)
  }
}
export function validateQuiz(input, count) {
  if (!Array.isArray(input.questions) || input.questions.length!==count) throw new Error('Wrong quiz length')
  const answers = []
  const questions = input.questions.map(q=>{
    const options = list(q.options,4,4,500)
    if(new Set(options).size!==4) throw new Error('Duplicate option')
    answers.push(integer(q.answer,0,3))
    return {question:string(q.question,'Question',5,900), options}
  })
  if (new Set(questions.map(q=>q.question)).size!==count) throw new Error('Duplicate question')
  return {questions,answers}
}
export function redact(text) {
  return text.replace(/[\w.+-]+@[\w.-]+\.[a-zA-Z]+/g,'[email]').replace(/\+?\d[\d() -]{8,}\d/g,'[phone]')
}

