import test from 'node:test'
import assert from 'node:assert/strict'
import {windowsFor,seriesFor,average,sortedRows} from '../src/lib/insights.js'
import {lineFixes} from '../src/lib/review.js'
import {snapshot} from '../src/lib/demo.js'
import {day} from '../src/lib/metrics.js'

test('Overview uses disjoint windows and local midnight across year boundaries',()=>{
  const now=new Date(2027,0,2,8)
  const rows=[-14,-13,-7,-6,-1,0,1].map(d=>({d,created_at:new Date(2027,0,2+d).toISOString()}))
  const {current,previous}=windowsFor(rows,7,now)
  assert.deepEqual(current.map(r=>r.d),[-6,-1,0])
  assert.deepEqual(previous.map(r=>r.d),[-13,-7])
  assert.match(day('2027-01-02'),/2 Jan/)
})
test('Daily chart uses real records, preserves zero and gaps, and ignores unscored rows',()=>{
  const now=new Date(2026,2,10)
  const rows=[[-2,0],[-2,70],[-2,null],[0,null]].map(([d,ats_score])=>({created_at:new Date(2026,2,10+d,14).toISOString(),ats_score}))
  assert.equal(average(rows),35)
  assert.equal(average([]),null)
  assert.deepEqual(seriesFor(rows,3,now).map(r=>[r.count,r.score]),[[3,35],[0,null],[1,null]])
})
test('The student demo includes current and comparison records for the overview',()=>{
  const {current,previous}=windowsFor(snapshot('student').applications,30)
  assert.equal(current.length,12)
  assert.equal(previous.length,8)
  assert.equal(current.filter(a=>a.status==='interview').length,2)
  assert.equal(seriesFor(current,30).reduce((n,row)=>n+row.count,0),current.length)
})
test('Sort handles missing values, natural order and ties without changing the input',()=>{
  const items=[{v:'role 10'},{v:null},{v:'Role 2'},{v:'Role 2'}]
  assert.deepEqual(sortedRows(items,r=>r.v,'asc'),[items[2],items[3],items[0],items[1]])
  assert.deepEqual(sortedRows(items,r=>r.v,'desc'),[items[0],items[2],items[3],items[1]])
  assert.equal(items[0].v,'role 10')
  const values=[35,100,8,null]
  assert.deepEqual(sortedRows(values,x=>x,'desc'),[100,35,8,null])
})
test('Line edit links select the original line even with blank lines and Unicode',()=>{
  const text='Résumé · Projects\n\n- Worked on dashboards\n  • Built a search form\n- Reduced load time by 21%.'
  const notes=lineFixes(text)
  assert.deepEqual(notes.map(n=>n.line),[3,4])
  assert.equal(text.slice(notes[1].start,notes[1].end),'  • Built a search form')
  assert.match(notes[0].tip,/Worked on/)
  assert.equal(lineFixes('Built 4 pages in React.').length,0)
})
