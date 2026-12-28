import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze,eligible,samples,percent} from '../web/match.js'
const p='One two three four five six seven eight nine ten.'
const sources=[{name:'First',text:'ONE two three FOUR five six seven'},{name:'Second',text:'three four five six seven eight nine'}]
const min=5
test('overlapping sources contribute unique words to the total',()=>{
 const r=analyze(p,sources,{min})
 assert.equal(r.matched,9);assert.equal(r.percent,90)
 assert.deepEqual(r.stats.map(s=>s.count),[7,7])
 assert.equal(r.parts.map(x=>p.slice(x.start,x.end)).join(''),p)
 assert.equal(p.slice(r.parts.find(x=>x.mask===3).start,r.parts.find(x=>x.mask===3).end),'three four five six seven')
})
test('quote and bibliography filters, no matches crossing excluded quotes',()=>{
 const r=analyze('one two “quoted text” three four five\nReferences\none two three four five',sources,{min,quotes:true,refs:true})
 assert.equal(r.eligible,5);assert.equal(r.matched,0)
})
test('repeated phrases and exact threshold',()=>{
 const r=analyze(p+' '+p,[{text:p}],{min:10})
 assert.equal(r.matched,20);assert.equal(r.percent,100)
 assert.equal(analyze(p,[{text:'one two three seven six'}],{min}).percent,0)
})
test('works with Devanagari and ignores punctuation and case',()=>{
 const text='हम सभी को अपनी पढ़ाई पर ध्यान देना चाहिए।'
 const r=analyze(text,[{text:text.replace('को','को,')}],{min})
 assert.equal(r.percent,100)
 assert.equal(eligible(p).total,10)
})
test('empty comparison cannot produce a misleading zero',()=>{
 assert.throws(()=>analyze(p,[]));assert.throws(()=>analyze(p,[{text:'three words total'}]))
 assert.equal(percent(.04),'<0.1%')
})
test('public lookup preview honours exclusions',()=>{
 const result=samples('“Private secret phrase” '+p+'\nReferences\nprivate list',{quotes:true,refs:true})
 assert.ok(result.length);assert.ok(result.every(q=>!q.includes('private')))
})
