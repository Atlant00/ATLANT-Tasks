'use strict';
const $=id=>document.getElementById(id),view=$('view'),tabs=$('tabs'),modal=$('modal');
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>iso(new Date()),date=d=>new Date(d+'T12:00:00'),shift=(d,n)=>{let a=date(d);a.setDate(a.getDate()+n);return iso(a)};
const fmt=(d,o={day:'numeric',month:'long'})=>date(d).toLocaleDateString('ru-RU',o),cap=s=>s[0].toUpperCase()+s.slice(1);
const week=d=>shift(d,-((date(d).getDay()+6)%7)),range=n=>Array.from({length:n},(_,i)=>i);
const priorities=['Обычный','Высокий','Низкий'], repeats=['Без повтора','Каждый день','По будням','Каждую неделю','Каждый месяц'];
let day=today(),tab=0,user=null,db=null,status='',timer;
const key=()=> 'atlant.tasks.v1.'+(user?.id||'guest');
const read=()=>JSON.parse(localStorage.getItem(key())||'{}');
let rows=read();
function toast(t){$('toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
function persist(){try{localStorage.setItem(key(),JSON.stringify(rows));return true}catch{alert('Не удалось сохранить задачи на устройстве. Проверьте свободное место.');return false}}
function save(id,item){
 const old=rows[id];rows[id]={item,revision:old?.revision||0,dirty:true};
 if(!persist()){if(old)rows[id]=old;else delete rows[id];return false}
 render();sync();return true
}
function occurs(t,d){
 if(t.deleted||t.date>d)return false;
 switch(+t.repeat){
 case 1:return true;
 case 2:return ![0,6].includes(date(d).getDay());
 case 3:return date(d).getDay()===date(t.date).getDay();
 case 4:return d.slice(-2)===t.date.slice(-2);
 default:return t.date===d
 }
}
function list(d){return Object.entries(rows).filter(([,r])=>occurs(r.item,d)).sort(([,a],[,b])=>(a.item.time||'99').localeCompare(b.item.time||'99')||[1,0,2][a.item.priority]-[1,0,2][b.item.priority])}
const completed=(t,d)=>!!t.log[d]?.done;
function count(d){let a=list(d);return [a.filter(([,r])=>completed(r.item,d)).length,a.length,a.reduce((n,[,r])=>n+Number(r.item.minutes),0)]}
function duration(n){return n>=60?Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':''):n+' мин'}
function end(t){if(!t.time)return '';let [h,m]=t.time.split(':').map(Number),v=h*60+m+Number(t.minutes);return pad(Math.floor(v/60)%24)+':'+pad(v%60)+(v>=1440?' +1':'')}
function controlIcon(kind){
  const paths={add:'M4 10H16M10 4V16',left:'M13 4L7 10L13 16',right:'M7 4L13 10L7 16'};
  return `<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${kind==='add'?2.6:1.25}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[kind]}"/></svg>`;
}
const paths=['M4 5h16M4 12h16M4 19h10M17 18l2 2 4-5','M4 6l2 2 3-4M12 6h9M4 13l2 2 3-4M12 13h9M4 20h5M12 20h9','M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4M16 3v4M8 15h2M14 15h2','M4 20V10h3v10zM11 20V4h3v16zM18 20v-7h3v7z','M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0M5 19q7-10 14 0'];
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>';
const btn=(a,s,c='',label='')=>'<button type="button" class="'+c+'" data-act="'+esc(a)+'" aria-label="'+esc(label||s.replace(/<[^>]+>/g,''))+'">'+s+'</button>';
const ctl=(a,k,l)=>btn(a,controlIcon(k),'atlant-control',l);
const labels=['День','Задачи','Календарь','Статистика','Профиль'];
tabs.innerHTML=labels.map((l,i)=>btn('tab:'+i,icon(i)+'<span>'+l+'</span>')).join('');
const head=s=>'<div class="row"><h1>'+s+'</h1>'+ctl('new','add','Добавить задачу')+'</div>';
const arrows=s=>'<div class="row">'+ctl('prev','left','Назад')+'<h2>'+s+'</h2>'+ctl('next','right','Вперёд')+'</div>';
function cell(d){let n=list(d).length;return btn('day:'+d,(tab===0?'<small>'+fmt(d,{weekday:'short'})+'</small>':'')+Number(d.slice(-2)),[d===day?'on':'',d===today()?'current':'',n?'dot':''].join(' '),fmt(d)+', задач '+n)}
function cards(a,all=false){
 return a.map(([id,{item:t}])=>{
 let d=all?t.date:day,l=t.log[d]||{},done=l.done;
 let meta=[all?fmt(d,{day:'numeric',month:'short',year:'numeric'}):'',duration(t.minutes),+t.repeat?'↻ '+repeats[t.repeat]:'',+t.priority?priorities[t.priority]:''].filter(Boolean).join(' · ');
 let late=t.deadline&&t.deadline<today()&&!done;
 return '<div class="slot '+(done?'done':'')+'" style="--tone:'+['var(--fg)','#ff727c','#87baff'][t.priority]+'"><time>'+(t.time||'—')+'<small>'+end(t)+'</small></time>'+
 btn(all?'day:'+d:'check:'+id,'<i>'+(all?'›':done?'✓':'')+'</i>','tick',all?'Открыть дату':'Изменить статус')+
 '<div class="task">'+btn('edit:'+id,'<strong>'+esc(t.title)+'</strong>')+
 '<div class="meta">'+meta+'</div>'+(t.deadline?'<div class="meta '+(late?'danger':'')+'">Срок до '+fmt(t.deadline)+'</div>':'')+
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
 html=head(day===today()?'Сегодня':fmt(day))+'<div class="week">'+range(7).map(i=>cell(shift(first,i))).join('')+'</div>'+arrows(cap(fmt(day,{weekday:'long'})))+
 '<section><div class="row"><b>Выполнено '+n+' из '+m+'</b><span>'+duration(v)+'</span></div>'+meter(n,m)+'</section>'+cards(localStorage.tasksHide==='1'&&m&&m===n?[]:a.filter(([,r])=>localStorage.tasksHide!=='1'||!completed(r.item,day)));
 if(m&&m===n&&localStorage.tasksHide==='1')html=html.split('<section class="empty">')[0]+'<section>Все задачи выполнены</section>'
 }
 if(tab===1)html=head('Все задачи')+'<p class="meta">Повторяющиеся задачи показаны по дате начала</p><input id="search" type="search" placeholder="Поиск задач"><div id="results"></div>';
 if(tab===2){
 let start=week(month);
 html=head('Календарь')+'<section>'+arrows(cap(fmt(day,{month:'long',year:'numeric'})))+'<div class="week">'+'Пн Вт Ср Чт Пт Сб Вс'.split(' ').map(s=>'<center>'+s+'</center>').join('')+range(42).map(i=>{let d=shift(start,i);return d.slice(0,7)===day.slice(0,7)?cell(d):'<span></span>'}).join('')+'</div></section><h2>'+fmt(day)+'</h2><br>'+cards(a)
 }
 if(tab===3){
 let ds=range(7).map(i=>shift(first,i)),tot=ds.map(count).reduce((a,b)=>a.map((x,i)=>x+b[i]),[0,0,0]);
 html='<h1>Статистика</h1><section>'+arrows(fmt(first)+' – '+fmt(ds[6]))+'<div class="metric">'+(tot[1]?Math.round(100*tot[0]/tot[1]):0)+'%</div>Выполнено '+tot[0]+' из '+tot[1]+meter(...tot)+'<p>Запланировано на неделю · '+duration(tot[2])+'</p></section><section>'+ds.map(d=>{let [x,y]=count(d);return btn('day:'+d,cap(fmt(d,{weekday:'short',day:'numeric',month:'short'}))+'<b>'+x+' / '+y+'</b>','row')+meter(x,y)}).join('')+'</section>'
 }
 if(tab===4)html=profile();
 view.innerHTML=html;
 if(tab===1){const search=$('search');search.oninput=()=>{$('results').innerHTML=cards(Object.entries(rows).filter(([,r])=>!r.item.deleted&&r.item.title.toLowerCase().includes(search.value.trim().toLowerCase())).sort(([,a],[,b])=>(a.item.date+a.item.time).localeCompare(b.item.date+b.item.time)),true)};search.oninput()}
}

function sheet(title,fields,submit,handler){
 modal.innerHTML='<div class="sheet"><div class="sheet-header"><h2 id="sheetTitle">'+title+'</h2></div><form><div class="sheet-fields">'+fields+'<div role="alert" class="danger" id="err"></div></div><div class="actions">'+btn('close','Отмена','secondary')+'<button class="primary">'+submit+'</button></div></form></div>';
 const form=modal.querySelector('form');
 form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('.primary');button.disabled=true;
 try{await handler(Object.fromEntries(new FormData(form)),e)}catch(err){if($('err'))$('err').textContent=err.message}finally{button.disabled=false}};
 modal.showModal();document.documentElement.classList.add('finance-open');viewport();
 let y;const handle=modal.querySelector('.sheet-header');
 handle.ontouchstart=e=>y=e.touches[0].clientY;
 handle.ontouchend=e=>{if(e.changedTouches[0].clientY-y>55)modal.close()}
}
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
 const old=rows[id],t=old?.item||{date:day,sub:[],log:{},repeat:0,priority:0};
 sheet(id?(+t.repeat?'Изменить всю серию':'Изменить задачу'):'Новая задача',
 field('Название','title',t.title,'text','required maxlength="160" placeholder="Что запланировать?"',true)+
 field('Дата','date',t.date,'date','required min="1900-01-01" max="9999-12-31"')+field('Начало','time',t.time,'time')+
 field('Длительность, мин','minutes',t.minutes,'text','required inputmode="numeric" pattern="[0-9]{1,4}" placeholder="Минуты"')+
 field('Дедлайн','deadline',t.deadline,'date')+
 select('Приоритет','priority',priorities,t.priority)+select('Повтор','repeat',repeats,t.repeat)+
 '<label class="wide">Подзадачи<textarea name="sub" maxlength="4000" placeholder="Каждая с новой строки">'+esc(t.sub.join('\n'))+'</textarea></label>'+
 (id?btn('delete:'+id,+t.repeat?'Удалить серию':'Удалить задачу','danger'):''),
 'Сохранить',v=>{
 if(id&&rows[id]!==old&&JSON.stringify(rows[id]?.item)!==JSON.stringify(t))throw Error('Задача изменилась. Откройте её заново.');
 v.title=v.title.trim();if(!v.title)throw Error('Введите название');
 v.minutes=Number(v.minutes);if(v.minutes<1||v.minutes>1440)throw Error('Укажите от 1 до 1440 минут');
 if(v.deadline&&v.deadline<v.date)throw Error('Дедлайн раньше даты начала');
 if(+v.repeat===2&&[0,6].includes(date(v.date).getDay()))throw Error('Выберите будний день для начала');
 v.sub=v.sub.split('\n').map(s=>s.trim()).filter(Boolean);
 v.log=JSON.parse(JSON.stringify(t.log));
 for(const state of Object.values(v.log))state.parts=(state.parts||[]).map(i=>v.sub.indexOf(t.sub[i])).filter(i=>i>=0);
 if(!+t.repeat&&!+v.repeat&&t.date!==v.date&&v.log[t.date]){v.log[v.date]=v.log[t.date];delete v.log[t.date]}
 if(save(id||crypto.randomUUID(),v)){modal.close();if(!id||v.date!==t.date){day=v.date;tab=0;render()}}
 })
}
function profile(){
 return '<h1>Профиль</h1><section><h2>ATLANT Core</h2><p>'+esc(user?.email||'Гостевой режим')+'</p>'+
 (user?'<p id="status">'+esc(status)+'</p>'+btn('sync','Синхронизировать','row')+btn('import','Добавить задачи гостя','row')+btn('logout','Выйти','row danger'):
 '<p class="meta">Задачи хранятся на этом устройстве. После входа их можно перенести в аккаунт.</p>'+btn('login','Войти','primary')+btn('register','Создать аккаунт','row'))+
 '</section><section>'+btn('theme','Тема <b>'+(localStorage.tasksTheme==='light'?'Светлая':'Тёмная')+'</b>','row')+btn('hide','Скрывать выполненные <b>'+(localStorage.tasksHide==='1'?'Да':'Нет')+'</b>','row')+'</section><small>ATLANT Tasks 1.0</small>'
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
 if(a==='tab'){tab=+id;scrollTo(0,0)}
 if(a==='day'){day=id;tab=0;scrollTo(0,0)}
 if(a==='prev'||a==='next'){
 const n=a==='prev'?-1:1;
 if(tab===2){let d=date(day);d.setDate(1);d.setMonth(d.getMonth()+n);day=iso(d)}
 else day=shift(day,n*(tab===3?7:1))
 }
 if(a==='theme')localStorage.tasksTheme=localStorage.tasksTheme==='light'?'dark':'light';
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
 for(const [k,r] of Object.entries(guest))if(!rows[k]&&!r.item.deleted){rows[k]=r;added++}
 if(persist()){toast('Добавлено задач: '+added);sync()}
 }
 render()
});

let syncing=false,again=false;
function report(s){status=s;if($('status'))$('status').textContent=s}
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
 if(JSON.stringify(r.item)!==JSON.stringify(l.item)&&!l.item.deleted){
 local[crypto.randomUUID()]={item:{...l.item,title:l.item.title+' (копия)'},revision:0,dirty:true};
 toast('Другой сеанс изменил задачу. Сохранена копия.')
 }
 }else if(l?.dirty)continue;
 local[id]=r
 }
 if(!persist())return;
 if(!modal.open&&tab!==4&&!$('search')?.value)render();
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
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(!modal.open&&tab!==1)render();sync()}});
setInterval(()=>{if(!document.hidden&&user)sync()},60000);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast('Офлайн-режим недоступен'));
