const local=chrome.storage.local
const api=chrome.runtime
let running=false
async function readerOpen(){
  return (await api.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']})).length>0
}
async function schedule(){
  if(!await chrome.alarms.get('du'))await chrome.alarms.create('du',{periodInMinutes:360})
}
api.onInstalled.addListener(()=>{schedule()})
api.onStartup.addListener(async()=>{
  await schedule()
  const {report}=await local.get('report')
  if(!report||Date.now()-report.checked>21600000)await run(true)
})
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='du')run(true)})
chrome.notifications.onClicked.addListener(()=>api.openOptionsPage())
async function run(automatic){
  if(running)return
  running=true
  try{
    const {profile,report:prior}=await local.get(['profile','report'])
    if(!profile?.papers?.length || (automatic&&!profile.auto))return
    await local.set({started:Date.now(),error:''})
    await schedule()
    if(!await readerOpen()){
      await chrome.offscreen.createDocument({url:'offscreen.html',reasons:['DOM_PARSER'],justification:'Read the public DU timetable index and its PDF tables on this device.'})
    }
    const data=await api.sendMessage({type:'read',profile})
    if(!data?.report)throw Error(data?.error||'The DU check failed.')
    if((await local.get('profile')).profile?.version!==profile.version)return
    const {report}=data
    if(!report.record.length)throw Error('No documents could be read. Check the DU portal and try again.')
    const changed=prior&&report.record.filter(f=>!prior.record.some(p=>p.url===f.url&&p.hash===f.hash))
    report.updated=(changed||[]).map(x=>x.title)
    report.results.forEach(row=>{
      const previous=prior?.results.find(p=>p.code===row.code)
      if(previous?.next&&row.next&&(previous.next!==row.next||previous.at!==row.at))row.previous={date:previous.next,time:previous.at}
    })
    const count=report.results.filter(p=>['change','review'].includes(p.kind)||p.overlap.length).length
    const badge=count?String(count):report.issues.length?'!':report.updated.length?'•':''
    await local.set({report,error:''})
    await chrome.action.setBadgeBackgroundColor({color:'#263bd4'})
    await chrome.action.setBadgeText({text:badge})
    if(automatic&&(report.updated.length||slots(prior)!==slots(report)||prior?.issues.join()!==report.issues.join())){
      await notify(count?count+' paper(s) need a look. Open DateSheet Guard to verify the latest schedule.':'Your DU document check changed. Review the sources and any check warnings.')
    }
  }catch(e){
    const error='Check incomplete. '+(e.message||'Try again.').slice(0,150)
    const prev=await local.get('error')
    await local.set({error})
    await chrome.action.setBadgeText({text:'!'})
    if(automatic&&!prev.error)await notify('DU could not be checked. Review the official portal.')
  }finally{
    try{if(await readerOpen())await chrome.offscreen.closeDocument()}catch{}
    await local.set({started:0})
    running=false
  }
}
function slots(snapshot){
  return JSON.stringify(snapshot?.results.map(r=>[r.code,r.kind,r.next,r.at,r.overlap]))
}
async function notify(message){
  try{await chrome.notifications.create('du-update',{type:'basic',iconUrl:'icons/128.png',title:'DateSheet Guard',message})}catch{}
}
api.onMessage.addListener((msg,_,reply)=>{
  if(msg.type!=='check')return
  run(false).then(()=>reply({done:true}),()=>reply({done:false}))
  return true
})
