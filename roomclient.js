;(function(){
  var A=null;
  function ac(){ if(!A) A=new (window.AudioContext||window.webkitAudioContext)(); if(A.state==='suspended') A.resume(); return A; }
  function tone(f,t,d,g){ var a=ac(),o=a.createOscillator(),v=a.createGain(),t0=a.currentTime+t;
    o.type='sine'; o.frequency.setValueAtTime(f,t0);
    v.gain.setValueAtTime(0.0001,t0); v.gain.exponentialRampToValueAtTime(g,t0+0.01); v.gain.exponentialRampToValueAtTime(0.0001,t0+d);
    o.connect(v); v.connect(a.destination); o.start(t0); o.stop(t0+d+0.05); }
  function snd(){ tone(987.77,0,0.18,0.35); tone(1318.5,0.12,0.45,0.35); tone(1975.5,0.12,0.45,0.12); }
  window.__coinClear=function(){ var e=document.getElementById('coinFxEl'); if(e) e.remove(); };
  window.__coinFx=function(k){
    try{ snd(); }catch(e){}
    if(!document.getElementById('coinFxCss')){
      var st=document.createElement('style'); st.id='coinFxCss';
      st.textContent='@keyframes coinFxIn{0%{opacity:0;transform:translate(-50%,-50%) scale(.4)}60%{opacity:1;transform:translate(-50%,-50%) scale(1.2)}100%{opacity:1;transform:translate(-50%,-50%) scale(1)}}@keyframes coinFxUp{0%{opacity:0;transform:translate(-50%,0) scale(.6)}15%{opacity:1;transform:translate(-50%,-10px) scale(1.15)}70%{opacity:1;transform:translate(-50%,-40px) scale(1)}100%{opacity:0;transform:translate(-50%,-70px) scale(1)}}';
      document.head.appendChild(st);
    }
    var d=document.createElement('div');
    d.textContent='+'+k+' \uD83E\uDE99';
    d.style.cssText='position:fixed;left:50%;top:48%;z-index:99999;pointer-events:none;font-size:44px;font-weight:800;color:#ffd54a;text-shadow:0 2px 10px #000,0 0 18px #f5a300;animation:coinFxIn .6s ease-out forwards';
    window.__coinClear(); d.id='coinFxEl'; document.body.appendChild(d); setTimeout(function(){ try{ if(d.parentNode) d.remove(); }catch(e){} },600000);
    // ekranning istalgan joyiga tegilsa tanga yo'qoladi (ekranda qolib ketmasin)
    setTimeout(function(){ var off=function(){ document.removeEventListener('pointerdown',off,true); try{ if(d.parentNode) d.remove(); }catch(e){} }; document.addEventListener('pointerdown',off,true); },700);
  };
})();
/* roomclient.js — guruh o'yini (xona) rejimi.
   Faqat Telegram havolasidan (startapp=XONA) yoki ?room=XONA bilan ochilganda ishlaydi.
   Oddiy ochilganda hech narsa qilmaydi. index.html dagi qoidalar funksiyalaridan foydalanadi. */
