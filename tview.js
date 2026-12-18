;(function () {
  if(window.spPod)return;
  function e(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
  window.spPod=function(t){
    var box=document.getElementById('tvPod'),live=document.getElementById('tvLive');
    if(live&&live.parentNode)live.parentNode.style.display=t.status==='finished'?'none':'';
    if(!box)return;
    if(t.status!=='finished'||(window.__tvPg||{})[String(t.id)]>0){box.innerHTML='';return;}
    var top=(t.players||[]).filter(p=>p.games>0).slice(0,3),aw=t.awards||[],med=['🥇','🥈','🥉'];
    box.innerHTML=top.length?'<div class="tvSec"><div style="display:grid;grid-template-columns:repeat('+top.length+',minmax(0,1fr));gap:6px;padding:4px 0">'+(top.length===3?[1,0,2]:top.map((p,i)=>i)).map(i=>{var p=top[i],a=aw.find(x=>String(x.uid)===String(p.uid));return '<div style="min-width:0;text-align:center;padding:7px 3px;border:1px solid '+(i===0?'#bda052':'rgba(255,255,255,.15)')+';border-radius:9px;background:rgba(255,255,255,.04)"><div style="font-size:20px">'+med[i]+'</div><div style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+e(p.name)+'</div><div style="font-size:14px;font-weight:700">'+e(p.score||0)+' ochko</div>'+(a&&a.amt>0?'<div style="font-size:12px;color:#e7c36c">🪙 '+e(a.amt)+'</div>':'')+'</div>';}).join('')+'</div></div>':'';
  };
})();

;(function(){
  if (window.__tvInit) return; window.__tvInit = 1;
  function g(id){ return document.getElementById(id); }
  function L(){ return window.__lb || null; }
  function St(){ var l = L(); try { return l ? l.S : null; } catch(e){ return null; } }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(x){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]; }); }
  function findT(id){ var s = St(); if (!s || !s.tournaments) return null; for (var i = 0; i < s.tournaments.length; i++) if (String(s.tournaments[i].id) === String(id)) return s.tournaments[i]; return null; }
  function meUid(){ var s = St(); return s && s.me ? String(s.me.uid) : ''; }
  function myP(t){ var u = meUid(), ps = t.players || []; for (var i = 0; i < ps.length; i++) if (String(ps[i].uid) === u) return ps[i]; return null; }
  function joined(t){ var p = myP(t); return !!(p && !p.withdrawn); }
  function send(m){ var l = L(); if (l && l.send) l.send(m); }
  function fmt(ms){ ms = Math.max(0, ms); var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function hm(ts){ var d = new Date(ts); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }

  var CSS =
  "#tvP{position:fixed;inset:0;z-index:2147481500;display:none;flex-direction:column;color:#eafff0;background:radial-gradient(circle at 15% 8%,rgba(80,200,120,.22),transparent 40%),radial-gradient(circle at 90% 85%,rgba(40,160,90,.2),transparent 45%),linear-gradient(160deg,#06281a,#0b3b24 45%,#04170f)}" +
  "#tvP.on{display:flex}" +
  ".tvHead{display:flex;align-items:center;gap:8px;padding:12px;background:rgba(3,25,14,.9);border-bottom:1px solid rgba(110,230,150,.25)}" +
  ".tvIc{width:42px;height:42px;min-height:0!important;padding:0!important;border-radius:12px!important;background:rgba(5,40,22,.9)!important;color:#dfffe8!important;border:1px solid rgba(90,210,130,.45)!important;font-size:18px}" +
  ".tvTit{flex:1;min-width:0}.tvTit b{display:block;font-size:18px;color:#ffd76a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tvTit small{color:#9fe3b4;font-size:13px}" +
  "#tvBody{flex:1;overflow-y:auto;padding:12px 12px 100px;-webkit-overflow-scrolling:touch}" +
  ".tvInfo{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}" +
  ".tvChip{background:rgba(20,80,50,.6);border:1px solid rgba(110,230,150,.3);border-radius:999px;padding:5px 10px;font-size:13px}" +
  ".tvSec{background:linear-gradient(180deg,rgba(10,60,35,.92),rgba(5,35,20,.95));border:1px solid rgba(110,230,150,.3);border-radius:18px;padding:12px;margin-bottom:12px;box-shadow:0 8px 24px rgba(0,0,0,.35)}" +
  ".tvSh{display:flex;align-items:center;gap:6px;font-weight:800;font-size:15px;margin-bottom:8px}.tvSh span{color:#9fe3b4;font-weight:600}.tvSh i{margin-left:auto;font-style:normal;color:#9fe3b4}" +
  "#tvChatH{cursor:pointer}" +
  "#tvMsgs{max-height:170px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:2px}" +
  ".tvM{max-width:82%;align-self:flex-start;background:rgba(3,30,16,.85);border:1px solid rgba(90,210,130,.25);border-radius:14px 14px 14px 4px;padding:6px 10px;font-size:14px;word-wrap:break-word}" +
  ".tvM.me{align-self:flex-end;background:linear-gradient(180deg,#2a9d52,#1c7a3c);border-color:#5ee08a;border-radius:14px 14px 4px 14px}" +
  ".tvM b{display:block;font-size:12px;color:#ffd76a}.tvM small{display:block;text-align:right;font-size:10px;opacity:.6}" +
  ".tvIn{display:flex;gap:8px;margin-top:8px}" +
  ".tvIn input{flex:1;min-width:0;background:rgba(3,30,16,.85);color:#eafff0;border:1px solid rgba(90,210,130,.45);border-radius:14px;padding:10px 12px;outline:none}" +
  ".tvIn button{min-height:0!important;width:46px;border-radius:14px!important;background:linear-gradient(180deg,#45d873,#1e9e45)!important;color:#fff!important;border:0!important;font-size:18px}" +
  ".tvLive{display:flex;gap:10px;overflow-x:auto;padding-bottom:4px}" +
  ".tvG{flex:0 0 auto;width:170px;background:rgba(3,30,16,.85);border:1px solid rgba(90,210,130,.35);border-radius:14px;padding:10px;position:relative}" +
  ".tvG .lv{position:absolute;top:8px;right:8px;font-size:11px;color:#ff6b6b;font-weight:800}" +
  ".tvG .n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px;margin:3px 0;padding-right:4px}" +
  ".tvG button{width:100%;min-height:0!important;margin-top:8px;padding:7px!important;border-radius:10px!important;background:rgba(46,180,90,.25)!important;color:#bfffd2!important;border:1px solid rgba(94,224,138,.5)!important;font-weight:700}" +
  ".tvEmpty{color:#9fe3b4;font-size:13px;padding:6px 2px}" +
  ".tvTb{width:100%;border-collapse:collapse;font-size:14px}" +
  ".tvTb th{color:#9fe3b4;font-size:11px;text-transform:uppercase;letter-spacing:.5px;text-align:left;padding:6px 4px;border-bottom:1px solid rgba(110,230,150,.25)}" +
  ".tvTb th.r,.tvTb td.r{text-align:right}" +
  ".tvTb td{padding:9px 4px;border-bottom:1px solid rgba(110,230,150,.1)}" +
  ".tvTb tr.me td{background:rgba(94,224,138,.14)}" +
  ".tvTb .sc{color:#ffd76a;font-weight:800;white-space:nowrap}.tvFireSlot{display:inline-block;width:16px;margin-left:2px;text-align:center;font-size:12px}" +
  ".tvFoot{position:absolute;left:0;right:0;bottom:0;padding:10px 12px calc(12px + env(safe-area-inset-bottom));display:flex;gap:8px;background:linear-gradient(180deg,transparent,rgba(3,20,11,.96) 35%)}" +
  ".tvFoot button{flex:1;min-height:50px;border-radius:16px!important;font-weight:800;font-size:16px;border:0!important;color:#fff!important}" +
  ".tvJ{background:linear-gradient(180deg,#45d873,#1e9e45)!important;box-shadow:0 4px 16px rgba(40,200,90,.45)}" +
  ".tvL{background:linear-gradient(180deg,#e05555,#a92e2e)!important}" +
  ".tvS{background:linear-gradient(180deg,#f0c14b,#c08a1c)!important;color:#1a1205!important}" +
  ".tvD{background:#2b3a31!important;color:#9fb5a6!important}" +
  ".tvRow{display:flex;gap:8px;margin-top:10px}" +
  ".tvRow button{flex:1;min-height:44px!important;border-radius:14px!important;font-weight:800;border:0!important;color:#fff!important}" +
  ".tvCJ{background:linear-gradient(180deg,#45d873,#1e9e45)!important}" +
  ".tvCL{background:linear-gradient(180deg,#e05555,#a92e2e)!important}" +
  ".tvCE{background:rgba(255,215,106,.15)!important;color:#ffd76a!important;border:1px solid rgba(255,215,106,.55)!important}";

  var HTML =
  '<div class="tvHead"><button class="tvIc" id="tvBack">←</button><div class="tvTit"><b id="tvName"></b><small id="tvSub"></small></div><button class="tvIc" id="tvRef">🔄</button><b class="tvSwCd" id="tvSwCd"></b></div>' +
  '<div class="tvSwTabs" id="tvSwTabs"></div>' +
  '<div id="tvBody">' +
    '<div class="tvInfo" id="tvInfo"></div>' +
    '<div class="tvSec" id="tvChatSec"><div class="tvSh" id="tvChatH">💬 Chat <span id="tvChatN"></span><i id="tvChatArr">▾</i></div>' +
      '<div id="tvChatBox"><div id="tvMsgs"></div><div class="tvIn"><input id="tvTxt" maxlength="200" placeholder="Xabar yozing..."><button id="tvSend">➤</button></div></div></div>' +
    '<div class="tvSec"><div class="tvSh">🔴 Live o‘yinlar <span id="tvLiveN"></span></div><div id="tvLive" class="tvLive"></div></div>' +
    '<div id="tvPod"></div>' + '<div class="tvSec"><div class="tvSh">🏅 Jadval</div><div id="tvTable"></div></div>' +
    '<div id="tvSwT" class="tvSwPane"></div><div id="tvSwPr" class="tvSwPane"></div>' +
  '</div>' +
  '<div class="tvFoot" id="tvFoot"></div>';


  // ♟ Swiss joylashuvi (#tvP.sw) — bosh sahifa ranglari (to'q ko'k + oltin), to'liq kenglik, chiziqli belgilar (emoji emas)
  var SWI = 'html body #tvP.sw ', NV = '#0b1046', NV2 = '#111a5c', LN = 'rgba(140,150,235,.16)', MU2 = '#9aa3dc', GD = '#a78bfa';
  CSS +=
  ".tvSwCd,.tvSwTabs,.tvSwPane{display:none}" +
  "html body #tvP.sw{background:" + NV + "!important;color:#fff!important}" +
  SWI + "#tvRef," + SWI + "#tvLive," + SWI + "#tvTable," + SWI + "#tvPod," + SWI + "#tvInfo{display:none!important}" +
  SWI + "#tvBody>.tvSec{display:none!important}" +
  SWI + "#tvBody{padding:0 0 90px!important}" +
  SWI + ".tvHead{background:" + NV2 + "!important;border-bottom:1px solid " + LN + "!important;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 10px!important}" +
  SWI + ".tvIc{background:rgba(255,255,255,.07)!important;border:1px solid " + LN + "!important;box-shadow:none!important;color:#dfe4ff!important}" +
  SWI + "#tvChatBtn{font-size:0!important;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23dfe4ff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z'/%3E%3C/svg%3E\")!important;background-repeat:no-repeat!important;background-position:center!important;background-size:21px!important}" + SWI + "#tvChatBtn b{font-size:11px}" +
  SWI + ".tvTit b{color:" + GD + "!important;display:flex!important;align-items:center;gap:6px}" + SWI + ".tvTit b svg{flex:none;width:18px;height:18px}" +
  SWI + ".tvTit small{color:" + MU2 + "!important}" +
  SWI + ".tvSwCd{display:block;flex:none;font-size:14px;font-weight:800;color:#dfe4ff;border:1px solid rgba(140,150,235,.45);background:rgba(255,255,255,.05);border-radius:999px;padding:6px 12px}" +
  SWI + ".tvSwCd.t{color:#1a1200;background:" + GD + ";border-color:" + GD + "}" +
  SWI + ".tvSwTabs{display:flex;gap:8px;padding:10px 12px;background:" + NV + "}" +
  SWI + ".tvSwTabs button{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;min-height:0!important;padding:11px 0!important;border-radius:14px!important;background:" + NV2 + "!important;border:1px solid " + LN + "!important;box-shadow:none!important;color:" + MU2 + "!important;font-weight:800;font-size:14px;letter-spacing:.3px}" +
  SWI + ".tvSwTabs button svg{width:17px;height:17px}" +
  SWI + ".tvSwTabs button.on{color:" + GD + "!important;border-color:" + GD + "!important;background:rgba(167,139,250,.12)!important}" +
  SWI + ".tvSwTabs button u{text-decoration:none;font-size:12px;min-width:22px;padding:1px 6px;border-radius:999px;background:" + GD + ";color:#1a1200}" +
  "html body #tvP.sw[data-swt=tb] #tvSwT,html body #tvP.sw[data-swt=pr] #tvSwPr{display:block}" +
  SWI + ".tvSwR{display:grid;grid-template-columns:22px 44px minmax(0,1fr);gap:10px;align-items:start;padding:11px 14px 11px 8px;border-bottom:1px solid " + LN + "}" +
  SWI + ".tvSwR.me{background:rgba(167,139,250,.12);box-shadow:inset 3px 0 0 " + GD + "}" + SWI + ".tvSwR.wd{opacity:.5}" +
  SWI + ".tvSwRk{font-size:14px;color:" + MU2 + ";text-align:center;line-height:44px;font-weight:700}" +
  SWI + ".tvSwRk.m1{color:#f5c242}" + SWI + ".tvSwRk.m2{color:#cfd6e0}" + SWI + ".tvSwRk.m3{color:#d58a52}" +
  SWI + ".tvSwAv{width:44px;height:44px;border-radius:3px;overflow:hidden;flex:none;display:inline-flex;align-items:center;justify-content:center;background:#2b3a9e;color:#fff;font-weight:800;font-size:18px}" +
  SWI + ".tvSwAv img{width:100%;height:100%;object-fit:cover}" +
  SWI + ".tvSwM{min-width:0}" + SWI + ".tvSwNl{display:flex;align-items:baseline;gap:8px}" +
  SWI + ".tvSwNl b{flex:1;min-width:0;font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  SWI + ".tvSwNl em{font-style:normal;font-size:20px;font-weight:800;color:" + GD + "}" + SWI + ".tvSwBz{font-size:11px;color:#4ade80;font-weight:700}" +
  SWI + ".tvSwSub{font-size:13px;color:" + MU2 + ";margin-top:1px}" +
  SWI + ".tvSwG{display:flex;gap:10px;margin-top:5px;font-size:15px;font-weight:700;line-height:22px}" +
  SWI + ".tvSwG i{font-style:normal;min-width:10px;text-align:center}" + SWI + ".tvSwG .w{color:#4ade80}" + SWI + ".tvSwG .d{color:#e5e7ff}" + SWI + ".tvSwG .l{color:#6f78b8}" + SWI + ".tvSwG .b{color:#4ade80}" + SWI + ".tvSwG .n{color:#39408a}" +
  SWI + ".tvSwH{padding:4px 14px 8px;font-size:12px;font-weight:800;color:" + MU2 + ";letter-spacing:.4px}" +
  // juftlik: ikki o'yinchi ustma-ust (ism kesilmaydi), g'olibda «yutdi», o'ngda «Kuzatish»
  SWI + ".tvSwP{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 14px 10px 8px;border-bottom:1px solid " + LN + "}" +
  SWI + ".tvSwP.me{background:rgba(167,139,250,.12);box-shadow:inset 3px 0 0 " + GD + "}" +
  SWI + ".tvSwBn{font-size:14px;color:" + MU2 + ";text-align:center;font-weight:700}" +
  SWI + ".tvSwPs{min-width:0}" + SWI + ".tvSwPs>div{display:flex;align-items:center;gap:8px;min-width:0;padding:4px 0}" + SWI + ".tvSwPs>div+div{border-top:1px solid " + LN + "}" +
  SWI + ".tvSwPs .tvSwAv{width:28px;height:28px;font-size:12px}" +
  SWI + ".tvSwPs b{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:15px;font-weight:700}" +
  SWI + ".tvSwPs small{flex:none;color:" + MU2 + ";font-size:12px}" +
  SWI + ".tvSwPs i{flex:none;width:9px;height:9px;border-radius:2px}" + SWI + ".tvSwPs .cw{background:#fff}" + SWI + ".tvSwPs .cb{background:#000;border:1px solid #8f98d6}" +
  SWI + ".tvSwW{flex:none;font-size:11.5px;font-weight:800;padding:1px 7px;border-radius:6px;background:" + GD + ";color:#1a1200}" + SWI + ".tvSwW.d{background:rgba(255,255,255,.14);color:#e5e7ff}" +
  SWI + ".tvSwPc button{display:flex;align-items:center;gap:6px;min-height:0!important;padding:8px 12px!important;border-radius:10px!important;background:#1e3a8a!important;color:#cfe0ff!important;border:1px solid rgba(110,160,255,.45)!important;box-shadow:none!important;font-weight:800;font-size:13px}" +
  SWI + ".tvSwPc button svg{width:16px;height:16px}" +
  SWI + ".tvSwBy{flex:none;font-size:12px;font-weight:800;padding:4px 10px;border-radius:8px;background:rgba(110,160,255,.14);color:#9cc0ff}" +
  SWI + ".tvSwE{padding:12px 14px;color:" + MU2 + ";font-size:13px}" +
  SWI + ".tvSwLv{padding:18px 14px 8px;text-align:center}" +
  SWI + ".tvSwLv button{min-height:0!important;background:none!important;border:0!important;box-shadow:none!important;color:#f87171!important;font-weight:700;font-size:13px;text-decoration:underline;padding:6px!important}" +
  SWI + ".tvFoot{background:linear-gradient(180deg,transparent," + NV + " 35%)!important}";
  var st = document.createElement('style'); st.id = 'tvCss'; st.textContent = CSS; document.head.appendChild(st);

  var P = null, curId = null, chatOpen = true, lastMain = '', lastChat = '', timer = null, swTab = '';

  function build(){
    if (P) return;
    P = document.createElement('div'); P.id = 'tvP'; P.innerHTML = HTML; document.body.appendChild(P);
    g('tvBack').onclick = close;
    g('tvRef').onclick = function(){ lastMain = ''; lastChat = ''; render(); };
    g('tvChatH').onclick = function(){ chatOpen = !chatOpen; g('tvChatBox').style.display = chatOpen ? '' : 'none'; g('tvChatArr').textContent = chatOpen ? '▾' : '▸'; };
    g('tvSend').onclick = sendChat;
    g('tvTxt').onkeydown = function(e){ if (e.key === 'Enter') sendChat(); };
    P.addEventListener('dblclick', function(e){ var x = e.target.closest('.tvM[data-mid]'); if (x) send({ type: 'lbTChatLike', tid: curId, mid: x.getAttribute('data-mid') }); }); /*TVDBL*/
    P.addEventListener('click', function(e){
      var tb = e.target.closest('[data-swt]'); if (tb) { swTab = tb.getAttribute('data-swt'); lastMain = ''; render(); return; }
      var b = e.target.closest('[data-tv]'); if (!b) return;
      var a = b.getAttribute('data-tv');
      if (a === 'join') send({ type: 'lbTJoin', tid: curId });
      else if (a === 'leave') { if (confirm('Turnirdan chiqasizmi?')) send({ type: 'lbTLeave', tid: curId }); }
      else if (a === 'ann') { send({ type: 'lbTAnnList', tid: curId }); }
      else if (a === 'cancel') { if (confirm('Turnir o‘chirilsinmi? E’lon kanal va guruhlardan ham o‘chiriladi.')) send({ type: 'lbTCancel', tid: curId }); }
      else if (a === 'start') send({ type: 'lbTStart', tid: curId });
      else if (a === 'like') send({ type: 'lbTChatLike', tid: curId, mid: b.getAttribute('data-mid') }); /*TVLKC*/
      else if (a === 'watch') { var r = b.getAttribute('data-room'), l = L(); close(); if (l && l.go) l.go(r); }
    });
  }

  function sendChat(){
    var v = g('tvTxt').value.trim(); if (!v || !curId) return;
    send({ type: 'lbTChat', tid: curId, text: v });
    g('tvTxt').value = '';
  }

  function render(){
    if (!P || !curId) return;
    var t = findT(curId);
    if (!t) { g('tvSub').textContent = 'Turnir topilmadi yoki bekor qilingan'; return; }
    var now = Date.now(), ar = t.type === 'arena';
    g('tvSub').textContent =
      t.status === 'reg' ? (t.startAt ? '⏳ Boshlanishiga ' + fmt(t.startAt - now) : '📝 Ro‘yxat ochiq') :
      t.status === 'running' ? (ar ? (t.ending ? '⌛ Yakunlanmoqda' : '🔥 Tugashiga ' + fmt(t.endAt - now)) : '♟ Tur ' + t.round + '/' + t.rounds + (t.nextAt ? ' · keyingisi ' + fmt(t.nextAt - now) : '')) :
      '🏁 Turnir tugagan';
    var sw = isSw(t);
    if (sw) {   // ♟ Swiss: o'ngda yashil taymer (keyingi turgacha) yoki tur raqami — Arena sahifasidagidek
      var cd = g('tvSwCd'), nx = t.status === 'running' && t.nextAt > now ? fmt(t.nextAt - now) : (t.status === 'reg' && t.startAt > now ? fmt(t.startAt - now) : '');
      cd.textContent = nx || (t.status === 'running' ? t.round + ' / ' + t.rounds + ' tur' : ''); cd.classList.toggle('t', !!nx);
      cd.style.display = cd.textContent ? '' : 'none';
      g('tvSub').textContent = (t.status === 'reg' ? (t.startAt ? 'Boshlanishiga' : 'Ro‘yxat ochiq') : t.status === 'running' ? t.round + '-tur / ' + t.rounds + (nx ? ' · keyingi tur' : '') : 'Turnir tugadi') + ' · ' + (t.players || []).length + ' o‘yinchi';
    }
    var sig = JSON.stringify([t.status, t.players, t.boards, t.name, t.ending, meUid(), t.round, t.bye, swTab]);
    if (sig !== lastMain) { lastMain = sig; renderMain(t); }
    var cs = JSON.stringify(t.chat || []);
    if (cs !== lastChat) { lastChat = cs; renderChat(t); }
  }

  function renderMain(t){
    var ar = t.type === 'arena';
    g('tvName').textContent = (t.mix ? '🔀 ' : ar ? '⚔️ ' : t.type === 'olympic' ? '🏆 ' : '♟ ') + t.name;
    var MXN = { mm: '🧠 Xotira', sh: '⚫ Shashka', ug: '🏁 Ugolki', chess: '♟ Shaxmat', go: '⚪ Go', gomoku: '⭕ Gomoku', pod: '🔄 Poddavki' };
    var ch = t.mix ? ['🎯 Miks · shveytsar', '👥 ' + (t.players || []).length].concat(t.mix.map(function (x, i) { var n = i + 1, cur = t.status === 'running' && t.round === n; return (cur ? '▶ ' : (t.status === 'finished' || (t.status !== 'reg' && n < t.round)) ? '✅ ' : n + '. ') + (MXN[x] || x); }))
      : ['🎯 ' + (ar ? 'Arena' : t.type === 'olympic' ? 'Olimpiya' : 'Swiss'), '⏱ ' + t.tc, '👥 ' + (t.players || []).length];
    if (t.prize) ch.push('🪙 ' + t.prize + (t.places ? ' (' + t.places + ' o‘ringa)' : ''));
    if ((ar || t.type === 'swiss') && t.berserk) ch.push('⚡ Berserk'); if(t.type==='swiss'&&t.fire)ch.push('🔥 Olov');
    if (t.startAt && t.status === 'reg') ch.push('🕐 ' + hm(t.startAt));
    if (t.creatorName) ch.push('👤 ' + t.creatorName);
    g('tvInfo').innerHTML = ch.map(function(x){ return '<span class="tvChip">' + esc(x) + '</span>'; }).join('');

    var live = (t.boards || []).filter(function(b){ return !b.done; });
    g('tvLiveN').textContent = live.length ? '(' + live.length + ')' : '';
    g('tvLive').innerHTML = live.length ? live.map(function(b){
      return '<div class="tvG"><span class="lv">● LIVE</span><div class="n">⚪ ' + esc(b.whiteName) + '</div><div class="n">⚫ ' + esc(b.blackName) + '</div><button data-tv="watch" data-room="' + esc(b.roomId) + '">👁 Tomosha</button></div>';
    }).join('') : '<div class="tvEmpty">' + (t.status === 'running' ? 'Hozir jonli o‘yin yo‘q, juftlash kutilmoqda…' : 'O‘yinlar turnir boshlangach shu yerda chiqadi') + '</div>';

    var me = meUid(), M = ['🥇', '🥈', '🥉'], ps = t.players || [];
    var h = '<table class="tvTb"><tr><th>#</th><th>O‘yinchi</th><th class="r">O‘yin</th><th class="r">Ochko</th></tr>';
    ps.slice(0, 100).forEach(function(p, i){
      h += '<tr class="' + (String(p.uid) === me ? 'me' : '') + '"><td>' + (t.status === 'finished' && M[i] ? M[i] : (i + 1) + '.') /*TVRANK*/ + '</td><td>' + esc(p.name) + (p.busy ? ' 🎮' : '') + (p.withdrawn ? ' ⏸' : '') + '</td><td class="r">' + (p.games || 0) + '</td><td class="r sc">' + (p.score || 0) + '<span class="tvFireSlot">' + (t.status !== 'finished' && p.fire ? '🔥' : '') + '</span></td></tr>';
    });
    g('tvTable').innerHTML = ps.length ? h + '</table>' : '<div class="tvEmpty">Hali ishtirokchi yo‘q</div>';

    var f = '';
    if (t.status === 'finished') { f = '<button class="tvD" disabled>🏁 Turnir tugagan</button>'; try { window.spPod(t); } catch (e) {} }
    else {
      if (t.status === 'reg' && String(t.creatorUid) === me) f += '<button class="tvS" data-tv="start">▶ Boshlash</button>';
      if (t.status === 'reg' && St()?.me?.adm) f += '<button class="tvJ" data-tv="ann">📣 Guruhga yuborish</button>';
      if (t.status === 'reg' && (String(t.creatorUid) === me || window.__isAdmin)) f += '<button class="tvL" data-tv="cancel">🗑 Turnirni o‘chirish</button>';
      f += joined(t) ? '<button class="tvL" data-tv="leave">🚪 Chiqish</button>' : '<button class="tvJ" data-tv="join">✅ Qo‘shilish</button>';
    }
    g('tvFoot').innerHTML = f;
    swiss(t);
  }

  // ♟ SWISS — Arena sahifasi bilan bir xil joylashuv: to'liq kenglik, ikki bo'lim (Jadval / Juftliklar), chat — tepadagi 💬,
  // qatorda kvadrat avatar, ism, reyting, tur natijalari (1 ½ 0), o'ngda ochko. «Chiqish» — kichik, jadval ostida.
  function isSw(t){ return !!t && (t.type || 'swiss') === 'swiss' && !t.mix; }
  function avH(uid, nm){ var ch = esc(String(nm || '?').trim().charAt(0).toUpperCase() || '?'); return '<span class="tvSwAv">' + (uid ? '<img src="/api/av/' + encodeURIComponent(uid) + '" alt="" onerror="this.outerHTML=\'' + ch + '\'">' : ch) + '</span>'; }
  function ptsH(x){ return x === 1 ? '1' : x === 0.5 ? '½' : '0'; }
  var SVG = {
    cup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    medal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="15" r="5"/><path d="M8.5 11 6 3h4l2 4 2-4h4l-2.5 8"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'
  };
  function swiss(t){
    var on = isSw(t); P.classList.toggle('sw', on);
    if (!on) return;
    var bs0 = t.boards || [], live = bs0.filter(function(b){ return !b.done; }).length;
    if (swTab !== 'tb' && swTab !== 'pr') swTab = t.status === 'running' && bs0.length ? 'pr' : 'tb';   // ketayotgan turnir — avval juftliklar
    g('tvName').innerHTML = SVG.cup + '<span style="min-width:0;overflow:hidden;text-overflow:ellipsis">' + esc(t.name) + '</span>';
    g('tvSwTabs').innerHTML =
      '<button data-swt="pr" class="' + (swTab === 'pr' ? 'on' : '') + '">' + SVG.list + 'JUFTLIKLAR' + (live ? '<u>' + live + '</u>' : '') + '</button>' +
      '<button data-swt="tb" class="' + (swTab === 'tb' ? 'on' : '') + '">' + SVG.medal + 'JADVAL</button>';
    P.setAttribute('data-swt', swTab);
    var me = meUid(), fin = t.status === 'finished', ps = t.players || [], R = Math.max(t.rounds || 0, 1), byU = {};
    ps.forEach(function(p){ byU[String(p.uid)] = p; });
    // 🏅 Jadval
    var h = ps.length ? '' : '<div class="tvSwE">Hali ishtirokchi yo‘q</div>';
    ps.slice(0, 200).forEach(function(p, i){
      var rd = {}; (p.grid || []).forEach(function(x){ rd[x.rd] = x; });
      var cells = '';
      for (var k = 1; k <= R; k++) { var x = rd[k]; cells += x ? '<i class="' + (x.bye ? 'b' : x.pts === 1 ? 'w' : x.pts === 0.5 ? 'd' : 'l') + '">' + (x.bye ? '+' : ptsH(x.pts)) + '</i>' : '<i class="n">·</i>'; }
      var medal = fin && i < 3 && p.score > 0 ? ' m' + (i + 1) : '';
      h += '<div class="tvSwR' + (String(p.uid) === me ? ' me' : '') + (p.withdrawn ? ' wd' : '') + '"><span class="tvSwRk' + medal + '">' + (i + 1) + '</span>' + avH(p.uid, p.name) +
        '<div class="tvSwM"><div class="tvSwNl"><b>' + esc(p.name) + (p.busy ? ' <small class="tvSwBz">o‘ynamoqda</small>' : '') + '</b><em>' + (p.score || 0) + '</em></div>' +
        '<div class="tvSwSub">' + (p.elo ? p.elo + ' · ' : '') + 'Bx ' + (p.buch || 0) + '</div><div class="tvSwG">' + cells + '</div></div></div>';
    });
    if (!fin && joined(t)) h += '<div class="tvSwLv"><button data-tv="leave">Turnirdan chiqish</button></div>';
    g('tvSwT').innerHTML = h;
    // ⚔️ Juftliklar — ikki o'yinchi ustma-ust; o'ynalayotganlari tepada
    var bs = bs0.slice().sort(function(a, b){ return (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.board || 0) - (b.board || 0); });
    function line(uid, nm, col, badge){ var p = byU[String(uid)] || {}; return '<div><i class="' + col + '"></i>' + avH(uid, nm) + '<b>' + esc(nm) + '</b>' + (p.elo ? '<small>' + p.elo + '</small>' : '') + (badge || '') + '</div>'; }
    var pr = '<div class="tvSwH">' + (t.status === 'running' ? t.round + '-TUR' : fin ? 'OXIRGI TUR' : 'JUFTLIKLAR TUR BOSHLANGANDA CHIQADI') + '</div>';
    bs.forEach(function(b, i){
      var ww = b.done && b.winner === b.white, bw = b.done && b.winner === b.black, dr = b.done && !b.winner;
      var W = '<span class="tvSwW">yutdi</span>', D = '<span class="tvSwW d">durang</span>';
      pr += '<div class="tvSwP' + (String(b.white) === me || String(b.black) === me ? ' me' : '') + '"><span class="tvSwBn">' + (b.board || i + 1) + '</span><div class="tvSwPs">' +
        line(b.white, b.whiteName, 'cw', ww ? W : dr ? D : '') + line(b.black, b.blackName, 'cb', bw ? W : dr ? D : '') + '</div>' +
        '<div class="tvSwPc">' + (b.done ? '' : '<button data-tv="watch" data-room="' + esc(b.roomId) + '">' + SVG.eye + 'Kuzatish</button>') + '</div></div>';
    });
    if (t.bye && byU[String(t.bye)]) { var by = byU[String(t.bye)]; pr += '<div class="tvSwP"><span class="tvSwBn">' + (bs.length + 1) + '</span><div class="tvSwPs"><div>' + avH(by.uid, by.name) + '<b>' + esc(by.name) + '</b>' + (by.elo ? '<small>' + by.elo + '</small>' : '') + '</div></div><span class="tvSwBy">BYE</span></div>'; }
    if (!bs.length && t.status === 'running') pr += '<div class="tvSwE">Juftlash kutilmoqda…</div>';
    g('tvSwPr').innerHTML = pr;
    // pastki katta tugma: faqat qo'shilmaganlarga «Qo'shilish» va yaratuvchi/admin tugmalari; «Chiqish» jadval ostiga o'tdi
    var lv = g('tvFoot').querySelector('[data-tv="leave"]'); if (lv) lv.parentNode.removeChild(lv);
    g('tvFoot').style.display = g('tvFoot').children.length ? '' : 'none';
  }


  function renderChat(t){
    var c = t.chat || [], me = meUid(), box = g('tvMsgs');
    g('tvChatN').textContent = c.length ? '(' + c.length + ')' : '';
    var atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = c.length ? c.map(function(m){
      var mine = String(m.uid) === me;
      var lk = (m.likes || []).map(String), liked = lk.indexOf(me) >= 0; /*TVLKR*/
      return '<div class="tvM' + (mine ? ' me' : '') + '"' + (m.id ? ' data-mid="' + esc(m.id) + '"' : '') + '><b>' + (mine ? 'Siz' : esc(m.name)) + (String(m.uid) === String(t.creatorUid) ? ' 👑' : '') + '</b>' + esc(m.text) + '<small>' + (m.id ? '<span class="tvLk" data-tv="like" data-mid="' + esc(m.id) + '">' + (liked ? '❤️' : '🤍') + (lk.length ? ' ' + lk.length : '') + '</span>' : '<span></span>') + '<span>' + hm(m.at) + '</span></small></div>';
    }).join('') : '<div class="tvEmpty">Hali xabar yo‘q. Birinchi bo‘lib yozing!</div>';
    if (atBottom || !box.__init) { box.scrollTop = box.scrollHeight; box.__init = 1; }
  }

  function open(id){
    build(); curId = String(id); lastMain = ''; lastChat = ''; swTab = ''; g('tvMsgs').__init = 0;
    P.classList.add('on'); render();
    if (timer) clearInterval(timer); timer = setInterval(render, 1000);
  }
  function close(){
    if (P) P.classList.remove('on'); curId = null;
    if (timer) { clearInterval(timer); timer = null; }
  }
  window.tvOpen = open; window.tvClose = close;

  var pend = false;
  function decorate(){
    pend = false;
    var box = g('lbTs'); if (!box) return;
    var links = box.querySelectorAll('[data-a="tlink"]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i], id = a.getAttribute('data-id'), card = a.closest('.card');
      if (!card || card.querySelector('.tvRow')) continue;
      var t = findT(id); if (!t) continue;
      var old = card.querySelectorAll('[data-a="tj"],[data-a="tl"]');
      for (var k = 0; k < old.length; k++) old[k].parentNode.removeChild(old[k]);
      var row = document.createElement('div'); row.className = 'tvRow';
      row.innerHTML = (t.status === 'finished' ? '' : (joined(t)
        ? '<button class="tvCL" data-a="tl" data-id="' + esc(id) + '">🚪 Chiqish</button>'
        : '<button class="tvCJ" data-a="tj" data-id="' + esc(id) + '">✅ Qo‘shilish</button>')) +
        '<button class="tvCE" data-tvopen="1">🏟 Kirish ›</button>';
      card.appendChild(row);
      card.style.cursor = 'pointer';
      (function(tid){
        card.addEventListener('click', function(e){
          if (e.target.closest('[data-tvopen]')) return open(tid);
          if (e.target.closest('button,a,input,select,summary,label')) return;
          open(tid);
        });
      })(id);
    }
  }
  new MutationObserver(function(){ if (!pend) { pend = true; requestAnimationFrame(decorate); } })
    .observe(document.body, { childList: true, subtree: true });
})();
;(function(){
  if (document.getElementById('tvBlue')) return;
  var css =
  "#tvP{color:#eaf2ff!important;background:radial-gradient(circle at 15% 8%,rgba(80,150,255,.22),transparent 40%),radial-gradient(circle at 90% 85%,rgba(40,110,220,.2),transparent 45%),linear-gradient(160deg,#06183a,#0b2a5c 45%,#040f26)!important}" +
  ".tvHead{background:rgba(3,14,36,.92)!important;border-bottom-color:rgba(90,150,255,.3)!important}" +
  ".tvIc{background:rgba(8,30,70,.9)!important;color:#e3eeff!important;border-color:rgba(80,140,240,.5)!important}" +
  ".tvTit small,.tvSh span,.tvSh i,.tvEmpty,.tvTb th{color:#9cc2ff!important}" +
  ".tvChip{background:rgba(20,60,130,.6)!important;border-color:rgba(90,150,255,.35)!important}" +
  ".tvSec{background:linear-gradient(180deg,rgba(11,42,92,.92),rgba(6,24,58,.95))!important;border-color:rgba(90,150,255,.35)!important}" +
  ".tvM{background:rgba(4,18,46,.85)!important;border-color:rgba(80,140,240,.3)!important}" +
  ".tvM.me{background:linear-gradient(180deg,#2f7bf0,#1d57c4)!important;border-color:#6aa6ff!important}" +
  ".tvIn input{background:rgba(4,18,46,.85)!important;color:#eaf2ff!important;border-color:rgba(80,140,240,.5)!important}" +
  ".tvIn button,.tvJ{background:linear-gradient(180deg,#4d95ff,#2563d9)!important}" +
  ".tvJ{box-shadow:0 4px 16px rgba(47,123,240,.45)!important}" +
  ".tvG{background:rgba(4,18,46,.85)!important;border-color:rgba(80,140,240,.4)!important}" +
  ".tvG button{background:rgba(47,123,240,.25)!important;color:#cfe1ff!important;border-color:rgba(106,166,255,.55)!important}" +
  ".tvTb th{border-bottom-color:rgba(90,150,255,.3)!important}" +
  ".tvTb td{border-bottom-color:rgba(90,150,255,.12)!important}" +
  ".tvTb tr.me td{background:rgba(106,166,255,.16)!important}" +
  ".tvFoot{background:linear-gradient(180deg,transparent,rgba(3,12,32,.96) 35%)!important}";
  var s = document.createElement('style'); s.id = 'tvBlue'; s.textContent = css; document.head.appendChild(s);
})();

;(function(){ if (document.getElementById('tvLikeCss')) return; var s = document.createElement('style'); s.id = 'tvLikeCss'; s.textContent = '.tvM small{display:flex!important;justify-content:space-between;align-items:center;gap:10px;margin-top:2px}.tvLk{cursor:pointer;font-size:13px;opacity:1;padding:2px 6px;border-radius:10px;background:rgba(255,255,255,.08);user-select:none}.tvM.me b{color:#dbe9ff!important}'; document.head.appendChild(s); })();

;(function(){
  if (window.__tvRem) return; window.__tvRem = 1;
  function S(){ try { return window.__lb ? window.__lb.S : null; } catch(e){ return null; } }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(x){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]; }); }
  function me(){ var s = S(); return s && s.me ? String(s.me.uid) : ''; }
  function isIn(t){ var u = me(); return (t.players || []).some(function(p){ return String(p.uid) === u && !p.withdrawn; }); }
  function find(id){ var s = S(); if (!s || !s.tournaments) return null; for (var i = 0; i < s.tournaments.length; i++) if (String(s.tournaments[i].id) === String(id)) return s.tournaments[i]; return null; }
  function ls(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch(e){ return null; } }
  function fmt(ms){ ms = Math.max(0, ms); var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function hm(ts){ var d = new Date(ts); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }

  var css =
  "#tvRem{position:fixed;left:10px;right:10px;top:10px;z-index:2147482500;background:linear-gradient(180deg,#0e3170,#081d47);border:1px solid rgba(255,215,106,.6);border-radius:18px;padding:12px 14px;color:#eaf2ff;box-shadow:0 10px 30px rgba(0,0,0,.5);transform:translateY(-150%);transition:transform .35s ease}" +
  "#tvRem.on{transform:translateY(0)}" +
  "#tvRem .rT{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#ffd76a;font-weight:800}" +
  "#tvRem .rX{background:none!important;border:0!important;color:#9cc2ff!important;font-size:16px;min-height:0!important;padding:0 4px!important}" +
  "#tvRem .rN{font-size:17px;font-weight:800;margin:4px 0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  "#tvRem .rI{font-size:13px;color:#9cc2ff}" +
  "#tvRem .rB{display:flex;gap:8px;margin-top:10px}" +
  "#tvRem .rB button{flex:1;min-height:42px!important;border-radius:12px!important;font-weight:800;border:0!important}" +
  "#tvRem .rJ{background:linear-gradient(180deg,#4d95ff,#2563d9)!important;color:#fff!important}" +
  "#tvRem .rL{background:rgba(255,255,255,.1)!important;color:#dbe9ff!important}";
  var st = document.createElement('style'); st.id = 'tvRemCss'; st.textContent = css; document.head.appendChild(st);

  var shown = {}, box = null, cur = null, hideT = null;
  function hide(){ if (box) box.classList.remove('on'); cur = null; clearTimeout(hideT); }
  function show(t, stage){
    if (!box) {
      box = document.createElement('div'); box.id = 'tvRem'; document.body.appendChild(box);
      box.addEventListener('click', function(e){
        var b = e.target.closest('[data-r]'); if (!b || !cur) return;
        var a = b.getAttribute('data-r'), id = cur.id;
        if (a === 'join') { if (window.__lb) window.__lb.send({ type: 'lbTJoin', tid: id }); hide(); setTimeout(function(){ if (window.tvOpen) window.tvOpen(id); }, 600); }
        else if (a === 'open') { hide(); if (window.tvOpen) window.tvOpen(id); }
        else hide();
      });
    }
    cur = { id: t.id, stage: stage };
    var joined = isIn(t);
    box.innerHTML =
      '<div class="rT">' + (stage === 'm15' ? '⏰ 15 daqiqadan keyin boshlanadi!' : '🏆 Yaqinda turnir') + '<button class="rX" data-r="x">✕</button></div>' +
      '<div class="rN">' + (t.type === 'arena' ? '⚔️ ' : '🏆 ') + esc(t.name) + '</div>' +
      '<div class="rI">🕐 ' + hm(t.startAt) + ' · ⏳ <span id="tvRemL">' + fmt(t.startAt - Date.now()) + '</span> · ⏱ ' + esc(t.tc) + (t.prize ? ' · 🪙 ' + t.prize : '') + ' · 👥 ' + (t.players || []).length + '</div>' +
      '<div class="rB">' + (joined
        ? '<button class="rJ" data-r="open">🏟 Turnirga kirish</button><button class="rL" data-r="x">OK</button>'
        : '<button class="rJ" data-r="join">✅ Qo‘shilish</button><button class="rL" data-r="later">Keyinroq</button>') + '</div>';
    requestAnimationFrame(function(){ box.classList.add('on'); });
    clearTimeout(hideT); hideT = setTimeout(hide, 20000);
  }
  function tick(){
    var s = S(); if (!s || !s.tournaments || !s.me) return;
    if (cur) { var lt = document.getElementById('tvRemL'), ct = find(cur.id); if (lt && ct) lt.textContent = fmt(ct.startAt - Date.now()); return; }
    if (/room|xona/i.test(location.search + location.hash)) return;
    var tvp = document.getElementById('tvP'); if (tvp && tvp.classList.contains('on')) return;
    var now = Date.now();
    var list = s.tournaments.filter(function(t){ return t.status === 'reg' && t.startAt && t.startAt > now; })
      .sort(function(a, b){ return a.startAt - b.startAt; });
    for (var i = 0; i < list.length; i++) {
      var t = list[i], left = t.startAt - now;
      if (left <= 15 * 60000) {
        var k = 'tvRem15_' + t.id;
        if (!shown[k] && !ls(k)) { shown[k] = 1; ls(k, '1'); show(t, 'm15'); return; }
      } else if (!isIn(t)) {
        var k2 = 'enter_' + t.id;
        if (!shown[k2]) { shown[k2] = 1; show(t, 'enter'); return; }
      }
    }
  }
  setInterval(tick, 2000);
})();

