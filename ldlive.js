;(function(){
'use strict';
// ldlive.js — bosh sahifadagi jonli karta: Dragonning Lidraughts'dagi matchi (server: ldmatch.js). Match yo'q bo'lsa karta ham yo'q.
var D=null,at=0,next=0,box=null,busy=false;
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';';});};
var tl=function(t){var p=String(t).split('+');if(+p[0]>0&&+p[0]<1)return +p[0]*60+' s'+(p[1]==='0'?'':'+'+p[1]);return p[1]==='0'?p[0]+' daq':t;};
function css(){var s=document.createElement('style');s.id='ldCss';s.textContent='#lbPanel #hzHero #ldCard{order:3!important;grid-column:1/-1!important}#ldCard{display:flex;gap:11px;align-items:center;width:100%;box-sizing:border-box;margin:0 0 10px;padding:10px;border:1px solid #8b7cf6;border-radius:18px;background:linear-gradient(135deg,#3b2f9e,#232a6e 60%,#1b2054);color:#fff;font:14px/1.35 system-ui,sans-serif;text-align:left;cursor:pointer}'+
 '#ldCard .bd{width:124px;flex:none}#ldCard .x{flex:1;min-width:0}#ldCard .t{display:flex;align-items:center;gap:6px;font-size:12px;color:#d6d2ff;white-space:nowrap}#ldCard .tg{background:#d63b4a;color:#fff;border-radius:6px;padding:1px 7px;font-weight:600}#ldCard .p{display:flex;align-items:center;gap:7px;margin-top:6px;font-weight:600;font-size:14.5px}#ldCard .p span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ldCard .p u{width:13px;height:13px;border-radius:50%;flex:none;background:#fff}#ldCard .p u.k{background:#111;box-shadow:0 0 0 1px #888}#ldCard .p em{font-style:normal;background:#ffffff1f;border-radius:7px;padding:1px 7px;font-size:13.5px;font-variant-numeric:tabular-nums}#ldCard .p em.on{background:#2f9d5c}#ldCard .f{display:flex;align-items:center;justify-content:space-between;margin-top:8px;font-size:12.5px;color:#d6d2ff}#ldCard .f b{background:#7c6cf0;color:#fff;border-radius:9px;padding:5px 13px;font-size:13px}';document.head.appendChild(s);}
function clk(c){var g=D.g,ms=g.clock[c];if(g.run&&g.turn===c)ms-=Date.now()-at;ms=Math.max(0,ms);var s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+('0'+s%60).slice(-2);}
function seen(){return !document.hidden&&!!(document.getElementById('nvDuo')||{}).offsetParent;}
function draw(){
  if(!D||!D.on){if(box){box.remove();box=null;}return;}
  var duo=document.getElementById('nvDuo');if(!duo||!window.spMiniBd)return;
  if(!document.getElementById('ldCss'))css();
  if(!box){box=document.createElement('div');box.id='ldCard';box.setAttribute('role','button');box.onclick=function(){if(D&&D.g&&window.rcOpen)window.rcOpen(D.g.id);};}
  if(box.parentNode!==duo.parentNode)duo.parentNode.insertBefore(box,duo.nextSibling);
  var g=D.g,row=function(c){var on=g.turn===c&&!g.over;return '<div class="p"><u class="'+(c==='black'?'k':'')+'"></u><span>'+esc(g[c])+'</span><em class="'+(on?'on':'')+'" data-c="'+c+'">'+clk(c)+'</em></div>';};
  var drg=D.w+D.d/2,op=D.l+D.d/2,key=[g.id,g.bd,g.turn,g.over,D.k,D.n,drg,op,g.spec,window.spEqId].join();
  if(box._k!==key){box._k=key;box.innerHTML='<div class="bd">'+window.spMiniBd(g.bd,g.last)+'</div><div class="x"><div class="t"><i class="tg" style="font-style:normal">Jonli</i>'+D.k+'-o‘yin / '+D.n+' · '+esc(tl(g.tc))+'</div>'+row('white')+row('black')+'<div class="f"><span>DragonBOT '+drg+' : '+op+(g.spec?'<br>'+g.spec+' tomoshabin':'')+'</span><b>Ko‘rish</b></div></div>';}
  else [].forEach.call(box.querySelectorAll('[data-c]'),function(e){var t=clk(e.getAttribute('data-c'));if(e.textContent!==t)e.textContent=t;});
}
function tick(){
  draw();if(busy||Date.now()<next||!seen())return;busy=true;
  fetch('/api/ld/live',{cache:'no-store'}).then(function(r){return r.json();}).then(function(j){D=j;at=Date.now();next=at+(j.on?2000:20000);
    if(j.on&&!window.spMiniBd&&!tick.s){tick.s=1;var s=document.createElement('script');s.src='/idfpick.js';s.onload=draw;document.head.appendChild(s);}
  }).catch(function(){next=Date.now()+20000;}).then(function(){busy=false;draw();});
}
setInterval(tick,500);
})();
