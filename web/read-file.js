export async function readFile(file){
 if(file.size>16*1024*1024)throw Error('Choose a file under 16 MB.')
 const ext=file.name.toLowerCase().split('.').pop()
 if(['txt','md'].includes(ext))return (await file.text()).trim()
 if(ext==='docx'){
   const zip=await JSZip.loadAsync(await file.arrayBuffer())
   const fileXML=zip.file('word/document.xml')
   if(!fileXML||fileXML._data?.uncompressedSize>12000000)throw Error('Use a smaller DOCX file or paste the text.')
   const doc=new DOMParser().parseFromString(await fileXML.async('string'),'application/xml')
   if(doc.querySelector('parsererror'))throw Error('Unable to read that DOCX.')
   return [...doc.getElementsByTagNameNS('*','p')].map(p=>[...p.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('')).join('\n').trim()
 }
 if(ext!=='pdf')throw Error('Choose a PDF, DOCX, TXT or Markdown file.')
 const pdf=await import('./vendor/pdf.min.mjs')
 pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href
 const task=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useWasm:false,disableFontFace:true,useSystemFonts:true})
 try{
   const doc=await task.promise
   if(doc.numPages>150)throw Error('Select a PDF with at most 150 pages.')
   const pages=[]
   for(let n=1;n<=doc.numPages;n++){
     const p=await doc.getPage(n)
     const content=await p.getTextContent()
     const text=content.items.map(i=>(i.str||'')+(i.hasEOL?'\n':' ')).join('').trim()
     pages.push(text);p.cleanup()
   }
   if(pages.some(s=>!s)&&pages.some(Boolean)&&!confirm('Some PDF pages have no selectable text. Compare only the readable pages?'))return ''
   return pages.join('\n\n').trim()
 }finally{await task.destroy()}
}