;(function(){
  if (window.__tvNavFix) return; window.__tvNavFix = 1;
  var n = 0, iv = setInterval(function(){
    if (window.lbNav && window.lbNav.open && !window.lbNav.__tvw) {
      var o = window.lbNav.open;
      window.lbNav.open = function(tab){
        window.nvK = tab;
        var r = o.apply(this, arguments);
        var h = document.getElementById('hzHero'), b = document.getElementById('nvPlayBtn');
        if (tab !== 'pl') { if (h) h.style.display = 'none'; if (b) b.style.display = 'none'; }
        return r;
      };
      window.lbNav.__tvw = 1; clearInterval(iv);
    } else if (++n > 100) clearInterval(iv);
  }, 100);
})();


;(function(){
  if (window.__tvUi2) return; window.__tvUi2 = 1;
  function St(){ try { return window.__lb ? window.__lb.S : null; } catch(e){ return null; } }
  function findT(id){ var s = St(); if (!s || !s.tournaments) return null; for (var i = 0; i < s.tournaments.length; i++) if (String(s.tournaments[i].id) === String(id)) return s.tournaments[i]; return null; }
  function me(){ var s = St(); return s && s.me ? String(s.me.uid) : ''; }
  function ls(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch(e){ return null; } }

  var css =
  '#tvChatBtn{position:relative}' +
  '#tvChatBtn b{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#ef4444;color:#fff;font-size:11px;font-weight:800;line-height:18px;text-align:center;display:none}' +
  '#tvChatBtn.has b{display:block}' +
  '#tvChatDim{position:absolute;inset:0;background:rgba(0,0,0,.55);opacity:0;pointer-events:none;transition:opacity .25s;z-index:5}' +
  '#tvChatDim.on{opacity:1;pointer-events:auto}' +
  '#tvChatSheet{position:absolute;left:0;right:0;bottom:0;height:72%;z-index:6;display:flex;flex-direction:column;background:linear-gradient(180deg,#0b2a5c,#061634);border-top:1px solid rgba(90,150,255,.45);border-radius:22px 22px 0 0;box-shadow:0 -10px 30px rgba(0,0,0,.5);transform:translateY(105%);transition:transform .28s ease}' +
  '#tvChatSheet.on{transform:translateY(0)}' +
  '#tvChatSheet .shH{display:flex;align-items:center;justify-content:space-between;padding:12px 16px 8px;font-weight:800;font-size:17px}' +
  '#tvChatSheet .shH:before{content:"";position:absolute;left:50%;top:6px;width:40px;height:4px;margin-left:-20px;border-radius:2px;background:rgba(255,255,255,.25)}' +
  '#tvChatSheet .shX{background:none!important;border:0!important;color:#9cc2ff!important;font-size:20px;min-height:0!important;padding:0 4px!important}' +
  '#tvChatSheet .tvSec{flex:1;display:flex;flex-direction:column;margin:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;padding:0 14px calc(14px + env(safe-area-inset-bottom))!important;min-height:0}' +
  '#tvChatSheet #tvChatH{display:none!important}' +
  '#tvChatSheet #tvChatBox{display:flex!important;flex-direction:column;flex:1;min-height:0}' +
  '#tvChatSheet #tvMsgs{flex:1;max-height:none!important;min-height:0}';
  var st = document.createElement('style'); st.id = 'tvUi2Css'; st.textContent = css; document.head.appendChild(st);

  var sheet = null, dim = null, btn = null;
  function seenKey(){ return 'tvSeen_' + window.__tvCur; }
  function setup(){
    var P = document.getElementById('tvP'); if (!P) return false;
    var head = P.querySelector('.tvHead'), ref = document.getElementById('tvRef'), chatH = document.getElementById('tvChatH');
    if (!head || !chatH) return false;
    if (!btn) {
      btn = document.createElement('button'); btn.id = 'tvChatBtn'; btn.className = 'tvIc'; btn.type = 'button'; btn.title = 'Chat';
      btn.innerHTML = '💬<b></b>';
      head.insertBefore(btn, ref || null);
      btn.onclick = function(){ openChat(); };
    }
    if (!sheet) {
      dim = document.createElement('div'); dim.id = 'tvChatDim'; P.appendChild(dim);
      sheet = document.createElement('div'); sheet.id = 'tvChatSheet';
      sheet.innerHTML = '<div class="shH"><span>💬 Turnir chati</span><button class="shX" type="button">✕</button></div>';
      P.appendChild(sheet);
      sheet.appendChild(chatH.closest('.tvSec'));
      dim.onclick = closeChat; sheet.querySelector('.shX').onclick = closeChat;
    }
    return true;
  }
  function lastAt(t){ var c = t.chat || [], u = me(), n = 0, mx = 0; for (var i = 0; i < c.length; i++) { if (c[i].at > mx) mx = c[i].at; } return mx; }
  function openChat(){
    if (!sheet) return;
    sheet.classList.add('on'); dim.classList.add('on');
    var t = findT(window.__tvCur); if (t) ls(seenKey(), String(lastAt(t)));
    var m = document.getElementById('tvMsgs'); if (m) setTimeout(function(){ m.scrollTop = m.scrollHeight; }, 50);
    upd();
  }
  function closeChat(){ if (sheet) { sheet.classList.remove('on'); dim.classList.remove('on'); } upd(); }
  function upd(){
    var P = document.getElementById('tvP');
    if (!P || !P.classList.contains('on')) { if (sheet && sheet.classList.contains('on')) closeChat(); return; }
    if (!setup()) return;
    var t = findT(window.__tvCur); if (!t) return;
    // Live faqat turnir ketayotganda
    var lv = document.getElementById('tvLive'), sec = lv && lv.closest('.tvSec');
    if (sec) sec.style.display = t.status === 'running' ? '' : 'none';
    // o'qilmagan xabarlar
    if (sheet.classList.contains('on')) ls(seenKey(), String(lastAt(t)));
    var seen = Number(ls(seenKey()) || 0), u = me(), n = 0, c = t.chat || [];
    for (var i = 0; i < c.length; i++) if (c[i].at > seen && String(c[i].uid) !== u) n++;
    var b = btn.querySelector('b'); b.textContent = n > 9 ? '9+' : String(n);
    btn.classList.toggle('has', n > 0);
  }
  setInterval(upd, 700);
})();

