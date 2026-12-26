'use strict';
const $=id=>document.getElementById(id),view=$('view'),tabs=$('tabs'),modal=$('modal');
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>iso(new Date()),date=d=>new Date(d+'T12:00:00'),shift=(d,n)=>{let a=date(d);a.setDate(a.getDate()+n);return iso(a)};
const fmt=(d,o={day:'numeric',month:'long'})=>date(d).toLocaleDateString('ru-RU',o),cap=s=>s[0].toUpperCase()+s.slice(1);
const week=d=>shift(d,-((date(d).getDay()+6)%7)),range=n=>Array.from({length:n},(_,i)=>i);
const repeats=['Без повтора','Каждый день','По будням','Каждую неделю','Каждый месяц'];
let day=today(),tab=0,user=null,db=null,status='',timer;
const key=()=> 'atlant.tasks.v1.'+(user?.id||'guest');
const read=()=>JSON.parse(localStorage.getItem(key())||'{}');
let rows=read();
function toast(t){$('toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
function persist(){try{localStorage.setItem(key(),JSON.stringify(rows));return true}catch{alert('Не удалось сохранить задачи на устройстве. Проверьте свободное место.');return false}}
function save(id,item){
 if(id===profileId)item={...item,deleted:true};
 const old=rows[id];rows[id]={item,revision:old?.revision||0,dirty:true};
 if(!persist()){if(old)rows[id]=old;else delete rows[id];return false}
 render();sync();return true
}
function occurs(t,d){
 if(t.kind||t.deleted||t.date>d)return false;
 switch(+t.repeat){
 case 1:return true;
 case 2:return ![0,6].includes(date(d).getDay());
 case 3:return date(d).getDay()===date(t.date).getDay();
 case 4:return d.slice(-2)===t.date.slice(-2);
 default:return t.date===d
 }
}
function list(d){return Object.entries(rows).filter(([,r])=>occurs(r.item,d)).sort(([,a],[,b])=>(a.item.time||'99').localeCompare(b.item.time||'99'))}
const completed=(t,d)=>!!t.log[d]?.done;
function count(d){let a=list(d);return [a.filter(([,r])=>completed(r.item,d)).length,a.length,a.reduce((n,[,r])=>n+Number(r.item.minutes),0)]}
function duration(n){return n>=60?Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':''):n+' мин'}
function end(t){if(!t.time)return '';let [h,m]=t.time.split(':').map(Number),v=h*60+m+Number(t.minutes);return pad(Math.floor(v/60)%24)+':'+pad(v%60)+(v>=1440?' +1':'')}
function controlIcon(kind){
  const paths={add:'M4 10H16M10 4V16',left:'M13 4L7 10L13 16',right:'M7 4L13 10L7 16'};
  return `<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${kind==='add'?2.6:1.25}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[kind]}"/></svg>`;
}
const paths=["M3 10Q3 9 4 8L10 3Q12 1.5 14 3L20 8Q21 9 21 10V19Q21 21 19 21H15V15Q15 14 14 14H10Q9 14 9 15V21H5Q3 21 3 19Z","M3 5.5 5 7.5 8.5 3.5M12 5.5H21M3 12 5 14 8.5 10M12 12H21M3 18.5 5 20.5 8.5 16.5M12 18.5H21","M6 4.5H18Q21.5 4.5 21.5 8V18Q21.5 21.5 18 21.5H6Q2.5 21.5 2.5 18V8Q2.5 4.5 6 4.5ZM7.5 2V7M16.5 2V7M3 10H21","M3 19V13a2 2 0 0 1 4 0v6a2 2 0 0 1-4 0ZM10 19V5a2 2 0 0 1 4 0v14a2 2 0 0 1-4 0ZM17 19V9a2 2 0 0 1 4 0v10a2 2 0 0 1-4 0Z"];
const icon=i=>i===4?'<span class="profile-icon" aria-hidden="true">◉</span>':'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>';
const btn=(a,s,c='',label='')=>'<button type="button" class="'+c+'" data-act="'+esc(a)+'" aria-label="'+esc(label||s.replace(/<[^>]+>/g,''))+'">'+s+'</button>';
const ctl=(a,k,l)=>btn(a,controlIcon(k),'atlant-control',l);
const labels=['День','Задачи','Календарь','Статистика','Профиль'];
const calendarIcon='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="17" rx="4"/><path d="M7.5 2V7M16.5 2V7M3 10H21"/><text id="tab-calendar-day" x="12" y="19" text-anchor="middle" fill="currentColor" stroke="none" font-family="system-ui,sans-serif" font-size="9.5" font-weight="750"> </text></svg>';
tabs.innerHTML=labels.map((l,i)=>btn('tab:'+i,(i===2?calendarIcon:icon(i))+l,'',l)).join('');
function updateCalendarIcon(){
 $('tab-calendar-day').textContent=String(new Date().getDate())
}
function watchCalendar(){
 updateCalendarIcon();
 const next=new Date();next.setHours(24,0,0,50);
 setTimeout(watchCalendar,next.getTime()-Date.now())
}
watchCalendar();
{
 const bar=tabs;
 let start=null,suppressClickUntil=0;
 bar.addEventListener('pointerdown', e => {
    if (!modal.open && e.isPrimary && e.pointerType === 'touch') start = {id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  bar.addEventListener('pointercancel', () => {start = null});
  bar.addEventListener('pointerup', e => {
    if (start?.id !== e.pointerId) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy)*1.6) return;
    suppressClickUntil = performance.now() + 350;
    const tabs = [...bar.querySelectorAll('[data-act]')];
    const index = tabs.findIndex(b => b.classList.contains('active'));
    tabs[index - Math.sign(dx)]?.click();
  });
  bar.addEventListener('click', e => {
    if (e.isTrusted && e.detail && performance.now() < suppressClickUntil) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
}
const head=s=>'<div class="row section-head"><h1 class="'+(tab===0&&weekend(day)&&day!==today()?'weekend':'')+'">'+s+'</h1>'+ctl('new','add','Добавить задачу')+'</div>'+pageTip();
const arrows=s=>'<div class="row">'+ctl('prev','left','Назад')+'<h2>'+s+'</h2>'+ctl('next','right','Вперёд')+'</div>';
const taskTips=[
  "Большие цели начинаются с маленьких задач.",
  "Время — твой самый ценный ресурс.",
  "Каждый день — новая возможность.",
  "Порядок в задачах — порядок в голове.",
  "Твоё будущее зависит от сегодняшних действий.",
  "Не обязательно успеть всё. Важно успеть главное.",
  "Сначала действие, потом результат.",
  "Управляй временем, а не позволяй ему управлять тобой.",
  "Не жди подходящего момента. Создавай его.",
  "План без действий остаётся просто планом.",
  "Твои приоритеты определяют твой день.",
  "Меньше хаоса. Больше результата."
];
let shownPage=-1,pagePhrase='';
function chooseTip(group){
 const key='atlant.tasks.tip.'+group
 let previous
 try{previous=localStorage.getItem(key)}catch{}
 const pool=taskTips.filter(t=>t!==previous&&t!==pagePhrase)
 const phrase=pool[Math.floor(Math.random()*pool.length)]
 try{localStorage.setItem(key,phrase)}catch{}
 return phrase
}
function pageTip(){
 if(shownPage!==tab){pagePhrase=chooseTip('page'+tab);shownPage=tab}
 return '<div class="atl-tip">'+esc(pagePhrase)+'</div>'
}
const weekend=d=>[0,6].includes(date(d).getDay());
function cell(d){let n=list(d).length;return btn('day:'+d,(tab===0?'<small>'+fmt(d,{weekday:'short'})+'</small>':'')+Number(d.slice(-2)),[d===day?'on':'',d===today()?'current':'',n?'dot':'',weekend(d)?'weekend':''].join(' '),fmt(d)+', задач '+n)}
function cards(a,all=false){
 return a.map(([id,{item:t}])=>{
 let d=all?t.date:day,l=t.log[d]||{},done=l.done;
 let meta=[all?fmt(d,{day:'numeric',month:'short',year:'numeric'}):'',duration(t.minutes),+t.repeat?'↻ '+repeats[t.repeat]:''].filter(Boolean).join(' · ');
 return '<div class="slot '+(done?'done':'')+'" style="--tone:var(--fg)"><time>'+(t.time||'—')+'<small>'+end(t)+'</small></time>'+
 btn(all?'day:'+d:'check:'+id,'<i>'+(all?'›':done?'✓':'')+'</i>','tick',all?'Открыть дату':'Изменить статус')+
 '<div class="task">'+btn('edit:'+id,'<strong>'+esc(t.title)+'</strong>')+
 '<div class="meta">'+meta+'</div>'+
 (all?'':t.sub.map((s,i)=>btn('sub:'+id+':'+i,(l.parts?.includes(i)?'☑　':'☐　')+esc(s),'sub')).join(''))+'</div></div>'
 }).join('')||'<section class="empty">'+icon(2)+'<h2>'+(all?'Задач пока нет':'День свободен')+'</h2><p>Добавьте задачу и выделите на неё время.</p>'+btn('new','Добавить задачу','primary')+'</section>'
}
function meter(n,m){return '<div class="track"><div style="width:'+(m?n/m*100:0)+'%"></div></div>'}
function render(){
 document.body.classList.toggle('light',localStorage.tasksTheme==='light');
 $('now').textContent=fmt(today(),{day:'numeric',month:'short',year:'numeric'});
 tabs.style.setProperty('--tab',tab);[...tabs.children].forEach((b,i)=>b.classList.toggle('active',tab===i));
 let first=week(day),month=day.slice(0,8)+'01',a=list(day),[n,m,v]=count(day),html='';
 if(tab===0){
 html=head(day===today()?'Сегодня':fmt(day))+'<div class="week" id="dayWeek" role="group" aria-label="Неделя. Смахните влево или вправо, чтобы сменить неделю">'+range(7).map(i=>cell(shift(first,i))).join('')+'</div>'+arrows('<span class="'+(weekend(day)?'weekend':'')+'">'+cap(fmt(day,{weekday:'long'}))+'</span>')+
 '<section><div class="row"><b>Выполнено '+n+' из '+m+'</b><span>'+duration(v)+'</span></div>'+meter(n,m)+'</section>'+cards(localStorage.tasksHide==='1'&&m&&m===n?[]:a.filter(([,r])=>localStorage.tasksHide!=='1'||!completed(r.item,day)));
 if(m&&m===n&&localStorage.tasksHide==='1')html=html.split('<section class="empty">')[0]+'<section>Все задачи выполнены</section>'
 }
 if(tab===1)html=head('Все задачи')+'<p class="meta">Повторяющиеся задачи показаны по дате начала</p><input id="search" type="search" placeholder="Поиск задач"><div id="results"></div>';
 if(tab===2){
 let start=week(month);
 html=head('Календарь')+'<section>'+arrows(cap(fmt(day,{month:'long',year:'numeric'})))+'<div class="week">'+'Пн Вт Ср Чт Пт Сб Вс'.split(' ').map((s,i)=>'<center class="'+(i>4?'weekend':'')+'">'+s+'</center>').join('')+range(42).map(i=>{let d=shift(start,i);return d.slice(0,7)===day.slice(0,7)?cell(d):'<span></span>'}).join('')+'</div></section><h2 class="'+(weekend(day)?'weekend':'')+'">'+fmt(day)+'</h2><br>'+cards(a)
 }
 if(tab===3){
 let ds=range(7).map(i=>shift(first,i)),tot=ds.map(count).reduce((a,b)=>a.map((x,i)=>x+b[i]),[0,0,0]);
 html='<div class="row section-head"><h1>Статистика</h1></div>'+pageTip()+'<section>'+arrows(fmt(first)+' – '+fmt(ds[6]))+'<div class="metric">'+(tot[1]?Math.round(100*tot[0]/tot[1]):0)+'%</div>Выполнено '+tot[0]+' из '+tot[1]+meter(...tot)+'<p>Запланировано на неделю · '+duration(tot[2])+'</p></section><section>'+ds.map(d=>{let [x,y]=count(d);return btn('day:'+d,cap(fmt(d,{weekday:'short',day:'numeric',month:'short'}))+'<b>'+x+' / '+y+'</b>','row')+meter(x,y)}).join('')+'</section>'
 }
 if(tab===4)html=profile();
 view.innerHTML=html;
 if(tab===1){const search=$('search');search.oninput=()=>{$('results').innerHTML=cards(Object.entries(rows).filter(([,r])=>!r.item.kind&&!r.item.deleted&&r.item.title.toLowerCase().includes(search.value.trim().toLowerCase())).sort(([,a],[,b])=>(a.item.date+a.item.time).localeCompare(b.item.date+b.item.time)),true)};search.oninput()}
}

function sheet(title,fields,submit,handler){
 modal.innerHTML='<div class="sheet"><div class="sheet-header"><h2 id="sheetTitle">'+title+'</h2></div><form><div class="sheet-fields"><div class="atl-tip">'+esc(chooseTip('form.'+title))+'</div>'+fields+'<div role="alert" class="danger" id="err"></div></div><div class="actions">'+btn('close','Отмена','secondary')+'<button class="primary">'+submit+'</button></div></form></div>';
 const form=modal.querySelector('form');
 form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('.primary');button.disabled=true;
 try{await handler(Object.fromEntries(new FormData(form)),e)}catch(err){if($('err'))$('err').textContent=err.message}finally{button.disabled=false}};
 modal.showModal();document.documentElement.classList.add('finance-open');viewport();
 let y;const handle=modal.querySelector('.sheet-header');
 handle.ontouchstart=e=>y=e.touches[0].clientY;
 handle.ontouchend=e=>{if(e.changedTouches[0].clientY-y>55)modal.close()}
}
let weekTouch=null;
document.addEventListener('touchstart',e=>{
 weekTouch=null;
 if(tab!==0||modal.open||e.touches.length!==1||!e.target.closest('#dayWeek'))return;
 const t=e.touches[0];
 weekTouch={x:t.clientX,y:t.clientY,id:t.identifier,day}
},{passive:true});
document.addEventListener('touchcancel',()=>{weekTouch=null},{passive:true});
document.addEventListener('touchend',e=>{
 const start=weekTouch;weekTouch=null;
 if(!start||day!==start.day||tab!==0||modal.open||e.touches.length)return;
 const t=e.changedTouches[0];if(!t||t.identifier!==start.id)return;
 const dx=t.clientX-start.x,dy=t.clientY-start.y;
 if(Math.abs(dx)<42||Math.abs(dx)<1.6*Math.abs(dy))return;
 if(e.cancelable)e.preventDefault();
 day=shift(day,dx<0?7:-7);render();
 $('dayWeek')?.classList.add(dx<0?'forward':'backward')
},{passive:false});
modal.onclose=()=>{document.documentElement.classList.remove('finance-open');modal.innerHTML=''};
modal.onclick=e=>{if(e.target===modal)modal.close()};
function viewport(){
 const v=window.visualViewport;if(!v)return;
 modal.style.setProperty('--visible-height',v.height+'px');
 modal.style.setProperty('--visible-top',v.offsetTop+'px');
 document.documentElement.classList.toggle('keyboard-open',innerHeight-v.height>90)
}
window.visualViewport?.addEventListener('resize',viewport);
window.visualViewport?.addEventListener('scroll',viewport);
const field=(l,k,v,type='text',extra='',wide=false)=>'<label class="'+(wide?'wide':'')+'">'+l+'<input name="'+k+'" type="'+type+'" value="'+esc(v)+'" '+extra+'></label>';
const select=(l,k,a,v)=>'<label>'+l+'<select name="'+k+'">'+a.map((s,i)=>'<option value="'+i+'" '+(i==v?'selected':'')+'>'+s+'</option>').join('')+'</select></label>';
function edit(id){
 const old=rows[id],t=old?.item||{date:day,sub:[],log:{},repeat:0};
 sheet(id?(+t.repeat?'Изменить всю серию':'Изменить задачу'):'Новая задача',
 field('Название','title',t.title,'text','required maxlength="160" placeholder="Что запланировать?"',true)+
 field('Дата','date',t.date,'date','required min="1900-01-01" max="9999-12-31"')+
 field('Длительность, мин','minutes',t.minutes,'text','required inputmode="numeric" pattern="[0-9]{1,4}" placeholder="Минуты"')+
 field('Начало','time',t.time,'time')+
 select('Повтор','repeat',repeats,t.repeat)+
 '<label class="wide">Подзадачи<textarea name="sub" maxlength="4000" placeholder="Каждая с новой строки">'+esc(t.sub.join('\n'))+'</textarea></label>'+
 (id?btn('delete:'+id,+t.repeat?'Удалить серию':'Удалить задачу','danger'):''),
 'Сохранить',v=>{
 if(id&&rows[id]!==old&&JSON.stringify(rows[id]?.item)!==JSON.stringify(t))throw Error('Задача изменилась. Откройте её заново.');
 v.title=v.title.trim();if(!v.title)throw Error('Введите название');
 v.minutes=Number(v.minutes);if(v.minutes<1||v.minutes>1440)throw Error('Укажите от 1 до 1440 минут');
 if(+v.repeat===2&&[0,6].includes(date(v.date).getDay()))throw Error('Выберите будний день для начала');
 v.sub=v.sub.split('\n').map(s=>s.trim()).filter(Boolean);
 v.log=JSON.parse(JSON.stringify(t.log));
 for(const state of Object.values(v.log))state.parts=(state.parts||[]).map(i=>v.sub.indexOf(t.sub[i])).filter(i=>i>=0);
 if(!+t.repeat&&!+v.repeat&&t.date!==v.date&&v.log[t.date]){v.log[v.date]=v.log[t.date];delete v.log[t.date]}
 if(save(id||crypto.randomUUID(),{...t,...v})){modal.close();if(!id||v.date!==t.date){day=v.date;tab=0;render()}}
 })
}
function streakLabel(records,day=today()){
 const days=new Set(records.map(t=>t.date))
 const cursor=new Date(day+'T12:00:00Z')
 const back=()=>{cursor.setUTCDate(cursor.getUTCDate()-1);return cursor.toISOString().slice(0,10)}
 if(!days.has(day))day=back()
 let count=0
 while(days.has(day)){count++;day=back()}
 const n=count%10,teen=count%100
 return count+' '+(teen>=11&&teen<=14?'дней':n===1?'день':n>=2&&n<=4?'дня':'дней')
}
function preferences(){
 const D={light:localStorage.tasksTheme==='light'};
 const option=(id,label,active)=>'<button type="button" data-act="theme:'+id+'" aria-pressed="'+active+'" class="'+(active?'active':'')+'">'+label+'</button>'
 return `<section class="preferences">
 <div class="card-title">Приложение</div>
 <div class="row"><span>Тема</span><div class="segmented" role="group" aria-label="Тема">${option('dark','Dark',!D.light)}${option('light','White',!!D.light)}</div></div>
 <div class="card-title">Резервная копия</div>
 <div class="backup-actions">${btn('export','Экспорт данных','primary')}${btn('restore','Импорт данных','secondary')}</div>
 </section><section class="preferences">
 <div class="card-title">Разработчик</div>
 <div class="tiny">Atlant · ATLANT TASKS 1.0</div>
 <div class="tiny">Telegram: <a href="https://t.me/aatlant" target="_blank" rel="noopener noreferrer">@aatlant</a></div>
 </section>`
}

const profileId='00000000-0000-4000-8000-000000000001';
const identity=()=>rows[profileId]?.item||{kind:'profile',name:'',avatar:''};
const validPhoto=s=>typeof s==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(s)&&s.length<250000;
function profile(){
 const p=identity(),done=[];
 for(const {item:t} of Object.values(rows)){
 if(t.deleted||t.kind==='profile')continue;
 for(const [d,state] of Object.entries(t.log))if(state.done&&occurs(t,d))done.push({date:d})
 }
 const metric=(name,value,c)=>'<div><div class="tiny">'+name+'</div><strong style="color:var(--'+c+')">'+value+'</strong></div>';
 const card='<section><div class="row"><div class="profile-avatar">'+(validPhoto(p.avatar)?'<img alt="" src="'+p.avatar+'">':'◉')+'</div><div class="identity"><div class="metric">'+esc(p.name||'Профиль')+'</div><div class="tiny">ATLANT TASKS</div></div>'+btn('photo','Фото','pill')+'</div>'+
 '<div class="profile-grid">'+metric('Серия ATLANT','<atlant-streak></atlant-streak>','z')+metric('Задач выполнено',done.length,'blue')+'</div>'+btn('profile','Редактировать профиль','secondary')+'</section>';
 const cloud='<section class="atl-account"><div class="atl-kicker"><span class="atl-dot" data-state="'+syncState()+'"></span>Аккаунт ATLANT</div><div class="atl-email">'+esc(user?.email||'ATLANT Core')+'</div><div id="status" data-status role="status">'+esc(user?status:'Гостевой режим · Данные на устройстве')+'</div><div class="atl-row">'+
 (user?btn('sync','Синхронизировать','primary')+btn('logout','Выйти','secondary'):btn('login','Войти по почте','primary')+btn('register','Создать аккаунт','secondary'))+'</div>'+
 (user&&Object.values(JSON.parse(localStorage.getItem('atlant.tasks.v1.guest')||'{}')).some(r=>!r.item.deleted&&!r.item.kind)?btn('import','Добавить задачи гостя','row'):'')+'</section>';
 const settings='<section><div class="card-title">Планировщик</div>'+btn('hide','Скрывать выполненные <b>'+(localStorage.tasksHide==='1'?'Да':'Нет')+'</b>','row item')+'</section>';
 return '<div class="eyebrow">Личный кабинет</div><div class="row section-head"><h1>Профиль</h1></div>'+pageTip()+card+cloud+settings+preferences()
}
function syncState(){return !user?'guest':status.startsWith('Синхронизировано')?'ok':'waiting'}
function editProfile(){
 const p=identity();
 sheet('Редактировать профиль',field('Имя','name',p.name,'text','required maxlength="48"',true)+(p.avatar?'<label class="remove-photo wide"><input name="remove" type="checkbox">Убрать фото</label>':''),'Сохранить',v=>{
 if(!v.name.trim())throw Error('Введите имя');
 if(save(profileId,{kind:'profile',name:v.name.trim(),avatar:v.remove?'':p.avatar}))modal.close()
 })
}
function pick(accept,use){
 const input=document.createElement('input'),owner=key();input.type='file';input.accept=accept;
 input.onchange=async()=>{const file=input.files[0];if(!file)return;
 try{await use(file,owner)}catch{toast('Не удалось прочитать файл. Проверьте формат.')}}
 input.click()
}
async function photo(file,owner){
 const img=new Image(),url=URL.createObjectURL(file);
 try{
 img.src=url;await img.decode();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const size=Math.min(img.naturalWidth,img.naturalHeight);
 canvas.getContext('2d').drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,256,256);
 if(key()===owner)save(profileId,{...identity(),avatar:canvas.toDataURL('image/jpeg',.84)})
 }finally{URL.revokeObjectURL(url)}
}
function exportTasks(){
 const tasks=Object.entries(rows).filter(([id,r])=>id!==profileId&&!r.item.deleted).map(([id,r])=>({id,item:r.item}));
 const data={app:'ATLANT Tasks',version:1,profile:identity(),tasks,light:localStorage.tasksTheme==='light',hide:localStorage.tasksHide==='1'};
 const link=document.createElement('a');link.download='ATLANT-Tasks-'+today()+'.json';
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function validDate(d){return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&iso(date(d))===d}
async function restore(file,owner){
 if(file.size>8*1024*1024)throw Error();
 const data=JSON.parse(await file.text()),p=data.profile;
 if(data.app!=='ATLANT Tasks'||data.version!==1||!Array.isArray(data.tasks)||typeof p?.name!=='string'||p.name.length>48||(p.avatar&&!validPhoto(p.avatar)))throw Error();
 const ids=new Set();
 for(const {id,item:t} of data.tasks){
 if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)||id===profileId||ids.has(id)||t.kind||t.deleted||typeof t.title!=='string'||!validDate(t.date)||typeof t.time!=='string'||(t.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time))||!Number.isInteger(t.minutes)||t.minutes<1||t.minutes>1440||!['0','1','2','3','4'].includes(String(t.repeat))||!Array.isArray(t.sub)||!t.sub.every(s=>typeof s==='string')||!t.log||typeof t.log!=='object'||Array.isArray(t.log))throw Error();
 for(const [d,l] of Object.entries(t.log))if(!validDate(d)||typeof l.done!=='boolean'||!Array.isArray(l.parts)||!l.parts.every(Number.isInteger))throw Error();
 ids.add(id)
 }
 if(owner!==key()||!confirm('Восстановить профиль и настройки из копии? Задачи с совпадающими идентификаторами будут обновлены. Остальные останутся.'))return;
 const original=rows;rows={...rows};
 for(const {id,item} of [...data.tasks,{id:profileId,item:{kind:'profile',deleted:true,name:p.name,avatar:p.avatar||''}}])rows[id]={item,revision:rows[id]?.revision||0,dirty:true};
 if(!persist()){rows=original;return}
 localStorage.tasksTheme=data.light?'light':'dark';localStorage.tasksHide=data.hide?'1':'0';render();sync();toast('Данные восстановлены')
}
function auth(reg){
 sheet(reg?'Регистрация':'Вход в ATLANT Core',field('Почта','email','','email','required autocomplete="email"',true)+field('Пароль','password','','password','required autocomplete="'+(reg?'new-password':'current-password')+'"',true),reg?'Создать аккаунт':'Войти',async v=>{
 if(!db)throw Error('Нет подключения к ATLANT Core. Проверьте сеть и обновите страницу.');
 const {data,error}=await db.auth[reg?'signUp':'signInWithPassword'](v);
 if(error)throw Error(error.message==='Invalid login credentials'?'Проверьте почту и пароль':error.message);
 modal.close();if(!data.session)toast('Подтвердите почту для входа')
 })
}
$('now').onclick=()=>{day=today();tab=0;render();scrollTo(0,0)};
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-act]');if(!b)return;
 const [a,id,i]=b.dataset.act.split(':');
 if(a==='new'||a==='edit')return edit(id);
 if(a==='close')return modal.close();
 if(a==='delete'){
 if(confirm('Удалить задачу и все её повторы?')&&save(id,{deleted:true}))modal.close();return
 }
 if(a==='check'||a==='sub'){
 const t=JSON.parse(JSON.stringify(rows[id].item)),l=t.log[day]??={done:false,parts:[]};
 if(a==='check')l.done=!l.done;
 else l.parts=l.parts.includes(+i)?l.parts.filter(j=>j!==+i):[...l.parts,+i];
 return save(id,t)
 }
 if(a==='tab'){tab=+id;if(tab===2)day=today();scrollTo(0,0)}
 if(a==='day'){day=id;tab=0;scrollTo(0,0)}
 if(a==='prev'||a==='next'){
 const n=a==='prev'?-1:1;
 if(tab===2){let d=date(day);d.setDate(1);d.setMonth(d.getMonth()+n);day=iso(d)}
 else day=shift(day,n*(tab===3?7:1))
 }
 if(a==='profile')return editProfile();
 if(a==='photo')return pick('image/*',photo);
 if(a==='export')return exportTasks();
 if(a==='restore')return pick('application/json,.json',restore);
 if(a==='theme')localStorage.tasksTheme=id;
 if(a==='hide')localStorage.tasksHide=localStorage.tasksHide==='1'?'0':'1';
 if(a==='login'||a==='register')return auth(a==='register');
 if(a==='sync')return sync();
 if(a==='logout'){
 if(Object.values(rows).some(r=>r.dirty)&&!confirm('Есть несинхронизированные изменения. Они останутся на этом устройстве до следующего входа. Выйти?'))return;
 const {error}=await db.auth.signOut({scope:'local'});if(error)toast('Не удалось выйти');return
 }
 if(a==='import'){
 const guest=JSON.parse(localStorage.getItem('atlant.tasks.v1.guest')||'{}');
 let added=0;
 for(const [k,r] of Object.entries(guest))if(!rows[k]&&!r.item.deleted&&!r.item.kind){rows[k]=r;added++}
 if(persist()){toast('Добавлено задач: '+added);sync()}
 }
 render()
});

