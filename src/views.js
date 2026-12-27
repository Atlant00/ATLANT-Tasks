import {day,dateOf,week,weekday,shift,weekdays,repeats,duration,end,profile,photo} from './model.js'
const paths=["M3 10Q3 9 4 8L10 3Q12 1.5 14 3L20 8Q21 9 21 10V19Q21 21 19 21H15V15Q15 14 14 14H10Q9 14 9 15V21H5Q3 21 3 19Z","M3 7H21L17 3M21 17H3L7 21","M6 4.5H18Q22 4.5 22 8.5V15.5Q22 19.5 18 19.5H6Q2 19.5 2 15.5V8.5Q2 4.5 6 4.5ZM2 10H22M6 15H10","M3 19V13a2 2 0 0 1 4 0v6a2 2 0 0 1-4 0ZM10 19V5a2 2 0 0 1 4 0v14a2 2 0 0 1-4 0ZM17 19V9a2 2 0 0 1 4 0v10a2 2 0 0 1-4 0Z"];

paths.push('M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0','M4 12h16M12 4v16')
paths[1]='M5 5.5l2 2 3-4M13 6h7M5 12l2 2 3-4M13 12h7M5 18l2 2 3-4M13 18h7'
paths[2]='M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4M8 15h1m5 0h1'
export const icon=i=>'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>'
export const tabs=['День','Календарь','Статистика','Профиль']
export const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const symbolsUI={'‹':['Предыдущий месяц','M15 5l-7 7 7 7'],'›':['Далее','M9 5l7 7-7 7'],'×':['Закрыть','M6 6l12 12M18 6L6 18'],'↻':['Синхронизация','M20 5v6h-6M20 11a8 8 0 1 0-2 7'],'↑':['Импорт','M12 16V4m-6 6 6-6 6 6M4 16v4h16v-4'],'↓':['Экспорт','M12 4v12m-6-6 6 6 6-6M4 16v4h16v-4']}
const glyph=(s,a='')=>{
 if(!Object.hasOwn(symbolsUI,s))return s
 const [title,path]=symbolsUI[s]
 return '<svg class="glyph" role="img" aria-label="'+(a==='next'?'Следующий месяц':title)+'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
}
export const btn=(act,t,id='',cls='soft')=>'<button type="button" class="'+cls+'" data-act="'+act+'" data-id="'+esc(id)+'">'+glyph(t,act)+'</button>'
export const options=(pairs,v)=>pairs.map(([key,t])=>'<option value="'+esc(key)+'" '+(key===v?'selected':'')+'>'+esc(t)+'</option>').join('')
export const avatar=s=>'<span class="avatar">'+(photo(s)?'<img alt="" src="'+s+'">':icon(4))+'</span>'
const title=(t,action='')=>'<div class="section"><h2>'+t+'</h2>'+action+'</div>'
const pane=h=>'<section class="pane">'+h+'</section>'
const empty=t=>'<p class="void">'+t+'</p>'
export const row=(a,id,t,n,sub='',tail='')=>btn(a,'<span>'+t+'<small>'+sub+'</small></span><b>'+glyph(n)+'<small>'+tail+'</small></b>',id,'entry')
const progress=(v,max)=>'<progress max="'+Math.max(1,max)+'" value="'+Math.min(v,max)+'"></progress>'
const monthName=new Intl.DateTimeFormat('ru',{month:'long'})
const label=m=>monthName.format(new Date(m+'-01T12:00')).replace(/^./,w=>w.toUpperCase())+' '+m.slice(0,4)

const fmt=s=>s.split('-').reverse().join('.')
const num=v=>Math.round((Number(v)||0)*100)/100

