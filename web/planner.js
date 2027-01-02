// Work with calendar days in India, independent of the student's device zone.
const day=86400000
export function studyPlan(results, now=Date.now()){
 const today=new Date(now+330*60000).toISOString().slice(0,10)
 const valid=results.filter(r=>['found','change'].includes(r.kind)&&r.next&&
  /^\d{4}-\d\d-\d\d$/.test(r.next)&&Number.isFinite(Date.parse(r.next))&&new Date(r.next).toISOString().slice(0,10)===r.next)
 const dates=new Map()
 for(const r of valid.filter(r=>r.next>=today).sort((a,b)=>
  a.next.localeCompare(b.next)||(a.at||'99').localeCompare(b.at||'99'))){
  if(!dates.has(r.next))dates.set(r.next,[])
  dates.get(r.next).push(r)
 }
 let previous=today
 const days=Array.from(dates,([date,papers])=>{
  const distance=(Date.parse(date)-Date.parse(previous))/day
  previous=date
  return {date,papers,distance,gap:Math.max(0,distance-1)}
 })
 return {today,days,unknown:results.length-valid.length}
}
