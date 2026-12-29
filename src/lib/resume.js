export async function checkFile(file) {
  if(!file||file.size>5242880||!file.name.toLowerCase().endsWith('.pdf')||await file.slice(0,5).text()!=='%PDF-')
    throw new Error('Select a PDF up to 5 MB.')
}
export async function parseFile(file) {
  await checkFile(file)
  const {extractText,getDocumentProxy}=await import('unpdf')
  const doc=await getDocumentProxy(new Uint8Array(await file.arrayBuffer()))
  try {
    if(doc.numPages>15) throw new Error('Select a PDF of up to 15 pages.')
    const {text}=await extractText(doc,{mergePages:true})
    if(text.trim().length<40) throw new Error('No readable text. Paste the resume instead.')
    return text.slice(0,24000)
  }finally {
  if (typeof doc.destroy === 'function') {
    await doc.destroy()
  } else if (typeof doc.loadingTask?.destroy === 'function') {
    await doc.loadingTask.destroy()
  }
}
}