(function () {
  "use strict";

  var ROOM_RE = /^[A-Za-z0-9_-]{3,64}$/;
  var q = new URLSearchParams(location.search);
  // 🪟 zal ichidagi oynada bo'lsa — sahifani qayta yuklamay, oynani yopamiz
  function rcLeave() { try { if (q.get("emb") === "1" && window.parent !== window && window.parent.rcClose) { window.parent.rcClose(window); return; } } catch (e) {} try { var _w = window.Telegram && window.Telegram.WebApp, _u = (_w && _w.initDataUnsafe) || {}; if (_u.start_param) sessionStorage.setItem("spSpLeft", _u.start_param + "|" + (_u.hash || "")); } catch (e) {} location.href = location.pathname; }   // havola (startapp) xonasidan zalga: index.html dagi qo'riqchi o'sha xonani qayta ochmaydi

  function loadTg(cb) {
    if (window.Telegram && window.Telegram.WebApp) return cb();
    var s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-web-app.js";
    s.onload = cb;
    s.onerror = cb;
    document.head.appendChild(s);
  }

  loadTg(function () {
    var tg = window.Telegram && window.Telegram.WebApp;
    var startParam = q.get("tgWebAppStartParam") || (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || "";
    var roomId = "";
    // ?room= (o'yinga o'tish) Telegram start_param dan ustun: aks holda eski havola/turnir havolasi o'yinni bosib ketadi
    // 🧠 Xotira havolasi (mm_KOD): shashka/AI doskasi emas — Xotira o'yinini ochamiz
    try { var _sp = startParam; var _du = /^du_(gomoku|go|chess|pod)_([A-Z0-9]{6})$/i.exec(_sp); if (!q.get("room") && /^rp_[A-Z0-9]{6}$/i.test(_sp)) _du = ["", "__rp", _sp.slice(3)]; if (!q.get("room") && (/^ug_[A-Z0-9]{6}$/i.test(_sp) || _du)) { var _ugGo = function () { if (document.getElementById("ugOv")) return; var o = document.createElement("div"); o.id = "ugOv"; o.style.cssText = "position:fixed;inset:0;z-index:99999;background:#100c33"; o.innerHTML = '<iframe src="' + (_du && _du[1] === "__rp" ? "/rps.html?room=" + _du[2].toUpperCase() : _du ? "/duo.html?g=" + _du[1].toLowerCase() + "&room=" + _du[2].toUpperCase() : "/ugolki.html?room=" + _sp.slice(3).toUpperCase()) + '" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe><button style="position:absolute;top:calc(10px + env(safe-area-inset-top,0px));right:10px;z-index:2;width:40px;height:40px;border:0;border-radius:50%;background:#000a;color:#fff;font-size:20px">✕</button>'; o.querySelector("button").onclick = function () { o.remove(); }; document.body.appendChild(o); }; if (document.body) setTimeout(_ugGo, 300); else document.addEventListener("DOMContentLoaded", function () { setTimeout(_ugGo, 300); }); return; }   // 🏁 Ugolki: do'st havolasi
    if (!q.get("room") && /^mm_[A-Z0-9]{6}$/i.test(_sp)) { if (!window.spMemori) { var _ms = document.createElement("script"); _ms.src = "/memori.js?v=9"; document.head.appendChild(_ms); } return; } } catch (e) {}
    if (q.get("room")) roomId = q.get("room");
    else if (startParam && !/^(ar_|qp_|wg_|ref_|pz_|pf_|go_|shop_|pb_|pzt_|ntf_|mm_|ug_|du_|rp_|prem$|corr_|lbt_|lbs_|lbf_|adv$|perf$|pt_|cal_|i100_|klub_)/.test(startParam)) roomId = startParam;
    var _nb = function () { var bt = document.getElementById("rcBoot"); if (bt) bt.remove(); };
    if (/^lb[ts]_/.test(roomId)) return _nb(); // turnir/sians havolasi - xona emas
    if (!ROOM_RE.test(roomId)) return _nb(); // xona rejimi emas
    try { if (tg) { tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } } catch (e) {}
    var missing = missingFns();
    if (missing.length) {
      var d = document.createElement("div");
      d.style.cssText = "position:fixed;inset:0;z-index:9999;background:#0b1017;color:#fff;padding:24px;font-family:Arial,sans-serif";
      d.textContent = "⚠️ index.html da kerakli funksiyalar topilmadi: " + missing.join(", ");
      document.body.appendChild(d);
      return;
    }
    start(roomId, tg);
  });

  // index.html dan olinadigan funksiya/o'zgaruvchilar bormi — tekshiramiz
  function missingFns() {
    var need = ["WHITE", "BLACK", "initialBoard", "applyStep", "captureSteps", "simpleSteps",
      "allCaptures", "allMoves", "sameSide", "isWhite", "isKing"];
    var out = [];
    for (var i = 0; i < need.length; i++) {
      try { if (new Function("return typeof " + need[i])() === "undefined") out.push(need[i]); } catch (e) {}
    }
    return out;
  }

  // Telegramsiz kirganda har bir oyna (tab) o'z id'sini saqlaydi — qayta ulansa joyi yo'qolmaydi
  function guestId() {
    var k = "rcGuest", v = "";
    try { v = sessionStorage.getItem(k) || ""; } catch (e) {}
    if (!/^[A-Za-z0-9]{8,32}$/.test(v)) {
      v = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      try { sessionStorage.setItem(k, v); } catch (e) {}
    }
    return v;
  }

  function start(roomId, tg) {
    // guruh doskasi: tomoshabin uchun "Qo'shilish" paneli (chaqiruvchi o'z joyida)
    function sitBar(m) {
      var bar = document.getElementById("rcSit");
      if (!(m.canSit && m.color === "spectator")) { if (bar) bar.remove(); return; }
      if (!bar) {
        bar = document.createElement("div"); bar.id = "rcSit";
        bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:9500;background:#1c2547;border:2px solid #ffd54f;border-radius:18px;padding:12px;color:#fff;font:15px system-ui,sans-serif;box-shadow:0 8px 24px #000a;text-align:center";
        document.body.appendChild(bar);
      }
      var _bw = m.sitColor !== "black"; bar.innerHTML = "♟ <b>" + String(m.white || m.black || "").replace(/[<>&]/g, "") + "</b> raqib kutyapti" + "<button id=\"rcSitB\" style=\"display:block;width:100%;margin-top:10px;padding:14px;border:0;border-radius:14px;background:linear-gradient(90deg,#2e9d3a,#5cb85c);color:#fff;font:800 18px system-ui\">▶ O‘yinga qo‘shilish (" + (_bw ? "⚪ oq" : "⚫ qora") + ")</button><div style=\"opacity:.7;font-size:13px;margin-top:6px\">yoki shunchaki tomosha qiling 👁</div>";
      document.getElementById("rcSitB").onclick = function () { send({ type: "roomSit", roomId: roomId }); this.disabled = true; this.textContent = "⏳"; };
    }
    function freshRoomState(){return {
      color: "spectator", turn: "white", board: initialBoard(), moves: [],
      white: null, black: null, whiteOnline: false, blackOnline: false,
      spectators: 0, finished: false, winner: null, reason: null,
      clock: { white: 0, black: 0 }, clockRunning: false, clockAt: 0, timeMs: 0, incMs: 0, tc: "", tcs: [],
      arena: false, berserk: { white: false, black: false }, drawOffer: null, chat: [], unread: 0, chatOpen: false,
      vsBot: false, botStarted: false, botColor: null, botNote: "", botSecs: 1.2, botBlunder: 0, botEng: "",
      selected: null, forced: null, pending: false, connected: false, joined: false
    };}
    var st=freshRoomState(),joinTimer=null,joinRetry=0,joinFrom="",joinError=false;
    // lobbyclient uchun: foydalanuvchi shu xonada hali tugamagan o‘yin o‘ynayaptimi (turnirning yangi turiga avtomatik o‘tkazishdan oldin tekshiriladi)
    window.__rcLive = function () { return st.color !== "spectator" && !st.finished && !!st.joined; };
    var ws = null, hb = null, gid = guestId();

    // ---------- ovozlar ----------
    function soundForMove(mv, piece, wait) {
      if (wait > 15) { setTimeout(function () { soundForMove(mv, piece); }, wait); return; }
      var S = window.SPSound;
      if (!S || !mv || !mv.to) return;
      // One sound per move event, including promotion and multi-capture.
      S.play(mv.captures && mv.captures.length ? "capture" : "move");
    }
    var lowFlag = { white: false, black: false }, lastTickSec = 0;
    function lowTimeCheck() {
      var S = window.SPSound;
      if (!S || st.finished || st.color === "spectator" || !st.clockRunning || st.turn !== st.color) return;
      var ms = remaining(st.color);
      if (ms <= 0) return;
      if (ms <= 10000 && !lowFlag[st.color]) { lowFlag[st.color] = true; S.play("low"); }
      if (ms > 12000) lowFlag[st.color] = false;       // inkrement bilan oshsa, qayta signal beriladi
      if (ms <= 5000) {
        var sec = Math.ceil(ms / 1000);
        if (sec !== lastTickSec) { lastTickSec = sec; S.play("tick"); }
      }
    }
    setInterval(lowTimeCheck, 300);
    function startBoard() {
      var o = (typeof st !== "undefined" && st) ? st.opening : null;
      var b = initialBoard();
      if (!o || !o.board) return b;
      if (o.id === "chk") b.chk = 1;
      var k = 0;
      for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
        if ((r + c) % 2 !== 1) { b[r][c] = 0; continue; }
        var ch = o.board.charAt(k++);
        b[r][c] = ch === "w" ? 1 : ch === "b" ? 2 : ch === "W" ? 3 : ch === "B" ? 4 : 0;
      }
      return b;
    }


    // ---------- UI ----------
    // 🎨 klassik o'yin oynasi: o'yinchi kartalari, pastki 4 tugma (Chat, Taslim, Durang, Menu), chapdan ochiladigan chat
    var RC_ICO = window.SPRcUI.ICO;   // umumiy qismlar: rcui.js (100 katakli oyna ham shundan foydalanadi)
    if (!document.getElementById("rcKlCss")) {
      var _kc = document.createElement("style"); _kc.id = "rcKlCss";
      _kc.textContent = window.SPRcUI.CSS;
      document.head.appendChild(_kc);
    }
    var root = document.createElement("div");
    root.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:var(--rcBg,#ece2d3);color:#fff;font-family:Arial,sans-serif;" +
      "display:flex;flex-direction:column;align-items:center;overflow:auto;" +
      "padding:calc(env(safe-area-inset-top,0px) + 10px) 10px calc(env(safe-area-inset-bottom,0px) + 110px)";
    root.innerHTML =
      '<div style="display:none">♟️ ShashkaPRO</div>' +
      '<div id="rcStatus" style="margin:8px 0;color:#e3b746;min-height:22px;text-align:center"></div>' +
      '<div id="rcDrawInfo" style="display:none;margin:0 0 8px;padding:5px 14px;border-radius:14px;background:#3a2f7a;color:#ffe08a;font-size:15px;font-weight:bold;text-align:center"></div>' +
      '<div id="rcTc" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-bottom:6px"></div>' +
      '<div id="rcTop" style="width:min(94vw,520px);padding:4px 2px;font-size:15px"></div>' +
      '<div id="rcBoard" style="width:min(94vw,520px);aspect-ratio:1;flex:none;display:grid;grid-template-columns:repeat(8,1fr);' +
      'grid-template-rows:repeat(8,1fr);border:3px solid #302217;border-radius:8px;overflow:hidden;' +
      'box-shadow:0 12px 35px #0009;touch-action:manipulation"></div>' +
      '<div id="rcBottom" style="width:min(94vw,520px);padding:4px 2px;font-size:15px"></div>' +
      '<div id="rcDraw" style="display:none;margin-top:10px;padding:8px 12px;border-radius:10px;background:#1c2733;text-align:center">' +
      '<div id="rcDrawText" style="margin-bottom:6px"></div>' +
      '<button id="rcDrawYes">✅ Qabul</button> <button id="rcDrawNo">❌ Rad etish</button></div>' +
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;justify-content:center">' +
      '<button id="rcDrawOffer" style="display:none">🤝 Durang</button>' +
      '<button id="rcResign" style="display:none">🏳️ Taslim</button>' +
      '<button id="rcChatBtn">💬 Chat</button>' +
      '<button id="rcZal" style="display:none">Chiqish</button>' +   // chiqish — ☰ Menu ichida (bu tugma faqat ichki chaqiruv uchun)
      '<button id="rcClose" style="display:none">✖️ Yopish</button></div>' +
      // 💬 chat — chapdan ochiladigan yon panel: tepada xabarlar, pastda emojili so'zlar va yozish
      '<div id="rcChatBd" style="display:none"></div>' +
      '<div id="rcChat" style="display:none">' +
      '<div class="rcCH"><b>' + RC_ICO.chat + 'Chat</b><button id="rcCX">✕</button></div>' +
      '<div id="rcMsgs"></div>' +
      '<div id="rcQuick"></div><div id="rcCIn">' +
      '<input id="rcInput" maxlength="200" placeholder="Xabar yozing…">' +
      '<button id="rcSend">➤</button></div></div>' +
      '<div id="rcInfo" style="margin-top:10px;font-size:13px;opacity:.7;text-align:center"></div>';
    document.body.appendChild(root);
    var arenaCss=document.createElement("style");
    arenaCss.textContent=".rcArenaFlat{padding-left:0!important;padding-right:0!important;overflow-y:auto!important;overflow-x:hidden!important;justify-content:flex-start!important;box-sizing:border-box!important}.rcArenaFlat #rcBoard{width:min(100vw,560px)!important;height:min(100vw,560px)!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important}.rcArenaFlat #rcTop,.rcArenaFlat #rcBottom{width:min(100vw,560px)!important;box-sizing:border-box!important;flex:none}.rcArenaFlat #spAE [data-a=z]{background:#7042c5;padding:14px 6px}.rcArenaFlat #spAE button:disabled{opacity:.5}.rcArenaFlat.spAEon{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 220px)!important}#rcArenaStandings{width:min(100vw,560px);box-sizing:border-box;flex:none;margin:6px auto 12px;background:rgba(40,28,60,.85);color:#fff;font:13px system-ui;border-radius:5px;overflow:hidden}#rcArenaStandings[hidden]{display:none!important}#rcArenaStandings .asTitle{padding:6px 9px;font-weight:700}#rcArenaStandings .asRows{max-height:150px;overflow-y:auto}#rcArenaStandings .asRow{display:grid;grid-template-columns:24px minmax(0,1fr) 46px 40px;align-items:center;padding:4px 9px;gap:4px;border-top:1px solid #ffffff18}#rcArenaStandings .asName{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#rcArenaStandings .asMe{background:#7042c5}#rcArenaStandings .asNum{text-align:right;font-variant-numeric:tabular-nums}";
    arenaCss.textContent+="\n.rcArenaFlat{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:flex-start!important;overflow-y:auto!important;overflow-x:hidden!important;overflow-anchor:none;gap:0!important;padding:4px 0 calc(env(safe-area-inset-bottom,0px) + 10px)!important;scroll-padding:4px 0 10px}.rcArenaFlat.spAEon{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 10px)!important}.rcArenaFlat>*{flex-shrink:0}.rcArenaFlat #rcStatus{min-height:0!important;margin:3px 0!important;font-size:12px}.rcArenaFlat #rcStatus:empty,.rcArenaFlat #rcTc:empty,.rcArenaFlat #rcInfo:empty{display:none!important}.rcArenaFlat #rcTop,.rcArenaFlat #rcBottom{padding:0!important}.rcArenaFlat .rcPc{margin:2px 0!important;min-height:38px;padding:4px 8px!important;gap:6px}.rcArenaFlat .rcPc .av{width:32px;height:32px}.rcArenaFlat .rcPc .nm b{font-size:14px}.rcArenaFlat .rcPc .nm small{font-size:11px;margin-top:0}.rcArenaFlat .rcPc .ck{font-size:22px;min-width:72px;padding:5px 6px}.rcArenaFlat #rcH2H{display:none!important}.rcArenaFlat #rcBar{position:relative!important;inset:auto!important;z-index:1;width:min(100%,560px);box-sizing:border-box;padding:5px 8px!important;background:transparent!important;box-shadow:none!important}.rcArenaFlat #rcBar button{font-size:11px;gap:2px}.rcArenaFlat #rcBar button i{width:34px;height:34px;border-radius:8px;box-shadow:none!important}.rcArenaFlat #rcBar button i svg{width:20px;height:20px}.rcArenaFlat #rcChatBd{z-index:10002}.rcArenaFlat #rcArenaHeader{display:flex!important}.rcArenaFlat #rcArenaMeta{display:flex!important}.rcArenaFlat #rcArenaMeta:empty{display:none!important}.rcArenaFlat #rcArenaMeta.joy{display:flex!important;min-height:25px}.rcArenaFlat #rcBerserk{position:static!important;transform:none!important;margin:0!important;padding:5px 8px!important;font-size:12px!important;box-shadow:none!important}.rcArenaFlat #rcArenaMeta #spFM{position:static!important;inset:auto!important;transform:none!important;width:auto!important;flex:1;min-width:0;font-size:11px!important;padding:6px!important;box-shadow:none!important;margin:0!important}.rcArenaFlat #rcInfo{font-size:11px;margin:2px 0!important}.rcArenaFlat #rcAn{display:none!important}.rcArenaFlat #spAE{position:static!important;inset:auto!important;width:min(calc(100% - 16px),544px);box-sizing:border-box;margin:6px auto!important;padding:8px 10px!important;box-shadow:none!important;border-radius:9px}.rcArenaFlat #spAE .r1{margin-bottom:4px}.rcArenaFlat #spAE .r2{padding:3px 0;background:none}.rcArenaFlat #spAE .r3{margin-top:5px;gap:6px}.rcArenaFlat #spAE .r3 button{padding:8px 5px!important;font-size:13px}.rcArenaFlat #spAE .nx b{white-space:normal;font-size:12px}.rcArenaFlat #spAE .nx small{display:none}.rcArenaFlat #spAE .mt{font-size:11px}.rcArenaFlat #spAE [data-a=t]{background:#393047}.rcArenaFlat #spAE [data-a=p]{background:#514069}.rcArenaFlat #spAE [data-a=z]{background:#7042c5}.rcArenaFlat #rcArenaStandings{width:min(calc(100% - 12px),548px);margin:5px auto 7px;border-radius:8px;background:var(--rcBar,#221a2e);border:1px solid #ffffff18}.rcArenaFlat #rcArenaStandings .asTitle{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;font-size:12px}.rcArenaFlat #rcArenaStandings .asToggle{background:transparent;color:inherit;border:0;padding:3px;font:600 11px system-ui;cursor:pointer}.rcArenaFlat #rcArenaStandings .asRow{grid-template-columns:22px minmax(0,1fr) 46px 36px;font-size:12px;padding:4px 8px}.rcArenaFlat #rcArenaStandings .asMe{background:#7042c550;border-left:2px solid #ac88f4}.rcArenaFlat #rcArenaStandings .asHead{color:#cfc8e0;font-size:10px!important}.rcArenaFlat #rcArenaStandings .asRows{max-height:160px}.rcArenaFlat #spSH{margin:0 auto 2px!important}.rcArenaFlat #rcDraw{position:static!important;inset:auto!important;transform:none!important;max-width:95%;box-sizing:border-box}.rcArenaFlat #rcEx.rcExB{position:static!important;inset:auto!important;width:min(96%,544px)}";
    document.head.appendChild(arenaCss);

    // Host-only compact controls, in normal flow below the existing board and clocks.
    var mdock=document.createElement("section");mdock.id="rcMasterDock";mdock.hidden=true;
    var mstyle=document.createElement("style");mstyle.textContent="#rcMasterDock{width:min(94vw,520px);box-sizing:border-box;flex:none;margin:8px 0 2px;padding:8px;border:1px solid #a18b56;border-radius:12px;background:#22271f;color:#f5f3e8;font:12px Arial,sans-serif}#rcMasterDock[hidden],#rcMasterDock [hidden]{display:none!important}#rcMasterDock .mdrow{display:flex;align-items:center;gap:5px}#rcMasterDock .mdrow b{flex:1;min-width:0;font-size:12px}#rcMasterDock button{border:0;border-radius:7px;padding:7px;background:#394437;color:#fff;min-width:32px;font:600 12px Arial;box-shadow:none;white-space:nowrap}#rcMasterDock button:disabled{opacity:.45}#rcMasterDock .mdnext{flex:1;background:#659640}#rcMasterDock .mdscore{color:#d9c68d;font-size:11px;margin:6px 0}#rcMasterDock .mdstrip{display:flex;gap:6px;overflow-x:auto;overscroll-behavior-x:contain;padding:6px 0;scrollbar-width:thin}#rcMasterDock .mdcard{flex:0 0 72px;width:72px;box-sizing:border-box;padding:3px;border:2px solid #81868a;background:#182019;text-align:left;white-space:normal}#rcMasterDock .mdcard.current{border-color:#e6be58}#rcMasterDock .mdcard.ready:not(.current){border-color:#81b64c}#rcMasterDock .mdcard.urgent:not(.current){border-color:#e26565}#rcMasterDock .mdcard.done{opacity:.8}#rcMasterDock .mdmini{width:100%;aspect-ratio:1;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);overflow:hidden;border-radius:3px}#rcMasterDock .mdsq{display:grid;place-items:center;background:#e8e3ce}#rcMasterDock .mdsq.dark{background:#76954e}#rcMasterDock .mdsq i{width:78%;height:78%;border-radius:50%;background:#f8f4e9;border:1px solid #888;box-sizing:border-box;font:7px Arial;display:grid;place-items:center;color:#674a16}#rcMasterDock .mdsq i.black{background:#232323;color:#f7d378}#rcMasterDock .mdname{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px;margin:3px 0}#rcMasterDock .mdtime{font-size:10px;font-variant-numeric:tabular-nums;color:#e9dfbe}";mstyle.textContent+="\n.rcMasterActive{--mdBoardSize:min(calc(100vw - 16px),560px,max(216px,calc(100vh - 320px)));box-sizing:border-box!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior-y:contain;justify-content:flex-start!important;padding:4px 8px calc(env(safe-area-inset-bottom,0px) + 78px)!important;scroll-padding-bottom:calc(env(safe-area-inset-bottom,0px) + 78px)}\n@supports(height:100dvh){.rcMasterActive{--mdBoardSize:min(calc(100vw - 16px),560px,max(216px,calc(100dvh - 320px)))}}\n.rcMasterActive #rcStatus{min-height:0!important;margin:2px 0!important;font-size:12px}\n.rcMasterActive #rcStatus:empty,.rcMasterActive #rcTc:empty,.rcMasterActive #rcInfo:empty{display:none!important}\n.rcMasterActive #rcTop,.rcMasterActive #rcBottom{width:min(calc(100vw - 16px),560px)!important;box-sizing:border-box!important;padding:0!important;flex:none}\n.rcMasterActive .rcPc{width:100%!important;margin:3px 0!important;padding:4px 8px!important;gap:7px;min-height:42px}\n.rcMasterActive .rcPc .av{width:32px;height:32px;border-radius:7px}\n.rcMasterActive .rcPc .nm b{font-size:13px}.rcMasterActive .rcPc .nm small{font-size:11px;margin-top:1px}\n.rcMasterActive .rcPc .ck{font-size:21px;min-width:68px;padding:5px 6px}\n.rcMasterActive #rcH2H{display:none!important}\n.rcMasterActive #rcMasterDock{width:min(calc(100vw - 16px),560px);margin:5px 0 4px;padding:6px;background:#21271f;border-color:#89764a}\n.rcMasterActive #rcMasterDock .mdrow{gap:5px}\n.rcMasterActive #rcMasterDock .mdrow button{min-height:30px}\n.rcMasterActive #rcMasterDock .mdscore{margin:3px 0;font-size:11px}\n.rcMasterActive #rcMasterDock .mdnext{background:#79ac4b}\n.rcMasterActive #rcMasterDock .mdstrip{padding:5px 0 2px;gap:5px;touch-action:pan-x;overflow-x:auto;scroll-snap-type:x proximity}\n.rcMasterActive #rcMasterDock .mdcard{flex-basis:clamp(57px,17vw,72px);width:clamp(57px,17vw,72px);min-width:0;scroll-snap-align:nearest}\n.rcMasterActive #rcMasterDock .mdcard.current:disabled{opacity:1}\n.rcMasterActive #rcMasterDock .mdname{margin:1px 0;font-size:9px}\n.rcMasterActive #rcMasterDock .mdtime{font-size:10px;display:block;text-align:center}\n.rcMasterActive #rcBar{padding:4px 6px calc(env(safe-area-inset-bottom,0px) + 4px);background:#26271f!important}\n.rcMasterActive #rcBar button{gap:2px;font-size:11px}\n.rcMasterActive #rcBar button i{width:35px;height:35px;border-radius:9px;box-shadow:none}\n.rcMasterActive #rcBar button i svg{width:21px;height:21px}\n.rcMasterActive #rcDraw{bottom:calc(env(safe-area-inset-bottom,0px) + 66px)}\n";document.head.appendChild(mstyle);
    mdock.innerHTML='<div class="mdrow"><b id="mdTitle">♛ Master-klass</b><button type="button" data-md="toggle" aria-expanded="true">▴ Yig‘ish</button><button type="button" data-md="all" title="Barcha doskalar">▦</button></div><div class="mdscore" id="mdScore"></div><div class="mdrow"><button type="button" data-md="prev" title="Oldingi doska">‹</button><button type="button" class="mdnext" data-md="next">Keyingi doska</button><button type="button" data-md="auto" aria-pressed="true">Auto ✓</button></div><div id="mdStrip" class="mdstrip"></div>';
    root.querySelector("#rcBottom").after(mdock);
    var mdExpanded=true,mdLast='',mdTimeAt=0,mdRoom='';
    function mdEscape(x){return String(x==null?'':x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
    function mdFormat(ms){var s=Math.ceil(Math.max(0,Number(ms)||0)/1000);return Math.floor(s/60)+":"+String(s%60).padStart(2,"0");}
    function mdCard(g,cur){
      var v=g.view||{},bd=String(v.bd||''),flip=g.hc==='black',cls=g.done?' done':g.id===cur?' current':g.turn&&g.ms<=30000?' urgent':g.turn?' ready':'';
      var b='<div class="mdmini">';
      if(/^[0-4]{64}$/.test(bd)){for(var i=0;i<64;i++){var j=flip?63-i:i,q=Number(bd[j]);b+='<span class="mdsq'+((Math.floor(j/8)+j%8)%2?' dark':'')+'">'+(q?'<i class="'+(q===2||q===4?'black':'')+'">'+(q>=3?'♛':'')+'</i>':'')+'</span>';}}
      else b+='<span style="grid-area:1/1/9/9;align-self:center;text-align:center;font-size:9px">Doska<br>kutilmoqda</span>';
      return '<button type="button" data-md="board" data-id="'+mdEscape(g.id)+'" class="mdcard'+cls+'" title="'+mdEscape(g.name)+'"'+(g.done||g.id===cur?' disabled':'')+'><span class="mdname">#'+g.n+' '+mdEscape(g.name)+'</span>'+b+'</div><span class="mdtime" data-ms="'+g.ms+'" data-tick="'+(!g.done&&g.turn&&v.clockRunning?'1':'0')+'">'+(g.done?(g.result==='host'?'1–0':g.result==='player'?'0–1':'½–½'):mdFormat(g.ms))+'</span></button>';
    }
    function mdUpdate(){
      var m=null;
      try{if(st.joined&&st.color!=="spectator"&&window.parent!==window&&window.parent.lbMasterDockState)m=window.parent.lbMasterDockState(roomId);}catch(e){}
      if(!m){mdock.hidden=true;mdLast='';if(root.classList.contains("rcMasterActive")){root.classList.remove("rcMasterActive");root.style.setProperty("overflow","visible","important");var oldBoard=root.querySelector("#rcBoard");oldBoard.style.setProperty("margin-left","calc(50% - min(50vw, 280px))","important");}return;}
      if(!root.classList.contains("rcMasterActive")){root.classList.add("rcMasterActive");root.style.setProperty("overflow","auto","important");root.querySelector("#rcBoard").style.setProperty("margin-left","0","important");}
      mdock.hidden=false;
      mdock.querySelector("#mdTitle").textContent=(st.masterPaused?"⏸ Pauza · ":"♛ Master-klass · ")+m.index+"/"+m.total;
      mdock.querySelector("#mdScore").textContent="+"+m.score.w+"  ="+m.score.d+"  −"+m.score.l+" · "+m.ready+" ta navbat";
      var next=mdock.querySelector('[data-md="next"]'),prev=mdock.querySelector('[data-md="prev"]'),auto=mdock.querySelector('[data-md="auto"]');
      next.textContent="Keyingi doska · "+m.ready;next.disabled=!m.next;prev.disabled=!m.prev;
      auto.textContent=m.auto?"Auto ✓":"Auto ✕";auto.setAttribute("aria-pressed",String(m.auto));
      var strip=mdock.querySelector("#mdStrip");
      if(mdExpanded){
        var sig=JSON.stringify(m.games);
        if(mdLast!==sig||mdRoom!==m.cur){var changed=mdRoom!==m.cur,left=strip.scrollLeft;strip.innerHTML=m.games.map(g=>mdCard(g,m.cur)).join("");strip.scrollLeft=left;if(changed){var active=strip.querySelector(".mdcard.current");if(active){var sr=strip.getBoundingClientRect(),ar=active.getBoundingClientRect();if(ar.left<sr.left||ar.right>sr.right)strip.scrollLeft+=ar.left-sr.left-(sr.width-ar.width)/2;}}mdLast=sig;mdRoom=m.cur;mdTimeAt=Date.now();}
        strip.querySelectorAll('.mdtime[data-tick="1"]').forEach(el=>el.textContent=mdFormat(Number(el.dataset.ms)-(Date.now()-mdTimeAt)));
      }
    }
    mdock.addEventListener("click",function(e){
      var btn=e.target.closest("button[data-md]");if(!btn||btn.disabled)return;
      var act=btn.dataset.md;
      if(act==="toggle"){mdExpanded=!mdExpanded;mdock.querySelector("#mdStrip").hidden=!mdExpanded;btn.textContent=mdExpanded?"▴ Yig‘ish":"▾ Doskalar";btn.setAttribute("aria-expanded",String(mdExpanded));mdLast="";mdUpdate();return;}
      if(act!=="auto"&&(st.pending||st.forced!=null)){return;}
      try{if(window.parent!==window&&window.parent.lbMasterDockAction)window.parent.lbMasterDockAction(roomId,act,btn.dataset.id);}catch(e){}
      mdUpdate();
    });
    window.__rcMasterDockReady=true;
    setInterval(mdUpdate,300);
    var elStatus = root.querySelector("#rcStatus");
    var elDrawInfo = root.querySelector("#rcDrawInfo");
    var elTop = root.querySelector("#rcTop");
    var elBottom = root.querySelector("#rcBottom");
    var elBoard = root.querySelector("#rcBoard");
    var elResign = root.querySelector("#rcResign");
    var elInfo = root.querySelector("#rcInfo");
    var elTc = root.querySelector("#rcTc");
    var elDraw = root.querySelector("#rcDraw");
    var elDrawText = root.querySelector("#rcDrawText");
    var elDrawOffer = root.querySelector("#rcDrawOffer");
    var elChat = root.querySelector("#rcChat");
    var elChatBtn = root.querySelector("#rcChatBtn");
    var elZal = root.querySelector("#rcZal");
    elZal.onclick = function () {
      var live = st.color !== "spectator" && !st.finished && bothIn() && st.moves.length > 0;
      if (live && !confirm("O‘yin davom etyapti, zalga chiqsangiz vaqtingiz ketadi. Chiqasizmi?")) return;
      rcExit();
    };
    function rcExit() { try { var _tm = String(roomId).match(/^T(.+?)R\d+B\d+|^A(.+?)G\d+/); if (_tm) sessionStorage.setItem("spOpenT", _tm[1] || _tm[2]); } catch (e) {} rcLeave(); }
    var elMsgs = root.querySelector("#rcMsgs");
    var elInput = root.querySelector("#rcInput");

    window.addEventListener("error", function (e) {
      if (!e || !e.message || e.message === "Script error.") return; elInfo.textContent = "⚠️ JS xato: " + e.message + " (" + String(e.filename || "").split("/").pop() + ":" + e.lineno + ")";
    });

    root.querySelector("#rcClose").onclick = function () {
      if (tg && tg.close) tg.close(); else root.style.display = "none";
    };
    if (root.querySelector("#rcLink")) root.querySelector("#rcLink").onclick = function () {
      var base = window.TG_APP_LINK || "";
      var url = base
        ? base + "?startapp=" + encodeURIComponent(roomId)
        : location.origin + location.pathname + "?room=" + encodeURIComponent(roomId);
      var text = "♟️ ShashkaPRO — men bilan o‘ynang!";
      if (base && tg && tg.openTelegramLink) {
        tg.openTelegramLink("https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(text));
        return;
      }
      if (navigator.share) { navigator.share({ title: "ShashkaPRO", text: text, url: url }).catch(function () {}); return; }
      var done = function () { elInfo.textContent = "🔗 Havola nusxalandi"; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { prompt("Havola:", url); });
      else prompt("Havola:", url);
    };
    elResign.onclick = function () {
      if (st.finished || st.color === "spectator") return;
      if (confirm("Taslim bo‘lasizmi?")) send({ type: "roomResign", roomId: roomId });
    };

    elDrawOffer.onclick = function () {
      if (st.finished || st.color === "spectator") return;
      send({ type: "roomDrawOffer", roomId: roomId });
    };
    root.querySelector("#rcDrawYes").onclick = function () { send({ type: "roomDrawAccept", roomId: roomId }); };
    root.querySelector("#rcDrawNo").onclick = function () { send({ type: "roomDrawDecline", roomId: roomId }); };

    
    /* rc-menu-v1 */
    try {
      var RCM_KEY = "rc_menu_v1";
      var RCM_BOARDS = window.SPRcUI.BOARDS;
      window.addEventListener("spEq", function () { try { render(); } catch (e) {} });
      window.addEventListener("spPrem", function () { try { rcmApply(); } catch (e) {} });
      var rcm = { night: false, sound: true, flat: false, board: -1, pieces: -1, auto: false, autoPro: false, tapOne: false, tapTo: true, drag: true, multi: false, chat: true };
      try { var rcmSv = JSON.parse(localStorage.getItem(RCM_KEY) || "{}"); for (var rcmK in rcmSv) rcm[rcmK] = rcmSv[rcmK]; } catch (e) {}
      function rcmSave() { try { localStorage.setItem(RCM_KEY, JSON.stringify(rcm)); } catch (e) {} }
      // hamma uchun asosiy doska — «Yog‘och» (tekis klassik ranglar) va odatiy donalar; o'zi boshqa doska tanlaganlarniki o'zgarmaydi
      if (!rcm.bv) { var _sth = ""; try { _sth = (typeof S === "object" && S && S.th) || JSON.parse(localStorage.getItem("sp_s2") || "{}").th || ""; } catch (e) {} if (rcm.board === -1 && (!_sth || _sth === "edeon")) rcm.board = 0; rcm.bv = 1; rcmSave(); }

      // Ovozni o'chirish (audio elementlar va WebAudio)
      if (!window.__rcmSoundPatched) {
        window.__rcmSoundPatched = true;
        try { var rcmHP = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (window.__rcmMute) return Promise.resolve(); return rcmHP.apply(this, arguments); }; } catch (e) {}
        ["AudioBufferSourceNode", "OscillatorNode"].forEach(function (n) {
          try { var P = window[n] && window[n].prototype; if (!P) return; var s0 = P.start; P.start = function () { if (window.__rcmMute) return; return s0.apply(this, arguments); }; } catch (e) {}
        });
      }

      /* rc-pieces-v1 */
      var RCM_PIECES = ["Gambler", "Halqa", "3D disk", "Yog‘och", "Neon", "Oltin-kumush", "Minimal", "Shisha"];
      function rcmCrown(c) {
        return 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Cpath fill=%27' +
          c.replace("#", "%23") + '%27 d=%27M3 18h18v2H3zM3 7l4.5 4L12 4l4.5 7L21 7l-2 9H5z%27/%3E%3C/svg%3E") center/58% no-repeat';
      }
      function rcmPcCss() {
        var C = "circle closest-side";
        // [oq fon, qora fon, oq qo'shimcha css, qora qo'shimcha css, oq damka qatlami, qora damka qatlami]
        var S = [
          // 1 Gambler: yaltiroq halqali, damkada markaziy nuqta
          ["radial-gradient(" + C + ",#ddd 0 20%,#fff 21% 34%,#c9c9c9 35% 38%,#f4f4f4 39% 62%,#d6d6d6 63% 70%,#fafafa 71%)",
           "radial-gradient(" + C + ",#222 0 20%,#000 21% 34%,#444 35% 38%,#0b0b0b 39% 62%,#333 63% 70%,#000 71%)",
           "border:1px solid #bbb;box-shadow:0 3px 5px rgba(0,0,0,.45),inset 0 -2px 3px rgba(0,0,0,.2)",
           "border:1px solid #000;box-shadow:0 3px 5px rgba(0,0,0,.5),inset 0 -2px 3px rgba(255,255,255,.15)",
           "radial-gradient(" + C + ",#111 0 15%,transparent 16%)", "radial-gradient(" + C + ",#eee 0 15%,transparent 16%)"],
          // 2 Halqa: yassi, konsentrik halqalar, damkada toj
          ["repeating-radial-gradient(" + C + ",#f6f6f6 0 5%,#d9d9d9 5% 7%)",
           "repeating-radial-gradient(" + C + ",#2e2e2e 0 5%,#0c0c0c 5% 7%)",
           "border:2px solid #ececec;box-shadow:0 2px 4px rgba(0,0,0,.35)",
           "border:2px solid #000;box-shadow:0 2px 4px rgba(0,0,0,.45)",
           rcmCrown("#222222"), rcmCrown("#f2f2f2")],
          // 3 3D disk: qalin disk, oltin toj
          ["linear-gradient(#ffffff,#e4e4e4)", "linear-gradient(#444,#000)",
           "border:1px solid #cfcfcf;box-shadow:0 5px 0 #b4b4b4,0 8px 7px rgba(0,0,0,.4)",
           "border:1px solid #333;box-shadow:0 5px 0 #000,0 8px 7px rgba(0,0,0,.5)",
           rcmCrown("#d4a017"), rcmCrown("#d4a017")],
          // 4 Yog'och
          ["radial-gradient(circle at 35% 30%,#f6e3bd,#d9b77a 60%,#b98e50)",
           "radial-gradient(circle at 35% 30%,#7a4a2a,#4a2a14 60%,#2b160a)",
           "border:2px solid #9a7138;box-shadow:inset 0 0 0 4px rgba(120,80,30,.25),0 3px 5px rgba(0,0,0,.4)",
           "border:2px solid #1d0e05;box-shadow:inset 0 0 0 4px rgba(255,220,170,.15),0 3px 5px rgba(0,0,0,.5)",
           rcmCrown("#6b4420"), rcmCrown("#f0c36b")],
          // 5 Neon
          ["radial-gradient(" + C + ",#0b2a33 0 60%,#06161b 100%)", "radial-gradient(" + C + ",#2e0b2a 0 60%,#170515 100%)",
           "border:2px solid #35e0ff;box-shadow:0 0 8px #35e0ff,inset 0 0 8px rgba(53,224,255,.45)",
           "border:2px solid #ff3dcb;box-shadow:0 0 8px #ff3dcb,inset 0 0 8px rgba(255,61,203,.45)",
           rcmCrown("#35e0ff"), rcmCrown("#ff3dcb")],
          // 6 Oltin va kumush (oq = kumush, qora = oltin)
          ["radial-gradient(circle at 35% 30%,#ffffff,#cfd5dc 45%,#8d96a1)", "radial-gradient(circle at 35% 30%,#fff1a8,#e0b32e 45%,#8a6510)",
           "border:2px solid #aab3be;box-shadow:0 3px 5px rgba(0,0,0,.4)",
           "border:2px solid #b8891c;box-shadow:0 3px 5px rgba(0,0,0,.45)",
           rcmCrown("#3a3f46"), rcmCrown("#5a3d06")],
          // 7 Minimal: tekis rang, damkada halqa
          ["linear-gradient(#f2efe6,#f2efe6)", "linear-gradient(#2a2a2a,#2a2a2a)",
           "border:3px solid #d0cbbd", "border:3px solid #111",
           "radial-gradient(" + C + ",transparent 0 28%,#bdb7a6 29% 40%,transparent 41%)",
           "radial-gradient(" + C + ",transparent 0 28%,#777 29% 40%,transparent 41%)"],
          // 8 Shisha
          ["radial-gradient(circle at 30% 25%,rgba(255,255,255,.95) 0 12%,rgba(120,190,255,.8) 40%,rgba(40,110,220,.95))",
           "radial-gradient(circle at 30% 25%,rgba(255,255,255,.9) 0 12%,rgba(255,120,120,.8) 40%,rgba(190,20,40,.95))",
           "border:2px solid rgba(255,255,255,.7);box-shadow:0 3px 6px rgba(0,0,0,.4),inset 0 -4px 8px rgba(0,60,160,.5)",
           "border:2px solid rgba(255,255,255,.6);box-shadow:0 3px 6px rgba(0,0,0,.45),inset 0 -4px 8px rgba(120,0,20,.55)",
           rcmCrown("#ffffff"), rcmCrown("#ffffff")]
        ];
        function imp(str) { return str.split(";").filter(Boolean).map(function (x) { return x + " !important"; }).join(";"); }
        var css = ".pv{border-radius:50%!important}.rcPS .pc{border-radius:50%!important}" +
          ".rcPS .pc::before,.rcPS .pc::after{display:none!important;content:none!important}";
        S.forEach(function (s, i) {
          var n = i + 1;
          var sel = function (side, king) { return ".rcP" + n + " .pc." + side + (king ? ".k" : "") + ",.rcPV" + n + " .pv." + side + (king ? ".k" : ""); };
          [["w", 0, 2, 4], ["b", 1, 3, 5]].forEach(function (d) {
            css += sel(d[0], false) + "{background:" + s[d[1]] + " !important;" + imp(s[d[2]]) + "}";
            css += sel(d[0], true) + "{background:" + s[d[3]] + "," + s[d[1]] + " !important}";
          });
        });
        return css;
      }
      var rcmOrigBg = root.style.background;
      var rcmStyle = document.createElement("style"); rcmStyle.id = "rcmStyle"; document.head.appendChild(rcmStyle);
      // 🖼 o'yin oynasi foni: kulrang (asosiy), krem, jigarrang — bepul; qolganlari tangaga; «O‘z rasmim» — rasm faqat shu telefonda saqlanadi
      // Menu oynasi (sozlamalar, doska rangi, fon, toshlar, Chiqish) — rcui.js, 100 katakli oyna bilan umumiy
      var rcmMenu = window.SPRcUI.menu({ root: root, rcm: rcm, multi: true, save: rcmSave, apply: function () { rcmApply(); }, box: function () { return document.getElementById("rcmBox"); }, hide: function () { rcmPanel.style.display = "none"; },
        canExit: function () { return rcmCanExit(); }, needAbort: function () { return rcmNeedAbort(); }, exit: function () { rcExit(); }, abort: function () { send({ type: "roomAbort", roomId: roomId }); }, equip: function () { render(); } });
      var rcBgApply = rcmMenu.bg, rcmBuild = rcmMenu.build;
      function rcmApply() {
        window.__rcmMute = !rcm.sound;
        var css = "";
        if (rcm.board >= 0 && RCM_BOARDS[rcm.board] && !(RCM_BOARDS[rcm.board][3] && window.rcIsPremium && !window.rcIsPremium())) {
          var b = RCM_BOARDS[rcm.board];
          // ⚠️ .lm va .sel chetlab o'tilmaydi: ularning belgisi box-shadow bilan chiziladi va
          // tanlangan doska rangi ustiga tushadi. Chetlab o'tilsa, o'sha kataklar eski yog'och
          // rangida qolib ketardi (oxirgi yurish kataklari boshqa rangda ko'rinardi).
          css += "#rcBoard .cell.sq.l{background:" + b[1] + " !important}";
          css += "#rcBoard .cell.sq.d{background:" + b[2] + " !important}";
          if (b[6]) css += window.SPRcUI.gul("#rcBoard#rcBoard", "#rcBoard .cell.sq.l", "#rcBoard .cell.sq.d") + "#rcBoard .cell.sq.lm:not(.sel):not(.pre):not(.pmq):not(.cand):not(.dhov){box-shadow:inset 0 0 0 100px rgba(155,199,0,.42)!important}";   // oxirgi yurish rangi ham Lidraughtsdagidek
        }
        css += ".rcFlat .pc{background-image:none!important;box-shadow:none!important}";
        css += ".rcFlat .pc.w{background:#f4f4f4!important;border:2px solid #bbb!important}";
        css += ".rcFlat .pc.b{background:#222!important;border:2px solid #555!important}";
        css += rcmPcCss(); rcmStyle.textContent = css;
        root.classList.toggle("rcFlat", !!rcm.flat);
        try { elBoard.style.setProperty("--pz", window.SPRcUI.sizeOf(rcm) + "%"); } catch (e) {}
        for (var pi = 1; pi <= 8; pi++) root.classList.remove("rcP" + pi);
        root.classList.remove("rcPS");
        if (rcm.pieces >= 0) { root.classList.add("rcP" + (rcm.pieces + 1)); root.classList.add("rcPS"); }
        root.style.background = rcm.night ? "radial-gradient(circle at 30% 10%,#10162b 0,#0a0e1d 55%,#05070f 100%)" : rcmOrigBg;
        rcBgApply();
        rcmChatVis();
      }
      function rcmChatVis() {
        if (!rcm.chat) { elChatBtn.style.display = "none"; elChat.style.display = "none"; st.chatOpen = false; var _cbd = document.getElementById("rcChatBd"); if (_cbd) _cbd.style.display = "none"; }
        else if (!st.vsBot && elChatBtn.style.display === "none") elChatBtn.style.display = "";
      }

      // "Yurmasdan chiqish" uchun: men yurdimmi?
      var rcmMovedFlag = false;
      var rcmSM = sendMove;
      sendMove = function (mv) { rcmMovedFlag = true; return rcmSM.apply(this, arguments); };
      function rcmMoved() {
        if (rcmMovedFlag) return true;
        if (!st.moves) return false;
        return st.color === "white" ? st.moves.length > 0 : st.moves.length >= 2;
      }
      function rcmCanAbort() { return st.color !== "spectator" && !st.finished && st.joined && !rcmMoved(); }
      // ☰ Menu → Chiqish: tomoshabin, o'yin tugagan, raqib hali kelmagan — yoki ikki tomon ham birinchi yurishni qilmaguncha
      function rcmCanExit() { if (!st.joined) return false; if (st.color === "spectator" || st.finished || !bothIn()) return true; return (st.moves || []).length < 2; }
      function rcmNeedAbort() { return st.color !== "spectator" && !st.finished && bothIn() && !(st.vsBot && !st.botStarted); }

      // Menyu tugmasi va paneli
      var rcmBtn = document.createElement("button");
      rcmBtn.id = "rcMenuBtn"; rcmBtn.textContent = "☰ Menu";
      elChatBtn.parentNode.insertBefore(rcmBtn, elChatBtn);
      var rcmPanel = document.createElement("div");
      rcmPanel.style.cssText = "display:none;position:fixed;inset:0;z-index:10001;background:rgba(0,0,0,.55)";
      rcmPanel.innerHTML = '<div id="rcmBox" style="position:absolute;top:0;right:0;bottom:0;width:min(82vw,340px);background:#262421;color:#fff;overflow:auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px 24px;font-size:16px;box-sizing:border-box"></div>';
      root.appendChild(rcmPanel);
      rcmPanel.onclick = function (e) { if (e.target === rcmPanel) rcmPanel.style.display = "none"; };
      rcmBtn.onclick = function () { rcmBuild(); rcmPanel.style.display = "block"; };

      // Avtohod / Avtohod Pro
      var rcmLast = 0;
      setInterval(function () {
        try {
          rcmChatVis();
          if (!rcm.auto) return;
          if (!st || !st.joined || st.finished || st.color === "spectator" || st.pending) return;
          if (st.vsBot && !st.botStarted) return;
          if (!bothIn() || st.turn !== st.color) return;
          if (st.optN > 0) return;   // oldingi qadamga server javobi kelmaguncha kutamiz (takroriy qadam bo'lmasin)
          if (st.pre || (st.preL && st.preL.length)) return;   // oldindan belgilangan yurish bor — avval u tekshiriladi
          if (st.oppAt && Date.now() - st.oppAt < 550) return;   // raqib yurishi ko'rinib bo'lsin (toshlar «joy almashgandek» ko'rinmasin)
          var now = Date.now(); if (now - rcmLast < (st.forced ? 1200 : 600)) return;
          var chain = !!st.forced;
          var steps = chain ? captureSteps(st.board, st.forced.r, st.forced.c) : allMoves(st.board, codeOf(st.color));
          if (!steps || steps.length !== 1) return;
          
          var mv = steps[0];
          if (!mv || !mv.from || !mv.to) return;
          rcmLast = now;
          sendMove(mv);
        } catch (e) {}
      }, 350);

      rcmApply();
    } catch (e) { console.error("rc-menu xato:", e); }

    // ⬇️ pastki 4 tugma: Chat, Taslim, Durang, Menu (doim ekran pastida)
    var elBar = document.createElement("div"); elBar.id = "rcBar";
    elBar.innerHTML =
      '<button data-bb="chat"><i>' + RC_ICO.chat + '</i>Chat<span class="bd" hidden></span></button>' +
      '<button data-bb="res"><i>' + RC_ICO.flag + '</i>Taslim</button>' +
      '<button data-bb="draw"><i>' + RC_ICO.hand + '</i>Durang</button>' +
      '<button data-bb="menu"><i>' + RC_ICO.menu + '</i>Menu</button>';
    root.appendChild(elBar);
    var arenaHeader=document.createElement("div");arenaHeader.id="rcArenaHeader";
    arenaHeader.style.cssText="display:none;width:min(100%,560px);box-sizing:border-box;align-items:center;justify-content:space-between;padding:3px 8px;gap:8px;font:700 12px system-ui;color:inherit";
    arenaHeader.innerHTML='<span id="rcArenaName">Arena</span><button type="button" aria-label="Turnir chati" style="border:0;border-radius:8px;background:var(--rcBar,#30243e);color:#fff;padding:6px 10px;font:600 12px system-ui">💬 Turnir chati</button>';
    root.insertBefore(arenaHeader,root.firstChild);
    // Tournament-wide chat and private room chat are different channels.
    var arenaChat=document.createElement("section");arenaChat.id="rcArenaChat";arenaChat.hidden=true;
    arenaChat.style.cssText="width:min(100%,560px);box-sizing:border-box;background:var(--rcBar,#30243e);padding:8px 10px;flex-shrink:0;color:#fff;font:13px system-ui";
    arenaChat.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between"><b>Turnir chati</b><button type="button" data-act="close" aria-label="Yopish">✕</button></div><div class="acMessages" style="max-height:140px;overflow-y:auto;margin:6px 0"></div><form style="display:flex;gap:6px"><input aria-label="Turnirga xabar yozish" maxlength="200" placeholder="Turnirga xabar yozing…" style="min-width:0;flex:1;padding:8px;border-radius:7px;font-size:16px"><button type="submit">Yuborish</button></form><small class="acNotice" role="status"></small>';
    var arenaChatStyle=document.createElement("style");arenaChatStyle.textContent="#rcArenaChat[hidden]{display:none!important}#rcArenaChat button{border:0;border-radius:7px;padding:6px 9px;background:#7042c5;color:white;font:600 12px system-ui}#rcArenaChat .acMessages>div{padding:5px 0;border-bottom:1px solid #ffffff18;overflow-wrap:anywhere}#rcArenaChat .acMessages button{background:transparent;color:#cec0e7;padding:3px 5px;font-size:11px}";
    document.head.appendChild(arenaChatStyle);arenaHeader.insertAdjacentElement("afterend",arenaChat);
    var arenaChatSig="",arenaChatSeen="",arenaChatLastSend=0;
    function arenaChatRefresh(){
      var t=spArenaT(),hb=arenaHeader.querySelector("button");
      var enabled=!!(rcArenaFlat()&&t&&!t.chatOff);
      hb.hidden=!enabled;hb.style.display=enabled?"":"none";
      if(!enabled){arenaChat.hidden=true;return;}
      var c=t.chat||[],sig=JSON.stringify(c),last=c.length?String(c[c.length-1].id||c[c.length-1].at||""):"";
      if(!arenaChat.hidden)arenaChatSeen=last;
      hb.textContent="💬 Turnir chati"+(arenaChat.hidden&&arenaChatSeen&&last!==arenaChatSeen?" •":"");
      hb.setAttribute("aria-expanded",String(!arenaChat.hidden));
      if(arenaChat.hidden||sig===arenaChatSig)return;
      arenaChatSig=sig;var box=arenaChat.querySelector(".acMessages"),bottom=box.scrollHeight-box.scrollTop-box.clientHeight<40;
      box.textContent="";
      if(!c.length)box.textContent="Hali xabar yo‘q.";
      c.forEach(function(m){
        var row=document.createElement("div"),name=document.createElement("b"),tx=document.createElement("span");
        name.textContent=String(m.name||"O‘yinchi")+": ";tx.textContent=String(m.text||"");row.appendChild(name);row.appendChild(tx);
        if(m.id&&String(m.uid)!==spMeUid()){var report=document.createElement("button");report.type="button";report.textContent="Shikoyat";report.onclick=function(){var l=spArenaL();if(l&&l.arenaChatSend&&l.arenaChatSend({type:"lbTChatReport",tid:String(t.id),mid:String(m.id),reason:"insult"})){report.disabled=true;report.textContent="Yuborildi";}};row.appendChild(report);}
        box.appendChild(row);
      });
      if(bottom)box.scrollTop=box.scrollHeight;
    }
    arenaHeader.querySelector("button").onclick=function(){
      if(!spArenaT()||spArenaT().chatOff)return;
      arenaChat.hidden=!arenaChat.hidden;
      if(!arenaChat.hidden){arenaChatSig="";arenaChatRefresh();var box=arenaChat.querySelector(".acMessages");box.scrollTop=box.scrollHeight;}else arenaChatRefresh();
    };
    arenaChat.querySelector('[data-act="close"]').onclick=function(){arenaChat.hidden=true;arenaChatRefresh();};
    arenaChat.querySelector("form").onsubmit=function(e){
      e.preventDefault();var t=spArenaT(),l=spArenaL(),input=arenaChat.querySelector("input"),notice=arenaChat.querySelector(".acNotice"),v=input.value.trim();
      if(!v||!t||t.chatOff)return;
      if(Date.now()-arenaChatLastSend<800)return;
      if(l&&l.arenaChatSend&&l.arenaChatSend({type:"lbTChat",tid:String(t.id),text:v})){arenaChatLastSend=Date.now();input.value="";notice.textContent="";}else notice.textContent="Aloqa yo‘q. Qayta urinib ko‘ring.";
    };
    var arenaMeta=document.createElement("div");arenaMeta.id="rcArenaMeta";arenaMeta.style.cssText="display:none;width:min(96%,544px);box-sizing:border-box;align-items:center;justify-content:center;gap:6px;margin:2px auto";
    elBottom.insertAdjacentElement("afterend",arenaMeta);
    // 📐 Doska ekranga sig'sin: balandlik yetmasa (durang hisoblagichi, kichik ekran, Telegram paneli)
    // doska kichrayadi, pastki karta va tugmalar ostida qolmaydi.
    var rcFitQ = 0;
    function rcArenaFlat(){return /^A.+?G\d+$/.test(String(roomId))&&!root.classList.contains("rcMasterActive");}
    function rcFit() {
      rcFitQ = 0;
      try {
        function ix(v) { root.classList.toggle("rcIx", v); elBar.classList.toggle("rcIx", v); }
        if (root.classList.contains("rcMasterActive")) { ix(false); if (root._fitSm) { root._fitSm = 0; root.style.removeProperty("--mdBoardSize"); } return; }
        if(rcArenaFlat()){ix(false);root._fitSm=0;if(spDgvOn())root.style.setProperty("--mdBoardSize",Math.floor(Math.min(root.clientWidth,560)-dgW())+"px");else root.style.removeProperty("--mdBoardSize");elBoard.style.setProperty("margin-left",spDgvOn()?dgW()+"px":"0","important");return;}
        function bor() {   // doskaga qolgan balandlik
        var vh = root.clientHeight, used = parseFloat(getComputedStyle(root).paddingTop) || 0;
        ["spSH", "spDG", "rcStatus", "rcDrawInfo", "spPC", "rcTc", "rcTop", "rcBottom", "spMB", "spNE"].concat(root.classList.contains("rcTwo") ? ["spLM", "spNC", "spNB"] : []).forEach(function (id) {
          var el = root.querySelector("#" + id); if (!el || !el.getClientRects().length || (id === "rcDrawInfo" && el.parentNode !== root)) return;
          var cs = getComputedStyle(el); used += el.offsetHeight + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
        });
        var bar = elBar.getClientRects().length ? elBar.offsetHeight : 0;   // fixed elementda offsetParent doim null
        return vh - used - bar - 8;
        }
        var two = root.classList.contains("rcTwo"), evb = spDgvOn() ? dgW() : 0, full = Math.min(root.clientWidth, 560) - evb;
        ix(false); var joy = bor(); if (joy < full && !two) { ix(true); joy = bor(); }   // joy yetmasa kartalar va tugmalar ixchamlashadi (.rcIx, rcui.js), doska katta qoladi
        var size = Math.max(two ? 290 : 220, Math.floor(Math.min(full, joy)));
        if (size >= full && !evb) { if (root._fitSm) { root._fitSm = 0; root.style.removeProperty("--mdBoardSize"); elBoard.style.setProperty("margin-left", "calc(50% - min(50vw, 280px))", "important"); } }
        else { root._fitSm = 1; root.style.setProperty("--mdBoardSize", size + "px"); elBoard.style.setProperty("margin-left", evb + "px", "important"); }
      } catch (e) {}
    }
    function rcFitSoon() { if (!rcFitQ) rcFitQ = requestAnimationFrame(rcFit); }
    window.addEventListener("resize", rcFitSoon);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", rcFitSoon);
    if (window.ResizeObserver) { var rcRO = new ResizeObserver(rcFitSoon); [root, elBar].concat(["rcStatus", "rcDrawInfo", "rcTc", "rcTop", "rcBottom"].map(function (id) { return root.querySelector("#" + id); })).forEach(function (el) { if (el) rcRO.observe(el); }); }
    rcFitSoon();
    function rcBarPlay() { return st.color !== "spectator" && !st.finished && bothIn(); }
    elBar.onclick = function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-bb]") : null; if (!b) return;
      var k = b.getAttribute("data-bb"), off = b.classList.contains("off");
      if (st.color === "spectator" && (k === "res" || k === "draw")) { if (k === "res") { st.specFlip = !st.specFlip; render(); } else spShare(); return; }   // 👁 tomoshabin: Burish / Ulashish
      if (k === "chat") { if (!off) elChatBtn.click(); }
      else if (k === "menu") { var mb = document.getElementById("rcMenuBtn"); if (mb) mb.click(); }
      else if (k === "res") { if (!off) elResign.onclick(); }
      else if (k === "draw") {
        if (!off) { elDrawOffer.onclick(); return; }
        if (!rcBarPlay()) return;
        alert(st.drawOffer === st.color ? "Durang taklif qilindi — raqib javobi kutilmoqda" : st.drawOffer ? "Raqib durang taklif qilmoqda — javob bering" : "Durang taklif qilish uchun har tomondan kamida 10 yurish kerak");
      }
    };
    function rcBarUpd() {
      var bs = elBar.children, pl = rcBarPlay(), sp = st.color === "spectator";
      bs[0].hidden = elChatBtn.style.display === "none";
      arenaChatRefresh();
      if (elBar._sp !== sp) {   // tomoshabinda Taslim/Durang o'rnida Burish va Ulashish
        elBar._sp = sp;
        bs[1].innerHTML = sp ? "<i>" + RC_ICO.flip + "</i>Burish" : "<i>" + RC_ICO.flag + "</i>Taslim";
        bs[2].innerHTML = sp ? "<i>" + RC_ICO.share + "</i>Ulashish" : "<i>" + RC_ICO.hand + "</i>Durang";
      }
      bs[1].classList.toggle("off", !sp && !pl);
      bs[2].classList.toggle("off", !sp && !(pl && st.moves.length >= 2 && st.canDraw && !st.drawOffer));
      var u = st.unread || 0, bd = bs[0].querySelector(".bd"); bd.hidden = !u; bd.textContent = u > 9 ? "9+" : String(u);
    }
    setInterval(function () { try { rcBarUpd(); updateBerserk(); } catch (e) {} }, 300);

    // 🏟 «‹ O‘yin zali» — holat qatorining chap chekkasida (o'yinchiga): raqib kutilayotganda, o'yin tugaganda,
    // do'stlar xonasida esa ikki tomon birinchi yurishni qilmaguncha (☰ Menu → Chiqish bilan bir xil: kerak bo'lsa o'yin bekor qilinadi)
    // ⚙️ Do'stlar xonasi (chat kartasi, havola): birinchi kirgan (oq) raqib kelguncha vaqt va pozitsiyani tanlaydi — zaldagi «Yangi stol» chiplari
    if (!document.getElementById("rcZalCss")) {
      var _zc = document.createElement("style"); _zc.id = "rcZalCss";
      _zc.textContent =
        "#rcZalB{all:unset;position:absolute;z-index:30;display:none;align-items:center;gap:3px;height:34px;padding:0 14px 0 8px;border-radius:17px;box-sizing:border-box;font-family:inherit;font-size:14.5px;font-weight:700;line-height:1;background:linear-gradient(135deg,#b84fe3,#7a2fc6);color:#fff;box-shadow:0 4px 14px rgba(150,60,220,.45);cursor:pointer;white-space:nowrap;transform:translateY(-50%);-webkit-tap-highlight-color:transparent}" +
        "#rcZalB svg{width:19px;height:19px;stroke-width:2.8}#rcZalB:active{transform:translateY(-50%) scale(.96)}" +
        "#rcCfg{position:absolute;z-index:25;display:none;box-sizing:border-box;background:rgba(34,28,90,.96);border:1px solid #3d3590;border-radius:16px;padding:9px 10px;box-shadow:0 10px 30px rgba(0,0,0,.45);color:#fff;font-family:inherit}" +
        "#rcCfg .r{display:flex;align-items:center;gap:6px}#rcCfg .r+.r{margin-top:7px}#rcCfg .lb{flex:none;width:80px;font-size:12.5px;opacity:.75;font-weight:600}" +
        "#rcCfg button{all:unset;flex:1;box-sizing:border-box;text-align:center;border:1px solid #4a42a0;background:#15113d;border-radius:10px;padding:7px 0;font-size:14px;font-weight:700;color:#fff;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
        "#rcCfg button.on{border-color:#f59e0b;background:#3a2a05;color:#ffd54a}" +
        "#rcCfg .nt{margin-top:7px;text-align:center;font-size:12.5px;color:#d9d6f5}#rcCfg .r+.r.jn{margin-top:5px}";
      document.head.appendChild(_zc);
    }
    var elZalB = document.createElement("button"); elZalB.id = "rcZalB"; elZalB.type = "button";
    elZalB.innerHTML = RC_ICO.back + "<span>O‘yin zali</span>";
    root.appendChild(elZalB);
    function zalOk() {
      if (st.arena || !st.joined || st.color === "spectator" || st.etude) return false;   // tomoshabinda tepada o'z «‹» tugmasi bor
      if (st.finished || !bothIn()) return true;
      return !!st.casual && (st.moves || []).length < 2;
    }
    elZalB.onclick = function () {
      if (!zalOk()) return;
      if (st.finished || !bothIn()) { rcExit(); return; }
      if (!confirm("O‘yindan chiqmoqchimisiz?")) return;
      send({ type: "roomAbort", roomId: roomId });
      setTimeout(function () { rcExit(); }, 600);
    };
    function zalUpd() {
      var on = zalOk();
      elZalB.style.display = on ? "flex" : "none";
      if (!on) { if (elStatus._zal) { elStatus._zal = false; elStatus.classList.remove("zalOn"); elStatus.style.width = ""; elStatus.style.boxSizing = ""; elStatus.style.paddingLeft = ""; } return; }
      elStatus._zal = true; elStatus.classList.add("zalOn");
      var L = elBoard.offsetLeft + 10;   // doska ekran eniga teng bo'lsa ham chekkaga yopishmasin
      elStatus.style.boxSizing = "border-box"; elStatus.style.width = elBoard.offsetWidth + "px"; elStatus.style.paddingLeft = (elZalB.offsetWidth + 20) + "px";
      elZalB.style.left = L + "px";
      elZalB.style.top = (elStatus.offsetTop + elStatus.offsetHeight / 2) + "px";
    }
    var elCfg = null, CFG_TC = ["1+1", "2+2", "3+2", "5+3"];
    function cfgOk() { return !!st.casual && st.joined && st.color === "white" && !st.cfgLock && !bothIn() && !st.finished && !st.vsBot && !st.etude && (st.moves || []).length === 0; }
    function cfgUpd() {
      if (!cfgOk()) { if (elCfg) elCfg.style.display = "none"; return; }
      if (!elCfg) {
        elCfg = document.createElement("div"); elCfg.id = "rcCfg"; root.appendChild(elCfg);
        elCfg.onclick = function (e) {
          var b = e.target && e.target.closest ? e.target.closest("button") : null; if (!b || !cfgOk()) return;
          if (b.getAttribute("data-tc")) send({ type: "roomSetTime", roomId: roomId, tc: b.getAttribute("data-tc") });
          else if (b.getAttribute("data-pos")) send({ type: "roomSetPos", roomId: roomId, pos: b.getAttribute("data-pos") });   // IDF qayta bosilsa — yangi qura
          else if (b.getAttribute("data-mt")) { var mn = Number(b.getAttribute("data-mt")) * 2; send({ type: "roomSetGames", roomId: roomId, games: mn === st.gamesTotal ? 1 : mn }); }   // tanlangan match qayta bosilsa — bitta o'yin
          else if (b.hasAttribute("data-watch")) send({ type: "roomWatch", roomId: roomId });
        };
      }
      var chk = !!window.SP_CHK, idf = !!st.opening && !chk, k = String(st.tc) + "|" + (st.opening ? String(st.opening.id || 1) : "") + "|" + st.gamesTotal + "|" + !!st.adm, mt = st.gamesTotal > 1 ? st.gamesTotal / 2 : 0;
      if (elCfg._k !== k) {
        elCfg._k = k;
        elCfg.innerHTML = '<div class="r"><div class="lb">⏱ Vaqt</div>' + CFG_TC.map(function (v) { return '<button data-tc="' + v + '"' + (v === st.tc ? ' class="on"' : '') + '>' + v + '</button>'; }).join("") + '</div>' +
          '<div class="r"><div class="lb">♟ Pozitsiya</div><button data-pos="std"' + (idf || chk ? '' : ' class="on"') + '>Standart</button><button data-pos="idf"' + (idf ? ' class="on"' : '') + '>IDF 780</button><button data-pos="chk"' + (chk ? ' class="on"' : '') + '>Checkers</button></div>' +
          [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10]].map(function (L, i) { return '<div class="r' + (i ? ' jn' : '') + '"><div class="lb">' + (i ? '' : 'Match') + '</div>' + L.map(function (n) { return '<button data-mt="' + n + '"' + (n === mt ? ' class="on"' : '') + '>' + n + '</button>'; }).join("") + '</div>'; }).join("") +
          '<div class="nt">' + (mt ? mt + " match = " + st.gamesTotal + " o‘yin, oq va qorada bittadan" : "Bitta o‘yin") + '</div>' +
          (st.adm ? '<div class="r"><button data-watch="1">Sharhlovchi bo‘lib kuzatish</button></div>' : '');
      }
      elCfg.style.display = "block";
      elCfg.style.left = (elBoard.offsetLeft + 8) + "px"; elCfg.style.width = (elBoard.offsetWidth - 16) + "px";
      elCfg.style.top = (elBoard.offsetTop + (elBoard.offsetHeight - elCfg.offsetHeight) / 2) + "px";
    }
    setInterval(function () { try { zalUpd(); cfgUpd(); } catch (e) {} }, 400);

    // ---------- Match qatori: qaysi o'yin, umumiy hisob, tanaffus ----------
    function mtNum(x) { return String(x || 0).replace(".", ","); }
    function mtWait() { return st.gamesTotal > 1 && st.finished && !st.seriesDone; }   // o'yinlar orasi
    function mtBar() {
      var on = st.gamesTotal > 1 && st.joined && bothIn(), el = document.getElementById("spMB");
      if (!on) { if (el) { el.remove(); rcFitSoon(); } return; }
      if (!document.getElementById("spMBcss")) {
        var cs = document.createElement("style"); cs.id = "spMBcss";
        cs.textContent = "#spMB{width:min(100vw,560px);box-sizing:border-box;flex:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;margin:0 0 4px;background:#221c5a;color:#fff;font:600 13.5px/1.3 system-ui,sans-serif}#spMB .t{flex:1;min-width:0}#spMB .s{white-space:nowrap;font-size:15px}#spMB .w{width:100%;display:flex;align-items:center;gap:6px;color:#ffd54a}#spMB .w span{flex:1}" +
          "#spMB button{border:0!important;border-radius:9px;height:34px;padding:0 12px;background:#3d3799!important;color:#fff!important;-webkit-text-fill-color:#fff;font:600 13px system-ui,sans-serif}#spMB button.go{background:#15803d!important}";
        document.head.appendChild(cs);
      }
      if (!el) {
        el = document.createElement("div"); el.id = "spMB"; el.innerHTML = '<div class="t"></div><div class="s"></div><div class="w"><span></span><button type="button" data-p="1">Tanaffus</button><button type="button" class="go" data-p="0">Davom etish</button></div>';
        el.onclick = function (e) { var b = e.target.closest("button"); if (b) send({ type: "roomMatchPause", roomId: roomId, on: b.getAttribute("data-p") === "1" }); };
        root.insertBefore(el, elTop); rcFitSoon();
      }
      var g = Math.max(0, Math.min((st.played || 0) - (st.finished ? 1 : 0), st.gamesTotal - 1)), sc = st.seriesScore || {}, wait = mtWait(), adm = spNoteAdm();
      var t = st.seriesDone ? "Match tugadi" + (st.matchWalk ? " (raqib kelmadi)" : "") : "Match " + (Math.floor(g / 2) + 1) + "/" + st.gamesTotal / 2 + " · " + (g % 2 + 1) + "-o‘yin";
      var s0 = (st.white || "Oq") + " " + mtNum(sc.white) + " – " + mtNum(sc.black) + " " + (st.black || "Qora");
      if (el.children[0].textContent !== t) el.children[0].textContent = t;
      if (el.children[1].textContent !== s0) el.children[1].textContent = s0;
      var w = el.children[2], left = Math.max(0, Math.ceil(((st.nextAt || 0) - Date.now()) / 1000)), was = w.style.display;
      w.style.display = wait ? "" : "none"; if (was !== w.style.display) rcFitSoon();
      if (wait) {
        var x = st.matchPaused ? "Tanaffus" : "Keyingi o‘yin " + left + " soniyadan keyin";
        if (w.children[0].textContent !== x) w.children[0].textContent = x;
        w.children[1].style.display = adm && !st.matchPaused ? "" : "none"; w.children[2].style.display = adm ? "" : "none";
      }
    }
    setInterval(function () { try { mtBar(); } catch (e) {} }, 500);
    // ---------- Sharh paytida ikki doska: kattada tahlil, kichigida jonli o'yin (bosilsa — joy almashadi) ----------
    function spTwo() { return st.color === "spectator" && st.joined && !root.classList.contains("rcMasterActive") && !rcArenaFlat() && (spNoteOn() || !!spNoteView()); }
    function spSwap() { return !!st.nvSwap && spTwo(); }
    function spMini() {
      var on = spTwo(), el = document.getElementById("spLM");
      if (root.classList.contains("rcTwo") !== on) { root.classList.toggle("rcTwo", on); rcFitSoon(); }
      if (!on) { st.nvSwap = false; if (el) el.remove(); return; }
      if (!document.getElementById("spLMcss")) {
        var cs = document.createElement("style"); cs.id = "spLMcss";
        cs.textContent = ".rcTwo #rcTop,.rcTwo #rcBottom,.rcTwo #spDG{display:none!important}#spLM{position:relative;z-index:2;isolation:isolate;width:min(100vw,560px);box-sizing:border-box;flex:none;display:flex;gap:10px;align-items:center;padding:4px 8px;margin:0 0 4px;color:#fff;font:600 14px/1.3 system-ui,sans-serif;background:#171b45}" +
          "#spLM .mb{all:unset;flex:none;width:100px;height:100px;box-sizing:border-box;border:2px solid #7c6cf0;border-radius:4px;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);cursor:pointer;overflow:hidden}#spLM .mb div{position:relative;min-width:0;min-height:0}#spLM .mb i{position:absolute!important;inset:7%!important;width:auto!important;height:auto!important;margin:0!important;animation:none!important}" +
          "#spLM .lmI{flex:1;min-width:0}#spLM .lmI:before,#spLM .lmI:after{display:none!important}#spLM .lmT{display:inline-block;border-radius:6px;padding:1px 8px;font-size:12px}#spLM .ln{display:flex;align-items:center;gap:6px;margin-top:5px}#spLM .ln b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#spLM .ln span{border:2px solid;border-radius:7px;padding:1px 8px;font-size:15px;color:#fff!important;background:#2a2f66!important}#spLM .lmH{color:#c9c6ff;font-size:11.5px;font-weight:500;margin-left:7px}";
        document.head.appendChild(cs);
      }
      if (!el) {
        el = document.createElement("div"); el.id = "spLM";
        el.innerHTML = '<button type="button" class="mb" aria-label="Doskalarni almashtirish"></button><div class="lmI"><span class="lmT"></span><span class="lmH"></span><div class="ln"></div><div class="ln"></div></div>';
        el.querySelector(".mb").onclick = function () { st.nvSwap = !st.nvSwap; st.noteSel = null; render(); };
        root.insertBefore(el, elTop); rcFitSoon();
      }
      var sw = spSwap(), v = sw ? spNoteView() : null, b = v ? v.b : st.board, fl = flipped(), last = v ? v.last : st.moves[st.moves.length - 1], mb = el.querySelector(".mb");
      var k = JSON.stringify([b, fl, last && last.from, last && last.to, elBoard._skin]);
      if (mb._k !== k) {
        mb._k = k; mb.innerHTML = "";
        var cl = getComputedStyle(elBoard._cells[0]).backgroundColor, cd = getComputedStyle(elBoard._cells[1]).backgroundColor;
        if (/rgba\(.*, 0\)|transparent/.test(cd)) { cl = "#f0d9b5"; cd = "#b58863"; }   // rasmli doska
        for (var q = 0; q < 64; q++) {
          var r = q >> 3, c = q & 7; if (fl) { r = 7 - r; c = 7 - c; }
          var d = document.createElement("div"), hit = last && ((last.from.r === r && last.from.c === c) || (last.to.r === r && last.to.c === c));
          d.style.background = hit ? "#a3a04a" : (r + c) % 2 ? cd : cl;
          if (b[r][c]) d.appendChild(rcPieceEl(b[r][c]));
          mb.appendChild(d);
        }
      }
      var tg0 = el.querySelector(".lmT"); tg0.textContent = sw ? "Tahlil" : st.finished ? "Tugadi" : "Jonli"; tg0.style.background = sw ? "#6d5be8" : "#d63b4a";
      el.querySelector(".lmH").textContent = sw ? "bosing — kattalashadi" : "bosing — joy almashadi";
      var ln = el.querySelectorAll(".ln"), top = fl ? "white" : "black", bot = fl ? "black" : "white";
      [top, bot].forEach(function (col, i) {
        var nm = (col === "white" ? "⚪ " : "⚫ ") + (st[col] || "—");
        if (!ln[i].firstChild) ln[i].innerHTML = "<b></b><span></span>";
        ln[i].firstChild.textContent = nm; ln[i].lastChild.setAttribute("data-clock", col);
      });
      updateClocks();
    }

    // ---------- 👁 tomoshabin oynasi ----------
    function spEsc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
    function spAv(x) {   // tomoshabin rasmi yoki ism harfi
      if (x && x.av && x.u) return '<span style="background-image:url(/api/av/' + encodeURIComponent(x.u) + (/^bot/.test(String(x.u)) ? '?botav=2' : '') + ')"></span>';
      var n = String((x && x.n) || "?"), h = 0; for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 360;
      return '<span style="background:hsl(' + h + ',55%,52%)">' + spEsc(n.charAt(0).toUpperCase()) + "</span>";
    }
    function spList() { return (st.specList && st.specList.length) ? st.specList : (st.specNames || []).map(function (n) { return { n: n }; }); }
    function spOpenRoom(id) { try { if (window.__spEmb && window.parent !== window && window.parent.rcOpen) { window.parent.rcOpen(id); return; } } catch (e) {} location.href = location.pathname + "?room=" + encodeURIComponent(id); }
    function spShare() {   // jonli o'yin havolasi: Telegramda ulashish (yoki nusxa)
      var base = window.TG_APP_LINK || "https://t.me/DraughtsPRObot/play";
      var url = base + "?startapp=" + encodeURIComponent(roomId);
      var text = "👁 Jonli o‘yin: ⚪ " + (st.white || "Oq") + " — ⚫ " + (st.black || "Qora") + " · tomosha qiling!";
      if (tg && tg.openTelegramLink) { tg.openTelegramLink("https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(text)); return; }
      if (navigator.share) { navigator.share({ title: "ShashkaPRO", text: text, url: url }).catch(function () {}); return; }
      try { navigator.clipboard.writeText(url).then(function () { elInfo.textContent = "🔗 Havola nusxalandi"; }); } catch (e) {}
    }
    // Lidraughts matchi (ld_): o'yin tugagach tomoshabin matchning keyingi o'yiniga o'zi o'tadi. «Shu o‘yinda qolish» bosilsa — o'tmaydi.
    function ldWait() { return /^ld_/.test(String(roomId)) && st.color === "spectator" && !!st.finished && !st._ldStay && st._ldOn !== 0; }
    setInterval(function () {
      if (!ldWait() || document.hidden || st._ldQ) return;
      var me = st, id = roomId, inp = document.getElementById("rcInput"); st._ldEnd = st._ldEnd || Date.now();
      if (Date.now() - st._ldEnd < 3000 || (inp && inp.value.trim())) return;   // natijani ko'rib olsin; xabar yozayotgan bo'lsa kutamiz
      try { if (spNoteView()) return; } catch (e) {}
      st._ldQ = true;
      fetch("/api/ld/live", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
        if (st !== me || roomId !== id || !ldWait()) return;
        if (!j || !j.on) { if (Date.now() - me._ldEnd > 60000) { me._ldOn = 0; render(); } return; }   // match tugagan
        if (j.g && j.g.id !== id && !j.g.over) spOpenRoom(j.g.id);
      }).catch(function () {}).then(function () { me._ldQ = false; });
    }, 1500);
    function spNextLive(b) { st._nl = b; b.disabled = true; b.textContent = "⏳ Qidirilmoqda…"; send({ type: "roomLive" }); }
    // 🐉 Dragon bilan kuzatish: tomoshabin yoqadi, server baholaydi — strelka hozirgi o'rindagi kuchli yurishni yurishdan oldin ko'rsatadi
    function spDgOn() { if (!st.dgOk) return false; if (st.dgAdm) return true; try { return localStorage.getItem("spDg") === "1"; } catch (e) { return !!st._dgOn; } }   // admin uchun doim yoniq
    function spDgReq(ms) {
      if (st.color !== "spectator" || !spDgOn() || !st.joined) return;
      if (ms == null) st._dgB = 0;   // yangi yurish — band bo'lgandagi qayta urinishlar hisobi yangidan
      clearTimeout(st._dgT); st._dgT = setTimeout(function () { send({ type: "roomEval", roomId: roomId }); }, ms == null ? 250 : ms);
    }
    function spSq(i) { return "abcdefgh".charAt(i & 7) + (8 - (i >> 3)); }
    function spDgFresh(d) { return !!(d && !d.busy && !d.err && d.n === st.moves.length); }   // baho hozirgi doskaga tegishli
    function spDgTxt() {
      var d = st.dg, z = document.getElementById("spDG"); if (!z) return;
      var ev = z.querySelector(".bar b"), w = z.querySelector(".bar .tr i"), bm = z.querySelector(".bar .bm"), mv = z.querySelector(".mv");
      if (!d || d.busy || d.err) {
        ev.textContent = "…"; w.style.width = "50%"; bm.textContent = "";
        mv.textContent = !d ? "Hisoblanmoqda…" : d.err ? "Bu o‘yinni tahlil qilib bo‘lmaydi" : "Dragon band — birozdan so‘ng";
        return;
      }
      var x = typeof d.ev === "number" ? d.ev / 200 : null, big = x != null && Math.abs(x) >= 10;
      ev.textContent = x == null ? "—" : big ? (x > 0 ? "⚪ yutadi" : "⚫ yutadi") : (x > 0.05 ? "+" : x < -0.05 ? "−" : "") + Math.abs(x).toFixed(1);
      w.style.width = (x == null ? 50 : 50 + Math.max(-5, Math.min(5, x)) * 10) + "%";
      var b = d.best;   // navbatdagi tomon uchun kuchli yurish — doskadagi yashil strelka bilan bir xil
      bm.textContent = b ? (d.turn === "black" ? "⚫ " : "⚪ ") + spSq(b.from) + (b.caps ? ":" : "-") + (b.path || []).map(spSq).join(b.caps ? ":" : "-") : "";
      var h = "", m = d.mv || {}, f = m.from ? m.from.r * 8 + m.from.c : -1, t = m.to ? m.to.r * 8 + m.to.c : -1;
      if (f >= 0) {   // oxirgi qilingan yurish: Dragon bahosi bo'yicha belgi
        var pb = d.pbest, same = !!(pb && pb.from === f && pb.path && pb.path[pb.path.length - 1] === t);
        var sg = m.col === "black" ? -1 : 1, loss = typeof d.prev === "number" && typeof d.ev === "number" ? sg * (d.prev - d.ev) / 200 : 0;
        var mk = same || loss < 0.3 ? '<span class="ok">✓ aniq</span>' : loss < 0.8 ? '<span class="bad">?! noaniq</span>' : loss < 1.5 ? '<span class="bad">? xato</span>' : '<span class="bad">?? qo‘pol xato</span>';
        h = Math.ceil(d.k / 2) + ". " + (m.col === "black" ? "⚫" : "⚪") + " " + spSq(f) + (m.caps ? ":" : "-") + spSq(t) + " " + mk;
      }
      if (d.end) h += (h ? " <em>·</em> " : "") + "<em>yurish qolmadi</em>";
      mv.innerHTML = h || (b ? "<em>Yashil strelka — kuchli yurish</em>" : "—");
    }
    function spDgArrows() {   // doskada yashil strelka — navbatdagi tomon uchun Dragonning kuchli yurishi (yurishdan oldin)
      var old = document.getElementById("spDA"); if (old) old.remove();
      if ((spDgvOn() && !spDgvAuto()) || spNoteOn() || spNoteCur().shapes.length || spNoteView()) return;   // sharh paytida Dragon o'qi aralashmasin
      var d = st.dg; if (st.color !== "spectator" || !spDgOn() || !spDgFresh(d) || !d.best || !d.best.path || !d.best.path.length) return;
      spDgArrow("spDA", d.best, "#3fb950");
    }
    function spDgArrow(id, best, col) {
      var fl = flipped();
      function pt(i) { var r = i >> 3, c = i & 7; if (fl) { r = 7 - r; c = 7 - c; } return [c + 0.5, r + 0.5]; }
      var P = [best.from].concat(best.path).map(pt), n = P.length;
      var a = P[n - 2], z = P[n - 1], dx = z[0] - a[0], dy = z[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1; P[n - 1] = [z[0] - dx / L * 0.3, z[1] - dy / L * 0.3];
      var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.id = id; s.setAttribute("viewBox", "0 0 8 8");
      s.innerHTML = '<defs><marker id="' + id + 'h" markerWidth="3" markerHeight="3" refX="1.6" refY="1.5" orient="auto"><path d="M0,0 L3,1.5 L0,3z" fill="' + col + '"/></marker></defs>' +
        '<polyline points="' + P.map(function (p) { return p[0].toFixed(2) + "," + p[1].toFixed(2); }).join(" ") + '" fill="none" stroke="' + col + '" stroke-width=".15" stroke-linecap="round" stroke-linejoin="round" opacity=".85" marker-end="url(#' + id + 'h)"/>';
      if (getComputedStyle(elBoard).position === "static") elBoard.style.position = "relative";
      elBoard.appendChild(s);
    }
    function spDgSet(m) {
      if (m.off) { st.dgOk = false; st.dg = null; spSpecUI(); spDgArrows(); return; }   // admin o'chirgan
      if (m.n != null && m.n < st.moves.length) { if (st._dgN !== st.moves.length) { st._dgN = st.moves.length; spDgReq(); } return; }   // eski doska uchun javob — yangisini so'raymiz
      st.dg = m; spDgTxt(); spDgArrows();
      if (m.busy && (st._dgB = (st._dgB || 0) + 1) <= 6) spDgReq(2500);   // Dragon band — biroz kutib qayta (ko'pi bilan 6 marta)
    }
    // 🐉 sharhlash oynasidagi baho: chap chetdagi ustun, siyohrang strelka va oxirgi yurish belgisi (admin so'raydi, server hammaga tarqatadi)
    var DGW = 24;
    function dgW() { return spDgvAuto() ? 32 : DGW; }
    function spDgvAuto() { return !!(st.dgv && st.dgv.auto && !spNoteOn()); }   // jonli baho ustuni: admin sharhisiz, server o'zi yuboradi (dgbar.js)
    function spDgvOn() {
      if (spNoteOn()) return true; if (!st.dgv || !st.dgv.key || root.classList.contains("rcMasterActive")) return false;
      return st.dgv.auto ? st.color === "spectator" && !!st.joined : !spNoteAdm() && spNoteVis() && !rcArenaFlat();
    }
    function spDgvKey(b, t) { return b.map(function (r) { return r.join(""); }).join("") + (t === WHITE ? "w" : "b"); }
    function spDgvPrev(v) {   // oxirgi yurishdan oldingi o'rin (ko'p olishli urish — bitta yurish)
      if (v.v) return v.prev || null;
      var i = v.at, h; if (!i) return null;
      do { i--; h = spNoteHist(i); } while (i > 0 && h.forced);
      return { b: h.b, turn: h.turn, f: st.moves[i].from };
    }
    function spDgvReq() {
      if (!spNoteOn()) { if (st._dvK) { st._dvK = null; clearTimeout(st._dvT); send({ type: "roomDg", roomId: roomId, off: 1 }); } return; }
      var v = spNoteMine() || spNoteHist(st.moves.length); if (v.forced) return;   // urish tugamagan
      var k = spDgvKey(v.b, v.turn); if (st._dvK === k) return;
      st._dvK = k; st._dvB = 0; spDgvAsk(250);
    }
    function spDgvAsk(ms) {
      clearTimeout(st._dvT); st._dvT = setTimeout(function () {
        if (!spNoteOn()) return;
        var v = spNoteMine() || spNoteHist(st.moves.length); if (v.forced || spDgvKey(v.b, v.turn) !== st._dvK) return;
        var p = v.last ? spDgvPrev(v) : null, l = v.last;
        send({ type: "roomDg", roomId: roomId, pos: { b: v.b, t: v.turn === WHITE ? 1 : -1 }, prev: p ? { b: p.b, t: p.turn === WHITE ? 1 : -1 } : null, mv: p ? { f: p.f.r * 8 + p.f.c, t: l.to.r * 8 + l.to.c, c: l.captures && l.captures.length ? 1 : 0 } : null });
      }, ms);
    }
    function spDgvSet(m) {
      if (m.busy) { if (m.key === st._dvK && (st._dvB = (st._dvB || 0) + 1) <= 6) spDgvAsk(1500); return; }
      st.dgv = m.dgv || null; render();
    }
    function spDgvDraw() {
      spDgvReq();
      var on = spDgvOn(), bar = document.getElementById("spEB"), row = document.getElementById("spNE"), old = document.getElementById("spVA"); if (old) old.remove();
      if (root.classList.contains("rcDgv") !== on) { root.classList.toggle("rcDgv", on); rcFitSoon(); }
      if (!on) { if (bar) bar.remove(); if (row) row.remove(); return; }
      var auto = spDgvAuto(); if (root.classList.contains("rcDgvA") !== auto) { root.classList.toggle("rcDgvA", auto); rcFitSoon(); }
      if (row && row._auto !== auto) { row.remove(); row = null; }
      var adm = spNoteOn(), d = st.dgv || {}, sw = spSwap(), v = sw ? null : spNoteView(), b = v ? v.b : st.board, fl = flipped();
      var hit = !!d.key && d.key.slice(0, 64) === b.map(function (r) { return r.join(""); }).join("");
      if (!bar) { bar = document.createElement("div"); bar.id = "spEB"; bar.innerHTML = '<i></i><u></u><s class="q"></s><s class="o"></s>'; }
      if (bar.parentNode !== elBoard) { if (getComputedStyle(elBoard).position === "static") elBoard.style.position = "relative"; elBoard.appendChild(bar); }
      if (!row) {
        row = document.createElement("div"); row.id = "spNE"; row._auto = auto; row.innerHTML = '<b></b><span aria-live="polite"></span>' + (adm ? '<button type="button" data-d="pub"></button><button type="button" data-d="arr">Strelka</button>' : "");
        row.onclick = function (e) {
          var t = e.target.closest("button"), q = {}, g = st.dgv || {}; if (!t) return;
          var k = t.getAttribute("data-d"); q[k] = !g[k]; st.dgv = Object.assign({}, g, q); send(Object.assign({ type: "roomDgSet", roomId: roomId }, q)); render();
        };
      }
      if (elBoard.nextSibling !== row) elBoard.parentNode.insertBefore(row, elBoard.nextSibling);
      var bor = auto && !!document.getElementById("spDG") && spDgOn(); if (row.hidden !== bor) { row.hidden = bor; row.style.display = bor ? "none" : ""; rcFitSoon(); }   // baho Dragon kartasida turibdi — ikkinchi qator kerak emas
      if (adm) {
        var pb = row.querySelector("[data-d=pub]"), ab = row.querySelector("[data-d=arr]");
        pb.textContent = d.pub ? "Hammaga" : "Faqat menga"; pb.classList.toggle("on", !!d.pub); pb.setAttribute("aria-pressed", !!d.pub);
        ab.classList.toggle("on", !!d.arr); ab.setAttribute("aria-pressed", !!d.arr);
      }
      bar.classList.toggle("evF", fl);
      var num = row.querySelector("b"), tx = row.querySelector("span");
      if (!hit && auto && num.textContent) return;   // yangi baho kelguncha oldingisi turadi, ustun miltillamaydi
      if (!hit) { num.textContent = "…"; tx.textContent = sw ? "Tahlil doskasi kichikda" : (v ? v.forced : st.forced) ? "Urish tugamagan" : "Hisoblanmoqda"; bar.style.opacity = ".5"; return; }
      var x = typeof d.ev === "number" ? d.ev / 200 : null, big = x != null && Math.abs(x) >= 10, m = d.mv, h = "";
      bar.style.opacity = "";
      var pc = x == null ? 50 : big ? (x > 0 ? 100 : 0) : Math.round(100 / (1 + Math.exp(-0.75 * x))); bar.firstChild.style.height = pc + "%"; var tq = bar.querySelector(".q"), to = bar.querySelector(".o"); tq.textContent = 100 - pc + "%"; to.textContent = pc + "%"; tq.style.color = pc > 92 ? "#222" : ""; to.style.color = pc < 8 ? "#fff" : "";
      num.textContent = x == null ? "—" : big ? (x > 0 ? "Oq yutadi" : "Qora yutadi") : (x > 0.05 ? "+" : x < -0.05 ? "−" : "") + Math.abs(x).toFixed(1).replace(".", ",");
      if (m) {
        h = spSq(m.f) + (m.c ? ":" : "-") + spSq(m.t);
        if (typeof d.loss === "number") { var L = d.loss / 200; h += L < 0.3 ? ' <em class="ok">✓ aniq</em>' : L < 0.8 ? ' <em class="mid">?! noaniq</em>' : L < 1.5 ? ' <em class="bad">? xato</em>' : ' <em class="bad">?? qo‘pol xato</em>'; }
      } else if (!big && x != null) h = Math.abs(x) < 0.35 ? "Teng" : (x > 0 ? "Oq" : "Qora") + " ustun";
      tx.innerHTML = h;
      if (d.arr && d.best && d.best.path && d.best.path.length) { spDgArrow("spVA", d.best, "#8b5cf6"); }
    }
    // ✏️ Sharh: admin (tomoshabin sifatida) doskaga chizadi, boshqa tomoshabinlar shu zahoti ko'radi
    var NT_COL = ["#15781b", "#d0342c", "#2f6fd6", "#e6a700"], NT_NAME = ["Yashil", "Qizil", "Ko‘k", "Sariq"];
    function spNoteAdm() { return !!(st.adm && st.color === "spectator" && st.joined); }
    function spNoteOn() { return spNoteAdm() && !!st.noteOn; }
    function spNoteVis() { return st.color === "spectator" || !!st.finished; }
    // hozir ko'rsatiladigan sharh: tanlangan lahza, aks holda oxirgi kelgani
    function spNoteCur() {
      var none = { ply: st.moves.length, shapes: [], text: "", pos: null };
      if (!spNoteVis()) return none;
      if (st.peek) return st.peek;
      var n = st.note;
      if (!n || st.noteHide || (!n.pos && n.ply !== st.moves.length)) return none;
      return n;
    }
    // o'yinning i-yurishdan keyingi holati
    function spNoteHist(i) {
      var len = st.moves.length, b = startBoard(), k;
      if (i >= len) return { b: st.board, turn: st.turn === "white" ? WHITE : BLACK, forced: st.forced || null, last: st.moves[len - 1] || null, at: len };
      for (k = 0; k < i; k++) b = applyStep(b, st.moves[k]);
      var nx = st.moves[i], turn = isWhite(b[nx.from.r][nx.from.c]) ? WHITE : BLACK, prev = i ? st.moves[i - 1] : null, forced = null;
      if (prev && prev.captures && prev.captures.length && b[prev.to.r][prev.to.c] && (isWhite(b[prev.to.r][prev.to.c]) ? WHITE : BLACK) === turn && captureSteps(b, prev.to.r, prev.to.c).length) forced = prev.to;
      return { b: b, turn: turn, forced: forced, last: prev, at: i };
    }
    // sharhlovchining o'z variant/orqaga holati (null — jonli)
    function spNoteMine() {
      if (st.nv && (st.moves.length < st.nvN || !spNoteAdm())) st.nv = null;
      return st.nv || null;
    }
    function spNoteView() {   // doskada jonli holat o'rniga nima ko'rsatiladi
      var v = spNoteMine(); if (v) return v;
      var n = spNoteCur(); if (n.pos) return n.pos;
      if (st.peek && st.peek.ply < st.moves.length) return spNoteHist(st.peek.ply);
      return null;
    }
    // sharhlovchi chizsa yoki yozsa, katta doska shu pozitsiyada to'xtaydi; jonli o'yin kichik doskada davom etadi
    function spNoteFreeze() {
      if (st.nv) return;
      var h = spNoteHist(st.moves.length);
      st.nv = { b: h.b.map(function (r) { return r.slice(); }), turn: h.turn, forced: h.forced, last: h.last, at: h.at, v: false }; st.nvN = st.moves.length;
    }
    function spNotePos() {
      var v = spNoteMine();
      return v ? { b: v.b.map(function (r) { return r.slice(); }), at: v.at, v: !!v.v, t: v.turn === WHITE ? 1 : -1, last: v.last ? { from: v.last.from, to: v.last.to } : null } : null;
    }
    function spNoteSend(shapes, text) {
      st.peek = null; st.noteHide = false;
      if (st.noteOn && (shapes.length || text)) spNoteFreeze();
      st.note = { ply: st.moves.length, shapes: shapes, text: text, pos: spNotePos(), name: (st.note && st.note.name) || "" };
      send({ type: "roomNote", roomId: roomId, ply: st.note.ply, shapes: shapes, text: text, pos: st.note.pos });
      render();
    }
    function spNoteGo(i) {   // lentadan yurish tanlash: oxirgisi — jonli
      st.nvStack = []; st.noteSel = null;
      if (i >= st.moves.length) st.nv = null;
      else { st.nv = spNoteHist(i); st.nvN = st.moves.length; }
      spNoteSend([], "");
    }
    function spNoteShape(f, t) {
      var n = spNoteCur(), c = st.noteCol || 0;
      var rest = n.shapes.filter(function (z) { return !(z.f === f && z.t === t); });
      if (rest.length === n.shapes.length) rest.push({ f: f, t: t, c: c });   // shu chiziqni qayta chizsa — o'chadi
      spNoteSend(rest, n.text);
    }
    function spNoteMove(from, to) {   // variant: donani qoida bo'yicha surish
      var v = spNoteMine() || spNoteHist(st.moves.length), b = v.b, m = null;
      var p = b[from.r][from.c];
      if (!p || (isWhite(p) ? WHITE : BLACK) !== v.turn) return false;
      var all = window.allMoves(b, v.turn), hit = function (x) { return x.to.r === to.r && x.to.c === to.c; };
      if (v.forced) { if (v.forced.r !== from.r || v.forced.c !== from.c) return false; m = captureSteps(b, from.r, from.c).filter(hit)[0]; }
      else if (all.length && all[0].captures.length) m = captureSteps(b, from.r, from.c).filter(hit)[0];
      else m = all.filter(function (x) { return x.from.r === from.r && x.from.c === from.c && hit(x); })[0];
      if (!m) return false;
      var nb = applyStep(b, m), more = m.captures.length && captureSteps(nb, to.r, to.c).length;
      (st.nvStack = st.nvStack || []).push(st.nv || null);
      st.nv = { b: nb, turn: more ? v.turn : (v.turn === WHITE ? BLACK : WHITE), forced: more ? { r: to.r, c: to.c } : null, last: m, at: v.at, v: true, prev: v.forced ? v.prev : { b: v.b, turn: v.turn, f: from } };
      st.nvN = st.moves.length;
      spNoteSend([], "");
      return true;
    }
    function spNoteUndo() {
      var n = spNoteCur();
      if (n.shapes.length) spNoteSend(n.shapes.slice(0, -1), n.text);
      else if (st.nvStack && st.nvStack.length) { st.nv = st.nvStack.pop(); spNoteSend([], ""); }
    }
    function spNoteOpen(k) {   // saqlangan lahza
      var s = (st.saved || [])[k]; if (!s) return;
      if (!spNoteAdm()) { st.peek = s; render(); return; }
      st.nvStack = []; st.noteOn = true;
      if (s.pos) {
        var h = spNoteHist(Math.min(s.pos.at, st.moves.length)), turn = h.turn;
        if (s.pos.v && s.pos.last) turn = isWhite(s.pos.b[s.pos.last.to.r][s.pos.last.to.c]) ? BLACK : WHITE;
        if (s.pos.t) turn = s.pos.t > 0 ? WHITE : BLACK;
        st.nv = { b: s.pos.b.map(function (r) { return r.slice(); }), turn: turn, forced: null, last: s.pos.last, at: s.pos.at, v: s.pos.v };
      } else st.nv = s.ply < st.moves.length ? spNoteHist(s.ply) : null;
      st.nvN = st.moves.length;
      spNoteSend(s.shapes, s.text);
    }
    function spNoteName(m) {
      function q(p) { return "abcdefgh".charAt(p.c) + (8 - p.r); }
      return q(m.from) + (m.captures && m.captures.length ? ":" : "-") + q(m.to);
    }
    function spNoteCard() {
      var n = spNoteCur(), v = spNoteView(), vis = spNoteVis() && (n.text || n.shapes.length || v);
      var cap = document.getElementById("spNC");
      if (!vis) { if (cap) { cap.remove(); rcFitSoon(); } return; }
      if (!cap) {
        cap = document.createElement("div"); cap.id = "spNC";
        cap.style.cssText = "width:100%;box-sizing:border-box;flex:none;padding:8px 12px;margin:4px 0;background:#262a63;color:#fff;font:600 14px/1.4 system-ui,sans-serif;word-break:break-word";
        cap.innerHTML = '<div style="display:flex;align-items:center;gap:8px"><b></b><span data-n="tag" style="font-size:11px;border-radius:6px;padding:1px 7px"></span><span style="flex:1"></span><button type="button" data-n="live" style="border:0;border-radius:8px;height:30px;padding:0 10px;background:#7c6cf0;color:#fff;font:600 13px system-ui,sans-serif">Jonliga qaytish</button></div><div data-n="text" style="color:#dcd9ff;font-weight:500"></div>';
        elBoard.parentNode.insertBefore(cap, elBoard.nextSibling); rcFitSoon();
        cap.querySelector('[data-n="live"]').onclick = function () {
          st.peek = null;
          if (spNoteMine()) { spNoteGo(st.moves.length); return; }
          if (st.note && st.note.pos) st.noteHide = true;
          render();
        };
      }
      cap.querySelector("b").textContent = n.name || "Sharh";
      var tag = cap.querySelector('[data-n="tag"]'); tag.textContent = v ? "Tahlil" : "Jonli"; tag.style.background = v ? "#7c6cf0" : "#d63b4a";
      cap.querySelector('[data-n="live"]').style.display = v || st.peek ? "" : "none";
      cap.querySelector('[data-n="text"]').textContent = n.text;
    }
    function spNoteDraw() {
      var old = document.getElementById("spNT"); if (old) old.remove();
      spNoteCard();
      var n = spNoteCur(), from = spNoteOn() ? st.noteSel : null;
      spDgArrows();
      if (spSwap() || (!n.shapes.length && !from)) return;
      var fl = flipped();
      function pt(i) { var r = i >> 3, c = i & 7; if (fl) { r = 7 - r; c = 7 - c; } return [c + 0.5, r + 0.5]; }
      var h = "<defs>" + NT_COL.map(function (col, k) { return '<marker id="spNm' + k + '" markerWidth="3" markerHeight="3" refX="1.6" refY="1.5" orient="auto"><path d="M0,0 L3,1.5 L0,3z" fill="' + col + '"/></marker>'; }).join("") + "</defs>";
      n.shapes.forEach(function (z) {
        var a = pt(z.f), b = pt(z.t), col = NT_COL[z.c];
        if (z.f === z.t) { h += '<circle cx="' + a[0] + '" cy="' + a[1] + '" r=".44" fill="none" stroke="' + col + '" stroke-width=".08" opacity=".9"/>'; return; }
        var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy);
        h += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + (b[0] - dx / L * 0.3) + '" y2="' + (b[1] - dy / L * 0.3) + '" stroke="' + col + '" stroke-width=".14" stroke-linecap="round" opacity=".85" marker-end="url(#spNm' + z.c + ')"/>';
      });
      if (from) { var q = pt(from.r * 8 + from.c); h += '<rect x="' + (q[0] - 0.5) + '" y="' + (q[1] - 0.5) + '" width="1" height="1" fill="#7c6cf0" opacity=".5"/>'; }
      var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.id = "spNT"; s.setAttribute("viewBox", "0 0 8 8");
      s.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:8";
      s.innerHTML = h;
      if (getComputedStyle(elBoard).position === "static") elBoard.style.position = "relative";
      elBoard.appendChild(s);
    }
    function spNoteCss() {
      if (document.getElementById("spNcss")) return;
      var c = document.createElement("style"); c.id = "spNcss";
      c.textContent = ".rcNoteOn #spNC{display:flex;align-items:center;gap:8px;padding:5px 10px!important;margin:3px 0!important}.rcNoteOn #spNC>div:first-child>span:nth-child(3),.rcNoteOn #spNC [data-n=live]{display:none!important}.rcNoteOn #spNC [data-n=text]{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
        ".rcNoteOn #spDG,.rcNoteOn #rcBar,.rcNoteOn #rcEx,.rcNoteOn #rcH2H,#rcBar.rcNoteHide{display:none!important}" +
        ".rcDgv:not(.rcDgvA) #spDG{display:none!important}.rcDgv #rcBoard{overflow:visible!important;contain:none!important;clip-path:none!important}#spEB{position:absolute;left:-22px;top:0;width:18px;height:100%;box-sizing:border-box;background:#232328;border:1px solid #7a78b8;border-radius:4px;overflow:hidden;pointer-events:none}#spEB i{position:absolute;left:0;right:0;bottom:0;height:50%;background:#f4f4f4;transition:height .6s ease}#spEB.evF i{bottom:auto;top:0}#spEB s{display:none}.rcDgvA #spEB{left:-32px;width:32px;border:0;border-radius:0}.rcDgvA #spEB s{display:block;position:absolute;left:0;right:0;text-align:center;text-decoration:none;font:600 11px/16px system-ui,sans-serif;z-index:1}#spEB .q{top:2px;color:#fff}#spEB .o{bottom:2px;color:#222}#spEB.evF .q{top:auto;bottom:2px}#spEB.evF .o{bottom:auto;top:2px}#spEB u{position:absolute;left:0;right:0;top:50%;border-top:2px solid #7c6cf0}@media(prefers-reduced-motion:reduce){#spEB i{transition:none}}#spVA{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:7}" +
        "#spNE{width:100%;box-sizing:border-box;flex:none;display:flex;align-items:center;gap:6px;min-height:36px;padding:3px 8px;margin:3px 0 0;background:#1a1d4a;color:#dcd9ff;font:500 13px/1.25 system-ui,sans-serif}#spNE b{flex:none;color:#fff;font-size:17px;font-weight:600}#spNE span{flex:1;min-width:0}#spNE em{font-style:normal;white-space:nowrap}#spNE .ok{color:#5fd38a}#spNE .mid{color:#ffc857}#spNE .bad{color:#ff8a80}#spNE button{flex:none;height:32px;border:0!important;border-radius:8px;padding:0 9px;background:#343a80!important;color:#fff!important;-webkit-text-fill-color:#fff;font:600 12.5px system-ui,sans-serif;white-space:nowrap}#spNE button.on{background:#7c6cf0!important}" +
        "#spNB{width:100%;box-sizing:border-box;flex:none;padding:6px 8px;margin:4px 0;background:#1a1d4a;font:600 13px system-ui,sans-serif}" +
        "#spNB .rw{display:flex;gap:5px;margin-top:5px;align-items:center}#spNB .rw:first-child{margin-top:0}#spNB .rb{overflow-x:auto}" +
        "#spNB button{flex:1;min-width:0;height:36px;border:0!important;border-radius:8px;padding:0 6px;background:#343a80!important;color:#fff!important;-webkit-text-fill-color:#fff;font:600 13px system-ui,sans-serif;white-space:nowrap}" +
        "#spNB button.ac{background:#5146d6!important;flex:1.7}#spNB .rw:first-child button{padding:0 3px;font-size:12.5px}#spNB button.on{background:#7c6cf0!important}#spNB .rb button{flex:none;padding:0 10px}" +
        "#spNB button.cl{flex:none;width:30px;height:30px;padding:0;border-radius:50%;border:3px solid transparent!important}#spNB button.cl.on{border-color:#fff!important}" +
        "#spNB input{flex:1;min-width:0;height:38px;box-sizing:border-box;border:0;border-radius:8px;background:#fff;color:#111;padding:0 10px;font-size:16px}#spNB .send{flex:none;padding:0 14px;background:#7c6cf0!important}";
      document.head.appendChild(c);
    }
    function spNoteUI() {
      var bar = document.getElementById("spNB"), on = spNoteOn();
      spNoteCss();
      root.classList.toggle("rcNoteOn", on); elBar.classList.toggle("rcNoteHide", on);
      elBoard.style.setProperty("touch-action", on ? "none" : "manipulation", "important");
      if (!spNoteAdm()) {
        // tomoshabinga faqat saqlangan lahzalar
        if (!(spNoteVis() && (st.saved || []).length)) { if (bar) bar.remove(); return; }
      }
      var kind = spNoteAdm() ? (on ? "on" : "off") : "view";
      if (bar && bar.getAttribute("data-kind") !== kind) { bar.remove(); bar = null; }
      if (!bar) {
        bar = document.createElement("div"); bar.id = "spNB"; bar.setAttribute("data-kind", kind);
        var h = "";
        if (kind === "off") h = '<div class="rw"><button type="button" data-n="on">Sharhlash</button></div>';
        if (kind === "on") h = '<div class="rw"><button type="button" data-n="live" class="ac">Jonlidan olish</button><button type="button" data-n="move">Surish</button><button type="button" data-n="draw">Chizish</button><button type="button" data-n="flip">Burish</button><button type="button" data-n="undo">Bekor</button></div>' +
          '<div class="rw">' + NT_COL.map(function (col, k) { return '<button type="button" class="cl" data-c="' + k + '" aria-label="' + NT_NAME[k] + '" style="background:' + col + '!important"></button>'; }).join("") +
          '<button type="button" data-s="Yaxshi yurish">Yaxshi</button><button type="button" data-s="Xato">Xato</button><button type="button" data-s="Tuzoq">Tuzoq</button></div>' +
          '<div class="rw"><input maxlength="140" placeholder="Izoh yozing" enterkeyhint="send"><button type="button" class="send" data-n="txt">Yuborish</button></div>' +
          '<div class="rw rb" data-n="moves"></div>' +
          '<div class="rw"><button type="button" data-n="on">Yopish</button><button type="button" data-n="chat">Chat</button><button type="button" data-n="save">Saqlash</button><button type="button" data-n="ann">E‘lon</button><button type="button" data-n="clr">Tozalash</button></div>';
        h += '<div class="rw rb" data-n="saved"></div><div data-n="msg" style="color:#c9c6ff;margin-top:4px"></div>';
        bar.innerHTML = h;
        rcFitSoon(); elBottom.parentNode.insertBefore(bar, elBottom);   // doska tagida — pastki panel yopmasin
        var say = function () { var i = bar.querySelector("input"); spNoteSend(spNoteCur().shapes, i.value.trim()); i.value = ""; i.blur(); };
        bar.onclick = function (e) {
          var b = e.target.closest("button"); if (!b) return;
          var k = b.getAttribute("data-n");
          if (b.hasAttribute("data-i")) spNoteGo(Number(b.getAttribute("data-i")));
          else if (b.hasAttribute("data-k")) spNoteOpen(Number(b.getAttribute("data-k")));
          else if (b.hasAttribute("data-c")) { st.noteCol = Number(b.getAttribute("data-c")); st.noteTool = "draw"; st.noteSel = null; st.nvSwap = false; render(); }
          else if (b.hasAttribute("data-s")) spNoteSend(spNoteCur().shapes, b.getAttribute("data-s"));
          else if (k === "on") {
            st.noteOn = !st.noteOn; st.noteSel = null;
            if (!st.noteOn) { st.nv = null; st.nvStack = []; spNoteSend([], ""); } else render();
          }
          else if (k === "draw" || k === "move") { st.noteTool = k; st.noteSel = null; st.nvSwap = false; render(); }
          else if (k === "live") { st.nvSwap = false; spNoteGo(st.moves.length); }
          else if (k === "chat") { st.chatOpen = false; elChatBtn.onclick(); }
          else if (k === "flip") { st.specFlip = !st.specFlip; st.noteSel = null; render(); }
          else if (k === "undo") spNoteUndo();
          else if (k === "clr") { bar.querySelector("input").value = ""; spNoteSend([], ""); }
          else if (k === "txt") say();
          else if (k === "save") { var n = spNoteCur(); spNoteFreeze(); spNoteSend(n.shapes, n.text); send({ type: "roomNoteSave", roomId: roomId, pos: spNotePos() }); }
          else if (k === "ann") send({ type: "roomNoteAnn", roomId: roomId });
        };
        bar.onkeydown = function (e) { if (e.key === "Enter" && e.target.tagName === "INPUT") say(); };
      }
      // panel ekrandan pastga tushsa, sahifa siljisin (doska ota elementiga overflow:visible qo'yilgan)
      elBoard.parentNode.style.setProperty("overflow-x", "hidden", "important"); elBoard.parentNode.style.setProperty("overflow-y", "auto", "important");
      bar.querySelector('[data-n="msg"]').textContent = st.noteMsg && Date.now() < st.noteMsgTill ? st.noteMsg : "";
      var sv = bar.querySelector('[data-n="saved"]'), L = st.saved || [];
      if (sv._n !== L.length) { sv._n = L.length; sv.innerHTML = L.map(function (x, k) { return '<button type="button" data-k="' + k + '">Lahza ' + (k + 1) + "</button>"; }).join(""); }
      sv.style.display = L.length ? "" : "none";
      if (kind !== "on") return;
      bar.querySelector('[data-n="chat"]').textContent = "Chat" + (st.unread ? " (" + st.unread + ")" : "");
      var tool = st.noteTool || "move";
      bar.querySelector('[data-n="draw"]').classList.toggle("on", tool === "draw");
      bar.querySelector('[data-n="flip"]').classList.toggle("on", !!st.specFlip);
      bar.querySelector('[data-n="move"]').classList.toggle("on", tool === "move");
      [0, 1, 2, 3].forEach(function (k) { bar.querySelector('[data-c="' + k + '"]').classList.toggle("on", (st.noteCol || 0) === k); });
      var mv = bar.querySelector('[data-n="moves"]'), len = st.moves.length, at = spNoteMine() ? st.nv.at : len;
      var key = len + ":" + at;
      if (mv._k !== key) {
        mv._k = key;
        var mh = '<button type="button" data-i="0">Boshi</button>';
        for (var i = 0; i < len; i++) mh += '<button type="button" data-i="' + (i + 1) + '">' + spNoteName(st.moves[i]) + "</button>";
        mv.innerHTML = mh + '<button type="button" data-i="' + len + '">Jonli</button>';
        var act = mv.children[at >= len ? mv.children.length - 1 : at];
        if (act) { act.classList.add("on"); mv.scrollLeft = act.offsetLeft - mv.offsetLeft - mv.clientWidth / 2; }
      }
    }
    // doskada sudrab chizish / surish (faqat sharhlovchi)
    var ntDown = null;
    // o'q faqat to'q kataklarda va diagonal bo'ylab: barmoq chetga ketsa eng yaqin diagonalga to'g'rilanadi
    function spNoteSnap(x0, y0, x1, y1) {
      var box = elBoard.getBoundingClientRect(), fl = flipped();
      function unit(x, y) { var u = (x - box.left) / box.width * 8, v = (y - box.top) / box.height * 8; return fl ? [8 - u, 8 - v] : [u, v]; }
      var a = unit(x0, y0), z = unit(x1, y1);
      var c = Math.min(7, Math.max(0, Math.floor(a[0]))), r = Math.min(7, Math.max(0, Math.floor(a[1])));
      if ((r + c) % 2 !== 1) {   // oq katakdan boshlansa — barmoqqa eng yaqin to'q katak
        var best = null, bd = 99;
        [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(function (q) {
          if (q[0] < 0 || q[0] > 7 || q[1] < 0 || q[1] > 7) return;
          var d = Math.pow(q[1] + 0.5 - a[0], 2) + Math.pow(q[0] + 0.5 - a[1], 2);
          if (d < bd) { bd = d; best = q; }
        });
        r = best[0]; c = best[1];
      }
      var from = r * 8 + c, dx = z[0] - (c + 0.5), dy = z[1] - (r + 0.5);
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return [from, from];   // bosish — doira
      var sc = dx < 0 ? -1 : 1, sr = dy < 0 ? -1 : 1;
      if (c + sc < 0 || c + sc > 7) sc = -sc;
      if (r + sr < 0 || r + sr > 7) sr = -sr;
      var max = Math.min(sc > 0 ? 7 - c : c, sr > 0 ? 7 - r : r);
      var n = Math.min(max, Math.max(1, Math.round((Math.abs(dx) + Math.abs(dy)) / 2)));
      return [from, (r + sr * n) * 8 + c + sc * n];
    }
    elBoard.addEventListener("pointerdown", function (e) {
      if (!spNoteOn() || spSwap() || (e.button != null && e.button !== 0)) return;
      ntDown = cellAt(e.clientX, e.clientY);
      if (ntDown) { ntDown.x = e.clientX; ntDown.y = e.clientY; }
      try { elBoard.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    elBoard.addEventListener("pointercancel", function () { ntDown = null; });
    elBoard.addEventListener("pointerup", function (e) {
      var a = ntDown; ntDown = null;
      if (!a || !spNoteOn() || spSwap()) return;
      var z = cellAt(e.clientX, e.clientY); if (!z) return;
      var same = a.r === z.r && a.c === z.c;
      if ((st.noteTool || "move") === "draw") { var sn = spNoteSnap(a.x, a.y, e.clientX, e.clientY); spNoteShape(sn[0], sn[1]); return; }
      var from = same ? st.noteSel : a;
      st.noteSel = null;
      if (from && (from.r !== z.r || from.c !== z.c) && spNoteMove(from, z)) return;
      if (same) st.noteSel = z;
      render();
    });
    function roomReplayData(){var o=st.opening;return {moves:st.moves.slice(),white:nameLine("white"),black:nameLine("black"),winner:st.winner,start:o&&o.board?String(o.board):undefined,first:o&&o.side==="b"?"black":"white",openingId:o&&o.id?String(o.id):undefined,flip:flipped()};}
    function spAdmAnalyze() {   // 🔬 Dragon kuzatuvi ochiq tomoshabin (va admin): davom etayotgan o'yinni hozirgi pozitsiyadan tahlil taxtasida yurib ko'rish
      if (!st.dgOk) return;
      try { window.spBoardOpen({ moves: st.moves.slice(), white: nameLine("white"), black: nameLine("black"), start: st.opening && st.opening.board ? st.opening.board : undefined, first: st.opening && st.opening.side === "b" ? "black" : undefined, openingId: st.opening ? String(st.opening.id) : undefined, at: st.moves.length, flip: flipped(), live: !st.finished, winner: st.finished ? st.winner : null }); } catch (e) {}
    }
    function spSpecUI() {
      var spec = st.color === "spectator" && st.joined;
      root.classList.toggle("rcSpec", spec);
      var sh = document.getElementById("spSH"), dg = document.getElementById("spDG"), pc = document.getElementById("spPC");
      if (st.color === "spectator" && pc) { if (pc.contains(elDrawInfo)) root.insertBefore(elDrawInfo, pc); pc.remove(); }
      if (!spec) { if (sh) sh.remove(); if (dg) dg.remove(); var a0 = document.getElementById("spDA"); if (a0) a0.remove();
      (function () {
        if (!st.joined || st.color === "spectator") return;
        var L = spList(), n = st.spectators || L.length;
        if (!document.getElementById("spPCcss")) { var cs = document.createElement("style"); cs.id = "spPCcss"; cs.textContent = "#spPC{width:min(94vw,520px);height:34px;flex:none;display:flex;align-items:center;justify-content:flex-end;margin:0 0 6px;box-sizing:border-box;position:relative}#spPC[data-empty]{visibility:hidden}#spPC .sv{all:unset;display:flex;align-items:center;gap:6px;padding:4px 10px 4px 4px;border-radius:99px;background:rgba(0,0,0,.28);cursor:pointer}#spPC .avs{display:flex}#spPC .avs span{width:26px;height:26px;border-radius:50%;border:2px solid #fff;margin-left:-9px;display:flex;align-items:center;justify-content:center;color:#fff;font:700 12px system-ui,sans-serif;box-sizing:border-box;overflow:hidden;background-size:cover;background-position:center}#spPC .sv b{display:flex;align-items:center;gap:4px;font:700 14px system-ui,sans-serif;color:#e8dccb}#spPC .sv b svg{width:17px;height:17px}#spPC #spSL{position:absolute;right:0;top:100%;z-index:60;margin-top:4px;min-width:190px;max-height:260px;overflow:auto;background:#1f2a22;border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,.4)}#spPC #spSL h4{margin:0 0 8px;font:700 13px system-ui,sans-serif;color:#cfc5b5}#spPC #spSL div{display:flex;align-items:center;gap:8px;padding:4px 0;font:600 14px system-ui,sans-serif;color:#f3ebe0}#spPC #spSL div span{width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:#fff;font:700 12px system-ui,sans-serif;overflow:hidden;background-size:cover;background-position:center;flex:none}"; document.head.appendChild(cs); }
        if (!pc) {
          pc = document.createElement("div"); pc.id = "spPC";
          pc.innerHTML = '<button class="sv"><div class="avs"></div><b>' + RC_ICO.eye + "<span></span></b></button>";
          root.insertBefore(pc, elTop); pc.insertBefore(elDrawInfo, pc.firstChild); rcFitSoon();
          pc.querySelector(".sv").onclick = function (e) {
            e.stopPropagation();
            var l = document.getElementById("spSL"); if (l) { l.remove(); return; }
            var L2 = spList(); l = document.createElement("div"); l.id = "spSL";
            l.innerHTML = "<h4>Tomoshabinlar · " + (st.spectators || L2.length) + "</h4>" + L2.map(function (x) { return "<div>" + spAv(x) + spEsc(x.n) + "</div>"; }).join("");
            pc.appendChild(l);
            setTimeout(function () { document.addEventListener("click", function cl() { var q = document.getElementById("spSL"); if (q) q.remove(); document.removeEventListener("click", cl); }); }, 0);
          };
        }
        pc.toggleAttribute("data-empty", !n);
        if (!pc.classList.contains("bor") && (n || elDrawInfo.style.display !== "none")) { pc.classList.add("bor"); rcFitSoon(); }   // ixcham ko'rinishda qator bir marta chiqadi va qoladi: doska sakramaydi
        var list = pc.querySelector("#spSL");
        if (!n && list) list.remove();
        var ah = L.slice(0, 3).map(spAv).join("");
        var avs = pc.querySelector(".avs"); if (avs._h !== ah) { avs._h = ah; avs.innerHTML = ah; }
        pc.querySelector(".sv b span").textContent = String(n);
      })();
 return; }
      if (!sh) {
        sh = document.createElement("div"); sh.id = "spSH";
        sh.innerHTML = '<button class="bk" aria-label="Zalga">' + RC_ICO.back + '</button><div class="tt"><i></i><span></span></div><button class="sv"><div class="avs"></div><b>' + RC_ICO.eye + "<span></span></b></button>";
        root.insertBefore(sh, elStatus); rcFitSoon();
        sh.querySelector(".bk").onclick = function () { elZal.onclick(); };
        sh.querySelector(".sv").onclick = function (e) {
          e.stopPropagation();
          var l = document.getElementById("spSL"); if (l) { l.remove(); return; }
          var L = spList(); l = document.createElement("div"); l.id = "spSL";
          l.innerHTML = "<h4>Tomoshabinlar · " + (st.spectators || L.length) + "</h4>" + L.map(function (x) { return "<div>" + spAv(x) + spEsc(x.n) + "</div>"; }).join("");
          sh.appendChild(l);
          setTimeout(function () { document.addEventListener("click", function cl() { var q = document.getElementById("spSL"); if (q) q.remove(); document.removeEventListener("click", cl); }); }, 0);
        };
      }
      var L = spList(), n = st.spectators || L.length;
      var wn = st.winner === "white" ? st.white : st.winner === "black" ? st.black : null;
      sh.querySelector(".tt i").className = st.finished ? "off" : "";
      sh.querySelector(".tt span").textContent = !st.finished ? "Jonli tomosha" : st.winner === "draw" ? (st.reason === "abort" ? "O‘yin bekor qilindi" : "🤝 Durang") : wn ? "🏆 " + wn + " yutdi" : "O‘yin tugadi";
      var ah = L.slice(0, 4).map(spAv).join("");
      var avs = sh.querySelector(".avs"); if (avs._h !== ah) { avs._h = ah; avs.innerHTML = ah; }
      sh.querySelector(".sv b span").textContent = String(n);
      if (!st.dgOk) { if (dg) { dg.remove(); rcFitSoon(); } return; }   // 🐉 admin bu tomoshabinga (yoki hammaga) o'chirgan
      if (!dg) {
        dg = document.createElement("button"); dg.id = "spDG";
        dg.innerHTML = '<div class="ic">🐉</div><div class="t"><div class="a"><b>Dragon bilan kuzatish</b><small>Kuchli yurish strelka bilan</small></div>' +
          '<div class="z"><div class="bar"><b>…</b><div class="tr"><i></i></div><span class="bm"></span></div><div class="mv">Hisoblanmoqda…</div></div></div><div class="sw"></div><span class="an">Tahlil</span>';
        root.insertBefore(dg, elTop); rcFitSoon(); if (window.ResizeObserver && rcRO) rcRO.observe(dg);
        dg.querySelector(".an").onclick = function (e) { e.stopPropagation(); spAdmAnalyze(); };   // 🔬 «Tahlil»: shu o'yinni hozirgi pozitsiyadan taxtada yurib ko'rish (lichess kabi)
        dg.onclick = function () {
          if (st.dgAdm) { spAdmAnalyze(); return; }   // admin: doim yoniq — karta bosilsa ham tahlil ochiladi
          var on = !spDgOn(); st._dgOn = on; try { localStorage.setItem("spDg", on ? "1" : "0"); } catch (e) {}
          dg.classList.toggle("on", on);
          if (on) { st.dg = null; st._dgB = 0; spDgTxt(); spDgReq(0); } else spDgArrows();
        };
        spDgTxt();
      }
      dg.classList.toggle("on", spDgOn()); dg.classList.toggle("adm", !!st.dgAdm);
    }

    var elBerserk = document.createElement("button"); elBerserk.id = "rcBerserk";
    elBerserk.textContent = "⚡ Berserk";
    elBerserk.type = "button"; elBerserk.setAttribute("aria-label","Berserk — vaqtning yarmini berish");
    elBerserk.style.display = "none";
    // ⚡ pastki panel ustida suzib turadi — ekrandan chiqib ketmaydi
    elBerserk.dataset.fx = "1";
    root.appendChild(elBerserk);
    elBerserk.onclick = function () {
      if (!canBerserk() || !st.connected || !st.joined || elBerserk.disabled) return;
      elBerserk.disabled = true;
      if (window.SPSound && window.SPSound.unlock) window.SPSound.unlock();
      send({ type: "roomBerserk", roomId: roomId });
      setTimeout(function(){elBerserk.disabled = false; updateBerserk();}, 1500);
    };

    elChatBtn.onclick = function () {
      st.chatOpen = !st.chatOpen;
      if (st.chatOpen) st.unread = 0;
      renderChat();
      if (st.chatOpen) elMsgs.scrollTop = elMsgs.scrollHeight;
    };
    function sendChat() {
      var t = elInput.value.trim();
      if (!t) return;
      send({ type: "roomChat", roomId: roomId, text: t });
      elInput.value = "";
    }
    root.querySelector("#rcSend").onclick = sendChat;
    elInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); sendChat(); } });
    var CATS = window.SPRcUI.CATS;
    var elQ = root.querySelector("#rcQuick");
    // emojili so'zlar: bo'lim tugmalari (belgi + nomi) va so'zlar — chat panelining pastida
    var tabs = document.createElement("div");
    tabs.style.cssText = "display:flex;gap:6px;overflow-x:auto;padding:4px;margin-bottom:8px;background:rgba(0,0,0,.25);border-radius:99px;scrollbar-width:none";
    var box = document.createElement("div");
    box.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;max-height:150px;overflow-y:auto";
    function showCat(i) {
      box.innerHTML = "";
      for (var k = 0; k < tabs.children.length; k++) tabs.children[k].classList.toggle("on", k === i);
      CATS[i][2].forEach(function (p) {
        var bt = document.createElement("button");
        bt.className = "rcQp"; bt.textContent = p;
        bt.onclick = function () { send({ type: "roomChat", roomId: roomId, text: p }); };
        box.appendChild(bt);
      });
    }
    CATS.forEach(function (c, i) {
      var t = document.createElement("button");
      t.className = "rcQc"; t.textContent = c[0] + " " + c[1];
      t.onclick = function () { showCat(i); };
      tabs.appendChild(t);
    });
    elQ.appendChild(tabs); elQ.appendChild(box);
    showCat(0);
    root.querySelector("#rcCX").onclick = function () { if (st.chatOpen) elChatBtn.click(); };
    root.querySelector("#rcChatBd").onclick = function () { if (st.chatOpen) elChatBtn.click(); };
    elInput.addEventListener("keydown", function (e) { if (e.key === "Enter") sendChat(); });

    // Chat ikki bo'lim: tomoshabinlar (o'yinchilarga match tugagunicha bormaydi — server yubormaydi) va o'yinchilar
    function chSpec(x) { return x.color === "spectator"; }
    function chTabs() { return st.color === "spectator" || st.chat.some(function (x) { return x.spec; }); }
    function chTab() { return st.chatTab || (st.color === "spectator" ? "v" : "p"); }
    function chHead() {
      var on = chTabs(), el = document.getElementById("rcChT"), my = st.color === "spectator" ? "v" : "p", cin = root.querySelector("#rcCIn"), can = !on || chTab() === my;
      if (on && !el) {
        el = document.createElement("div"); el.id = "rcChT"; el.style.cssText = "display:flex;gap:6px;margin:0 0 8px";
        el.innerHTML = '<button type="button" data-t="v">Tomoshabinlar</button><button type="button" data-t="p">O‘yinchilar</button>';
        el.onclick = function (e) { var b = e.target.closest("button"); if (b) { st.chatTab = b.getAttribute("data-t"); rebuildChat(); } };
        elMsgs.parentNode.insertBefore(el, elMsgs);
      }
      if (!on && el) { el.remove(); el = null; }
      if (el) [].forEach.call(el.children, function (b) { var s1 = b.getAttribute("data-t") === chTab(); b.setAttribute("aria-pressed", s1); b.style.cssText = "flex:1;border:0;border-radius:10px;height:36px;color:#fff;font:600 14px system-ui,sans-serif;background:" + (s1 ? "#7c6cf0" : "#2a2380"); });
      cin.style.display = can ? "" : "none"; elQ.style.display = can ? "" : "none";
      var nt = document.getElementById("rcChN");
      if (!can && !nt) { nt = document.createElement("div"); nt.id = "rcChN"; nt.style.cssText = "text-align:center;opacity:.8;font-size:14px;padding:8px"; cin.parentNode.appendChild(nt); }
      if (nt) { nt.style.display = can ? "none" : ""; nt.textContent = my === "v" ? "Bu yerga faqat o‘yinchilar yozadi" : "Bu yerga tomoshabinlar yozadi"; }
    }
    function addMsg(msg) {
      if (chTabs() && (chSpec(msg) ? "v" : "p") !== chTab()) return;
      if (msg.uid && window.lbFriendState && window.lbFriendState(msg.uid) === "blocked") return;   // 🚫 bloklaganim yozganlari ko'rinmaydi
      var row = document.createElement("div");
      var who = document.createElement("b");
      who.textContent = (msg.color === "white" ? "⚪ " : msg.color === "black" ? "⚫ " : "👁 ") + (msg.prem ? "👑 " : "") + msg.name + ": ";
      who.style.color = msg.prem ? "#ffd54a" : msg.color === "spectator" ? "#8aa" : "#e3b746";
      var tx = document.createElement("span");
      tx.textContent = msg.text;
      row.appendChild(who); row.appendChild(tx);
      if (st.adm && msg.id) { var dl = document.createElement("span"); dl.textContent = " 🗑"; dl.style.cssText = "cursor:pointer;opacity:.7"; dl.onclick = function () { send({ type: "roomChatDel", roomId: roomId, id: msg.id }); }; row.appendChild(dl); }
      elMsgs.appendChild(row);
    }
    function renderChat() {
      var _bd = root.querySelector("#rcChatBd");
      if (st.vsBot) { elChatBtn.style.display = "none"; elChat.style.display = "none"; _bd.style.display = "none"; st._cbHid = true; return; }
      if (st._cbHid) { elChatBtn.style.display = ""; st._cbHid = false; if (typeof rcmChatVis === "function") rcmChatVis(); }
      if (elChatBtn.style.display === "none") st.chatOpen = false;   // chat menyuda o'chirilgan
      elChat.style.display = st.chatOpen ? "" : "none";
      _bd.style.display = st.chatOpen ? "" : "none";
      elChatBtn.textContent = "💬 Chat" + (st.unread ? " (" + st.unread + ")" : "");
    }
    function rebuildChat() {
      elMsgs.innerHTML = ""; chHead();
      for (var i = 0; i < st.chat.length; i++) addMsg(st.chat[i]);
      elMsgs.scrollTop = elMsgs.scrollHeight;
    }

    // 🔁 O'yin tugagach 10 soniyalik panel (rcui.js): Revansh / Stolga qaytish
    var rmPanel = window.SPRcUI.result({ st: function () { return st; }, id: function () { return roomId; }, send: send, leave: rcLeave, pre: "room", vid: function () { var d = roomReplayData(), w = st.wInfo || {}, b = st.bInfo || {}; d.white = st.white || w.name; d.black = st.black || b.name; d.we = w.elo; d.be = b.elo; d.wu = w.uid; d.bu = b.uid; window.spVideo(d); }, an: function () { var x = document.getElementById("rcAn"); if (x) x.click(); } });
    // vaqt rejimi tugmalari (faqat o'yin boshlanmaguncha, faqat oq tanlaydi)
    function renderExtra() {
      try { rmPanel(); } catch (e) {}
      var ex = root.querySelector("#rcEx");
      if (!ex) {
        ex = document.createElement("div"); ex.id = "rcEx";
        ex.style.cssText = "display:none;margin:4px 0 8px;padding:8px 12px;border-radius:10px;background:#1c2733;text-align:center;max-width:min(94vw,520px)";
        var s0 = root.querySelector("#rcStatus"); s0.parentNode.insertBefore(ex, s0.nextSibling);
      }
      ex.innerHTML = "";
      var spec = st.color === "spectator", ser = (st.gamesTotal || 1) > 1;
      function line(t) { var d = document.createElement("div"); d.style.margin = "4px 0"; d.textContent = t; ex.appendChild(d); }
      function btn(t, fn) { var b = document.createElement("button"); b.textContent = t; b.style.margin = "3px"; b.onclick = fn; ex.appendChild(b); return b; }
      if (!spec && !st.etude && st.vsBot && !st.rmOk && st.finished && st.white && st.black && (!ser || st.seriesDone)) {
        if (st.rematch === st.color) {
          line("⏳ Raqib javobi kutilmoqda…");
          btn("Bekor qilish", function () { send({ type: "roomRematchNo", roomId: roomId }); });
        } else if (st.rematch) {
          line("🔁 Raqib qayta o‘ynashni taklif qildi");
          btn("✅ Qabul", function () { send({ type: "roomRematch", roomId: roomId }); });
          btn("❌ Rad", function () { send({ type: "roomRematchNo", roomId: roomId }); });
        } else {
          var _rb = btn("🔁 Qayta o‘ynash", function () { send({ type: "roomRematch", roomId: roomId }); }); _rb.style.cssText = "margin:3px;background:#5c9a2e;color:#fff;border:0;border-radius:10px;padding:10px 20px;font-size:16px;font-weight:bold;box-shadow:0 3px 0 #3e6b1f"; ex.insertBefore(_rb, ex.firstChild);
        }
      }
      if (!spec && st.stake && st.finished && st.winner && st.winner !== "draw" && st.winner !== st.color && !st.vsBot && (st.moves || []).length >= 2 && window.lbStakeRematch && !st._stRm) {
        var s2 = Math.min(1000, st.stake * 2);
        btn("🔁 Revansh: 2× tikish (" + s2 + " 🪙)", function () { st._stRm = true; window.lbStakeRematch(roomId); this.disabled = true; this.textContent = "⏳ Revansh taklifi yuborildi"; });
      }
      if (false) btn("🎞 GIF qilib ulashish", function () {   // bot GIF yuboradi — u yerdan istalgan chatga ulashiladi
        var b = this; b.disabled = true; b.textContent = "⏳ GIF tayyorlanmoqda…";
        fetch("/api/gif", { method: "POST", headers: { "Content-Type": "application/json", "x-init-data": tg.initData }, body: JSON.stringify({ roomId: roomId }) })
          .then(function (r) { return r.json(); }).then(function (r) { b.textContent = r.ok ? "✅ GIF botga yuborildi — u yerdan ulashing" : "⚠️ " + (r.error || "Xatolik"); if (!r.ok) b.disabled = false; })
          .catch(function () { b.disabled = false; b.textContent = "⚠️ Server bilan aloqa yo‘q"; });
      });
      if (!spec && st.finished && st.vsBot && !st.opening && /Monster|Terminator|King ?Kong/i.test(String(st[st.botColor] || ""))) {
        var openRv = function () {
          var g0 = { moves: st.moves, me: st.color, white: nameLine("white"), black: nameLine("black"), winner: st.winner, bot: String(st[st.botColor] || "") };
          var go = function () { window.spReview(g0); };
          if (window.spReview) go(); else { var sc = document.createElement("script"); sc.src = "/review.js?v=3"; sc.onload = go; document.head.appendChild(sc); }
        };
        if (/King ?Kong/i.test(String(st[st.botColor] || ""))) btn("🦍 King Kong tahlili: xatolaringiz", openRv); else if (/Terminator/i.test(String(st[st.botColor] || ""))) btn("🦾 Terminator tahlili: xatolaringiz", openRv); else btn("👹 Monster tahlili: xatolaringiz", openRv);
        window.__rvDone = window.__rvDone || {};
        if (!window.__rvDone[roomId] && !st.opening) { window.__rvDone[roomId] = 1; setTimeout(openRv, 1800); }   // o'yin tugashi bilan o'zi ochiladi
      }
      if (spec && st.finished && ldWait()) {
        line("Keyingi o‘yin boshlanishi bilan o‘zi ochiladi");
        btn("Shu o‘yinda qolish", function () { st._ldStay = 1; render(); });
        btn("🏟 Zalga", function () { elZal.onclick(); });
      } else if (spec && st.finished && !mtWait()) {   // 👁 o'yin tugadi: boshqa jonli o'yinga o'tish yoki zalga
        var _nb = btn(st._nlT && Date.now() - st._nlT < 3000 ? "Hozir boshqa jonli o‘yin yo‘q" : "▶ Keyingi jonli o‘yin", function () { spNextLive(_nb); });
        _nb.style.cssText = "margin:3px;background:#5c9a2e;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-size:16px;font-weight:bold";
        btn("🏟 Zalga", function () { elZal.onclick(); });
      }
      ex.style.display = ex.childNodes.length ? "block" : "none";
      var _exB = !!(st.finished && ex.childNodes.length && (spec || !/^A.+?G\d+/.test(String(roomId))));   // arenada o'yinchining o'z paneli bor
      ex.classList.toggle("rcExB", _exB); root.classList.toggle("rcExOn", _exB);
    }

    function renderTc() { try { renderExtra(); } catch (e) { console.error(e); }
      elTc.innerHTML = "";
      if (st.vsBot) { renderBotSetup(); return; }
      elTc.style.display = "none"; return;   // vaqt va Standart/IDF tanlovi o‘yin oynasida yo‘q: o‘yin turi lobbida tanlanadi
      var canPick = st.color === "white" && st.moves.length === 0 && !st.finished;
      if (!canPick) { elTc.style.display = "none"; return; }
      elTc.style.display = "flex";
      st.tcs.forEach(function (tc) {
        var b = document.createElement("button");
        b.textContent = tc;
        b.style.cssText = tc === st.tc ? "background:#2b4a1f;color:#fff;font-weight:bold" : "";
        b.onclick = function () { send({ type: "roomSetTime", roomId: roomId, tc: tc }); };
        elTc.appendChild(b);
      });
      elTc.style.flexWrap = "wrap";
      var sep = document.createElement("span");
      sep.style.cssText = "flex-basis:100%;height:0";
      elTc.appendChild(sep);
      [["std", "📋 Standart"], ["idf", "IDF 780"]].forEach(function (pp) {
        var pb = document.createElement("button");
        pb.textContent = pp[1];
        var on = (pp[0] === "idf") === !!st.opening;
        pb.style.cssText = on ? "background:#2b4a1f;color:#fff;font-weight:bold" : "";
        pb.onclick = function () { send({ type: "roomSetPos", roomId: roomId, pos: pp[0] }); };
        elTc.appendChild(pb);
      });
      if (st.casual && (st.played || 0) === 0) {
        var sep2 = document.createElement("span");
        sep2.style.cssText = "flex-basis:100%;height:0";
        elTc.appendChild(sep2);
        [[1, "1 o‘yin"], [2, "2 o‘yin ⇄"], [4, "4 o‘yin ⇄"]].forEach(function (g) {
          var gb = document.createElement("button");
          gb.textContent = g[1];
          gb.style.cssText = (st.gamesTotal || 1) === g[0] ? "background:#2b4a1f;color:#fff;font-weight:bold" : "";
          gb.onclick = function () { send({ type: "roomSetGames", roomId: roomId, games: g[0] }); };
          elTc.appendChild(gb);
        });
      }
    }

    // ---------- yordamchilar ----------
    function myCode() { return st.color === "white" ? WHITE : BLACK; }
    function codeOf(color) { return color === "white" ? WHITE : BLACK; }
    function sideName(color) { return color === "white" ? "Oq" : "Qora"; }
    function flipped() { return st.color === "spectator" ? !!st.specFlip : st.color === "black"; }   // tomoshabin «Burish» bilan aylantiradi
    function bothIn() { return !!(st.white && st.black); }
    // 🚪 raqib chiqib ketdi: 15 soniya kutish, keyin «Kutish» yoki «G'alabani olish»
    var claimHide = 0;
    setInterval(function () {
      var bar = document.getElementById("rcClaim");
      var me = st.color, opp = me === "white" ? "black" : me === "black" ? "white" : null;
      var off = opp && st.offAt && st.offAt[opp];
      if (!opp || st.finished || st.masterSimul || /^Sm/.test(roomId) || st.vsBot || !off || st[opp + "Online"] || (st.moves || []).length < 2 || Date.now() < claimHide) { if (bar) bar.remove(); return; }
      if (!bar) {
        bar = document.createElement("div"); bar.id = "rcClaim";
        bar.style.cssText = "position:fixed;left:10px;right:10px;bottom:18px;z-index:2147483000;background:#1b1f45;border:1px solid #f59e0b;border-radius:18px;padding:12px;color:#fff;font:600 15px system-ui,sans-serif;text-align:center;box-shadow:0 6px 24px #0009";
        document.body.appendChild(bar);
      }
      var left = Math.ceil(((st.claimMs || 15000) - (Date.now() - off)) / 1000), nm = st[opp] || "Raqib", k = left > 0 ? "w" + left : "btn";
      if (bar.getAttribute("data-k") === k) return; bar.setAttribute("data-k", k);
      if (left > 0) bar.innerHTML = "⚠️ " + String(nm).replace(/[<>&]/g, "") + " o‘yindan chiqib ketdi<div style='font-weight:400;font-size:13px;opacity:.8;margin-top:4px'>Qaytishini kutyapmiz… <b>" + left + "</b> s</div>";
      else {
        bar.innerHTML = "⚠️ " + String(nm).replace(/[<>&]/g, "") + " qaytmadi<div style='display:flex;gap:8px;margin-top:10px'><button id='rcClW' style='flex:1;border:1px solid #3a3f6b;background:transparent;color:#fff;border-radius:12px;padding:11px;font-size:15px'>⏳ Kutish</button><button id='rcClY' style='flex:1;border:0;background:linear-gradient(90deg,#22c55e,#10b981);color:#fff;border-radius:12px;padding:11px;font-size:15px;font-weight:700'>🏆 G‘alabani olish</button></div>";
        bar.querySelector("#rcClW").onclick = function () { claimHide = Date.now() + 30000; bar.remove(); };
        bar.querySelector("#rcClY").onclick = function () { send({ type: "roomClaimWin", roomId: roomId }); bar.remove(); claimHide = Date.now() + 3000; };
      }
    }, 500);

    function computeForced(step) {
      // yurishdan keyin shu dona yana urishi kerakmi
      if (!step || !step.captures || !step.captures.length) return null;
      var p = st.board[step.to.r][step.to.c];
      if (!p) return null;
      var pc = isWhite(p) ? "white" : "black";
      if (pc !== st.turn) return null;
      return captureSteps(st.board, step.to.r, step.to.c).length ? { r: step.to.r, c: step.to.c } : null;
    }

    function confirmedBoard(position){
      if(position&&typeof window.rcBoardFromRoomState==='function')return window.rcBoardFromRoomState(position);
      return null;
    }
    function clearPending(){clearTimeout(st.moveTimer);st.moveTimer=null;st.pendingMove=null;st.pending=false;st.optim=false;st.optN=0;st.optMove=null;}
    // Javobsiz qolgan yurish: qayta ulanganda navbat va yurishlar soni o'sha bo'lsa bir marta qayta yuboriladi (server expectedPly bilan takrorni qaytaradi)
    function keepMove(){var p=st.pendingMove;if(!p)return;if(st.resend&&st.resend.seq===p.seq&&st.resend.n>=3){st.resend=null;return;}st.resend={room:roomId,seq:p.seq,move:p.move,at:st.resend&&st.resend.seq===p.seq?st.resend.at:Date.now(),n:st.resend&&st.resend.seq===p.seq?st.resend.n+1:1};}
    function resendMove(){var r=st.resend;if(!r)return;if(r.room!==roomId||st.finished||st.moves.length!==r.seq||st.turn!==st.color||Date.now()-r.at>30000){st.resend=null;return;}if(st.pending)return;if(!sendMove(r.move))st.resend=null;}
    function requireRoomSync(){st.syncAt=Date.now();clearPending();st.voiceQueue=null;st.needRebuild=true;st.pending=true;(st.ans||[]).slice().forEach(rcAnimKill);st.selected=null;st.cand=null;send({type:'roomSync',roomId:roomId});}
    function rebuild(position) {
      var authoritative=confirmedBoard(position);if(authoritative){st.board=authoritative;st.forced=position.forced||null;st.selected=null;return;}
      var b = startBoard();
      for (var i = 0; i < st.moves.length; i++) b = applyStep(b, st.moves[i]);
      st.board = b;
      st.forced = computeForced(st.moves[st.moves.length - 1]);
      st.selected = null;
    }

    function send(obj) {
      if(!st.joined&&obj.type!=="roomJoin"&&obj.type!=="roomSync")return;
      if(obj.roomId&&String(obj.roomId)!==roomId)return;
      if (ws && ws.readyState === 1) {try{ws.send(JSON.stringify(obj));return true;}catch(e){return false;}}
      return false;
    }

    function options() {
      // tanlangan dona uchun mumkin bo'lgan yurishlar
      if (!st.selected) return [];
      var caps = allCaptures(st.board, myCode());
      return caps.length
        ? captureSteps(st.board, st.selected.r, st.selected.c)
        : simpleSteps(st.board, st.selected.r, st.selected.c);
    }

    // 🎯 «Pro avtohod»: borish katagiga tusha oladigan barcha qonuniy yurishlar (urish majburiyligi hisobga olinadi)
    function movesTo(r, c) {
      var me = myCode(), caps = allCaptures(st.board, me), out = [];
      for (var i = 0; i < 8; i++) for (var j = 0; j < 8; j++) {
        if (!sameSide(st.board[i][j], me)) continue;
        var steps = caps.length ? captureSteps(st.board, i, j) : simpleSteps(st.board, i, j);
        for (var k = 0; k < steps.length; k++) if (steps[k].to.r === r && steps[k].to.c === c) out.push(steps[k]);
      }
      return out;
    }

    // ---------- chizish ----------
    function nameLine(color) {
      var nm = st[color], on = st[color + "Online"];
      var dot = color === "white" ? "⚪" : "⚫";
      return dot + " " + (nm ? (on ? "🟢 " : "🔴 ") + nm : "kutilmoqda…") +
        (st.color === color ? "  (siz)" : "");
    }

    // ismi chapda, soat o'ngda
    // o'yinchi kartasi: rasm, ism, onlayn holati va reyting, o'ngda soat (ramkada)
    function fillLine(el, color) {
      var _inf = color === "white" ? st.wInfo : st.bInfo, _nm = String(st[color] || (_inf && _inf.name) || "").trim();
      var sig = JSON.stringify([color,st.color,_nm,_inf,st[color+"Online"],st.finished,st.eloD,st.berserk && st.berserk[color]]);
      if (el._rcSig === sig && el.querySelector("[data-clock]")) return;
      el.className = "rcPc";
      var frag = document.createDocumentFragment();
      function _letter() { var d = document.createElement("span"); d.className = "av"; d.textContent = (Array.from(String(_nm || "?"))[0] || "?").toUpperCase(); return d; }
      var av;
      if (_inf && _inf.uid && _inf.av) {
        av = document.createElement("img"); av.className = "av"; av.src = "/api/av/" + encodeURIComponent(_inf.uid) + (/^bot/.test(String(_inf.uid)) ? '?botav=2' : '');
        av.onerror = function () { if (av.parentNode) av.parentNode.replaceChild(_letter(), av); };
      } else av = _letter();
      frag.appendChild(av);
      var nmD = document.createElement("div"); nmD.className = "nm";
      var b = document.createElement("b");
      b.textContent = (color === "white" ? "⚪ " : "⚫ ") + (_nm || "kutilmoqda…") + (st.color === color ? " (siz)" : "") + (st.berserk && st.berserk[color] ? " ⚡" : "");
      var sm = document.createElement("small");
      if (_nm) { var on = st[color + "Online"], ii = document.createElement("i"); ii.textContent = on ? "Onlayn" : "Oflayn"; ii.style.color = on ? "#7fc25a" : "#e0705a"; sm.appendChild(ii); }
      if (_inf && _inf.elo) {
        var _ed = st.finished && st.eloD ? st.eloD : null, _d = _ed ? _ed[color] : null, _nw = _ed ? (color === "white" ? _ed.we : _ed.be) : null;
        sm.appendChild(document.createTextNode((_nm ? " " : "") + "("));
        var _es = document.createElement("span"); _es.className = "el"; _es.textContent = typeof _d === "number" && _nw ? _nw : _inf.elo; sm.appendChild(_es);
        if (typeof _d === "number") { var _ds = document.createElement("i"); _ds.className = "eld"; _ds.textContent = (_d > 0 ? " +" : _d < 0 ? " −" : " ±") + Math.abs(_d); _ds.style.color = _d > 0 ? "#43a047" : _d < 0 ? "#e53935" : "#9e9e9e"; sm.appendChild(_ds); }   // ⭐ reyting o'zgarishi
        sm.appendChild(document.createTextNode(")"));
      }
      nmD.appendChild(b); nmD.appendChild(sm); frag.appendChild(nmD);
      var r = document.createElement("span"); r.className = "ck"; r.setAttribute("data-clock", color); r.textContent = st.everJoined ? fmt(remaining(color)) : "—";
      frag.appendChild(r); el.replaceChildren(frag); el._rcSig = sig;
    }

    function remaining(color) {
      var ms = st.clock[color] || 0;
      if (st.clockRunning && !st.finished && st.turn === color) ms -= performance.now() - st.clockAt;
      return Math.max(0, ms);
    }

    function fmt(ms) {
      if (st && st.vsBot && (st.tc === "∞" || !st.tc)) return "∞";
      if (ms < 10000) { var _t = Math.floor(ms / 100) / 10; return "0:" + (_t < 10 ? "0" : "") + _t.toFixed(1); }
      var sec = Math.ceil(ms / 1000), m = Math.floor(sec / 60), s = sec % 60;
      return m + ":" + (s < 10 ? "0" : "") + s;
    }

    function updateClocks() {
      var els = root.querySelectorAll("[data-clock]");
      for (var i = 0; i < els.length; i++) {
        var color = els[i].getAttribute("data-clock"), ms = remaining(color);
        if (st.vsBot && st.botColor === color && /King ?Kong/i.test(String(st[color] || "")) && false) { els[i].textContent = "∞"; els[i].style.background = "#1c2733"; els[i].style.color = "#fff"; continue; }   // 🦍 soatsiz
        var label = st.everJoined ? fmt(ms) : "—"; if (els[i].textContent !== label) els[i].textContent = label;
        var active = st.clockRunning && !st.finished && st.turn === color;
        var lt = root.classList.contains("rcL");   // och fon
        els[i].style.background = active ? (ms < 10000 ? "rgba(224,74,58,.22)" : "rgba(129,182,76,.2)") : (lt ? "#f3ede4" : "rgba(0,0,0,.25)");
        els[i].style.borderColor = active ? (ms < 10000 ? "#e04a3a" : "#81b64c") : (lt ? "rgba(0,0,0,.12)" : "rgba(255,255,255,.16)");
        els[i].style.color = active ? (lt ? "#2b2119" : "#fff") : (lt ? "#3a2a1d" : "#bfb3a2");
      }
    }

    function syncFirstDeadline(m) {
      var raw = Number(m.firstDeadline || m.arenaFirstDeadline) || 0;
      if (!raw) { st.arenaDeadlineRaw = 0; st.arenaFirstDeadline = 0; return; }
      if (raw === st.arenaDeadlineRaw) return;
      st.arenaDeadlineRaw = raw;
      st.arenaFirstDeadline = performance.now() + Math.max(0, raw - (Number(m.srvNow) || raw));
    }
    function canBerserk() {
      if (!st.everJoined || (!st.arena && !st.swissBerserk) || st.noBerserk || st.finished || !bothIn() || !/^(white|black)$/.test(st.color) || (st.berserk && st.berserk[st.color]) || st.optN > 0) return false;
      if (typeof st.berserkAllowed === "boolean") return st.berserkAllowed;
      var first = st.opening && st.opening.side === "b" ? "black" : "white";
      return st.color === first ? st.moves.length === 0 : st.moves.length <= 1;
    }
    function updateBerserk() {
      var show = canBerserk(); elBerserk.style.display = show ? "block" : "none";
      if(rcArenaFlat()){if(elBerserk.parentNode!==arenaMeta)arenaMeta.appendChild(elBerserk);return;}
      if(elBerserk.parentNode!==root)root.appendChild(elBerserk);
      if (!show) return;
      var draw = elBar.querySelector("[data-bb=draw]"); if (!draw) return;
      var box = draw.getBoundingClientRect(), bar = elBar.getBoundingClientRect();
      elBerserk.style.left = Math.round(box.left + box.width/2) + "px";
      elBerserk.style.bottom = Math.max(0,window.innerHeight - bar.top + 5) + "px";
    }
    function setClock(clock, running) {
      if (clock) st.clock = clock;
      st.clockRunning = !!running;
      st.clockAt = performance.now();
    }

    // ---------- platforma doskasi uslubi (mavzu, dona, qirol) ----------
    var themeCssDone = false;
    function cloneThemeCss() {
      if (themeCssDone) return;
      var css = "";
      try {
        for (var i = 0; i < document.styleSheets.length; i++) {
          var rules;
          try { rules = document.styleSheets[i].cssRules; } catch (e) { continue; }
          for (var j = 0; j < rules.length; j++) {
            var t = rules[j].cssText || "";
            if (t.indexOf("#board[") === 0) css += t.replace(/#board\[/g, "#rcBoard[") + "\n";
          }
        }
      } catch (e) {}
      if (/edeon/.test(css)) themeCssDone = true;
    if (css) {
      var old = document.getElementById("rcThemeCss"); if (old) old.remove();
      var el = document.createElement("style"); el.id = "rcThemeCss";
      el.textContent = css;
        document.head.appendChild(el);
      }
    }

    function applySkin() {
      cloneThemeCss();
      var th = "edeon", ps = "glossy", km = "\u265B", pz = "90";
      try {
        if (typeof S === "object" && S) { th = S.th || th; ps = S.ps || ps; km = S.km || km; }
      } catch (e) {}
      if (!/^(classic|green|blue|gray|walnut|purple|sand|ocean|rose|olive|photo|edeon)$/.test(th)) th = "edeon";
      elBoard.dataset.th = th;
      elBoard.dataset.ps = ps;
      elBoard.style.setProperty("--km", "'" + km + "'");
      try { pz = window.SPRcUI.sizeOf(rcm); } catch (e) {}   // o'yindagi Menu → «Tosh o‘lchami»
      elBoard.style.setProperty("--pz", pz + "%");
    }

    // 🤝 o'zaro natija (lidraughts uslubida): oxirgi 10 o'yin va umumiy hisob
    window.__h2hAdm = false;
  function h2hHdr() { return { 'x-init-data': (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || '' }; }
  try { fetch('/api/h2hreset', { headers: h2hHdr() }).then(function (r) { return r.json(); }).then(function (j) { window.__h2hAdm = !!(j && j.admin); }).catch(function () {}); } catch (x) {}
  function h2hBtn() {
    if (!(st.botUid && window.__h2hAdm)) return '';
    var S = 'background:none;border:0;color:#ffb4b4;font-size:12px;padding:4px 2px';
    return '<div style="display:flex;justify-content:flex-end;gap:14px;margin-top:2px"><button data-h2h="one" style="' + S + '">🗑 Shu bot</button><button data-h2h="all" style="' + S + '">🗑 Hammasi</button></div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-h2h]') : null;
    if (!b) return;
    var one = b.getAttribute('data-h2h') === 'one';
    var msg = (one ? 'Shu bot bilan hisob' : 'Hamma botlar bilan hisob') + ' o‘chiriladi. Qaytarib bo‘lmaydi. Davom etasizmi?';
    function go() {
      fetch('/api/h2hreset' + (one && st.botUid ? '/' + encodeURIComponent(st.botUid) : ''), { method: 'POST', headers: h2hHdr() })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && j.ok) { st.h2h = null; var el = document.getElementById('rcH2H'); if (el) el.style.display = 'none'; } })
        .catch(function () {});
    }
    try { var tg = window.Telegram && Telegram.WebApp; if (tg && tg.showConfirm) { tg.showConfirm(msg, function (ok) { if (ok) go(); }); return; } } catch (x) {}
    if (confirm(msg)) go();
  });
  // 🤝 o'zaro hisob — bitta qatorda: «Siz 3.5 : 1.5 Raqib» (har bir o'yin alohida ko'rsatilmaydi, joy egallamaydi)
  function drawH2H(topColor, bottomColor) {
      var el = document.getElementById("rcH2H"), h = st.h2h;
      if (!h || !h.n) { if (el) el.style.display = "none"; return; }
      if (!el) { el = document.createElement("div"); el.id = "rcH2H"; elBottom.parentNode.insertBefore(el, elBottom.nextSibling); }
      el.style.display = "";
      var sc = function (x) { return String(Math.round((+x || 0) * 2) / 2); };
      var nm = function (c) { return String(st[c] || (c === "white" ? "Oq" : "Qora")).replace(/[<>&"]/g, ""); };
      var me = bottomColor, op = topColor;
      el.innerHTML = '<span class="t">O‘zaro hisob</span><span class="s"><span>' + (st.color === me ? "Siz" : nm(me)) + '</span><b>' + sc(h[me]) + ' : ' + sc(h[op]) + '</b><span>' + nm(op) + '</span></span>' + h2hBtn();
    }
    // tosh elementi (do'kon donasi tanlangan bo'lsa — uning rasmi)
    function rcPieceEl(p) {
      var pc = document.createElement("i");
      pc.className = "piece pc " + (isWhite(p) ? "w" : "b") + (isKing(p) ? " k" : ""); var _u = window.spEqId ? "/api/shop/img?id=" + encodeURIComponent(window.spEqId) + "&k=" + (isWhite(p) ? "w" : "b") + (isKing(p) ? "k" : "") : ""; if (_u) { var _ps = pc.style; _ps.setProperty("background-image", "url(\"" + _u + "\")", "important"); _ps.setProperty("background-size", "contain", "important"); _ps.setProperty("background-position", "center", "important"); _ps.setProperty("background-repeat", "no-repeat", "important"); _ps.setProperty("background-color", "transparent", "important"); _ps.setProperty("border", "0", "important"); _ps.setProperty("box-shadow", "none", "important"); pc.classList.add("spImg"); if (!document.getElementById("spImgCss")) { var _sc = document.createElement("style"); _sc.id = "spImgCss"; _sc.textContent = "html body .cell .pc.spImg::before,html body .cell .pc.spImg::after{display:none!important;content:none!important}"; document.head.appendChild(_sc); } }
      return pc;
    }
    // 🎞 yurish animatsiyasi (lidraughts kabi): tosh sirpanib boradi; ko'p dona olishda yo'lni birma-bir bosib o'tadi,
    // urilganlar xira bo'lib turadi va oxirida birga olinadi. Bot hamma qadamni bir lahzada yuborsa ham harakat navbat bilan ko'rinadi.
    // Faqat ko'rinish: doska holati va soat darhol yangilanadi. st.ans — ko'rinayotgan harakatlar.
    var RC_ANIM_MS = 170, RC_CAP_MS = 140;
    function rcAnimReq(mv, board) {   // yurish qo'llanishidan OLDINGI doska bilan chaqiriladi; qaytaradi: shu qadam necha ms dan keyin boshlanadi
      try {
        if (!mv || !mv.from || !mv.to || !board || !board[mv.from.r]) return 0;
        var now = performance.now(), w = isWhite(board[mv.from.r][mv.from.c]), cs = mv.captures || [], L = st.ans || (st.ans = []), A = L[L.length - 1], e = A && A.path[A.path.length - 1];
        if (!A || !cs.length || !A.caps.length || A.w !== w || e.r !== mv.from.r || e.c !== mv.from.c) { L.push(A = { w: w, path: [mv.from], at: [], t: [], caps: [], tm: [], d: RC_ANIM_MS }); while (L.length > 2) { rcAnimKill(L[0]); L = st.ans; } }   // rcAnimKill st.ans ni yangi ro'yxatga almashtiradi: eski L ga qarab turish cheksiz aylanish edi
        A.path.push(mv.to); A.at.push(now); if (A.at.length > 1) A.d = RC_CAP_MS;
        for (var k = 0; k < A.at.length; k++) A.t[k] = k ? Math.max(A.at[k], A.t[k - 1] + A.d) : A.at[0];
        cs.forEach(function (q) { var p = board[q.r] && board[q.r][q.c]; if (p) A.caps.push({ r: q.r, c: q.c, p: p, i: A.at.length - 1 }); });
        return Math.max(0, A.t[A.t.length - 1] - now);
      } catch (x) { return 0; }
    }
    function rcAnimKill(A) {
      A.tm.forEach(clearTimeout); A.tm = []; if (A.an) { try { A.an.cancel(); } catch (e) {} A.an = null; } if (A.tc) A.tc.style.zIndex = "";
      A.caps.forEach(function (q) { if (q.g) { q.g.remove(); q.g = null; } });
      if (st.ans) st.ans = st.ans.filter(function (x) { return x !== A; });
    }
    // 🎯 Oldindan urish: tanlangan donadan raqib donasi orqali o'tadigan bo'sh katakni topamiz.
    // Shunda o'yinchi "shu donani olaman" deb raqib donasining o'zini bosa oladi.
    function preLand(from, at) {
      try {
        var dr = at.r - from.r, dc = at.c - from.c;
        if (!dr || Math.abs(dr) !== Math.abs(dc)) return null;
        var sr = dr > 0 ? 1 : -1, sc = dc > 0 ? 1 : -1, n = Math.abs(dr);
        for (var i = 1; i < n; i++) if (st.board[from.r + sr * i][from.c + sc * i]) return null;   // orada dona bo'lmasin
        var lr = at.r + sr, lc = at.c + sc;
        if (lr < 0 || lr > 7 || lc < 0 || lc > 7) return null;
        if (st.board[lr][lc]) return null;                                                        // orqasi bo'sh bo'lsin
        return { r: lr, c: lc };
      } catch (e) { return null; }
    }
    // ⛔ Oldindan yurish faqat o'ynaladigan (to'q) katakka va faqat diagonal bo'yicha qo'yiladi.
    // Ilgari bosilgan har qanday bo'sh katak qabul qilinardi — oq xona ham, diagonal bo'lmagan
    // katak ham belgilanib qolardi.
    function preStep(from, to) {
      try {
        if ((to.r + to.c) % 2 !== 1) return false;                 // oq xona — hech qachon
        var dr = to.r - from.r, dc = to.c - from.c;
        if (!dr || Math.abs(dr) !== Math.abs(dc)) return false;    // diagonal bo'lmasa
        var p = st.board[from.r][from.c];
        if (!p) return false;
        var king = false; try { king = !!(window.isKing && isKing(p)); } catch (e) {}
        if (!king && Math.abs(dr) > 2) return false;               // oddiy dona: yurish yoki urish tushishi
        return true;
      } catch (e) { return false; }
    }
    // Raqib navbatida band katak ham kelajakdagi tushish nuqtasi bo'lishi mumkin.
    function queuePre(r, c, direct) {
      var to = { r: r, c: c }, p = st.board[r][c], pm = st.pre;
      if (pm && pm.from.r === r && pm.from.c === c) { st.pre = null; return; }
      if (pm && (direct || !pm.to)) {
        var valid = preStep(pm.from, to);
        // Raqib donasini bosib urishni belgilash eski qulayligi saqlanadi.
        var land = !direct && p && !sameSide(p, myCode()) && Math.abs(r - pm.from.r) === 1 ? preLand(pm.from, to) : null;
        if (land && preStep(pm.from, land)) { pm.to = land; return; }
        if (valid) { pm.to = to; return; }
        land = !direct && p && !sameSide(p, myCode()) ? preLand(pm.from, to) : null;
        if (land && preStep(pm.from, land)) { pm.to = land; return; }
      }
      if (!direct && sameSide(p, myCode())) { st.pre = { from: to }; return; }
      if (pm && !p && preStep(pm.from, to)) { pm.to = to; return; }
      st.pre = null;
    }
    // Oldindan bir nechta yurish (Menu → «Oldindan bir nechta yurish», rcm.multi): st.preL — navbat [{from,to}], ko'pi 5 ta; st.preS — tanlangan dona.
    // Belgilash rejadagi doskada tekshiriladi: 1-yurishdan bo'shagan katakka 2-yurishni qo'ysa bo'ladi. Navbat kelganda birinchisi
    // odatdagi qoidalar bilan (majburiy urish ham) tekshiriladi, to'g'ri kelmasa butun navbat bekor bo'ladi.
    var PRE_MAX = 5;
    function preMulti() { return typeof rcm !== "undefined" && !!rcm.multi; }
    function preClear() { st.preL = null; st.preS = null; st.preSent = -1; }
    function prePlan() {
      var b = st.board;
      (st.preL || []).forEach(function (m) {
        var dr = Math.sign(m.to.r - m.from.r), dc = Math.sign(m.to.c - m.from.c), cap = [];
        for (var r = m.from.r + dr, c = m.from.c + dc; r !== m.to.r; r += dr, c += dc) if (b[r][c] && !sameSide(b[r][c], myCode())) cap.push({ r: r, c: c });
        if (b[m.from.r][m.from.c]) b = applyStep(b, { from: m.from, to: m.to, captures: cap });
      });
      return b;
    }
    function preOk(b, from, to) {
      var p = b[from.r][from.c], dr = to.r - from.r;
      if (!sameSide(p, myCode()) || sameSide(b[to.r][to.c], myCode())) return false;
      if ((to.r + to.c) % 2 !== 1 || !dr || Math.abs(dr) !== Math.abs(to.c - from.c)) return false;
      if (window.SP_CHK) { var fw = isWhite(p) ? -1 : 1; return isKing(p) ? Math.abs(dr) < 3 : dr === fw || dr === 2 * fw; }   // Checkers
      if (isKing(p)) return true;
      return Math.abs(dr) === 2 || dr === (isWhite(p) ? -1 : 1);   // oddiy dona: oldinga bir katak yoki urib sakrash
    }
    function queueMulti(r, c, direct) {
      var L = st.preL || (st.preL = []), b = prePlan(), p = b[r][c], S = st.preS, to = { r: r, c: c }, own = sameSide(p, myCode());
      if (S && S.r === r && S.c === c) { st.preS = null; return; }
      if (!own && S && L.length < PRE_MAX) {
        if (p && !direct) {   // raqib donasini bosib urish
          var dr = Math.sign(r - S.r), dc = Math.sign(c - S.c), l = { r: r + dr, c: c + dc };
          if (Math.abs(r - S.r) === Math.abs(c - S.c) && l.r >= 0 && l.r < 8 && l.c >= 0 && l.c < 8 && !b[l.r][l.c] && preOk(b, S, l)) to = l;
        }
        if (preOk(b, S, to)) { L.push({ from: S, to: to }); st.preS = null; return; }
      }
      if (direct) { st.preS = null; return; }
      if (own) { st.preS = to; return; }
      if (S && L.length >= PRE_MAX) { st.preS = null; return; }   // to'lgan: ortiqchasi qabul qilinmaydi, bori qoladi
      preClear();
    }
    function runMultiPre() {
      if (!st.preL && !st.preS) return;
      if (st.finished || !preMulti()) { preClear(); return; }
      if (st.turn !== st.color || st.pending || st.masterPaused || botBusy || st.preBusy || drag.on) return;
      var L = st.preL || [];
      if (L.length && st.preSent === st.moves.length && !st.resend) { preClear(); setTimeout(render, 0); return; }   // server oldingisini qabul qilmadi
      if (!L.length) {   // faqat dona tanlangan: navbat kelganda oddiy tanlov bo'lib qoladi
        var S = st.preS; preClear();
        if (S && !st.forced && sameSide(st.board[S.r][S.c], myCode())) { st.selected = S; if (!options().length) st.selected = null; setTimeout(render, 0); }
        return;
      }
      var own = st, ply = st.moves.length; st.preBusy = true;
      setTimeout(function () {
        own.preBusy = false;
        try {
          if (st !== own || !st.joined || !st.preL || !st.preL.length) return;
          if (st.turn !== st.color || st.pending || st.finished || st.masterPaused || st.optN > 0 || st.moves.length !== ply) { render(); return; }
          var m = st.preL[0], hit = null, o = [];
          if (sameSide(st.board[m.from.r][m.from.c], myCode())) {
            if (st.forced) o = st.forced.r === m.from.r && st.forced.c === m.from.c ? captureSteps(st.board, m.from.r, m.from.c) : [];
            else { st.selected = m.from; o = options(); st.selected = null; }
          }
          for (var q = 0; q < o.length; q++) if (o[q].to.r === m.to.r && o[q].to.c === m.to.c) hit = o[q];
          if (!hit) { preClear(); render(); return; }
          st.preL.shift(); st.preSent = ply;
          if (!sendMove(hit)) { preClear(); render(); }
        } catch (e) { st.selected = null; preClear(); render(); }
      }, 0);
    }
    function runQueuedPre() {
      if (!st.pre || !st.pre.to || st.turn !== st.color || st.pending || st.forced || st.finished || st.masterPaused || botBusy) return;
      var pm = st.pre, pmState = st, ply = st.moves.length;
      st.pre = null;
      setTimeout(function () {
        try {
          if (st !== pmState || !st.joined) return;
          if (st.turn !== st.color || st.pending || st.forced || st.finished || st.masterPaused || st.optN > 0 || st.moves.length !== ply || !sameSide(st.board[pm.from.r][pm.from.c], myCode())) { render(); return; }
          st.selected = pm.from;
          var po = options(), pf = null;
          st.selected = null;
          for (var q = 0; q < po.length; q++) if (po[q].to.r === pm.to.r && po[q].to.c === pm.to.c) pf = po[q];
          if (pf) { if (!sendMove(pf)) render(); } else render();
        } catch (e) { st.selected = null; render(); }
      }, 0);
    }
    function rcCell(r, c) { return elBoard.querySelector('.cell[data-r="' + r + '"][data-c="' + c + '"]'); }
    function rcAnimDraw() {   // har chizishda: ketayotgan harakat uzilmaydi, qadam qo'shilsa davom etadi
      if (!("translate" in document.body.style) || !elBoard.animate) { st.ans = []; return; }
      (st.ans || []).slice().forEach(function (A) {
        var now = performance.now(), n = A.t.length, t0 = A.t[0], end = A.t[n - 1] + A.d, to = A.path[n], tc = rcCell(to.r, to.c), el = tc && tc._pc, many = n > 1;
        var op = A.caps.length && !st.finished && st.forced && st.turn === (A.w ? "white" : "black");   // olish hali tugamagan
        A.tm.forEach(clearTimeout); A.tm = [];
        var later = function (at, f) { var ms = at - performance.now(); if (ms <= 0) f(); else A.tm.push(setTimeout(f, ms)); };
        if (el && end > now && isWhite(st.board[to.r][to.c]) === A.w && (A.el !== el || A.n !== n)) {
          var b = tc.getBoundingClientRect(), ps = A.path.map(function (q) { var x = rcCell(q.r, q.c).getBoundingClientRect(); return (x.left - b.left) + "px " + (x.top - b.top) + "px"; }), kf = [];
          for (var k = 0; k < n; k++) kf.push({ offset: (A.t[k] - t0) / (end - t0), translate: ps[k], easing: many ? "ease-in-out" : "cubic-bezier(.2,.75,.3,1)" }, { offset: k === n - 1 ? 1 : (A.t[k] + A.d - t0) / (end - t0), translate: ps[k + 1] });
          if (A.an) A.an.cancel(); if (A.tc && A.tc !== tc) A.tc.style.zIndex = "";
          tc.style.zIndex = "6"; tc.style.overflow = "visible"; if (getComputedStyle(tc).position === "static") tc.style.position = "relative";
          A.an = el.animate(kf, { duration: end - t0 }); A.an.currentTime = now - t0; A.el = el; A.n = n; A.tc = tc;
        }
        A.caps.forEach(function (q) {
          var cc = rcCell(q.r, q.c); if (!cc || cc._pc) { if (q.g) { q.g.remove(); q.g = null; } return; }
          if (!q.g) { q.g = rcPieceEl(q.p); q.g.style.pointerEvents = "none"; q.g.classList.add("rcGh"); }
          if (q.g.parentNode !== cc) cc.appendChild(q.g);
          var g = q.g;
          if (many || op) later(A.t[q.i] + A.d, function () { g.style.opacity = ".3"; });
          else if (!g._f) { g._f = 1; void g.offsetWidth; g.style.transition = "opacity " + (A.d + 90) + "ms ease-out " + Math.round(A.d * 0.4) + "ms, scale " + (A.d + 90) + "ms ease-out " + Math.round(A.d * 0.4) + "ms"; g.style.opacity = "0"; g.style.scale = ".8"; }
        });
        if (!op) later(end + (many || !A.caps.length ? 0 : A.d + 90), function () { rcAnimKill(A); });
        else later(end, function () { if (A.tc) A.tc.style.zIndex = ""; });
      });
    }
    function render() {
      var fl = flipped();
      var topColor = fl ? "white" : "black";
      var bottomColor = fl ? "black" : "white";
      fillLine(elTop, topColor);
      fillLine(elBottom, bottomColor);
      try { drawH2H(topColor, bottomColor); } catch (e) {}
      updateClocks();

      if (st.pre && !st.pre.to && st.turn === st.color && !st.pending) { if (!st.forced && sameSide(st.board[st.pre.from.r][st.pre.from.c], myCode())) { st.selected = st.pre.from; if (!options().length) st.selected = null; } st.pre = null; }
      var opts = options();
      root.classList.toggle("rcArenaFlat",rcArenaFlat());
      if(rcArenaFlat()){var at=spArenaT();arenaHeader.querySelector("#rcArenaName").textContent=at?String(at.name||"Arena"):"Arena";}
      applySkin();
      var ntView = null; try { ntView = spSwap() ? null : spNoteView(); } catch (e) {}   // sharhlovchi varianti / lahza
      var shown = ntView ? ntView.b : st.board;
      var pmk = {}, pmA = function (q) { return pmk[q.r + "," + q.c] || (pmk[q.r + "," + q.c] = { n: [] }); };   // oldindan belgilangan yurishlar kataklari
      if (preMulti() && !st.finished) { (st.preL || []).forEach(function (m, i) { pmA(m.from); pmA(m.to).n.push(i + 1); }); if (st.preS) pmA(st.preS); }
      var lastMv = ntView ? ntView.last : st.moves.length ? st.moves[st.moves.length - 1] : null;
      if (!elBoard._big) { elBoard._big = 1; var _bs = elBoard.style; _bs.setProperty("width", "var(--mdBoardSize, min(100vw, 560px))", "important"); _bs.setProperty("height", "var(--mdBoardSize, min(100vw, 560px))", "important"); _bs.setProperty("max-width", "none", "important"); _bs.setProperty("margin-left", (root.classList.contains("rcMasterActive")||rcArenaFlat()) ? "0" : "calc(50% - min(50vw, 280px))", "important"); _bs.setProperty("margin-right", "0", "important"); _bs.setProperty("border", "0", "important"); _bs.setProperty("border-radius", "0", "important"); _bs.setProperty("box-sizing", "border-box", "important"); try { elBoard.parentNode.style.setProperty("overflow", (root.classList.contains("rcMasterActive")||rcArenaFlat()) ? "auto" : "visible", "important"); } catch (e) {} }
      // 🧱 Doskani har safar qaytadan yasamaymiz: 64 katak bir marta yaratiladi, keyin faqat
      // o'zgargan joy yangilanadi. Shunda donalar DOM da saqlanib qoladi — rasm qayta
      // yuklanmaydi, animatsiya uzilmaydi, arzon telefonda ham silliq ishlaydi.
      var _skin = (window.spEqId || "") + "|" + (elBoard.dataset.ps || "") + "|" + (elBoard.dataset.th || "");
      var _nt = document.getElementById("spNT"); if (_nt) _nt.remove();
      if (elBoard._flip !== fl || elBoard._skin !== _skin || !elBoard._cells || elBoard._cells.length !== 64 || elBoard.children.length - elBoard.querySelectorAll("#spEB,#spVA").length !== 64) {
        elBoard.innerHTML = ""; elBoard._flip = fl; elBoard._skin = _skin; elBoard._cells = [];
        for (var _q = 0; _q < 64; _q++) { var _cc = document.createElement("div"); elBoard.appendChild(_cc); elBoard._cells.push(_cc); }
      }
      for (var dr = 0; dr < 8; dr++) {
        for (var dc = 0; dc < 8; dc++) {
          var r = fl ? 7 - dr : dr, c = fl ? 7 - dc : dc;
          var cell = elBoard._cells[dr * 8 + dc];
          cell.className = "cell sq " + (((r + c) % 2) ? "d" : "l");
          cell.dataset.r = r; cell.dataset.c = c;
          if (lastMv && lastMv.from && lastMv.to &&
              ((lastMv.from.r === r && lastMv.from.c === c) || (lastMv.to.r === r && lastMv.to.c === c))) cell.classList.add("lm");
          if (st.selected && st.selected.r === r && st.selected.c === c) cell.classList.add("sel");
          if (st.cand) for (var ci = 0; ci < st.cand.length; ci++) if (st.cand[ci].r === r && st.cand[ci].c === c) cell.classList.add("cand");   // 🎯 shu katakka bora oladigan donalar
          if (st.pre && ((st.pre.from.r === r && st.pre.from.c === c) || (st.pre.to && st.pre.to.r === r && st.pre.to.c === c))) cell.classList.add("pre");
          for (var k = 0; k < opts.length; k++) {
            if (opts[k].to.r === r && opts[k].to.c === c) cell.classList.add(opts[k].captures.length ? "cp" : "tg");
          }
          var p = shown[r][c];
          if (p) {
            if (!cell._pc || cell._pv !== p || !cell._pc.parentNode) { if (cell._pc) { try { cell._pc.remove(); } catch (e) {} } cell._pc = rcPieceEl(p); cell._pv = p; cell.appendChild(cell._pc); }
            else { var _st0 = cell._pc.style; if (_st0.visibility) _st0.visibility = ""; }   // sudrashdan qolgan yashirin holat tiklanadi
          } else if (cell._pc) { try { cell._pc.remove(); } catch (e) {} cell._pc = null; cell._pv = 0; }
          if (cell._pg) { try { cell._pg.remove(); } catch (e) {} cell._pg = null; }
          var pmq = pmk[r + "," + c];
          if (pmq) { cell.classList.add("pmq"); if (pmq.n.length) { var pb = document.createElement("div"); pb.className = "pmB"; pb.innerHTML = (p ? "" : "<i></i>") + "<b>" + pmq.n.join("·") + "</b>"; cell._pg = pb; cell.appendChild(pb); } }
          if (st.pre && st.pre.to && st.pre.to.r === r && st.pre.to.c === c) { var pg = document.createElement("div"); pg.className = "preGhost"; cell._pg = pg; cell.appendChild(pg); }   // ⏳ oldindan yurish qayerga tushishi
        }
      }

      if (st.ans && st.ans.length) try { if (ntView) st.ans.slice().forEach(rcAnimKill); else rcAnimDraw(); } catch (e) {}
      try { spSpecUI(); spDgArrows(); spNoteUI(); spMini(); mtBar(); spNoteDraw(); spDgvDraw(); } catch (e) {}   // 👁 tomoshabin: tepa qator, Dragon kartasi va strelkalar
      if (!document.getElementById("rcPreCss")) { var pcs = document.createElement("style"); pcs.id = "rcPreCss"; pcs.textContent = ".cell.cand{box-shadow:inset 0 0 0 4px #ffd76a!important}" +
        ".rcDragGhost{position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;will-change:transform;transform:translate(-50%,-50%) scale(1.15);opacity:.95;filter:drop-shadow(0 8px 12px rgba(0,0,0,.55))}" +
        ".cell.dhov{box-shadow:inset 0 0 0 5px #7dd3fc!important}" +                                  /* sudrayotganda barmoq ostidagi katak */
        ".cell.pre{box-shadow:inset 0 0 0 100px rgba(74,163,255,.28),inset 0 0 0 4px #4aa3ff!important;animation:rcPre 1.2s ease-in-out infinite}" +
        "@keyframes rcPre{50%{box-shadow:inset 0 0 0 100px rgba(74,163,255,.14),inset 0 0 0 4px #9ed0ff}}" +
        ".preGhost{position:absolute;left:10%;top:10%;width:80%;height:80%;border-radius:50%;opacity:.45;pointer-events:none;border:2px dashed #cfe8ff}" +   /* oldindan yurishning borish nuqtasi */
        ".cell.pmq{position:relative;box-shadow:inset 0 0 0 100px rgba(255,170,40,.4),inset 0 0 0 3px #ffb02e!important}.pmB{position:absolute;inset:0;pointer-events:none;z-index:8;-webkit-user-select:none;user-select:none}.pmB i{position:absolute;inset:10%;border-radius:50%;border:2px dashed rgba(255,255,255,.55);background:rgba(255,255,255,.25)}" +
        ".pmB b{position:absolute;right:1px;top:1px;min-width:19px;height:19px;padding:0 3px;box-sizing:border-box;border-radius:10px;background:#ffb02e;color:#2b1700;font:800 13px/19px Roboto,system-ui,sans-serif;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.6)}" +
        ".rcPreTip{position:absolute;left:50%;transform:translateX(-50%);bottom:6px;z-index:5;background:rgba(10,20,40,.82);color:#cfe8ff;border:1px solid #4aa3ff;border-radius:999px;padding:3px 10px;font:700 13px system-ui;pointer-events:none}" +
        "@media(prefers-reduced-motion:reduce){.cell.pre{animation:none}}" + "body.rcPlaying #rcZal{display:none!important}"; document.head.appendChild(pcs); }
      if (st.pre && st.finished) st.pre = null;
      runQueuedPre(); runMultiPre();
      try { var _br = elBoard.getBoundingClientRect(), _want = (document.documentElement.clientWidth - _br.width + (spDgvOn() ? dgW() : 0)) / 2, _ml = parseFloat(getComputedStyle(elBoard).marginLeft) || 0; if (Math.abs(_br.left - _want) > 0.5) elBoard.style.setProperty("margin-left", (_ml + _want - _br.left) + "px", "important"); } catch (e) {}
      if (!st.finished && !st.vsBot && st.joined && bothIn() && (st.moves || []).length < 2) { var _fk = st.moves.length + ":" + st.turn; if (st._fmK !== _fk) { st._fmK = _fk; st._fmAt = Date.now(); } } else { st._fmK = null; st._fmAt = 0; }
      if (!st._fmIv) st._fmIv = setInterval(function () {
        var el = document.getElementById("rcFM");
        if (true) { if (el) el.style.display = "none"; return; }
        var left = Math.max(0, Math.ceil(15 - (Date.now() - st._fmAt) / 1000));
        if (!el) { el = document.createElement("div"); el.id = "rcFM"; document.body.appendChild(el); }
        var br = elBoard.getBoundingClientRect(), mine = st.turn === st.color;
        el.style.cssText = "position:fixed;left:" + (br.left + br.width / 2) + "px;top:" + (br.bottom + 8) + "px;transform:translateX(-50%);z-index:99990;pointer-events:none;display:flex;align-items:center;gap:10px;white-space:nowrap;padding:6px 16px;border-radius:14px;background:rgba(10,12,40,.92);color:" + (left <= 5 ? "#ff5a5a" : "#fff") + ";font:800 24px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.5)";
        el.innerHTML = "⏳ " + left + '<span style="font:600 15px system-ui,sans-serif;opacity:.9">' + (st.color === "spectator" ? "Birinchi yurish kutilmoqda" : mine ? "Siz yuring!" : "Raqib yurishi kutilmoqda") + "</span>";
      }, 250);
      // holat matni
      var t;
      if (!st.connected) t = "🔌 Ulanmoqda… (server uyg‘onishi 50 soniyagacha cho‘zilishi mumkin)";
      else if (!st.joined) t = "⏳ Xonaga kirilmoqda…";
      else if (st.finished && st.etude) {   // ♔ etyud natijasi
        var eok = st.winner === "white" || (st.etude.goal === "draw" && st.winner === "draw");
        t = eok ? "🎉 Etyud yechildi! " + (st.etude.goal === "draw" ? "Durang ta’minlandi" : "Yutuq yo‘li topildi") : "😔 Etyud yechilmadi — qaytadan urinib ko‘ring";
      }
      else if (st.finished) {
        var tm = st.reason === "abandon" ? "🚪 Raqib o‘yindan chiqib ketdi · " : st.reason === "timeout" ? "⏰ Vaqt tugadi · " : st.reason === "noshow" ? "⏳ Birinchi yurish qilinmadi · " : st.reason === "voice" ? "🎤 Noto‘g‘ri yurish aytildi" + (st.voiceSaid ? " («" + st.voiceSaid + "»)" : "") + " · " : "";
        if (st.winner === "draw") t = st.reason === "abort" ? "O‘yin bekor qilindi" : st.drawText ? "🤝 " + st.drawText : "🤝 Durang (kelishildi)";
        else if (st.color === "spectator") t = tm + "🏆 " + sideName(st.winner) + " g‘alaba qozondi";
        else t = st.winner === st.color ? tm + "🏆 Siz g‘alaba qozondingiz!" : tm.replace(/\s*·\s*$/, "");   // yutqazganda «Siz yutqazdingiz» yozilmaydi
      }
      else if (st.etude && st.turn === st.color) t = "♔ " + st.etude.title + " · " + (st.etude.goal === "draw" ? "Oq yuradi va durang qiladi" : "Oq yuradi va yutadi");
      else if (st.etude) t = "🦍 King Kong o‘ylamoqda…";
      else if (st.vsBot && !st.botStarted && st.color !== "spectator") t = "⚙️ Vaqt, rang va pozitsiyani tanlang, so‘ng ‘Boshlash’ ni bosing";
      else if (!bothIn()) t = "⏳ Raqib kutilmoqda…";
      else if (st.color === "spectator") t = "";   // tomoshabinda tepada «‹ Jonli tomosha» qatori bor
      else t = "";   // «Yana urish majburiy» yozuvi chiqmaydi — urish kerak bo‘lgan tosh rang bilan belgilanadi
      if (st.color === "spectator" && st.finished && !st.etude) t = "";   // natija tepadagi qatorda
      if (st.arena && st.finished && st.color !== "spectator") t = "";
      elStatus.textContent = t;
      try { zalUpd(); cfgUpd(); } catch (e) {}   // 🏟 «O‘yin zali» va ⚙️ vaqt/pozitsiya tanlovi
      // ♔ etyud tugadi: qayta urinish / ro'yxatga qaytish
      var _eb = document.getElementById("rcEtB");
      if (st.etude && st.finished) {
        if (!_eb) {
          _eb = document.createElement("div"); _eb.id = "rcEtB";
          _eb.style.cssText = "display:flex;gap:8px;justify-content:center;margin:8px 0";
          _eb.innerHTML = '<button style="border:0;border-radius:12px;padding:10px 14px;font:800 15px system-ui;background:linear-gradient(180deg,#ffd76a,#e09a12);color:#2a1700">🔁 Qayta urinish</button><button style="border:0;border-radius:12px;padding:10px 14px;font:700 15px system-ui;background:rgba(255,255,255,.14);color:#fff">♔ Etyudlar</button>';
          var _bs = _eb.querySelectorAll("button");
          _bs[0].onclick = function () { _bs[0].disabled = true; if (window.lbEtude) window.lbEtude(st.etude.id); };
          _bs[1].onclick = function () { try { localStorage.setItem("etOpen", "1"); } catch (e) {} rcLeave(); };
          elStatus.parentNode.insertBefore(_eb, elStatus.nextSibling);
        }
      } else if (_eb) _eb.remove();

      // doska tepasida durang sanog'i (3 damka, 1 damka va boshqa holatlar)
      if (st.drawInfo && !st.finished && st.joined) {
        var di = st.drawInfo;
        elDrawInfo.textContent = "🤝 Durang sanog‘i: " + di.used + "/" + di.limit +
          (di.side ? " · " + (di.side === "white" ? "⚪" : "⚫") + " yurishlari" : " yurish");
        elDrawInfo.style.display = "";
      } else elDrawInfo.style.display = "none";

      var playing = st.color !== "spectator" && !st.finished && bothIn();
      elResign.style.display = playing ? "" : "none";
      var _tb = document.getElementById("rcAn");
      if (!_tb) {
        _tb = document.createElement("button"); _tb.id = "rcAn"; _tb.textContent = "🔍 Tahlil";
        elResign.parentNode.appendChild(_tb);
        _tb.onclick = function () { window.spBoardOpen(roomReplayData()); };
      }
      _tb.style.display = (st.finished && st.moves.length) ? "" : "none";
      elDrawOffer.style.display = (playing && st.moves.length >= 2 && st.canDraw && !st.drawOffer) ? "" : "none";
      updateBerserk();
      if (!st.finished && st.drawOffer && st.color !== "spectator") {
        elDraw.style.display = "";
        var mine = st.drawOffer === st.color;
        elDrawText.textContent = mine ? "🤝 Durang taklif qildingiz. Raqib javobi kutilmoqda…" : "🤝 Raqib durang taklif qilmoqda";
        root.querySelector("#rcDrawYes").style.display = mine ? "none" : "";
        root.querySelector("#rcDrawNo").style.display = mine ? "none" : "";
      } else elDraw.style.display = "none";
      renderTc();
      renderChat();
      elInfo.textContent = bothIn() && !st.finished && !st.masterSimul && !/^Sm/.test(roomId) && !st.clockRunning && !st.vsBot && st.timeMs && st.color !== "spectator"
        ? "⏱ " + st.tc + " (daqiqa + soniya)\n⏳ Birinchi yurish " + (st.arena ? 30 : st.gamesTotal > 1 ? 60 : 15) + " soniya ichida qilinmasa, texnik mag‘lubiyat"
        : "";
      elInfo.style.whiteSpace = "pre-line"; document.body.classList.toggle("rcPlaying", st.color !== "spectator" && !st.finished && (st.moves || []).length > 0);
 if (st.stake && !st.finished) elInfo.textContent = "💰 Bank: " + (st.stake * 2) + " 🪙 · g‘olibga " + Math.floor(st.stake * 1.8) + (elInfo.textContent ? "\n" + elInfo.textContent : "");
      if (st.opening && !st.etude) elInfo.textContent = (window.SP_CHK ? "Checkers" : "📖 IDF " + st.opening.id) + (elInfo.textContent ? "\n" + elInfo.textContent : "");
      if (st.vsBot && st.botEng === 'dragon' && st.botNote) elInfo.textContent += (elInfo.textContent ? "\n" : "") + st.botNote;
    }

    // ---------- bosish ----------
    elBoard.addEventListener("click", function (e) {
      if (drag.blockClick && Date.now() - drag.blockClick < 400) return;   // sudrab tashlangan edi — ikkinchi marta yurmasin
      var cell = e.target.closest(".cell");
      if (!cell) return;
      if (spNoteOn()) return;   // sharh: pointer hodisalari boshqaradi
      onCell(Number(cell.dataset.r), Number(cell.dataset.c));
    });

    // ---------- sudrab yurish (drag & drop) ----------
    var drag = { on: false, from: null, ghost: null, x: 0, y: 0, moved: false, blockClick: 0 };
    function cellAt(x, y) {
      var el = document.elementFromPoint(x, y); el = el && el.closest ? el.closest(".cell") : null;
      if (el && el.dataset.r != null) return { r: Number(el.dataset.r), c: Number(el.dataset.c) };
      var b = elBoard.getBoundingClientRect();   // zaxira: doska o'lchamidan hisoblaymiz (ekrandan chiqib qolgan holat)
      if (x < b.left || x > b.right || y < b.top || y > b.bottom || !b.width) return null;
      var dc = Math.min(7, Math.max(0, Math.floor((x - b.left) / (b.width / 8))));
      var dr = Math.min(7, Math.max(0, Math.floor((y - b.top) / (b.height / 8))));
      var fl = flipped();
      return { r: fl ? 7 - dr : dr, c: fl ? 7 - dc : dc };
    }
    function dragEnd(ok) {
      if (drag.ghost) { try { drag.ghost.remove(); } catch (e) {} }
      if (drag.src) { try { drag.src.style.visibility = ""; } catch (e) {} }
      var ph = elBoard.querySelector(".cell.dhov"); if (ph) ph.classList.remove("dhov");
      drag.on = false; drag.ghost = null; drag.src = null; drag.from = null; drag.hov = "";
      try { elBoard.style.touchAction = "manipulation"; } catch (e) {}
      if (ok) drag.blockClick = Date.now();
    }
    elBoard.addEventListener("pointerdown", function (e) {
      if (e.button != null && e.button !== 0) return;
      if (typeof rcm !== "undefined" && rcm.drag === false) return;   // ✋ sudrab yurish o'chirilgan
      if (!st.joined || st.finished || st.pending || st.masterPaused || st.voice || st.color === "spectator" || !bothIn() || (st.vsBot && !st.botStarted)) return;
      var cell = e.target.closest(".cell"); if (!cell) return;
      var r = Number(cell.dataset.r), c = Number(cell.dataset.c);
      if (!sameSide(st.board[r][c], myCode())) return;
      var pc = cell.querySelector(".pc, .pv, img, div"); if (!pc) return;
      drag.on = true; drag.moved = false; drag.pre = st.turn !== st.color; drag.from = { r: r, c: c }; drag.x = e.clientX; drag.y = e.clientY; drag.src = pc;
      try { elBoard.style.touchAction = "none"; } catch (e3) {}   // sudrayotganda sahifa siljimasin
      try { elBoard.setPointerCapture(e.pointerId); } catch (e2) {}
    }, true);
    elBoard.addEventListener("pointermove", function (e) {
      if (!drag.on) return;
      if (!drag.moved) {
        if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 8) return;   // kichik siljish — oddiy bosish
        drag.moved = true;
        if (drag.pre) {
          if (st.turn === st.color || !sameSide(st.board[drag.from.r][drag.from.c], myCode())) { dragEnd(false); return; }
          if (preMulti()) { if ((st.preL || []).length >= PRE_MAX || !sameSide(prePlan()[drag.from.r][drag.from.c], myCode())) { dragEnd(false); return; } st.preS = { r: drag.from.r, c: drag.from.c }; }
          else st.pre = { from: { r: drag.from.r, c: drag.from.c } };
          render();
        } else {
          onCell(drag.from.r, drag.from.c);
          if (!st.selected || st.selected.r !== drag.from.r || st.selected.c !== drag.from.c) { dragEnd(false); return; }
        }
        var sq = elBoard.querySelector('.cell[data-r="' + drag.from.r + '"][data-c="' + drag.from.c + '"]');
        var src = sq && (sq.querySelector(".pc, .pv") || sq.firstElementChild);
        if (src) {
          var rect = src.getBoundingClientRect();
          drag.ghost = src.cloneNode(true);
          drag.ghost.className = (drag.ghost.className || "") + " rcDragGhost";
          drag.ghost.style.width = rect.width + "px"; drag.ghost.style.height = rect.height + "px";
          drag.ghost.style.left = "0px"; drag.ghost.style.top = "0px";
          drag.ghost.style.transform = "translate3d(" + (rect.left + rect.width / 2) + "px," + (rect.top + rect.height / 2) + "px,0) translate(-50%,-50%) scale(1.15)";
          document.body.appendChild(drag.ghost);
          drag.src = src; src.style.visibility = "hidden";
        }
      }
      // 🪶 transform bilan suramiz: left/top har harakatda sahifani qayta o'lchatadi, transform esa faqat chiziladi
      if (drag.ghost) { drag.ghost.style.transform = "translate3d(" + e.clientX + "px," + e.clientY + "px,0) translate(-50%,-50%) scale(1.15)"; }
      var hc = cellAt(e.clientX, e.clientY), hk = hc ? hc.r + "," + hc.c : "";
      if (hk !== drag.hov) {
        drag.hov = hk;
        var prev = elBoard.querySelector(".cell.dhov"); if (prev) prev.classList.remove("dhov");
        if (hc) { var he = elBoard.querySelector('.cell[data-r="' + hc.r + '"][data-c="' + hc.c + '"]'); if (he) he.classList.add("dhov"); }
      }
      e.preventDefault();
    }, true);
    elBoard.addEventListener("pointerup", function (e) {
      if (!drag.on) return;
      var moved = drag.moved, from = drag.from, wasPre = drag.pre, to = moved ? cellAt(e.clientX, e.clientY) : null;
      dragEnd(moved);
      if (!moved) return;
      if (wasPre) {
        if (st.turn !== st.color && to && (to.r !== from.r || to.c !== from.c)) preMulti() ? queueMulti(to.r, to.c, true) : queuePre(to.r, to.c, true);
        else { st.pre = null; st.preS = null; }
        render(); return;
      }
      if (to && (to.r !== from.r || to.c !== from.c)) onCell(to.r, to.c);
      else render();
    }, true);
    function cancelRoomDrag(){if(drag.on){if(drag.pre&&drag.moved){st.pre=null;st.preS=null;}dragEnd(false);render();}}
    elBoard.addEventListener('pointercancel',cancelRoomDrag,true);
    elBoard.addEventListener('lostpointercapture',cancelRoomDrag,true);
    window.addEventListener('blur',cancelRoomDrag);
    document.addEventListener('visibilitychange',function(){if(document.hidden)cancelRoomDrag();else if(st.joined)send({type:'roomSync',roomId:roomId});});

    function onCell(r, c) {
      if (!st.joined || st.finished || st.pending || st.masterPaused || (st.vsBot && !st.botStarted)) return;
      if (st.voice && st.color !== "spectator") { if (window.spVoice) window.spVoice.hint("🎤 Ovozli bellashuv: yurishni 🎤 tugmasini bosib ayting (masalan: «c3 d4»)"); return; }
      if (st.color === "spectator" || !bothIn()) return;
      if (st.turn !== st.color) { preMulti() ? queueMulti(r, c, false) : queuePre(r, c, false); try { render(); } catch (e) {} return; }
      if (st.preL) preClear();   // o'zi yurdi — oldingi belgilar kerak emas
      var me = myCode(), p = st.board[r][c], mv;

      if (st.forced) {
        var fo = captureSteps(st.board, st.forced.r, st.forced.c);
        for (var i = 0; i < fo.length; i++) if (fo[i].to.r === r && fo[i].to.c === c) mv = fo[i]; if (!mv && fo.length === 1 && r === st.forced.r && c === st.forced.c) mv = fo[0];
        if (mv) sendMove(mv);
        return;
      }

      if (sameSide(p, me)) {
        var caps = allCaptures(st.board, me);
        var ok = caps.length ? captureSteps(st.board, r, c).length : simpleSteps(st.board, r, c).length;
        st.selected = ok ? { r: r, c: c } : null;
        if (st.selected && typeof rcm !== "undefined" && rcm.tapOne) { var o1 = options(); if (o1.length === 1) { sendMove(o1[0]); return; } }   // alohida sozlama: donani bosishning o'zi yurish qiladi
        render();
        return;
      }

      var o = options();
      for (var j = 0; j < o.length; j++) if (o[j].to.r === r && o[j].to.c === c) mv = o[j];
      if (mv) { st.cand = null; sendMove(mv); return; }
      // 🎯 dona tanlanmagan bo'lsa ham: bo'sh katakni bossangiz, o'sha yerga bora oladigan dona yuradi
      if (!p && (typeof rcm === "undefined" || rcm.tapTo !== false)) {
        var cn = movesTo(r, c);
        if (cn.length === 1) { st.cand = null; st.selected = { r: cn[0].from.r, c: cn[0].from.c }; sendMove(cn[0]); return; }
        if (cn.length > 1) { st.selected = null; st.cand = cn.map(function (x) { return x.from; }); render(); return; }   // bir nechta dona bora oladi — tanlang
      }
      if (st.cand) { st.cand = null; render(); }
    }

    function sendMove(mv) {
      if(st.masterPaused||!st.joined||st.finished||st.pending||st.turn!==st.color||!mv||!mv.from||!mv.to)return false;
      var piece=st.board[mv.from.r]&&st.board[mv.from.r][mv.from.c];if(!sameSide(piece,myCode()))return false;
      if(st.forced&&(mv.from.r!==st.forced.r||mv.from.c!==st.forced.c))return false;
      var nb=applyStep(st.board,mv),keep=mv.captures.length>0&&captureSteps(nb,mv.to.r,mv.to.c).length>0;
      var seq=st.moves.length,owner=st;
      st.pre=null;st.pending=true;st.optim=true;st.optN=1;st.pendingMove={seq:seq,move:mv};st.selected=null;
      if(!send({type:'roomMove',roomId:roomId,move:mv,keepTurn:keep,expectedPly:seq})){clearPending();st.voiceQueue=null;return false;}
      // ⚡ Donani server javobini kutmay darhol siljitamiz (lichess/lidraughts shunday qiladi).
      // Serverdan boshqa holat kelsa, quyidagi tiklash yo'li doskani o'z holiga qaytaradi.
      try{
        var _b0=st.board;
        var _aw=rcAnimReq(mv,_b0);               // sirpanish darhol boshlanadi
        try{soundForMove(mv,piece,_aw);}catch(e){}   // ovoz ham darhol
        st.board=nb; st.forced=keep?computeForced(mv):null;
        st.optMove={seq:seq,from:mv.from,to:mv.to};   // server javobida ikkinchi marta animatsiya qilinmasin
      }catch(e){}
      // 📶 Javob kelmadi: server gapirayotgan bo'lsa — doskani qayta olamiz, jim bo'lsa — ulanish o'lgan, darhol qayta ulanamiz.
      // Ikkala holda ham yurish eslab qolinadi va holat o'zgarmagan bo'lsa o'zi qayta yuboriladi (o'yinchi ikkinchi marta yurmaydi).
      var sentAt=performance.now(),mine=function(){return st===owner&&st.pendingMove&&st.pendingMove.seq===seq;},check=function(last){
        if(!mine())return;var alive=ws&&ws._in>sentAt;
        if(alive){keepMove();requireRoomSync();render();return;}
        if(!last){st.moveTimer=setTimeout(function(){check(true);},1500);return;}
        if(ws&&ws._drop)ws._drop(true);
      };
      st.moveTimer=setTimeout(function(){check(false);},2500);
      try{render();}catch(e){}
      try{if(tg&&tg.HapticFeedback)tg.HapticFeedback.impactOccurred('light');}catch(e){}
      return true;
    }

    // ---------- 🎤 ovozli boshqaruv uchun (voice.js): kataklar ro'yxati bo'yicha yurish
    window.rcVoice = {
      info: function () {
        var playing = !!(st.joined && !st.finished && st.color && st.color !== "spectator" && bothIn() && !(st.vsBot && !st.botStarted));
        return { inRoom: true, voice: !!st.voice, playing: playing, myTurn: playing && st.turn === st.color && !st.pending };
      },
      move: function (sqs, said) {   // sqs: [{r,c}, ...] — 'ok' | 'illegal' | 'wait' | 'off'
        var inf = window.rcVoice.info();
        if (!inf.playing) return "off";
        if (!inf.myTurn) return "wait";
        var me = myCode(), last = sqs[sqs.length - 1], eq = function (a, b) { return a.r === b.r && a.c === b.c; };
        if (st.forced) {
          var fo = captureSteps(st.board, st.forced.r, st.forced.c), hit = null;
          for (var i = 0; i < fo.length; i++) if (eq(fo[i].to, last)) hit = fo[i];
          if (!hit) return "illegal";
          sendMove(hit); return "ok";
        }
        var all = allMoves(st.board, me), cand = [];
        for (var k = 0; k < all.length; k++) {
          var m = all[k]; if (!eq(m.from, sqs[0]) || !eq(m.to, last)) continue;
          if (sqs.length > 2 && m.path) { var okp = true; for (var q = 1; q < sqs.length - 1; q++) if (!m.path[q - 1] || !eq(m.path[q - 1], sqs[q])) okp = false; if (!okp) continue; }
          cand.push(m);
        }
        if (!cand.length) return "illegal";
        var mv = cand[0], steps = mv.captures.length ? chain(st.board, mv.from, mv.to, mv.captures.length, []) : [{ from: mv.from, to: mv.to, captures: [] }];
        if (!steps || !steps.length) return "illegal";
        st.voiceQueue=steps.slice(1);
        if(!sendMove(steps[0])){st.voiceQueue=null;return 'wait';}
        return "ok";
      },
      fail: function (said) { send({ type: "roomVoiceFail", roomId: roomId, said: String(said || "").slice(0, 60) }); },
      resign: function () { if (confirm("Taslim bo‘lasizmi?")) send({ type: "roomResign", roomId: roomId }); },
      draw: function () { send({ type: "roomDrawOffer", roomId: roomId }); }
    };

    // ---------- 🤖 ShashkaBot: yurishni shu telefon hisoblaydi (AI so'rovi), server faqat uzatadi ----------
    var botBusy = false, botGen = 0;

    function renderBotSetup() {
      if (st.color === "spectator" || st.botStarted || st.finished) { elTc.style.display = "none"; return; }
      elTc.style.display = "flex";
      elTc.style.flexWrap = "wrap";
      function lab(t) {
        var d = document.createElement("div");
        d.style.cssText = "flex-basis:100%;text-align:center;font-size:13px;opacity:.75;margin-top:4px";
        d.textContent = t; elTc.appendChild(d);
      }
      function btn(t, on, fn) {
        var b = document.createElement("button");
        b.textContent = t;
        b.style.cssText = on ? "background:#2b4a1f;color:#fff;font-weight:bold" : "";
        b.onclick = fn; elTc.appendChild(b);
      }
      lab("⏱ Vaqt (daqiqa + soniya)");
      (st.tcs || []).forEach(function (tc) {
        btn(tc, tc === st.tc, function () { send({ type: "roomSetTime", roomId: roomId, tc: tc }); });
      });
      lab("🎨 Dona rangi");
      [["white", "⚪ Oq"], ["black", "⚫ Qora"], ["random", "Tasodifiy"]].forEach(function (c) {
        btn(c[1], c[0] === st.color, function () { send({ type: "roomSetColor", roomId: roomId, color: c[0] }); });
      });
      lab("📖 Boshlang‘ich holat");
      [["std", "📋 Standart"], ["idf", "IDF 780"]].forEach(function (pp) {
        btn(pp[1], (pp[0] === "idf") === !!st.opening, function () { send({ type: "roomSetPos", roomId: roomId, pos: pp[0] }); });
      });
      var go = document.createElement("button");
      go.textContent = "▶️ Boshlash";
      go.style.cssText = "flex-basis:100%;margin-top:10px;padding:12px 28px;font-size:18px;font-weight:bold;background:#2e7d32;color:#fff;border-radius:14px";
      go.onclick = function () { send({ type: "roomBotStart", roomId: roomId }); };
      elTc.appendChild(go);
    }

    // doska -> AI uchun 64 katakli massiv (oq musbat: 1 dona, 2 dama; qora manfiy)
    function flatBoard(b) {
      var a = [];
      for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
        var p = b[r][c];
        a.push(p === 1 ? 1 : p === 3 ? 2 : p === 2 ? -1 : p === 4 ? -2 : 0);
      }
      return a;
    }

    // AI javobi (from/to katak raqami) -> mavjud qonuniy yurish
    function pickLegal(legal, j, rot) {
      var f = rot ? 63 - j.from : j.from, t = rot ? 63 - j.to : j.to;
      var hit = [];
      for (var i = 0; i < legal.length; i++) {
        var m = legal[i];
        if (m.from.r === (f >> 3) && m.from.c === (f & 7) && m.to.r === (t >> 3) && m.to.c === (t & 7)) hit.push(m);
      }
      if (!hit.length) return null;
      for (var k = 0; k < hit.length; k++) if (hit[k].captures.length === j.jumps) return hit[k];
      return hit[0];
    }

    // ketma-ket urish: har bir qadamni o'yin qoidalari (captureSteps/applyStep) bo'yicha tiklaymiz
    function chain(b, pos, to, need, acc) {
      var opts = captureSteps(b, pos.r, pos.c);
      if (!opts.length) return (acc.length === need && pos.r === to.r && pos.c === to.c) ? acc : null;
      for (var i = 0; i < opts.length; i++) {
        var res = chain(applyStep(b, opts[i]), opts[i].to, to, need, acc.concat([opts[i]]));
        if (res) return res;
      }
      return null;
    }
    function stepsOf(mv) {
      if (!mv.captures.length) return [{ from: mv.from, to: mv.to, captures: [] }];
      return chain(st.board, mv.from, mv.to, mv.captures.length, []);
    }

    function safePool(legal, side) {
      var shuffled = legal.slice().sort(function () { return Math.random() - 0.5; });
      try {
        var b0 = st.board;
        if (!Array.isArray(b0) || !Array.isArray(b0[0])) return shuffled;
        var oppCode = codeOf(side === "white" ? "black" : "white");
        var safe = shuffled.filter(function (mv) {
          try {
            var b = b0.map(function (row) { return row.slice(); });
            var empty = b[mv.to.r][mv.to.c];
            var p = b[mv.from.r][mv.from.c];
            b[mv.from.r][mv.from.c] = empty;
            (mv.captures || []).forEach(function (x) { b[x.r][x.c] = empty; });
            b[mv.to.r][mv.to.c] = p;
            var om = allMoves(b, oppCode);
            return !(om.length && om[0].captures && om[0].captures.length);
          } catch (e) { return true; }
        });
        return safe.length ? safe : shuffled;
      } catch (e) { return shuffled; }
    }
    // zaxira "miya": AI javob bermasa, tasodifiy emas — material bo'yicha alfa-beta qidiruv (bir necha yurish oldinga)
    function localBest(legal, side, lim) {
      try {
        var AM = window.allMoves, AP = window.applyMoveFull; if (!AM || !AP) return null;
        var me = codeOf(side), op = codeOf(side === "white" ? "black" : "white"), t0 = Date.now(), LIM = lim || 900;
        function ev(b) {
          var s = 0;
          for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
            var p = b[r][c]; if (!p) continue;
            var v = (p === 3 || p === 4) ? 300 : 100 + ((p === 1) ? (7 - r) : r) * 3 + ((c > 1 && c < 6) ? 4 : 0);
            s += (p === 1 || p === 3) ? v : -v;
          }
          return me === WHITE ? s : -s;
        }
        function ab(b, d, a, be, mine) {
          var ms = AM(b, mine ? me : op);
          if (!ms.length) return mine ? -100000 - d : 100000 + d;
          if (d <= 0 && !(ms[0].captures && ms[0].captures.length)) return ev(b);
          if (d <= -4 || Date.now() - t0 > LIM) return ev(b);
          if (mine) { var bv = -1e9; for (var i = 0; i < ms.length; i++) { var v = ab(AP(b, ms[i]), d - 1, a, be, false); if (v > bv) bv = v; if (bv > a) a = bv; if (a >= be) break; } return bv; }
          var wv = 1e9; for (var k = 0; k < ms.length; k++) { var w = ab(AP(b, ms[k]), d - 1, a, be, true); if (w < wv) wv = w; if (wv < be) be = wv; if (a >= be) break; } return wv;
        }
        var best = null;
        for (var D = 2; D <= 6 && Date.now() - t0 < LIM / 2; D++) {
          var bb = null, bv = -1e9, order = st.botEng==="dragon"?legal.slice():legal.slice().sort(function () { return Math.random() - 0.5; });
          for (var i = 0; i < order.length; i++) { var v = ab(AP(st.board, order[i]), D - 1, -1e9, 1e9, false); if (v > bv) { bv = v; bb = order[i]; } }
          if (Date.now() - t0 <= LIM || !best) best = bb;
        }
        return best;
      } catch (e) { return null; }
    }
    // kuchli bot dvigatelni kutayotganini ko'rsatadigan yozuv
    function botWait(on) {
      var el = document.getElementById("spBotWait");
      if (!on) { if (el) el.remove(); return; }
      if (el) return;
      el = document.createElement("div"); el.id = "spBotWait";
      el.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99999;background:#2a1f5c;color:#fff;padding:10px 16px;border-radius:14px;font:600 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.4);max-width:90vw;text-align:center";
      var _kk = /King ?Kong/i.test(String(st[st.botColor] || ""));
      if (_kk) { el.style.background = "linear-gradient(90deg,#3b1d0e,#6b3410)"; el.style.border = "1px solid #ffb347"; }
      el.textContent = _kk ? (window.spT ? window.spT("🦍 King Kong o‘ylayapti…") : "🦍 King Kong o‘ylayapti…") : "⏳ Bot chuqur o‘ylayapti… (server yangilangan bo‘lsa, dvigatel 1–2 daqiqada tayyor bo‘ladi)";
      document.body.appendChild(el);
    }
    function botThink(cb) {
      var side = st.botColor, legal = allMoves(st.board, codeOf(side));
      if (!legal.length) return cb(null);
      var t0 = Date.now(), done = false;
      var timed = st.tc && st.tc !== "∞", rem = remaining(side) / 1000, inc = (st.incMs || 0) / 1000;
      // ⏱ vaqtli o'yinda bot soatini tejaydi: server bilan aloqa vaqti (lat) ham hisoblanadi, tez o'yinda bezak kechikishlar yo'q
      var isKK = /King ?Kong/i.test(String(st[st.botColor] || "")) || st.botSecs >= 15;   // 🦍 soati yurmaydi — har doim to'liq kuch
      var lat = st.botLat || 0.5, fast = timed && rem < 90;
      var dragonEnd=st.botEng==='dragon'&&flatBoard(st.board).filter(Boolean).length<=8;
      var budget = rem / (dragonEnd?18:28) + inc * 0.8;
      var secs = timed ? Math.max(0.05, Math.min(st.botSecs, budget - lat, rem / 5)) : Math.max(0.05, Math.min(st.botSecs, rem / 15));
      if (isKK && !timed) secs = st.botSecs;
      if (isKK && timed) secs = Math.max(rem < 4 ? 0.08 : 0.15, Math.min(st.botSecs, (rem / 60 + inc * 0.6) - lat * 0.5, rem / 12));   // 🦍 tez o'yinda soatini tejaydi (vaqtdan yutqazmasin); navbat kutishi ham shu vaqtga kiradi
      st.botFast = fast;
      if (legal.length === 1) {   // yagona yurish (majburiy urish) — o'ylab o'tirmaymiz
        var only = stepsOf(legal[0]); st.botNote = "🤖 majburiy yurish"; st.botSrc = "f";
        if (only) return setTimeout(function () { cb(only); }, fast ? 0 : 350);
      }
      if (timed && (isKK ? rem < 1.2 : rem < 2.5)) {   // vaqt juda kam — serverga bormay, shu yerning o'zida tez hisoblaymiz
        var qb = localBest(legal, side, Math.max(40, Math.min(250, rem * 1000 / 20))), qs = qb ? stepsOf(qb) : null;
        if (!qs) { var qp = safePool(legal, side); for (var qi = 0; qi < qp.length && !qs; qi++) qs = stepsOf(qp[qi]); }
        if (qs) { st.botNote = st.botEng==="dragon"?"⚠️ Dragon emas · vaqt kam, mahalliy hisob":"🤖 tezkor yurish ⏱"; st.botSrc = "t"; return cb(qs); }
      }
      if (st.botBlunder > 0 && legal.length > 1 && Math.random() < st.botBlunder) {   // yengil botlar ba'zan tasodifiy yuradi
        done = true;
        var pool0 = safePool(legal, side), st0 = null;
        for (var i0 = 0; i0 < pool0.length && !st0; i0++) st0 = stepsOf(pool0[i0]);
        st.botNote = "🤖 tasodifiy yurish"; st.botSrc = "r";
        return setTimeout(function () { cb(st0); }, fast ? 0 : 450);
      }
      function finishWith(mv, note) {
        if (done) return; done = true;
        var steps = mv ? stepsOf(mv) : null;
        if (!steps) {   // zaxira: o'zimizning qidiruv, bo'lmasa xavfsiz yurish
          var lb = localBest(legal, side, fast ? Math.max(40, Math.min(300, remaining(side) / 20)) : 900); if (lb) steps = stepsOf(lb);
          if (!steps) { var pool = safePool(legal, side); for (var i = 0; i < pool.length && !steps; i++) steps = stepsOf(pool[i]); }
          note = (note || "🤖 zaxira yurish") + "";
          st.botSrc = "z";
          if(st.botEng==="dragon")note="⚠️ Dragon emas · mahalliy zaxira hisob";
        } else st.botSrc = "e";
        st.botNote = note || "";
        setTimeout(function () { cb(steps); }, fast ? 0 : Math.max(0, 450 - (Date.now() - t0)));
      }
      var ctl = window.AbortController ? new AbortController() : null;
      // kuchli botlar (Sulton, Legend, Monster) zaif zaxira "miya"ga hech qachon o'tmaydi — dvigatel javob berguncha kutadi
      var strong = st.botSecs >= 2 && !timed;   // vaqtli o'yinda kuchli bot ham soatni o'ylaydi
      var deadline = strong ? Infinity : isKK && timed ? t0 + Math.max(900, Math.min(rem * 1000 * 0.25, (secs + lat * 2 + 2) * 1000)) : timed ? t0 + Math.max(fast ? 400 : 800, Math.min((secs * 2 + lat * 2 + (fast ? 0.5 : 6)) * 1000, rem * 1000 * (fast ? 0.12 : 0.4))) : t0 + (secs * 3 + 25) * 1000;   // dvigatel band bo'lsa navbat kutiladi
      var to = strong ? null : setTimeout(function () { try { if (ctl) ctl.abort(); } catch (e) {} finishWith(null, "🤖 zaxira yurish (AI kechikdi)"); }, deadline - t0);
      var waitT = strong || /King ?Kong/i.test(String(st[st.botColor] || "")) ? setTimeout(function () { if (!done) botWait(true); }, /King ?Kong/i.test(String(st[st.botColor] || "")) ? 1200 : Math.max(4000, secs * 1000 + 3000)) : null;
      var _fw = finishWith; finishWith = function (mv, note) { clearTimeout(waitT); botWait(false); _fw(mv, note); };
      function ask() {
        if (done) return;
        var tAsk = Date.now();
        try {
          fetch("/api/ai/move", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-init-data": (tg && tg.initData) || "" },
            body: JSON.stringify({ board: flatBoard(st.board), side: side === "white" ? 1 : -1, time: secs, maxTime: timed ? secs : undefined, eng: st.botEng || undefined, damkaPlies: st.botEng === 'dragon' ? st.kingOnly : undefined, dragonMode: st.botEng === "dragon" && timed ? (function(){var m=String(st.tc).match(/^(\d+(?:\.\d+)?)/);if(!m)return undefined;var total=Number(m[1])*60+40*inc;return total<180?"Bullet":total<600?"Blits":total<1800?"Rapid":"Klassik";})() : undefined, dragonRemaining: st.botEng === "dragon" && timed ? rem : undefined, dragonIncrement: st.botEng === "dragon" && timed ? inc : undefined, kk: isKK || undefined, rem: isKK && timed ? Math.round(rem * 10) / 10 : undefined, book: isKK || st.botSecs >= 1, tbAlways: isKK || st.botSecs >= 2 || undefined, wait: !strong && !isKK && isFinite(deadline) ? Math.max(0.15, Math.round(((deadline - Date.now()) / 1000 - lat - 0.5) * 100) / 100) : undefined, room: roomId }),
            signal: ctl ? ctl.signal : undefined
          }).then(function (r) {
            if (r.status === 429 || r.status === 503) return { retry: 1 };
            return r.ok ? r.json() : null;
          }).then(function (j) {
            if (done) return;
            if (j && j.retry && Date.now() + 1500 < deadline) return setTimeout(ask, strong ? 2000 : 900);   // band yoki hali tayyor emas — kutib qayta so'raymiz
            if (strong && !(j && typeof j.from === "number")) return setTimeout(ask, 3000);   // xato javob — kuchli bot zaxiraga o'tmaydi, qayta so'raydi
            if (j && typeof j.from === "number") { var _l = (Date.now() - tAsk) / 1000 - (typeof j.ms === "number" ? j.ms : secs * 1000) / 1000; st.botLat = Math.max(0.1, Math.min(3, (st.botLat || 0.5) * 0.7 + Math.max(0, _l) * 0.3)); }   // aloqa kechikishini o'rganamiz
            clearTimeout(to);
            var mv = null;
            if (j && typeof j.from === "number" && typeof j.to === "number") {
              if(st.botEng==='dragon') {
                if(j.engine==='dragon') {
                  var candidates=legal.filter(function(m){return m.from.r===(j.from>>3)&&m.from.c===(j.from&7)&&m.to.r===(j.to>>3)&&m.to.c===(j.to&7)&&m.captures.length===j.jumps;});
                  if(candidates.length===1)mv=candidates[0];
                }
              } else mv=pickLegal(legal,j,false)||pickLegal(legal,j,true);
            }
            finishWith(mv, mv ? "🐉 Dragon" + (j.tb ? " · endshpil bazasi ♟" : j.book ? " · kitob" : j.cached ? " · xotiradan ⚡" : j.deep ? " · saboq 🧠 " + j.ms + " ms" : j.ms ? " · " + j.ms + " ms" : "") : "🤖 zaxira yurish (AI javobi mos kelmadi)");
          }).catch(function () { if (done) return; if (Date.now() + 2500 < deadline) return setTimeout(ask, strong ? 3000 : 1200); clearTimeout(to); finishWith(null, "🤖 zaxira yurish (AI ishlamadi)"); });
        } catch (e) { if (strong) return setTimeout(ask, 3000); clearTimeout(to); finishWith(null, "🤖 zaxira yurish (AI ishlamadi)"); }
      }
      ask();
    }

    function botKick() {
      if (botBusy) return;
      if (!st.vsBot || !st.botStarted || !st.joined || st.finished || st.color === "spectator") return;
      if (!st.botColor || st.turn !== st.botColor || !bothIn()) return;
      if(st.masterTest)return;
      if (st.srvBot && !st.sbFb) {   // 🦍 King Kong yurishini server o'zi qiladi — ilova faqat zaxira (server kechiksa)
        var nW = st.moves.length;
        if (st.sbWait === nW) return; st.sbWait = nW;
        var rmS = remaining(st.botColor) / 1000, wt = Math.max(1500, Math.min(6000, rmS * 1000 * 0.35));
        setTimeout(function () { if (st.moves.length === nW && st.turn === st.botColor && !st.finished) { st.sbFb = true; try { botKick(); } finally { st.sbFb = false; } } }, wt);
        return;
      }
      botBusy = true;
      var n0 = st.moves.length, g0 = botGen;
      botThink(function (steps) {
        if (g0 !== botGen) return;
        if (!steps || !steps.length || st.finished || st.moves.length !== n0 || st.turn !== st.botColor) { botBusy = false; return; }
        var i = 0;
        (function next() {
          if (st.finished || g0 !== botGen) { if (g0 === botGen) botBusy = false; return; }
          var s = steps[i++], more = i < steps.length;
          send({ type: "roomBotMove", roomId: roomId, move: s, keepTurn: more, src: i === 1 ? st.botSrc : undefined });
          if (more) setTimeout(next, st.botFast ? 60 : 700); else { botBusy = false; try { render(); } catch (e) {} }
        })();
      });
    }

    // ---------- server ----------
    var _azT = null, _azBox = null;
    function autoZalStop() {
      clearInterval(_azT); _azT = null;
      if (_azBox && _azBox.parentNode) _azBox.parentNode.removeChild(_azBox);
      _azBox = null;
    }
    /* ARENA: o'yin tugagach tugmalar + birinchi yurish chizig'i */
    function spBeep() { try { var C = window.AudioContext || window.webkitAudioContext; if (!window.__spAC) window.__spAC = new C(); var c = window.__spAC; if (c.state === "suspended") c.resume(); var o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.08); } catch (e) {} }
    // 🏟 arena: o'yin tugagach pastki panel — natija, o'rin, ochko, qolgan vaqt va keyingi raqib (3 soniyada o'tiladi)
    function spArenaL(){try{if(window.parent!==window&&window.parent.__lb&&window.parent.__lb.S&&window.parent.__lb.S.me)return window.parent.__lb;}catch(e){}return window.__lb;}
    function spArenaT(){try{var mm=String(roomId).match(/^A(.+?)G\d+/),tid=mm?mm[1]:"",l=spArenaL(),S=l&&l.S;return ((S&&S.tournaments)||[]).find(function(x){return String(x.id)===String(tid);})||null;}catch(e){return null;}}
    function spHallArena(){var t=spArenaT();return /^A.+?G\d+$/.test(String(roomId))&&!(t&&(t.mixArena||(t.game&&t.game!=="sh")));}
    function spMeUid(){try{var l=spArenaL();if(l&&l.S&&l.S.me)return String(l.S.me.uid);return String(tg.initDataUnsafe.user.id);}catch(e){return "";}}
    function spArenaMe(t) { var u = spMeUid(), L = (t && t.players) || []; for (var i = 0; i < L.length; i++) if (String(L[i].uid) === u) return { p: L[i], rank: i + 1 }; return null; }
    var spAG0 = -1, spAENext = null, spPausePending=0, spPauseExit=false, spPauseError=false;
    window.__spArenaNext = function (m) {   // lobbyclient: keyingi arena o'yini tayyor
      if (!document.getElementById("spAE")) return false;
      if(spHallArena())return true;
      if (spAENext && spAENext.roomId === m.roomId) return true;
      if (window.__spArenaStop) return true;
      spAENext = { roomId: m.roomId, name: String(m.opponent || ""), color: m.color, at: Date.now() };
      spAEDraw(); return true;
    };
    function spArenaEnd() {
      var old = document.getElementById("spAE"); if (old) old.remove();
      var mm = String(roomId).match(/^A(.+?)G\d+/), tid = mm ? mm[1] : "";
      spAENext = null; window.__spArenaStop = false; spPausePending=0;spPauseExit=false;spPauseError=false;
      var bx = document.createElement("div"); bx.id = "spAE";
      bx.innerHTML = '<div class="r1"><b class="res"></b><span class="pt"></span><span class="mt"></span></div>' +
        '<div class="r2"><div class="cd"><b></b></div><div class="nx"><small></small><b></b></div></div>' +
        (spHallArena()?'<div class="r3"><button data-a="z">▶ ZALGA CHIQISH</button></div><div class="r3"><button data-a="p">⏸ Pauza</button><button data-a="t">Tahlil</button></div>':'<div class="r3"><button data-a="p">⏸ Pauza</button><button data-a="t">🔍 Tahlil</button><button data-a="z">🏟 Turnir</button></div>');
      bx.onclick = function (e) {
        var b = e.target && e.target.closest ? e.target.closest("[data-a]") : null; if (!b) return;
        var a = b.getAttribute("data-a");
        if(a==="p"){
          if(spHallArena()){
            var l=spArenaL(),me=spArenaMe(spArenaT());
            if(me&&me.p.withdrawn){rcExit();return;}
            if(spPausePending)return;
            spPauseError=false;
            if(l&&l.arenaPause&&l.arenaPause(tid))spPausePending=Date.now();else spPauseError=true;
            spAEDraw();return;
          }
          if (window.__spArenaStop) return; try { if (window.__lb && window.__lb.send) window.__lb.send({ type: "lbTLeave", tid: tid }); } catch (e2) {} window.__spArenaStop = true; spAENext = null; spAEDraw();
        }
        else if (a === "t") { window.spBoardOpen(roomReplayData()); }
        else if (a === "z") { try { elZal.onclick(); } catch (e2) {} }
      };
      if(spHallArena())arenaMeta.insertAdjacentElement("afterend",bx);else root.appendChild(bx); root.classList.add("spAEon");
      spAEDraw();
    }
    function spAEDraw() {
      var bx = document.getElementById("spAE"); if (!bx) return;
      var t = spArenaT(), me = spArenaMe(t), now = Date.now();
      var w = st.winner, res = st.reason === "arena_cancel" ? "O‘yin bekor qilindi" : w === "draw" ? "🤝 Durang" : w === st.color ? "🏆 G‘alaba!" : "😔 Mag‘lubiyat";
      bx.querySelector(".res").textContent = res;
      var pt = "";
      if (st.reason !== "arena_cancel" && me && spAG0 >= 0 && me.p.games > spAG0) { var d = String(me.p.sheet || "").slice(-1); pt = "+" + (d || "0") + (me.p.fire && w === st.color ? " 🔥" : ""); }
      bx.querySelector(".pt").textContent = pt;
      var left = t && t.endAt ? Math.max(0, t.endAt - now) : 0, fin = !t || t.status === "finished" || (t.endAt && left <= 0);
      var mmss = Math.floor(left / 60000) + ":" + ("0" + Math.floor(left / 1000) % 60).slice(-2);
      bx.querySelector(".mt").textContent = me ? me.rank + "-o‘rin · " + me.p.score + " ochko" + (fin ? "" : " · " + mmss) : "";
      var cd = bx.querySelector(".cd"), cb = cd.querySelector("b"), sm = bx.querySelector(".nx small"), nb = bx.querySelector(".nx b");
      cd.classList.remove("wait"); cd.style.setProperty("--p", "0%"); cb.textContent = "";
      if(spHallArena()){
        cd.style.display="none";
        var pb=bx.querySelector('[data-a="p"]'),zb=bx.querySelector('[data-a="z"]');
        if(spPausePending&&me&&me.p.withdrawn&&!spPauseExit){spPauseExit=true;rcExit();return;}
        if(spPausePending&&now-spPausePending>=6000){spPausePending=0;spPauseError=true;}
        pb.disabled=!!spPausePending||fin;zb.disabled=!!spPausePending;
        zb.textContent=fin?"▶ TURNIR NATIJALARI":"▶ ZALGA CHIQISH";
        sm.textContent=fin?"Turnir tugadi":(me&&me.p.withdrawn?"Pauzadasiz":"Partiya yakunlandi");
        nb.textContent=fin?"Natijalar — turnirda":spPausePending?"Pauza tasdiqlanmoqda…":spPauseError?"Aloqa uzildi. Pauzani qayta bosing.":"Yangi raqib bilan o‘ynash uchun turnir zaliga chiqing.";
        return;
      }
      if (window.__spArenaStop || (me && me.p.withdrawn)) { spAENext = null; sm.textContent = "Pauzadasiz"; nb.textContent = "«Turnir» da davom etasiz"; bx.querySelector('[data-a="p"]').classList.add("on"); }
      else if (spAENext) {
        var sec = Math.max(0, 3 - Math.floor((now - spAENext.at) / 1000)), el = "";
        try { ((t && t.players) || []).forEach(function (q) { if (String(q.name) === spAENext.name && q.elo) el = " · " + q.elo; }); } catch (e) {}
        sm.textContent = "Keyingi raqib (o‘rningizga yaqin)"; nb.textContent = spAENext.name + el;
        cb.textContent = sec; cd.style.setProperty("--p", Math.round(((now - spAENext.at) / 3000) * 100) + "%");
        if (now - spAENext.at >= 3000) { var rid = spAENext.roomId; spAENext = null; try { if (window.__lb && window.__lb.go) window.__lb.go(rid); } catch (e) {} }
      }
      else if (fin) { sm.textContent = "Turnir tugadi"; nb.textContent = "Natijalar — «Turnir» da"; }
      else if (left < 60000) { sm.textContent = "Oxirgi daqiqa"; nb.textContent = "Yangi juftlik berilmaydi"; }
      else { cd.classList.add("wait"); sm.textContent = "Keyingi raqib qidirilmoqda…"; nb.textContent = "O‘rningizga yaqin o‘yinchi"; }
    }
    function spArenaStandings(){
      var t=spArenaT(),el=root.querySelector("#rcArenaStandings");
      if(!t||!rcArenaFlat()||!st.joined){if(el)el.hidden=true;return;}
      if(!el){el=document.createElement("section");el.id="rcArenaStandings";el.innerHTML='<div class="asTitle"><span></span><button type="button" class="asToggle">Barchasi</button></div><div class="asRow asHead"><span>№</span><span>O‘yinchi</span><span class="asNum">Reyting</span><span class="asNum">Ochko</span></div><div class="asRows"></div>';elBar.insertAdjacentElement("afterend",el);el.querySelector(".asToggle").onclick=function(){el._all=!el._all;el._sig="";spArenaStandings();};}
      el.hidden=false;
      var ps=t.players||[],u=spMeUid(),idx=ps.findIndex(function(p){return String(p.uid)===u;}),items=ps.map(function(p,i){return {p:p,i:i};});
      var sig=JSON.stringify([u,!!el._all,items.map(function(x){var p=x.p;return [p.uid,p.name,p.elo,p.score,p.fire,p.withdrawn];})]);
      el.querySelector(".asTitle span").textContent="Turnir · "+(idx>=0?(idx+1)+"-o‘rin · "+ps[idx].score+" ochko":ps.length+" ishtirokchi");
      if(el._sig===sig)return;el._sig=sig;
      var rows=el.querySelector(".asRows"),y=rows.scrollTop,first=!rows.children.length;
      var shown=el._all?items:(idx>=3?[items[0],items[idx-1],items[idx]]:items.slice(0,3));
      el.querySelector(".asToggle").textContent=el._all?"Yig‘ish":"Barchasi";el.querySelector(".asToggle").hidden=items.length<=3;
      rows.innerHTML=shown.filter(Boolean).map(function(x){var p=x.p,m=String(p.uid)===u;return '<div class="asRow'+(m?' asMe':'')+'"><span>'+(x.i+1)+'</span><span class="asName">'+(p.withdrawn?'⏸ ':'')+spEsc(p.name)+(p.fire?' 🔥':'')+'</span><span class="asNum">'+spEsc(p.elo||"")+'</span><b class="asNum">'+spEsc(p.score||0)+'</b></div>';}).join("");
      rows.scrollTop=el._all?y:0;
    }
    setInterval(function(){try{spArenaStandings();}catch(e){}},1000);
    setInterval(function () {   // arena: o'yin davomida o'yinlar soni (natija ochkosini aniqlash uchun); tugagach panel yangilanadi
      try {
        if (!/^A.+?G\d+/.test(String(roomId))) return;
        if (!st.finished) { var me = spArenaMe(spArenaT()); if (me) spAG0 = me.p.games; if (root.classList.contains("spAEon")) root.classList.remove("spAEon"); return; }
        if(st.joined&&st.color!=="spectator"&&spHallArena()&&!document.getElementById("spAE"))spArenaEnd();
        spAEDraw();
      } catch (e) {}
    }, 250);
    // ⏱ vaqt 0 bo'ldi, natija esa kelmadi (aloqa uzilib qolgan) — holat serverdan qayta so'raladi
    var _zT = 0, _zS = 0;
    setInterval(function () {
      try {
        var z = st.joined && !st.finished && ((st.clockRunning && remaining(st.turn) <= 0) || (st.arenaFirstDeadline && performance.now() >= st.arenaFirstDeadline)), n = Date.now();
        if (!z) { _zT = 0; return; } if (!_zT) { _zT = n; return; }
        if (n - _zT > 900 && n - _zS > 2000) { _zS = n; send({ type: "roomSync", roomId: roomId }); }
      } catch (e) {}
    }, 300);
    var _fmKey = -1, _fmLast = -1;
    setInterval(function () {
      try {
        var ae = document.getElementById("spAE"); if (ae && !st.finished) ae.remove();
        var bar = document.getElementById("spFM");
        var turn = st.turn || (st.moves.length % 2 === 0 ? "white" : "black");
        var on = !st.finished && st.everJoined && !st.masterSimul && !/^Sm/.test(roomId) && !!st.arenaFirstDeadline && bothIn() && !st.vsBot;   // muddatni server beradi
        if (!on) { if (bar) bar.remove(); arenaMeta.classList.remove("joy"); _fmKey = -1; _fmLast = -1; return; }
        if (_fmKey !== st.moves.length) { _fmKey = st.moves.length; _fmLast = -1; }
        var left = Math.max(0, Math.min(st.quickFirst ? 15 : 60, Math.ceil((st.arenaFirstDeadline - performance.now()) / 1000)));
        if (!bar) { bar = document.createElement("div"); bar.id = "spFM"; bar.style.cssText = "position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 8px);z-index:5;width:min(94vw,520px);box-sizing:border-box;border-radius:10px;text-align:center;color:#fff;font:600 15px Arial,sans-serif;padding:7px;box-shadow:0 4px 12px rgba(0,0,0,.25)"; root.appendChild(bar); }   // ekran tepasida (bo'sh joyda): doim ko'rinadi, doska va tugmalarni yopmaydi
        bar.style.background = left <= 5 ? "#cf2a2a" : "#629924";
        // kimning vaqti — o'sha tomonda: pastdagi o'yinchi (odatda siz) — pastki tugmalar ustida, tepadagi (raqib) — ekran tepasida
        var _atBot = turn === (flipped() ? "black" : "white");
        var _fl = rcArenaFlat(), _up = _fl && !_atBot && st.color !== "spectator";   // arena: o'zimizniki — pastki karta ostida, raqibniki — tepadagi karta ustida
        arenaMeta.classList.toggle("joy", _up);   // pastdagi tugmalar siljimasin
        if (_fl && !_up && bar.parentNode !== arenaMeta) arenaMeta.insertBefore(bar, arenaMeta.firstChild); else if ((_up || !_fl) && bar.parentNode !== root) root.appendChild(bar);
        if (st.color === "spectator") { bar._bot = null; bar.style.position = "absolute"; bar.style.bottom = "auto"; bar.style.top = Math.round(elBoard.offsetTop + elBoard.offsetHeight / 2 - bar.offsetHeight / 2) + "px"; }   // tomoshabinda — doskaning o'rtasida (kartalarni yopmaydi)
        else if (bar._bot !== _atBot) { bar._bot = _atBot; if (_atBot) { bar.style.position = "fixed"; bar.style.top = "auto"; bar.style.bottom = "calc(env(safe-area-inset-bottom,0px) + 104px)"; } else { bar.style.position = "absolute"; bar.style.bottom = "auto"; bar.style.top = "calc(env(safe-area-inset-top,0px) + 8px)"; } }
        if (bar._bot === true && elBar.offsetHeight) { var _bb = elBar.offsetHeight + (elBar.classList.contains("rcIx") ? 2 : 8) + "px"; if (bar.style.bottom !== _bb) bar.style.bottom = _bb; }   // tugmalar balandligiga qarab: kartani yopmaydi
        if (_up) { var _ty = Math.max(2, elTop.offsetTop - 29) + "px"; if (bar.style.top !== _ty) bar.style.top = _ty; bar.style.padding = "5px 7px"; }
        var _pl = bar._bot === false && elZalB.offsetWidth && !rcArenaFlat() ? Math.max(7, elZalB.offsetLeft + elZalB.offsetWidth + 8 - (root.clientWidth - bar.offsetWidth) / 2) + "px" : "7px"; if (bar.style.paddingLeft !== _pl) { bar.style.paddingLeft = _pl; bar.style.whiteSpace = "nowrap"; bar.style.fontSize = _pl === "7px" ? "15px" : "13px"; }   // «O‘yin zali» tugmasi yozuvni yopmasin
        var _yoq = !st.arena && !st.quickFirst && st.color !== turn && st[turn + "Online"] === false;
        var msg = left === 0 ? "Vaqt tugadi" : _yoq ? (st.color === "spectator" ? "O‘yinchi hali kirmadi: " : "Raqib hali kirmadi: ") + left + " soniya" : ((st.color === turn || st.color === "spectator") ? "" : "Raqib: ") + left + " soniya birinchi yurishga";
        if (bar.textContent !== msg) bar.textContent = msg;
        if (left <= 5 && left > 0 && left !== _fmLast && st.color === turn) spBeep();
        _fmLast = left;
      } catch (e) {}
    }, 250);
    function autoZalStart() {
      autoZalStop();
      if(/^Sm/.test(roomId)&&st.color!=='spectator'){var rid=roomId;setTimeout(()=>{if(roomId===rid&&st.finished){try{if(window.parent!==window&&window.parent.lbMasterFinished&&window.parent.lbMasterFinished(rid))return;}catch(e){}rcLeave();}},1800);return;}
      if(st.color!=="spectator"&&spHallArena()){spArenaEnd();return;}
      if (st.vsBot || st.gamesTotal > 1 || st.color === "spectator") return;   // tomoshabin o'zi tanlaydi: keyingi jonli o'yin yoki zal
      if (st.rmOk) { setTimeout(function () { try { rmPanel(); } catch (e) {} }, 0); return; }   // 🔁 10 soniyalik revansh paneli o'zi stolga qaytaradi
      if (/^A.+?G\d+/.test(String(roomId))) { spArenaEnd(); return; }   // bot bilan o'yinda zalga avtomatik qaytmaymiz (qayta o'ynash bor)
      if (typeof elZal === "undefined" || !elZal || !elZal.onclick) return;
      var n = /^T.+?R\d+B\d+|^A.+?G\d+/.test(String(roomId)) ? 3 : 10;
      _azBox = document.createElement("div");
      _azBox.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 104px);z-index:2147483000;background:#1c2733;color:#fff;border:1px solid #2a3647;border-radius:12px;padding:10px 14px;font:14px Arial,sans-serif;display:flex;align-items:center;gap:10px;box-shadow:0 4px 16px rgba(0,0,0,.4)";
      var tx = document.createElement("span"), bt = document.createElement("button");
      bt.textContent = "Qolish";
      bt.style.cssText = "background:#3b3f8f;color:#fff;border:0;border-radius:8px;padding:6px 12px;font-size:14px";
      bt.onclick = autoZalStop;
      _azBox.appendChild(tx); _azBox.appendChild(bt); document.body.appendChild(_azBox); var _azH = function () { autoZalStop(); document.removeEventListener("pointerdown", _azH, true); }; setTimeout(function () { document.addEventListener("pointerdown", _azH, true); }, 600);
      function upd() { tx.textContent = "🏟 " + n + " soniyadan keyin zalga qaytasiz"; }
      upd();
      _azT = setInterval(function () {
        if (!st.finished) { autoZalStop(); return; }
        n--;
        if (n <= 0) { autoZalStop(); try { elZal.onclick(); } catch (e) {} } else upd();
      }, 1000);
    }
    function leaveQuickNoShow(winner) {
      if (st.color === "spectator" || st.quickLeaving) return false;
      st.quickLeaving = true;
      if (winner === st.color) {
        try {
          if (q.get("emb") === "1" && window.parent !== window && window.parent.rcClose && window.parent.__lbSend) {
            window.parent.rcClose(window); window.parent.__lbSend({type:"lbQuickRetry",roomId:roomId}); return true;
          }
          sessionStorage.setItem("spQuickRetry", JSON.stringify({roomId:roomId,at:Date.now()}));
        } catch(e) {}
      }
      rcLeave(); return true;
    }
    function updateSpectators(m) {
      st.spectators = m.spectators || 0;
      st.specNames = m.spectatorNames || [];
      st.specList = m.specList || null;
    }
    function onMessage(m) {
      // 💓 server holati bilan solishtirish: yurishlar soni yoki navbat farq qilsa — doskani serverdan qayta olamiz
      if(m.type==='roomPong'){if(m.roomId===roomId&&st.joined&&(!st.needRebuild||Date.now()-(st.syncAt||0)>5000)&&(m.ply!==st.moves.length||m.turn!==st.turn||!!m.finished!==!!st.finished)){requireRoomSync();render();}return;}
      if(!m||(m.roomId&&m.roomId!==roomId))return;
      if (m.type === "error" && m.code === "arenaGone") { rcExit(); return; }
      if (m.type === "error" && (m.code === "arenaLoading" || m.code === "matchLoading")) {
        clearTimeout(joinTimer);
        showJoinStatus(m.message, false);
        joinTimer = setTimeout(requestJoin, 1000);
        return;
      }
      if (m.type === "error" && (m.code === "matchGone" || m.code === "matchSeat")) {
        joinError = true;
        clearTimeout(joinTimer);
        showJoinStatus(m.message, "back");
        return;
      }
      if(m.type==="error"&&!st.joined){joinError=true;clearTimeout(joinTimer);showJoinStatus(m.message||"Xonaga kirib bo‘lmadi",true);return;}
      if(!st.joined&&m.type!=="roomState")return;
      if (m.type === "roomSpectators" && m.roomId === roomId) {
        updateSpectators(m);
        spSpecUI();
        return;
      }
      if (m && m.type === "roomElo" && m.roomId === roomId) { st.eloD = m.eloD || null; try { rmPanel(); } catch (e) {} try { render(); } catch (e) {} }   // kartalarda yangi reyting
      if(m.type==='error'&&(st.pendingMove||m.resync)){st.resend=null;requireRoomSync();if(m.resync){botGen++;botBusy=false;}render();}
      if (m.type === "roomState" && m.roomId === roomId && !m.finished) { try { window.__coinClear(); } catch (e) {} }
      if (m.type === "roomState" && m.roomId === roomId) {
        clearTimeout(joinTimer);joinRetry=0;joinFrom="";joinError=false;
        var firstState=!st.joined;
        if (!firstState && !st.finished && !m.finished && (m.played || 0) === (st.played || 0) && (m.opening ? m.opening.id : null) === (st.opening ? st.opening.id : null) && Array.isArray(m.moves) && m.moves.length < st.moves.length) return;
        st.joined = true; st.everJoined = true;
        st.color = m.color;
        try { sitBar(m); } catch (e) {}
        st.white = m.white; st.black = m.black; st.wInfo = m.wInfo || null; st.bInfo = m.bInfo || null;
        st.whiteOnline = m.whiteOnline; st.blackOnline = m.blackOnline; st.stake = m.stake || 0;
        st.offAt = { white: m.whiteOff ? Date.now() - (m.srvNow - m.whiteOff) : 0, black: m.blackOff ? Date.now() - (m.srvNow - m.blackOff) : 0 }; st.claimMs = m.claimMs || 15000;
        updateSpectators(m);
        st.dgOk = !!m.dgOk; st.dgAdm = !!m.dgAdm;
        st.gamesTotal = m.gamesTotal || 1; st.played = m.played || 0; st.seriesScore = m.seriesScore || null;
        st.seriesDone = !!m.seriesDone; st.matchWalk = !!m.matchWalk; st.matchPaused = !!m.matchPaused; st.nextAt = Date.now() + (m.nextMs || 0); st.cfgLock = !!m.cfgLock; st.nextIn = !!m.nextIn; st.rematch = m.rematch || null; st.casual = !!m.casual; st.rmOk = !!m.rmOk; if (!m.finished) st.eloD = null; st.voice = !!m.voice; st.botUid = m.botUid || null; st.voiceSaid = m.voiceSaid || null; st.vsBot = !!m.vsBot; st.etude = m.etude || null; st.h2h = m.h2h || null; try { var _bk = "spBotRoom:" + roomId; if (st.vsBot) localStorage.setItem(_bk, "1"); else if (localStorage.getItem(_bk) === "1") { localStorage.removeItem(_bk); alert("Server qayta ishga tushdi, bot bilan o‘yin uzildi. Zalga qaytasiz."); rcLeave(); return; } } catch (e) {} try { renderChat(); } catch (e) {} st.botStarted = !!m.botStarted; st.srvBot = !!m.srvBot; st.masterTest=!!m.masterTest; st.botColor = m.botColor || null; st.botSecs = Number(m.botSecs) > 0 ? Number(m.botSecs) : 1.2; st.botBlunder = Number(m.botBlunder) || 0; st.botEng = String(m.botEng || "").slice(0, 12);
        var openNew = (m.opening ? m.opening.id : null) !== (st.opening ? st.opening.id : null);
        st.opening = m.opening || null;window.SP_CHK=!!(st.opening&&st.opening.id==="chk");st.masterPaused=!!m.masterPaused;st.masterSimul=!!m.masterSimul||/^Sm/.test(roomId);
        var incoming=m.moves||[];
        var same=!firstState&&!openNew&&st.turn===m.turn&&st.moves.length===incoming.length&&JSON.stringify(st.moves)===JSON.stringify(incoming);
        var keepPending=!!(same&&!st.needRebuild&&!m.finished&&st.pendingMove&&st.pendingMove.seq===incoming.length);
        if(!keepPending){clearPending();st.voiceQueue=null;}
        if(drag.on)dragEnd(false); // render replaces DOM: never retain a hidden drag source across snapshots
        st.moves = incoming;
        st.turn = m.turn;
        st.finished = !!m.finished;
        st.winner = m.winner;
        st.reason = m.reason || null;
        if (st.finished && st.reason === "quick_noshow" && leaveQuickNoShow(st.winner)) return;
        st.timeMs = m.timeMs || 0;
        st.incMs = m.incMs || 0;
        st.tc = m.tc || "";
        st.tcs = m.tcs || [];
        st.drawOffer = m.drawOffer || null;
        st.kingOnly = m.kingOnly;
        st.drawInfo = m.drawInfo || null; st.drawText = m.drawText || null; st.canDraw = !!m.canDraw;
        st.arena = !!m.arena; st.swissBerserk = !!m.swissBerserk; st.quickFirst = !!m.quickFirst;
        syncFirstDeadline(m);
        st.berserkAllowed = typeof m.berserkAllowed === "boolean" ? m.berserkAllowed : undefined;
        st.berserk = m.berserk || { white: false, black: false };
        st.noBerserk = !!m.noBerserk;
        st.adm = !!m.adm;
        st.note = m.note || null; st.saved = m.saved || []; st.peek = null; st.dgv = m.dgv || null; if (!st.dgv || !st.dgv.key) st._dvK = null;   // qayta ulanganda baho yangidan so'raladi
        if (m.chat) { st.chat = m.chat; rebuildChat(); }
        setClock(m.clock, m.clockRunning);
        if(!same||st.needRebuild){st.needRebuild=false;(st.ans||[]).slice().forEach(rcAnimKill);rebuild(m.position);}
        else if(!keepPending) {var sb=confirmedBoard(m.position);if(sb){if(JSON.stringify(sb)!==JSON.stringify(st.board)){st.selected=null;st.cand=null;(st.ans||[]).slice().forEach(rcAnimKill);if(drag.on)dragEnd(false);}st.board=sb;st.forced=m.position.forced||null;}}
        render();
        hideJoinStatus();
        botKick();
        resendMove();
        if (!same || !st.dg) spDgReq();
      } else if (m.type === "roomNote" && m.roomId === roomId) { st.note = m.note || null; st.noteHide = false; st.peek = null; render();
      } else if (m.type === "roomSecrets" && m.roomId === roomId) {   // o'yin (match) tugadi — sharh va tomoshabinlar chati o'yinchiga ochildi
        st.chat = m.chat || st.chat; st.note = m.note || null; st.saved = m.saved || []; rebuildChat(); render();
      } else if (m.type === "roomNoteSaved" && m.roomId === roomId) { st.saved = m.saved || []; render();
      } else if (m.type === "roomNoteAnn" && m.roomId === roomId) { st.noteMsg = m.ok ? "Umumiy chatga e‘lon yuborildi" : "Hozir yuborib bo‘lmadi: e‘lon yaqinda chiqqan"; st.noteMsgTill = Date.now() + 5000; render();
      } else if (m.type === "roomDg" && m.roomId === roomId) { spDgvSet(m);
      } else if (m.type === "roomEval" && m.roomId === roomId) { spDgSet(m);
      } else if (m.type === "roomLive") {   // ▶ keyingi jonli o'yin (tomoshabin)
        if (!st._nl) return; st._nl = null;
        var _lv = (m.list || []).filter(function (g) { return g.id !== roomId; }), _g = _lv.filter(function (g) { return !g.vsBot; })[0] || _lv[0];
        if (_g) spOpenRoom(_g.id); else { st._nlT = Date.now(); render(); setTimeout(function () { try { render(); } catch (e) {} }, 3100); }
      } else if (m.type === "roomFirst" && m.roomId === roomId) {
        syncFirstDeadline(m);
      } else if (m.type === "roomMove" && m.roomId === roomId) {
        if(Number.isInteger(m.seq)){if(m.seq<=st.moves.length)return;if(m.seq!==st.moves.length+1){requireRoomSync();render();return;}}
        if(st.needRebuild){requireRoomSync();return;}
        if(!m.move||!m.move.from||!m.move.to){requireRoomSync();return;}
        if(drag.on)dragEnd(false);
        if (m.arenaFirstDeadline !== undefined || m.firstDeadline !== undefined) syncFirstDeadline(m);
        if (m.color === st.color) st.berserkAllowed = false;
        st.moves.push(m.move);
        st.kingOnly = m.kingOnly;
        if (m.drawInfo !== undefined) st.drawInfo = m.drawInfo;
        st.canDraw = !!m.canDraw;
        var _own=m.color===st.color, _pp=st.board[m.move.from.r]&&st.board[m.move.from.r][m.move.from.c];
        var sb=confirmedBoard(m.position);
        var _already=_own&&st.optMove&&st.optMove.from.r===m.move.from.r&&st.optMove.from.c===m.move.from.c&&st.optMove.to.r===m.move.to.r&&st.optMove.to.c===m.move.to.c;
        if(_already)st.optMove=null;   // bu yurishni allaqachon o'zimiz ko'rsatganmiz
        else if(_pp)soundForMove(m.move,_pp,rcAnimReq(m.move,st.board));   // ko'p dona olishda ovoz har urishda alohida
        if(!_own)st.oppAt=Date.now();
        st.turn=m.turn;
        // _already bo'lsa dona allaqachon ko'chgan: _pp bo'sh chiqadi, lekin doska to'g'ri — qayta so'ramaymiz
        if(sb){st.board=sb;st.forced=m.position.forced||null;}else if(_pp){st.board=applyStep(st.board,m.move);st.forced=computeForced(m.move);}else if(_already){st.forced=computeForced(m.move);}else{requireRoomSync();return;}
        clearPending();st.selected=null;st.cand=null;
        setClock(m.clock,m.clockRunning);
        render();
        if(_own&&st.voiceQueue&&st.voiceQueue.length&&st.turn===st.color&&st.forced){var nextVoice=st.voiceQueue.shift();if(!sendMove(nextVoice))st.voiceQueue=null;}else st.voiceQueue=null;
        if (m.turn !== m.color) spDgReq();   // 🐉 yangi yurish — Dragon navbatdagi tomonning kuchli yurishini ko‘rsatadi
        // navbat o'tgan bo'lsa va yurish qolmagan bo'lsa — o'yin tugaydi
        if (m.turn !== m.color && st.color !== "spectator" && !st.finished) {
          if (!allMoves(st.board, codeOf(m.turn)).length) {
            send({ type: "roomFinish", roomId: roomId, winner: m.color });
          }
        }
        if(m.color===st.color && m.turn!==st.color && /^Sm/.test(roomId)){try{if(window.parent!==window && window.parent.lbSimulMoved)window.parent.lbSimulMoved(roomId,st.moves.length);}catch(e){}}
        botKick();
      } else if (m.type === "roomDraw" && m.roomId === roomId) {
        st.drawOffer = m.offer || null;
        if (m.declined) elInfo.textContent = "❌ Durang taklifi rad etildi";
        render();
        if (m.declined) elInfo.textContent = "❌ Durang taklifi rad etildi";
      } else if (m.type === "roomBerserk" && m.roomId === roomId) {
        if (m.color !== "white" && m.color !== "black") return;
        var newBerserk = !st.berserk[m.color];
        st.berserk[m.color] = true;
        if (newBerserk && window.SPSound) window.SPSound.play("berserk");
        if (m.color === st.color) { st.berserkAllowed = false; elBerserk.disabled = false; }
        setClock(m.clock, st.clockRunning);
        render();
      } else if (m.type === "roomChat" && m.roomId === roomId) {
        st.chat.push(m.msg);
        if (st.chat.length > 50) st.chat.shift();
        if (chTabs() && !document.getElementById("rcChT")) rebuildChat(); else addMsg(m.msg);
        var _blk = m.msg && m.msg.uid && window.lbFriendState && window.lbFriendState(m.msg.uid) === "blocked";
        if (st.chatOpen) elMsgs.scrollTop = elMsgs.scrollHeight;
        else if (!_blk) { st.unread++; renderChat(); }
      } else if (m.type === "roomChatDel" && m.roomId === roomId) {
        st.chat = st.chat.filter(function (x) { return x.id !== m.id; }); rebuildChat();
      } else if (m.type === "botCoins" && m.roomId === roomId) { try { window.__coinFx(m.n); } catch (e) {}
      } else if (m.type === "roomFinished" && m.roomId === roomId) {
        st.finished = true;clearPending();st.voiceQueue=null;if(drag.on)dragEnd(false);
        st.winner = m.winner; st.reason = m.reason || null;
        if (st.reason === "quick_noshow" && leaveQuickNoShow(st.winner)) return;
        autoZalStart();
        st.drawOffer = null;
        st.drawInfo = null; st.drawText = m.text || null;
        st.winner = m.winner;
        st.reason = m.reason || null;
        setClock(m.clock, false);
        render();
        spDgReq();   // 🐉 o'yin tugadi — oxirgi yurish ham tahlil qilinadi
        try { if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("success"); } catch (e) {}
      } else if (m.type === "error") {
        if(!st.needRebuild)clearPending();
        elInfo.textContent = "⚠️ " + (m.message || "Xato");
      }
    }

    function hideJoinStatus(){
      ["rcBoot","rcJoinStatus"].forEach(function(id){var el=document.getElementById(id);if(el)el.remove();});
    }
    function showJoinStatus(msg,actions){
      var boot=document.getElementById("rcBoot");if(boot)boot.remove();
      var el=document.getElementById("rcJoinStatus");
      if(!el){el=document.createElement("div");el.id="rcJoinStatus";el.style.cssText="position:fixed;inset:0;z-index:2147483000;background:#0b1026ee;color:white;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;text-align:center;padding:20px;font:600 16px system-ui";document.body.appendChild(el);}
      el.textContent=msg;
      if(actions){
        var retry=document.createElement("button"),back=document.createElement("button");
        retry.textContent="Qayta ulanish";back.textContent="Zalga qaytish";
        retry.style.cssText=back.style.cssText="border:0;border-radius:9px;padding:10px 16px;background:#33445a;color:#fff;font:600 15px system-ui";
        retry.onclick=function(){joinError=false;joinRetry=0;showJoinStatus("O‘yinga qayta ulanmoqda…",false);if(ws&&ws.readyState===1)requestJoin();else if(!ws||ws.readyState===3)connect();};
        back.onclick=rcLeave;if(actions!=="back")el.appendChild(retry);el.appendChild(back);
      }
    }
    function requestJoin(){
      if(!ws||ws.readyState!==1)return;
      var name="";try{name=tg.initDataUnsafe.user.first_name||"";}catch(e){}
      var request={type:"roomJoin",roomId:roomId,assigned:q.get("assigned")==="1",initData:(tg&&tg.initData)||"",name:name||("Mehmon-"+gid.slice(0,3).toUpperCase()),guestId:gid};
      if(joinFrom)request.switchFrom=joinFrom;
      send(request);
      clearTimeout(joinTimer);
      var target=roomId;
      joinTimer=setTimeout(function(){
        if(roomId!==target||st.joined||joinError)return;
        if(joinRetry++<1){requestJoin();return;}
        showJoinStatus("Ulanish cho‘zildi. Qayta urinib ko‘ring.",true);
      },4500);
    }
    function connect() {
      if(ws&&(ws.readyState===0||ws.readyState===1))return;
      var proto=location.protocol==="https:"?"wss://":"ws://",socket;
      try{socket=new WebSocket(proto+location.host);}catch(e){return setTimeout(connect,900);}
      ws=socket;
      var timeout=setTimeout(function(){if(ws===socket&&socket.readyState===0){showJoinStatus("Serverga ulanmoqda…",true);try{socket.close();}catch(e){}}},8000);
      // 💓 Telefonda ulanish "tirik ko'rinib" xabar o'tkazmay qolishi mumkin (tarmoq almashganda, ilova uxlaganda).
      // Shunda raqib yurishi kelmay, soat noto'g'ri tomonda yuraverardi. Har 4 s da serverdan javob so'raymiz;
      // 12 s jim bo'lsa — ulanish uzilgan deb qayta ulanamiz.
      var lastIn=performance.now(),hbT=null,dead=false;
      function drop(now){
        if(dead)return;dead=true;clearTimeout(timeout);clearInterval(hbT);if(ws!==socket)return;
        ws=null;clearTimeout(joinTimer);
        keepMove();st.connected=false;st.joined=false;clearPending();st.voiceQueue=null;if(drag.on)dragEnd(false);elBerserk.disabled=false;render();
        showJoinStatus("Aloqa uzildi. Qayta ulanmoqda…",true);
        setTimeout(function(){if(!ws)connect();},now===true?0:650);
        if(now===true)try{socket.close();}catch(e){}
      }
      socket._drop=drop;socket._in=0;
      socket.onopen=function(){
        if(ws!==socket)return;clearTimeout(timeout);st.connected=true;joinError=false;joinRetry=0;lastIn=performance.now();
        hbT=setInterval(function(){
          if(ws!==socket){clearInterval(hbT);return;}
          if(document.hidden){lastIn=performance.now();return;}
          if(performance.now()-lastIn>12000){drop();try{socket.close();}catch(e){}return;}
          if(st.joined)send({type:'roomPing',roomId:roomId});
        },4000);
        // New socket has no old room membership; normal authenticated join.
        joinFrom="";requestJoin();render();
      };
      socket.onmessage=function(ev){if(ws!==socket)return;lastIn=socket._in=performance.now();var m;try{m=JSON.parse(ev.data);}catch(e){return;}if(typeof window!=="undefined"&&window.spIz)window.spIz("x:"+m.type);onMessage(m);};
      socket.onclose=drop;
      socket.onerror=function(){try{socket.close();}catch(e){}};
    }
    function sameMasterRoom(a,b){return /^Sm[0-9a-f]{16}G\d+$/.test(a)&&/^Sm[0-9a-f]{16}G\d+$/.test(b)&&a.replace(/G\d+$/,"")===b.replace(/G\d+$/,"");}
    window.__rcSwitch=function(id){
      id=String(id||"");
      if(!sameMasterRoom(roomId,id)||id===roomId||!st.joined||!ws||ws.readyState!==1)return false;
      var old=roomId;
      clearTimeout(st._dgT);clearInterval(st._fmIv);clearTimeout(joinTimer);
      autoZalStop();dragEnd(false);clearPending();st.voiceQueue=null;botGen++;botBusy=false;claimHide=0;
      rmPanel.reset();
      ["rcSit","spSL","spDG","spFM","rcFM","rcPreTip"].forEach(function(k){var el=document.getElementById(k);if(el)el.remove();});
      try{window.__coinClear();}catch(e){}
      lowFlag={white:false,black:false};lastTickSec=0;_fmKey=-1;_fmLast=-1;
      st=freshRoomState();st.connected=true;st.needRebuild=true;elInput.value="";elMsgs.innerHTML="";renderChat();
      roomId=id;joinFrom=old;joinRetry=0;joinError=false;
      try{var u=new URL(location.href);u.searchParams.set("room",id);history.replaceState(null,"",u.href);}catch(e){}
      showJoinStatus("Keyingi doska ochilmoqda…",false);requestJoin();return true;
    };

    hb = setInterval(function () { send({ type: "roomSync", roomId: roomId }); }, 25000);
    setInterval(updateClocks, 100);
    connect();
    render();
  }
})();

