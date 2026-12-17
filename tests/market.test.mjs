import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setup} from '../demo/database.mjs'
test('Paket, Konkurrenz, Berechtigungen, Übergabe und Gratis',async()=>{
 const {act,users:[e,l,s,m],db}=await setup()
 const items=(await act()).items
 const [bag,baby]=items
 const offer=(d,list)=>act(e,'offer',{...d,bundle:list.map(i=>i.id),versions:Object.fromEntries(list.map(i=>[i.id,i.rev]))})
 const request=async(u,i)=>(await act(u,'ask',i)).deals[0]
 await assert.rejects(request(e,bag))
 await assert.rejects(request(null,bag))
 await assert.rejects(request(m,bag))
 const d=await request(l,bag)
 await assert.rejects(request(l,bag))
 await assert.rejects(act(m,'delete',bag))
 await assert.rejects(offer(d,[baby]))
 await assert.rejects(offer(d,[items[4],items[4]]))
 const chosen=items.slice(4,8)
 const v=(await offer(d,chosen)).deals[0]
 await assert.rejects(act(e,'accept',v))
 await assert.rejects(act(l,'accept',d))
 await assert.rejects(act(m,'send',{...v,body:'Hallo'}))
 assert.equal((await act(m)).deals,null)
 const other=await request(s,bag)
 const v2=(await offer(other,[items[10]])).deals[0]
 const r=await Promise.allSettled([act(l,'accept',v),act(s,'accept',v2)])
 assert.equal(r.filter(x=>x.status==='fulfilled').length,1)
 assert.equal((await act()).items.length,15)
 await assert.rejects(act(e,'pause',bag))
 const current=async()=> (await act(l)).deals.find(i=>i.id===v.id)
 await act(e,'done',await current())
 await assert.rejects(act(e,'done',await current()))
 await assert.rejects(act(l,'cancel',await current()))
 await act(l,'done',await current())
 await act(e,'review',{...v,stars:5})
 await assert.rejects(act(e,'review',{...v,stars:4}))
 const g=await request(m,baby)
 await act(s,'accept',g)
 await act(m,'done',(await act(m)).deals[0])
 await act(s,'done',(await act(m)).deals[0])
 assert.equal((await act(m)).items.find(i=>i.id===baby.id).state,'Verschenkt')
 await db.close()
})
