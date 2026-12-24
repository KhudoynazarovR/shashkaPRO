// Yangilanishdan oldin ochilgan sahifa: eski intlquick.js yangi intlview.js ni rcui.js siz yuklaydi — doska baribir ochilib, yurish ketishi kerak.
// CHROMIUM_PATH=/usr/bin/google-chrome node tests/intlold.browser.cjs
const { chromium } = require('playwright'),path=require('node:path'),assert=require('node:assert/strict'),R=require('../intl100');
const root=path.resolve(__dirname,'..');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:390,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url()).pathname;
  if(u==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><body>'});
  return /^\/(rcui|intl100|intlview)\.js$/.test(u)?r.fulfill({contentType:'text/javascript; charset=utf-8',path:root+u}):r.fulfill({status:404,body:''});});
 await p.goto('https://intl.test/');await p.evaluate(()=>{window.SP100_ONLINE=true;window.sent=[];window.__i100Send=m=>{sent.push(m);return true;};});
 await p.addScriptTag({url:'/intl100.js?v=1'});await p.addScriptTag({url:'/intlview.js?v=3'});
 const s=R.play(R.create(),[32,28]),st={type:'i100State',start:1,id:'x',tc:'3+2',side:2,board:s.board,turn:2,ply:1,last:s.last,clock:[0,182000,180000],grace:30000,result:null,names:[null,'A','B'],info:[null,{uid:'1',elo:1500,prov:true},{uid:'2',elo:1500,prov:true}],on:[null,true,true],eyes:0,cv:0,chat:[]};
 await p.evaluate(m=>{sp100Open('3+2');sp100Msg(m);},st);
 await p.waitForSelector('.i100Board .i100P',{timeout:5000});assert.equal(await p.locator('.i100Board .i100P').count(),40);await p.waitForTimeout(500);
 for(const n of [19,23]){const x=await p.locator('[aria-label="Katak '+n+'"]').boundingBox();await p.mouse.click(x.x+x.width/2,x.y+x.height/2);}
 assert.deepEqual((await p.evaluate(()=>sent.filter(m=>m.type==='i100Move')))[0]?.path,[19,23]);
 assert.deepEqual(errors,[]);await b.close();console.log('intlold: OK');
})().catch(e=>{console.error(e);process.exit(1);});
