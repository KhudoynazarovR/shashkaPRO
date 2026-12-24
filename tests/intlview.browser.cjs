// 100 katakli oyna: Mashq (bosish va sudrash), Scan va haqiqiy intlroom.js bilan onlayn o'yin.
// CHROMIUM_PATH=/usr/bin/google-chrome node tests/intlview.browser.cjs
const { chromium } = require('playwright');
const path=require('node:path'),assert=require('node:assert/strict'),R=require('../intl100'),{createService}=require('../intlroom');
const root=path.resolve(__dirname,'..'),imgs=require(root+'/public/pieces/lidraughts/images.json');
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body><script src="/skin.js"></script>';
let seed=7;const rnd=n=>(seed=(seed*1103515245+12345)%2147483648)%n;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const out=process.env.ARTIFACT_DIR||require('node:os').tmpdir(),errors=[];
 const people=new Map(),ads=require('../intlads').create({groups:()=>[],rating:()=>1500,tg:async()=>null,lobby:()=>({intlTargets:u=>[...people.keys()].filter(x=>x!==u),pushUid:(u,m)=>people.get(u).page.evaluate(x=>sp100In(x),m)})});
 const svc=createService({enabled:()=>true,allowed:()=>true,visible:()=>true,rate:r=>r.state.ply<12?null:{white:8,black:-8,we:1508,be:1492,wp:true,bp:false},info:u=>({uid:u,elo:1500,prov:u!=='3',av:false}),h2h:()=>({white:1.5,black:.5,n:2,last:['w','d']}),mod:()=>({isMuted:()=>false,isAdmin:()=>false,censor:x=>x}),scanEnabled:()=>true,search:async(b,t)=>{const l=R.legal(b,t);return l[rnd(l.length)];},ads,send:(c,m)=>c.page.evaluate(x=>window.sp100In&&sp100In(x),m).catch(()=>{})});
 async function user(id,on,view,sp){
  const x=await browser.newContext({viewport:view||{width:390,height:844}}),p=await x.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.route('**/*',r=>{const u=new URL(r.request().url());
   if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html});
   if(u.pathname==='/api/shop/img')return r.fulfill({contentType:'image/png',body:Buffer.from(imgs[u.searchParams.get('k')].split(',')[1],'base64')});
   if(/^\/(skin|rcui|intl100|intlview|intlquick)\.js$/.test(u.pathname))return r.fulfill({contentType:'text/javascript; charset=utf-8',path:root+u.pathname});return r.fulfill({status:404,body:''});});
  const c={page:p,ws:{readyState:1},lb:{tg:true,uid:id,name:'O‘yinchi '+id}};
  await p.exposeFunction('__srv',m=>{svc.handle(c,m);});await p.goto('https://intl.test/');
  await p.evaluate(([on,sp])=>{window.SP100_ONLINE=on;window.SP100_SCAN=true;window.__i100Send=m=>{if(window.__drop)return true;__srv(m);return true;};if(sp)window.Telegram={WebApp:{initDataUnsafe:{start_param:sp}}};},[on,sp]);await p.addScriptTag({url:'/intlquick.js'});return {p,c};
 }
 const at=(p,n)=>p.locator('[aria-label="Katak '+n+'"]').boundingBox().then(b=>[b.x+b.width/2,b.y+b.height/2]);
 async function move(p,m,drag){let rest=m.path.slice(1);await p.mouse.move(...await at(p,m.path[0]));await p.mouse.down();
  if(drag){await p.mouse.move(...await at(p,rest.shift()),{steps:4});}await p.mouse.up();for(const n of rest)await p.mouse.click(...await at(p,n));}
 async function same(p,b,what){const want=b.map((v,n)=>v?n+(v%2?'w':'b')+(v>2?'k':''):0).filter(Boolean).sort().join();
  await p.waitForFunction(w=>[...document.querySelectorAll('.i100Board .i100P')].map(e=>e.dataset.n+(e.classList.contains('w')?'w':'b')+(e.classList.contains('k')?'k':'')).sort().join()===w&&!document.querySelector('.i100Gh'),want,{timeout:6000}).catch(()=>{throw Error('doska mos emas: '+what);});}
 try{
  // Mashq: ikkala tomon, bosish va sudrash almashib
  const a=await user('1',false);await a.p.evaluate(()=>sp100Practice('5+3'));await a.p.waitForSelector('#i100Ov');await a.p.click('text=Mashq');let s=R.create(),multi=0;
  for(let i=0;i<160&&!s.result;i++){const l=R.legal(s.board,s.turn),m=l[rnd(l.length)];multi+=m.path.length>2;await move(a.p,m,i%2);s=R.play(s,m.path);await same(a.p,s.board,'mashq '+i+' '+m.path);}
  assert(s.ply>40);assert(multi>0);await a.p.click('[aria-label="Boshiga"]');await same(a.p,R.initial(),'boshiga');await a.p.click('[aria-label="Oxiriga"]');await same(a.p,s.board,'oxiriga');
  await a.p.click('#i100Ov >> text=Aylantirish');await same(a.p,s.board,'aylantirish');assert(await a.p.evaluate(()=>document.querySelector('#i100Ov').scrollWidth<=innerWidth));
  await a.p.screenshot({path:out+'/intl-mashq.png'});
  // Klaviatura (sichqonchasiz)
  await a.p.click('text=Yangi o‘yin');await a.p.focus('[aria-label="Katak 32"]');await a.p.keyboard.press('Enter');await a.p.focus('[aria-label="Katak 28"]');await a.p.keyboard.press('Enter');s=R.play(R.create(),[32,28]);await same(a.p,s.board,'klaviatura');
  // Scan
  await a.p.click('text=Scan');for(let i=0;i<12;i++){const n=2*i,b=await a.p.locator('.i100Moves .i100Btn').count();assert.equal(b,n);const x=await a.p.evaluate(()=>{const b=Array(51).fill(0);document.querySelectorAll('.i100Board .i100P').forEach(e=>b[+e.dataset.n]=(e.classList.contains('w')?1:2)+(e.classList.contains('k')?2:0));return b;});
   await move(a.p,R.legal(x,1)[0],i%2);await a.p.waitForFunction(n=>document.querySelectorAll('.i100Moves .i100Btn').length===n,n+2);await a.p.waitForTimeout(1200);}
  // Onlayn: ikki o'yinchi va tomoshabin
  const b=await user('2',true),c=await user('3',true,{width:1280,height:800}),w=await user('4',true);
  // O'ynash: b qidiradi, zaldagi c ga taklif chiqadi; rad etsa qidiruv davom etadi, qabul qilsa o'yin ikkalasida ochiladi
  people.set('3',c.c);await b.p.evaluate(()=>sp100Quick('5+3'));await c.p.waitForSelector('#i100Inv');await b.p.waitForTimeout(600);assert.equal(await b.p.locator('#i100Ov').count(),0,'qidiruvda oyna ochilmaydi');await c.p.screenshot({path:out+'/intl-taklif.png'});await b.p.screenshot({path:out+'/intl-qidiruv.png'});
  await b.p.evaluate(()=>sp100CancelQuick());await c.p.waitForSelector('#i100Inv',{state:'detached'});assert.equal(await b.p.evaluate(()=>sp100QuickState()),null);
  await b.p.waitForTimeout(10100);await b.p.evaluate(()=>sp100Quick('5+3'));await c.p.waitForSelector('#i100Inv');await c.p.click('text=Qabul qilish');await b.p.waitForSelector('.i100Board .i100P');await c.p.waitForSelector('.i100Board .i100P');
  for(const f of ['rcui','intl100','intlview'])await w.p.addScriptTag({url:'/'+f+'.js'});await w.p.evaluate(()=>sp100Open());await w.p.click('text=Yangilash');await w.p.click('.i100LiveCard');await w.p.waitForSelector('.i100Board .i100P');
  const r=[...svc.rooms.values()][0];let t=0;
  for(let i=0;i<40&&!r.result;i++){const l=R.legal(r.state.board,r.state.turn),m=l[rnd(l.length)],me=r.state.turn===1?b:c,ply=r.state.ply,t0=Date.now();await move(me.p,m,i%2);while(r.state.ply===ply&&Date.now()-t0<3000)await new Promise(q=>setTimeout(q,5));assert.equal(r.state.ply,ply+1,'server yurishni oldi');await same(b.p,r.state.board,'oq '+i);await same(c.p,r.state.board,'qora '+i);t++;}
  await b.p.waitForSelector('#ixPC:not([data-empty])');assert.equal(await b.p.innerText('#ixPC .sv b'),'1');await b.p.click('#ixPC .sv');await b.p.waitForSelector('#ixPC .ls >> text=O‘yinchi 4');await b.p.screenshot({path:out+'/intl-tomoshabin.png'});await b.p.click('#ixPC .sv');await c.p.screenshot({path:out+'/intl-online.png'});await same(w.p,r.state.board,'tomoshabin');
  // Yo'qolgan yurish: dona joyiga qaytadi, keyin qayta yurish mumkin
  if(!r.result){const me=r.state.turn===1?b:c,m=R.legal(r.state.board,r.state.turn)[0];await me.p.evaluate(()=>{window.__drop=true;});await move(me.p,m,0);await me.p.evaluate(()=>{window.__drop=false;});await me.p.waitForTimeout(8000);await same(me.p,r.state.board,'qaytish');await move(me.p,m,0);await me.p.waitForTimeout(400);await same(me.p,r.state.board,'qayta');assert.equal(r.state.ply,t+1);
   // chat: matn, tez ibora, o'qilmagan belgisi, senzura chaqirilishi
   await b.p.click('[data-bb=chat]');await b.p.fill('#ixInput','Salom <b>');await b.p.click('#ixSend');await c.p.waitForSelector('[data-bb=chat] .bd:not([hidden])');await c.p.click('[data-bb=chat]');await c.p.waitForSelector('#ixMsgs >> text=Salom <b>');await c.p.waitForTimeout(100);await c.p.click('.rcQp >> nth=0');await b.p.waitForSelector('#ixMsgs >> text=Ajoyib yurish');await b.p.screenshot({path:out+'/intl-chat.png'});await b.p.click('#ixCX');await c.p.click('#ixCX');
   // durang: taklif, rad, keyin qabul
   assert(r.state.ply>=20);await b.p.click('[data-bb=draw]');await c.p.waitForSelector('text=Raqib durang taklif qilmoqda');await c.p.screenshot({path:out+'/intl-durang.png'});await c.p.click('text=Rad etish');await b.p.waitForSelector('text=Raqib durangni rad etdi');
   await c.p.click('[data-bb=draw]');await b.p.click('#ixDraw >> text=Qabul qilish');await b.p.waitForSelector('#rcRm >> text=Kelishilgan durang');assert.match(await b.p.innerText('#rcRm'),/1508\?[^]*1492 /);assert.match(await c.p.locator('.rcPc').allInnerTexts().then(x=>x.join('|')),/1508\? \+8[^]*1492 −8/);await b.p.screenshot({path:out+'/intl-natija.png'});assert.equal(r.result.reason,'agreed');
   // revansh: ranglar almashadi; keyin taslim
   await b.p.click('#rcRm >> text=Revansh');await c.p.click('#rcRm >> text=Qabul qilish');await b.p.waitForFunction(()=>!document.querySelector('#rcRm')&&document.querySelectorAll('.i100Board .i100P').length===40);const r2=svc.active('2');assert.equal(r2.ids[2],'2');assert.equal(r2.ids[1],'3');
   await b.p.click('[data-bb=res]');await b.p.waitForSelector('#rcRm >> text=Mag‘lubiyat');await c.p.waitForSelector('#rcRm >> text=G‘alaba!');await c.p.click('#rcRm >> text=Yurishlar');await b.p.click('#rcRm >> text=Yurishlar');await c.p.click('#i100Ov >> text=Orqaga');await c.p.waitForSelector('text=Raqib qidirish');}
  // Guruh kartasi havolasi bilan kirish; keyin shu havola tomosha ochadi; o'yin paytida ilovani qayta ochish
  people.clear();await b.p.click('#i100Ov >> text=Orqaga');await b.p.click('text=Raqib qidirish');await b.p.waitForSelector('text=Bekor qilish');const id=[...svc.queue.values()][0].id;
  const g=await user('5',true,null,'i100_'+id+'_g1001234567');await g.p.waitForSelector('.i100Board .i100P');await b.p.waitForSelector('.i100Board .i100P');assert(svc.active('5')&&svc.active('5')===svc.active('2'));
  const v=await user('6',true,null,'i100_'+id+'_g1001234567');await v.p.waitForSelector('.i100Board .i100P');assert.equal(await v.p.locator('[data-bb=res] >> text=Burish').isVisible(),true);
  const g2=await user('5',true);await g2.p.waitForSelector('.i100Board .i100P');assert.equal(await g2.p.locator('[data-bb=res] >> text=Taslim').isVisible(),true);
  const old=await user('7',true,null,'i100_'+'0'.repeat(16));await old.p.waitForSelector('text=Bu taklif endi amal qilmaydi');
  await a.p.click('[aria-label="Yopish"]');assert.equal(await a.p.locator('#i100Ov').count(),0);
  assert.deepEqual(errors,[]);console.log('OK: mashq '+s.ply+', ko‘p olish '+multi+', onlayn '+t+' yurish, xato 0');
 }finally{await browser.close();}
})().then(()=>process.exit(0),e=>{console.error(e,errors);process.exit(1);});
