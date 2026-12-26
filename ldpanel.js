;(function(){
'use strict';
// ldpanel.js — Dragon ustaxonasidagi «Lidraughts» bo'limi (faqat admin): kalit, raqib, vaqt, pozitsiyalar, o'yinlar soni, match va o'yinlar ro'yxati. Server: ldmatch.js
var K='ldPanel',O={opp:'coletteBOT',tc:'1+1',pos:'idf',pm:'r',n:20,own:'',oth:'',pub:1,ids:[]},V=null,el=null,err='',busy=false,key=false,NS=[2,4,6,10,20,50],T=0;
try{var q0=JSON.parse(localStorage.getItem(K)||'null');if(q0)for(var k0 in O)if(q0[k0]!==undefined)O[k0]=q0[k0];}catch(e){}
function keep(){try{localStorage.setItem(K,JSON.stringify(O));}catch(e){}}
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';';});};
var lb=function(t){var p=t.split('+');if(+p[0]>0&&+p[0]<1)return +p[0]*60+' s'+(p[1]==='0'?'':' + '+p[1]);return p[1]==='0'?p[0]+' daq':p[0]+' + '+p[1];};
var init=function(){try{return window.Telegram.WebApp.initData||'';}catch(e){return '';}};
function api(p,b){return fetch('/api/ld/adm/'+p,{method:b?'POST':'GET',cache:'no-store',headers:{'Content-Type':'application/json','x-init-data':init()},body:b?JSON.stringify(b):undefined}).then(function(r){return r.json().then(function(j){if(!r.ok||j.error)throw Error(j.error||'Server xatosi');return j;});});}
var CSS='#ldP{color:#fff;font:14px/1.35 system-ui,sans-serif;text-align:left}#ldP *{box-sizing:border-box}#ldP .cd{background:#1c2354;border-radius:12px;padding:11px 12px;margin:0 0 8px}#ldP .r{display:flex;gap:6px;align-items:center;margin-top:7px}#ldP .r>span:first-child{flex:0 0 72px;color:#c9c6ff}'+
'#ldP button.b{flex:1;min-width:0;height:38px;border:0;border-radius:9px;background:#343a80;color:#fff;font:600 13px system-ui,sans-serif;padding:0 4px}#ldP button.b.on{background:#7c6cf0}#ldP button.b.go{background:#6d5be8;height:44px;font-size:15px}#ldP button.b.st{background:#b4323f;height:44px;font-size:15px}#ldP button:disabled{opacity:.5}'+
'#ldP input{flex:1;min-width:0;height:38px;border:2px solid transparent;border-radius:9px;padding:0 10px;font:16px system-ui,sans-serif;background:#fff;color:#111}#ldP input.on{border-color:#7c6cf0}#ldP .mu{color:#b9b5e6;font-size:12.5px}#ldP .ok{color:#6fdc9a}#ldP .er{color:#ffb3b3;margin-top:7px}#ldP .sc{display:flex;text-align:center;margin-top:8px}#ldP .sc div{flex:1;min-width:0}#ldP .sc b{display:block;font-size:22px}'+
'#ldP .ar{display:flex;gap:8px;align-items:center;width:100%;background:#262d6b;border:0;border-radius:9px;color:#fff;font:inherit;text-align:left;padding:8px 10px;margin-top:5px}#ldP .ar span:nth-child(2){flex:1}#ldP .rs{border-radius:7px;padding:3px 8px;font-weight:600;font-size:12.5px;background:#4b4f8e}#ldP .rs.w{background:#2f7d4c}#ldP .rs.l{background:#9c3440}';
var WHY={timeout:'vaqt',resign:'taslim',draw:'',finish:''};
function seg(k,L,c,f){return L.map(function(x){return '<button class="b'+(String(x)===String(c)?' on':'')+'" data-l'+k+'="'+x+'">'+(f?f(x):x)+'</button>';}).join('');}
function who(){return O.oth.trim()||O.opp;}
function fit(){   // tanlangan bot shu vaqtni o'ynaydimi; bo'lmasa — mos vaqtlar
  var r=((V&&V.rule)||{})[who().toLowerCase()],p=O.tc.split('+');if(!r)return '';
  if(r.tc&&r.tc.indexOf(O.tc)<0)return who()+' bu vaqtni o‘ynamaydi. Mos: '+r.tc.map(lb).join(', ');
  if(r.m&&!(+p[0]>=r.m[0]&&+p[0]<=r.m[1]&&+p[1]>=r.i[0]&&+p[1]<=r.i[1]))return who()+' bu vaqtni o‘ynamaydi. Mos: '+r.m[0]+' + '+r.i[0]+' dan '+r.m[1]+' + '+r.i[1]+' gacha';
  return '';
}
function hint(){var f=fit(),r=((V&&V.rule)||{})[who().toLowerCase()];return f?'<div class="er" style="margin:6px 0 0 78px">'+esc(f)+'</div>':r&&r.casual?'<div class="mu" style="margin:6px 0 0 78px">'+esc(who())+' botlar bilan faqat reytingsiz o‘ynaydi</div>':'';}
function sel(){return O.pos==='idf'&&O.pm==='s';}
function cnt(){if(sel())return O.ids.length*2;var n=O.own!==''?Math.round(+O.own)||0:O.n;return O.pos==='idf'?n+n%2:n;}
function info(){var n=cnt();return O.pos!=='idf'?'':sel()?O.ids.length+' ta pozitsiya = '+n+' o‘yin, har biri oq va qorada':n>=1&&n<=200?n/2+' ta tasodifiy pozitsiya = '+n+' o‘yin, har biri oq va qorada':'';}
function games(m){return m.games.slice().reverse().slice(0,60).map(function(g,i){return '<button class="ar" data-lg="'+(g.key||'')+'"><span class="mu">'+(m.games.length-i)+'</span><span>Dragon '+(g.c==='w'?'oqda':'qorada')+(g.p?' · '+esc(g.p):'')+'<br><span class="mu">'+Math.ceil(g.n/2)+' yurish'+(WHY[g.why]?' · '+WHY[g.why]:'')+'</span></span><span class="rs '+g.r+'">'+(g.r==='w'?'Dragon yutdi':g.r==='l'?'Dragon yutqazdi':'Durang')+'</span></button>';}).join('');}
function draw(){
  if(!el||!el.isConnected)return;var a=document.activeElement;if(a&&el.contains(a)&&a.tagName==='INPUT'&&draw.soft){part();return;}
  if(!V){el.innerHTML='<style>'+CSS+'</style><div class="cd">'+(err?'<span class="er">'+esc(err)+'</span>':'Yuklanmoqda…')+'</div>';return;}
  var m=V.m,on=m&&m.on,h='<style>'+CSS+'</style><div class="cd"><b>Lidraughts</b><div class="mu">'+(V.token?'Hisob: '+esc(V.me||'—')+' · '+(V.on?'<span class="ok">ulangan</span>':'ulanmoqda'):'Hisob ulanmagan')+'</div>'+
   (V.token&&!key?'<div class="r"><button class="b" data-la="key"'+(on?' disabled':'')+'>Kalitni almashtirish</button></div>':'<div class="r"><input type="password" id="ldTok" autocomplete="off" placeholder="Lidraughts kaliti"><button class="b on" data-la="tok" style="flex:0 0 84px">Saqlash</button></div><div class="mu" style="margin-top:5px">Kalit serverda saqlanadi, hech kimga ko‘rinmaydi</div>')+'</div>';
  if(!on)h+='<div class="cd"><div class="r" style="margin-top:0"><span>Raqib</span>'+seg('o',V.opps.slice(0,2),O.oth?'':O.opp)+'</div>'+[2,4].map(function(i){return '<div class="r"><span></span>'+seg('o',V.opps.slice(i,i+2),O.oth?'':O.opp)+'</div>';}).join('')+'<div class="r"><span></span>'+seg('o',V.opps.slice(6),O.oth?'':O.opp)+'<input id="ldOth" class="'+(O.oth?'on':'')+'" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" placeholder="Boshqa bot" aria-label="Boshqa bot nomi" value="'+esc(O.oth)+'"></div>'+
   '<div class="r"><span>Vaqt</span><button class="b" data-la="tc" style="text-align:left;padding:0 12px;display:flex;align-items:center"><span style="flex:1">'+lb(O.tc)+' · '+(O.pos==='idf'?'IDF 780':'Standart')+'</span><span>▾</span></button></div><div id="ldHint">'+hint()+'</div>'+
   (O.pos==='idf'?'<div class="r"><span>Pozitsiya</span>'+seg('m',['r','s'],O.pm,function(x){return x==='r'?'Tasodifiy':'Tanlangan';})+'</div>':'')+
   (sel()?'<div class="r"><span></span><button class="b" data-la="pick">'+(O.ids.length?O.ids.length+' ta tanlandi · o‘zgartirish':'Pozitsiyalarni tanlash')+'</button></div>':'<div class="r"><span>O‘yinlar</span>'+seg('n',NS,O.own!==''?'':O.n)+'</div><div class="r"><span></span><input id="ldOwn" class="'+(O.own!==''?'on':'')+'" type="number" inputmode="numeric" min="1" max="200" placeholder="O‘zim yozaman (1–200)" value="'+esc(O.own)+'"></div>')+
   '<div class="mu" id="ldInf" style="margin:6px 0 0 78px">'+info()+'</div><div class="r"><span>Efir</span>'+seg('v',[1,0],O.pub,function(x){return x?'Hamma ko‘radi':'Faqat admin';})+'</div><div class="r"><button class="b go" data-la="start"'+(busy||!V.token?' disabled':'')+'>Matchni boshlash</button></div><div class="er" id="ldEr">'+esc(err)+'</div></div>';
  if(m)h+='<div class="cd"><b>Dragon — '+esc(m.opp)+'</b> <span class="mu">'+lb(m.tc)+(m.pos==='idf'?' · IDF 780':'')+'</span><div class="sc"><div>Dragon<b>'+m.w+'</b></div><div>Durang<b>'+m.d+'</b></div><div>'+esc(m.opp)+'<b>'+m.l+'</b></div></div><div class="mu" style="text-align:center;margin-top:4px">'+(m.room?m.games.length+1+'-o‘yin ketyapti · ':'')+m.games.length+' / '+m.n+(m.note?'<br>'+esc(m.note):'')+'</div>'+
   (on?'<div class="r"><button class="b st" data-la="stop"'+(busy?' disabled':'')+'>To‘xtatish</button><button class="b go" data-la="live"'+(m.room?'':' disabled')+'>Efirni ochish</button></div>'+(err?'<div class="er">'+esc(err)+'</div>':''):'')+games(m)+'</div>';
  (V.hist||[]).slice(0,10).forEach(function(x,i){h+='<div class="cd"><button class="ar" style="margin:0" data-lh="'+i+'"><span></span><span>Dragon — '+esc(x.opp)+'<br><span class="mu">'+lb(x.tc)+(x.pos==='idf'?' · IDF 780':'')+' · '+x.games.length+' o‘yin</span></span><b>+'+x.w+' ='+x.d+' −'+x.l+'</b></button>'+(draw.h===i?games(x):'')+'</div>';});
  el.innerHTML=h;
}
function part(){var i=el.querySelector('#ldInf'),q=el.querySelector('#ldHint');if(i)i.textContent=info();if(q)q.innerHTML=hint();}
function run(p,b){if(busy)return;busy=true;err='';draw();return api(p,b).then(function(j){V=j;if(p==='token')key=false;}).catch(function(e){err=e.message;}).then(function(){busy=false;draw();});}
function load(){api('state').then(function(j){V=j;draw.soft=1;draw();draw.soft=0;}).catch(function(e){if(!V){err=e.message;draw();}});}
function replay(k){
  fetch('/api/archive/replay?key='+k,{cache:'no-store',headers:{'x-init-data':init()}}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(g){
    (window.spWsGame||window.spBoardOpen)({white:g.w,black:g.b,winner:g.win,start:g.o,first:g.f,moves:g.m.map(function(x){return {from:{r:x[0],c:x[1]},to:{r:x[2],c:x[3]},captures:(x[4]||[]).map(function(y){return {r:y[0],c:y[1]};})};})});
  }).catch(function(){err='Partiyani yuklab bo‘lmadi';draw();});
}
function script(ok,src,cb){if(ok())return cb();var s=document.createElement('script');s.src=src;s.onload=cb;document.head.appendChild(s);}
function click(e){
  e.stopPropagation();var b=e.target.closest('button');if(!b||b.disabled)return;var d=b.dataset;
  if(d.lo){O.opp=d.lo;O.oth='';}if(d.lm)O.pm=d.lm;if(d.ln){O.n=+d.ln;O.own='';}if(d.lv)O.pub=+d.lv;if(d.lh)draw.h=draw.h===+d.lh?-1:+d.lh;if(d.lg)return replay(d.lg);
  if(d.la==='key'){key=true;}
  if(d.la==='tok'){var t=el.querySelector('#ldTok');if(t.value.trim())run('token',{t:t.value.trim()});t.value='';return;}
  if(d.la==='tc'){if(window.nvTcPick)window.nvTcPick(O.tc,O.pos,function(t,p){O.tc=t;O.pos=p;keep();draw();});return;}
  if(d.la==='pick'){script(function(){return window.spIdfPick;},'/idfpick.js',function(){window.spIdfPick(O.ids,function(l){O.ids=l;keep();draw();},100);});return;}
  if(d.la==='start'){var n=cnt();if(sel()&&!n)err='Avval pozitsiyalarni tanlang';else if(!(n>=1&&n<=200))err='O‘yinlar soni 1 dan 200 gacha bo‘lsin';else if(fit())err=fit();else return run('start',{opp:who(),tc:O.tc,pos:O.pos,ids:sel()?O.ids:[],n:n,pub:!!O.pub});draw();return;}
  if(d.la==='stop')return run('stop',{});
  if(d.la==='live'){var r=V.m&&V.m.room,x=document.getElementById('bdX');if(!r)return;if(x)x.click();if(window.rcOpen)window.rcOpen(r);return;}
  err='';keep();draw();
}
window.spLdPanel=function(host){
  if(!el){el=document.createElement('div');el.id='ldP';el.onclick=click;el.oninput=function(e){if(e.target.id==='ldOth'){O.oth=e.target.value;keep();part();e.target.className=O.oth?'on':'';[].forEach.call(el.querySelectorAll('[data-lo]'),function(b){b.className='b'+(!O.oth&&b.dataset.lo===O.opp?' on':'');});}if(e.target.id==='ldOwn'){O.own=e.target.value;keep();part();[].forEach.call(el.querySelectorAll('[data-ln]'),function(b){b.className='b'+(O.own===''&&+b.dataset.ln===O.n?' on':'');});}};}
  if(el.parentNode!==host)host.appendChild(el);draw();if(Date.now()-T>1500){T=Date.now();load();}
};
setInterval(function(){if(el&&el.isConnected&&!busy&&!document.hidden){T=Date.now();load();}},3000);
})();
