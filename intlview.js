/* 100 katakli shashka oynasi. O'yin payti 64 katakli oyna bilan bir xil: kartalar, soat, pastki 4 tugma, chat, Menu, natija — hammasi rcui.js dan.
   Donalar alohida qatlamda turadi (silliq yurish, sudrash); qoidalar — intl100.js, server — intlroom.js.
   Sozlamalar 64 katak bilan umumiy: rc_menu_v1 (doska, ovoz, avtohod...), rcBg (fon), do'kon donalari (.i100P.w/.b/.k). */
(function(){
'use strict';
var R=window.SPIntl100,K=window.SPRcUI;if(!R)return;
if(!K){ // yangilanishdan oldin ochilgan sahifa rcui.js ni bilmaydi: o'zimiz yuklaymiz, shu paytdagi chaqiruvlar navbatda kutadi
 if(window.sp100Open)return;
 var wait=[],names=['sp100Open','sp100Watch','sp100Msg'],fail=function(){names.forEach(function(n){delete window[n];});};
 names.forEach(function(n){window[n]=function(){wait.push([n,arguments]);};});
 var add=function(src,ok){var s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=function(){s.remove();fail();};document.head.appendChild(s);};
 add('/rcui.js',function(){fail();if(!window.SPRcUI)return;add('/intlview.js?v=7',function(){wait.forEach(function(w){if(window[w[0]])window[w[0]].apply(null,w[1]);});});});
 return;
}
var syncAt=0,ov=null,U={},mode='local',remote=null,watch=null,pending=0,queued=false,timer=null,tc='5+3',live=[],msg='',received=0,scan=false;
var H=[],at=0,sel=[],els={},drag=null,anim=0,run=0,turned=false,sent=null,num=2,P={},menu=null,panel=null;
var chat=[],cv=-1,unread=0,chatOpen=false,adm=false,endAt=0,oppAt=0,low={};
var NUMS=['chetda','hammasi','yo‘q'],COL=[null,'white','black'];
var STEP=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches?0:190;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function button(text,fn,cls){var b=el('button','i100Btn'+(cls?' '+cls:''),text);b.type='button';b.onclick=fn;return b;}
function txt(e,s){if(e._t!==s){e._t=s;e.textContent=s;}}
function send(m){return !!(window.__i100Send&&window.__i100Send(m));}
function act(type,o){if(remote)return send(Object.assign({type:type,id:remote.id},o||{}));}
function play(n){if(P.sound!==false&&window.SPSound)window.SPSound.play(n);}
function sound(m){play(m.captures.length?'capture':'move');}
function time(ms){ms=Math.max(0,ms);if(ms<10000){var t=Math.floor(ms/100)/10;return '0:0'+t.toFixed(1);}var n=Math.ceil(ms/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
function css(){if(document.getElementById('i100Css'))return;var s=el('style');s.id='i100Css';
 var im='/api/shop/img?id=lidraughts-wide-crown-v1&k=',O='#i100Ov ',F='html body #i100Ov.ixFlat .i100P';
 s.textContent=K.CSS.replace(/#rc(?=[A-Z])/g,'#ix')+
 '#i100Ov{--l:#EFD9B1;--d:#B58863;--ink:#f3ebe0;--soft:rgba(0,0,0,.28);--bs:min(100vw,560px);position:fixed;inset:0;z-index:2147483200;background:var(--rcBg,#ece2d3);color:var(--ink);overflow:hidden auto;scrollbar-width:none;padding:calc(env(safe-area-inset-top,0px) + 8px) 0 calc(20px + env(safe-area-inset-bottom,0px));box-sizing:border-box;font:15px/1.4 system-ui,sans-serif}'+
 '#i100Ov::-webkit-scrollbar{display:none}#i100Ov.rcL{--ink:#2b2119;--soft:rgba(255,255,255,.8)}#i100Ov.ixBarOn{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 112px)}'+
 O+'*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}'+O+'[hidden]{display:none!important}'+ // bosilganda brauzer doskani ko'k rang bilan qoplamasin
 O+'.i100Row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 10px;margin:0 auto 8px;max-width:560px}'+O+'.i100Head b{font-size:17px}'+O+'.ixEye{margin-left:auto;display:flex;align-items:center;gap:5px;font-weight:700}'+O+'.ixEye svg{width:18px;height:18px}'+
 O+'#ixPC{width:min(94vw,var(--bs));height:30px;margin:0 auto 6px;display:flex;align-items:center;justify-content:flex-end;position:relative}'+O+'#ixPC[data-empty]{visibility:hidden}'+O+'#ixPC .sv{all:unset;display:flex;align-items:center;gap:6px;padding:2px 10px;border-radius:99px;background:var(--soft);cursor:pointer;color:var(--ink)}'+O+'#ixPC .sv b{display:flex;align-items:center;gap:4px;font-size:14px}'+O+'#ixPC .sv svg{width:18px;height:18px}'+O+'#ixPC .avs{display:flex;padding-left:8px}'+O+'#ixPC .avs:empty{display:none}'+O+'#ixPC .a{width:24px;height:24px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font:700 12px system-ui,sans-serif}'+O+'#ixPC .avs .a{margin-left:-8px;border:2px solid #fff}'+
 O+'#ixPC .ls{position:absolute;right:0;top:34px;z-index:30;min-width:190px;max-width:80vw;max-height:260px;overflow:auto;background:#211f47;color:#fff;border-radius:12px;padding:10px 12px;box-shadow:0 10px 30px #0008}'+O+'#ixPC h4{margin:0 0 6px;font-size:14px}'+O+'#ixPC .ls div{display:flex;align-items:center;gap:8px;padding:4px 0;overflow:hidden;white-space:nowrap}'+
 O+'.i100Btn{border:0;border-radius:11px;background:#3a3150;color:#fff;min-height:42px;padding:6px 10px;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer}'+
 O+'.i100Btn:disabled{opacity:.4;cursor:default}'+O+'.i100Btn.on{background:#7b52d6}'+O+'.i100Btn:focus-visible{outline:3px solid #b9aaff;outline-offset:1px}'+
 O+'.i100Eq>.i100Btn{flex:1 1 0;min-width:0}'+
 O+'.rcPc,'+O+'#ixH2H{width:min(94vw,var(--bs))!important;margin-left:auto;margin-right:auto}'+
 O+'.i100Board{position:relative;width:var(--bs);margin:0 auto;aspect-ratio:1;background:conic-gradient(var(--d) 25%,var(--l) 0 50%,var(--d) 0 75%,var(--l) 0) 0 0/20% 20%;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden;cursor:pointer}'+
 O+'.i100Board>*{position:absolute;left:0;top:0;width:10%;height:10%;margin:0}'+
 O+'.i100Sq{padding:0;border:0;background:none;cursor:pointer;outline:0}'+O+'.i100Sq:focus-visible{outline:3px solid #6c5bbd;outline-offset:-3px}'+
 O+'.i100M{pointer-events:none}'+O+'.i100Last{background:rgba(226,190,40,.62)}#i100Ov.ixGul .i100Board{background:url(/fon/gul-100.webp) center/100% 100%}#i100Ov.ixGul .i100Last{background:rgba(155,199,0,.42)}'+O+'.i100Sel{background:rgba(20,85,30,.55)}'+O+'.i100Must{box-shadow:inset 0 0 0 2px rgba(20,85,30,.6)}'+
 O+'.i100Target{background:radial-gradient(rgba(20,85,30,.6) 21%,transparent 23%)}'+
 O+'.i100No{font:600 clamp(8px,2.3vw,12px)/1 system-ui;padding:3px;color:var(--l)}'+
 O+'.i100P{pointer-events:none;background:center/contain no-repeat;transition:transform '+STEP+'ms ease,opacity .19s;z-index:2}'+
 O+'.i100P.w{background-image:url("'+im+'w")}'+O+'.i100P.b{background-image:url("'+im+'b")}'+O+'.i100P.w.k{background-image:url("'+im+'wk")}'+O+'.i100P.b.k{background-image:url("'+im+'bk")}'+
 F+'{background-image:none!important;filter:none!important}'+F+'::before{content:"";position:absolute;inset:9%;border-radius:50%;background:#f4f4f4;border:2px solid #bbb}'+F+'.b::before{background:#222;border-color:#555}'+F+'.k::after{content:"♛";position:absolute;inset:0;display:grid;place-items:center;color:#c9962b;font-size:clamp(16px,5vw,30px)}'+
 O+'.i100P.i100Drag{transition:none;z-index:5;scale:1.25}'+O+'.i100P.i100Gh{opacity:.35}'+
 O+'.i100Moves{display:flex;gap:2px;overflow-x:auto;height:38px;align-items:center;padding:0 10px;margin:0 auto;max-width:560px;background:var(--soft);scrollbar-width:none;position:relative}'+O+'.i100Moves::-webkit-scrollbar{display:none}'+
 O+'.i100Moves .i100Btn{min-height:30px;padding:0 7px;background:none;color:inherit;flex:none;font-weight:500}'+O+'.i100Moves .i100Btn.on{background:#7b52d6;color:#fff}'+O+'.i100Moves em{font-style:normal;opacity:.7;font-size:13px;flex:none;padding-left:6px}'+
 O+'.i100Note{padding:8px 10px;margin:0 auto;max-width:560px;min-height:38px;display:flex;gap:8px;flex-wrap:wrap}'+O+'.i100Err{display:block;padding:4px 10px;text-align:center;color:#ff9c8f;font-weight:600}'+O+'.i100Err:empty{display:none}#i100Ov.rcL .i100Err{color:#b3261e}'+
 O+'.i100Nav svg{display:block;margin:auto;width:20px;height:20px;fill:currentColor}'+
 O+'.i100LiveCard{display:block;width:calc(100% - 20px);max-width:540px;text-align:left;margin:6px auto}'+
 O+'#ixDraw{background:#1c2733;color:#fff;padding:10px 12px;text-align:center}'+O+'#ixDraw button{border:0;border-radius:10px;padding:10px 16px;margin:6px 4px 0;font:700 14px system-ui,sans-serif;color:#fff;background:#5c9a2e}'+O+'#ixDraw button+button{background:#3a425a}'+
 O+'#ixBar{color:#fff}'+O+'#ixMenu{position:fixed;inset:0;z-index:10001;background:rgba(0,0,0,.55)}'+O+'#ixMenuBox{position:absolute;top:0;right:0;bottom:0;width:min(82vw,340px);background:#262421;color:#fff;overflow:auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px 24px;font-size:16px}'+
 O+'#ixTabs{display:flex;gap:6px;overflow-x:auto;padding:4px;margin-bottom:8px;background:rgba(0,0,0,.25);border-radius:99px;scrollbar-width:none}'+O+'#ixWords{display:flex;flex-wrap:wrap;gap:6px;max-height:150px;overflow-y:auto}';
 document.head.appendChild(s);}
function online(){return mode==='online'||mode==='watch';}
function cur(){return H[at];}
function last(){return H[H.length-1];}
function atEnd(){return at===H.length-1;}
function busyGame(){return !!(remote&&!remote.result&&remote.side);}
function canMove(){var s=last();return !!s&&atEnd()&&!s.result&&!pending&&mode!=='watch'&&(mode!=='scan'||s.turn===R.W)&&(!online()||(!!remote&&remote.side===s.turn));}
function choices(){var s=cur();if(!canMove())return [];return R.legal(s.board,s.turn).filter(function(m){return sel.every(function(x,i){return m.path[i]===x;});});}
function flipped(){return (online()&&!!remote&&remote.side===2)!==turned;}
function rc(n){var a=R.rc(n);return flipped()?[9-a[0],9-a[1]]:a;}
function put(e,n){var a=rc(n);e.style.transform='translate('+a[1]*100+'%,'+a[0]*100+'%)';}
function dress(e,p){e.className='i100P '+(p===1||p===3?'w':'b')+(p>2?' k':'');}
// ---------- donalar
function build(){run++;anim=0;drag=null;U.board.querySelectorAll('.i100P').forEach(function(e){e.remove();});els={};
 for(var i=1;i<=50;i++)put(U.sq[i],i);
 var s=cur();if(!s)return;s.board.forEach(function(p,n){if(!p)return;var e=el('span');dress(e,p);e.dataset.n=n;put(e,n);U.board.appendChild(e);els[n]=e;});}
// H ga yangi holat qo'shildi: donani yo'l bo'ylab yurgizadi. done — foydalanuvchi o'zi bosib o'tgan qismi.
function slide(done){var s=last(),m=s.last,e=els[m.from],id=++run,i=done;anim=1;delete els[m.from];els[m.to]=e;e.dataset.n=m.to;
 function ghost(k){var g=els[m.captures[k]];if(g)g.classList.add('i100Gh');}
 for(var k=0;k<done-1;k++)ghost(k);
 (function next(){if(id!==run)return;
  if(i>done)ghost(i-2);
  if(i<m.path.length){put(e,m.path[i]);i++;setTimeout(next,STEP);return;}
  m.captures.forEach(function(n){if(els[n])els[n].remove();delete els[n];});dress(e,s.board[m.to]);anim=0;})();}
function advance(s,done){if(anim||!atEnd()){at=H.length-1;build();done=1;}
 H.push(s);at=H.length-1;sel=[];oppAt=Date.now();
 if(els[s.last.from])slide(done||1);else build();
 sound(s.last);}
function mark(n,c,t){var e=el('span','i100M '+c,t);put(e,n);U.board.insertBefore(e,U.board.firstChild);}
function marks(){U.board.querySelectorAll('.i100M').forEach(function(e){e.remove();});var s=cur(),o=choices(),seen={};
 for(var n=1;n<=50;n++){var a=rc(n),edge=a[0]===0||a[0]===9||a[1]===0||a[1]===9;if(num===1||(num===0&&edge))mark(n,'i100No',String(n));}
 if(sel.length){o.forEach(function(m){var x=m.path[sel.length];if(x&&!seen[x]){seen[x]=1;mark(x,'i100Target');}});sel.forEach(function(x){mark(x,'i100Sel');});}
 else{if(o.length&&o[0].captures.length)o.forEach(function(m){if(!seen[m.from]){seen[m.from]=1;mark(m.from,'i100Must');}});
  if(s.last){mark(s.last.from,'i100Last');mark(s.last.to,'i100Last');}}}
// ---------- yurish
function commit(path,done){
 if(online()){sent={path:path,done:done};pending=send({type:'i100Move',id:remote.id,ply:remote.ply,path:path})?Date.now():0;
  if(!pending){msg='Ulanish yo‘q.';sel=[];sent=null;build();}
  else{msg='';put(els[path[0]],path[path.length-1]);sel=[];}
  ui();return;}
 var s=R.play(last(),path);msg='';advance(s,done);if(mode==='scan'&&!s.result)askScan();ui();}
function key(m){return m.captures.slice().sort().join();}
function same(v){return v.length&&v.every(function(m){return key(m)===key(v[0]);});}
function tap(n){var o=choices(),i=sel.length,v=o.filter(function(m){return m.path[i]===n;});
 if(!v.length){ // oxirgi katakni bosish ham yetadi — olinadigan donalar bir xil bo'lsa
  v=o.filter(function(m){return m.to===n;});if(!same(v))return false;commit(v[0].path,i);return true;}
 var full=v.filter(function(m){return m.path.length===i+1;})[0];put(els[sel[0]],n);
 if(full){commit(full.path,i+1);return true;}
 sel.push(n);var g=els[v[0].captures[i-1]];if(g)g.classList.add('i100Gh');marks();return true;}
function pick(n){if(anim)build();if(!n||!canMove())return false;
 if(sel.length&&n!==sel[0]&&tap(n))return false;
 if(sel.length>1)return n===sel[sel.length-1];
 var was=sel[0]===n,s=cur(),L=R.legal(s.board,s.turn);sel=L.some(function(m){return m.from===n;})?[n]:[];
 if(!sel.length&&P.tapTo!==false&&!s.board[n]){var v=L.filter(function(m){return m.to===n;});if(same(v)&&v.every(function(m){return m.from===v[0].from;})){commit(v[0].path,1);return false;}}
 marks();return sel.length?(was?'again':true):false;}
function hit(ev){var b=U.board.getBoundingClientRect(),c=Math.floor((ev.clientX-b.left)/b.width*10),r=Math.floor((ev.clientY-b.top)/b.height*10);if(flipped()){r=9-r;c=9-c;}return R.sq(r,c);}
function down(ev){if(ev.button||drag)return;var n=hit(ev),p=pick(n);if(!p)return;
 drag={n:n,x:ev.clientX,y:ev.clientY,again:p==='again',e:els[sel[0]],id:ev.pointerId};try{U.board.setPointerCapture(ev.pointerId);}catch(e){}}
function moved(ev){if(!drag||ev.pointerId!==drag.id||P.drag===false)return;if(!drag.go&&Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)<6)return;
 var b=U.board.getBoundingClientRect(),w=b.width/10;drag.go=true;drag.e.classList.add('i100Drag');drag.e.style.transform='translate('+(ev.clientX-b.left-w/2)+'px,'+(ev.clientY-b.top-w/2)+'px)';}
function up(ev){if(!drag||ev.pointerId!==drag.id)return;var d=drag;drag=null;d.e.classList.remove('i100Drag');
 if(d.go){var n=hit(ev);if(ev.type==='pointercancel'||!n||n===d.n||!canMove()||!tap(n))put(d.e,d.n);return;}
 if(sel.length!==1)return;
 if(d.again){sel=[];marks();}
 else if(P.tapOne){var v=choices();if(v.length===1)commit(v[0].path,1);}}
function askScan(){var s=last();pending=Date.now();msg='Scan o‘ylayapti…';if(!send({type:'i100Bot',position:R.hubPosition(s.board,s.turn),path:s.last&&s.last.path})){pending=0;msg='Scan ulanishi yo‘q.';}}
// ---------- sozlamalar (64 katak bilan umumiy)
function save(){try{localStorage.setItem('rc_menu_v1',JSON.stringify(P));}catch(e){}if(window.spSkin&&window.spSkin.refresh)window.spSkin.refresh();}
function apply(){if(!ov)return;var B=K.BOARDS[P.board]||K.BOARDS[0];if(B[3]&&window.rcIsPremium&&!window.rcIsPremium())B=K.BOARDS[0];
 ov.style.setProperty('--l',B[4]||B[1]);ov.style.setProperty('--d',B[5]||B[2]);ov.classList.toggle('ixFlat',!!P.flat);ov.classList.toggle('ixGul',!!B[6]);
 ov.style.background=P.night?'radial-gradient(circle at 30% 10%,#10162b 0,#0a0e1d 55%,#05070f 100%)':'';menu.bg();
 if(P.chat===false)chatOpen=false;if(H.length)ui();}
function openMenu(){menu.build();U.menu.hidden=false;}
function menuExtra(){return '<div style="margin:16px 0 8px">Katak raqamlari</div><div style="display:flex;gap:8px">'+NUMS.map(function(x,i){return '<button type="button" data-num="'+i+'" class="i100Btn'+(i===num?' on':'')+'" style="flex:1">'+x+'</button>';}).join('')+'</div><button type="button" id="ixFlip" class="i100Btn" style="width:100%;margin-top:12px">Doskani aylantirish</button>';}
function menuWire(box){box.querySelectorAll('[data-num]').forEach(function(b){b.onclick=function(){num=+b.dataset.num;try{localStorage.setItem('i100Num2',num);}catch(e){}ui();menu.build();};});
 box.querySelector('#ixFlip').onclick=function(){flip();U.menu.hidden=true;};}
function flip(){turned=!turned;sel=[];build();ui();}
// ---------- oyna
function fresh(m){mode=m;remote=null;watch=null;pending=0;sent=null;msg='';sel=[];H=m==='online'||m==='watch'?[]:[R.create()];at=0;resetChat();panel.reset();
 if(m==='scan'&&!send({type:'i100BotStart'}))msg='Ulanish yo‘q.';build();ui();}
function resetChat(){chat=[];cv=-1;unread=0;chatOpen=false;endAt=0;low={};U.msgs.textContent='';}
function tab(m){if(busyGame())return;fresh(m);if(m==='online'){send({type:'i100Sync'});send({type:'i100Live'});}}
function go(i){if(i<0||i>=H.length||i===at)return;at=i;sel=[];build();if(pending&&sent&&atEnd())put(els[sent.path[0]],sent.path[sent.path.length-1]);ui();}
function card(){var r=el('div','rcPc'),o={row:r,av:el('span','av'),nm:el('b'),sm:el('small'),ck:el('span','ck')},d=el('div','nm');d.appendChild(o.nm);d.appendChild(o.sm);r.appendChild(o.av);r.appendChild(d);r.appendChild(o.ck);return o;}
function skeleton(){U={tabs:{}};
 var h=U.head=el('div','i100Row i100Head');U.title=h.appendChild(el('b'));U.eye=h.appendChild(el('span','ixEye'));U.eye.innerHTML=K.ICO.eye+'<span></span>';var x=button('✕',close);x.setAttribute('aria-label','Yopish');h.appendChild(x);ov.appendChild(h);
 var t=U.tabRow=el('div','i100Row i100Eq');U.tabs.local=t.appendChild(button('Mashq',function(){tab('local');}));if(scan)U.tabs.scan=t.appendChild(button('Scan',function(){tab('scan');}));if(window.SP100_ONLINE)U.tabs.online=t.appendChild(button('Onlayn',function(){tab('online');}));ov.appendChild(t);
 U.game=el('div');U.top=card();U.bot=card();U.board=el('div','i100Board');U.sq=[];
 for(var i=1;i<=50;i++){var b=el('button','i100Sq');b.type='button';b.setAttribute('aria-label','Katak '+i);b.onclick=(function(n){return function(ev){if(ev.detail===0)pick(n);};})(i);U.sq[i]=b;U.board.appendChild(b);}
 U.board.onpointerdown=down;U.board.onpointermove=moved;U.board.onpointerup=U.board.onpointercancel=up;U.board.oncontextmenu=function(){return false;};
 U.h2h=el('div');U.h2h.id='ixH2H';U.h2h.innerHTML='<span class="t">O‘zaro hisob</span><span class="s"><span></span><b></b><span data-noi18n="1"></span></span>';
 U.pc=el('div');U.pc.id='ixPC';var sv=el('button','sv');sv.type='button';U.avs=sv.appendChild(el('span','avs'));var pb=sv.appendChild(el('b'));pb.innerHTML=K.ICO.eye+'<span></span>';U.pcN=pb.lastChild;U.pcL=el('div','ls');U.pcL.hidden=true;sv.onclick=function(){U.pcL.hidden=!U.pcL.hidden;};U.pc.appendChild(sv);U.pc.appendChild(U.pcL);
 [U.pc,U.top.row,U.board,U.bot.row,U.h2h].forEach(function(e){U.game.appendChild(e);});ov.appendChild(U.game);
 U.msg=el('span','i100Err');U.msg.setAttribute('role','status');ov.appendChild(U.msg);
 // yurishlar lentasi: mashq, tomosha va o'yin tugagach
 var side=U.side=el('div');ov.appendChild(side);U.moves=el('div','i100Moves');U.moves.setAttribute('data-noi18n','1');side.appendChild(U.moves);
 U.note=el('div','i100Note');U.st=U.note.appendChild(el('span'));U.cap=U.note.appendChild(el('span'));side.appendChild(U.note);
 var nav=el('div','i100Row i100Eq i100Nav');U.nav=[['Boshiga','M5 5h2v14H5zM19 5v14L8 12z',function(){go(0);}],['Oldingi','M17 5v14L7 12z',function(){go(at-1);}],['Keyingi','M7 5v14l10-7z',function(){go(at+1);}],['Oxiriga','M17 5h2v14h-2zM5 5v14l11-7z',function(){go(H.length-1);}]].map(function(a){var b=button('',a[2]);b.setAttribute('aria-label',a[0]);b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+a[1]+'"/></svg>';nav.appendChild(b);return b;});side.appendChild(nav);
 var a=U.act=el('div','i100Row i100Eq');U.fresh=a.appendChild(button('Yangi o‘yin',function(){fresh(mode);}));U.back=a.appendChild(button('Orqaga',function(){tab('online');}));U.retry=a.appendChild(button('Scan yurishi',function(){askScan();ui();}));U.flip=a.appendChild(button('Aylantirish',flip));U.menuB=a.appendChild(button('Menu',openMenu));side.appendChild(a);
 U.lobby=el('div');ov.appendChild(U.lobby);
 U.draw=el('div');U.draw.id='ixDraw';U.drawT=U.draw.appendChild(el('div'));var yes=el('button','','Qabul qilish'),no=el('button','','Rad etish');yes.onclick=function(){act('i100DrawAccept');};no.onclick=function(){act('i100DrawDecline');};U.drawB=U.draw.appendChild(el('div'));U.drawB.appendChild(yes);U.drawB.appendChild(no);ov.appendChild(U.draw);
 // pastki 4 tugma
 U.bar=el('div');U.bar.id='ixBar';U.bar.innerHTML='<button type="button" data-bb="chat"><i>'+K.ICO.chat+'</i><span>Chat</span><span class="bd" hidden></span></button><button type="button" data-bb="res"><i></i><span></span></button><button type="button" data-bb="draw"><i></i><span></span></button><button type="button" data-bb="menu"><i>'+K.ICO.menu+'</i><span>Menu</span></button>';U.bar.onclick=barTap;ov.appendChild(U.bar);
 // chat
 U.chatBd=el('div');U.chatBd.id='ixChatBd';U.chatBd.onclick=toggleChat;ov.appendChild(U.chatBd);
 U.chat=el('div');U.chat.id='ixChat';U.chat.innerHTML='<div class="rcCH"><b>'+K.ICO.chat+'Chat</b><button type="button" id="ixCX" aria-label="Yopish">✕</button></div><div id="ixMsgs" data-noi18n="1"></div><div id="ixQuick"><div id="ixTabs"></div><div id="ixWords"></div></div><div id="ixCIn"><input id="ixInput" maxlength="200" placeholder="Xabar yozing…"><button type="button" id="ixSend" aria-label="Yuborish">➤</button></div>';ov.appendChild(U.chat);
 U.msgs=U.chat.querySelector('#ixMsgs');U.chat.querySelector('#ixCX').onclick=toggleChat;var inp=U.chat.querySelector('#ixInput');
 function say(){var v=inp.value.trim();if(v&&act('i100Chat',{text:v}))inp.value='';}
 U.chat.querySelector('#ixSend').onclick=say;inp.onkeydown=function(e){e.stopPropagation();if(e.key==='Enter'){e.preventDefault();say();}};
 var tabs=U.chat.querySelector('#ixTabs'),words=U.chat.querySelector('#ixWords');
 function cat(i){words.textContent='';[].forEach.call(tabs.children,function(b,k){b.classList.toggle('on',k===i);});K.CATS[i][2].forEach(function(p){var b=el('button','rcQp',p);b.type='button';b.onclick=function(){act('i100Chat',{text:p});};words.appendChild(b);});}
 K.CATS.forEach(function(c,i){var b=el('button','rcQc',c[0]+' '+c[1]);b.type='button';b.onclick=function(){cat(i);};tabs.appendChild(b);});cat(0);
 U.menu=el('div');U.menu.id='ixMenu';U.menu.hidden=true;U.menu.innerHTML='<div id="ixMenuBox"></div>';U.menu.onclick=function(e){if(e.target===U.menu)U.menu.hidden=true;};ov.appendChild(U.menu);}
function toggleChat(){chatOpen=!chatOpen;if(chatOpen)unread=0;bar();if(chatOpen)U.msgs.scrollTop=U.msgs.scrollHeight;}
function drawChat(){U.msgs.textContent='';chat.forEach(addMsg);U.msgs.scrollTop=U.msgs.scrollHeight;}
function addMsg(m){if(m.uid&&window.lbFriendState&&window.lbFriendState(m.uid)==='blocked')return;
 var row=el('div'),who=el('b','',(m.side===1?'⚪ ':m.side===2?'⚫ ':'👁 ')+(m.prem?'👑 ':'')+m.name+': ');who.style.color=m.prem?'#ffd54a':m.side?'#e3b746':'#8aa';row.appendChild(who);row.appendChild(el('span','',m.text));
 if(adm){var d=el('span','',' 🗑');d.style.cssText='cursor:pointer;opacity:.7';d.onclick=function(){act('i100ChatDel',{mid:m.id});};row.appendChild(d);}
 U.msgs.appendChild(row);}
function barTap(e){var b=e.target.closest('[data-bb]');if(!b||!remote)return;var k=b.dataset.bb,off=b.classList.contains('off');
 if(k==='chat')toggleChat();else if(k==='menu')openMenu();
 else if(!remote.side){if(k==='res')flip();else share();}
 else if(k==='res'){if(!off&&confirm('Taslim bo‘lasizmi?'))act('i100Resign');}
 else if(!off)act('i100DrawOffer');
 else if(busyGame())alert(remote.draw===remote.side?'Durang taklif qilindi — raqib javobi kutilmoqda':remote.draw?'Raqib durang taklif qilmoqda — javob bering':remote.ply<20?'Durang taklif qilish uchun har tomondan kamida 10 yurish kerak':'Durang taklifini keyingi yurishdan so‘ng qayta yuboring');}
function share(){var u='https://t.me/DraughtsPRObot/play?startapp=i100_'+remote.link,t='100 katakli shashka: '+remote.names[1]+' — '+remote.names[2],W=window.Telegram&&Telegram.WebApp;
 if(W&&W.initData&&W.openTelegramLink){W.openTelegramLink('https://t.me/share/url?url='+encodeURIComponent(u)+'&text='+encodeURIComponent(t));return;}
 if(navigator.share){navigator.share({title:'ShashkaPRO',text:t,url:u}).catch(function(){});return;}
 try{navigator.clipboard.writeText(u).then(function(){msg='Havola nusxalandi';ui();});}catch(e){}}
function bar(){var on=online()&&!!remote&&(mode==='watch'||!remote.result);U.bar.hidden=!on;ov.classList.toggle('ixBarOn',on);
 var c=!!remote&&online()&&P.chat!==false;if(!c)chatOpen=false;U.chat.hidden=U.chatBd.hidden=!chatOpen;if(!on)return;
 var b=U.bar.children,sp=!remote.side;b[0].hidden=!c;
 if(U.bar._sp!==sp){U.bar._sp=sp;b[1].firstChild.innerHTML=sp?K.ICO.flip:K.ICO.flag;b[1].lastChild.textContent=sp?'Burish':'Taslim';b[2].firstChild.innerHTML=sp?K.ICO.share:K.ICO.hand;b[2].lastChild.textContent=sp?'Ulashish':'Durang';}
 b[1].classList.toggle('off',!sp&&!busyGame());b[2].classList.toggle('off',!sp&&!remote.canDraw);
 var d=b[0].querySelector('.bd');d.hidden=!unread;d.textContent=unread>9?'9+':String(unread);}
function who(o,side){var s=cur(),r=online()&&remote,c=COL[side],nm=r&&r.names[side],i=r&&r.info&&r.info[side],dot=side===1?'⚪ ':'⚫ ';
 var name=nm||(mode==='scan'?(side===2?'Scan':'Siz'):side===1?'Oqlar':'Qoralar'),n=s.board.filter(function(p){return p===side||p===side+2;}).length,E=r&&r.result&&r.eloD;
 var sig=JSON.stringify([r&&r.id,name,i,r&&r.on&&r.on[side],E,r?0:n,r&&r.side]);
 if(o.sig!==sig){o.sig=sig;
  var av=el(i&&i.av?'img':'span','av');if(i&&i.av){av.src='/api/av/'+encodeURIComponent(i.uid);av.alt='';av.onerror=function(){var l=el('span','av',(Array.from(name)[0]||'?').toUpperCase());av.replaceWith(l);o.av=l;};}else av.textContent=(Array.from(name)[0]||'?').toUpperCase();
  o.av.replaceWith(av);o.av=av;
  if(nm)o.nm.setAttribute('data-noi18n','1');else o.nm.removeAttribute('data-noi18n');o.nm.textContent='';o.nm.appendChild(el('span','',dot));o.nm.appendChild(el('span','',name));if(r&&r.side===side)o.nm.appendChild(el('span','',' (siz)'));
  o.sm.textContent='';
  if(r){var on=!!(r.on&&r.on[side]),st=el('i','',on?'Onlayn':'Oflayn');st.style.color=on?'#7fc25a':'#e0705a';o.sm.appendChild(st);
   if(i){var d=E?E[c]:null;o.sm.appendChild(el('span','',' ('+(E?(side===1?E.we:E.be):i.elo)+((E?(side===1?E.wp:E.bp):i.prov)?'?':'')));if(E){var x=el('i','',(d>0?' +':d<0?' −':' ±')+Math.abs(d));x.style.color=d>0?'#43a047':d<0?'#e53935':'#9e9e9e';o.sm.appendChild(x);}o.sm.appendChild(el('span','',')'));}}
  else o.sm.appendChild(el('span','',n+' dona'));}
 o.ck.hidden=!r;o.ck.dataset.side=side;if(r)tick(o.ck);}
function left(side){return remote.clock[side]-(remote.turn===side&&!remote.result?Math.max(0,Date.now()-received-(remote.grace||0)):0);}
function tick(e){var side=+e.dataset.side,ms=left(side),a=remote.turn===side&&!remote.result,lt=ov.classList.contains('rcL'),s=e.style;txt(e,time(ms));
 s.background=a?(ms<10000?'rgba(224,74,58,.22)':'rgba(129,182,76,.2)'):(lt?'#f3ede4':'rgba(0,0,0,.25)');s.borderColor=a?(ms<10000?'#e04a3a':'#81b64c'):(lt?'rgba(0,0,0,.12)':'rgba(255,255,255,.16)');s.color=a?(lt?'#2b2119':'#fff'):(lt?'#3a2a1d':'#bfb3a2');}
function hisob(low){var h=remote&&remote.h2h;U.h2h.hidden=!(online()&&h&&h.n);if(U.h2h.hidden)return;var f=function(x){return String(Math.round(x*2)/2);},s=U.h2h.querySelector('.s').children;
 txt(s[0],remote.side===low?'Siz':remote.names[low]);txt(s[1],f(h[COL[low]])+' : '+f(h[COL[3-low]]));txt(s[2],remote.names[3-low]);}
function moves(){var sig=(remote&&remote.id)+'|'+H.length+'|'+at+'|'+(last().ply);if(U.moves._s===sig)return;U.moves._s=sig;var box=U.moves,f=document.createDocumentFragment();H.forEach(function(s,i){if(!i||!s.last)return;var p=s.ply;if(p%2||i===1)f.appendChild(el('em','',Math.ceil(p/2)+(p%2?'.':'…')));
  f.appendChild(button(s.last.from+(s.last.captures.length?'x':'-')+s.last.to,function(){go(i);},i===at?'on':''));});
 box.replaceChildren(f);var a=box.querySelector('.on');if(a)box.scrollLeft=a.offsetLeft-box.clientWidth/2;}
function look(id){fresh('watch');watch=id;send({type:'i100Watch',id:id});}
function lobby(){var f=document.createDocumentFragment(),row=el('div','i100Row');row.appendChild(el('span','','Vaqt: '+tc));row.appendChild(button(queued?'Bekor qilish':'Raqib qidirish',function(){if(queued)cancel();else if(window.sp100Quick)window.sp100Quick(tc);else if(!send({type:'i100Queue',tc:tc}))msg='Ulanish yo‘q.';ui();}));f.appendChild(row);
 f.appendChild(el('div','i100Note',queued?'Raqib qidirilmoqda…':'Hozircha raqib tanlanmagan.'));var t=el('div','i100Row');t.appendChild(el('b','','Jonli 100 katakli stollar'));t.appendChild(button('Yangilash',function(){send({type:'i100Live'});}));f.appendChild(t);
 live.forEach(function(x){f.appendChild(button((x.names[1]||'Oqlar')+' — '+(x.names[2]||'Qoralar')+' · '+x.tc,function(){look(x.id);},'i100LiveCard'));});U.lobby.replaceChildren(f);}
// natija oynasi (rcui.js) uchun xona holati 64 katakdagi nomlar bilan
function roomState(){var r=mode==='online'&&remote,x=r&&r.result;if(!r||!r.side||!x||Date.now()-endAt<900)return {};
 return {rmOk:true,finished:true,white:r.names[1],black:r.names[2],color:COL[r.side],moves:{length:r.ply},winner:x.winner?COL[x.winner]:'draw',reason:{time:'timeout'}[x.reason]||x.reason,tc:r.tc,wInfo:r.info[1],bInfo:r.info[2],eloD:r.eloD,unrated:!r.eloD,h2h:r.h2h,rematch:r.rematch==='done'?'done':COL[r.rematch]||null};}
function fit(){if(!ov)return;var w=ov.clientWidth,big=w>=900,full=Math.min(w,big?900:560),v=ov.clientHeight,play=!U.bar.hidden,used=8;
 [U.head,U.tabRow,U.pc,U.top.row,U.bot.row,U.h2h].concat(play&&!U.side.hidden?[]:big?[U.side]:[]).forEach(function(e){if(e.getClientRects().length)used+=e.offsetHeight+12;});if(play)used+=U.bar.offsetHeight;
 var s=play||big?Math.max(220,Math.min(full,v-used)):full;ov.style.setProperty('--bs',Math.floor(s)+'px');}
// o'yin paytida tomoshabinlar (64 katakdagidek): soni, bosilsa ismlari
function eyes(on){var n=remote&&remote.eyes||0,L=remote&&remote.specs||[],k=on+':'+n+':'+L.map(function(x){return x.u;}).join();U.pc.hidden=!on;U.pc.toggleAttribute('data-empty',!n);if(!n)U.pcL.hidden=true;if(U.pc._k===k)return;U.pc._k=k;txt(U.pcN,String(n));
 function av(x){var e=el('span','a');e.style.background='#6c5bbd';if(x.av)e.style.background='url(/api/av/'+encodeURIComponent(x.u)+') center/cover';else e.textContent=Array.from(x.n)[0]||'?';return e;}
 U.avs.replaceChildren.apply(U.avs,L.slice(0,3).map(av));var h=el('h4');h.appendChild(el('span','','Tomoshabinlar'));h.appendChild(el('span','',' · '+n));
 U.pcL.replaceChildren.apply(U.pcL,[h].concat(L.map(function(x){var d=el('div');d.setAttribute('data-noi18n','1');d.appendChild(av(x));d.appendChild(el('span','',x.n));return d;})));}
function ui(){if(!ov)return;var s=cur(),end=s&&last().result,playing=busyGame();
 Object.keys(U.tabs).forEach(function(k){U.tabs[k].classList.toggle('on',mode===k);});
 U.head.hidden=playing;eyes(playing);U.tabRow.hidden=!!remote||mode==='watch';txt(U.title,mode==='watch'?'Jonli tomosha':'100 katakli shashka');U.eye.hidden=!(remote&&remote.eyes);txt(U.eye.lastChild,String(remote&&remote.eyes||''));
 U.game.hidden=!s;U.side.hidden=!s||playing;U.lobby.hidden=!!s||mode==='watch';U.draw.hidden=!(s&&playing&&remote.draw);bar();txt(U.msg,msg);if(!s){if(mode!=='watch')lobby();panel();return;}
 var low=flipped()?2:1;who(U.top,3-low);who(U.bot,low);hisob(low);marks();
 if(!U.draw.hidden){var mine=remote.draw===remote.side;txt(U.drawT,mine?'Durang taklif qildingiz. Raqib javobi kutilmoqda…':'Raqib durang taklif qilmoqda');U.drawB.hidden=mine;}
 if(!U.side.hidden){moves();var o=sel.length?[]:choices();
  txt(U.st,end&&atEnd()?(end.reason==='abort'?'O‘yin bekor qilindi':end.winner===0?'Durang':end.winner===1?'Oqlar g‘olib':'Qoralar g‘olib'):!atEnd()?'O‘tgan holat':s.turn===1?'Oqlar yuradi':'Qoralar yuradi');
  txt(U.cap,o.length&&o[0].captures.length?o[0].captures.length+' ta olish majburiy':'');
  U.nav[0].disabled=U.nav[1].disabled=!at;U.nav[2].disabled=U.nav[3].disabled=atEnd();
  U.fresh.hidden=online();U.back.hidden=!online();U.flip.hidden=U.menuB.hidden=mode==='watch';U.retry.hidden=!(mode==='scan'&&last().turn===R.B&&!end&&!pending);}
 panel();fit();}
function cancel(){if(queued){if(window.sp100CancelQuick)window.sp100CancelQuick();else send({type:'i100Cancel'});}queued=false;}
function keys(e){if(/INPUT|TEXTAREA/.test(e.target.tagName))return;if(U.side.hidden)return;if(e.key==='ArrowLeft')go(at-1);else if(e.key==='ArrowRight')go(at+1);}
function close(){run++;if(timer)clearInterval(timer);timer=null;document.removeEventListener('keydown',keys);removeEventListener('resize',fit);if(panel)panel.reset();if(ov)ov.remove();ov=null;U={};sel=[];drag=null;}
function sync(){if(!ov)return;var now=Date.now();
 if(online()&&now-syncAt>=2500){syncAt=now;if(mode==='watch'&&watch){if(!remote||!remote.result||now-endAt<120000)send({type:'i100Watch',id:watch,cv:cv});}else if(remote){if(!remote.result||now-endAt<60000)send({type:'i100Sync',id:remote.id,cv:cv});}else send({type:'i100Sync'});}
 if(!remote||!H.length)return;
 if(remote.result){if(now-endAt<3000)panel();return;}
 tick(U.top.ck);tick(U.bot.ck);
 if(remote.side&&remote.turn===remote.side){var ms=left(remote.side),sec=Math.ceil(ms/1000);if(ms>0&&ms<=10000&&!low.f){low.f=1;play('low');}if(ms>12000)low.f=0;if(ms>0&&ms<=5000&&sec!==low.s){low.s=sec;play('tick');}}
 // avtohod: bitta yurish qolganda o'zi yuradi
 if(P.auto&&!sel.length&&!drag&&!anim&&canMove()&&now-oppAt>550){var o=choices();if(o.length===1)commit(o[0].path,1);}}
window.sp100Busy=function(){return !!ov&&busyGame();};
window.sp100Watch=function(id){if(!ov)window.sp100Open();if(!busyGame())look(id);};
window.sp100Msg=function(m){if(!ov)return;
 if(m.type==='i100State'){if(m.start&&!busyGame()){mode='online';watch=null;remote=null;}if(mode==='watch'&&watch!==m.id)return;if(mode!=='watch'&&!m.side)return;
  var old=remote;if(m.result&&!m.start&&mode!=='watch'&&!(old&&old.id===m.id))return; // eski tugagan o'yin xabari
  if(m.side&&mode!=='online'&&mode!=='watch'){mode='online';watch=null;old=null;}
  if(!old||old.id!==m.id){resetChat();panel.reset();U.menu.hidden=true;}
  remote=m;received=Date.now();if(m.result&&!endAt)endAt=received;
  if(m.chat){chat=m.chat;cv=m.cv;adm=!!m.adm;drawChat();}
  if(old&&old.id===m.id&&old.ply===m.ply&&H.length){
   if(!!old.result!==!!m.result){H[H.length-1]=m;pending=0;sent=null;sel=[];at=H.length-1;build();play('end');}
   else if(pending&&Date.now()-pending>4000){pending=0;sent=null;build();} // yurish yetib bormagan
   if(!drag)ui();return;}
  var next=old&&old.id===m.id&&m.ply===old.ply+1&&m.last&&H.length,mine=next&&sent&&sent.path.join()===m.last.path.join();
  pending=0;msg='';queued=false;
  if(next)advance(m,mine?m.last.path.length:1);else{H=[m];at=0;sel=[];if(!old||old.id!==m.id)turned=false;build();}
  sent=null;ui();return;}
 if(m.type==='i100ChatMsg'){if(!remote||remote.id!==m.id)return;chat.push(m.msg);cv=m.cv;addMsg(m.msg);U.msgs.scrollTop=U.msgs.scrollHeight;if(!chatOpen&&!(remote.side&&remote.info[remote.side].uid===m.msg.uid))unread++;bar();return;}
 if(m.type==='i100ChatAll'){if(remote&&remote.id===m.id){chat=m.chat;cv=m.cv;drawChat();}return;}
 if(m.type==='i100Idle'){queued=!!m.queued;if(!remote&&mode==='online')ui();return;}
 if(m.type==='i100Live'){live=Array.isArray(m.list)?m.list:[];if(mode==='online'&&!remote)ui();return;}
 if(m.type==='i100BotMove'){var s=last();if(mode==='scan'&&s&&!s.result&&s.turn===R.B&&m.position===R.hubPosition(s.board,s.turn)){pending=0;var n=null;try{n=R.play(s,m.path);}catch(e){}if(n){msg='';advance(n,1);}else msg='Scan yurishi tekshiruvdan o‘tmadi.';ui();}return;}
 if(m.type==='i100Error'){msg=String(m.text||'Xatolik');if(pending){pending=0;sent=null;if(online())build();}var t=msg;setTimeout(function(){if(msg===t&&ov){msg='';txt(U.msg,'');}},5000);ui();}
};
window.sp100Open=function(t,m){if(ov){if(t)tc=t;if(!busyGame()&&mode!=='online')tab('online');else ui();return;}css();tc=t||'5+3';scan=!!window.SP100_SCAN;turned=false;queued=!!(window.sp100QuickState&&window.sp100QuickState());
 P={night:false,sound:true,flat:false,board:0,pieces:-1,auto:false,autoPro:false,tapOne:false,tapTo:true,drag:true,chat:true};try{Object.assign(P,JSON.parse(localStorage.getItem('rc_menu_v1')||'{}'));}catch(e){}if(!(P.board>=0))P.board=0;
 try{var n=localStorage.getItem('i100Num2');num=n===null?2:+n%3;}catch(e){}
 ov=el('div');ov.id='i100Ov';document.body.appendChild(ov);skeleton();
 panel=K.result({st:roomState,id:function(){return remote&&remote.id;},send:send,leave:close,pre:'i100',an:function(){ui();},prov:true,anText:'🔍 Yurishlar',z:2147483250});
 menu=K.menu({root:ov,rcm:P,save:save,apply:apply,box:function(){return U.menu.firstChild;},hide:function(){U.menu.hidden=true;},extra:menuExtra,wire:menuWire,equip:function(){},
  canExit:function(){return !!remote&&(!busyGame()||remote.ply<2);},needAbort:busyGame,exit:close,abort:function(){act('i100Abort');}});
 H=[];apply();document.addEventListener('keydown',keys);addEventListener('resize',fit);
 if(window.SP100_ONLINE&&m!=='local')tab('online');else fresh('local');timer=setInterval(sync,200);};
})();
