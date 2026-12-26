import {check,revise,validateItem,profile,profileId} from './model.js'
import {btn,esc,options} from './views.js'
import {repeats} from './model.js'
import {stepFields,fitSheet} from './glass.js'
const dialog=document.querySelector('dialog'),form=dialog.querySelector('form'),fit=fitSheet(dialog)
const titles={profile:'Профиль',login:'Вход',signup:'Регистрация',reset:'Восстановить пароль',password:'Новый пароль'}
const field=(key,t,v='',attr='required')=>'<label class="field">'+t+'<input name="'+key+'" value="'+esc(v)+'" '+attr+'></label>'
const select=(key,t,list,v)=>'<label class="field">'+t+'<select name="'+key+'">'+options(list,v)+'</select></label>'
async function picture(file){
 check(file.size<10000000&&/^image\/(png|jpeg|webp)$/.test(file.type),'Выберите JPEG, PNG или WebP до 10 МБ')
 const img=new Image(),url=URL.createObjectURL(file)
 try{
   img.src=url;await img.decode()
   const c=document.createElement('canvas'),s=Math.min(img.width,img.height)
   c.width=c.height=320
   c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,320,320)
   return c.toDataURL('image/jpeg',.84)
 }finally{URL.revokeObjectURL(url)}
}


form.addEventListener('fieldchange',fit)
export function edit(k,id,d,u,persist,auth){
 const task=k==='edit'||k==='new',p=profile(d)
 const t=id?d[id]?.item:null
 if(id)check(t&&!t.deleted,'Задача уже удалена')
 const heading=task?(t?+t.repeat?'Изменить серию':'Изменить задачу':'Новая задача'):titles[k]
 let h='',submit='Сохранить'
 if(task){
   h=field('title','Название',t?.title,'required maxlength=160 placeholder="Что запланировать?"')+
     field('date','Дата',t?.date||u.date,'type=date required min="1900-01-01" max="9999-12-31"')+
     field('minutes','Длительность, мин',t?.minutes,'type=number required min=1 max=1440 inputmode=numeric placeholder="Минуты"')+
     field('time','Начало',t?.time,'type=time')+
     select('repeat','Повтор',repeats.map((text,i)=>[i,text]),Number(t?.repeat||0))+
     '<label class="field">Подзадачи<textarea name="sub" maxlength="4000" rows="3" placeholder="Каждая с новой строки">'+esc(t?.sub.join('\n'))+'</textarea></label>'
 }else if(k==='profile'){
   h=field('name','Имя',p.name||u.shared.display_name,'required maxlength=48')+
    field('avatar','Фото','','type=file accept="image/jpeg,image/png,image/webp"')+
    select('remove','Аватар',[['','Сохранить'],['yes','Сбросить фото Tasks']])
 }else{
   h=(k==='password'?'':field('email','Почта',u.email,'type=email required autocomplete=email'))+
     (k==='reset'?'':field('password','Пароль','','type=password required minlength=8 autocomplete='+(k==='login'?'current-password':'new-password')))
   submit=k==='reset'?'Отправить':k==='login'?'Войти':k==='signup'?'Создать':'Сохранить'
 }
 form.innerHTML='<header><h2 id="modalTitle">'+heading+'</h2>'+btn('close','×','','round')+'</header><div class="body">'+h+'</div><p role="alert"></p><div class="actions">'+(id?btn('delete',+t.repeat?'Удалить серию':'Удалить'):'')+'<button class="primary">'+submit+'</button></div>'
 let busy=false
 const run=async fn=>{
   if(busy)return
   busy=true
   try{
     const after=await fn()
     dialog.close()
     after?.()
   }catch(e){
     form.querySelector('[role=alert]').textContent=e.message
     const body=form.querySelector('.body')
     body.scrollTop=body.scrollHeight;fit()
   }finally{busy=false}
 }
 form.onclick=e=>{
   const a=e.target.closest('button')?.dataset.act
   if(a==='close'&&!busy)dialog.close()
   if(a==='delete'&&confirm(+t.repeat?'Удалить всю серию и отметки выполнения?':'Удалить задачу?'))run(()=>persist(id,{deleted:true},d,'Удаление'))
 }
 form.onsubmit=e=>{
   e.preventDefault()
   if(form.querySelector('.primary').hidden)return
   run(async()=>{
     const v=Object.fromEntries(new FormData(form))
     if(task){
       const item=revise(t,v),key=id||crypto.randomUUID()
       return persist(key,validateItem(key,item),d,'',!t||t.date!==item.date?item.date:'')
     }
     if(k==='profile'){
       const photo=v.remove?'':v.avatar?.size?await picture(v.avatar):p.avatar||''
       check(v.name.trim(),'Введите имя')
       check(photo.length<=500000,'Выберите фото меньшего размера')
       return persist(profileId,{kind:'profile',deleted:true,name:v.name.trim(),avatar:photo},d)
     }
     await auth(k,v)
   })
 }
 dialog.oncancel=e=>{if(busy)e.preventDefault()}
 stepFields(form)
 dialog.showModal();fit()
}
