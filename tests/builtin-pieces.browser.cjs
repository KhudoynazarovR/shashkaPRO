const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const imgs = require(root+'/public/pieces/lidraughts/images.json');
const id='lidraughts-wide-crown-v1';
const html=`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/app.css"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
body{margin:0;background:#eee;font:14px sans-serif}.demo{display:grid;grid-template-columns:repeat(4,1fr);max-width:360px;margin:8px}.sq{height:80px;background:#b58863;display:grid;place-items:center}.pc{display:block;width:72px;height:72px;background:#eee;border-radius:50%}.pc.b{background:#222}.pc.k:after{content:'♛';color:gold}.cell{display:inline-grid}.title{margin:8px}</style>
<div class="title">O‘yin</div><div id="board" data-th="classic" data-ps="img" class="demo">${['w','b','w k','b k'].map(c=>'<div class="sq"><i class="pc '+c+'"></i></div>').join('')}</div>
<div class="title">Tahlil</div><div id="spBdB" class="demo">${['w','b','w k','b k'].map(c=>'<div class="sq"><i class="pc '+c+'"></i></div>').join('')}</div>
<div class="title">Masala</div><div id="rsB" class="demo">${['w','b','w k','b k'].map(c=>'<div class="sq"><i class="pc '+c+'"></i></div>').join('')}</div>
<div class="cell sq"><i id="roomPiece" class="piece pc w k spImg" style="background-image:url('/api/shop/img?id=old&k=wk')!important;background-size:contain!important"></i></div>
<script>window.Telegram={WebApp:{initData:'fixture'}};</script><script src="/shop.js"></script><script src="/skin.js"></script><script src="/rcui.js"></script><script src="/intl100.js"></script><script src="/intlview.js"></script>`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
 try {
  for(const entry of ['standalone','bundled']) for(const mobile of [true,false]){
   const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile});
   const p=await context.newPage(), errors=[];p.on('pageerror',e=>errors.push(e.message));
   let selected='-', gets=0, equips=[];
   await p.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.pathname==='/api/shop/img'){
      const v=imgs[u.searchParams.get('k')];return v?route.fulfill({contentType:'image/png',body:Buffer.from(v.split(',')[1],'base64')}):route.fulfill({status:404,body:''});
    }
    if(u.pathname==='/api/shop'){gets++;return route.fulfill({json:{list:[{id,name:'LiDraughts',price:0,free:true,builtin:true}],owned:[],equipped:selected,diamonds:50,admin:false}});}
    if(u.pathname==='/api/shop/equip'){selected=route.request().postDataJSON().id;equips.push(selected);return route.fulfill({json:{ok:true,equipped:selected}});}
    if(u.pathname==='/app.css')return route.fulfill({contentType:'text/css',path:path.join(root,'app.css')});
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
    if(u.pathname==='/shop.js' && entry==='bundled'){const code=fs.readFileSync(path.join(root,'menu.js'),'utf8'), start=code.indexOf('  if (window.spShop) return;'), end=code.indexOf('\n})();',start);assert(start>0&&end>start);return route.fulfill({contentType:'text/javascript; charset=utf-8',body:'(function(){\n'+code.slice(start,end)+'\n})();'});}
    if(['shop.js','skin.js','rcui.js','intl100.js','intlview.js'].includes(u.pathname.slice(1)))return route.fulfill({contentType:'text/javascript',path:path.join(root,u.pathname.slice(1))});
    return route.fulfill({status:404,body:''});
   });
   await p.goto('https://pieces.test/');await p.evaluate(()=>spShop());
   await p.locator('[data-a="eq"]').waitFor();assert.equal(await p.locator('[data-a="buy"]').count(),0);
   assert.match(await p.locator('#spShop').textContent(),/Bepul/);
   await p.locator('[data-a="eq"]').click();await p.waitForFunction(id=>window.spEqId===id,id);
   await p.locator('#shBack').click();
   await p.waitForFunction(()=>document.querySelector('#rsB .pc').classList.contains('spImgPc'));
   async function verify(selector,keys){
    const data=await p.locator(selector).evaluateAll(els=>els.map(e=>{const s=getComputedStyle(e);return{url:s.backgroundImage,radius:s.borderRadius,size:s.backgroundSize,after:getComputedStyle(e,'::after').display}}));
    assert.equal(data.length,keys.length);data.forEach((s,i)=>{assert(s.url.includes(id+'&k='+keys[i]),JSON.stringify(s));assert.equal(s.radius,'0px');assert.equal(s.size,'contain');assert.equal(s.after,'none');});
   }
   await verify('#board .pc',['w','b','wk','bk']);await verify('#spBdB .pc',['w','b','wk','bk']);await verify('#rsB .pc',['w','b','wk','bk']);await verify('#roomPiece',['wk']);
   await p.screenshot({path:path.join(process.env.ARTIFACT_DIR || require('node:os').tmpdir(), 'pieces-'+(mobile?'mobile':'desktop')+'.png'),fullPage:true});
   await p.evaluate(()=>{document.querySelector('#board .pc').classList.add('k');});await verify('#board .pc',['wk','b','wk','bk']);
   // Real 100-square renderer and legal moves; inject only the starting position.
   await p.evaluate(()=>{
     const R=SPIntl100,create=R.create;
     R.create=function(){const s=create();s.board.fill(0);s.board[6]=R.W;s.board[45]=R.B;s.board[30]=R.BK;return s;};
     sp100Open();
   });
   assert.equal(await p.locator('.i100Board .i100P').count(),3);
   const bounds=await p.locator('.i100Board .i100P').first().boundingBox();assert(Math.abs(bounds.width-bounds.height)<1,'100-square pieces retain square proportions');
   await p.locator('[aria-label="Katak 6"]').click();await p.locator('[aria-label="Katak 1"]').click();
   await p.waitForFunction(()=>document.querySelector('.i100Board .i100P[data-n="1"].k'));
   const king=await p.locator('.i100Board .i100P[data-n="1"]').evaluate(e=>({url:getComputedStyle(e).backgroundImage,color:getComputedStyle(e).color,radius:getComputedStyle(e).borderRadius}));
   assert(king.url.includes('&k=wk'));assert.equal(king.color,'rgba(0, 0, 0, 0)');assert.equal(king.radius,'0px');
   await p.locator('#i100Ov button').filter({hasText:'✕'}).click();
   await p.reload();await p.waitForFunction(id=>spEqId===id,id);await verify('#board .pc',['w','b','wk','bk']);
   assert.equal(await p.evaluate(()=>localStorage.getItem('spShopEquipped')),id);
   await p.evaluate(()=>spShop());await p.locator('[data-a="eq"]').click();await p.waitForFunction(()=>spEqId==='');
   assert.equal(await p.evaluate(()=>localStorage.getItem('spShopCss')),null);
   const reset=await p.locator('#roomPiece').evaluate(e=>getComputedStyle(e).backgroundImage);assert.equal(reset,'none');
   // Selection through the existing skin panel also updates all board styles.
   await p.locator('#shBack').click();await p.evaluate(()=>spSkin.open());await p.locator('[data-sid="'+id+'"]').click();
   await p.waitForFunction(id=>spEqId===id,id);await verify('#spBdB .pc',['w','b','wk','bk']);
   assert.deepEqual(errors,[]);assert(equips.includes(id));
   console.log(entry,mobile?'Mobile':'Desktop','passed: free selection, 4 piece mappings, puzzle/room/analysis, promotion, 100 squares, reload, reset and skin panel');
   await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