let syncing=false,again=false;
function report(s){status=s;if($('status')){$('status').textContent=s;document.querySelector('.atl-dot').dataset.state=syncState()}}
async function sync(){
 if(!db||!user)return;
 if(syncing){again=true;return}
 syncing=true;const owner=user.id,local=rows;
 report('Синхронизация…');
 try{
 const remote={},table=()=>db.from('tasks_items');
 for(let i=0;;i+=500){
 const {data,error}=await table().select('id,item,revision').eq('owner_id',owner).order('id').range(i,i+499);
 if(error)throw error;
 if(local!==rows)return;
 for(let r of data)remote[r.id]={item:r.item,revision:r.revision};
 if(data.length<500)break
 }
 for(const [id,r] of Object.entries(remote)){
 const l=local[id];
 if(l?.dirty&&r.revision!==l.revision){
 if(id===profileId){l.revision=r.revision;continue}
 if(JSON.stringify(r.item)!==JSON.stringify(l.item)&&!l.item.deleted){
 local[crypto.randomUUID()]={item:{...l.item,title:l.item.title+' (копия)'},revision:0,dirty:true};
 toast('Другой сеанс изменил задачу. Сохранена копия.')
 }
 }else if(l?.dirty)continue;
 local[id]=r
 }
 if(!persist())return;
 if(!modal.open&&!$('search')?.value)render();
 for(const id of Object.keys(local)){
 const l=local[id];if(!l.dirty)continue;
 if(local!==rows)return;
 const payload={item:l.item,revision:l.revision+1};
 const op=l.revision?table().update(payload).eq('id',id).eq('owner_id',owner).eq('revision',l.revision):table().insert({...payload,owner_id:owner,id});
 const {data,error}=await op.select('revision').single();
 if(local!==rows)return;
 if(error)throw error;
 local[id].revision=data.revision;
 if(local[id]===l)l.dirty=false;
 persist()
 }
 report('Синхронизировано в '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}))
 }catch{if(local===rows)report('Нет синхронизации. Данные сохранены на устройстве.')}
 finally{syncing=false;if(again){again=false;setTimeout(sync,150)}}
}
function connect(){
 const sdk=document.createElement('script');
 sdk.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1';
 sdk.onload=()=>{
 db=window.supabase.createClient('https://oxincivuxcponxqissca.supabase.co','sb_publishable_PjA_QsX7_b1NrXcQlOgjmw_brR5m_ZL',{auth:{storageKey:'atlant-tasks-auth-v1',detectSessionInUrl:false}});
 db.auth.onAuthStateChange((event,session)=>{
 const u=session?.user||null;
 if(u?.id===user?.id)return;
 if(modal.open)modal.close();
 user=u;rows=read();status='';render();setTimeout(sync,0)
 })
 };
 sdk.onerror=()=>{if(tab===4)toast('Нет подключения к ATLANT Core')};
 document.head.append(sdk)
}
render();connect();
window.addEventListener('online',()=>db?sync():connect());
document.addEventListener('visibilitychange',()=>{if(!document.hidden){updateCalendarIcon();if(!modal.open&&tab!==1)render();sync()}});
setInterval(()=>{if(!document.hidden&&user)sync()},60000);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast('Офлайн-режим недоступен'));
