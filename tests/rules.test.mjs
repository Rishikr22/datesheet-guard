import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assess,evaluate,extractRows,calendar,solHash,clashHash,CLASH,SOL} from '../extension/rules.js'
const p={code:'2032201101',date:'2026-12-11',status:'clash',name:'Literature'}
const profile={mode:'Regular',sem:'7',papers:[p]}
const cell=(str,x,y)=>({str,transform:[1,0,0,1,x,y]})
const make=(a,b,y)=>[a,'2:30 PM','1',p.code,'Literature',b,'9:30 AM'].map((s,i)=>cell(s,i*55,y))
const rows=extractRows([...make('07-12-2026','30-12-2026',527),...make('11-12-2026','01-01-2027',517)],2)
const doc={hash:clashHash,rows,notice:true,title:'DU notice',url:CLASH}
const check=(paper=p,who=profile,docs=[doc])=>assess(paper,who,docs)
test('a repeated code requires the original date',()=>{
  assert.equal(check().next,'2027-01-01')
  assert.equal(check({...p,date:'2026-12-07'}).next,'2026-12-30')
  assert.equal(check({...p,date:''}).kind,'review')
  assert.equal(check({...p,date:'2026-12-10'}).kind,'review')
  assert.equal(check({...p,time:'09:30'}).kind,'review')
})
test('first attempts and unsure students cannot be automatically moved',()=>{
  assert.equal(check({...p,status:'regular'}).next,undefined)
  assert.equal(check(p,{...profile,sem:'1'}).next,undefined)
  assert.equal(check({...p,status:'unknown'}).kind,'review')
})
test('a modified notice cannot inherit a verified exception',()=>{
  assert.equal(check(p,profile,[{...doc,hash:'changed'}]).kind,'review')
})
test('wrapped cells retain their date and time',()=>{
  const [r]=extractRows([cell('04-12-',30,263),cell('2026',30,251),cell('09:30',86,263),cell('AM',86,251),cell('5',265,257),cell('2152013501',338,257)],1)
  assert.deepEqual(r.dates,['2026-12-04'])
  assert.deepEqual(r.times,['09:30'])
  assert.equal(r.sem,'5')
})
test('direct timetable changes and conflicts',()=>{
  const normal={...doc,notice:false,hash:'table',rows:[{code:p.code,sem:'7',dates:['2026-12-13'],times:['14:30']}]}
  const current={...p,status:'regular'}
  assert.equal(check(current,profile,[normal]).kind,'change')
  assert.equal(check({...current,date:'2026-12-13',time:'09:30'},profile,[normal]).kind,'change')
  const other={...normal,rows:[{...normal.rows[0],dates:['2026-12-14']}]}
  assert.equal(check(current,profile,[normal,other]).kind,'review')
})
test('image-only SOL notice is programme and date specific',()=>{
  const docs=[{url:SOL,hash:solHash,rows:[]}]
  const who={course:'B.Com (Prog)',mode:'SOL',sem:'1'}
  const on21={...p,status:'regular',date:'2026-12-21',time:'09:30'}
  assert.equal(check(on21,who,docs).next,'2026-12-31')
  assert.equal(check(on21,profile,docs).next,undefined)
  assert.equal(check(p,who,docs).next,undefined)
})
test('unknown codes and empty portals do not count as matches',()=>{
  assert.equal(check({...p,code:'9999999999'}).kind,'missing')
  assert.equal(check(p,profile,[]).kind,'missing')
})
test('flags collisions across papers',()=>{
  const second={...p,code:'2102201101'}
  const result=evaluate({...profile,papers:[p,second]},[{...doc,rows:[...rows,...rows.map(r=>({...r,code:second.code}))]}])
  assert.deepEqual(result[0].overlap,[second.code])
  assert.deepEqual(result[1].overlap,[p.code])
})
test('calendar exports the correct instant in UTC and escapes labels',()=>{
  const event=calendar({...check(),name:'Hi,\nATTENDEE:bad'})
  assert.match(event,/DTSTART:20270101T040000Z/)
  assert.ok(!event.includes('\nATTENDEE:'))
  assert.throws(()=>calendar(p))
})
