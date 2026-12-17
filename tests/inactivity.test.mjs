import test from 'node:test'
import assert from 'node:assert/strict'
import {lifecycle} from '../demo/inactivity.mjs'
test('Probelauf mit fiktiven Fristen und Reaktivierung',()=>{
 const day=86400000,now=100*day
 const check=(changes)=>lifecycle({lastActive:day,...changes},now,{inactiveDays:50,graceDays:10})
 assert.equal(check({}),'vorwarnen')
 assert.equal(check({warning:95*day}),'Schonfrist')
 assert.equal(check({warning:80*day}),'Anonymisierung prüfen')
 assert.equal(check({warning:80*day,lastActive:now}),'aktiv')
 assert.equal(check({openDeal:true}),'geschützt')
 assert.equal(check({report:true}),'geschützt')
})
