const version='datesheet-mobile-3'
const shell=['/app','/phone.js','/planner.js','/phone.css','/common.css','/app.webmanifest','/schedule.json','/rules.js','/scan.js','/mark.svg','/icon-180.png','/icon-192.png','/icon-512.png','/vendor/pdf.min.mjs','/vendor/pdf.worker.min.mjs']
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(shell)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('datesheet-mobile-')&&k!==version)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin!==location.origin||e.request.method!=='GET'||!shell.includes(u.pathname))return
 e.respondWith((async()=>{
   const cache=await caches.open(version)
   try{
     const r=await fetch(e.request)
     if(!r.ok)throw Error()
     await cache.put(u.pathname,r.clone())
     return r
   }catch{return (await cache.match(u.pathname))||Response.error()}
 })())
})
