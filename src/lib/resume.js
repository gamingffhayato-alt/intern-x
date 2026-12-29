export async function checkFile(file) {
  if(!file||file.size>5242880||!file.name.toLowerCase().endsWith('.pdf')||await file.slice(0,5).text()!=='%PDF-')
    throw new Error('Select a PDF up to 5 MB.')
}

export async function parseFile(file) {
  await checkFile(file)
  return readResume(new Uint8Array(await file.arrayBuffer()))
}

// Shared by browser imports and server-side screening of stored resumes.
export async function readResume(bytes) {
  const {getDocumentProxy}=await import('unpdf')
  const doc=await getDocumentProxy(bytes)
  return readPages(doc)
}

export async function readPages(doc) {
  try {
    if(doc.numPages>15) throw new Error('Select a PDF of up to 15 pages.')
    const pages=[]
    for(let n=1;n<=doc.numPages;n++){
      const page=await doc.getPage(n)
      const {items}=await page.getTextContent()
      const lines=[]
      let line=''
      for(const item of items){
        if(typeof item.str!=='string') continue
        line+=item.str
        if(item.hasEOL){
          lines.push(line.trimEnd())
          line=''
        }
      }
      if(line)lines.push(line.trimEnd())
      pages.push(lines.join('\n'))
    }
    const text=pages.join('\n\n').trim()
    if(text.length<40)throw new Error('No readable text. Paste the resume instead.')
    return text.slice(0,24000)
  } finally {
    // A cleanup failure must not replace the extracted text or the parsing error.
    try {
      const task=doc.loadingTask
      if(typeof task?.destroy==='function') await task.destroy()
      else if(typeof doc.cleanup==='function') await doc.cleanup()
    } catch {
      console.warn('PDF cleanup was unavailable.')
    }
  }
}