;(function () {
  if (window.spAnalyze) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function start() {
    var b = [], r, c;
    for (r = 0; r < 8; r++) { b.push([]); for (c = 0; c < 8; c++) b[r].push(r < 3 && (r + c) % 2 ? 2 : (r > 4 && (r + c) % 2 ? 1 : 0)); }
    return b;
  }
  function apply(b, m) {
    var n = b.map(function (x) { return x.slice(); }), p = n[m.from.r][m.from.c];
    n[m.from.r][m.from.c] = 0;
    (m.captures || []).forEach(function (x) { n[x.r][x.c] = 0; });
    if (p === 1 && m.to.r === 0) p = 3;
    if (p === 2 && m.to.r === 7) p = 4;
    n[m.to.r][m.to.c] = p;
    return n;
  }
  window.spAnalyze = function (g) {
    var mv = g.moves || [], bs = [start()], i;
    for (i = 0; i < mv.length; i++) bs.push(apply(bs[i], mv[i]));
    var cur = mv.length, auto = null, spd = 1, flip = false;
    function stopAuto() { if (auto) { clearInterval(auto); auto = null; } }
    function startAuto() {
      stopAuto();
      if (cur >= mv.length) cur = 0;
      auto = setInterval(function () {
        if (!document.body.contains(ov)) { stopAuto(); return; }
        if (cur < mv.length) { cur++; draw(); } else { stopAuto(); draw(); }
      }, 1500 / spd);
    }
    var old = document.getElementById('spAn'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'spAn';
    ov.style.cssText = 'position:fixed;left:0;right:0;top:0;bottom:0;z-index:100001;background:radial-gradient(circle at 30% 10%,#3a1a7a 0,#241058 50%,#140a33 100%);color:#fff;overflow-y:auto;padding:12px;box-sizing:border-box;font-family:Arial,sans-serif;text-align:center';
    document.body.appendChild(ov);
    var res = g.winner === 'white' ? '🏆 ⚪ ' + esc(g.white) : g.winner === 'black' ? '🏆 ⚫ ' + esc(g.black) : '🤝 Durang';
    function draw() {
      var b = bs[cur], m = cur > 0 ? mv[cur - 1] : null, h = '', r, c, p, bg, hl;
      if (flip) { b = b.slice().reverse().map(function (x) { return x.slice().reverse(); }); if (m) m = { from: { r: 7 - m.from.r, c: 7 - m.from.c }, to: { r: 7 - m.to.r, c: 7 - m.to.c } }; }
      h += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>🔍 Tahlil</b><button id="anX" style="border:0;border-radius:12px;padding:8px 14px;background:#262b66;color:#fff;font-size:16px">⬅️</button></div>';
      h += '<div style="font-size:14px;margin-bottom:8px">⚪ ' + esc(g.white) + ' — ⚫ ' + esc(g.black) + '<br><span style="opacity:.8">' + res + '</span></div>';
      h += '<div style="width:min(94vw,480px);aspect-ratio:1;margin:0 auto;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);border:4px solid #8a4a1c;border-radius:6px;overflow:hidden">';
      for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) {
        bg = (r + c) % 2 ? '#7b2f13' : '#f3bb86';
        hl = m && ((m.from.r === r && m.from.c === c) || (m.to.r === r && m.to.c === c)) ? 'box-shadow:inset 0 0 0 3px #f5d92b;' : '';
        p = b[r][c];
        h += '<div style="background:' + bg + ';' + hl + 'display:flex;align-items:center;justify-content:center">';
        if (p) {
          var white = p === 1 || p === 3;
          var _im = window.spPcImg ? window.spPcImg(p) : '';
          if (_im) h += '<div style="width:88%;height:88%;background:url(' + _im + ') center/contain no-repeat;filter:drop-shadow(0 3px 2px #0007)"></div>';
          else h += '<div style="width:80%;height:80%;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;color:#f5b72b;border:2px solid ' + (white ? '#9a9a9a' : '#000') + ';background:' + (white ? 'radial-gradient(circle at 35% 28%,#fff,#bbb)' : 'radial-gradient(circle at 35% 28%,#888,#111)') + '">' + (p > 2 ? '♛' : '') + '</div>';
        }
        h += '</div>';
      }
      h += '</div>';
      h += '<div id="anL" style="margin:10px 0;font-size:15px">Yurish: ' + cur + ' / ' + mv.length + '</div>';
      h += '<div style="display:flex;gap:8px;justify-content:center">';
      var bst = 'border:0;border-radius:14px;padding:12px 18px;background:#6b5cf0;color:#fff;font-size:20px';
      h += '<button id="an0" style="' + bst + '">⏮</button><button id="an1" style="' + bst + '">◀</button><button id="an2" style="' + bst + '">▶</button><button id="an3" style="' + bst + '">⏭</button></div>';
      h += '<div style="display:flex;gap:8px;justify-content:center;margin-top:10px"><button id="anP" style="' + bst + '">' + (auto ? '⏸ To‘xta' : '▶️ Avto') + '</button><button id="anS" style="' + bst + '">' + spd + '×</button><button id="anF" style="' + bst + '">🔄</button></div>';
      h += '<input id="anR" type="range" min="0" max="' + mv.length + '" value="' + cur + '" style="width:min(86vw,420px);margin-top:14px">';
      ov.innerHTML = h;
      ov.querySelector('#anX').onclick = function () { stopAuto(); ov.remove(); };
      ov.querySelector('#an0').onclick = function () { cur = 0; draw(); };
      ov.querySelector('#an1').onclick = function () { if (cur > 0) cur--; draw(); };
      ov.querySelector('#an2').onclick = function () { if (cur < mv.length) cur++; draw(); };
      ov.querySelector('#an3').onclick = function () { cur = mv.length; draw(); };
      ov.querySelector('#anP').onclick = function () { if (auto) stopAuto(); else startAuto(); draw(); };
      ov.querySelector('#anS').onclick = function () { spd = spd % 3 + 1; if (auto) startAuto(); draw(); };
      ov.querySelector('#anF').onclick = function () { flip = !flip; draw(); };
      var rg = ov.querySelector('#anR');
      rg.oninput = function () { var l = ov.querySelector('#anL'); if (l) l.textContent = 'Yurish: ' + rg.value + ' / ' + mv.length; };
      rg.onchange = function () { cur = Number(rg.value); draw(); };
    }
    draw();
  };
})();


