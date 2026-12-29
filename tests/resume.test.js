import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readPages} from '../src/lib/resume.js'
const text='Developed an accessible application tracker using React and SQL.'
const doc=()=>({numPages:1,getPage:async()=>({getTextContent:async()=>({items:[{str:text,hasEOL:true}]})})})
test('PDF with no destroy method returns extracted text',async()=>{
  assert.equal(await readPages(doc()),text)
})
test('Read consecutive pages, preserve lines and release the loading task once',async()=>{
  let calls=0
  const d={...doc(),numPages:2,loadingTask:{destroy:async()=>calls++}}
  assert.equal(await readPages(d),text+'\n\n'+text)
  assert.equal(calls,1)
})
test('A cleanup exception cannot discard the text or mask a parser exception',async t=>{
  t.mock.method(console,'warn',()=>{})
  const d={...doc(),loadingTask:{destroy:async()=>{throw new TypeError('a.destroy is not a function')}}}
  assert.equal(await readPages(d),text)
  await assert.rejects(readPages({...d,getPage:async()=>{throw Error('Locked PDF')}}),/Locked PDF/)
})
test('Oversized and image-only PDFs still fail validation',async()=>{
  await assert.rejects(readPages({numPages:16}),/15 pages/)
  await assert.rejects(readPages({numPages:1,getPage:async()=>({getTextContent:async()=>({items:[]})})}),/No readable text/)
})
