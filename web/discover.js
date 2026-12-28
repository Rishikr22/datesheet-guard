async function json(url,params){
 const u=new URL(url)
 u.search=new URLSearchParams(params)
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),10000)
 try{
   const response=await fetch(u,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal})
   if(!response.ok)throw Error('Source unavailable')
   return await response.json()
 }finally{clearTimeout(timeout)}
}
async function wiki(q){
 const data=await json('https://en.wikipedia.org/w/api.php',{origin:'*',action:'query',format:'json',generator:'search',gsrsearch:'"'+q+'"',gsrlimit:2,gsrnamespace:0,prop:'extracts',explaintext:1,exlimit:2})
 if(data.error)throw Error()
 return Object.values(data.query?.pages||{}).filter(p=>p.extract&&p.pageid).map(p=>({
   name:p.title,type:'Wikipedia',url:'https://en.wikipedia.org/?curid='+p.pageid,text:p.extract.slice(0,200000)
 }))
}
async function europe(q){
 const data=await json('https://www.ebi.ac.uk/europepmc/webservices/rest/search',{format:'json',query:'TITLE_ABS:"'+q+'"',resultType:'core',pageSize:2})
 if(!data.resultList)throw Error()
 return data.resultList.result.filter(p=>p.abstractText&&p.id&&p.source).map(p=>({
   name:p.title||'Research abstract',type:'Europe PMC abstract',
   url:'https://europepmc.org/article/'+encodeURIComponent(p.source)+'/'+encodeURIComponent(p.id),
   text:p.abstractText.replace(/<[^>]*>/g,' ').slice(0,50000)
 }))
}
export async function findSources(phrases){
 const results=new Map()
 let failed=0
 for(const q of phrases){
   const responses=await Promise.allSettled([wiki(q),europe(q)])
   for(const r of responses){
     if(r.status!=='fulfilled'){failed++;continue}
     for(const doc of r.value)results.set(doc.url,doc)
   }
 }
 return {docs:[...results.values()],failed}
}
