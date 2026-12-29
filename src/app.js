import {day,dateOf,shift,ledger,check,put,toggle,exported,imported,revert,profile} from './model.js'
import {restore,commit,backup} from './store.js'
import {view,listing,btn,avatar,icon,tabs} from './views.js'
import {edit} from './forms.js'
import {liquidDock} from './glass.js'
import * as cloud from './cloud.js'
const $=q=>document.querySelector(q),nav=$('nav'),root=$('#view'),dialog=$('dialog')
const defaults={query:'',mode:0,limit:40,hide:localStorage.tasksHide==='1',shared:{}}
const u={...defaults,tab:0,date:day(),range:0,lite:localStorage.getItem('tasks:lite')==='1'}
const session=cloud.current(),id=session?.user.id||'guest'
u.email=session?.user.email;u.number=cloud.cachedNumber(id)
let state,d,l,timer,pending=Promise.resolve(),syncing=false,again=false,syncTimer
const serial=fn=>{const job=pending.then(fn);pending=job.catch(()=>{});return job}
function toast(msg){
 clearTimeout(timer);$('#toast').textContent=msg
 timer=setTimeout(()=>$('#toast').textContent='',4500)
}
function status(s){
 u.status=s
 if($('#status'))$('#status').textContent=s
}
const prepared=new Map(),reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
const dateFormat=new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',weekday:'long'})
const offsets=[]
let transition,lastTab=-1,previousAvatar,lastDay


function panelKey(){
 const parts=u.tab===3?[u.email,u.status,u.number,u.lite,u.hide,u.shared.display_name]:
   u.tab===2?[u.date,u.range]:u.tab===1?[u.date,u.limit,u.hide]:
   u.mode?[u.mode,u.limit,u.query]:[u.mode,u.date,u.limit,u.hide]
 return JSON.stringify([day(),...parts])
}
function index(){
 prepared.clear();d=state.data;l=ledger(d)
}
function render(){
 document.documentElement.classList.toggle('lite',u.lite)
 if(lastDay!==day()){
   if(lastDay&&u.date===lastDay)u.date=day()
   lastDay=day()
   $('#date').textContent=dateFormat.format(new Date()).replace(/[а-яё]+/giu,w=>w[0].toUpperCase()+w.slice(1))
 }
 const image=profile(d).avatar||u.shared.avatar||''
 if(image!==previousAvatar){$('#account').innerHTML=avatar(image);previousAvatar=image}
 if(lastTab!==u.tab){
 $('#heading').textContent=tabs[u.tab]
 lastTab=u.tab
 $('#action').innerHTML=u.tab>=2?'':btn('new',icon(5)+'<span class="sr">Добавить</span>','','round')
 nav.style.setProperty('--pos',u.tab)
 ;[...nav.querySelectorAll('button')].forEach((el,i)=>el.setAttribute('aria-current',i===u.tab?'page':'false'))
 }
 // Keep one dashboard per tab, invalidated on every ledger change.
 const key=panelKey()
 let entry=prepared.get(u.tab)
 if(!entry||entry.key!==key||u.tab===3&&entry.image!==image){
   const template=document.createElement('template')
   template.innerHTML=view(d,l,u)
   entry={key,image,nodes:[...template.content.childNodes]}
   prepared.set(u.tab,entry)
 }
 if(root.firstChild!==entry.nodes[0])root.replaceChildren(...entry.nodes)
}
function go(n,shortcut=false){
 if(!state||dialog.open)return
 const direction=Math.sign(+n-u.tab)
 const current=window.scrollY
 offsets[u.tab]=current
 transition?.cancel()
 if(!shortcut&&+n===0&&u.tab===0&&u.mode===1)u.mode=0
 u.tab=+n;render()
 const target=direction&&!shortcut?offsets[u.tab]||0:0
 if(current!==target)window.scrollTo({top:target,behavior:!direction&&!reduceMotion.matches&&!u.lite?'smooth':'instant'})
 if(direction&&!u.lite&&!reduceMotion.matches)transition=$('#heading').animate([
   {opacity:.88,transform:'translate3d('+direction*8+'px,0,0)'},
   {opacity:1,transform:'translate3d(0,0,0)'}
 ],{duration:155,easing:'cubic-bezier(.18,.8,.24,1)'})
}