;(function(){
  if (window.__tvTheme) return; window.__tvTheme = 1;
  // klassik (yog‘och) palitra: mavzu ranglari (theme.js) bo‘lsa — o‘shalar, bo‘lmasa to‘q jigarrang
  var BG = 'var(--spBg2,#1b130d)', CARD = 'var(--spCard,rgba(30,22,16,.82))', CARDO = '#2a1f17', DEEP = 'rgba(0,0,0,.3)', BTN = 'rgba(255,255,255,.09)', LINE = 'rgba(255,255,255,.12)',
      SH = '0 2px 0 rgba(0,0,0,.35)', TX = '#ffffff', MU = 'var(--spMute,#b9ab98)', GR = '#81b64c', GRS = '0 4px 0 #45753c';
  var O = 'html body #lbPanel.lbTMode ', I = 'html body #tvP ';
  var css =
  // ---------- tashqari: turnirlar ro'yxati va yaratish formasi ----------
  O.trim() + '{background:' + BG + '!important}' +
  O + 'h2{color:' + TX + '!important;text-shadow:none!important}' +
  O + '#lbT>.card,' + O + '#lbTs .card,' + O + '.lbhb,' + O + '#lbHero>div>div{background:' + CARD + '!important;border:0!important;box-shadow:' + SH + '!important;border-radius:14px!important}' +
  O + '#lbT .muted,' + O + '#lbTs .muted{color:' + MU + '!important}' +
  O + '#lbT input:not([type=checkbox]),' + O + '#lbT select{background-color:' + DEEP + '!important;color:' + TX + '!important;border:1px solid ' + LINE + '!important;box-shadow:none!important}' +
  O + '#lbT select{background-image:url("data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\'><path d=\'M6 9l6 6 6-6\' stroke=\'%23bababa\' stroke-width=\'2.5\' fill=\'none\' stroke-linecap=\'round\'/></svg>")!important}' +
  O + '#lbT input:focus,' + O + '#lbT select:focus{border-color:' + GR + '!important;box-shadow:0 0 0 2px rgba(129,182,76,.25)!important}' +
  O + '#lbTCreate,' + O + '.tvCJ{background:' + GR + '!important;color:#fff!important;border:0!important;box-shadow:' + GRS + '!important}' +
  O + '.sec,' + O + '.tvCE,' + O + '#lbTbar button{background:' + BTN + '!important;color:' + TX + '!important;border:0!important;box-shadow:' + SH + '!important}' +
  O + '#lbTbar button.on,' + O + '#lbTbar button.act,' + O + '#lbTbar button.active{background:' + GR + '!important;box-shadow:' + GRS + '!important}' +
  O + '.tvCL{background:#b33430!important;color:#fff!important;border:0!important;box-shadow:0 4px 0 #7a201d!important}' +
  O + '#lbTclS,' + O + '#lbTinfo{background:' + DEEP + '!important;border:1px solid ' + LINE + '!important;color:' + MU + '!important}' +
  O + '#lbTbzr label{color:' + TX + '!important}' +
  O + '#lbTbzr,' + O + '#lbTpzc{border-bottom-color:' + LINE + '!important}' +
  O + '#lbTpzc{color:' + MU + '!important}' +
  O + 'input[type=checkbox]{accent-color:' + GR + '!important}' +
  O + '#tvClubBtn.on{box-shadow:inset 0 0 0 2px ' + GR + '!important}' +
  // ---------- ichkari: turnir sahifasi ----------
  I.trim() + '{background:' + BG + '!important;color:' + TX + '!important}' +
  I + '.tvHead{background:' + DEEP + '!important;border-bottom:1px solid ' + BTN + '!important}' +
  I + '.tvIc{background:' + BTN + '!important;color:' + TX + '!important;border:0!important;box-shadow:' + SH + '!important}' +
  I + '.tvTit b{color:' + TX + '!important}' +
  I + '.tvTit small,' + I + '.tvSh span,' + I + '.tvSh i,' + I + '.tvEmpty,' + I + '.tvTb th{color:' + MU + '!important}' +
  I + '.tvChip{background:' + BTN + '!important;border:0!important;color:#e8e6e3!important}' +
  I + '.tvSec:not(#tvPodium){background:' + CARD + '!important;border:0!important;box-shadow:' + SH + '!important}' +
  I + '.tvTb th{border-bottom-color:' + LINE + '!important}' +
  I + '.tvTb td{border-bottom-color:' + BTN + '!important}' +
  I + '.tvTb tr.me td{background:rgba(129,182,76,.16)!important}' +
  I + '.tvTb .sc{color:' + TX + '!important}' +
  I + '.tvM{background:' + DEEP + '!important;border:0!important}' +
  I + '.tvM b{color:' + GR + '!important}' +
  I + '.tvM.me{background:#4e7a32!important;border:0!important}' +
  I + '.tvM.me b{color:#e3f2d4!important}' +
  I + '.tvIn input{background:' + DEEP + '!important;color:' + TX + '!important;border:1px solid ' + LINE + '!important}' +
  I + '.tvIn button,' + I + '.tvJ,' + I + '.tvS{background:' + GR + '!important;color:#fff!important;box-shadow:' + GRS + '!important}' +
  I + '.tvL{background:#b33430!important;box-shadow:0 4px 0 #7a201d!important}' +
  I + '.tvD{background:' + BTN + '!important;color:' + MU + '!important}' +
  I + '.tvG{background:' + DEEP + '!important;border:0!important}' +
  I + '.tvG button{background:' + BTN + '!important;color:' + TX + '!important;border:0!important;box-shadow:' + SH + '!important}' +
  I + '.tvFoot{background:linear-gradient(180deg,transparent,' + BG + ' 35%)!important}' +
  I + '#tvChatSheet{background:' + CARDO + '!important;border-top:0!important}' +
  I + '#tvChatSheet .shX{color:' + MU + '!important}' +
  'html body #tvRem{background:' + CARDO + '!important;border:0!important;box-shadow:0 10px 30px rgba(0,0,0,.6)!important}' +
  'html body #tvRem .rT{color:' + GR + '!important}' +
  'html body #tvRem .rI,html body #tvRem .rX{color:' + MU + '!important}' +
  'html body #tvRem .rJ{background:' + GR + '!important;box-shadow:' + GRS + '!important}' +
  'html body #tvRem .rL{background:' + BTN + '!important;color:' + TX + '!important}';
  var st = document.createElement('style'); st.id = 'tvThemeCss'; st.textContent = css;
  (document.body || document.head).appendChild(st);
})();
;(function(){
  if (window.__tvClub3) return; window.__tvClub3 = 1;
  var s = document.createElement('style');
  s.textContent = '#lbClubBn{display:none!important}' +
    '#tvClub3{position:fixed;z-index:2147480000;display:none;align-items:center;justify-content:center;border:0;border-radius:14px;background:rgba(255,255,255,.09);color:#fff;font-size:22px;box-shadow:0 2px 0 rgba(0,0,0,.35);padding:0;min-height:0;margin:0}' +
    '#tvClub3.on{background:#81b64c;box-shadow:0 4px 0 #45753c}';
  document.body.appendChild(s);
  var b = document.createElement('button'); b.id = 'tvClub3'; b.type = 'button'; b.textContent = '👥'; b.title = 'Klublar';
  document.body.appendChild(b);
  function ref(){
    var bar = document.getElementById('lbTbar'); if (!bar) return null;
    var bs = bar.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) if (bs[i].textContent.indexOf('🔄') >= 0) return bs[i];
    return null;
  }
  function place(){
    var r = ref(), p = document.getElementById('lbPanel'), tv = document.getElementById('tvP');
    var ok = !!(r && p && p.style.display !== 'none' && p.classList.contains('lbTMode') && !(tv && tv.classList.contains('on')));
    if (ok) {
      if (r.style.display === 'none') r.style.display = '';
      if (r.style.visibility !== 'hidden') r.style.visibility = 'hidden';
      var q = r.getBoundingClientRect(); ok = q.width > 0 && q.height > 0;
      if (ok) { b.style.left = q.left + 'px'; b.style.top = q.top + 'px'; b.style.width = q.width + 'px'; b.style.height = q.height + 'px'; }
    }
    b.style.display = ok ? 'flex' : 'none';
    b.classList.toggle('on', !!window.__lbCO);
  }
  b.onclick = function(){
    window.__lbCO = !window.__lbCO;
    if (window.lbClubFix) window.lbClubFix();
    place();
    if (window.__lbCO) setTimeout(function(){
      var all = document.querySelectorAll('.lbcl');
      for (var i = 0; i < all.length; i++) if (all[i].offsetParent) { all[i].scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
    }, 120);
  };
  setInterval(place, 150);
  window.addEventListener('scroll', place, true);
})();
;(function(){
  if (window.__tvLink) return; window.__tvLink = 1;
  var st = document.createElement('style'); st.id = 'tvLinkCss';
  st.textContent = '#tvP{z-index:2147483000!important}#tvRem{z-index:2147483100!important}';
  document.head.appendChild(st);
  function inRoom(){ return !!document.getElementById('lbBack'); }
  var sp = window.__tvLinkTid ? 'lbt_' + window.__tvLinkTid : '';
  try { if (!sp) sp = (Telegram.WebApp.initDataUnsafe || {}).start_param || ''; } catch(e){}
  try { if (!sp) sp = new URLSearchParams(Telegram.WebApp.initData || '').get('start_param') || ''; } catch(e){}
  if (!/^lbt_/.test(sp)) return;
  var tid = sp.slice(4), key = 'tvLinkDone_' + tid;
  try { if (sessionStorage.getItem(key)) return; } catch(e){}
  function findT(){ try { var s = window.__lb && window.__lb.S; if (!s || !s.tournaments) return null; for (var i = 0; i < s.tournaments.length; i++) if (String(s.tournaments[i].id) === tid) return s.tournaments[i]; } catch(e){} return null; }
  var fromLink = false, n = 0;
  var iv = setInterval(function(){
    n++;
    if (inRoom()) { clearInterval(iv); try { sessionStorage.setItem(key, '1'); } catch(e){} return; }
    if (n < 3) return;
    if (findT() && window.tvOpen) {
      clearInterval(iv);
      try { sessionStorage.setItem(key, '1'); } catch(e){}
      fromLink = true; window.tvOpen(tid);
      var p = document.getElementById('tvP');
      if (p) new MutationObserver(function(){
        if (fromLink && !p.classList.contains('on')) { fromLink = false; if (!inRoom() && window.lbNav) window.lbNav.open('t'); }
      }).observe(p, { attributes: true, attributeFilter: ['class'] });
    } else if (n > 60) clearInterval(iv);
  }, 500);
})();
;(function(){
  if (window.__tvRoomGuard) return; window.__tvRoomGuard = 1;
  setInterval(function(){
    if (!document.getElementById('lbBack')) return;
    var p = document.getElementById('tvP');
    if (p && p.classList.contains('on') && window.tvClose) window.tvClose();
    var r = document.getElementById('tvRem'); if (r) r.classList.remove('on');
  }, 300);
})();
