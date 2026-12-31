;(function(){
'use strict';
// idfpick.js — IDF 780 pozitsiyalarini rasmi bilan tanlash oynasi: spIdfPick(tanlangan id lar, cb(id lar), eng ko'pi)
var HD=['II-7','XXV-1','XI-20','XIII-1','XIV-25','VII-3','VIII-23','XXIV-23','XXIX-26'];
function css(){
  if(document.getElementById('spIpCss'))return;var s=document.createElement('style');s.id='spIpCss';
  s.textContent='#spIp{position:fixed;inset:0;z-index:2147483400;background:#12122b;color:#fff;overflow:auto;padding:calc(env(safe-area-inset-top) + 14px) 14px 0;box-sizing:border-box;font:14px/1.35 system-ui,sans-serif}#spIp *{box-sizing:border-box}#spIp .w{max-width:760px;margin:0 auto}#spIp .hd{display:flex;align-items:center;gap:12px;font-size:21px;font-weight:800}#spIp .hd button{background:none;border:0;color:#fff;font-size:26px;padding:0 6px}'+
  '#spIp .tb{display:flex;gap:6px;overflow-x:auto;margin:12px 0 8px;scrollbar-width:none}#spIp .tb button,#spIp .r button{height:38px;border:0;border-radius:9px;background:#262a63;color:#fff;font:600 13px system-ui,sans-serif;padding:0 11px}#spIp .tb button{flex:none}#spIp .tb .on{background:#7c6cf0}#spIp .r{display:flex;gap:6px}#spIp .r button{flex:1;background:#343a80}'+
  '#spIp .pg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0 14px}#spIp .pg button{border:2px solid transparent;border-radius:10px;background:#1f2147;color:#fff;padding:5px;font:inherit;min-width:0}#spIp .pg .on{border-color:#7fb847}#spIp .pg em{display:block;font-style:normal;font-size:12px;margin-top:4px;font-weight:600}'+
  '#spIp .pf{position:sticky;bottom:0;padding:8px 0 calc(env(safe-area-inset-bottom) + 12px);background:#12122b}#spIp .pf button{width:100%;height:48px;border:0;border-radius:12px;background:#5f9a2f;color:#fff;font:700 16px system-ui,sans-serif}'+
  '.spMb{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-template-rows:repeat(8,minmax(0,1fr));aspect-ratio:1;width:100%;border-radius:5px;overflow:hidden}.spMb i{display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;background:#f0d9b5}.spMb i.d{background:#b58863}.spMb i.l{background:#cda73f}.spMb s{width:82%;height:82%;border-radius:50%;display:flex;align-items:center;justify-content:center;box-sizing:border-box;text-decoration:none}.spMb .p1,.spMb .p3{background:#eee;border:1.5px solid #c9c9c9}.spMb .p2,.spMb .p4{background:#1b1b1d;border:1.5px solid #3c3c42}.spMb .p3{background:radial-gradient(circle,#e79a12 0 36%,#0003 39% 44%,#eee 46%);border-color:#e79a12}.spMb .p4{background:radial-gradient(circle,#f5b82e 0 36%,#0006 39% 44%,#1b1b1d 46%);border-color:#f5b82e}.spMb s.im{background:center/contain no-repeat;border:0;border-radius:0;width:88%;height:88%}';
  document.head.appendChild(s);
}
// bd — 64 ta raqam: 0 bo'sh, 1 oq, 2 qora, 3 oq damka, 4 qora damka
// Damka belgisi :after bilan emas, donaning o'zida: bosh sahifa uslubi (navbar.js) hamma ::after ni o'chiradi.
// O'yinchi do'kon toshini tanlagan bo'lsa — o'sha to'plamning rasmi (damkasi bilan), rasm yuklangunicha oddiy dona.
var IMG={};
function rasm(v){var id=window.spEqId;if(!id||id==='-')return '';if(IMG[id]===undefined){IMG[id]=0;var im=new Image();im.onload=function(){IMG[id]=1;};im.src='/api/shop/img?id='+encodeURIComponent(id)+'&k=wk';}
  return IMG[id]?' im" style="background-image:url(\'/api/shop/img?id='+encodeURIComponent(id)+'&amp;k='+['w','b','wk','bk'][v-1]+'\')':'';}
function board(bd,last){css();for(var h='<span class="spMb">',i=0;i<64;i++){var v=+bd.charAt(i)||0,d=((i>>3)+i%8)%2;h+='<i class="'+(d?'d':'')+(last&&last.indexOf(i)>=0?' l':'')+'">'+(v?'<s class="p'+v+rasm(v)+'"></s>':'')+'</i>';}return h+'</span>';}
function of32(b){for(var o='',i=0;i<64;i++){var v=((i>>3)+i%8)%2?b.charAt(i>>1):'.';o+=v==='w'?1:v==='b'?2:v==='W'?3:v==='B'?4:0;}return o;}
function list(cb){var g=null;try{g=IDF780;}catch(e){}if(g)return cb(g);var s=document.createElement('script');s.src='/idf780.js';s.onload=function(){try{cb(IDF780);}catch(e){cb(null);}};s.onerror=function(){cb(null);};document.head.appendChild(s);}
window.spMiniBd=board;
window.spIdfPick=function(cur,cb,max){list(function(X){
  if(!X)return;css();max=max||100;var S={},tb=0,T=[],by={};(cur||[]).forEach(function(k){S[k]=1;});
  X.forEach(function(o){var t=o.id.split('-')[0];if(!by[t]){by[t]=[];T.push(t);}by[t].push(o);});
  var d=document.createElement('div');d.id='spIp';document.body.appendChild(d);
  function L(){return tb<0?X.filter(function(o){return HD.indexOf(o.id)>=0;}):by[T[tb]];}
  function n(){return Object.keys(S).length;}
  function foot(){var f=d.querySelector('.pf button');f.textContent=n()?'Tayyor · '+n()+' ta = '+n()*2+' o‘yin':'Tayyor';}
  function draw(){
    d.innerHTML='<div class="w"><div class="hd"><button data-a="x" aria-label="Orqaga">←</button>IDF 780</div><div class="tb"><button data-t="-1" class="'+(tb<0?'on':'')+'">Dragon yutqazgan 9 ta</button>'+T.map(function(t,i){return '<button data-t="'+i+'" class="'+(tb===i?'on':'')+'">'+t+'</button>';}).join('')+'</div><div class="r"><button data-a="all">'+(tb<0?'Shu 9 tasini':'Shu jadval hammasini')+' tanlash</button><button data-a="clr">Tozalash</button></div><div class="pg">'+L().map(function(o){return '<button data-id="'+o.id+'" class="'+(S[o.id]?'on':'')+'">'+board(of32(o.board))+'<em>'+o.id+(o.side==='b'?' · qora yuradi':'')+'</em></button>';}).join('')+'</div><div class="pf"><button data-a="x"></button></div></div>';foot();
    var t=d.querySelector('.tb .on');if(t)t.parentNode.scrollLeft=t.offsetLeft-120;
  }
  function full(){var f=d.querySelector('.pf button');f.textContent='Ko‘pi bilan '+max+' ta pozitsiya';setTimeout(function(){if(d.isConnected)foot();},1400);}
  d.onclick=function(e){var b=e.target.closest('button');if(!b)return;var q=b.dataset;
    if(q.t){tb=+q.t;draw();d.scrollTop=0;return;}
    if(q.id){if(S[q.id])delete S[q.id];else{if(n()>=max)return full();S[q.id]=1;}b.className=S[q.id]?'on':'';foot();return;}
    if(q.a==='clr'){S={};draw();return;}
    if(q.a==='all'){var F=false;L().forEach(function(o){if(!S[o.id]){if(n()<max)S[o.id]=1;else F=true;}});draw();if(F)full();return;}
    if(q.a==='x'){d.remove();cb(Object.keys(S));}
  };
  draw();
});};
})();
