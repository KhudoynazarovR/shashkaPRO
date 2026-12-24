/* 100 katakli shashka: pastdagi «O‘ynash» qidiruvi, zaldan kelgan taklif, guruh havolasi (startapp=i100_...).
   Har sahifada yuklanadi; o'yin oynasi (intl100.js + intlview.js) kerak bo'lgandagina yuklanadi. Server: intlroom.js, intlads.js */
(function(){
'use strict';
if(window.sp100In)return;
var Q=null,loading=null,invite=null,muted={},join=null,booted=false,inRoom=false,note=null;
try{inRoom=!!new URLSearchParams(location.search).get('room');}catch(e){}
function send(m){return !!(window.__i100Send&&window.__i100Send(m));}
function el(tag,style,text){var e=document.createElement(tag);if(style)e.style.cssText=style;if(text!=null)e.textContent=text;return e;}
function script(src,ok,no){var s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=function(){s.remove();no();};document.head.appendChild(s);}
function view(cb){if(window.sp100Open)return cb();if(loading){loading.push(cb);return;}loading=[cb];
 function done(){var l=loading;loading=null;l.forEach(function(f){f();});}
 function bad(){loading=null;toast('O‘yin yuklanmadi. Qayta urinib ko‘ring');}
 function main(){script('/intl100.js?v=1',function(){script('/intlview.js?v=6',done,bad);},bad);}
 if(window.SPRcUI)main();else script('/rcui.js',main,bad);}
function toast(text){if(note)note.remove();var t=note=el('div','position:fixed;left:50%;transform:translateX(-50%);bottom:calc(160px + env(safe-area-inset-bottom));z-index:2147483300;max-width:88vw;box-sizing:border-box;background:#302e60;color:#fff;border:1px solid #6c5bbd;border-radius:12px;padding:11px 16px;font:600 14px/1.35 system-ui,sans-serif;text-align:center',text);t.setAttribute('role','status');document.body.appendChild(t);setTimeout(function(){t.remove();},3800);}
function drop(id){if(invite&&(!id||invite.id===id)){clearTimeout(invite.timer);invite.box.remove();invite=null;}}
function busy(){return inRoom||!!(window.sp100Busy&&window.sp100Busy())||!!document.getElementById('mxOv')||!!document.getElementById('ugOv');}
function ask(m){if(Q||busy()||(muted[m.uid]||0)>Date.now())return;drop();
 var box=el('div','position:fixed;left:10px;right:10px;margin:auto;max-width:460px;top:calc(12px + env(safe-area-inset-top));z-index:2147483250;background:#211f47;color:#fff;border:1px solid #6c5bbd;border-radius:16px;padding:14px;box-sizing:border-box;font:15px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px #0008');box.id='i100Inv';box.setAttribute('role','alertdialog');
 var head=el('div','display:flex;gap:8px;align-items:baseline'),nm=el('b','overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px',m.name);nm.setAttribute('data-noi18n','1');head.appendChild(nm);head.appendChild(el('span','color:#c3bfe6',String(m.r||'')));
 var line=el('div','margin:4px 0 12px;color:#dcd9f5;display:flex;gap:6px;flex-wrap:wrap');line.appendChild(el('span','','100 katakli shashka'));line.appendChild(el('b','','· '+m.tc));line.appendChild(el('span','','Raqib qidiryapti'));
 var row=el('div','display:flex;gap:8px'),st='flex:1;min-height:44px;border:0;border-radius:11px;color:#fff;font:700 15px system-ui,sans-serif;background:';
 var no=el('button',st+'#3a3670','Rad etish'),yes=el('button',st+'#5f9a2f','Qabul qilish');no.type=yes.type='button';
 no.onclick=function(){muted[m.uid]=Date.now()+300000;drop();};yes.onclick=function(){drop();if(!send({type:'i100Join',id:m.id}))toast('Ulanish yo‘q.');};
 row.appendChild(no);row.appendChild(yes);box.appendChild(head);box.appendChild(line);box.appendChild(row);document.body.appendChild(box);
 invite={id:m.id,box:box,timer:setTimeout(function(){drop(m.id);},m.ms||30000)};}
function pass(m){if(window.sp100Msg)window.sp100Msg(m);}
window.sp100QuickState=function(){return Q;};
window.sp100CancelQuick=function(){if(!Q)return;Q=null;send({type:'i100Cancel'});pass({type:'i100Idle',queued:false});};
window.sp100Quick=function(tc){
 if(!window.SP100_ONLINE){view(function(){window.sp100Open(tc);});return;}
 try{var s=window.lbPlay&&window.lbPlay.state();if(s&&s.inQueue)window.lbPlay.cancel();}catch(e){}
 if(window.spMgQuickState&&window.spMgQuickState()&&window.spMgCancelQuick)window.spMgCancelQuick();
 drop();if(!send({type:'i100Queue',tc:tc})){toast('Ulanish yo‘q.');return;}
 Q={g:'intl',tc:tc,at:Date.now()};view(function(){});}; // oyna fonda tayyorlanadi, raqib topilgach ochiladi
// «Mashq» (vaqt oynasidan) va bosh sahifadagi jonli stolni tomosha qilish
window.sp100Practice=function(tc){view(function(){window.sp100Open(tc,'local');});};
window.sp100See=function(id){if(Q)window.sp100CancelQuick();view(function(){window.sp100Watch(id);});};
function dock(){if(window.nvPickGame)window.nvPickGame('intl');}
window.sp100In=function(m){
 if(m.type==='i100InviteIn')return ask(m);
 if(m.type==='i100InviteGone')return drop(m.id);
 if(m.type==='i100Gone'){join=null;toast('Bu taklif endi amal qilmaydi');return;}
 if(m.type==='i100Note'){toast(m.text);return;}
 if(m.type==='i100Go'){view(function(){window.sp100Watch(m.watch);});return;}
 if(m.type==='i100Idle'){booted=true;var was=Q;Q=m.queued?{g:'intl',tc:m.tc||(Q&&Q.tc)||'3+2',at:Q?Q.at:Date.now(),ok:1}:null;
  if(m.invited>0)toast(m.invited+' ta o‘yinchiga taklif yuborildi');
  if(was&&m.why==='timeout')toast('Raqib topilmadi. Qayta urinib ko‘ring');
  if(m.queued&&!was&&join)dock();join=null;return pass(m);}
 if(m.type==='i100State'){
  // o'yin boshlandi, havoladan kirildi yoki ilova o'yin payti qayta ochildi — oynani o'zimiz ochamiz
  if(m.side&&(m.start||join||(!m.result&&(Q||!booted)))&&!inRoom){Q=null;join=null;booted=true;drop();view(function(){window.sp100Open(m.tc);pass(Object.assign({},m,{start:1}));});return;}
  booted=true;return pass(m);}
 if(m.type==='i100Error'){join=null;if(Q&&!Q.ok){Q=null;pass({type:'i100Idle',queued:false});}}
 if(m.type==='i100Error'&&!document.getElementById('i100Ov'))toast(m.text||'Xatolik');
 pass(m);};
// Guruh kartasi havolasi va davom etayotgan o'yinga qaytish: zal ulanishi tayyor bo'lgach bir marta
var sp='';try{sp=(window.Telegram&&Telegram.WebApp&&Telegram.WebApp.initDataUnsafe||{}).start_param||new URLSearchParams(location.search).get('tgWebAppStartParam')||'';}catch(e){}
var L=/^i100_(new|[a-f0-9]{16})(?:_g(\d{5,16}))?$/.exec(sp);
try{if(L&&sessionStorage.getItem('i100Sp')===sp)L=null;}catch(e){}
if(!inRoom&&window.SP100_ONLINE!==false){var tries=0,wait=setInterval(function(){
 if(++tries>120){clearInterval(wait);return;}
 if(L&&L[1]==='new'){if(!window.__i100Send||!send({type:'i100Sync'}))return;clearInterval(wait);mark();setTimeout(function(){if(!(window.sp100Busy&&window.sp100Busy())){dock();window.sp100Quick('3+2');}},400);return;}
 if(send(L?{type:'i100Join',id:L[1],g:L[2]||''}:{type:'i100Sync'})){clearInterval(wait);if(L){join=L[1];mark();}}
 },500);}
function mark(){try{sessionStorage.setItem('i100Sp',sp);}catch(e){}}
setInterval(function(){if(Q&&Date.now()-Q.at>3000)send({type:'i100Sync'});},4000); // aloqa uzilib ulansa navbat saqlanadi
})();
