import {HUB,SOL,CLASH,solHash,clashHash,extractRows,evaluate} from './rules.js'
import * as pdf from './vendor/pdf.min.mjs'
pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href
const limit=16*1024*1024

export function chooseFiles(html,profile){
  const doc=new DOMParser().parseFromString(html,'text/html')
  const files=new Map()
  const errors=[]
  const expected=[...profile.extras]
  if(!profile.course.startsWith('Other')){
    const separate=profile.mode==='SOL'&&['B.A. (Prog)','B.Com (Hons)'].includes(profile.course)
    expected.unshift(profile.course+(separate?' - SOL':''))
  }
  const norm=s=>s.toLowerCase().replace(/[.\s-]/g,'')
  const found=new Set()
  for(const a of doc.querySelectorAll('a[href]')){
    let url
    try{url=new URL(a.getAttribute('href').replaceAll('\\','/'),HUB)}catch{continue}
    if(!url.href.startsWith(HUB)||!url.pathname.toLowerCase().endsWith('.pdf'))continue
    const tr=a.closest('tr')
    const title=(tr?.querySelector('[data-label="Course"]')?.textContent||a.textContent).trim().replace(/\s+/g,' ').slice(0,150)
    const notice=/notice|revis|reschedu|corrigend|clash|postpon|cancel|change|amend|addendum|modification/i.test(title+' '+url.pathname)
    const course=expected.find(c=>norm(c)===norm(title))
    if(notice || (course&&/\/NEP\//i.test(url.pathname))){
      if(course)found.add(course)
      files.set(url.href,{url:url.href,title,notice})
    }
  }
  if(!doc.querySelector('tr[data-menu-row]'))errors.push('DU index unavailable or its layout has changed.')
  for(const c of expected)if(!found.has(c))errors.push('Table unavailable for '+c+'.')
  if(!files.has(CLASH))files.set(CLASH,{url:CLASH,title:'Semester I repeat clash notice',notice:true})
  if(profile.mode==='SOL'&&profile.course==='B.Com (Prog)')files.set(SOL,{url:SOL,title:'B.Com (Prog) SOL revision',notice:true})
  if(files.size>18)errors.push('More than 18 documents listed. Review the portal for additional notices.')
  return {files:[...files.values()].slice(0,18),errors}
}
export async function parsePDF(buffer,meta){
  if(buffer.byteLength>limit)throw Error('PDF exceeds 16 MB.')
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),b=>b.toString(16).padStart(2,'0')).join('')
  // Reviewed rule for DU's image-only SOL circular. Any changed file needs a fresh review.
  if(hash===solHash)return {...meta,hash,rows:[],scanned:false}
  const task=pdf.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,useSystemFonts:true,useWasm:false,disableFontFace:true,stopAtErrors:true})
  try{
    const doc=await task.promise
    if(doc.numPages>100)throw Error('PDF exceeds 100 pages.')
    let scanned=false
    const rows=[]
    for(let n=1;n<=doc.numPages;n++){
      const page=await doc.getPage(n)
      const {items}=await page.getTextContent()
      if(!items.some(i=>i.str?.trim())&&hash!==clashHash)scanned=true
      if(items.length>10000)throw Error('Complex layout. Review manually.')
      rows.push(...extractRows(items,n))
      page.cleanup()
    }
    return {...meta,hash,rows,scanned}
  }finally{await task.destroy()}
}
async function request(url){
  if(!url.startsWith(HUB))throw Error('Unexpected document location.')
  const r=await fetch(url,{credentials:'omit',cache:'no-cache',redirect:'error',signal:AbortSignal.timeout(19000),referrerPolicy:'no-referrer'})
  if(!r.ok)throw Error('DU returned '+r.status)
  if(Number(r.headers.get('content-length'))>limit)throw Error('File too large.')
  return r
}
export async function scan(profile){
  let html=''
  try{html=await (await request(HUB)).text()}catch{/* chooseFiles records the index failure */}
  const {files,errors}=chooseFiles(html,profile)
  const docs=[]
  const checks=files.slice()
  async function work(){
    while(checks.length){
      const file=checks.shift()
      try{
        const doc=await parsePDF(await (await request(file.url)).arrayBuffer(),file)
        docs.push(doc)
        if(doc.scanned||(!doc.rows.length&&doc.hash!==solHash))errors.push(file.title+' needs manual review.')
      }catch{errors.push('Could not read '+file.title+'.')}
    }
  }
  await Promise.all([work(),work()])
  docs.sort((a,b)=>a.url.localeCompare(b.url))
  const results=evaluate(profile,docs)
  const issues=[...new Set(errors)].sort()
  const record=docs.map(({hash,url,title,notice})=>({hash,url,title,notice}))
  return {issues,results,record,checked:Date.now(),files}
}
