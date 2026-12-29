// Dates are grouped by local calendar day. The current interval includes today.
export function windowsFor(items, days, now = new Date()) {
  const boundary = offset => new Date(now.getFullYear(),now.getMonth(),now.getDate()+offset).getTime()
  const from = boundary(1-days), prior = boundary(1-days*2), until = boundary(1)
  const current = [], previous = []
  for (const row of items) {
    const stamp=Date.parse(row.created_at)
    if (stamp>=from && stamp<until) current.push(row)
    else if (stamp>=prior && stamp<from) previous.push(row)
  }
  return {current,previous,from,until}
}

export function average(rows) {
  const scores=rows.map(r=>r.ats_score).filter(Number.isFinite)
  return scores.length ? Math.round(scores.reduce((sum,n)=>sum+n,0)/scores.length) : null
}

export function seriesFor(items, days, now = new Date()) {
  const start=new Date(now.getFullYear(),now.getMonth(),now.getDate()-days+1)
  const bins=Array.from({length:days},(_,i)=>{
    const date=new Date(start)
    date.setDate(start.getDate()+i)
    return {date, rows:[]}
  })
  const dayKey=date=>Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())
  for(const row of items) {
    const index=(dayKey(new Date(row.created_at))-dayKey(start))/86400000
    bins[index]?.rows.push(row)
  }
  return bins.map(({date,rows})=>({
    label:date.toLocaleDateString('en-GB',{day:'numeric',month:'short'}),
    date:date.toDateString(), count:rows.length, score:average(rows)
  }))
}

const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'})
export function sortedRows(rows, accessor, direction) {
  if(!accessor)return rows
  return rows.slice().sort((a,b)=>{
    const x=accessor(a),y=accessor(b)
    if(x==null||y==null)return Number(x==null)-Number(y==null)
    const delta=typeof x==='number'&&typeof y==='number'?x-y:collator.compare(String(x),String(y))
    return direction==='desc'?-delta:delta
  })
}

