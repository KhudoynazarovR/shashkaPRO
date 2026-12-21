(function(){
'use strict';
var R=window.SPIntl100;if(!R)return;
var syncAt=0;var ov=null,mode='local',state=null,remote=null,watch=null,selected=[],pending=false,queued=false,timer=null,tc='5+3',live=[],msg='',received=0,scan=false;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function button(text,fn,cls){var b=el('button',cls||'i100Btn',text);b.type='button';b.onclick=fn;return b;}
function send(m){return !!(window.__i100Send&&window.__i100Send(m));}
function sound(name){if(window.SPSound)window.SPSound.play(name);}
function time(ms){var n=Math.max(0,Math.ceil(ms/1000));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
function css(){if(document.getElementById('i100Css'))return;var s=el('style');s.id='i100Css';s.textContent='#i100Ov{position:fixed;inset:0;z-index:2147483200;background:var(--spNav,#151432);color:#fff;overflow:auto;padding:12px 12px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box;font:15px system-ui,sans-serif}#i100Ov .i100Wrap{max-width:500px;margin:auto}#i100Ov .i100Row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:9px 0}#i100Ov .i100Btn{border:1px solid #6c649e;border-radius:10px;background:#302e60;color:#fff;padding:10px 12px;font:700 14px system-ui;cursor:pointer}#i100Ov .i100Btn:disabled{opacity:.5}#i100Ov .i100Board{width:100%;aspect-ratio:1;display:grid;grid-template-columns:repeat(10,1fr);border:3px solid #775337;box-sizing:border-box;touch-action:manipulation}#i100Ov .i100Sq{padding:0;border:0;position:relative;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0}#i100Ov .i100D{background:#b48a65}#i100Ov .i100L{background:#eed9b2}#i100Ov .i100Sel{box-shadow:inset 0 0 0 3px #f4d45f;background:#a9a15a}#i100Ov .i100Target:after{content:"";position:absolute;width:24%;aspect-ratio:1;border-radius:50%;background:#549747;opacity:.8;pointer-events:none}#i100Ov .i100P{width:82%;aspect-ratio:1;border-radius:50%;box-sizing:border-box;box-shadow:0 2px 2px #0007,inset 0 0 0 3px #8885,inset 0 0 0 6px #8883;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:clamp(12px,4vw,22px);color:#b78b35}#i100Ov .i100White{background:#fff8e9;border:1px solid #aaa}#i100Ov .i100Black{background:#24242a;border:1px solid #777}#i100Ov .i100Clock{font:bold 21px monospace;border-radius:8px;padding:5px 10px;background:#34365f}#i100Ov .i100Clock.on{background:#e6eadb;color:#252822}#i100Ov .i100Note{font-size:13px;opacity:.86;min-height:20px;margin:10px 0;line-height:1.5}#i100Ov .i100Modes{display:flex;gap:6px;flex-wrap:wrap}#i100Ov .i100Modes .on{background:#6c5bbd}#i100Ov .i100LiveCard{display:flex;gap:8px;width:100%;align-items:center;text-align:left;margin:6px 0}';document.head.appendChild(s);}
function online(){return mode==='online'||mode==='watch';}
function data(){return online()?remote:state;}
function canMove(){var s=data();return !!s&&!s.result&&!pending&&mode!=='watch'&&(mode!=='scan'||s.turn===R.W)&&(!online()||s.side===s.turn);}
function choices(){var s=data();if(!canMove())return [];return R.legal(s.board,s.turn).filter(function(m){return selected.every(function(x,i){return m.path[i]===x;});});}
function reset(){mode='local';state=R.create();remote=null;watch=null;selected=[];pending=false;msg='';}
function select(n){if(!canMove()||!n)return;var s=data(),moves=choices(),valid=moves.filter(function(m){return m.path[selected.length]===n;});
 if(!selected.length||!valid.length){if(R.legal(s.board,s.turn).some(function(m){return m.from===n;})){selected=[n];draw();}else if(selected.length===1&&selected[0]===n){selected=[];draw();}return;}
 selected.push(n);var full=valid.find(function(m){return m.path.length===selected.length;});
 if(!full){draw();return;}
 var p=selected.slice();selected=[];
 if(online()){pending=send({type:'i100Move',id:remote.id,ply:remote.ply,path:p});if(!pending)msg='Ulanish yo‘q.';}
 else{state=R.play(state,p);sound(state.last.captures.length?'capture':'move');if(mode==='scan'&&!state.result&&state.turn===R.B)askScan();}
 draw();}
function askScan(){pending=true;msg='Scan o‘ylayapti…';var s=state;if(!send({type:'i100Bot',position:R.hubPosition(s.board,s.turn),path:s.last&&s.last.path})){pending=false;msg='Scan ulanishi yo‘q.';} }
function drawBoard(s){var b=el('div','i100Board');var flip=online()&&s.side===2;var m=choices(),targets=new Set(m.map(function(x){return x.path[selected.length];}));var board=s.board.slice();
 if(selected.length>1){board[selected[0]]=0;board[selected[selected.length-1]]=s.board[selected[0]];}
 for(var i=0;i<100;i++){var k=flip?99-i:i,r=Math.floor(k/10),c=k%10,n=R.sq(r,c),p=board[n],cell=el('button','i100Sq '+(n?'i100D':'i100L'));cell.type='button';cell.setAttribute('aria-label',n?'Katak '+n:'Bo‘sh rang');if(n){if(selected.indexOf(n)>=0)cell.classList.add('i100Sel');if(selected.length&&targets.has(n))cell.classList.add('i100Target');cell.onclick=(function(x){return function(){select(x);};})(n);}else cell.disabled=true;if(p){var a=el('span','i100P pc '+(p===1||p===3?'i100White w':'i100Black b')+(p>2?' k':''),p>2?'♛':'');cell.appendChild(a);}b.appendChild(cell);}
 return b;}
function nameRow(s,side){var row=el('div','i100Row');row.appendChild(el('b','',s.names?s.names[side]:side===1?'Oqlar':'Qoralar'));if(s.clock){var c=el('span','i100Clock'+(s.turn===side&&!s.result?' on':''),time(s.clock[side]));c.dataset.side=side;row.appendChild(c);}return row;}
function draw(){if(!ov)return;var focus=document.activeElement;var wrap=el('div','i100Wrap'),h=el('div','i100Row');h.appendChild(el('b','','100 katakli shashka'));h.appendChild(button('✕',close));wrap.appendChild(h);
 var modes=el('div','i100Modes');modes.appendChild(button('Mashq',function(){if(remote&&!remote.result&&remote.side)return;cancel();reset();draw();},'i100Btn'+(mode==='local'?' on':'')));
 if(scan)modes.appendChild(button('Scan',function(){if(remote&&!remote.result&&remote.side)return;cancel();reset();mode='scan';if(!send({type:'i100BotStart'}))msg='Ulanish yo‘q.';draw();},'i100Btn'+(mode==='scan'?' on':'')));
 if(window.SP100_ONLINE)modes.appendChild(button('Onlayn (sinov)',function(){if(remote&&!remote.result&&remote.side)return;mode='online';remote=null;watch=null;selected=[];pending=false;send({type:'i100Sync'});send({type:'i100Live'});draw();},'i100Btn'+(mode==='online'?' on':'')));
 wrap.appendChild(modes);
 var s=data();
 if(!s&&online()){var row=el('div','i100Row');row.appendChild(el('span','',tc+' · Sinov o‘yini'));row.appendChild(button(queued?'Bekor qilish':'Raqib qidirish',function(){if(queued)cancel();else if(!send({type:'i100Queue',tc:tc}))msg='Ulanish yo‘q.';draw();}));wrap.appendChild(row);wrap.appendChild(el('div','i100Note',queued?'Raqib qidirilmoqda…':'Hozircha raqib tanlanmagan.'));
 var title=el('div','i100Row');title.appendChild(el('b','','Jonli 100 katakli stollar'));title.appendChild(button('Yangilash',function(){send({type:'i100Live'});}));wrap.appendChild(title);
 live.forEach(function(x){var bt=button((x.names[1]||'Oqlar')+' — '+(x.names[2]||'Qoralar')+' · '+x.tc,function(){cancel();mode='watch';watch=x.id;send({type:'i100Watch',id:x.id});draw();},'i100Btn i100LiveCard');wrap.appendChild(bt);});}
 if(s){var top=online()&&s.side===2?1:2;wrap.appendChild(nameRow(s,top));wrap.appendChild(drawBoard(s));wrap.appendChild(nameRow(s,3-top));var status=s.result?(s.result.winner===0?'Durang':s.result.winner===1?'Oqlar g‘olib':'Qoralar g‘olib'):(s.turn===1?'Oqlar yuradi':'Qoralar yuradi');wrap.appendChild(el('div','i100Note',status+(s.ply?' · '+s.ply+' yarim yurish':'')));
 var actions=el('div','i100Row');if(!online())actions.appendChild(button('Yangi o‘yin',function(){var g=mode;reset();mode=g;if(g==='scan'&&!send({type:'i100BotStart'}))msg='Ulanish yo‘q.';draw();}));else if(s.side&&!s.result)actions.appendChild(button('Taslim bo‘lish',function(){if(confirm('O‘yinni yakunlaysizmi?'))send({type:'i100Resign',id:s.id});}));else actions.appendChild(button('Orqaga',function(){remote=null;watch=null;mode='online';send({type:'i100Live'});draw();}));if(mode==='scan'&&s.turn===R.B&&!s.result&&!pending)actions.appendChild(button('Scan yurishi',function(){askScan();draw();}));wrap.appendChild(actions);}
 if(msg)wrap.appendChild(el('div','i100Note',msg));ov.replaceChildren(wrap);if(focus&&focus.getAttribute&&focus.getAttribute('aria-label')){/* keep touch selection stable via path state */}
}
function cancel(){if(queued)send({type:'i100Cancel'});queued=false;}
function close(){cancel();if(timer)clearInterval(timer);timer=null;if(ov)ov.remove();ov=null;selected=[];}
function sync(){if(!ov)return;if(online()&&Date.now()-syncAt>=2500){syncAt=Date.now();if(mode==='watch'&&watch)send({type:'i100Watch',id:watch});else if(remote&&!remote.result)send({type:'i100Sync',id:remote.id});else if(!remote)send({type:'i100Sync'});}var s=data();if(s&&s.clock&&!s.result){ov.querySelectorAll('[data-side]').forEach(function(e){var side=+e.dataset.side;e.textContent=time(s.clock[side]-(s.turn===side?Date.now()-received:0));});}}
window.sp100Msg=function(m){if(!ov)return;
 if(m.type==='i100State'){if(mode==='watch'&&watch!==m.id)return;if(mode!=='watch'&&!m.side)return;var old=remote;mode=m.side?'online':'watch';if(!old||old.id!==m.id||old.ply!==m.ply||!!old.result!==!!m.result){selected=[];pending=false;if(old&&old.ply!==m.ply&&m.last)sound(m.last.captures.length?'capture':'move');remote=m;received=Date.now();msg='';queued=false;draw();}else{remote=m;received=Date.now();}return;}
 if(m.type==='i100Idle'){queued=!!m.queued;if(!remote||remote.result){if(mode==='online')draw();}return;}
 if(m.type==='i100Live'){live=Array.isArray(m.list)?m.list:[];if(mode==='online'&&!remote)draw();return;}
 if(m.type==='i100BotMove'){if(mode==='scan'&&state&&!state.result&&state.turn===R.B&&m.position===R.hubPosition(state.board,state.turn)){try{state=R.play(state,m.path);sound(state.last.captures.length?'capture':'move');msg='';}catch(e){msg='Scan yurishi tekshiruvdan o‘tmadi.';}pending=false;draw();}return;}
 if(m.type==='i100Error'){pending=false;msg=String(m.text||'Xatolik');draw();}
};
window.sp100Open=function(time){if(ov)return;css();tc=time||'5+3';scan=!!window.SP100_SCAN;reset();ov=el('div');ov.id='i100Ov';document.body.appendChild(ov);if(window.SP100_ONLINE){mode='online';send({type:'i100Sync'});send({type:'i100Live'});}draw();timer=setInterval(sync,1000);};
})();
