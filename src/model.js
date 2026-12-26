export const day=(d=new Date())=>{const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`};

export const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
export const dateOf=s=>new Date(s+'T12:00:00')
export function shift(s,n){
 const dt=dateOf(s)
 dt.setDate(dt.getDate()+n)
 return day(dt)
}
export const weekday=s=>(dateOf(s).getDay()+6)%7
export const week=s=>shift(s,-weekday(s))
export const photo=s=>typeof s==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(s)
export function check(value,msg='Неверный формат данных Tasks'){
 if(!value)throw Error(msg)
}

export const profileId='00000000-0000-4000-8000-000000000001'
export const repeats=['Без повтора','Каждый день','По будням','Каждую неделю','Каждый месяц']
export const profile=d=>d[profileId]?.item||{name:'',avatar:''}
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s)
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
const validDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&day(dateOf(s))===s

export function validateItem(id,t){
 check(uuid(id)&&object(t))
 if(id===profileId){
   check(t.kind==='profile'&&typeof t.name==='string'&&t.name.length<=100&&(!t.avatar||photo(t.avatar)))
   return t
 }
 if(t.deleted===true)return t
 check(!t.kind&&typeof t.title==='string'&&t.title.trim().length&&validDate(t.date)&&Number.isInteger(t.minutes)&&t.minutes>=1&&t.minutes<=1440)
 check(typeof t.time==='string'&&(!t.time||/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)))
 check(['0','1','2','3','4'].includes(String(t.repeat))&&Array.isArray(t.sub)&&t.sub.every(s=>typeof s==='string')&&object(t.log))
 for(const [d,log] of Object.entries(t.log)){
   check(validDate(d)&&object(log)&&typeof log.done==='boolean'&&Array.isArray(log.parts)&&log.parts.every(i=>Number.isInteger(i)&&i>=0&&i<t.sub.length))
 }
 return t
}
export function validate(rows){
 check(object(rows))
 for(const [id,r] of Object.entries(rows)){
   check(object(r)&&Number.isSafeInteger(r.revision)&&r.revision>=0)
   validateItem(id,r.item)
 }
 return rows
}
export function put(rows,id,item){
 validateItem(id,item)
 return {...rows,[id]:{item,revision:rows[id]?.revision||0,dirty:true}}
}
export function occurs(t,s){
 if(t.deleted||t.kind||s<t.date)return false
 switch(+t.repeat){
   case 1:return true
   case 2:return weekday(s)<5
   case 3:return weekday(s)===weekday(t.date)
   case 4:return s.slice(-2)===t.date.slice(-2)
   default:return s===t.date
 }
}
export function toggle(t,s,part){
 check(occurs(t,s),'Откройте актуальную дату')
 const log={done:false,parts:[],...t.log[s]}
 if(part===undefined)log.done=!log.done
 else{
   check(Number.isInteger(part)&&part>=0&&part<t.sub.length)
   log.parts=log.parts.includes(part)?log.parts.filter(i=>i!==part):[...log.parts,part]
 }
 return {...t,log:{...t.log,[s]:log}}
}
export function revise(t,v){
 const title=v.title.trim(),minutes=Number(v.minutes)
 check(title,'Введите название')
 check(Number.isInteger(minutes)&&minutes>=1&&minutes<=1440,'Укажите от 1 до 1440 минут')
 check(+v.repeat!==2||weekday(v.date)<5,'Начало должно приходиться на будний день')
 const sub=v.sub.split('\n').map(s=>s.trim()).filter(Boolean)
 const log={}
 const used=new Set()
 const positions=(t?.sub||[]).map(old=>{
   const index=sub.findIndex((s,i)=>s===old&&!used.has(i))
   if(index>=0)used.add(index)
   return index
 })
 for(const [key,state] of Object.entries(t?.log||{})){
   const target=!+t.repeat&&!+v.repeat&&key===t.date?v.date:key
   log[target]={done:state.done,parts:state.parts.map(i=>positions[i]).filter(i=>i>=0)}
 }
 return {title,minutes,sub,time:v.time,date:v.date,repeat:+v.repeat,log}
}
const order=(a,b)=>(a.time||'99').localeCompare(b.time||'99')
export function ledger(rows){
 const all=[],once=new Map(),series=[],cache=new Map()
 let total=0
 for(const [id,{item:t}] of Object.entries(rows)){
   if(t.kind||t.deleted)continue
   const x={...t,id}
   all.push(x)
   for(const s in x.log)if(x.log[s].done&&occurs(x,s))total++
   if(+x.repeat)series.push(x)
   else{
     if(!once.has(x.date))once.set(x.date,[])
     once.get(x.date).push(x)
   }
 }
 all.sort((a,b)=>a.date.localeCompare(b.date)||order(a,b))
 function at(s){
   if(cache.has(s))return cache.get(s)
   const tasks=[...(once.get(s)||[]),...series.filter(t=>occurs(t,s))].sort(order)
   let done=0,minutes=0,spent=0
   for(const t of tasks){
     minutes+=t.minutes
     if(t.log[s]?.done){done++;spent+=t.minutes}
   }
   const v={s,tasks,done,minutes,spent,count:tasks.length}
   if(cache.size>=100)cache.clear()
   cache.set(s,v)
   return v
 }
 return {all,at,total}
}
export const duration=n=>n>=60?Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':''):n+' мин'
export function end(t){
 if(!t.time)return ''
 const [h,m]=t.time.split(':').map(Number),v=h*60+m+t.minutes
 return String(Math.floor(v/60)%24).padStart(2,'0')+':'+String(v%60).padStart(2,'0')+(v>=1440?' +1':'')
}
export function exported(d,hide){
 return {app:'ATLANT Tasks',version:1,profile:profile(d),hide,tasks:Object.entries(d).filter(([id,r])=>id!==profileId&&!r.item.deleted).map(([id,r])=>({id,item:r.item}))}
}
export function imported(d,raw,guest=false){
 check(raw?.app==='ATLANT Tasks'&&raw.version===1&&Array.isArray(raw.tasks))
 const next={...d},seen=new Set()
 for(const {id,item} of raw.tasks){
   check(id!==profileId&&!seen.has(id)&&!item.deleted)
   validateItem(id,item)
   seen.add(id)
   if(guest&&d[id])continue
   next[id]={item,revision:d[id]?.revision||0,dirty:true}
 }
 if(guest)return next
 check(object(raw.profile))
 return put(next,profileId,{kind:'profile',deleted:true,name:raw.profile.name,avatar:raw.profile.avatar||''})
}
export function revert(d,backup){
 const next={...d}
 for(const id of new Set([...Object.keys(d),...Object.keys(backup)])){
   const item=backup[id]?.item||(id===profileId?{kind:'profile',deleted:true,name:'',avatar:''}:{deleted:true})
   if(JSON.stringify(item)!==JSON.stringify(d[id]?.item))next[id]={item,revision:d[id]?.revision||0,dirty:true}
 }
 return validate(next)
}
