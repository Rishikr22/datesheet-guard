import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const sources=JSON.parse(readFileSync(join(process.cwd(),'mobile/catalog.json'),'utf8'))
const index='https://misc.exam.du.ac.in/datesheetnd26/'
// The caller can select a document ID only. No custom addresses or redirects.
export default async function check(req,res){
  res.setHeader('Cache-Control','no-store')
  const id=req.query.doc
  if(req.method!=='GET'||typeof id!=='string'||(id!=='index'&&(!/^(0|[1-9]\d?)$/.test(id)||!sources[id])))return res.status(400).json({error:'Invalid document'})
  try{
    const url=id==='index'?index:sources[id].url
    const upstream=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12500)})
    if(!upstream.ok)throw Error()
    const checked=Date.now()
    const cache=()=>res.setHeader('Cache-Control','public, max-age=0, s-maxage=1800, must-revalidate')
    if(id==='index'){
      const html=await upstream.text()
      const urls=new Set()
      for(const [,path] of html.matchAll(/href\s*=\s*["']([^"']+\.pdf)["']/gi)){
        const u=new URL(path.replaceAll('\\','/').replaceAll('&amp;','&'),index)
        if(u.href.startsWith(index+'assets/NEP/'))urls.add(u.href)
      }
      if(urls.size<2)throw Error()
      const known=new Set(sources.map(f=>f.url))
      const missing=sources.flatMap((d,i)=>d.url.includes('/assets/NEP/')&&!urls.has(d.url)?[i]:[])
      const added=[...urls].filter(u=>!known.has(u))
      cache()
      return res.json({checked,missing,added:added.slice(0,15)})
    }
    const data=Buffer.from(await upstream.arrayBuffer())
    if(data.length>25000000||!data.subarray(0,4).equals(Buffer.from('%PDF')))throw Error()
    const hash=createHash('sha256').update(data).digest('hex')
    cache()
    if(hash===sources[id].hash||data.length>4000000)return res.json({checked,hash})
    res.setHeader('Content-Type','application/pdf')
    res.setHeader('X-Checked-At',String(checked))
    res.setHeader('Content-Disposition','attachment; filename="revision.pdf"')
    return res.send(data)
  }catch{return res.status(503).json({error:'DU could not be reached'})}
}
