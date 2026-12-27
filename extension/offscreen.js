import {scan} from './scan.js'
chrome.runtime.onMessage.addListener((msg,_,reply)=>{
  if(msg.type!=='read')return
  scan(msg.profile).then(report=>reply({report})).catch(()=>reply({error:'Document check interrupted. Retry or open the DU portal.'}))
  return true
})