;(function () {
  if (window.spBoardOpen) return;
  window.spBoardOpen = function (g) {
    var fallback = function () { if (window.spAnalyze) window.spAnalyze(g); };
    try {
      if (window.spBoard) { window.spBoard(g); return; }
      var s = document.createElement("script");
      s.src = "/board.js?v=" + Date.now();
      s.onload = function () { try { window.spBoard(g); } catch (e) { fallback(); } };
      s.onerror = fallback;
      document.head.appendChild(s);
    } catch (e) { fallback(); }
  };
})();

/* ELODELTA — o'yin tugagach reyting o'zgarishi (yashil +N / qizil −N) */
;(function(){
if(window.__eloDelta||true)return;window.__eloDelta=1;   /* endi o'yinchi kartasi o'zi ko'rsatadi */
var last=null,iv=null;
function myId(){try{var u=window.Telegram&&Telegram.WebApp&&Telegram.WebApp.initDataUnsafe&&Telegram.WebApp.initDataUnsafe.user;return u?String(u.id):''}catch(e){return ''}}
function clear(){[].forEach.call(document.querySelectorAll('.eloDx,.eloDp'),function(e){e.remove()})}
function inl(){
  if(!last||document.querySelector('.eloDx'))return;
  var n1=last.e,n0=last.e-last.d;
  var c=[].filter.call(document.querySelectorAll('span,b,div'),function(e){
    if(e.children.length)return false;
    var m=/^[★⭐]?\s*(\d{3,4})$/.exec((e.textContent||'').trim());
    return m&&(+m[1]===n1||+m[1]===n0);
  });
  var e=c[c.length-1];if(!e)return;
  var s=document.createElement('b');s.className='eloDx';
  s.style.cssText='color:'+last.col+';margin-left:4px;font-weight:700;font-size:13px;flex:none;white-space:nowrap';
  s.textContent=last.txt;
  e.insertAdjacentElement('afterend',s);
}
function got(m){
  var id=myId(),side=String(m.wu)===id?'white':String(m.bu)===id?'black':null;
  if(!side||!m.eloD)return;
  var d=m.eloD[side],ne=side==='white'?m.eloD.we:m.eloD.be;
  if(typeof d!=='number')return;
  var col=d>0?'#4ade80':d<0?'#f87171':'#cfcfcf',txt=(d>0?'+':d<0?'−':'±')+Math.abs(d);
  last={d:d,e:ne,col:col,txt:txt};
  clear();
  var p=document.createElement('div');p.className='eloDp';
  p.style.cssText='position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:99992;background:#1f1e1c;border:1px solid '+col+';color:'+col+';padding:8px 16px;border-radius:12px;font:800 18px system-ui,sans-serif;pointer-events:none;white-space:nowrap';
  p.textContent='';p.style.display='none';
  document.body.appendChild(p);
  setTimeout(function(){p.remove()},7000);
  if(iv)clearInterval(iv);
  var t0=Date.now();
  iv=setInterval(function(){inl();if(Date.now()-t0>120000){clearInterval(iv);clear();last=null}},500);
}
var S=WebSocket.prototype.send;
WebSocket.prototype.send=function(){
  if(!this.__eloH){
    this.__eloH=1;
    this.addEventListener('message',function(ev){
      try{
        if(typeof ev.data!=='string'||ev.data.indexOf('"roomElo"')<0)return;
        var m=JSON.parse(ev.data);
        if(m&&m.type==='roomElo')got(m);
      }catch(e){}
    });
  }
  return S.apply(this,arguments);
};
})();

