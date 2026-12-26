import {validate} from './model.js'
let connection
function open(){
 return connection??=new Promise((resolve,reject)=>{
   const req=indexedDB.open('atlant-tasks:2',1)
   req.onupgradeneeded=()=>{
     req.result.createObjectStore('meta')
     req.result.createObjectStore('rows')
   }
   req.onerror=()=>reject(req.error)
   req.onsuccess=()=>resolve(req.result)
 })
}
function read(req){
 return new Promise((resolve,reject)=>{
   req.onsuccess=()=>resolve(req.result)
   req.onerror=()=>reject(req.error)
 })
}
export async function restore(id){
 const db=await open()
 const tx=db.transaction(['meta','rows'])
 const [stamp,rows]=await Promise.all([read(tx.objectStore('meta').get(id)),read(tx.objectStore('rows').getAll(IDBKeyRange.bound([id],[id,[]])))])
 if(stamp)return {stamp,data:validate(Object.fromEntries(rows.map(x=>[x.id,x.row])))}
 const legacy=localStorage.getItem('atlant.tasks.v1.'+id)
 const data=validate(legacy?JSON.parse(legacy):{})
 return commit(id,{stamp:0,data:{}},data,legacy?'До миграции':'')
}
// Store only changed tasks. The version check, snapshot and all changes are atomic.
export async function commit(id,before,data,reason=''){
 const db=await open(),stamp=before.stamp+1
 return new Promise((resolve,reject)=>{
   const tx=db.transaction(['meta','rows'],'readwrite')
   const meta=tx.objectStore('meta'),rows=tx.objectStore('rows')
   let stale=false
   const req=meta.get(id)
   req.onsuccess=()=>{
     if((req.result??0)!==before.stamp){stale=true;tx.abort();return}
     if(reason){
       const original=reason==='До миграции'
       meta.put({reason,at:new Date().toISOString(),data:original?data:before.data},[id,original?'original':'undo'])
     }
     for(const key of Object.keys(data))if(data[key]!==before.data[key])rows.put({id:key,row:data[key]},[id,key])
     for(const key of Object.keys(before.data))if(!data[key])rows.delete([id,key])
     meta.put(stamp,id)
   }
   tx.oncomplete=()=>resolve({data,stamp})
   tx.onabort=()=>reject(Error(stale?'Другая вкладка изменила данные. Обновите страницу':'Сохранить не удалось. Проверьте свободное место'))
 })
}
export async function backup(id,key){
 const db=await open()
 return read(db.transaction('meta').objectStore('meta').get([id,key]))
}
