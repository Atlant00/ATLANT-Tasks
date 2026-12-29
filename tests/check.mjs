import './model.mjs'

import {chromium,webkit} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
let down=false
const server=createServer(async(req,res)=>{
 try{
   if(down){req.socket.destroy();return}
   const path=req.url==='/'?'index.html':req.url.slice(1)
   if(!/^[a-z0-9./-]+$/i.test(path)||path.includes('..'))throw Error()
   const file=await readFile(path)
   res.setHeader('content-type',({js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',webp:'image/webp',webmanifest:'application/manifest+json'})[path.split('.').pop()]||'text/plain')
   res.end(file)
 }catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(8080,'127.0.0.1',r))
try{
 for(const engine of [chromium,webkit]){
   down=false
   const browser=await engine.launch()
   try{
     await checkCloudRestore(browser,'http://127.0.0.1:8080/')

     const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
     const errors=[]

     const url='http://127.0.0.1:8080/'
     page.setDefaultTimeout(5000)
     page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
     page.on('dialog',d=>d.accept())
     page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
     const click=selector=>page.locator(selector).first().click()
     const act=k=>click('#view [data-act="'+k+'"]')
     const tab=n=>click('nav [data-id="'+n+'"]')
     const fill=(k,v)=>page.fill('dialog [name="'+k+'"]',v)
     const save=()=>click('dialog .primary')
     const closed=()=>page.waitForSelector('dialog[open]',{state:'hidden'})
     const checkWidth=async()=>{
       const w=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
       assert(w<=1,'horizontal overflow '+w)
     }

     await page.addInitScript(()=>{
       const key='atlant.tasks.v1.guest'
       if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
         [crypto.randomUUID()]:{item:{title:'Старая задача',date:'2020-01-01',time:'09:00',minutes:30,repeat:'1',log:{},sub:[]},revision:0,dirty:true}
       }))
     })
     await page.goto(url)
     await page.waitForSelector('.hero')
     await page.waitForSelector('text=Старая задача')
     for(const width of [320,390,768]){
       await page.setViewportSize({width,height:800})
       for(const n of [1,2,3,0]){await tab(n);await checkWidth()}
     }
     await page.setViewportSize({width:390,height:844})
     await click('#action button')
     assert.equal(await page.locator('dialog input,dialog select,dialog textarea').count(),6)
     await fill('title','Тренировка')
     await click('dialog .next')
     await fill('minutes','90')
     await fill('time','18:30')
     await click('dialog .next')
     await page.selectOption('dialog select','1')
     await fill('sub','Форма\nВода')
     await save();await closed()
     await page.waitForSelector('text=Тренировка')
     assert.match(await page.textContent('#list'),/20:00/)
     await click('.sub')
     await page.waitForSelector('.sub[aria-pressed=true]')
     await click('article:has-text("Тренировка") .check')
     await page.waitForSelector('.check[aria-pressed=true]')
     await act('next')
     assert.equal(await page.locator('[aria-pressed=true]').count(),0)
     await act('prev')
     await page.waitForSelector('.check[aria-pressed=true]')
     await click('[data-act=mode][data-id="1"]')
     await page.fill('#query','Вода')
     assert.equal(await page.locator('#list article').count(),1)
     await click('.task-name')
     await fill('title','Тренировка 2')
     await click('dialog .next');await click('dialog .next')
     await save();await closed()
     await page.waitForSelector('text=Тренировка 2')
     await tab(1);await act('next');await act('prev');await act('now')
     await tab(2);await click('[data-act=range][data-id="1"]')
     await page.waitForSelector('.plot')
     await tab(3);await act('hide')
     await tab(0);await click('[data-act=mode][data-id="0"]')
     assert.equal(await page.locator('#list article').count(),1)
     await tab(3);await act('hide');await tab(0)
     await click('article:has-text("Тренировка") .task-name')
     await click('dialog [data-act=delete]');await closed()
     assert.equal(await page.locator('#list article').count(),1)
     await tab(3);await act('undo');await tab(0)
     await page.waitForSelector('text=Тренировка 2')
     assert(await page.evaluate(async()=>{
       const {restore,commit,backup}=await import('/src/store.js')
       const saved=await restore('guest'),original=await backup('guest','original')
       if(Object.keys(original.data).length!==1||Object.keys(saved.data).length!==2)return false
       const empty=await restore('other')
       if(Object.keys(empty.data).length)return false
       await commit('other',empty,saved.data)
       try{await commit('other',empty,saved.data)}catch{return true}
       return false
     }))
     const ms=await page.evaluate(async()=>{
       const js=[],layout=[]
       const tabs=[...document.querySelectorAll('nav button')]
       document.body.getBoundingClientRect()
       for(let i=0;i<120;i++){
         await new Promise(resolve=>requestAnimationFrame(resolve))
         const b=tabs[(i+1)%tabs.length],t=performance.now()
         b.click()
         js.push(performance.now()-t)
         document.body.getBoundingClientRect()
         layout.push(performance.now()-t)
       }
       const stats=values=>{
         const ordered=values.slice().sort((a,b)=>a-b)
         return {p95:ordered[Math.ceil(.95*ordered.length)-1],max:ordered.at(-1),over10:values.filter(x=>x>10).length,n:values.length}
       }
       return {js:stats(js),throughLayout:stats(layout)}
     })
     console.log('ATLANT_TIMING',engine.name(),JSON.stringify(ms))
     await page.waitForFunction(()=>!!navigator.serviceWorker.controller)

     down=true
     await page.reload({waitUntil:'domcontentloaded'})
     await page.waitForSelector('.hero')
     await page.waitForSelector('text=Тренировка 2')
     assert.equal(await page.locator('.sub[aria-pressed=true]').count(),1)
     assert.deepEqual(errors,[])
     console.log(engine.name(),'passed')
   }finally{await browser.close()}
 }
}finally{server.close()}

// Fresh browser profile with no app data. Only the ID session survives on the mock server.
async function checkCloudRestore(browser,base){
 const ctx=await browser.newContext({serviceWorkers:'block'})
 try{
   const page=await ctx.newPage()
   const id='00000000-0000-4000-8000-000000000057'
   const taskId='00000000-0000-4000-8000-000000000058'
   
   
   let refreshes=0,unexpectedWrites=0
   await page.addInitScript(({id,key})=>{
     const user={id,email:'restore@example.invalid'}
     localStorage.setItem('atlant-id-auth-v2',JSON.stringify({user,expires_at:1,access_token:'expired',refresh_token:'mock-refresh'}))
     localStorage.setItem(key,JSON.stringify({user,linked:true,access_token:'expired'}))
   },{id,key:'atlant-tasks-auth-v1'})
   await page.route('https://*.supabase.co/**',async route=>{
     const req=route.request(),path=new URL(req.url()).pathname
     const send=json=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}})
     if(path==='/auth/v1/token'){
       refreshes++
       return send({user:{id},access_token:'fresh',refresh_token:'rotated',expires_at:4000000000})
     }
     if(path==='/rest/v1/tasks_items'){
       if(req.headers().authorization!=='Bearer fresh')return route.abort()
       if(req.method()!=='GET')unexpectedWrites++
       return send([{id:taskId,revision:7,item:{title:'Restored',date:'2026-12-29',minutes:15,time:'',repeat:0,log:{},sub:[]}}])
     }
     if(path==='/rest/v1/rpc/save_workout')unexpectedWrites++
     return send([])
   })
   const reading=page.waitForResponse(r=>new URL(r.url()).pathname==='/rest/v1/tasks_items',{timeout:12000})
   await Promise.all([reading,page.goto(base)])
   await page.waitForFunction(async ({id,taskId})=>{
     const store=await import('./src/store.js')
     const s=await store.restore(id)
     return s.data[taskId]?.revision===7&&s.data[taskId].item.title==='Restored'
   },{id,taskId},{timeout:12000,polling:200})
   assert.equal(refreshes,1)
   assert.equal(unexpectedWrites,0)
   console.log(browser.browserType().name(),'fresh storage, session rotation and cloud restore OK')
 }finally{await ctx.close()}
}