/* DRAWCNT — Durang tugmasi 10 yurishgacha kulrang sanoq bilan */
;(function(){
if(window.__drawCnt)return;window.__drawCnt=1;
var last=null;
function pick(o){
  if(!o||typeof o!=='object')return null;
  if(typeof o.canDraw==='boolean')return o;
  var k=['state','room','st','s'];
  for(var i=0;i<k.length;i++){var v=o[k[i]];if(v&&typeof v==='object'&&typeof v.canDraw==='boolean')return v}
  return null;
}
function got(s){
  var n=0;
  if(s.drawMoves&&typeof s.drawMoves.w==='number')n=Math.min(s.drawMoves.w,s.drawMoves.b);
  else if(Array.isArray(s.moves))n=Math.floor(s.moves.length/2);
  last={can:s.canDraw,fin:!!s.finished,n:Math.min(n,9)};
}
function tick(){
  var b=document.getElementById('rcDrawOffer'),c=document.getElementById('rcDrawCnt');
  if(!b||!b.parentNode){if(c)c.style.display='none';return}
  var act=false;
  [].forEach.call(b.parentNode.querySelectorAll('button'),function(x){
    if(x!==b&&x!==c&&x.offsetParent!==null&&(x.textContent||'').indexOf('Taslim')>=0)act=true;
  });
  var on=!!(last&&!last.can&&!last.fin&&act&&b.offsetParent===null);
  if(!c){
    c=b.cloneNode(false);c.id='rcDrawCnt';
    c.style.cssText='display:none;opacity:.5';
    c.addEventListener('click',function(e){
      e.preventDefault();
      var m='Durang taklif qilish uchun har tomondan kamida 10 yurish kerak';
      try{var tg=window.Telegram&&Telegram.WebApp;if(tg&&tg.showAlert){tg.showAlert(m);return}}catch(x){}
      alert(m);
    });
    b.insertAdjacentElement('beforebegin',c);
  }
  if(!on){if(c.style.display!=='none')c.style.display='none';return}
  var t='🤝 '+last.n+'/10';
  if(c.textContent!==t)c.textContent=t;
  if(c.style.display==='none')c.style.display='';
}
var S=WebSocket.prototype.send;
WebSocket.prototype.send=function(){
  if(!this.__drwH){
    this.__drwH=1;
    this.addEventListener('message',function(ev){
      try{
        if(typeof ev.data!=='string'||ev.data.indexOf('"canDraw"')<0)return;
        var s=pick(JSON.parse(ev.data));if(s)got(s);
      }catch(e){}
    });
  }
  return S.apply(this,arguments);
};
setInterval(tick,300);
})();