function queueSync(){
 if(!session)return
 clearTimeout(syncTimer)
 syncTimer=setTimeout(()=>sync(),450)
}
const dirty=()=>Object.values(d).some(row=>row.dirty)
async function write(data,reason='',mark=null){
 state=await commit(id,state,data,reason)
 if(mark){
   d=state.data
   l.updateLog(mark.task,mark.s,d[mark.task].item.log)
   prepared.clear()
 }else index()
 status(session?'Ожидает отправки':'На устройстве')
 queueSync()
}
function persist(key,item,base,reason='',date=''){
 return serial(async()=>{
   check(base[key]?.item===d[key]?.item,'Запись изменилась. Откройте её заново')
   await write(put(d,key,item),reason)
   return ()=>{
     if(date){u.date=date;u.mode=0;u.limit=40;go(0,true)}
     else render()
     toast(reason?'Удалено · копия в профиле':'Сохранено')
   }
 })
}
async function replace(data,base,reason){
 await serial(async()=>{
   check(base===d,'Данные обновились. Повторите действие')
   await write(data,reason);render();toast('Сохранено')
 })
}
function download(data){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
 a.download='ATLANT-Tasks-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}


async function sync(manual=false){
 if(!session||!state)return
 if(dialog.open||syncing){again=true;return}
 syncing=true;again=false
 try{
   status('Синхронизация…')
   const token=await cloud.tokenFor(id)
   // Include older local rows without an upload flag. Merge with the server first.
   if(Object.values(d).some(r=>r.revision===0&&!r.dirty))await serial(async()=>{
     const data={...d}
     for(const [k,r] of Object.entries(data))if(r.revision===0&&!r.dirty)data[k]={...r,dirty:true}
     state=await commit(id,state,data,'До синхронизации')
     index()
   })
   const remote=await cloud.updates(d,id,token)
   if(dialog.open){again=true;return}
   if(remote.length)await serial(async()=>{
     const result=cloud.merge(d,remote)
     state=await commit(id,state,result.rows,result.conflict?'Конфликт версий':'')
     index()
     if(result.conflict)toast('Версии различались. Локальная копия сохранена')
     if(!dialog.open)render()
   })
   const rows=Object.entries(d).filter(([,r])=>r.dirty)
   for(let i=0;i<rows.length;i+=4){
     const sent=await Promise.allSettled(rows.slice(i,i+4).map(async([key,row])=>{
       const revision=await cloud.write(id,token,key,row)
       return {key,row,revision}
     }))
     await serial(async()=>{
       const data={...d}
       for(const entry of sent)if(entry.status==='fulfilled'){
         const {key,row,revision}=entry.value
         data[key]={...d[key],revision,dirty:row!==d[key]}
       }
       state=await commit(id,state,data);d=data
     })
     const failed=sent.find(x=>x.status==='rejected')
     if(failed)throw failed.reason
   }
   status(dirty()?'Ожидает отправки':'Синхронизировано')
   if(manual)toast(u.status)
   if(!u.loaded||manual){
     const [number,shared]=await Promise.all([cloud.accountNumber(id,token).catch(()=>u.number),cloud.profile(id,token).catch(()=>u.shared)])
     u.number=number;u.shared=shared;u.loaded=!!number
   }
   if(!dialog.open&&(!u.query||u.tab!==0))render()
 }catch(e){status(navigator.onLine?'Нет синхронизации · '+e.message:'Без сети · данные на устройстве');if(manual)toast(u.status)}
 finally{syncing=false;if(again&&!dialog.open)queueSync()}
}
dialog.addEventListener('close',()=>{if(again||dirty())queueSync()})
async function auth(k,v){
 if(k==='reset'){await cloud.reset(v.email.trim());toast('Проверьте почту для восстановления');return}
 if(k==='password'){await cloud.password(id,v.password);toast('Пароль изменён');return}
 if(k==='link')await cloud.connectId()
 else if(!await cloud.login(v.email.trim(),v.password,k==='signup')){toast('Подтвердите почту и войдите');return}
 location.reload()
}

async function act(a,key){
 if(a==='tab')return go(key)
 if(a==='all'){u.mode=1;u.limit=40;u.query='';return go(0,true)}
 if(a==='date'){u.mode=0;u.limit=40;u.date=key;return go(0,true)}
 if(a==='tick'||a==='part'){
   const [task,part]=key.split(':'),s=u.date
   return serial(async()=>{
     const t=d[task]?.item
     check(t,'Задача не найдена')
     await write(put(d,task,toggle(t,s,part===undefined?undefined:+part)),'',{task,s})
     render()
   })
 }
 if(a==='pick'||a==='now'){u.date=a==='now'?day():key;u.limit=40}
 else if(a==='prev'||a==='next'){
   const n=a==='prev'?-1:1
   if(u.tab===1||u.tab===2&&u.range){
     const dt=dateOf(u.date.slice(0,7)+'-01')
     dt.setMonth(dt.getMonth()+n)
     u.date=day(dt)
   }else u.date=shift(u.date,n*(u.tab===2?7:1))
   u.limit=40
 }
 else if(a==='more')u.limit+=40
 else if(a==='mode'){u.mode=+key;u.query='';u.limit=40}
 else if(a==='range')u.range=+key
 else if(a==='hide'){u.hide=!u.hide;localStorage.tasksHide=u.hide?'1':'0'}
 else if(a==='guestCopy'){
   const base=d,guest=await restore('guest')
   const data=imported(base,exported(guest.data,false),true)
   const n=Object.keys(data).length-Object.keys(base).length
   check(n,'Нет новых гостевых задач')
   if(confirm('Добавить задач из гостевого режима: '+n+'?'))await replace(data,base,'Перенос гостевых задач')
   return
 }
 else if(a==='motion'){u.lite=!u.lite;localStorage.setItem('tasks:lite',u.lite?'1':'0')}
 else if(a==='export')return download(exported(d,u.hide))
 else if(a==='import')return $('#upload').click()
 else if(a==='undo'||a==='original'){
   const base=d,b=await backup(id,a)
   check(b,'Копии пока нет')
   if(confirm('Восстановить «'+b.reason+'» от '+new Date(b.at).toLocaleString('ru')+'? Текущие записи будут сохранены в копии.'))await replace(revert(d,b.data),base,'Восстановление')
   return
 }else if(a==='sync')return sync(true)
 else if(a==='link')return auth('link')
 else if(a==='logout'){
   if(!dirty()||confirm('Есть неотправленные данные. Они останутся в этом браузере. Выйти?')){await pending;await cloud.logout();location.reload()}
   return
 }else{


   edit(a,key,d,u,persist,auth)
   return
 }
 render()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(b&&state&&!b.closest('dialog')&&!dialog.open)act(b.dataset.act,b.dataset.id||'').catch(e=>toast(e.message))
})

