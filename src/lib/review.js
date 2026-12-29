// Keep suggestions anchored to the original input. Never manufacture numerical claims.
export function lineFixes(text){
  const lines=text.split('\n')
  const notes=[]
  let start=0
  for(const [i,raw] of lines.entries()){
    const value=raw.trim()
    let tip
    const weak=value.match(/^(?:[-•*]\s*)?(?:i\s+)?(helped with|responsible for|worked on|was involved in|assisted with|participated in)\b/i)
    if(weak)tip='Replace “'+weak[1]+'” with a specific action, then name the feature or deliverable.'
    else if(value.length>165)tip='Split this into shorter bullets. Keep one action and one result per bullet.'
    else if(/\b(built|developed|implemented|reduced|optimized|improved|created|designed|automated|maintained|managed)\b/i.test(value)&&!/\d/.test(value))tip='Describe the result. Add a verified measure of usage, time saved or quality if available.'
    else if(/\b(various|numerous|multiple|several|many|etc)\b/i.test(value))tip='Replace vague quantities with a specific example or an accurate count.'
    else if(/^(skills|technologies|tools)\s*:/i.test(value)&&value.split(',').length>7)tip='Group skills by category and put the ones required for this role first.'
    else if(/\b(hard[- ]?working|team player|go.getter|detail.oriented|self.motivated)\b/i.test(value))tip='Replace this trait with a short example of a project or team contribution.'
    if(tip)notes.push({line:i+1,start,end:start+raw.length,tip,value})
    start+=raw.length+1
  }
  return notes
}