/* HIDELINK — Havola tugmasi faqat o'yin boshlanmaguncha va tugagach */
;(function(){
if(window.__hideLink)return;window.__hideLink=1;
var hide=false;
function pick(o){
  if(!o||typeof o!=='object')return null;
  if(Array.isArray(o.moves)&&'finished' in o)return o;
  var k=['state','room','st','s'];
  for(var i=0;i<k.length;i++){var v=o[k[i]];if(v&&typeof v==='object'&&Array.isArray(v.moves)&&'finished' in v)return v}
  return null;
}
function tick(){
  var l=document.getElementById('rcLink');if(!l)return;
  var want=false;
  if(hide){
    var tas=false;
    [].forEach.call(l.parentNode.querySelectorAll('button'),function(x){
      if(x!==l&&x.offsetParent!==null&&(x.textContent||'').indexOf('Taslim')>=0)tas=true;
    });
    want=tas;
  }
  var d=want?'none':'';
  if(l.style.display!==d)l.style.display=d;
}
var S=WebSocket.prototype.send;
WebSocket.prototype.send=function(){
  if(!this.__hlH){
    this.__hlH=1;
    this.addEventListener('message',function(ev){
      try{
        if(typeof ev.data!=='string'||ev.data.indexOf('"moves"')<0)return;
        var s=pick(JSON.parse(ev.data));
        if(s)hide=s.moves.length>0&&!s.finished;
      }catch(e){}
    });
  }
  return S.apply(this,arguments);
};
setInterval(tick,300);
})();

/* ZALBTN — o'yin tugagach "Qayta o'ynash" yonida "Zalga chiqish" */
;(function(){
if(window.__zalBtn)return;window.__zalBtn=1;
function tick(){
  var z=document.getElementById('rcZal'),ex=document.getElementById('rcZalX');
  var rb=[].filter.call(document.querySelectorAll('button'),function(b){
    var t=b.textContent||'';
    return b.id!=='rcZalX'&&t.indexOf('Qayta o')>=0&&t.indexOf('ynash')>=0&&b.offsetParent!==null;
  })[0];
  if(!z||!rb){if(ex)ex.remove();return}
  if(ex&&ex.parentNode===rb.parentNode)return;
  if(ex)ex.remove();
  var x=document.createElement('button');
  x.id='rcZalX';x.textContent='🏟 Zalga chiqish';
  x.style.cssText=rb.style.cssText;
  x.style.background='#363431';x.style.boxShadow='0 4px 0 #1f1e1c';
  x.addEventListener('click',function(){z.click()});
  rb.insertAdjacentElement('afterend',x);
}
setInterval(tick,400);
})();