root.oninput=e=>{
 if(e.target.id!=='query')return
 u.query=e.target.value;u.limit=40
 const entry=prepared.get(0),html=listing(l,u)
 if(entry.lastHTML!==html)$('#list').innerHTML=html
 entry.lastHTML=html
 entry.key=panelKey()
}
$('#upload').onchange=async e=>{
 const file=e.target.files[0],base=d;e.target.value=''
 if(!file)return
 try{

   check(file.size<=8*1024*1024,'Файл больше 8 МБ')
   const raw=JSON.parse(await file.text()),data=imported(base,raw)
   if(confirm('Импортировать задач: '+raw.tasks.length+'? Совпадающие записи и профиль обновятся. Остальные задачи сохранятся.')){
     await replace(data,base,'Импорт')
     u.hide=!!raw.hide;localStorage.tasksHide=u.hide?'1':'0';render()
   }
 }catch(e){toast('Импорт отменён · '+e.message)}
}
let gesture
root.addEventListener('touchstart',e=>{
 const touch=e.touches[0]
 gesture=e.touches.length===1&&e.target.closest('#dayWeek')?{x:touch.clientX,y:touch.clientY,date:u.date}:null
},{passive:true})
root.addEventListener('touchcancel',()=>{gesture=null})
root.addEventListener('touchend',e=>{
 const start=gesture;gesture=null
 if(!start||start.date!==u.date||e.touches.length)return
 const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y
 if(Math.abs(dx)<42||Math.abs(dx)<1.6*Math.abs(dy))return
 if(e.cancelable)e.preventDefault()
 act('pick',shift(u.date,dx<0?7:-7))
},{passive:false})
window.addEventListener('storage',e=>{if(e.key==='atlant-tasks-auth-v1'&&(cloud.current()?.user.id||'guest')!==id)location.reload()})
window.addEventListener('storage',e=>{
 if(session?.linked&&(e.key===null||e.key==='atlant-id-auth-v2')&&cloud.current()?.user.id!==id)location.reload()
})
window.addEventListener('online',()=>sync())
async function boot(){
 try{if(await cloud.receive())return}catch(e){toast(e.message)}
 state=await restore(id)
 index()
 nav.innerHTML=tabs.map((t,i)=>btn('tab',icon(i+1)+t,i,'')).join('')
 liquidDock(nav,go)
 status(session?'На устройстве · проверяем':'На устройстве')
 render()
 if(location.hash==='#password'&&session)act('password','')
 else sync()
 document.addEventListener('visibilitychange',()=>{
   if(!document.hidden&&!dialog.open){render();sync()}
 })
 setInterval(()=>{if(!document.hidden)sync()},60000)
 if('serviceWorker' in navigator){
   const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
   const update=()=>{
     if(!reg.waiting)return
     $('#upgrade').hidden=false
     $('#upgrade').onclick=async()=>{await pending;reg.waiting?.postMessage('activate')}
   }
   update()
   reg.onupdatefound=()=>{const w=reg.installing;w.onstatechange=()=>{if(w.state==='installed')setTimeout(update,100)}}
   navigator.serviceWorker.oncontrollerchange=()=>{if(!$('#upgrade').hidden)location.reload()}
 }
}
boot().catch(e=>{if(!state){root.textContent=e.message;$('#retry').hidden=false}else toast(e.message)})
