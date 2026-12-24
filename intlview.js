/* 100 katakli shashka oynasi: Lidraughts uslubidagi doska.
   Donalar alohida qatlamda turadi (silliq yurish, sudrash); qoidalar — intl100.js, server — intlroom.js.
   Tosh to'plami do'kondan (.i100P.w/.b/.k), doska rangi o'yin bilan umumiy (rc_menu_v1.board). */
(function(){
'use strict';
var R=window.SPIntl100;if(!R)return;
var syncAt=0,ov=null,U={},mode='local',remote=null,watch=null,pending=0,queued=false,timer=null,tc='5+3',live=[],msg='',received=0,scan=false;
var H=[],at=0,sel=[],els={},drag=null,anim=0,run=0,turned=false,sent=null,num=0;
var FREE=[['Yog‘och','#EFD9B1','#B58863'],['Ko‘k-kul','#DEE3E6','#8CA2AD'],['Yashil','#FFFFDD','#86A666'],['Kulrang','#DDDDDD','#A0A0A0']];
var NUMS=['Raqam: chetda','Raqam: hammasi','Raqam: yo‘q'];
var STEP=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches?0:190;
try{num=(+localStorage.getItem('i100Num')||0)%3;}catch(e){}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function button(text,fn,cls){var b=el('button','i100Btn'+(cls?' '+cls:''),text);b.type='button';b.onclick=fn;return b;}
function txt(e,s){if(e._t!==s){e._t=s;e.textContent=s;}}
function send(m){return !!(window.__i100Send&&window.__i100Send(m));}
function sound(m){if(window.SPSound)window.SPSound.play(m.captures.length?'capture':'move');}
function time(ms){var n=Math.max(0,Math.ceil(ms/1000));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
function css(){if(document.getElementById('i100Css'))return;var s=el('style');s.id='i100Css';
 var im='/api/shop/img?id=lidraughts-wide-crown-v1&k=',O='#i100Ov ';
 s.textContent='#i100Ov{--l:#EFD9B1;--d:#B58863;position:fixed;inset:0;z-index:2147483200;background:#151432;color:#fff;overflow:auto;padding:8px 0 calc(20px + env(safe-area-inset-bottom));box-sizing:border-box;font:15px/1.4 system-ui,sans-serif}'+
 O+'*{box-sizing:border-box}'+O+'[hidden]{display:none!important}'+
 O+'.i100Row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 10px;margin:0 0 8px}'+O+'.i100Head b{font-size:17px}'+
 O+'.i100Btn{border:1px solid #4a4683;border-radius:10px;background:#302e60;color:#fff;min-height:42px;padding:6px 10px;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer}'+
 O+'.i100Btn:disabled{opacity:.4;cursor:default}'+O+'.i100Btn.on{background:#6c5bbd}'+O+'.i100Btn:focus-visible{outline:3px solid #b9aaff;outline-offset:1px}'+
 O+'.i100Eq>.i100Btn{flex:1 1 0;min-width:0}'+
 O+'.i100Name{height:46px;margin:0}'+O+'.i100Name b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+O+'.i100Name small{flex:1 0 auto;color:#c3bfe6;font-size:14px;display:flex;gap:6px}'+
 O+'.i100Clock{font:700 21px ui-monospace,monospace;border-radius:8px;padding:3px 10px;background:#34365f}'+O+'.i100Clock.on{background:#e6eadb;color:#252822}'+
 O+'.i100Board{position:relative;width:100%;aspect-ratio:1;background:conic-gradient(var(--d) 25%,var(--l) 0 50%,var(--d) 0 75%,var(--l) 0) 0 0/20% 20%;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden;cursor:pointer}'+
 O+'.i100Board>*{position:absolute;left:0;top:0;width:10%;height:10%;margin:0}'+
 O+'.i100Sq{padding:0;border:0;background:none;cursor:pointer}'+O+'.i100Sq:focus-visible{outline:3px solid #6c5bbd;outline-offset:-3px}'+
 O+'.i100M{pointer-events:none}'+O+'.i100Last{background:rgba(155,199,0,.45)}'+O+'.i100Sel{background:rgba(20,85,30,.55)}'+O+'.i100Must{box-shadow:inset 0 0 0 2px rgba(20,85,30,.6)}'+
 O+'.i100Target{background:radial-gradient(rgba(20,85,30,.6) 21%,transparent 23%)}'+
 O+'.i100No{font:600 clamp(8px,2.3vw,12px)/1 system-ui;padding:3px;color:var(--l)}'+
 O+'.i100P{pointer-events:none;background:center/contain no-repeat;transition:transform '+STEP+'ms ease,opacity .19s;z-index:2}'+
 O+'.i100P.w{background-image:url("'+im+'w")}'+O+'.i100P.b{background-image:url("'+im+'b")}'+O+'.i100P.w.k{background-image:url("'+im+'wk")}'+O+'.i100P.b.k{background-image:url("'+im+'bk")}'+
 O+'.i100P.i100Drag{transition:none;z-index:5;scale:1.25}'+O+'.i100P.i100Gh{opacity:.35}'+
 O+'.i100Name .i100P{width:20px;height:20px;flex:none}'+
 O+'.i100Moves{display:flex;gap:2px;overflow-x:auto;height:36px;align-items:center;padding:0 10px;background:#211f47;scrollbar-width:none;position:relative}'+
 O+'.i100Moves .i100Btn{min-height:30px;padding:0 7px;border:0;background:none;flex:none;font-weight:500}'+O+'.i100Moves .i100Btn.on{background:#6c5bbd}'+O+'.i100Moves em{font-style:normal;color:#c3bfe6;font-size:13px;flex:none;padding-left:6px}'+
 O+'.i100Note{padding:8px 10px;margin:0;min-height:38px;color:#c3bfe6;display:flex;gap:8px;flex-wrap:wrap}'+O+'.i100Err{color:#ffc9c9}'+
 O+'.i100Nav svg{display:block;margin:auto;width:20px;height:20px;fill:currentColor}'+
 O+'.i100Col .i100Btn{border-width:2px}'+O+'.i100Col .i100Btn.on{border-color:#fff}'+
 O+'.i100LiveCard{display:block;width:calc(100% - 20px);text-align:left;margin:6px 10px}'+
 '@media(min-width:900px){'+O+'.i100Main{display:grid;grid-template-columns:min(calc(100dvh - 215px),calc(100vw - 340px)) minmax(280px,360px);justify-content:center;gap:0 16px}'+O+'.i100Side{align-self:center}'+
 O+'.i100Moves{height:300px;display:grid;grid-template-columns:36px 1fr 1fr;align-content:start;overflow:hidden auto;border-radius:10px;padding:8px}'+O+'.i100Moves em:only-child{grid-column:1/-1}'+O+'.i100No{font-size:13px}}';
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
 H.push(s);at=H.length-1;sel=[];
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
function tap(n){var o=choices(),i=sel.length,v=o.filter(function(m){return m.path[i]===n;});
 if(!v.length){ // oxirgi katakni bosish ham yetadi — olinadigan donalar bir xil bo'lsa
  v=o.filter(function(m){return m.to===n;});var key=function(m){return m.captures.slice().sort().join();};
  if(!v.length||v.some(function(m){return key(m)!==key(v[0]);}))return false;commit(v[0].path,i);return true;}
 var full=v.filter(function(m){return m.path.length===i+1;})[0];put(els[sel[0]],n);
 if(full){commit(full.path,i+1);return true;}
 sel.push(n);var g=els[v[0].captures[i-1]];if(g)g.classList.add('i100Gh');marks();return true;}
function pick(n){if(anim)build();if(!n||!canMove())return false;
 if(sel.length&&n!==sel[0]&&tap(n))return false;
 if(sel.length>1)return n===sel[sel.length-1];
 var was=sel[0]===n,s=cur();sel=R.legal(s.board,s.turn).some(function(m){return m.from===n;})?[n]:[];marks();return sel.length?(was?'again':true):false;}
function hit(ev){var b=U.board.getBoundingClientRect(),c=Math.floor((ev.clientX-b.left)/b.width*10),r=Math.floor((ev.clientY-b.top)/b.height*10);if(flipped()){r=9-r;c=9-c;}return R.sq(r,c);}
function down(ev){if(ev.button||drag)return;var n=hit(ev),p=pick(n);if(!p)return;
 drag={n:n,x:ev.clientX,y:ev.clientY,again:p==='again',e:els[sel[0]],id:ev.pointerId};try{U.board.setPointerCapture(ev.pointerId);}catch(e){}}
function moved(ev){if(!drag||ev.pointerId!==drag.id)return;if(!drag.go&&Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)<6)return;
 var b=U.board.getBoundingClientRect(),w=b.width/10;drag.go=true;drag.e.classList.add('i100Drag');drag.e.style.transform='translate('+(ev.clientX-b.left-w/2)+'px,'+(ev.clientY-b.top-w/2)+'px)';}
function up(ev){if(!drag||ev.pointerId!==drag.id)return;var d=drag;drag=null;d.e.classList.remove('i100Drag');
 if(d.go){var n=hit(ev);if(ev.type==='pointercancel'||!n||n===d.n||!canMove()||!tap(n))put(d.e,d.n);}
 else if(d.again&&sel.length===1){sel=[];marks();}}
function askScan(){var s=last();pending=Date.now();msg='Scan o‘ylayapti…';if(!send({type:'i100Bot',position:R.hubPosition(s.board,s.turn),path:s.last&&s.last.path})){pending=0;msg='Scan ulanishi yo‘q.';}}
// ---------- oyna
function fresh(m){mode=m;remote=null;watch=null;pending=0;sent=null;msg='';sel=[];H=m==='online'||m==='watch'?[]:[R.create()];at=0;
 if(m==='scan'&&!send({type:'i100BotStart'}))msg='Ulanish yo‘q.';build();ui();}
function tab(m){if(busyGame())return;fresh(m);if(m==='online'){send({type:'i100Sync'});send({type:'i100Live'});}}
function go(i){if(i<0||i>=H.length||i===at)return;at=i;sel=[];build();if(pending&&sent&&atEnd())put(els[sent.path[0]],sent.path[sent.path.length-1]);ui();}
function skeleton(){var h=el('div','i100Row i100Head');h.appendChild(el('b','','100 katakli shashka'));var x=button('✕',close);x.setAttribute('aria-label','Yopish');h.appendChild(x);ov.appendChild(h);
 var main=el('div','i100Main'),left=el('div'),side=el('div','i100Side');ov.appendChild(main);main.appendChild(left);main.appendChild(side);U={side:side,tabs:{}};
 var t=el('div','i100Row i100Eq');U.tabs.local=t.appendChild(button('Mashq',function(){tab('local');}));if(scan)U.tabs.scan=t.appendChild(button('Scan',function(){tab('scan');}));if(window.SP100_ONLINE)U.tabs.online=t.appendChild(button('Onlayn',function(){tab('online');}));left.appendChild(t);
 function name(){var r=el('div','i100Row i100Name'),o={row:r,ic:el('span'),nm:el('b'),n:el('span'),plus:el('span'),ck:el('span','i100Clock')},sm=el('small');sm.appendChild(o.n);sm.appendChild(o.plus);r.appendChild(o.ic);r.appendChild(o.nm);r.appendChild(sm);r.appendChild(o.ck);return o;}
 U.game=el('div');U.top=name();U.bot=name();U.board=el('div','i100Board');U.sq=[];
 for(var i=1;i<=50;i++){var b=el('button','i100Sq');b.type='button';b.setAttribute('aria-label','Katak '+i);b.onclick=(function(n){return function(ev){if(ev.detail===0)pick(n);};})(i);U.sq[i]=b;U.board.appendChild(b);}
 U.board.onpointerdown=down;U.board.onpointermove=moved;U.board.onpointerup=U.board.onpointercancel=up;U.board.oncontextmenu=function(){return false;};
 U.game.appendChild(U.top.row);U.game.appendChild(U.board);U.game.appendChild(U.bot.row);left.appendChild(U.game);
 U.lobby=el('div');left.appendChild(U.lobby);
 U.moves=el('div','i100Moves');U.moves.setAttribute('data-noi18n','1');side.appendChild(U.moves);
 U.note=el('div','i100Note');U.note.setAttribute('role','status');U.st=el('span');U.cap=el('span');U.msg=el('span','i100Err');U.note.appendChild(U.st);U.note.appendChild(U.cap);side.appendChild(U.note);
 var nav=el('div','i100Row i100Eq i100Nav');U.nav=[['Boshiga','M5 5h2v14H5zM19 5v14L8 12z',function(){go(0);}],['Oldingi','M17 5v14L7 12z',function(){go(at-1);}],['Keyingi','M7 5v14l10-7z',function(){go(at+1);}],['Oxiriga','M17 5h2v14h-2zM5 5v14l11-7z',function(){go(H.length-1);}]].map(function(a){var b=button('',a[2]);b.setAttribute('aria-label',a[0]);b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+a[1]+'"/></svg>';nav.appendChild(b);return b;});side.appendChild(nav);
 var act=el('div','i100Row i100Eq');U.fresh=act.appendChild(button('Yangi o‘yin',function(){fresh(mode);}));U.resign=act.appendChild(button('Taslim bo‘lish',function(){if(remote&&confirm('O‘yinni yakunlaysizmi?'))send({type:'i100Resign',id:remote.id});}));U.back=act.appendChild(button('Orqaga',function(){fresh('online');send({type:'i100Live'});}));U.retry=act.appendChild(button('Scan yurishi',function(){askScan();ui();}));
 act.appendChild(button('Aylantirish',function(){turned=!turned;sel=[];build();ui();}));U.num=act.appendChild(button('',function(){num=(num+1)%3;try{localStorage.setItem('i100Num',num);}catch(e){}ui();}));side.appendChild(act);
 var col=el('div','i100Row i100Eq i100Col');U.col=FREE.map(function(c,i){var b=button('',function(){paint(i);});b.setAttribute('aria-label',c[0]);b.style.background='linear-gradient(90deg,'+c[1]+' 50%,'+c[2]+' 0)';col.appendChild(b);return b;});side.appendChild(col);
 left.appendChild(U.msg);U.msg.style.cssText='display:block;padding:0 10px';paint();}
function paint(i){var o={};try{o=JSON.parse(localStorage.getItem('rc_menu_v1')||'{}')||{};if(i!=null){o.board=i;localStorage.setItem('rc_menu_v1',JSON.stringify(o));if(window.spSkin)window.spSkin.refresh();}}catch(e){if(i!=null)o.board=i;}
 var B=(window.spSkin&&window.spSkin.boards||[])[o.board];if(B&&B[3]&&window.rcIsPremium&&!window.rcIsPremium())B=null; // Premium tugagan
 var F=FREE[o.board]||FREE[0],c=B&&!FREE[o.board]?[B[4]||B[1],B[5]||B[2]]:[F[1],F[2]];
 ov.style.setProperty('--l',c[0]);ov.style.setProperty('--d',c[1]);U.col.forEach(function(b,k){b.classList.toggle('on',c[1]===FREE[k][2]);});}
function who(o,side){var s=cur(),mine=0,his=0;s.board.forEach(function(p){if(p)(p===side||p===side+2)?mine++:his++;});
 o.ic.className='i100P '+(side===1?'w':'b');var nm=online()&&remote&&remote.names&&remote.names[side];if(nm)o.nm.setAttribute('data-noi18n','1');else o.nm.removeAttribute('data-noi18n');
 txt(o.nm,nm||(mode==='scan'&&side===2?'Scan':side===1?'Oqlar':'Qoralar'));txt(o.n,mine+' dona');txt(o.plus,mine>his?'+'+(mine-his):'');
 o.ck.hidden=!(online()&&remote&&remote.clock);o.ck.dataset.side=side;o.ck.classList.toggle('on',last().turn===side&&!last().result);tick(o.ck);}
function tick(e){if(!remote||!remote.clock)return;var side=+e.dataset.side;txt(e,time(remote.clock[side]-(remote.turn===side&&!remote.result?Math.max(0,Date.now()-received-(remote.grace||0)):0)));}
function moves(){var box=U.moves,f=document.createDocumentFragment();H.forEach(function(s,i){if(!i||!s.last)return;var p=s.ply;if(p%2||i===1)f.appendChild(el('em','',Math.ceil(p/2)+(p%2?'.':'…')));if(i===1&&!(p%2))f.appendChild(el('em','',''));
  f.appendChild(button(s.last.from+(s.last.captures.length?'x':'-')+s.last.to,function(){go(i);},i===at?'on':''));});
 box.replaceChildren(f);var a=box.querySelector('.on');if(a){box.scrollLeft=a.offsetLeft-box.clientWidth/2;box.scrollTop=a.offsetTop-140;}}
function look(id){fresh('watch');watch=id;send({type:'i100Watch',id:id});}
function lobby(){var f=document.createDocumentFragment(),row=el('div','i100Row');row.appendChild(el('span','','Vaqt: '+tc));row.appendChild(button(queued?'Bekor qilish':'Raqib qidirish',function(){if(queued)cancel();else if(window.sp100Quick)window.sp100Quick(tc);else if(!send({type:'i100Queue',tc:tc}))msg='Ulanish yo‘q.';ui();}));f.appendChild(row);
 f.appendChild(el('div','i100Note',queued?'Raqib qidirilmoqda…':'Hozircha raqib tanlanmagan.'));var t=el('div','i100Row');t.appendChild(el('b','','Jonli 100 katakli stollar'));t.appendChild(button('Yangilash',function(){send({type:'i100Live'});}));f.appendChild(t);
 live.forEach(function(x){f.appendChild(button((x.names[1]||'Oqlar')+' — '+(x.names[2]||'Qoralar')+' · '+x.tc,function(){look(x.id);},'i100LiveCard'));});U.lobby.replaceChildren(f);}
function ui(){if(!ov)return;var s=cur(),end=s&&last().result;
 Object.keys(U.tabs).forEach(function(k){U.tabs[k].classList.toggle('on',mode===k||(k==='online'&&mode==='watch'));});
 U.game.hidden=U.side.hidden=!s;U.lobby.hidden=!!s;txt(U.msg,msg);if(!s){lobby();return;}
 var low=flipped()?2:1;who(U.top,3-low);who(U.bot,low);marks();moves();
 var o=sel.length?[]:choices();
 txt(U.st,end&&atEnd()?(end.winner===0?'Durang':end.winner===1?'Oqlar g‘olib':'Qoralar g‘olib'):!atEnd()?'O‘tgan holat':s.turn===1?'Oqlar yuradi':'Qoralar yuradi');
 txt(U.cap,o.length&&o[0].captures.length?o[0].captures.length+' ta olish majburiy':'');
 U.nav[0].disabled=U.nav[1].disabled=!at;U.nav[2].disabled=U.nav[3].disabled=atEnd();
 var play=busyGame();U.fresh.hidden=online();U.resign.hidden=!play;U.back.hidden=!online()||play;U.retry.hidden=!(mode==='scan'&&last().turn===R.B&&!end&&!pending);txt(U.num,NUMS[num]);}
function cancel(){if(queued){if(window.sp100CancelQuick)window.sp100CancelQuick();else send({type:'i100Cancel'});}queued=false;}
function keys(e){if(e.key==='ArrowLeft')go(at-1);else if(e.key==='ArrowRight')go(at+1);}
function close(){run++;if(timer)clearInterval(timer);timer=null;document.removeEventListener('keydown',keys);if(ov)ov.remove();ov=null;U={};sel=[];drag=null;}
function sync(){if(!ov)return;if(online()&&Date.now()-syncAt>=2500){syncAt=Date.now();if(mode==='watch'&&watch){if(!remote||!remote.result)send({type:'i100Watch',id:watch});}else if(remote&&!remote.result)send({type:'i100Sync',id:remote.id});else if(!remote)send({type:'i100Sync'});}
 if(remote&&!remote.result&&H.length){tick(U.top.ck);tick(U.bot.ck);}}
window.sp100Msg=function(m){if(!ov)return;
 if(m.type==='i100State'){if(m.start&&!busyGame()){mode='online';watch=null;remote=null;}if(mode==='watch'&&watch!==m.id)return;if(mode!=='watch'&&!m.side)return;
  var old=remote;if(m.side&&mode!=='online'){mode='online';watch=null;old=null;}
  remote=m;received=Date.now();
  if(old&&old.id===m.id&&old.ply===m.ply&&H.length){
   if(!!old.result!==!!m.result){H[H.length-1]=m;pending=0;sent=null;sel=[];at=H.length-1;build();ui();}
   else if(pending&&Date.now()-pending>4000){pending=0;sent=null;build();ui();} // yurish yetib bormagan
   return;}
  var next=old&&old.id===m.id&&m.ply===old.ply+1&&m.last&&H.length,mine=next&&sent&&sent.path.join()===m.last.path.join();
  pending=0;msg='';queued=false;
  if(next)advance(m,mine?m.last.path.length:1);else{H=[m];at=0;sel=[];if(!old||old.id!==m.id)turned=false;build();}
  sent=null;ui();return;}
 if(m.type==='i100Idle'){queued=!!m.queued;if(!remote&&mode==='online')ui();return;}
 if(m.type==='i100Live'){live=Array.isArray(m.list)?m.list:[];if(mode==='online'&&!remote)ui();return;}
 if(m.type==='i100BotMove'){var s=last();if(mode==='scan'&&s&&!s.result&&s.turn===R.B&&m.position===R.hubPosition(s.board,s.turn)){pending=0;var n=null;try{n=R.play(s,m.path);}catch(e){}if(n){msg='';advance(n,1);}else msg='Scan yurishi tekshiruvdan o‘tmadi.';ui();}return;}
 if(m.type==='i100Error'){msg=String(m.text||'Xatolik');if(pending){pending=0;sent=null;if(online())build();}ui();}
};
window.sp100Busy=function(){return !!ov&&busyGame();};
window.sp100Watch=function(id){if(!ov)window.sp100Open();if(!busyGame())look(id);};
window.sp100Open=function(t){if(ov){if(t)tc=t;if(!busyGame()&&mode!=='online')tab('online');else ui();return;}css();tc=t||'5+3';scan=!!window.SP100_SCAN;turned=false;queued=!!(window.sp100QuickState&&window.sp100QuickState());ov=el('div');ov.id='i100Ov';document.body.appendChild(ov);skeleton();document.addEventListener('keydown',keys);
 if(window.SP100_ONLINE)tab('online');else fresh('local');timer=setInterval(sync,1000);};
})();
