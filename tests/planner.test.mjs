import {test} from 'node:test'
import assert from 'node:assert/strict'
import {studyPlan} from '../web/planner.js'
test('midnight in India, same-day papers, consecutive dates and uncertain matches',()=>{
 const paper=(next,at,kind='found')=>({next,at,kind})
 const rows=[paper('2027-01-05','11:00','change'),paper('2027-01-01','14:00'),paper('2026-12-31','10:00'),
 paper('2027-01-01','09:00'),paper('2027-01-02','08:00'),paper('2027-01-04',null,'review'),{kind:'missing',date:'2027-01-06'}]
 const plan=studyPlan(rows,Date.parse('2026-12-31T18:31:00Z'))
 assert.equal(plan.today,'2027-01-01')
 assert.deepEqual(plan.days.map(x=>x.gap),[0,0,2])
 assert.deepEqual(plan.days[0].papers.map(x=>x.at),['09:00','14:00'])
 assert.equal(plan.unknown,2)
 assert.equal(rows[0].next,'2027-01-05')
 assert.equal(studyPlan(rows,Date.parse('2027-02-03')).days.length,0)
})