const segment=(a,list,v)=>'<div class="seg">'+list.map((t,i)=>btn(a,t,i,v===i?'on':'')).join('')+'</div>'
const panel=(t,body,a='')=>title(t,a)+pane(body)
const daily=new Intl.DateTimeFormat('ru',{day:'numeric',month:'long'})
const stamp=s=>daily.format(dateOf(s)).replace(/[а-яё]+/giu,w=>w[0].toUpperCase()+w.slice(1))
const arrows=t=>'<div class="period">'+btn('prev','‹','','round')+btn('now',t,'','month')+btn('next','›','','round')+'</div>'
const dot=x=>!x.count?'':x.done===x.count?'done':'planned'
function weekStrip(l,date){
 const mon=week(date)
 return '<div class="glass strip" id="dayWeek">'+weekdays.map((t,i)=>{
   const s=shift(mon,i)
   return btn('pick','<small>'+t+'</small><b>'+Number(s.slice(-2))+'</b><i></i>',s,(date===s?'picked ':'')+(day()===s?'current ':'')+dot(l.totals(s)))
 }).join('')+'</div>'
}
function hero(x,label,act,id=''){
 const percent=x.count?Math.round(100*x.done/x.count):0
 const ring='<div class="meter"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="'+percent+' 100"/></svg><b>'+percent+'%</b></div>'
 const heading=x.count?x.done+' из '+x.count:'Нет задач'
 const foot=x.count?'План · '+duration(x.minutes):'Добавить задачу'
 return btn(x.count?act:'new','<div class="heroInfo"><div class="eyebrow">'+label+'</div><strong>'+heading+'</strong><span>'+foot+' '+glyph('›')+'</span></div>'+ring,id,'glass hero')
}
function task(t,s,all){
 const state=t.log[s],done=!!state?.done
 const meta=[all?fmt(t.date):'',duration(t.minutes),+t.repeat?repeats[t.repeat]:''].filter(Boolean).join(' · ')
 const time=t.time?'<time>'+esc(t.time)+'<small>'+end(t)+'</small></time>':'<time>—</time>'
 const check=all?btn('date',glyph('›')+'<span class="sr">Открыть дату</span>',t.date,'open-day'):
   '<button type="button" class="check" data-act="tick" data-id="'+t.id+'" aria-label="Выполнено · '+esc(t.title)+'" aria-pressed="'+done+'"><i>'+(done?'✓':'')+'</i></button>'
 const parts=all?'':t.sub.map((name,i)=>{
   const on=!!state?.parts.includes(i)
   return '<button type="button" class="sub" data-act="part" data-id="'+t.id+':'+i+'" aria-pressed="'+on+'"><i>'+(on?'✓':'')+'</i><span>'+esc(name)+'</span></button>'
 }).join('')
 return '<article class="slot">'+time+check+'<div>'+btn('edit','<strong>'+esc(t.title)+'</strong><small>'+meta+'</small>',t.id,'task-name'+(done?' complete':''))+parts+'</div></article>'
}
const searchText=new WeakMap()
export function listing(l,u){
 const all=u.tab===0&&u.mode===1,q=all?u.query.trim().toLowerCase():''
 const x=all?null:l.at(u.date),tasks=[]
 for(const t of all?l.all:x.tasks){
   if(!all&&u.hide&&t.log[u.date]?.done)continue
   if(q){
     if(!searchText.has(t))searchText.set(t,[t.title,...t.sub].join(' ').toLowerCase())
     if(!searchText.get(t).includes(q))continue
   }
   tasks.push(t)
   if(tasks.length>u.limit)break
 }
 if(!tasks.length)return empty(q?'Ничего не найдено':!all&&x.count?'Все задачи выполнены':all?'Добавьте первую задачу':'День свободен')
 return tasks.slice(0,u.limit).map(t=>task(t,all?t.date:u.date,all)).join('')+(tasks.length>u.limit?btn('more','Показать ещё','','soft wide'):'')
}
const list=(l,u)=>'<section class="pane" id="list">'+listing(l,u)+'</section>'
function dailyPlan(l,u){
 const tabs=segment('mode',['На день','Все задачи'],u.mode)
 if(u.mode)return tabs+'<label class="search"><input id="query" type="search" aria-label="Поиск" placeholder="Поиск задач и подзадач" value="'+esc(u.query)+'"></label>'+list(l,u)
 const s=u.date,x=l.at(s)
 return hero(x,s===day()?'Выполнено сегодня':'Выполнено · '+stamp(s),'tab',2)+weekStrip(l,s)+
 arrows(s===day()?'Сегодня · '+stamp(s):stamp(s))+tabs+list(l,u)
}
function calendar(l,u){
 const m=u.date.slice(0,7),first=m+'-01',offset=weekday(first),len=new Date(+m.slice(0,4),+m.slice(5),0).getDate()
 const today=day()
 let grid=weekdays.map(t=>'<small>'+t+'</small>').join('')+'<i></i>'.repeat(offset)
 for(let i=1;i<=len;i++){
   const s=m+'-'+String(i).padStart(2,'0')
   grid+=btn('pick',i+'<i></i>',s,[s===u.date?'picked':'',s===today?'current':'',dot(l.totals(s))].join(' '))
 }
 return pane(arrows(label(m))+'<div class="cal">'+grid+'</div><small class="legend">● Всё выполнено　○ Есть задачи</small>')+
 title(stamp(u.date),btn('date','Открыть день',u.date,'link'))+list(l,u)+btn('now','Сегодня','','soft wide')
}
function analytics(l,u){
 const month=u.range===1,start=month?u.date.slice(0,7)+'-01':week(u.date)
 const n=month?new Date(+start.slice(0,4),+start.slice(5,7),0).getDate():7
 const xs=Array.from({length:n},(_,i)=>l.totals(shift(start,i)))
 const total={minutes:0,count:0,done:0,spent:0}
 for(const x of xs)for(const k of Object.keys(total))total[k]+=x[k]
 const max=Math.max(1,...xs.map(x=>x.count))
 const bars=xs.map((x,i)=>{
   const h=x.count/max*80,f=x.done/max*80
   return '<rect width="7" x="'+(i*10+1)+'" y="'+(84-h)+'" height="'+Math.max(h,1)+'" rx="2" fill="#ffffff38"/><rect width="7" x="'+(i*10+1)+'" y="'+(84-f)+'" height="'+f+'" rx="2" fill="white"/>'
 }).join('')
 const chart='<svg class="plot" viewBox="0 0 '+(n*10)+' 88" preserveAspectRatio="none" aria-hidden="true">'+bars+'</svg><div class="period"><small>'+stamp(start)+'</small><small>'+stamp(xs.at(-1).s)+'</small></div>'
 return segment('range',['Неделя','Месяц'],u.range)+arrows(month?label(start.slice(0,7)):stamp(start)+' — '+stamp(xs.at(-1).s))+
 hero(total,'Выполнено за '+(month?'месяц':'неделю'),'date',u.date)+
 panel('По дням',chart+'<small>Белым показаны выполненные задачи, серым — остальные.</small>'+
 row('date',u.date,'Время по плану',duration(total.minutes))+row('date',u.date,'Выполненные задачи',duration(total.spent),'По заданной длительности'))+
 pane(xs.map(x=>row('date',x.s,weekdays[weekday(x.s)]+', '+stamp(x.s),x.done+' / '+x.count,duration(x.minutes))+progress(x.done,x.count)).join(''))
}
function account(d,l,u){
 const p=profile(d)
 return '<section class="pane identity">'+avatar(p.avatar||u.shared.avatar)+'<h2>'+esc(p.name||u.shared.display_name||u.email||'Гость')+'</h2><small>'+esc(u.number||(u.email?'ATLANT ID':'На устройстве'))+'</small><small id="status">'+esc(u.status)+'</small>'+btn('profile','Изменить профиль')+'</section>'+
 pane(row('tab',2,'Выполнено за всё время',l.total)+row('all','','Все задачи',l.all.length)+row('hide','','Скрывать выполненные',u.hide?'Да':'Нет'))+
 panel('ATLANT ID',u.email?row('sync','','Синхронизация','↻',esc(u.email))+row('guestCopy','','Добавить задачи гостя','›','Только новые задачи')+row('logout','','Выйти','›'):row('link','','Подключить ATLANT ID','›')+row('login','','Войти по почте','›')+row('signup','','Регистрация','›')+row('reset','','Восстановить пароль','›'))+
 panel('Настройки',row('motion','','Уменьшить движение',u.lite?'Вкл':'Выкл')+row('export','','Экспорт JSON','↓')+row('import','','Импорт JSON','↑')+row('undo','','Восстановить копию','›','До последней замены или удаления')+row('original','','До перехода на 1.0','›','Исходная копия'))+'<small class="version">ATLANT Tasks 1.0</small>'
}

export function view(d,l,u){
 return u.tab===0?dailyPlan(l,u):u.tab===1?calendar(l,u):u.tab===2?analytics(l,u):account(d,l,u)
}
