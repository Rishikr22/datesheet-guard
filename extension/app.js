import {courses,extras,slot,calendar,evaluate,SESSION,solHash} from './rules.js'
const $=s=>document.querySelector(s)
const local=chrome.storage.local
const el=(parent,tag,txt,css='')=>{
  const n=document.createElement(tag)
  n.className=css;n.textContent=txt;parent.append(n);return n
}
function source(parent,s,txt){
  const a=el(parent,'a',txt)
  a.href=s.url+(s.page?'#page='+s.page:'')
  a.target='_blank';a.rel='noreferrer'
}
let state={}
let editing=false
function relabel(){
  const list=[...$('#papers').children]
  list.forEach((node,i)=>{
    node.querySelector('.number').textContent='Paper '+(i+1)
    node.querySelector('.remove').hidden=list.length===1
  })
  $('#add').hidden=list.length>=20
}
function add(p={}){
  const box=$('#paperTemplate').content.firstElementChild.cloneNode(true)
  for(const control of box.querySelectorAll('[name]')){
    if(p[control.name])control.value=p[control.name]
    control.oninput=()=>control.setCustomValidity('')
  }
  box.querySelector('.remove').onclick=()=>{box.remove();relabel();document.querySelectorAll('[name=code]').forEach(c=>c.setCustomValidity(''))}
  $('#papers').append(box);relabel()
  return box
}
function setup(){
  editing=true
  const profile=state.profile
  $('#dashboard').hidden=true;$('#setup').hidden=false
  $('#cancel').hidden=!profile
  for(const key of ['course','mode','sem'])if(profile)$('#'+key).value=profile[key]
  $('#auto').checked=profile?.auto??true
  for(const c of document.querySelectorAll('#extras input'))c.checked=profile?.extras.includes(c.value)||false
  $('#papers').replaceChildren()
  for(const p of profile?.papers||[{}])add(p)
  window.scrollTo(0,0)
}
function show(){
  if(editing)return
  const {profile,report,started,error}=state
  if(!profile)return setup()
  $('#dashboard').hidden=false;$('#setup').hidden=true
  $('#profile').textContent=[profile.course,'Sem '+profile.sem,profile.mode,SESSION,profile.auto?'6-hour checks':'Manual checks'].join(' · ')
  const busy=started&&Date.now()-started<300000
  $('#edit').disabled=$('#refresh').disabled=$('#reset').disabled=!!busy
  $('#status').textContent=busy?'Reading DU documents…':report?'Last check • '+new Date(report.checked).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+' IST':'Ready to check'
  const w=$('#warnings');w.replaceChildren()
  const warn=t=>el(w,'div',t,'warning')
  if(error)warn(error+(report?' Showing earlier results.':''))
  if(!report&&started&&!busy)warn('Check interrupted. Please retry.')
  if(report&&Date.now()-report.checked>86400000)warn('These results are over a day old. Check again.')
  if(report?.issues.length)warn('Partial check. '+report.issues.join(' '))
  if(report?.updated?.length)warn('New or updated documents • '+report.updated.join(', '))
  if(new Date().toISOString().slice(0,10)>'2027-02-28')warn('This session has ended. Check DU for the next session.')
  const list=$('#results');list.replaceChildren()
  for(const row of report?.results||profile.papers)card(list,row,!!error||!!report?.issues.length||!!busy||Date.now()-report?.checked>86400000)
  const links=$('#sources');links.replaceChildren()
  for(const f of report?.files||[])source(links,f,(report.record.some(r=>r.url===f.url)?'':'Unread · ')+f.title+' ↗')
  $('#sourceBox').hidden=!report
}
function card(list,r,stale){
  const box=el(list,'article','')
  const line=el(box,'div','','line')
  const tags={change:'Schedule differs',found:'Paper found',review:'Review needed',missing:'Unconfirmed'}
  el(line,'span',tags[r.kind]||'Saved paper','tag '+(r.kind||'missing'))
  el(line,'span',r.code,'code')
  if(r.name)el(box,'h2',r.name)
  if(r.date&&(!r.next||r.kind==='change'))el(box,'p','Saved · '+slot(r.date,r.time))
  if(r.previous)el(box,'p','Previous check · '+slot(r.previous.date,r.previous.time))
  if(r.next)el(box,'div',slot(r.next,r.at)+(r.at?' IST':' · Check time'),'date')
  if(r.reason)el(box,'p',r.reason)
  if(r.overlap?.length)el(box,'div','Possible clash with '+r.overlap.join(', ')+'. Check both papers.','warning')
  for(const s of r.sources||[])source(box,s,s.title+' · p. '+s.page+' ↗')
  if(r.at&&r.next&&!stale){
    const download=el(box,'button','Export exam start (.ics)','link')
    download.onclick=()=>{
      if(!confirm('Have you checked the latest DU notice for '+r.code+'? Export the exam start at '+slot(r.next,r.at)+' IST?'))return
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([calendar(r)],{type:'text/calendar'}))
      a.download='du-'+r.code+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
    }
  }
}
async function refresh(){
  $('#refresh').disabled=true
  $('#status').textContent='Contacting DU…'
  try{await chrome.runtime.sendMessage({type:'check'})}
  catch{await local.set({started:0,error:'Check interrupted. Reopen this page and try again.'})}
  await load()
}
async function load(){state=await local.get(null);show()}
$('#setup').onsubmit=async e=>{
  e.preventDefault()
  const papers=[]
  for(const box of $('#papers').children){
    const p=Object.fromEntries([...box.querySelectorAll('[name]')].map(c=>[c.name,c.value.trim()]))
    const field=box.querySelector('[name=code]')
    field.setCustomValidity('')
    if(papers.some(a=>a.code===p.code)){
      field.setCustomValidity('This paper is already listed.');field.reportValidity();return
    }
    if(p.status==='clash'&&$('#sem').value!=='7'){
      alert('The Semester I clash notice is for Semester VII students. Check your current semester.');return
    }
    papers.push(p)
  }
  const profile={course:$('#course').value,mode:$('#mode').value,sem:$('#sem').value,papers,
    extras:[...document.querySelectorAll('#extras input:checked')].map(n=>n.value),
    auto:$('#auto').checked,version:Date.now()}
  await local.set({profile,report:null,error:'',started:0})
  editing=false
  $('#comparison').replaceChildren();$('#localFile').value=''
  await load();window.scrollTo(0,0);await refresh()
}
$('#localFile').onchange=async e=>{
  const file=e.target.files[0],out=$('#comparison')
  if(!file)return
  out.textContent='Reading on this device…'
  try{
    if(file.size>16*1024*1024)throw Error()
    const {parsePDF}=await import('./scan.js')
    const doc=await parsePDF(await file.arrayBuffer(),{title:'Local copy',url:'',notice:false})
    const same=state.report?.record.find(r=>r.hash===doc.hash)
    out.replaceChildren()
    if(same)el(out,'p','Exact copy of '+same.title+' at the last check. Check for newer notices too.')
    else el(out,'p','This file differs from the checked documents. Its publication date is unverified.')
    if(doc.scanned||(!doc.rows.length&&doc.hash!==solHash))el(out,'p','Some pages were unreadable. Verify manually.','warning')
    for(const r of evaluate(state.profile,[doc])){
      const online=state.report?.results.find(p=>p.code===r.code)
      const mismatch=r.next&&online?.next&&(r.next!==online.next||r.at!==online.at)
      el(out,'p',r.code+' · '+(r.next?slot(r.next,r.at):r.reason)+(mismatch?' — Possibly outdated. Online check showed '+slot(online.next,online.at)+'.':''),mismatch?'warning':'')
    }
  }catch{out.textContent='Could not read this file. Use an unlocked text PDF under 16 MB.'}
}
for(const course of courses)$('#course').add(new Option(course,course))
for(const name of extras){
  const label=el($('#extras'),'label','','tick')
  const c=el(label,'input','');c.type='checkbox';c.value=name;label.append(name)
}
$('#edit').onclick=setup
$('#expand').onclick=()=>chrome.runtime.openOptionsPage()
$('#expand').hidden=window.innerWidth>500
$('#refresh').onclick=refresh
$('#cancel').onclick=()=>{editing=false;show()}
$('#add').onclick=()=>add().querySelector('input').focus()
$('#reset').onclick=async()=>{
  if(!confirm('Remove your saved papers and results from this browser?'))return
  await local.clear();await chrome.action.setBadgeText({text:''});location.reload()
}
chrome.storage.onChanged.addListener((_,area)=>{if(area==='local')load()})
await load()
