import {studyPlan} from './planner.js'
import {courses,extras,evaluate,calendar,prettyDate,prettyTime,slot,solHash,HUB} from './rules.js'
const $=s=>document.querySelector(s)
const put=(to,t,text,cls='')=>{const n=document.createElement(t);n.className=cls;n.textContent=text;to.append(n);return n}
function link(box,title,url){
 const a=put(box,'a',title+' ↗','link')
 a.href=url;a.rel='noreferrer';a.target='_blank'
}
const key='dg-mobile-v1'
let db,profile,report,installer,checking=false,opened=0
function message(t){$('#message').textContent=t}
function store(){
 try{localStorage.setItem(key,JSON.stringify({profile,report}))}
 catch{message('Storage is unavailable. Keep this page open to retain your results.')}
}
function relabel(){
 const list=[...$('#papers').children]
 for(const [i,f] of list.entries()){
   f.querySelector('h2').textContent='Paper '+(i+1)
   f.querySelector('button').hidden=list.length===1
 }
 $('#add').hidden=list.length>=20
}
function add(p={}){
 const box=$('#paper').content.firstElementChild.cloneNode(true)
 for(const node of box.querySelectorAll('[name]'))if(p[node.name])node.value=p[node.name]
 box.querySelector('button').onclick=()=>{box.remove();relabel()}
 $('#papers').append(box);relabel()
 return box
}
function setup(){
 $('#result').hidden=true;$('#setup').hidden=false
 $('#papers').replaceChildren()
 $('#cancel').hidden=!profile
 for(const k of ['course','sem','mode'])if(profile)$('#'+k).value=profile[k]
 for(const n of document.querySelectorAll('#extras input'))n.checked=!!profile?.extras.includes(n.value)
 for(const p of profile?.papers||[{}])add(p)
 window.scrollTo(0,0)
}
function documents(){
 const list=new Set(profile.extras.map(x=>x.toLowerCase()))
 const separate=profile.mode==='SOL'&&['B.A. (Prog)','B.Com (Hons)'].includes(profile.course)
 list.add((profile.course+(separate?' - SOL':'')).toLowerCase())
 return db.catalog.flatMap((s,id)=>{
   if(s.hash===solHash&&!(profile.mode==='SOL'&&profile.course==='B.Com (Prog)'))return []
   if(!s.notice&&!list.has(s.title.toLowerCase()))return []
   const rows=db.rows[id].map(([code,page,sem,d,t,unclear,sol])=>({code,page,sem,dates:d?d.split(','):[],times:t?t.split(','):[],unclear,line:sol?'SOL students only':''}))
   return [{...s,id,rows}]
 })
}
function showPlan(stale){
 const box=$('#study-plan')
 box.replaceChildren()
 const {days,unknown}=studyPlan(report.results)
 const top=put(box,'div','','between')
 put(top,'h2','Study gaps')
 put(top,'span',days.length+' exam day'+(days.length===1?'':'s'),'badge')
 if(!days.length)put(box,'p','No matched dates today or later in this session.','fine')
 else {
   put(box,'p',(stale?'Provisional · ':'')+'Full days between matched exam dates, excluding today and exam days. Times in IST.','fine')
   for(const [i,item] of days.entries()){
     const {date,distance,gap,papers}=item
     const row=put(box,'div','','gap-day')
     const line=put(row,'div','','between')
     put(line,'b',prettyDate(date))
     const label=distance===0?'Today':distance===1?(i?'Back to back':'Tomorrow'):gap+' full day'+(gap===1?'':'s')+(i?' between':' before')
     put(line,'span',label,gap?'gap-count':'gap-count soon')
     for(const r of papers){
       const jump=put(row,'button','','plan-jump')
       jump.type='button'
       put(jump,'span',(r.name||r.code)+(r.kind==='change'?' · Changed':''))
       put(jump,'b',r.at?prettyTime(r.at).slice(3)+' ↓':'Check time ↓')
       jump.onclick=()=>{
         const card=$('#cards').children[report.results.indexOf(r)]
         card.focus({preventScroll:true});card.scrollIntoView({block:'center'})
       }
     }
     if(papers.length>1)put(row,'p','Multiple papers on this date. Check times and centres.','fine')
   }
 }
 if(unknown)put(box,'p',unknown+' paper'+(unknown===1?' is':'s are')+' unconfirmed and excluded. Verify any gaps against the official notices.','warn')
}
function draw(){
 $('#setup').hidden=true;$('#result').hidden=false
 $('#profile').textContent=profile.course+' · Sem '+profile.sem
 $('#summary').textContent=profile.mode+' · '+profile.papers.length+(profile.papers.length===1?' paper':' papers')
 $('#refresh').disabled=$('#clear').disabled=$('#edit').disabled=checking
 $('#refresh').textContent=checking?'Checking…':'Check now'
 const when=new Date(report.checked).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})
 const stale=!report.checked||Date.now()-report.checked>86400000||!!report.warning
 $('#status').className=stale&&!checking?'warn':'tip'
 $('#status').textContent=checking?'Showing saved data while we check DU…':(report.warning||'')+(report.checked?' Last verified '+when+' IST.':' Using the 27 Dec 2026 timetable snapshot. Verify on the DU portal.')
 if(new Date().toISOString().slice(0,10)>'2027-02-28')message('This session has ended. These results are historical.')
 $('#sources').replaceChildren()
 for(const s of report.sources)link($('#sources'),s.title,s.url)
 $('#cards').replaceChildren()
 const planner=$('#study-plan')||put($('#result'),'section','','panel stack')
 planner.id='study-plan'
 if(planner.nextElementSibling!==$('#cards'))$('#cards').before(planner)
 showPlan(stale||checking)
 for(const r of report.results){
   const card=put($('#cards'),'article','')
   card.tabIndex=-1
   const head=put(card,'div','','between')
   put(head,'span',r.code,'label')
   put(head,'span',({change:'Date or time differs',found:'Paper found',missing:'Not confirmed',review:'Check manually'})[r.kind],'badge'+(r.kind==='found'?'':' attention'))
   if(r.name)put(card,'h2',r.name)
   if(r.date&&(r.kind!=='found'||!r.next))put(card,'p','Original · '+slot(r.date,r.time),'muted')
   if(r.next){
     const date=put(card,'div','','exam-date')
     const cal=put(date,'div','','calendar')
     put(cal,'span',prettyDate(r.next).split(' ')[1]);put(cal,'b',Number(r.next.slice(8)))
     const detail=put(date,'div','')
     put(detail,'strong',prettyDate(r.next))
     put(detail,'p',r.at?prettyTime(r.at).slice(3)+' IST':'Confirm time on admit card','muted')
   }
   put(card,'p',r.reason,'muted')
   if(r.overlap.length)put(card,'p','Possible clash with '+r.overlap.join(', ')+'.','warn')
   if(r.sources.length)link(card,'View DU PDF · page '+r.sources[0].page,r.sources[0].url+'#page='+r.sources[0].page)
   if(r.at&&r.next&&!checking){
     const b=put(card,'button','Save to calendar (.ics)','secondary')
     b.onclick=()=>{
       if(!confirm((stale?'This is saved data. ':'')+'Confirm '+slot(r.next,r.at)+' IST against the official DU notice before adding this exam. Export now?'))return
       const a=put(card,'a','')
       a.href=URL.createObjectURL(new Blob([calendar(r)],{type:'text/calendar;charset=utf-8'}))
       a.download='DU-'+r.code+'.ics';a.click()
       setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},20000)
     }
   }
 }
}
function makeReport(docs,checked,warning){
 return {checked,warning,results:evaluate(profile,docs),sources:docs.map(({url,title,hash})=>({url,title,hash}))}
}
async function check(){
 if(checking||!profile)return
 checking=true;opened=Date.now()
 const docs=documents()
 if(!report)report=makeReport(docs,0,'')
 draw();store()
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),24000)
 async function get(id){
  const r=await fetch('/api/du?doc='+id,{signal:controller.signal,cache:'no-store',credentials:'omit'})
  if(!r.ok)throw Error()
  return r
 }
 try{
   const index=await (await get('index')).json()
   const timestamps=[index.checked]
   if(index.added.length||docs.some(d=>index.missing.includes(d.id)))throw Error('DU has changed the document list. Review the official portal.')
   const queue=docs.slice()
   async function verify(){
    while(queue.length){
      const file=queue.shift()
      const r=await get(file.id)
      if(r.headers.get('content-type')?.includes('application/pdf')){
        const {parsePDF}=await import('./scan.js')
        const fresh=await parsePDF(await r.arrayBuffer(),file)
        if(fresh.scanned||!fresh.rows.length)throw Error('A revised PDF requires manual review.')
        Object.assign(file,fresh)
        timestamps.push(Number(r.headers.get('X-Checked-At')))
      }else{
        const state=await r.json()
        if(file.hash!==state.hash)throw Error('A DU file changed. Check the official PDF.')
        timestamps.push(state.checked)
      }
    }
   }
   await Promise.all([verify(),verify()])
   const checked=Math.min(...timestamps)
   if(!checked||!Number.isFinite(checked))throw Error()
   report=makeReport(docs,checked,'')
 }catch(e){
   report.warning=/^(DU has|A revised|A DU)/.test(e.message)?e.message:'Live verification unavailable. These dates may be out of date.'
 }finally{clearTimeout(timer);controller.abort();checking=false;store();draw()}
}
$('#setup').onsubmit=e=>{
 e.preventDefault()
 const papers=[]
 for(const n of $('#papers').children){
   const p=Object.fromEntries([...n.querySelectorAll('[name]')].map(c=>[c.name,c.value.trim()]))
   if(papers.some(x=>x.code===p.code)){alert('This code is already on your list.');return}
   if(p.status==='clash'&&$('#sem').value!=='7'){alert('The Semester I repeat clash notice applies to Semester VII students only.');return}
   papers.push(p)
 }
 profile={course:$('#course').value,mode:$('#mode').value,sem:$('#sem').value,extras:[...document.querySelectorAll('#extras input:checked')].map(c=>c.value),papers}
 report=null;$('#local').value='';$('#comparison').replaceChildren()
 window.scrollTo(0,0);check()
}
$('#local').onchange=async e=>{
 const f=e.target.files[0]
 if(!f)return
 const box=$('#comparison')
 box.textContent='Reading your file…'
 try{
   if(f.size>16*1024*1024)throw Error()
   const {parsePDF}=await import('./scan.js')
   const doc=await parsePDF(await f.arrayBuffer(),{url:'',title:'My file'})
   box.textContent=report.sources.some(d=>d.hash===doc.hash)?'Matches a saved document.':'Different file. Verify its publication date.'
   if(doc.scanned||(!doc.rows.length&&doc.hash!==solHash))put(box,'p','Some pages are unreadable. Verify manually.','warn')
   for(const r of evaluate(profile,[doc])){
     const old=report.results.find(x=>x.code===r.code)
     const changed=r.next&&old?.next&&(r.next!==old.next||r.at!==old.at)
     put(box,'p',r.code+' · '+(r.next?slot(r.next,r.at):r.reason)+(changed?' · Saved result differs.':''),changed?'warn':'')
   }
 }catch{box.textContent='Use an unlocked, text-based PDF under 16 MB.'}
}
$('#add').onclick=()=>add().querySelector('input').focus()
$('#edit').onclick=setup;$('#cancel').onclick=draw;$('#refresh').onclick=check
$('#clear').onclick=()=>{if(confirm('Erase your papers and saved results on this device?')){try{localStorage.removeItem(key)}catch{}location.reload()}}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e})
$('#install').onclick=async()=>{
 if(installer){await installer.prompt();installer=null;return}
 const box=$('#help');box.hidden=false;box.open=!box.open
}
if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('#install').hidden=true
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>message('Offline mode unavailable. Keep this page online.'))
for(const c of courses)$('#course').add(new Option(c,c))
for(const x of extras){
 const l=put($('#extras'),'label','','check'),n=put(l,'input','')
 n.type='checkbox';n.value=x;l.append(x)
}
try{
 db=await (await fetch('/schedule.json')).json()
 try{({profile,report}=JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
 $('#loading').hidden=true
 if(profile?.papers?.length)check()
 else setup()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('#result').hidden&&Date.now()-opened>1800000)check()})
}catch{$('#loading').hidden=true;message('Unable to load the timetable. Reconnect and reload this page.')}
