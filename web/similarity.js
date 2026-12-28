import {words,analyze,samples,numbers,percent} from './match.js'
import {readFile} from './read-file.js'
import {findSources} from './discover.js'
const $=s=>document.querySelector(s)
const put=(parent,tag,text,cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;parent.append(n);return n}
const sources=[]
let report,example=false,queryRevision=0,busy=false
function options(){return {quotes:$('#quotes').checked,refs:$('#refs').checked,min:Number($('#min').value)}}
function warn(s){$('#notice').textContent=s;if(s)$('#notice').scrollIntoView({block:'nearest'})}
function cleanName(f){return f.name.replace(/\.[^.]+$/,'')}
function change(){
  queryRevision++;$('#search').hidden=true;$('#phrases').replaceChildren();$('#searchNote').textContent=''
  $('#count').textContent=words($('#paper').value).length.toLocaleString()+' words'
  warn('')
}
function clearAll(){
  if(busy)return
  for(const s of ['#title','#paper','#sourceName','#sourceText','#sourceURL','#submitFile','#sourceFiles'])$(s).value=''
  $('#quotes').checked=$('#refs').checked=false;$('#min').value='8'
  $('#public').open=false;$('#pasteBox').hidden=true;$('#sampleFlag').hidden=true
  example=false;report=null;sources.length=0;list();change()
  for(const id of ['#paperBody','#breakdown','#reportTitle','#scope','#stamp'])$(id).replaceChildren()
}
function list(){
  const container=$('#sources')
  container.replaceChildren()
  for(const [i,s] of sources.entries()){
    const row=put(container,'div','','between sourceItem')
    const label=put(row,'div','')
    put(label,'b',s.name);put(label,'div',s.type+' · '+words(s.text).length.toLocaleString()+' words','fine')
    const remove=put(row,'button','×','plain')
    remove.setAttribute('aria-label','Remove '+s.name)
    remove.onclick=()=>{sources.splice(i,1);list()}
  }
}
function add(src){
  if(sources.length>=24)throw Error('Up to 24 sources can be compared at a time.')
  if(!src.text?.trim())throw Error('The source contains no readable text. Check for scanned pages.')
  if(src.text.length>600000)throw Error('Use a shorter comparison document.')
  if(sources.some(s=>s.text.trim()===src.text.trim()||(src.url&&s.url===src.url)))return false
  sources.push(src);return true
}
function pending(on){
  busy=on
  for(const id of ['#generate','#search','#import','#addFiles','#sample','#clear','#addText'])$(id).disabled=on
}
async function loadFiles(input,main){
  if(busy||!input.files.length)return
  if(main&&$('#paper').value.trim()&&!confirm('Replace the current paper?')){input.value='';return}
  pending(true);warn('Reading on this device…')
  try{
    for(const file of input.files){
      const text=await readFile(file)
      if(!text)throw Error(file.name+' has no readable text. Try an unlocked file or paste the text.')
      if(main){
        if(text.length>300000)throw Error('Use a shorter paper.')
        $('#paper').value=text;$('#title').value=cleanName(file).slice(0,120);change()
      }else if(!add({name:file.name,type:'File',text}))throw Error('Duplicate source skipped.')
    }
    warn('')
  }catch(e){warn(e.message||'Unable to read the file. Paste its text instead.')}
  finally{pending(false);list();input.value=''}
}
$('#import').onclick=()=>$('#submitFile').click()
$('#addFiles').onclick=()=>$('#sourceFiles').click()
$('#submitFile').onchange=e=>loadFiles(e.target,true)
$('#sourceFiles').onchange=e=>loadFiles(e.target,false)
$('#paste').onclick=()=>{$('#pasteBox').hidden=!$('#pasteBox').hidden;if(!$('#pasteBox').hidden)$('#sourceName').focus()}
$('#addText').onclick=()=>{
  const url=$('#sourceURL').value.trim()
  if(url&&(!/^https?:\/\//i.test(url)||!$('#sourceURL').checkValidity()))return warn('Enter a valid HTTP or HTTPS link.')
  try{
    if(!add({name:$('#sourceName').value.trim()||'Source '+(sources.length+1),text:$('#sourceText').value.trim(),url,type:'Pasted text'}))return warn('This source is already listed.')
    $('#sourceName').value=$('#sourceText').value=$('#sourceURL').value=''
    $('#pasteBox').hidden=true;list();warn('')
  }catch(e){warn(e.message)}
}
$('#paper').oninput=change
for(const id of ['#quotes','#refs'])$(id).onchange=change
$('#preview').onclick=()=>{
  change()
  const qs=samples($('#paper').value,options())
  if(!qs.length)return warn('Add a paper with at least seven eligible consecutive words.')
  for(const q of qs){
    const l=put($('#phrases'),'label','','check')
    const box=put(l,'input','');box.type='checkbox';box.value=q
    l.append(q)
  }
  $('#search').hidden=false
}
$('#search').onclick=async()=>{
  const selected=[...document.querySelectorAll('#phrases input:checked')].map(n=>n.value)
  if(!selected.length)return warn('Select the phrases you want to search.')
  const version=queryRevision
  warn('');pending(true);$('#searchNote').textContent='Looking for possible sources…'
  try{
    const {docs,failed}=await findSources(selected)
    if(version!==queryRevision)return
    let added=0
    for(const d of docs)if(sources.length<24&&add(d))added++
    list()
    $('#searchNote').textContent=added+' new sources added. '+(failed?failed+' searches unavailable. ':'')+(added?'Review the source list before comparing.':'Try a different phrase or provide sources manually.')
  }catch{warn('Public lookup failed. Upload or paste your sources.')}
  finally{pending(false)}
}
$('#clear').onclick=()=>{if(confirm('Remove this paper and all comparison sources?'))clearAll()}
$('#sample').onclick=()=>{
  if(($('#paper').value||sources.length)&&!confirm('Replace the current comparison with a sample?'))return
  clearAll();example=true;$('#sampleFlag').hidden=false
  $('#title').value='Study habits and recall'
  $('#paper').value='Short review sessions can make a difficult syllabus feel manageable.\n\nRetrieval practice asks students to recall an idea before looking at the answer. After attempting a question, I mark each mistake and write a correction in my own words.\n\n“Spacing several short sessions across the week gives students time to notice gaps in their understanding.” This works best for me when I keep the next session brief.\n\nReferences\nWorkshop notes on study habits and recall for undergraduate students.'
  add({name:'Workshop notes',type:'Sample',text:'Retrieval practice asks students to recall an idea before looking at the answer. A quick self-test makes the next review more focused. Workshop notes on study habits and recall for undergraduate students.'})
  add({name:'Weekly revision guide',type:'Sample',text:'Spacing several short sessions across the week gives students time to notice gaps in their understanding. Plan a second attempt two days later.'})
  change();list();$('#generate').click()
}
function selectSource(n){
  for(const m of document.querySelectorAll('#paperBody mark'))m.classList.toggle('dim',!!n&&!(Number(m.dataset.mask)&(1<<(n-1))))
  for(const b of document.querySelectorAll('#breakdown button'))b.setAttribute('aria-pressed',String(Number(b.dataset.number)===n))
  $('#active').textContent=n?'Showing source '+n+' · '+report.stats[n-1].name:'Numbers identify the matching sources.'
  if(n)document.querySelector('#paperBody mark:not(.dim)')?.scrollIntoView({block:'center'})
}
function draw(){
  const r=report
  $('#reportTitle').textContent=r.title
  $('#stamp').textContent=(r.example?'Sample · ':'')+r.date+' · '+r.total.toLocaleString()+' words in paper'
  $('#score').textContent=percent(r.percent);$('#wordsMatched').textContent=r.matched+' / '+r.eligible
  $('#passages').textContent=r.passages;$('#sourceCount').textContent=r.stats.filter(x=>x.count).length+' / '+r.stats.length
  $('#scope').textContent=r.note
  const body=$('#paperBody'),list=$('#breakdown')
  body.replaceChildren();list.replaceChildren()
  for(const p of r.parts){
    const substring=r.text.slice(p.start,p.end)
    if(!p.mask){body.append(substring);continue}
    const ids=numbers(p.mask)
    const m=put(body,'mark',substring,'c'+((ids[0]-1)%6))
    m.dataset.mask=p.mask;put(m,'sup',ids.join(','))
  }
  for(const s of [...r.stats].sort((a,b)=>b.count-a.count)){
    const wrap=put(list,'div','')
    const b=put(wrap,'button','');b.dataset.number=s.number
    const label=put(b,'b','')
    put(label,'span',s.number,'id c'+((s.number-1)%6));label.append(s.name)
    put(b,'span',s.type+' · '+(s.short?'Too short to compare':percent(s.percent)+' · '+s.count+' words'),'fine')
    if(s.count)b.onclick=()=>selectSource(b.getAttribute('aria-pressed')==='true'?0:s.number)
    else b.disabled=true
    if(s.url){const a=put(wrap,'a','Open source ↗');a.href=s.url;a.target='_blank';a.rel='noreferrer'}
  }
  selectSource(0)
  $('#inputView').hidden=true;$('#report').hidden=false;window.scrollTo(0,0)
}
$('#generate').onclick=()=>{
  if(!$('#paper').value.trim())return warn('Paste your paper or upload a document first.')
  if(!$('#pasteBox').hidden&&$('#sourceText').value.trim())return warn('Select “Add this source” before generating the report.')
  try{
    warn('')
    const opt=options(),r=analyze($('#paper').value,sources,opt)
    r.title=$('#title').value.trim()||'Untitled paper'
    r.example=example||sources.some(s=>s.type==='Sample')
    r.date=new Date().toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})
    r.note='Compared only with the '+r.stats.length+' listed source'+(r.stats.length===1?'':'s')+'. Minimum '+opt.min+' consecutive words. Quotes '+(opt.quotes?'excluded':'included')+', references '+(opt.refs?'excluded':'included')+'. '+(r.total-r.eligible)+' words excluded. Review matches in context.'
    report=r;draw()
  }catch(e){warn(e.message)}
}
$('#back').onclick=()=>{$('#inputView').hidden=false;$('#report').hidden=true;warn('');window.scrollTo(0,0)}
$('#all').onclick=()=>selectSource(0)
$('#print').onclick=()=>{selectSource(0);window.print()}
$('#pdf').onclick=async()=>{
  const b=$('#pdf')
  b.disabled=true;b.textContent='Preparing PDF…'
  try{
    const {makePDF}=await import('./report.js')
    const bytes=await makePDF(report)
    const a=put(document.body,'a','')
    a.download='Similarity-Report'+(report.example?'-Sample':'')+'.pdf'
    a.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}))
    a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},60000)
  }catch{warn('The download could not be prepared. Choose Print to save the highlighted report as PDF.')}
  finally{b.disabled=false;b.textContent='Download PDF ↓'}
}
if(new URLSearchParams(location.search).get('sample')==='1')$('#sample').click()
