import assert from 'node:assert/strict'
import {ledger,put,toggle,occurs,revise,validate,end,exported,imported,revert} from '../src/model.js'
import {merge,write,updates} from '../src/cloud.js'
const id=crypto.randomUUID()
const task={title:'Прогулка',date:'2027-01-31',time:'23:45',minutes:30,repeat:4,sub:['A','B'],log:{}}
const original=put({},id,task)
assert.equal(end(task),'00:15 +1')
assert(!occurs(task,'2027-02-28'))
assert(occurs(task,'2027-03-31'))
assert(occurs({...task,repeat:2},'2027-02-01'))
assert(!occurs({...task,repeat:2},task.date))
assert(occurs({...task,repeat:3},'2027-02-07'))
const marked=toggle(toggle(task,task.date,1),task.date)
const moved=revise(marked,{...task,sub:'B\nA'})
assert.deepEqual(moved.log[task.date].parts,[0])
const d=put(original,id,moved)
const l=ledger(d)
assert.equal(l.at(task.date).done,1)
assert.equal(l.at('2027-03-31').done,0)
assert.equal(l.total,1)
const copy=ledger(d)
const march='2027-03-31'
assert.equal(copy.totals(march).done,0)
copy.updateLog(id,march,toggle(moved,march).log)
assert.equal(copy.totals(march).done,1)
assert.equal(copy.at(march).done,1)
assert.equal(copy.total,2)
assert.equal(l.at(march).done,0)
for(const repeat of [0,1,2,3,4]){
 const item={...task,repeat}
 const plan=ledger(put({},id,item))
 for(const s of ['2027-01-30','2027-01-31','2027-02-01','2027-02-07','2027-02-28','2027-03-31']){
   assert.equal(plan.totals(s).count,+occurs(item,s))
   assert.equal(plan.at(s).tasks.length,plan.totals(s).count)
 }
}
assert.deepEqual(imported({},exported(d,true))[id].item,moved)
assert.equal(revert(d,original)[id].item.title,task.title)
assert.throws(()=>validate({[id]:{item:{...task,date:'2027-02-30'},revision:0}}))
assert.throws(()=>put(d,id,{...task,time:'<script>'}))
const conflict=merge(d,[{id,item:task,revision:1}])
assert(conflict.conflict)
assert.equal(Object.keys(conflict.rows).length,2)
const response=merge(original,[{id,item:{log:{},...task},revision:1}])
assert(!response.conflict)
const oldFetch=globalThis.fetch
try{
 let calls=0
 globalThis.fetch=async(url,request)=>{
   calls++
   if(request.method==='GET')return Response.json([{id,revision:1,item:task}])
   assert.equal(request.method,'PATCH')
   assert(url.includes('revision=eq.1'))
   assert.equal(JSON.parse(request.body).revision,2)
   return Response.json([{revision:2}])
 }
 assert.equal((await updates(response.rows,'owner','token')).length,0)
 assert.equal(calls,1)
 assert.equal((await updates({},'owner','token')).length,1)
 assert.equal(await write('owner','token',id,response.rows[id]),2)
}finally{globalThis.fetch=oldFetch}
