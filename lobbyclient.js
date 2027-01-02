;(function () {
  if(window.spPod)return;
  function e(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
  window.spPod=function(t){
    var box=document.getElementById('tvPod'),live=document.getElementById('tvLive');
    if(live&&live.parentNode)live.parentNode.style.display=t.status==='finished'?'none':'';
    if(!box)return;
    if(t.status!=='finished'||(window.__tvPg||{})[String(t.id)]>0){box.innerHTML='';return;}
    var top=(t.players||[]).filter(p=>p.games>0).slice(0,3),aw=t.awards||[];
    function av(p){var c=String(p.name||'?').replace(/[^\p{L}\p{N}]/gu,'').charAt(0).toUpperCase()||'?';return /^\d+$/.test(String(p.uid))?'<img src="/api/av/'+encodeURIComponent(p.uid)+'" alt="" onerror="this.parentNode.textContent=\''+c+'\'">':e(c);}
    box.innerHTML=top.length?'<div class="swPod">'+(top.length===3?[1,0,2]:top.map((p,i)=>i)).map(i=>{var p=top[i],a=aw.find(x=>String(x.uid)===String(p.uid));return '<div class="swPd swP'+(i+1)+'" data-tv="pl" data-uid="'+e(p.uid)+'"><div class="swPh"><span>'+av(p)+'</span><i>'+(i+1)+'</i></div><b>'+e(p.name)+'</b><strong>'+e(p.score||0)+'</strong>'+(a&&a.amt>0?'<small>🪙 '+e(a.amt)+'</small>':'')+'</div>';}).join('')+'</div>':'';
  };
})();

/* lobbyclient.js — onlayn zal va turnirlar (brauzer qismi).
   index.html ga server avtomatik ulaydi. O'yin xonalari roomclient.js orqali ochiladi (?room=ID). */
(function () {
  "use strict";
  var ROOM_RE = /^[A-Za-z0-9_-]{3,64}$/;
  var q = new URLSearchParams(location.search);
  var TCS = ["1+1", "2+2", "3+2", "5+3"];

  function loadTg(cb) {
    if (window.Telegram && window.Telegram.WebApp) return cb();
    var s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-web-app.js";
    s.onload = cb; s.onerror = cb;
    document.head.appendChild(s);
  }

  loadTg(function () { try { boot(); } catch (e) { console.error("[lobby]", e); } });

  function boot() {
    var tg = window.Telegram && window.Telegram.WebApp;
    var startParam = q.get("tgWebAppStartParam") || (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || "";
    var curRoom = "";
    // ?room= (o'yinga o'tish) Telegram start_param dan ustun: aks holda eski havola/turnir havolasi o'yinni bosib ketadi
    if (q.get("room")) curRoom = q.get("room");
    else if (startParam && !/^(ar_|qp_|wg_|ref_|pz_|pf_|go_|shop_|pb_|pzt_|ntf_|mm_|ug_|du_|rp_|prem$|corr_|perf$|pchat$|pc_|pt_|cal_|i100_)/.test(startParam)) curRoom = startParam;
    // havola orqali kirish: startapp=lbt_<turnir> / lbs_<sians> yoki ?t= / ?s=
    var linkTid = "", linkSid = "", linkFid = "";
    if (/^lbt_/.test(curRoom)) { var _tp = curRoom.slice(4), _rm = _tp.match(/^(.+)_r(\d{3,15})$/); if (_rm) { _tp = _rm[1]; window.__tRefInv = _rm[2]; } linkTid = _tp; curRoom = ""; window.__tvLinkTid = linkTid; }
    else if (/^lbs_/.test(curRoom)) { linkSid = curRoom.slice(4); curRoom = ""; }
    else if (/^lbf_/.test(curRoom)) { linkFid = curRoom.slice(4); curRoom = ""; }
    else {
      if (/^[A-Za-z0-9_-]{1,64}$/.test(q.get("t") || "")) linkTid = q.get("t");
      if (/^[A-Za-z0-9_-]{1,64}$/.test(q.get("s") || "")) linkSid = q.get("s");
      if (/^[A-Za-z0-9_-]{1,64}$/.test(q.get("f") || "")) linkFid = q.get("f");
    }
    var quickStart = !q.get('room') && /^qp_(\d{1,2}(?:d\d{1,2})?)p(\d{1,2})$/.exec(startParam);
    var inRoom = ROOM_RE.test(curRoom);
    var initData = (tg && tg.initData) || "";

    // roomclient.js bilan bir xil guestId (sessionStorage "rcGuest") — xonada o'rindiq shu bo'yicha topiladi
    function guestId() {
      var k = "rcGuest", v = "";
      try { v = sessionStorage.getItem(k) || ""; } catch (e) {}
      if (!/^[A-Za-z0-9]{8,32}$/.test(v)) {
        v = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
        try { sessionStorage.setItem(k, v); } catch (e) {}
      }
      return v;
    }
    var gid = guestId();
    var myName = "";
    try { myName = localStorage.getItem("lbName") || ""; } catch (e) {}

    var S = { me: null, players: [], tournaments: [], inQueue: false, incoming: [], outgoing: [] };
    var ws = null, ready = false, outbox = [], retry = 0, panelOpen = false, curTab = "pl";
    var hasLobbyState = false, initialCounts = null;
    // ⚡ Oxirgi onlayn ro'yxat telefonda saqlanadi (15 daqiqagacha): ochilishda server holati kelguncha «Ulanmoqda…» o'rniga
    // shu ko'rinadi — tugmalarsiz. Birinchi lbState kelishi bilan haqiqiy ro'yxat (tugmalari bilan) almashadi.
    var PL_KEY = "lbPlCache", plCache = null, plSavedAt = 0, everState = false;
    var myTgId = String((tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) || "");
    try { var _pc = JSON.parse(localStorage.getItem(PL_KEY) || "null"); if (_pc && Array.isArray(_pc.p) && Date.now() - _pc.at < 15 * 60000 && (!myTgId || !_pc.me || String(_pc.me) === myTgId)) plCache = _pc; } catch (e) {}
    function savePlCache() {
      var now = Date.now(); if (now - plSavedAt < 10000) return; plSavedAt = now;
      try {
        var keep = ["uid", "name", "elo", "gems", "hasAv", "prem", "bot", "busy", "act"];
        var p = (S.players || []).filter(function (x) { return x && !x.adm && !x.offline; }).slice(0, 80).map(function (x) {
          var o = {}; keep.forEach(function (k) { if (k === "elo" ? x.elo !== undefined : (x[k] != null && x[k] !== false && x[k] !== "")) o[k] = x[k]; }); return o;
        });
        plCache = { at: now, me: S.me ? String(S.me.uid) : "", p: p };
        localStorage.setItem(PL_KEY, JSON.stringify(plCache));
      } catch (e) {}
    }
    function isBotUid(u) { return /^bot(_|$)/.test(String(u)); }
    function presenceLabel(key, liveCount) {
      if (hasLobbyState) return liveCount;
      return initialCounts && Number.isSafeInteger(initialCounts[key]) && initialCounts[key] >= 0 ? initialCounts[key] : "…";
    }
    function refreshPresence() {
      if (panelOpen && curTab === "pl" && !document.hidden && !$("rcFrameOv") && !$("mxOv")) renderPlayers();
    }

    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    function $(id) { return document.getElementById(id); }
    // 🔀 Miks turnir: boshqa o'yin xonasiga o'tish (mx:<o'yin>:<kod>) — ustma-ust oyna
    window.mxOpen = window.mxOpen || function (id) {
      var p = String(id).split(':'), gk = p[1], code = p[2]; if (!code) return;
      if (gk === 'mm') { var j = function () { window.spMemori({ join: code }); }; if (window.spMemori) j(); else { var sm = document.createElement('script'); sm.src = '/memori.js?v=9'; sm.onload = j; document.head.appendChild(sm); } return; }
      var old = document.getElementById('mxOv'); if (old && old.dataset.room === String(id)) return; if (old) old.remove();
      var url = gk === 'ug' ? '/ugolki.html?room=' + code : gk === 'rp' ? '/rps.html?room=' + code : '/duo.html?g=' + encodeURIComponent(gk) + '&room=' + code;
      var o = document.createElement('div'); o.id = 'mxOv'; o.dataset.room = String(id); o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#100c33';
      o.innerHTML = '<iframe src="' + url + '" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe><button style="position:absolute;top:calc(10px + env(safe-area-inset-top,0px));right:10px;z-index:2;width:40px;height:40px;border:0;border-radius:50%;background:#000a;color:#fff;font-size:20px">✕</button>';
      o.querySelector('button').onclick = function () { o.remove(); };
      document.body.appendChild(o);
    };
    var regionalTarget = null, quickAssignedRoom = "";
    var archT = null;   // 📦 serverdan oxirgi kelgan tugagan turnirlar (har holatda qayta yuborilmaydi)
    function go(roomId, assigned) {
      roomId = String(roomId || "");
      try { if (window.taClose) window.taClose(); } catch (e) {}
      if (/^mx:/.test(String(roomId)) && window.mxOpen) return window.mxOpen(roomId);
      if (window.rcOpen) return window.rcOpen(roomId, assigned);
      location.href = location.pathname + "?room=" + encodeURIComponent(roomId) + (assigned ? "&assigned=1" : "");
    }
    // 🪟 O'yin xonasi sahifa qayta yuklanmasdan — zal ustidagi oynada ochiladi va yopiladi (zal ulanishi uzilmaydi)
    var EMB = false; try { EMB = q.get("emb") === "1" && window.parent !== window && !!window.parent.rcOpen; } catch (e) {}
    if (EMB) {
      window.rcOpen = function (id, assigned) { window.parent.rcOpen(id, assigned); };
      window.rcClose = function () { window.parent.rcClose(window); };
    } else if (!inRoom && !/[?&]pad=1/.test(location.search)) {
      window.rcOpen = function (id, assigned) {
        id = String(id || "");
        if (!ROOM_RE.test(id)) return;
        var ov = $("rcFrameOv");
        if (!ov) { ov = document.createElement("div"); ov.id = "rcFrameOv"; ov.style.cssText = "position:fixed;inset:0;z-index:2147480000;background:#0b1017"; document.body.appendChild(ov); }
        var frame=ov.querySelector("iframe"),oldRoom=ov.dataset.room||"";
        if(oldRoom===id&&frame&&(!assigned||ov.dataset.assigned==="1"))return;
        if(frame&&/^Sm[0-9a-f]{16}G\d+$/.test(oldRoom)&&oldRoom.replace(/G\d+$/,"")===id.replace(/G\d+$/,"")){
          try{if(frame.contentWindow.__rcSwitch&&frame.contentWindow.__rcSwitch(id)){ov.dataset.room=id;return;}}catch(e){}
        }
        if (quickAssignedRoom && quickAssignedRoom !== id) quickAssignedRoom = "";
        ov.dataset.room = id; ov.dataset.assigned = assigned ? "1" : "";
        ov.innerHTML = "<iframe src=\"" + location.pathname + "?room=" + encodeURIComponent(id) + "&emb=1" + (assigned ? "&assigned=1" : "") + "\" allow=\"autoplay; microphone; clipboard-read; clipboard-write\" style=\"position:absolute;inset:0;width:100%;height:100%;border:0;background:#0b1017\"></iframe>";
        sendMsg({ type: "lbInRoom", v: true });
      };
      window.rcClose = function (sourceWindow) {
        var ov = $("rcFrameOv"); if (!ov) return;
        var f = ov.querySelector("iframe");
        // An old iframe must never close a newly assigned game.
        if (sourceWindow && (!f || f.contentWindow !== sourceWindow)) return;
        var oldId = String(ov.dataset.room || "");
        if (Object.values(arenaLatest).indexOf(oldId) >= 0) arenaClosed = oldId;
        if (regionalTarget && regionalTarget.id === oldId) regionalTarget = null;
        if (quickAssignedRoom === oldId) quickAssignedRoom = "";
        ov.remove();
        try { if (f) f.src = "about:blank"; } catch (e) {}
        smAutoRequest=null;sendMsg({ type: "lbInRoom", v: false });
        try { if (panelOpen) renderAll(); updateSimulBtn(); } catch (e) {}
        try { if (window.lbAfterRoom) window.lbAfterRoom(); } catch (e) {}
      };
    }

    // ---------- ulanish ----------
    // Stollar (playok kabi): stol ochish, bo'sh joyga o'tirish, ikkalasi «Tayyor» — o'yin; tikish stolda yozilgan
    var TB = { form: false, tc: "3+2", stake: 0, pos: "std", minElo: 0 };
    try { var _tb = JSON.parse(localStorage.getItem("tblForm") || "{}"); ["tc", "stake", "pos", "minElo"].forEach(function (k) { if (_tb[k] != null) TB[k] = _tb[k]; }); } catch (e) {}
    window.lbTblCount = function () { return ((S && S.tables) || []).filter(function (t) { return !t.guest; }).length; };
    function tblCss() {
      if ($("tblCss")) return;
      var s = document.createElement("style"); s.id = "tblCss";
      s.textContent = "#tblOv{position:fixed;inset:0;z-index:100050;background:radial-gradient(circle at 50% 0,#2a1a5e 0,#120c33 60%);color:#fff;overflow:auto;padding:calc(12px + env(safe-area-inset-top,0px)) 14px calc(90px + env(safe-area-inset-bottom,0px));box-sizing:border-box;font-family:system-ui,Roboto,sans-serif}" +
        "#tblOv .hd{display:flex;align-items:center;gap:10px;margin-bottom:12px}#tblOv .hd b{flex:1;font-size:22px}#tblOv .hd button{border:0;background:#352d86;color:#fff;border-radius:12px;width:42px;height:42px;font-size:18px}" +
        "#tblOv .tb{background:#221c5a;border:1px solid #3d3590;border-radius:16px;padding:12px;margin-bottom:10px}#tblOv .tb.my{border-width:2px}#tblOv .tt{color:#fff!important}" +
        "#tblOv .tt{display:flex;align-items:center;gap:8px;font-size:13px;color:#c9c5f5;margin-bottom:8px;flex-wrap:wrap}#tblOv .tt .st{background:#3a2a05;color:#ffd54a;border-radius:10px;padding:3px 9px;font-weight:800;font-size:15px}" +
        "#tblOv .sx{display:flex;align-items:center;gap:8px}#tblOv .sx .p{flex:1;min-width:0;background:rgba(0,0,0,.35);border-radius:12px;padding:9px 10px;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#tblOv .sx .p small{opacity:.65}#tblOv .sx .p.e{border:1px dashed #5b52c0;color:#9d97e0;text-align:center}" +
        "#tblOv .bt{display:inline-block;width:auto;flex:none;border:0;border-radius:12px;padding:10px 14px;font-size:14px;font-weight:700;color:#fff;background:#4f46e5;margin:8px 6px 0 0}#tblOv .bt.g{background:#16a34a}#tblOv .bt.r{background:#7f1d1d}#tblOv .bt.o{background:linear-gradient(90deg,#f59e0b,#ea580c)}#tblOv .bt:disabled{opacity:.5}" +
        "#tblOv .ch{border:1px solid #4a42a0;background:#15113d;color:#fff;border-radius:10px;padding:8px 0;font-size:14px;flex:1;font-weight:700}#tblOv .ch.on{border-color:#f59e0b;background:#3a2a05;color:#ffd54a}#tblOv .rw{display:flex;gap:6px;margin:4px 0 10px}#tblOv .lb{font-size:12px;opacity:.7;margin-top:4px}" +
        "#tblOv .mu{font-size:12px;color:#b8b3ea;line-height:1.45}";
      document.head.appendChild(s);
    }
    // reyting bo'yicha stol rangi (playok kabi): o'tirganlarning o'rtacha reytingi
    var TCOL = [[0, "#475569", "1100 gacha"], [1100, "#15803d", "1100+"], [1300, "#1d4ed8", "1300+"], [1500, "#7c3aed", "1500+"], [1700, "#c2410c", "1700+"], [1900, "#b91c1c", "1900+"]];
    function tCol(e) { var c = TCOL[0]; TCOL.forEach(function (x) { if (e >= x[0]) c = x; }); return c[1]; }
    function tblHtml(t, myId) {
      var mine = t.host.uid === myId || (t.guest && t.guest.uid === myId), host = t.host.uid === myId, rd = t.ready || [];
      var who = function (p) { return p ? esc(p.name) + " <small>" + p.elo + "</small>" + (rd.indexOf(p.uid) >= 0 ? " ✅" : "") : ""; };
      var _e = t.guest ? Math.round((t.host.elo + t.guest.elo) / 2) : t.host.elo, _c = tCol(_e);
      var h = "<div class='tb" + (mine ? " my" : "") + "' style='background:linear-gradient(135deg," + _c + "cc," + _c + "55);border-color:" + (mine ? "#fbbf24" : _c) + "'><div class='tt'><b style='color:#fff'>Stol #" + t.no + "</b>" + (t.stake ? "<span class='st'>💰 " + t.stake + " 🪙</span>" : "<span>tikishsiz</span>") + "<span>⏱ " + esc(t.tc) + "</span>" + (t.pos === "idf" ? "<span>IDF 780</span>" : t.pos === "chk" ? "<span>Checkers</span>" : "") + (t.minElo ? "<span>⭐ " + t.minElo + "+</span>" : "") + (t.playing ? "<span style='color:#4ade80'>● o‘ynalmoqda</span>" : "") + "</div>" +
        "<div class='sx'><div class='p'>👑 " + who(t.host) + "</div><b style='opacity:.6'>vs</b><div class='p" + (t.guest ? "" : " e") + "'>" + (t.guest ? who(t.guest) : "bo‘sh joy") + "</div></div>";
      if (t.stake) h += "<div class='lb'>G‘olibga " + Math.floor(t.stake * 1.8) + " 🪙 · durangda tanga qaytadi</div>";
      if (t.waitingOnline) {
      ban = '<div class="lzBan">Juftlash uchun kamida ikki onlayn o‘yinchi kutilmoqda</div>';
    } else if (mine) {
        if (t.playing) h += "<button class='bt g' data-w='" + t.roomId + "'>▶ O‘yinga qaytish</button>";
        else if (!t.guest) h += "<div class='lb'>⏳ Raqib kutilmoqda — bu vaqtda boshqa ishlar bilan shug‘ullanavering</div><button class='bt r' data-l='" + t.id + "'>🚪 Stolni yopish</button>";
        else {
          h += rd.indexOf(myId) >= 0 ? "<button class='bt' disabled>⏳ Raqib tayyor emas…</button>" : "<button class='bt g' data-r='" + t.id + "'>✅ Tayyor" + (t.games ? " (yana)" : "") + "</button>";
          if (host) h += "<button class='bt r' data-k='" + t.id + "'>🚪 Chiqarish</button><button class='bt r' data-l='" + t.id + "'>Yopish</button>";
          else h += "<button class='bt r' data-l='" + t.id + "'>🚪 Turish</button>";
        }
      } else if (t.playing && t.roomId) h += "<button class='bt' data-w='" + t.roomId + "'>👁 Tomosha</button>";
      else if (!t.guest) h += "<button class='bt o' data-s='" + t.id + "'>🪑 O‘tirish</button>";
      return h + "</div>";
    }
    function renderTables() {
      var ov = $("tblOv"); if (!ov) return;
      var st = ov.scrollTop, myId = S && S.me ? String(S.me.uid) : "", L = ((S && S.tables) || []).filter(function(t){return !t.simple;});
      var mine = L.filter(function (t) { return t.host.uid === myId || (t.guest && t.guest.uid === myId); })[0];
      var open = L.filter(function (t) { return t !== mine && !t.guest; }).sort(function (a, b) { return b.stake - a.stake; });
      var busy = L.filter(function (t) { return t !== mine && t.guest; });
      var h = "<div class='hd'><b>Stollar</b><button id='tblX'>✕</button></div>";
      if (mine) h += "<div class='lb' style='margin-bottom:6px'>SIZNING STOLINGIZ</div>" + tblHtml(mine, myId);
      else if (TB.form) {
        var ch = function (k, v, lab) { return "<button class='ch" + (String(TB[k]) === String(v) ? " on" : "") + "' data-f='" + k + ":" + v + "'>" + lab + "</button>"; };
        h += "<div class='tb my'><b style='font-size:16px'>➕ Yangi stol</b>" +
          "<div class='lb'>⏱ VAQT</div><div class='rw'>" + ["1+1", "2+2", "3+2", "5+3"].map(function (v) { return ch("tc", v, v); }).join("") + "</div>" +
          "<div class='lb'>💰 TIKISH</div><div class='rw'>" + [0, 10, 50, 100, 500].map(function (v) { return ch("stake", v, v ? v : "yo‘q"); }).join("") + "</div>" +
          "<div class='lb'>♟ POZITSIYA</div><div class='rw'>" + ch("pos", "std", "Standart") + ch("pos", "idf", "IDF 780") + "</div>" +
          "<div class='lb'>⭐ RAQIB REYTINGI</div><div class='rw'>" + [0, 1200, 1300, 1500].map(function (v) { return ch("minElo", v, v ? v + "+" : "har kim"); }).join("") + "</div>" +
          (+TB.stake ? "<div class='mu'>G‘olibga " + Math.floor(TB.stake * 1.8) + " 🪙 (10% komissiya). Durangda tanga qaytadi. Shart: 3 kunlik akkaunt va 10 ta o‘yin.</div>" : "") +
          "<button class='bt o' id='tblGo'>Stolni ochish</button><button class='bt r' id='tblNo'>Bekor</button></div>";
      } else h += "<button class='bt o' id='tblNew' style='width:100%;margin:0 0 12px;padding:14px;font-size:16px'>➕ Stol ochish</button>";
      h += "<div style='display:flex;flex-wrap:wrap;gap:4px;margin:2px 0 10px'>" + TCOL.map(function (x) { return "<span style='background:" + x[1] + ";border-radius:8px;padding:2px 7px;font-size:11px'>" + x[2] + "</span>"; }).join("") + "</div>";
      h += "<div class='lb' style='margin:4px 0 6px'>OCHIQ STOLLAR · " + open.length + "</div>";
      h += open.length ? open.map(function (t) { return tblHtml(t, myId); }).join("") : "<div class='mu' style='margin-bottom:12px'>Hozir ochiq stol yo‘q — birinchi bo‘lib stol oching!</div>";
      if (busy.length) h += "<div class='lb' style='margin:10px 0 6px'>BAND STOLLAR · " + busy.length + "</div>" + busy.map(function (t) { return tblHtml(t, myId); }).join("");
      ov.innerHTML = h; ov.scrollTop = st;
      $("tblX").onclick = function () { ov.remove(); };
      if ($("tblNew")) $("tblNew").onclick = function () { TB.form = true; renderTables(); };
      if ($("tblNo")) $("tblNo").onclick = function () { TB.form = false; renderTables(); };
      if ($("tblGo")) $("tblGo").onclick = function () { try { localStorage.setItem("tblForm", JSON.stringify(TB)); } catch (e) {} TB.form = false; sendMsg({ type: "lbTblNew", tc: TB.tc, stake: +TB.stake, pos: TB.pos, minElo: +TB.minElo }); };
      [].forEach.call(ov.querySelectorAll("[data-f]"), function (b) { b.onclick = function () { var p = b.getAttribute("data-f").split(":"); TB[p[0]] = p[0] === "tc" || p[0] === "pos" ? p[1] : +p[1]; renderTables(); }; });
      var on = function (a, type) { [].forEach.call(ov.querySelectorAll("[data-" + a + "]"), function (b) { b.onclick = function () { b.disabled = true; sendMsg({ type: type, id: b.getAttribute("data-" + a) }); }; }); };
      on("s", "lbTblSit"); on("r", "lbTblReady"); on("k", "lbTblKick"); on("l", "lbTblLeave");
      [].forEach.call(ov.querySelectorAll("[data-w]"), function (b) { b.onclick = function () { go(b.getAttribute("data-w")); }; });
    }
    window.lbTables = function () {
      tblCss(); var ov = $("tblOv"); if (!ov) { ov = document.createElement("div"); ov.id = "tblOv"; document.body.appendChild(ov); }
      renderTables();
    };
    // Ordinary open tables; independent of the legacy table UI.
    var FT={form:false,custom:false,tc:"3+2",pos:"std",rated:!window.SP_GUEST,color:"random"};
    try { var savedFT=JSON.parse(localStorage.getItem("freeTableForm")||"{}");
      if (/^\d{1,2}\+\d{1,2}$/.test(savedFT.tc||"")) FT.tc=savedFT.tc;
      FT.pos=savedFT.pos==="idf"||savedFT.pos==="chk"?savedFT.pos:"std"; FT.rated=savedFT.rated!==false;
      if (!FT.rated&&FT.pos==="std"&&["white","black"].includes(savedFT.color)) FT.color=savedFT.color;
    } catch(e){}
    function freeCss(){
      if($("freeTblCss"))return;
      var s=document.createElement("style");s.id="freeTblCss";
      s.textContent="#freeTblOv{position:fixed;inset:0;z-index:100040;background:#11153c;color:#fff;overflow:auto;padding:calc(16px + env(safe-area-inset-top,0px)) 14px calc(20px + env(safe-area-inset-bottom,0px));box-sizing:border-box;font:15px system-ui,sans-serif}#freeTblOv *{box-sizing:border-box}#freeTblOv .ftWrap{max-width:540px;margin:auto}#freeTblOv .ftHead,#freeTblOv .ftRow{display:flex;align-items:center;gap:8px}#freeTblOv .ftHead{justify-content:space-between;margin-bottom:14px;font-size:20px;font-weight:800}#freeTblOv button{border:0;border-radius:10px;background:#2b305b;color:#fff;padding:11px;font:700 15px system-ui;cursor:pointer}#freeTblOv button.on{background:#7443bc}#freeTblOv button:disabled{opacity:.45;cursor:default}#freeTblOv .ftGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}#freeTblOv .ftRow button{flex:1}#freeTblOv .ftLabel{display:block;color:#bec2df;margin:12px 0 6px;font-size:13px}#freeTblOv .ftGo{background:#79a63d;width:100%;margin-top:14px;font-size:18px}#freeTblOv .ftCard{background:#191d46;border:1px solid #363b68;border-radius:14px;padding:12px;margin:8px 0}#freeTblOv small{color:#b6bcda;display:block}#freeTblOv input[type=range]{width:100%;accent-color:#7fb847}#freeTblOv .ftPiece{display:block;width:30px;height:30px;border:2px solid #a2a6bf;border-radius:50%;margin:0 auto 4px}#freeTblOv .ftPiece.random{background:linear-gradient(90deg,#f4e8ce 50%,#202127 50%)}#freeTblOv .ftPiece.white{background:#f4e8ce}#freeTblOv .ftPiece.black{background:#202127}";
      document.head.appendChild(s);
    }
    var ftMessage = "";
    function freeTableMessage(message){ftMessage=String(message||""); renderFreeTables(true);}
    function renderFreeTables(force){
      if (window.SP_GUEST) FT.rated = false;
      var ov=$("freeTblOv");if(!ov)return;
      var list=((S&&S.tables)||[]).filter(function(t){return t.simple&&!t.playing&&!t.guest;});
      var uid=S&&S.me?String(S.me.uid):"",mine=list.find(function(t){return String(t.host.uid)===uid;});
      if(mine) FT.form=false;
      // Keep slider and form DOM stable while websocket lobby snapshots arrive.
      if(!force&&FT.form&&!mine&&$("ftCreate"))return;
      var h="<div class='ftWrap'><div class='ftHead'><span>"+(FT.form?"Yangi stol":"O‘yinchilar zali")+"</span><button id='ftX' aria-label='Yopish'>✕</button></div>";
      function chip(k,v,lab,disabled){return "<button data-ft='"+k+":"+v+"'"+(String(FT[k])===String(v)?" class='on'":"")+(disabled?" disabled":"")+">"+lab+"</button>";}
      if(FT.form){
        var p=FT.tc.split("+");
        h+="<div class='ftCard'><span class='ftLabel'>Shashka turi</span><div class='ftRow'>"+chip("pos","std","Standart")+chip("pos","idf","IDF 780")+chip("pos","chk","Checkers")+"</div><span class='ftLabel'>O‘yin vaqti</span><div class='ftGrid'>"+["1+0","2+1","3+0","3+2","5+0","5+3"].map(function(t){return chip("tc",t,t);}).join("")+"</div><button id='ftCustom' style='width:100%;margin-top:8px'>Maxsus vaqt · "+esc(FT.tc)+"</button>";
        if(FT.custom)h+="<span class='ftLabel'>Boshlang‘ich vaqt: <b id='ftMinV'>"+(+p[0])+"</b> daq</span><input aria-label='Boshlang‘ich vaqt' type='range' min='0' max='60' value='"+(+p[0])+"' id='ftMin'><span class='ftLabel'>Har yurishga qo‘shimcha: <b id='ftIncV'>"+(+p[1])+"</b> soniya</span><input aria-label='Qo‘shimcha soniya' type='range' min='0' max='30' value='"+(+p[1])+"' id='ftInc'><button id='ftTimeOk' style='width:100%;margin-top:8px'>Tanlash</button>";
        h+="<span class='ftLabel'>O‘yin turi</span><div class='ftRow'>"+chip("rated","true","Reytingli",window.SP_GUEST)+chip("rated","false","Reytingsiz")+"</div><span class='ftLabel'>Dona rangi</span><div class='ftGrid'>"+[["white","Oq"],["random","Tasodifiy"],["black","Qora"]].map(function(c){return chip("color",c[0],"<i class='ftPiece "+c[0]+"'></i>"+c[1],(FT.rated||FT.pos==="idf")&&c[0]!=="random");}).join("")+"</div><button id='ftCreate' class='ftGo'>Stol yaratish</button></div>";
      } else if(mine){
        h+="<div class='ftCard'><b>Raqib kutilmoqda…</b><small>"+esc(mine.tc)+" · "+(mine.pos==="idf"?"IDF 780":mine.pos==="chk"?"Checkers":"Standart")+" · "+(mine.rated?"Reytingli":"Reytingsiz")+"</small><button id='ftLeave' style='width:100%;margin-top:8px'>Stolni yopish</button></div>";
      }else h+="<button id='ftNew' class='ftGo' style='margin:0 0 8px'>+ Stol yaratish</button>";
      if(!FT.form){
        h+="<span class='ftLabel'>Ochiq stollar · "+list.length+"</span>";
        list.filter(function(t){return t!==mine;}).forEach(function(t){h+="<div class='ftCard ftRow'><div style='flex:1;min-width:0;overflow-wrap:anywhere'><b>"+esc(t.host.name)+"</b><small>"+esc(String(t.host.elo == null ? "—" : t.host.elo))+" · "+(t.pos==="idf"?"IDF 780":t.pos==="chk"?"Checkers":"Standart")+" · "+(t.rated?"Reytingli":"Reytingsiz")+"</small></div><b>"+esc(t.tc)+"</b><button data-ftjoin='"+esc(t.id)+"' style='background:#385d3d;flex:none'"+(mine||window.SP_GUEST&&t.rated?" disabled":"")+">▶</button></div>";});
        if(!list.length)h+="<div class='ftCard'><small>Hozir ochiq stol yo‘q.</small></div>";
      }
      if(ftMessage)h+="<div role='status' class='ftCard' style='color:#ffda94'>"+esc(ftMessage)+"</div>";
      ov.innerHTML=h+"</div>";
      $("ftX").onclick=function(){FT.form=false;FT.custom=false;ov.remove();};
      if($("ftNew"))$("ftNew").onclick=function(){ftMessage="";FT.form=true;renderFreeTables(true);};
      if($("ftLeave"))$("ftLeave").onclick=function(){sendMsg({type:"lbTblLeave",id:mine.id});};
      if($("ftCustom"))$("ftCustom").onclick=function(){FT.custom=!FT.custom;renderFreeTables(true);};
      if($("ftMin")){
        var A=$("ftMin"),B=$("ftInc");
        function sync(){if(+A.value===0&&+B.value===0)B.value="1";B.min=+A.value===0?"1":"0";$("ftMinV").textContent=A.value;$("ftIncV").textContent=B.value;FT.tc=A.value+"+"+B.value;$("ftCustom").textContent="Maxsus vaqt · "+FT.tc;}
        A.oninput=B.oninput=sync;sync();$("ftTimeOk").onclick=function(){sync();FT.custom=false;renderFreeTables(true);};
      }
      [].forEach.call(ov.querySelectorAll("[data-ft]"),function(b){b.onclick=function(){var q=b.getAttribute("data-ft").split(":");FT[q[0]]=q[0]==="rated"?q[1]==="true":q[1];if(q[0]==="tc")FT.custom=false;if(FT.rated||FT.pos==="idf")FT.color="random";renderFreeTables(true);};});
      if($("ftCreate"))$("ftCreate").onclick=function(){if(!uid||!ready||!ws||ws.readyState!==1){freeTableMessage("Serverga ulanish kutilmoqda");return;}ftMessage="";try{localStorage.setItem("freeTableForm",JSON.stringify(FT));}catch(e){} FT.form=false;FT.custom=false;sendMsg({type:"lbFreeTblNew",tc:FT.tc,pos:FT.pos,rated:FT.rated,color:FT.color});renderFreeTables(true);};
      [].forEach.call(ov.querySelectorAll("[data-ftjoin]"),function(b){b.onclick=function(){if(!ready||!ws||ws.readyState!==1)return;b.disabled=true;sendMsg({type:"lbFreeTblJoin",id:b.getAttribute("data-ftjoin")});};});
    }
    window.lbFreeTables=function(){ftMessage="";freeCss();var ov=$("freeTblOv");if(!ov){ov=document.createElement("div");ov.id="freeTblOv";document.body.appendChild(ov);}renderFreeTables(true);};
    // 💰 aniq o'yinchiga taklif: vaqt + tikish bitta oynada (profil va onlayn ro'yxatdan)
    window.lbStakeInvite = function (uid, name, stake0) {
      uid = String(uid); var old = $("lbSiOv"); if (old) old.remove();
      var tc = "3+2", stake = stake0 == null ? 50 : +stake0;
      try { tc = localStorage.getItem("siTc") || tc; } catch (e) {}
      var ov = document.createElement("div"); ov.id = "lbSiOv";
      ov.style.cssText = "position:fixed;inset:0;z-index:100060;background:rgba(5,4,20,.72);display:flex;align-items:flex-end;justify-content:center";
      var bx = document.createElement("div");
      bx.style.cssText = "width:100%;max-width:480px;background:#16123f;border:1px solid #f59e0b;border-bottom:0;border-radius:22px 22px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px));color:#fff;font-family:system-ui,Roboto,sans-serif;box-sizing:border-box";
      ov.appendChild(bx); document.body.appendChild(ov);
      ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
      function chip(k, v, lab, on) { return "<button data-" + k + "='" + v + "' style='flex:1;border:2px solid " + (on ? "#f59e0b" : "#3d3590") + ";background:" + (on ? "#3a2a05" : "#0f0c2e") + ";color:" + (on ? "#ffd54a" : "#fff") + ";border-radius:12px;padding:11px 0;font-size:15px;font-weight:800'>" + lab + "</button>"; }
      function draw() {
        bx.innerHTML = "<div style='display:flex;align-items:center;margin-bottom:10px'><b style='flex:1;font-size:19px'>🎮 " + esc(name || "O‘yinchi") + " bilan o‘ynash</b><button id='siX' style='border:0;background:#2b2475;color:#fff;border-radius:10px;width:36px;height:36px;font-size:16px'>✕</button></div>" +
          "<div style='font-size:12px;opacity:.7;margin:4px 0 6px'>⏱ VAQT</div><div style='display:flex;gap:6px'>" + ["1+1", "2+2", "3+2", "5+3"].map(function (v) { return chip("t", v, v, v === tc); }).join("") + "</div>" +
          "<div style='font-size:12px;opacity:.7;margin:12px 0 6px'>💰 TIKISH</div><div style='display:flex;gap:6px'>" + [0, 10, 50, 100, 500].map(function (v) { return chip("s", v, v ? v : "yo‘q", v === stake); }).join("") + "</div>" +
          "<div style='text-align:center;margin:12px 0;font-size:14px;min-height:20px'>" + (stake ? "G‘olibga: <b style='color:#ffd54a'>" + Math.floor(stake * 1.8) + " 🪙</b> · durangda tanga qaytadi" : "Oddiy o‘yin, tangasiz") + "</div>" +
          "<button id='siGo' style='width:100%;border:0;border-radius:14px;padding:14px;font-size:16px;font-weight:800;color:#fff;background:" + (stake ? "linear-gradient(90deg,#f59e0b,#ea580c)" : "linear-gradient(90deg,#5b6cf0,#7c4dce)") + "'>" + (stake ? "💰 " + stake + " 🪙 tikib taklif yuborish" : "🎮 Taklif yuborish") + "</button>";
        bx.querySelector("#siX").onclick = function () { ov.remove(); };
        [].forEach.call(bx.querySelectorAll("[data-t]"), function (b) { b.onclick = function () { tc = b.getAttribute("data-t"); draw(); }; });
        [].forEach.call(bx.querySelectorAll("[data-s]"), function (b) { b.onclick = function () { stake = +b.getAttribute("data-s"); draw(); }; });
        bx.querySelector("#siGo").onclick = function () {
          try { localStorage.setItem("siTc", tc); } catch (e) {}
          window.__siAt = Date.now(); sendMsg({ type: "lbChallenge", toUid: uid, tc: tc, stake: stake, pos: "std", games: 1 });
          ov.remove(); toast(stake ? "💰 " + esc(name || "") + "ga " + stake + " 🪙 tikib taklif yuborildi (" + tc + ")" : "🎮 Taklif yuborildi (" + tc + ")", null, 3500);
        };
      }
      draw();
    };
    window.lbStakeRematch = function (rid) { sendMsg({ type: "lbStakeRematch", roomId: String(rid) }); };   // 🔁 2× tikish revansh
    window.lbEtude = function (id) { sendMsg({ type: "lbEtude", id: String(id) }); };   // ♔ etyudni King Kongga qarshi yechish
    window.lbEtOpen = function () { try { if (!inRoom && localStorage.getItem("etOpen") === "1") { localStorage.removeItem("etOpen"); setTimeout(function () { var se = document.createElement("script"); se.src = "/etudeview.js?v=1"; se.onload = function () { window.spEtudes(); }; document.head.appendChild(se); }, 300); } } catch (e) {} };
    try { if (!inRoom && localStorage.getItem("etOpen") === "1") { localStorage.removeItem("etOpen"); setTimeout(function () { var se = document.createElement("script"); se.src = "/etudeview.js?v=1"; se.onload = function () { window.spEtudes(); }; document.head.appendChild(se); }, 900); } } catch (e) {}
    window.__lbSend = function (m) { sendMsg(m); };
    window.__i100Send = function(m){if(ws&&ws.readyState===1&&ready){try{ws.send(JSON.stringify(m));return true;}catch(e){}}return false;};
    // 🟢 «Jonli stollar» uchun: faqat ulanish tayyor bo'lsa (navbatga yig'ilmaydi — keyingi so'rov baribir keladi)
    window.__lbLiveAsk = function () { if (ws && ws.readyState === 1 && ready) { try { ws.send('{"type":"roomLive"}'); } catch (e) {} } };
    function sendMsg(m) {
      if ((["lbTAnnList","lbTAnnSend","lbTInvite","lbSMAnnounce"].includes(m.type) || m.type==="lbSMAnnounceAll") && !S.me?.adm) return;
      var s = JSON.stringify(m);
      if (ws && ws.readyState === 1 && ready) ws.send(s); else outbox.push(s);
    }
    function connect() {
      var proto = location.protocol === "https:" ? "wss://" : "ws://";
      var socket, deadline = null;
      try { socket = new WebSocket(proto + location.host); ws = socket; }
      catch (e) { return setTimeout(connect, Math.min(10000, 1000 + 1500 * retry++)); }
      function clearDeadline() { if (deadline !== null) { clearTimeout(deadline); deadline = null; } }
      function disconnect() {
        if (ws !== socket) return;
        clearDeadline(); ws = null; ready = false; hasLobbyState = false; initialCounts = null;
        if (typeof window !== 'undefined' && window.spMgDisconnected) window.spMgDisconnected();
        if (typeof ugNotice !== 'undefined' && ugNotice) { ugNotice.remove(); ugNotice = null; }
        try { socket.close(); } catch (e) {}
        setTimeout(connect, Math.min(10000, 1000 + 1500 * retry++));
        refreshPresence();
      }
      function watch(ms) { clearDeadline(); deadline = setTimeout(disconnect, ms || 5000); }
      var receivedPresence = false;
      watch();
      socket.onopen = function () {
        if (ws !== socket) return;
        // An open transport is not yet a completed lobby handshake.
        if (inRoom) { clearDeadline(); retry = 0; } else watch();
        try {
          socket.send(JSON.stringify({ type: "lbHello", initData: initData, guestId: gid, name: myName, inRoom: inRoom, presenceV: 2, archV: 1 }));
          ready = true;
          while (outbox.length) { socket.send(outbox[0]); outbox.shift(); }
          if (typeof window !== "undefined" && window.pcReopen) window.pcReopen();   // 💬 qayta ulanganda ochiq chatni tiklash
        } catch (e) { disconnect(); }
      };
      socket.onmessage = function (ev) {
        if (ws !== socket) return;
        var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (typeof window !== "undefined" && window.spIz) window.spIz("z:" + m.type);
        if (m.type === "lbPresence" && !receivedPresence && deadline !== null) { receivedPresence = true; watch(20000); }
        if (m.type === "lbState") { clearDeadline(); retry = 0; }
        try { onMsg(m); } catch (e) { console.error("[lobby] message", m.type, e); }
      };
      socket.onclose = disconnect;
      socket.onerror = disconnect;
    }

    function onMsg(m) {
      if (m.type && m.type.charAt(0) === "p" && m.type.charAt(1) === "c") { if (m.type === "pcNew") { if (window.pcNew) window.pcNew(m); return; } if (window.pcOnMsg) window.pcOnMsg(m); return; }   // 💬 umumiy chat (pchatui.js)
      if (m.type === "spGuestExpired" && window.spGuestExpired) { window.spGuestExpired(); return; }
      if (m.type === "lbCal") { if (window.tcCalIn) window.tcCalIn(m); return; }
      if (m.type === "lbCalWho") { if (window.tcWhoIn) window.tcWhoIn(m); return; }   // 📅 turnir kalendari (tcal.js)
      if (m.type === "roomLive") { if (window.__lvLive) window.__lvLive(m); return; }   // 🟢 «Jonli stollar»
      if (m.type === "lbPresence") {
        if (!hasLobbyState) { initialCounts = m; if (Array.isArray(m.players)) plCache = { at: Date.now(), me: m.me, p: m.players }; refreshPresence(); }
      } else if (m.type === "lbState") {
        if (m.tArch) archT = m.tArch; if (archT) { var _liveIds = {}; (m.tournaments || []).forEach(function (x) { _liveIds[x.id] = 1; }); m.tournaments = (m.tournaments || []).concat(archT.filter(function (x) { return !_liveIds[x.id]; })); delete m.tArch; }   // 📦 tugagan turnirlar faqat o‘zgarganda keladi — saqlangani qo‘shiladi
        if (!m.clubs && S && S.clubs) m.clubs = S.clubs; if(!m.groupCups&&S&&S.groupCups)m.groupCups=S.groupCups; if(window.__tlArchive&&window.__tlArchive.epoch!==m.archiveEpoch)window.__tlArchive=null; if(window.__tlArchive){var ar=window.__tlArchive.items||[];m.tournaments=(m.tournaments||[]).concat(ar.filter(t=>!m.tournaments.some(x=>x.id===t.id)));}   // 👥 ro'yxat o'zgarmasa server qayta yubormaydi
        if(m.testSimuls)m.simuls=(m.simuls||[]).concat(m.testSimuls);
        (m.simuls||[]).forEach(x=>{x.private=(m.masterPrivate||{})[x.id]||{};});
        hasLobbyState = true; everState = true; initialCounts = null; S = m; savePlCache(); refreshPresence(); recoverRegional(m); syncMixPause(m); syncArenaEntry(m); if (m.now) window.__lbSkew = m.now - Date.now(); renderBadge(); if ($("tblOv")) renderTables(); if ($("freeTblOv")) renderFreeTables(false); if (panelOpen && !document.hidden && !$("rcFrameOv") && !$("mxOv")) renderAll(); renderIncoming(); syncUgNotice(); updateSimulBtn();
        if (linkTid && !inRoom && !$("rcFrameOv")) openLinked("t");
        if (linkSid && !inRoom) openLinked("s");
        if (m.appLink && !window.TG_APP_LINK) window.TG_APP_LINK = m.appLink;
        if (linkFid && !inRoom) { var _fid = linkFid; linkFid = ""; sendMsg({ type: "lbFriendJoin", id: _fid }); }
        if (!inRoom && !$('rcFrameOv')) {
          try { var qr = JSON.parse(sessionStorage.getItem('spQuickRetry') || 'null'); if (qr) { sessionStorage.removeItem('spQuickRetry'); if (Date.now()-qr.at < 60000) sendMsg({type:'lbQuickRetry',roomId:qr.roomId}); } } catch(e) {}
        }
        if (quickStart && !inRoom && !document.getElementById('rcFrameOv')) {
          var tcQuick=quickStart[1].replace('d','.')+'+'+quickStart[2];quickStart=null;
          if(!S.inQueue)sendMsg({type:'lbQuick',tc:tcQuick,pos:'std',games:1});
        }
      } else if(m.type==="lbClubFound"){if(window.__lbClubFound)window.__lbClubFound(m);
      } else if(m.type==="lbSMCreated"){var ff=$("lbTform");if(ff)ff.style.display="none";if($("lbTn"))$("lbTn").value="";if(window.lbMasterClearCover)window.lbMasterClearCover();toast(m.test?"🧪 Sinov boshlandi":"♛ Master-klass yaratildi",null,2500);if(m.test){smBackTab="t";smBackScroll=0;smSelected=String(m.sid);smHistory=false;curTab="s";openPanel();if(panel)panel.scrollTop=0;}
      } else if(m.type==="lbSMAdText"){var adEd=$("smEdit"),adIn=adEd&&adEd.querySelector('[name=adText]');if(adIn&&adEd.dataset.sid===String(m.sid)&&adIn.disabled){adIn.value=m.text;adIn.dataset.was=m.text;adIn.disabled=false;}
      } else if(m.type==="lbSMEdited"){var ed=$("smEdit");if(ed)ed.remove();toast("Master-klass yangilandi",null,2000);
      } else if(m.type==="lbSMChatState"){smChatRender(m);
      } else if(m.type==="lbSMReplay"){smReplay(m);
      } else if(m.type==="lbSMStats"){masterStatsData=m.data;if(panelOpen&&curTab==="s")renderSimuls();
      } else if(m.type==='lbTGame'){var req=window.__tvArchiveRequest;if(req&&(req.arena||String(window.__tvCur)===req.tid)&&m.tid===req.tid&&m.uid===req.uid&&(req.arena?m.ai===req.ai:m.round===req.round)){window.__tvArchiveRequest=null;if(m.game){var g=m.game;window.spBoardOpen({white:g.w,black:g.b,winner:g.win,start:g.o,first:g.f,moves:(g.m||[]).map(function(x){return {from:{r:x[0],c:x[1]},to:{r:x[2],c:x[3]},captures:(x[4]||[]).map(function(y){return {r:y[0],c:y[1]};})};})});}else toast(m.error||'Partiya arxivda topilmadi',null,3000);}
      } else if(m.type==='lbPairResult'){
        if(m.pairPrivate)S.pairPrivate=m.pairPrivate;
        if(window.spPairMsg)window.spPairMsg(m);else if(m.error)toast(esc(m.error),null,7000);
      } else if(m.type==='lbGroupsList'||m.type==='lbGroupsSaved'||m.type==='lbGroupsError'){if(window.__tlGroupsResponse)window.__tlGroupsResponse(m);
      } else if(m.type==='lbTHidden'){if(archT)archT=archT.filter(t=>String(t.id)!==String(m.tid));if(S){S.archiveEpoch=m.epoch;S.tournaments=(S.tournaments||[]).filter(t=>String(t.id)!==String(m.tid));}window.__tlArchive=null;if(window.__tlRefresh)window.__tlRefresh();if(String(window.__tvCur)===String(m.tid)&&window.tvClose)window.tvClose();toast('Turnir arxiv ro‘yxatidan olib tashlandi',null,3000);
      } else if(m.type==='lbTArchivePage'){if(S&&S.archiveEpoch!==m.epoch)return;window.__tlArchive=m;if(S){S.tournaments=(S.tournaments||[]).filter(t=>!m.items.some(x=>x.id===t.id)).concat(m.items);}if(window.__tlRefresh)window.__tlRefresh();
      } else if (m.type === "lbShareReady" || m.type === "lbShareFail") {
        var ps = pendingShare; pendingShare = null;
        if (ps) {
          clearTimeout(ps.timer);
          if (m.type === "lbShareReady") { try { tg.shareMessage(m.msgId); } catch (e) { ps.fb(); } }
          else if (m.why !== "admin") ps.fb();
        }
      } else if (m.type === "lbFriendLink") {
        shareLinkPlain("lbf_", "f", m.id, "♟ Keling, shashka o‘ynaymiz! — ShashkaPRO");
      } else if (m.type === "lbNeedPrem") { if (window.premGo) window.premGo();
      } else if (m.type === "lbGo") { try { var _so = document.getElementById("lbStakeOv"); if (_so) _so.remove(); } catch (e) {}
        if ($("freeTblOv")) $("freeTblOv").remove(); FT.form=false; FT.custom=false;
        onGo(m);
      } else if (m.type === "mmInviteGone") {   // taklif endi yo'q (boshqasi qabul qildi yoki bekor qilindi)
        var _gt = (window.__mmInvT || {})[m.code]; if (_gt && _gt.parentNode) _gt.parentNode.removeChild(_gt);
      } else if (m.type === "mmInviteIn") {   // 🧠 Xotira o'yiniga taklif
        var _mc = m.code; window.__mmInvT = window.__mmInvT || {};
        if (window.__mmInvT[_mc] && window.__mmInvT[_mc].parentNode) window.__mmInvT[_mc].parentNode.removeChild(window.__mmInvT[_mc]);
        window.__mmInvT[_mc] = toast((m.all ? "<b>" + esc(m.fromName) + "</b> <b>Xotira</b> o‘yini uchun raqib qidiryapti — birinchi qabul qilgan o‘ynaydi!" : "🧠 <b>" + esc(m.fromName) + "</b> sizni <b>Xotira</b> o‘yiniga taklif qilyapti") + (m.size ? " (" + esc(m.size.replace("x", "×")) + ")" : ""),
          [["▶ Qabul qilish", function () { var go = function () { window.spMemori({ join: _mc }); }; if (window.spMemori) go(); else { var sm = document.createElement("script"); sm.src = "/memori.js?v=9"; sm.onload = go; document.head.appendChild(sm); } }],
           ["Rad etish", function () { sendMsg({ type: "mmDecline", code: _mc, init: (tg && tg.initData) || "" }); }, "no"]], 30000);
      } else if (m.type === "lbTPlayer") { window.dispatchEvent(new CustomEvent("lbTPlayer", { detail: m }));
      } else if (m.type === "lbTAnnList") {
        if (S.me?.adm) window.dispatchEvent(new CustomEvent("lbTAnnList", { detail: m }));
      } else if (m.type === "lbRec") { if (window.tfRec) window.tfRec(m.list || []); if (window.spPairRec) window.spPairRec(m.list || []);
      } else if (m.type === "gmJoinIn") {   // 👥 guruh kartasi: do'st o'yiningizga qo'shildi — ilova ochiq bo'lsa o'yin o'zi ochiladi
        var _gid = "mx:" + m.g + ":" + m.code, _gb = !!(document.getElementById("mxOv") || document.getElementById("ugOv") || $("rcFrameOv") || inRoom), _gl = 3, _gt = 0;
        var _go = function () { clearInterval(_gt); if (window.mxOpen) window.mxOpen(_gid); };
        toast("<b>" + esc(m.name) + "</b> " + esc(m.gn || "") + (m.k === "host" ? " o‘yinida sizni kutyapti!" : " o‘yiningizga qo‘shildi!") + (_gb ? "" : "<br><span id=\"gmCd\">3</span> soniyadan so‘ng o‘yinga o‘tasiz…"), [["▶ O‘yinga kirish", _go]], _gb ? 30000 : 4000);
        if (!_gb) _gt = setInterval(function () { _gl--; var e = $("gmCd"); if (e) e.textContent = _gl; if (_gl <= 0) _go(); }, 1000);
      } else if (/^i100[A-Z]/.test(m.type)) { var _i100=window.sp100In||window.sp100Msg;if(_i100)_i100(m);
      } else if (/^mg[A-Z]/.test(m.type)) {   // 🎮 Mini o'yinlar markazi (mghub.js): navbat, chaqiruv, reyting — kerak bo'lsa skript yuklanadi
        var _mgQ = window.__mgQ = window.__mgQ || [];
        if (window.spMgMsg) { try { window.spMgMsg(m); } catch (e) {} }
        else if (m.type === "mgErr" && !_mgQ.loading) toast(esc(m.msg || "Xatolik"), null, 3500);
        else if (m.type === "mgInviteIn" || m.type === "mgGo" || _mgQ.loading) {
          _mgQ.push(m);
          if (!_mgQ.loading) { _mgQ.loading = 1; var _mgs = document.createElement("script"); _mgs.src = "/mghub.js?v=3"; _mgs.onload = function () { var q = window.__mgQ || []; window.__mgQ = []; q.forEach(function (x) { try { window.spMgMsg(x); } catch (e) {} }); }; document.head.appendChild(_mgs); }
        }
      } else if (m.type === "lbToast") {
        if ($("freeTblOv")) freeTableMessage(m.text);
        toast(esc(m.text), null, 7000);
      } else if (m.type === "error" && (panelOpen || $("freeTblOv") || $("taP") || Date.now() - (window.__siAt || 0) < 5000)) { if ($("taP") && window.__taJoinFail) window.__taJoinFail();
        if ($("freeTblOv")) freeTableMessage(m.message);
        toast("⚠️ " + esc(m.message), null, 5000);
      }
    }

    // A registered player can always find the running Arena from the lobby.
    function arenaEntryTarget(state, now) {
      if(!state||!state.me)return null;
      var uid=String(state.me.uid);
      return (state.tournaments||[]).find(function(t){
        return t.type==="arena"&&!t.mixArena&&(!t.game||t.game==="sh")&&t.status==="running"&&!t.ending&&
          (!t.endAt||t.endAt-now>=60000)&&(t.players||[]).some(function(p){
            return String(p.uid)===uid&&!p.withdrawn&&!p.busy;
          });
      })||null;
    }
    var arenaEntryNotice=Object.create(null);
    function syncArenaEntry(state) {
      if(EMB||inRoom)return;
      var t=arenaEntryTarget(state,Date.now()+(window.__lbSkew||0));
      var b=$("spArenaEntry");
      var hidden=!t||document.hidden||$("rcFrameOv")||$("mxOv")||
        (document.body.classList.contains("taOn")||($("tvP")&&$("tvP").classList.contains("on")))||
        (state&&state.inQueue);
      if(hidden){if(b){b.hidden=true;b.style.display="none";}return;}
      if(!b){
        b=document.createElement("button");b.id="spArenaEntry";b.type="button";
        b.style.cssText="position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 90px);z-index:9750;background:#7042c5;color:#fff;border:0;border-radius:12px;padding:10px 14px;box-shadow:0 3px 12px #0004;font:700 14px system-ui;text-align:center";
        document.body.appendChild(b);
      }
      b.hidden=false;b.style.display="block";b.textContent="🏆 Turnir zaliga kirish · "+String(t.name||"Arena");
      b.onclick=function(){
        if($("rcFrameOv")||$("mxOv"))return;
        if(window.tvOpen){window.tvOpen(t.id);b.hidden=true;b.style.display="none";}
        else {linkTid=t.id;openLinked("t");}
      };
      if(!arenaEntryNotice[t.id]){
        arenaEntryNotice[t.id]=true;
        toast("🏆 <b>"+esc(t.name||"Arena")+"</b><br>Raqib olish uchun turnir zaliga kiring.",[["Turnir zaliga kirish",function(){b.click();}]],10000);
      }
    }
    if(!EMB&&!inRoom)setInterval(function(){if(hasLobbyState)syncArenaEntry(S);},1000);
    function syncMixPause(state) {
      if (EMB || !state.me) return;
      var uid = String(state.me.uid), activePlayer;
      var tour = (state.tournaments || []).find(function (t) {
        if (!t.mixArena || t.status !== 'running' || t.ending) return false;
        activePlayer = (t.players || []).find(function (p) { return String(p.uid) === uid && p.busy; });
        return !!activePlayer;
      });
      var button = $('mixArenaPause');
      if (!tour) { if (button) button.remove(); return; }
      if (!button) {
        button = document.createElement('button'); button.id = 'mixArenaPause'; button.type = 'button';
        button.style.cssText = 'position:fixed;bottom:calc(6px + env(safe-area-inset-bottom));left:8px;z-index:2147483646;background:#302519;color:white;border:1px solid #897158;border-radius:10px;padding:8px';
        document.body.appendChild(button);
      }
      button.textContent = activePlayer.withdrawn ? '▶ Navbatga qaytish' : '⏸ Partiyadan keyin pauza';
      button.onclick = function () { sendMsg({type: activePlayer.withdrawn ? 'lbTJoin' : 'lbTLeave', tid: tour.id}); };
    }
    // The parent lobby owns navigation for all ordinary draughts arenas.
    // Ignore stale snapshots and callbacks from the previous board.
    var arenaLatest = Object.create(null), arenaClosed = '';
    function arenaCurrent(id, tid) {
      if (!id || !/^A.+G\d+$/.test(id) || id === arenaClosed) return false;
      var prev = arenaLatest[String(tid)];
      if (!prev || prev === id) return true;
      return Number(id.match(/G(\d+)$/)[1]) > Number(prev.match(/G(\d+)$/)[1]);
    }
    function regionalAssignment(state) {
      if (!state || !state.me) return null;
      var uid = String(state.me.uid);
      for (var tour of state.tournaments || []) {
        if (tour.type !== 'arena' || tour.status !== 'running' || tour.mixArena || (tour.game && tour.game !== 'sh')) continue;
        var board = (tour.boards || []).find(function(b) {
          return !b.done && !b.bb && arenaCurrent(String(b.roomId), tour.id) && (String(b.white) === uid || String(b.black) === uid);
        });
        if (board) return { id: String(board.roomId), tid: tour.id };
      }
      return null;
    }
    // Tezkor o'yin qulfi faqat o'sha o'yin oynasi haqiqatan ochiq bo'lsa ushlab turadi;
    // oyna yopilib qulf qolib ketsa, arena o'yinlari ochilmay qolardi (o'yinchi "kirmadi" deb pauzaga tushardi).
    function quickLive() {
      if (!quickAssignedRoom) return false;
      var ov = $('rcFrameOv');
      if ((ov && String(ov.dataset.room || '') === quickAssignedRoom) || curRoom === quickAssignedRoom) return true;
      quickAssignedRoom = '';
      return false;
    }
    function regionalGo(id, tid) {
      if (EMB || !id || quickLive()) return;
      id = String(id);
      tid = String(tid || (id.match(/^A(.+)G\d+$/) || [])[1] || '');
      if (!tid || !arenaCurrent(id, tid)) return;
      arenaLatest[tid] = id;
      regionalTarget = { id: id, tid: tid };
      var ov = $('rcFrameOv');
      var actual = ov ? String(ov.dataset.room || '') : curRoom;
      if (actual === id) return;
      try { sessionStorage.setItem('spOpenT', tid); } catch(e) {}
      go(id);
    }
    function recoverRegional(state) {
      if (EMB || quickLive()) return;
      regionalTarget = regionalAssignment(state);
      if (regionalTarget) regionalGo(regionalTarget.id, regionalTarget.tid);
    }
    function onGo(m) {
      if ((m.reason === "quick" || m.reason === "freeTable") && /^L[0-9a-f]{10}$/.test(String(m.roomId))) {
        if (EMB) return; // the parent receives the same assignment
        if (m.roomId === curRoom) return;
        if (inRoom && window.__rcLive && window.__rcLive()) return;
        quickAssignedRoom = String(m.roomId); regionalTarget = null;
        go(quickAssignedRoom, true); return;
      }
      if (m.reason === 'arena' && !m.mixArena && /^A.+G\d+$/.test(String(m.roomId))) {
        // The server checked both seats before confirming that the closed board is still active.
        if (m.resume && arenaClosed === m.roomId) arenaClosed = '';
        if (!EMB) regionalGo(m.roomId,m.tid);
        return;
      }
      if (m.roomId === curRoom) return;
      if (m.mixArena) {
        if (EMB) return;
        if (window.spMemoriClose) window.spMemoriClose();
        var previous = document.getElementById('mxOv');
        if (previous && previous.dataset.room !== m.roomId) previous.remove();
        if (/^mx:/.test(m.roomId) && $("rcFrameOv") && window.rcClose) window.rcClose();
        go(m.roomId);
        return;
      }
      if (!inRoom && $("rcFrameOv")) return;   // 🪟 o'yin oynasi ochiq: o'tishni oyna ichidagi zal boshqaradi
      if (m.reason === "series" && m.series) {
        var stx = "🔁 Seriya: " + m.series.game + "/" + m.series.total + "-o‘yin<br>" + esc(m.series.score) + "<br>Raqib: <b>" + esc(m.opponent) + "</b> (" + (m.color === "white" ? "oq" : "qora") + ")";
        var sleft = 3, st2;
        toast(stx + "<br><span id=\"lbCd\">" + sleft + "</span> soniyadan so‘ng o‘tasiz…", [["Hozir", function () { clearInterval(st2); go(m.roomId); }]], 4000);
        st2 = setInterval(function () {
          sleft--;
          var el2 = $("lbCd"); if (el2) el2.textContent = sleft;
          if (sleft <= 0) { clearInterval(st2); go(m.roomId); }
        }, 1000);
        return;
      }
      if (m.reason === "rematch") { go(m.roomId); return; }   // 🔁 revansh qabul qilindi — darhol yangi o'yin
      if (m.reason === "tournament" || m.reason === "arena") {
        var txt = "🏆 <b>" + esc(m.tname) + "</b> — " + (m.reason === "arena" ? "yangi o‘yin" : m.round + "-tur boshlandi") + ".<br>Raqib: <b>" + esc(m.opponent) + "</b> (" + (m.color === "white" ? "oq" : "qora") + ")";
        if (!inRoom) {
          var left = m.reason === "arena" ? 3 : 2, t;
          var box = toast(txt + "<br><span id=\"lbCd\">" + left + "</span> soniyadan so‘ng o‘tasiz…", [["Hozir", function () { clearInterval(t); go(m.roomId); }]], 7000);
          t = setInterval(function () {
            left--;
            var el = $("lbCd"); if (el) el.textContent = left;
            if (left <= 0) { clearInterval(t); go(m.roomId); }
          }, 1000);
        } else {
          if (m.reason === "arena") {
          try { if (window.__spArenaNext && window.__spArenaNext(m)) return; } catch (e) {}   // 🏟 o'yin oynasidagi «Keyingi raqib» paneli o'zi ko'rsatadi va o'tkazadi
          var aleft = 3, at;
          window.__spArenaStop = false;
          toast(txt + "<br><span id=\"lbCd\">" + aleft + "</span> soniyadan so‘ng o‘tasiz…", [["Hozir", function () { clearInterval(at); go(m.roomId); }]], 4000);
          at = setInterval(function () {
            if (window.__spArenaStop) { clearInterval(at); return; }
            aleft--;
            var ael = $("lbCd"); if (ael) ael.textContent = aleft;
            if (aleft <= 0) { clearInterval(at); go(m.roomId); }
          }, 1000);
        } else {
          // turnirning yangi turi: o‘yinchi oldingi (tugagan) o‘yin doskasida qolgan bo‘lsa ham avtomatik o‘tadi;
          // faqat hozir boshqa tugamagan o‘yin o‘ynayotgan bo‘lsa majburan chiqarilmaydi — tugma chiqadi
          var busy = false; try { busy = !!(window.__rcLive && window.__rcLive()); } catch (e) {}
          if (busy) toast(txt, [["▶ O‘yinga o‘tish", function () { go(m.roomId); }]], 30000);
          else {
            var tleft = 2, tt;
            toast(txt + "<br><span id=\"lbCd\">" + tleft + "</span> soniyadan so‘ng o‘tasiz…", [["Hozir", function () { clearInterval(tt); go(m.roomId); }]], 4000);
            tt = setInterval(function () {
              tleft--;
              var tel = $("lbCd"); if (tel) tel.textContent = tleft;
              if (tleft <= 0) { clearInterval(tt); go(m.roomId); }
            }, 1000);
          }
        }
        }
      } else {
        if (!inRoom) go(m.roomId);
        else toast("⚔️ " + esc(m.opponent) + " bilan o‘yin tayyor", [["▶ O‘tish", function () { go(m.roomId); }]], 30000);
      }
    }

    // ---------- UI ----------
    var css = document.createElement("style");
    css.textContent =
      "#lbBtn{position:fixed;right:12px;bottom:12px;z-index:9000;width:48px;height:48px;border-radius:50%;border:0;background:#2b7cff;color:#fff;font-size:22px;box-shadow:0 2px 10px rgba(0,0,0,.4);cursor:pointer}" +
      "#lbBadge{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;border-radius:9px;background:#e53935;color:#fff;font:700 11px/18px Arial;text-align:center;display:none}" +
      "#lbBack{position:fixed;left:10px;bottom:10px;z-index:9000;padding:8px 12px;border-radius:18px;background:#2b7cff;color:#fff;font:600 13px Arial;text-decoration:none;box-shadow:0 2px 10px rgba(0,0,0,.4)}" +
      "#lbPanel{position:fixed;left:0;right:0;top:0;bottom:64px;z-index:9500;background:#0b1017;color:#e9eef5;font:14px/1.4 Arial,sans-serif;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px calc(env(safe-area-inset-bottom,0px) + 40px);display:none}" +
      "#lbPanel h2{margin:0;font-size:18px}#lbPanel .row{display:flex;gap:8px;align-items:center;margin:8px 0;flex-wrap:wrap}" +
      "#lbPanel input,#lbPanel select{background:#151d29;color:#fff;border:1px solid #2a3647;border-radius:8px;padding:9px 10px;font-size:14px;min-width:0}" +
      "#lbPanel button{background:#2b7cff;color:#fff;border:0;border-radius:8px;padding:9px 12px;font-size:14px;cursor:pointer}" +
      "#lbPanel button.sec{background:#243246}#lbPanel button.red{background:#c62828}#lbPanel button.grn{background:#2e7d32}" +
      "#lbPanel .tabs{display:flex;gap:6px;margin:10px 0}#lbPanel .tabs button{flex:1;background:#151d29}#lbPanel .tabs button.on{background:#2b7cff}" +
      "#lbPanel .card{background:#111925;border:1px solid #223046;border-radius:10px;padding:10px;margin:8px 0}" +
      "#lbPanel .muted{color:#8da0b8;font-size:12px}#lbPanel .pl{display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid #1b2636}" +
      "#lbPanel table{width:100%;border-collapse:collapse;margin-top:6px}#lbPanel td,#lbPanel th{padding:4px 6px;text-align:left;border-bottom:1px solid #1b2636;font-size:13px}" +
      "#lbToasts{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:9800;display:flex;flex-direction:column;gap:8px;pointer-events:none}" +
      "#lbToasts .t{pointer-events:auto;background:#1c2a3d;color:#fff;border:1px solid #3a5478;border-radius:10px;padding:10px 12px;font:14px/1.4 Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.5)}" +
      "#lbToasts .t button{margin:8px 8px 0 0;background:#2b7cff;color:#fff;border:0;border-radius:8px;padding:8px 12px;font-size:14px}" +
      "#lbToasts .t button.no{background:#5b6b82}";
    document.head.appendChild(css);

    var toasts = document.createElement("div");
    toasts.id = "lbToasts";
    document.body.appendChild(toasts);

    function toast(html, buttons, ttl) {
      var d = document.createElement("div");
      d.className = "t";
      d.innerHTML = html;
      (buttons || []).forEach(function (b) {
        var bt = document.createElement("button");
        bt.textContent = b[0];
        if (b[2]) bt.className = b[2];
        bt.onclick = function () { b[1](); if (d.parentNode) d.parentNode.removeChild(d); };
        d.appendChild(bt);
      });
      toasts.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, ttl || 5000);
      return d;
    }

    // An open Ugolki search is an in-app offer, not a direct challenge.
    // Both the notice and the player row accept the same server-issued offer.
    var ugNotice = null, ugNotified = new Set(), ugNoticeAt = 0;
    function joinUg(id) {
      var row = (S.ugOffers || []).find(function (r) { return r.id === id; });
      if (!row || !hasLobbyState || inRoom || $("mxOv") || $("rcFrameOv")) return;
      sendMsg({type:"mgJoinQ", uid:row.uid, offer:row.id});
    }
    function syncUgNotice() {
      var rows = S.ugOffers || [];
      var active = new Set(rows.map(function (r) { return r.id; }));
      ugNotified.forEach(function (id) { if (!active.has(id)) ugNotified.delete(id); });
      if (ugNotice && !active.has(ugNotice.dataset.offer)) { ugNotice.remove(); ugNotice = null; }
      if (!rows.length || inRoom || document.hidden || $("mxOv") || $("rcFrameOv") || $("ugOv") || $("mgHub") || (window.nvK && window.nvK !== "pl")) return;
      if (Date.now() - ugNoticeAt < 15000) return;
      var row = rows.find(function (r) { return !ugNotified.has(r.id); });
      if (!row) return;
      ugNotified.add(row.id);
      var btn = $("lbPl") && $("lbPl").querySelector('[data-a="ugjoin"][data-id="'+row.id+'"]');
      if (btn && btn.offsetParent) {
        var box = btn.getBoundingClientRect();
        if (box.top >= 0 && box.bottom < window.innerHeight - 140) return;
      }
      ugNoticeAt = Date.now();
      ugNotice = toast("<b>" + esc(row.name) + "</b> · Ugolki " + esc(row.tc) + " uchun raqib qidirmoqda<br>",
        [["Qabul qilish", function () { joinUg(row.id); }], ["Yopish", function () {}, "no"]], 12000);
      ugNotice.dataset.offer = row.id;
    }

    // Takliflar: ko'rinishi window.spTk (shu fayl oxirida). Bu yerda faqat revansh so'rovi oyna bo'lib chiqadi — o'yin tugagan oynada ham; bekor bo'lsa yopiladi.
    var rmToast = {};
    function answerCh(id, yes) { sendMsg({ type: "lbRespond", id: id, accept: yes }); }
    function renderIncoming() {
      var L = S.incoming || [], ids = {};
      L.forEach(function (c) {
        ids[c.id] = 1; if (!c.rm || rmToast[c.id]) return;
        try { if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("success"); else if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
        rmToast[c.id] = toast("🔁 <b>" + esc(c.fromName) + "</b> revansh so‘rayapti" + (c.stake ? " — tikish 2 barobar!" : "") + " (" + esc(String(c.tc).split(" · ")[0]) + ")" + (c.stake ? "<br>💰 Tikish: <b>" + c.stake + " 🪙</b> · g‘olibga " + Math.floor(c.stake * 1.8) + " 🪙" : "") + "<br>", [
          ["Qabul", function () { answerCh(c.id, true); }], ["Rad etish", function () { answerCh(c.id, false); }, "no"]
        ], 55000);
      });
      Object.keys(rmToast).forEach(function (id) { if (!ids[id]) { rmToast[id].remove(); delete rmToast[id]; } });
      if (window.spTk) window.spTk.sync(L, toasts, answerCh, !!inRoom);
    }

    // tugmalar
    var btn;
    if (inRoom) {
      btn = document.createElement("a");
      btn.id = "lbBack";
      btn.href = location.pathname;
      btn.onclick = function (e) { if (EMB) { e.preventDefault(); window.rcClose(); } };
      btn.textContent = "🏟 Zal";
      document.body.appendChild(btn);
    } else {
      btn = document.createElement("button");
      btn.id = "lbBtn";
      btn.innerHTML = "🏟<span id=\"lbBadge\"></span>";
      btn.onclick = openPanel;
      document.body.appendChild(btn);
    }
    // ---------- 🔗 havolalar ----------
    var hl = { id: "", until: 0 };
    function applyHl() {
      if (!hl.id || Date.now() > hl.until) return;
      var e = $(hl.id);
      if (e) e.style.outline = "2px solid #2b7cff";
    }
    function openLinked(kind) {
      var id = kind === "t" ? linkTid : linkSid;
      if (kind === "t") linkTid = ""; else linkSid = ""; /*TVOPENLINK*/ if (kind === "t" && id) { var _tvi = 0, _tvt = setInterval(function () { if (window.tvOpen) { clearInterval(_tvt); if (!$("rcFrameOv")) window.tvOpen(id); } else if (++_tvi > 20) clearInterval(_tvt); }, 150); }
      if(kind==="s"){smRememberBack();smSelected=id;smHistory=false;}
      curTab = kind;
      openPanel();
      var list = kind === "t" ? S.tournaments : S.simuls;
      var found = (list || []).some(function (x) { return String(x.id) === id; });
      if (!found) { toast("⚠️ Bu " + (kind === "t" ? "turnir" : "sians") + " topilmadi yoki yopilgan", null, 5000); return; }
      hl.id = (kind === "t" ? "lbtc_" : "lbsc_") + id;
      hl.until = Date.now() + 4000;
      applyHl();
      var el = $(hl.id);
      if (el) { try { el.scrollIntoView({ block: "center" }); } catch (e) {} }
    }
    var pendingShare = null;
    function shareLink(prefix, qp, id, text, reg) {
      if (!S.me?.adm && prefix === 'lbs_' && (S.simuls||[]).some(x=>String(x.id)===String(id)&&x.master)) return;   // master-klass havolasi — admindan; turnirniki hammaga
      if (tg && tg.shareMessage && initData) {
        if (pendingShare) clearTimeout(pendingShare.timer);
        pendingShare = {
          fb: function () { shareLinkPlain(prefix, qp, id, text); },
          timer: setTimeout(function () { var p = pendingShare; pendingShare = null; if (p) p.fb(); }, 6000)
        };
        sendMsg({ type: "lbShare", kind: prefix === "lbt_" ? "t" : prefix === "cal_" ? "c" : "s", id: id, reg: reg ? 1 : undefined });
        return;
      }
      shareLinkPlain(prefix, qp, id, text);
    }
    // 🔗 turnir havolasi: hamma turnir ichida bir xil ko'rinish (arena, Swiss). Havolada kim chaqirgani ham bor (_r<id>)
    window.spTLink = {
      url: function (id) { var me = S.me && S.me.uid; return (window.TG_APP_LINK || "https://t.me/DraughtsPRObot/play").replace(/\/$/, "") + "?startapp=" + encodeURIComponent("lbt_" + id + (/^\d{3,15}$/.test(String(me || "")) ? "_r" + me : "")); },
      html: function (id) {
        if (!document.getElementById("spTLc")) { var s = document.createElement("style"); s.id = "spTLc"; s.textContent = ".spTL{display:flex;align-items:center;gap:6px;margin:8px 0}.spTL span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;opacity:.8}.spTL button{flex:none;border:0!important;border-radius:9px!important;min-height:40px;padding:8px 11px!important;margin:0!important;font-size:13px!important;font-weight:700;color:#fff!important;background:#3b3f78!important;box-shadow:none!important}.spTL button+button{background:#2e7d32!important}"; document.head.appendChild(s); }
        return '<div class="spTL"><span>' + esc(this.url(id).replace(/^https:\/\//, "")) + '</span><button type="button" data-tlc="' + esc(id) + '">Nusxa olish</button><button type="button" data-tls="' + esc(id) + '">Ulashish</button></div>';
      },
      copy: function (id) {
        var u = this.url(id), ok = function () { toast("Havola nusxalandi", null, 2500); };
        var old = function () { try { var a = document.createElement("textarea"); a.value = u; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); var r = document.execCommand("copy"); a.remove(); if (r) return ok(); } catch (e) {} prompt("Havola:", u); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, old); else old();
      },
      share: function (id) { var t = (S.tournaments || []).concat((window.__tlArchive && window.__tlArchive.items) || []).filter(function (x) { return String(x.id) === String(id); })[0]; shareLink("lbt_", "t", id, "🏆 " + ((t && t.name) || "Turnir") + " — ShashkaPRO"); }
    };
    document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-tlc],[data-tls]"); if (!b) return; e.preventDefault(); e.stopPropagation(); if (b.hasAttribute("data-tlc")) window.spTLink.copy(b.getAttribute("data-tlc")); else window.spTLink.share(b.getAttribute("data-tls")); }, true);
    window.lbShareCal = function (id, text, reg) { shareLink("cal_", "c", id, text, reg); };   // kalendar (tcal.js)
    function shareLinkPlain(prefix, qp, id, text) {
      if (!S.me?.adm && prefix === 'lbs_' && (S.simuls||[]).some(x=>String(x.id)===String(id)&&x.master)) return;   // master-klass havolasi — admindan; turnirniki hammaga
      var base = window.TG_APP_LINK || ""; // masalan: "https://t.me/BOT_USERNAME/APP_NAME"
      var url = base
        ? base + "?startapp=" + encodeURIComponent(prefix + id)
        : location.origin + location.pathname + "?" + qp + "=" + encodeURIComponent(id);
      if (base && tg && tg.openTelegramLink) {
        tg.openTelegramLink("https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(text));
        return;
      }
      if (navigator.share) { navigator.share({ title: "ShashkaPRO", text: text, url: url }).catch(function () {}); return; }
      var done = function () { toast("🔗 Havola nusxalandi", null, 2500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { prompt("Havola:", url); });
      else prompt("Havola:", url);
    }

    function renderBadge() {
      var b = $("lbBadge"); if (!b) return;
      var n = (S.incoming || []).length;
      b.style.display = n ? "block" : "none";
      b.textContent = n;
    }

    var panel = null,smBackTab="t",smBackScroll=0;
    function smPageMode(on){
      if(on)smBoardCss();
      document.body.classList.toggle("smPage",!!on);
      if(panel)panel.classList.toggle("smPagePanel",!!on);
      if(on)window.nvK="s";
      if(!on&&curTab==="pl"){var hero=$("hzHero");if(hero)hero.style.removeProperty("display");}
    }
    function smRememberBack(){
      if(curTab!=="s"){smBackTab=curTab==="pl"?"pl":"t";smBackScroll=panel?panel.scrollTop:0;}
    }
    function smReturn(){
      var back=smBackTab==="pl"?"pl":"t",scroll=smBackScroll;
      smChatClose();smSelected="";smHistory=false;smAutoRequest=null;smPageMode(false);
      var nav=$("nvBar"),btn=nav&&nav.querySelector('button[data-k="'+back+'"]');
      if(btn)btn.click();else if(window.lbNav)window.lbNav.open(back);
      if(panel)panel.scrollTop=scroll||0;
    }
    function openPanel() {
      if (!panel) buildPanel();
      panel.style.display = "block";
      panelOpen = true;
      renderAll();
      if (curTab === "pl" && window.spBuildHome) window.spBuildHome();
      if (curTab === "pl" && window.spDrawHome) window.spDrawHome();
    }
    function closePanel() { panel.style.display = "none"; panelOpen = false; smPageMode(false);updateSimulBtn(); }
    window.__lb = { get S() { return S; }, send: function (m) { sendMsg(m); },
      arenaHall: function (tid, enabled, epoch) {
        if (EMB || !ready || !ws || ws.readyState !== 1) return false;
        try { ws.send(JSON.stringify({type:"lbArenaHall",tid:String(tid),ready:!!enabled,epoch:Number(epoch)||0})); return true; } catch(e) { return false; }
      },
      arenaChatSend: function(m) {
        if(!m||!["lbTChat","lbTChatReport"].includes(m.type)||!ready||!ws||ws.readyState!==1)return false;
        try{ws.send(JSON.stringify(m));return true;}catch(e){return false;}
      },
      arenaPause: function (tid) {
        if (!ready || !ws || ws.readyState !== 1) return false;
        try { ws.send(JSON.stringify({type:"lbTLeave",tid:String(tid)})); return true; } catch(e) { return false; }
      },
      go: function (id) { if (typeof go === "function") go(id); } };
    window.lbNav = { open: function (tab) { if(tab==="s")smRememberBack();curTab = tab; openPanel(); }, close: function () { if (panel) closePanel(); } };

    function buildPanel() {
      panel = document.createElement("div");
      panel.id = "lbPanel";
      var nameRow = initData ? "" :
        "<div class=\"row\"><input id=\"lbNm\" maxlength=\"20\" placeholder=\"Ismingiz\" style=\"flex:1\" value=\"" + esc(myName) + "\"><button id=\"lbNmSave\" class=\"sec\">Saqlash</button></div>";
      var tcOpts = TCS.map(function (t) { return "<option value=\"" + t + "\"" + (t === "5+3" ? " selected" : "") + ">" + t + "</option>"; }).join("");
      panel.innerHTML =
        "<div class=\"row\" style=\"justify-content:space-between\"><h2>🏟 O‘yinchilar zali</h2><span><button id=\"lbSnd\" class=\"sec\">🔊</button> <button id=\"lbClose\" class=\"sec\">✕</button></span></div>" +
        nameRow +
        "<div class=\"lbcards\">" +
        "<div class=\"lbc lbc1\" onclick=\"lbFriend()\"><b>Do‘st bilan o‘ynash</b><small>Havola yuboring — do‘stingiz bossa, o‘yin boshlanadi</small></div>" +
        "<div class=\"lbc lbc3\"><div class=\"lbmain\" onclick=\"document.getElementById('lbQuick').click()\"><b>🔀 Tasodifiy o‘yin</b><small>Tasodifiy o‘yinchi bilan o‘ynash</small></div>" +
        "<div class=\"lbplay\" onclick=\"document.getElementById('lbQuick').click()\">▶</div>" +
        "<div class=\"lbgear\" onclick=\"var e=document.getElementById('lbSet');e.style.display=e.style.display==='none'?'block':'none'\">⚙️</div></div></div>" +
        "<div id=\"lbSet\" style=\"display:none\">" +
        "<div class=\"row\"><span class=\"muted\">Vaqt:</span><select id=\"lbTc\">" + tcOpts + "</select><button id=\"lbQuick\" style=\"flex:1\">⚡ Tezkor o‘yin</button></div>" +
        "<div class=\"row\"><span class=\"muted\">Pozitsiya:</span><select id=\"lbPos\"><option value=\"std\">Standart</option><option value=\"idf\">IDF 780</option><option value=\"chk\">Checkers</option></select>" +
        "<select id=\"lbGm\" style=\"flex:1\"><option value=\"1\">1 o‘yin</option><option value=\"2\">1 match (2 o‘yin)</option><option value=\"4\">2 match (4 o‘yin)</option></select></div>" +
        "</div>" +
        "<div class=\"tabs\"><button id=\"lbTabPl\">🌐 Online o‘yinchilar</button><button id=\"lbTabT\" style=\"display:none\">🏆 Turnirlar</button><button id=\"lbTabS\" style=\"display:none\">🎭 Sians</button></div>" +
        "<div id=\"lbPl\"></div>" +
        "<div id=\"lbS\" style=\"display:none\">" +
        "<div id=\"lbLegacySimul\" class=\"card\" style=\"display:none\"><div class=\"row\"><input id=\"lbSn\" maxlength=\"30\" placeholder=\"Sians nomi\" style=\"flex:1\"><button id=\"lbSCreate\">➕ Ochish</button></div>" +
        "<div class=\"row\"><select id=\"lbSm\"><option value=\"5\">5 kishi</option><option value=\"10\" selected>10 kishi</option><option value=\"15\">15 kishi</option><option value=\"20\">20 kishi</option><option value=\"25\">25 kishi</option><option value=\"30\">30 kishi</option><option value=\"40\">40 kishi</option><option value=\"50\">50 kishi</option></select>" +
        "<select id=\"lbSb\"><option value=\"0\">Qo‘shimcha vaqt yo‘q</option><option value=\"1\">Mezbonga +1 daq</option><option value=\"2\">Mezbonga +2 daq</option><option value=\"3\" selected>Mezbonga +3 daq</option><option value=\"5\">Mezbonga +5 daq</option><option value=\"10\">Mezbonga +10 daq</option><option value=\"15\">Mezbonga +15 daq</option><option value=\"20\">Mezbonga +20 daq</option><option value=\"30\">Mezbonga +30 daq</option><option value=\"60\">Mezbonga +60 daq</option></select></div>" +
        "<div class=\"row\"><select id=\"lbSc\"><option value=\"alt\">Ranglar navbat bilan</option><option value=\"w\">Mezbon oq</option><option value=\"b\">Mezbon qora</option></select>" +
        "<select id=\"lbSp\"><option value=\"std\">Standart</option><option value=\"idf\">IDF 780</option></select></div>" +
        "<div class=\"muted\">Simul: siz bir vaqtning o‘zida ko‘p o‘yinchi bilan o‘ynaysiz. Vaqt rejimi yuqoridagi tanlovdan olinadi; mezbonga har taxtada qo‘shimcha vaqt beriladi.</div></div>" +
        "<div id=\"lbSs\"></div></div>" +
        "<div id=\"lbT\" style=\"display:none\">" +
        "<div class=\"card\"><div class=\"row\"><input id=\"lbTn\" maxlength=\"30\" placeholder=\"Turnir nomi\" style=\"flex:1\"><button id=\"lbTCreate\">➕ Ochish</button><button class=\"sec\" onclick=\"lbTPlus()\" title=\"Yopish\">✕</button></div>" +
        "<div class=\"row\"><select id=\"lbTk\"><option value=\"arena\">⚔️ Arena</option><option value=\"swiss\">Swiss</option></select>" +
        "<select id=\"lbTdur\">" + [10, 20, 25, 30, 40, 45, 50, 60, 70, 80, 90, 100, 120].map(function (x) { return "<option value=\"" + x + "\"" + (x === 30 ? " selected" : "") + ">" + x + " daq</option>"; }).join("") + "</select>" +
        "<select id=\"lbTin\" style=\"display:none\"><option value=\"0\">hozir</option><option value=\"2\">2 daq</option><option value=\"5\" selected>5 daq</option><option value=\"10\">10 daq</option><option value=\"30\">30 daq</option></select>" +
        "<select id=\"lbTp\"><option value=\"std\">Standart</option><option value=\"idf\">IDF 780</option><option value=\"chk\">Checkers</option></select></div>" +
"<div class=\"row\" style=\"display:none\"><span class=\"muted\">Vaqt:</span><select id=\"lbTtc\">" + tcOpts + "</select></div>" +
"<div class=\"row\"><span class=\"muted\">Boshlang‘ich vaqt</span><select id=\"lbTtb\">" + [["0.25", "¼"], ["0.5", "½"], ["0.75", "¾"], ["1", "1"], ["1.5", "1½"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["7", "7"], ["10", "10"], ["15", "15"], ["20", "20"], ["30", "30"]].map(function (x) { return "<option value=\"" + x[0] + "\"" + (x[0] === "5" ? " selected" : "") + ">" + x[1] + " daq</option>"; }).join("") + "</select></div>" +
"<div class=\"row\"><span class=\"muted\">Har yurishga qo‘shimcha</span><select id=\"lbTti\">" + [0, 1, 2, 3, 4, 5, 7, 10, 15].map(function (x) { return "<option value=\"" + x + "\"" + (x === 3 ? " selected" : "") + ">" + x + " s</option>"; }).join("") + "</select></div>" +
"<div id=\"lbTtcI\" class=\"muted\" style=\"font-size:13px;margin:-2px 0 4px\"></div>" +
"<div class=\"row\" id=\"lbTflagr\"><span class=\"muted\">Bayroq</span><select id=\"lbTflag\"><option value=\"0\">Oddiy</option><option value=\"1\">🏳️ Bayroqli (viloyatlar)</option></select></div>" +
"<div class=\"row\" id=\"lbTbzr\"><label><input type=\"checkbox\" id=\"lbTbz\" checked> ⚡ Berserk yoqilgan</label></div>" +
        "<div class=\"row\"><span class=\"muted\">Reyting</span><select id=\"lbTrated\"><option value=\"1\">⭐ Reytingli</option><option value=\"0\">🤝 Reytingsiz</option></select></div>" +
        "<div class=\"row\"><span class=\"muted\">Chat</span><select id=\"lbTchat\"><option value=\"1\">💬 Chatli</option><option value=\"0\">🔇 Chatsiz</option></select></div>" +
      "<details id='lbTbotr' style='margin:6px 0'><summary>🤖 Botlar (faqat admin)</summary><label style='display:block;padding:4px 0'><input type='checkbox' onchange=\"var c=this.checked;[].forEach.call(this.closest('details').getElementsByClassName('lbTbot'),function(x){x.checked=c})\"> Hammasi</label><label style='display:block;padding:4px 0'><input type='checkbox' class='lbTbot' value='bot_easy'> Shogird</label><label style='display:block;padding:4px 0'><input type='checkbox' class='lbTbot' value='bot_mid'> Jangchi</label><label style='display:block;padding:4px 0'><input type='checkbox' class='lbTbot' value='bot'> Yo‘lbars</label><label style='display:block;padding:4px 0'><input type='checkbox' class='lbTbot' value='bot_pro'> Arslon</label><label style='display:block;padding:4px 0'><input type='checkbox' class='lbTbot' value='bot_gm'> Sulton</label><label style='display:block;padding:4px 0'><input type='checkbox' class='lbTbot' value='bot_champ'> Legend</label><label style='display:block;padding:4px 0'><input type='checkbox' class='lbTbot' value='bot_monster'> Monster</label><label style='display:block;padding:4px 0'><input type='checkbox' class='lbTbot' value='bot_terminator'> Terminator</label><label style='display:block;padding:4px 0'><input type='checkbox' class='lbTbot' value='bot_kingkong'> 🦍 King Kong</label><label style='display:block;padding:4px 0'><input type='checkbox' class='lbTbot' value='bot_dragon'> 🐉 Dragon</label></details>" +
"<div class=\"row\" id=\"lbTmgr\"><select id=\"lbTmg\" style=\"flex:1\"><option value=\"0\">✅ Sharti yo‘q — hamma qatnasha oladi</option><option value=\"5\">Kamida 5 ta reytingli o‘yin</option><option value=\"10\">Kamida 10 ta reytingli o‘yin</option><option value=\"20\">Kamida 20 ta reytingli o‘yin</option><option value=\"50\">Kamida 50 ta reytingli o‘yin</option></select></div>" +
"<div class=\"row\"><span class=\"muted\">🪙 Mukofot:</span><input id=\"lbTpz\" type=\"number\" min=\"100\" value=\"100\" style=\"flex:1;min-width:0\"></div>" +
"<div class=\"row\"><span class=\"muted\">🏅 Mukofot oladigan o‘rinlar:</span><select id=\"lbTpl\"><option value=\"3\">3</option><option value=\"4\">4</option><option value=\"5\">5</option><option value=\"6\">6</option><option value=\"7\">7</option><option value=\"8\">8</option><option value=\"9\">9</option><option value=\"10\">10</option></select></div>" +
"<div id=\"lbTpzc\" class=\"muted\" style=\"font-size:12px\"></div>" +
        "<div class=\"row\"><span class=\"muted\">📅 Aniq sana va vaqt:</span><input id=\"lbTat\" type=\"datetime-local\" style=\"flex:1;min-width:0\"><button id=\"lbTatX\" type=\"button\" class=\"sec\">✕</button></div>" +
        "<div class=\"row\" id=\"lbSw\" style=\"display:none\"><span class=\"muted\">Turlar:</span><select id=\"lbTr\">" +
        "<option value=\"3\">3</option><option value=\"4\">4</option><option value=\"5\" selected>5</option><option value=\"6\">6</option><option value=\"7\">7</option><option value=\"8\">8</option><option value=\"9\">9</option><option value=\"10\">10</option><option value=\"11\">11</option></select>" +
        "<span class=\"muted\">Tanaffus:</span><select id=\"lbTiv\"><option value=\"10\">10 s</option><option value=\"20\" selected>20 s</option><option value=\"60\">1 daq</option><option value=\"120\">2 daq</option><option value=\"300\">5 daq</option></select>" +
        "<select id=\"lbTsin\"><option value=\"5\">5 daqiqadan keyin</option><option value=\"10\">10 daqiqadan keyin</option><option value=\"30\" selected>30 daqiqadan keyin</option><option value=\"60\">1 soatdan keyin</option></select></div>" +
        "<div id=\"lbTinfo\" class=\"muted\">Arena: belgilangan vaqt to‘xtovsiz o‘ynaladi (g‘alaba 2, durang 1, ketma-ket 2 g‘alabadan so‘ng olov ×2, berserk +1). Swiss: kamida 3 o‘yinchi.</div></div>" +
        "<div id=\"lbTs\"></div></div>";
      document.body.appendChild(panel);

      $("lbClose").onclick = closePanel;
      $("lbSCreate").onclick = function () {
        sendMsg({type:"lbSCreate",name:$("lbSn").value,tc:$("lbTc").value,max:Number($("lbSm").value),bonus:Number($("lbSb").value),color:$("lbSc").value,pos:$("lbSp").value});
        $("lbSn").value = "";
      };
      $("lbSnd").onclick = function () { if (window.SPSound) window.SPSound.openSettings(); };
      $("lbTabPl").onclick = function () { curTab = "pl"; renderAll(); };
      $("lbTabT").onclick = function () { curTab = "t"; renderAll(); };
      $("lbTabS").onclick = function () { curTab = "s"; renderAll(); };
      $("lbQuick").onclick = function () {
        if (S.inQueue) sendMsg({ type: "lbQuickCancel" });
        else sendMsg({ type: "lbQuick", tc: $("lbTc").value, pos: $("lbPos").value, games: Number($("lbGm").value) });
      };
      $("lbTk").onchange = function () {
        var a = this.value === "arena";
        $("lbTdur").style.display = a ? "" : "none";
        $("lbTin").style.display = "none";
        $("lbSw").style.display = this.value === "swiss" ? "" : "none";
        var K = this.value, I = $("lbTinfo"); if (I) I.textContent = K === "swiss" ? "Swiss: kamida 3 o‘yinchi. 2/1/0 ochko. Ixtiyoriy Berserk: vaqt yarmi, qo‘shimcha vaqt yo‘q, kamida 7 yurishdan keyingi g‘alabaga +1." : "Arena: belgilangan vaqt to‘xtovsiz o‘ynaladi (g‘alaba 2, durang 1, ketma-ket 2 g‘alabadan so‘ng olov ×2, berserk +1).";
        { var br = $("lbTbzr"), bz = $("lbTbz"); if (br) br.style.display = (K === "arena" || K === "swiss") ? "" : "none"; if (bz && bz.dataset.kind !== K) { bz.checked = K === "arena"; bz.dataset.kind = K; } } { var bo = $("lbTbotr"); if (bo) bo.style.display = K === "arena" ? "" : "none"; } { var mr = $("lbTmgr"); if (mr) mr.style.display = K === "arena" ? "" : "none"; }
      };
      $("lbTk").onchange();
      var PZT = { 3: [50,30,20], 4: [40,28,20,12], 5: [35,25,18,13,9], 6: [30,22,17,13,10,8], 7: [28,20,15,12,10,8,7], 8: [26,19,15,12,10,8,5,5], 9: [24,18,14,11,10,8,6,5,4], 10: [22,17,13,11,9,8,7,5,4,4] };
      var _pzc = function () {
        var v = Math.floor(Number($("lbTpz").value) || 0), n = Number($("lbTpl").value) || 3, e = $("lbTpzc"); if (!e) return;
        if (v < 100) { e.textContent = "Kamida 100 🪙 (admin uchun cheklov yo‘q)"; return; }
        var M = ["🥇", "🥈", "🥉"], t = PZT[n] || PZT[3];
        e.textContent = t.map(function (p, i) { return (M[i] || (i + 1) + ".") + " " + Math.floor(v * p / 100); }).join(" · ") + " 🪙 — yaratilganda yechiladi: " + v;
      };
      $("lbTpz").oninput = _pzc; $("lbTpl").onchange = _pzc; _pzc();
      (function () { var _f0 = $("lbTform"); if (_f0) _f0.style.display = "none"; })();
      $("lbTCreate").onclick = function () {
        if($("lbTk").value==="master"){if(window.lbMasterCreate)window.lbMasterCreate();return;}
        if(window.__tfTimeOK&&!window.__tfTimeOK()){toast('Vaqt noto‘g‘ri: 0–180 daqiqa, 0–60 soniya',null,3000);return;}
        var _okc = window.lbAtOk(); _okc && sendMsg(Object.assign({ type: "lbTCreate", startAt: window.lbAt(), clubIds: lbClubIds(), kind: $("lbTk").value, pos: $("lbTp").value, duration: Number($("lbTdur").value), startIn: Number($($("lbTk").value === "arena" ? "lbTin" : "lbTsin").value), rounds: Number($("lbTr").value), interval: Number($("lbTiv").value), name: $("lbTn").value, tc: (window.__tfTc ? window.__tfTc() : $("lbTtc").value), berserk: $("lbTbz").checked, rated: !($("lbTrated") && $("lbTrated").value === "0"), chat: !($("lbTchat") && $("lbTchat").value === "0"), botIds: [].map.call(document.getElementsByClassName("lbTbot"), function (x) { return x.checked ? x.value : null; }).filter(Boolean), prize: Number($("lbTpz").value)||0, places: Number($("lbTpl").value)||3, minGames: $("lbTmg") ? Number($("lbTmg").value) || 0 : 0 }, window.__tfx ? window.__tfx() : {}));
        $("lbTn").value = ""; if (_okc) { var _tf = $("lbTform"); if (_tf) _tf.style.display = "none"; } try { var _d = $("lbTclD"); if (_d) _d.open = false; var _cb = document.querySelectorAll("#lbTclD input[type=checkbox]"); for (var _i = 0; _i < _cb.length; _i++) _cb[_i].checked = false; } catch (e) {}
      };
      if (!initData) {
        $("lbNmSave").onclick = function () {
          var v = $("lbNm").value.trim().slice(0, 20);
          if (!v) return;
          myName = v;
          try { localStorage.setItem("lbName", v); } catch (e) {}
          sendMsg({ type: "lbName", name: v });
          toast("Ism saqlandi", null, 1500);
        };
      }
      panel.addEventListener("error",function(e){var img=e.target;if(img&&img.matches&&img.matches("img.smCover")){var fallback=document.createElement("span");fallback.className="smCover smCoverFallback";fallback.textContent="♛";img.replaceWith(fallback);}},true);
      panel.addEventListener("click", function (e) {
        var t = e.target; if (!t || !t.getAttribute) return;
        var mb=t.closest&&t.closest(".smBoardCard[data-a]");if(mb)t=mb;
        var cb=t.closest&&t.closest(".smChatBtn[data-a]");if(cb)t=cb;
        // Resolve taps on the SVG/path inside Master-class approval buttons.
        var sb=t.closest&&t.closest('button[data-a="smdecide"]');if(sb)t=sb;
        var act = t.getAttribute("data-a"), id = t.getAttribute("data-id");
        if (!act) return;
        if (act === "ugjoin") { joinUg(id); return; }
        if (act === "ch" && !/^bot/.test(id) && window.nvUgInvite) {
          var person = (S.players || []).concat(S.friends || []).find(function (x) { return String(x.uid) === id; });
          if (window.nvUgInvite(id, person && person.name, function (msg) { toast(esc(msg), null, 3500); })) return;
        }
        if (act === "stk") { var _r2 = t.closest(".lbp"), _n2 = _r2 && _r2.querySelector(".lbinf b"); window.lbStakeInvite(id, _n2 ? _n2.textContent.replace(/\s+/g, " ").trim() : "", 50); return; }
        if (act === "ch" && botPrem(id)) return;
        if (act === "ch" && /^bot/.test(id) && !window.__botTc && window.spBotSetup) { var _row = t.closest(".lbp"), _nm = _row && _row.querySelector(".lbinf b"); window.spBotSetup({ uid: id, name: _nm ? _nm.textContent.replace(/\s+/g, " ").trim() : id }); }
        else if (act === "ch") { var _bt = /^bot/.test(id) && window.__botTc ? window.__botTc : null; sendMsg({ type: "lbChallenge", toUid: id, tc: _bt || window.__nvTc || $("lbTc").value, color: _bt ? (window.__botColor || "white") : undefined, pos: _bt && window.__botPos ? window.__botPos : (window.__nvPos || $("lbPos").value), games: _bt ? 1 : Number($("lbGm").value) }); window.__botTc = null; } else if (act === "cx") sendMsg({ type: "lbCancelTo", toUid: id });
        else if (act === "tj") sendMsg({ type: "lbTJoin", tid: id });
        else if (act === "tl") sendMsg({ type: "lbTLeave", tid: id });
        else if (act === "ts") sendMsg({ type: "lbTStart", tid: id });
        else if (act === "tc") { if (confirm("Turnir bekor qilinsinmi? E\u2019lon kanal va guruhlardan o\u2018chiriladi.")) sendMsg({ type: "lbTCancel", tid: id }); }
        else if (act === "go") go(id);
        else if (act === "acc") sendMsg({ type: "lbRespond", id: id, accept: true });
        else if (act === "tkmore") { window.spTk.toggle(); renderPlayers(); }
        else if (act === "rej") { if (window.spTk) window.spTk.mute(id); answerCh(id, false); renderPlayers(); }
        else if (act === "tlink") shareLink("lbt_", "t", id, "🏆 " + (t.getAttribute("data-n") || "Turnir") + " turniriga qo‘shiling — ShashkaPRO");
        else if (act === "slink") {var sm=(S.simuls||[]).find(x=>String(x.id)===String(id));var txt=sm&&sm.master?'♛ MASTER-KLASS · '+sm.name+'\nMezbon: '+(sm.hostTc||sm.tc)+' · Ishtirokchi: '+sm.tc+'\nJoylar: '+sm.max+' · G‘alaba: '+sm.winReward+' · Durrang: '+sm.drawReward+' tanga':'🎭 '+(t.getAttribute("data-n")||"Sians")+' siansiga qo‘shiling — ShashkaPRO';shareLink("lbs_","s",id,txt);}
        else if(act==="smchat"){smChatOpen(id);}
        else if(act==="smreview"){if(confirm(t.getAttribute("data-ok")==="1"?"Mukofotni tasdiqlaysizmi?":"Mukofotni rad etasizmi?")){sendMsg({type:"lbSMReview",sid:id,roomId:t.getAttribute("data-room"),approve:t.getAttribute("data-ok")==="1"});sendMsg({type:"lbSMStats",period:masterPeriod});}}
        else if(act==="smview"){smListMode[id]=smListMode[id]==="table"?"boards":"table";renderSimuls();}
        else if(act==="smtab"){smListMode[id]=t.getAttribute("data-tab");renderSimuls();}
        else if(act==="smopen"){smSelected=id;smHistory=false;renderSimuls();}
        else if(act==="smback"){smReturn();}
        else if(act==="smhistory"){smHistory=!smHistory;smSelected="";renderSimuls();}
        else if(act==="smreplay"){sendMsg({type:"lbSMReplay",sid:t.getAttribute("data-sid"),roomId:id});}
        else if(act==="smstop"){if(confirm("Barcha sinov doskalari to‘xtatilsinmi?"))sendMsg({type:"lbSMStop",sid:id});}
        else if(act==="smdecide")sendMsg({type:"lbSMDecision",sid:id,uid:t.getAttribute("data-u"),accept:t.getAttribute("data-ok")==="1"});
        else if(act==="smready")sendMsg({type:"lbSMReady",sid:id,ready:t.getAttribute("data-ok")==="1"});
        else if(act==="smremind")sendMsg({type:"lbSMRemind",sid:id,on:t.getAttribute("data-ok")==="1"});
        else if(act==="smpause"){if(confirm(t.getAttribute("data-ok")==="1"?"Barcha doskalar pauzaga qo‘yilsinmi?":"O‘yin davom ettirilsinmi?"))sendMsg({type:"lbSMPause",sid:id,pause:t.getAttribute("data-ok")==="1"});}
        else if(act==="smannounce" && S.me?.adm){if(confirm("Guruhlarga master-klass e’loni yuborilsinmi?"))sendMsg({type:"lbSMAnnounce",sid:id});}
        else if(act==="smannall" && S.me?.adm){if(confirm("E’lon barcha bot a’zolariga shaxsiy xabar bo‘lib boradi. Har bir master-klass uchun bir marta. Yuborilsinmi?"))sendMsg({type:"lbSMAnnounceAll",sid:id});}
        else if(act==="smedit")smEditForm((S.simuls||[]).find(x=>x.id===id));
        else if (act === "sj") sendMsg({ type: "lbSJoin", sid: id });
        else if (act === "sl") sendMsg({ type: "lbSLeave", sid: id });
        else if (act === "ss") sendMsg({ type: "lbSStart", sid: id });
        else if (act === "sc") {if(confirm("Master-klass bekor qilinsinmi?"))sendMsg({ type: "lbSCancel", sid: id });}
        else if (act === "sk") {var _kn=t.getAttribute("data-n")||"Ishtirokchi";if(confirm(_kn+" ro‘yxatdan chiqarilsinmi?"))sendMsg({ type: "lbSKick", sid: id, uid: t.getAttribute("data-u") });}
      });
    }

    function renderAll() {
      if (!panel) return;
      smPageMode(panelOpen&&curTab==="s");
      $("lbTabPl").className = curTab === "pl" ? "on" : "";
      $("lbTabT").className = curTab === "t" ? "on" : "";
      $("lbTabS").className = curTab === "s" ? "on" : "";
      $("lbPl").style.display = curTab === "pl" ? "block" : "none";
      $("lbT").style.display = curTab === "t" ? "block" : "none";
      $("lbS").style.display = curTab === "s" ? "block" : "none";
      var _t = curTab === "t"; panel.classList.toggle("lbTMode", _t);
      var _c = panel.querySelector(".lbcards"); if (_c) _c.style.display = curTab === "pl" ? "flex" : "none";
      var _st = document.getElementById("lbSet"); if (_st && curTab !== "pl") _st.style.display = "none";
      var _tb = panel.querySelector(".tabs"); if (_tb) _tb.style.display = "none";
      var _h = panel.querySelector("h2"); if (_h) _h.textContent = _t ? "🏆 Turnirlar" : (curTab === "s" ? "🎭 Sians" : "🏟 O‘yinchilar zali");
      $("lbQuick").textContent = S.inQueue ? "⏳ Raqib kutilmoqda… (bekor qilish)" : "⚡ Tezkor o‘yin";
      if (curTab === "pl") renderPlayers(); else if (curTab === "s") renderSimuls(); else renderTournaments();
      if(curTab!=="s"&&!$("rcFrameOv")){var nx=$("lbNext");if(nx)nx.style.display="none";}
    }

    // UI-only reconnect grace; raw S.players still controls availability and matchmaking.
    var presenceRows = new Map(), presenceTimer = null;
    function displayPresence(all, now) {
      var ids = new Set(all.map(function(p){return String(p.uid);})), view = all.slice();
      all.forEach(function(p){presenceRows.set(String(p.uid), {p:p, until:0});});
      presenceRows.forEach(function(v,k){if(ids.has(k))return; if(!v.until)v.until=now+3500; if(now>=v.until){presenceRows.delete(k);return;} view.push(Object.assign({},v.p,{reconnecting:true}));});
      return view;
    }
    function renderPlayers() {
      if (!document.getElementById("lbFx")) {
        var fx = document.createElement("style"); fx.id = "lbFx";
        fx.textContent = "#lbPanel{background:linear-gradient(160deg,#1b1450,#3a1a7a 45%,#0f1c4d)!important}" +
          "#lbPanel>*{position:relative;z-index:1}" +
          "#lbPanel::before{content:'';position:fixed;left:0;right:0;top:0;bottom:64px;pointer-events:none;z-index:0;opacity:.7;background-size:340px 220px;animation:lbTw 4s ease-in-out infinite alternate;background-image:radial-gradient(2px 2px at 20px 30px,#fff,transparent),radial-gradient(2px 2px at 90px 120px,#ffd86b,transparent),radial-gradient(1.5px 1.5px at 160px 60px,#fff,transparent),radial-gradient(2px 2px at 230px 180px,#9ad1ff,transparent),radial-gradient(1.5px 1.5px at 300px 90px,#fff,transparent)}" +
          "@keyframes lbTw{from{opacity:.25}to{opacity:.9}}" +
          ".lbc{position:relative;overflow:hidden;box-shadow:0 6px 20px rgba(0,0,0,.35)}" +
          ".lbc::after{content:'';position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);transform:skewX(-20deg);animation:lbSh 3.5s infinite}" +
          "@keyframes lbSh{0%{left:-60%}60%,100%{left:140%}}" +
          ".lbin{background:rgba(107,92,240,.28);border-left:3px solid #8b7cff;border-radius:12px;animation:lbPu 1.6s ease-in-out infinite}" +
          "@keyframes lbPu{50%{box-shadow:0 0 14px rgba(139,124,255,.7)}}" +
          ".lbacc{background:#1fb86a;color:#fff;border:0;border-radius:12px;padding:8px 11px}.lbrej{background:#ef5a5a;color:#fff;border:0;border-radius:12px;padding:8px 11px;margin-left:6px}";
        document.head.appendChild(fx);
      }
      if (!document.getElementById("lbStyle")) {
        var st = document.createElement("style"); st.id = "lbStyle";
        st.textContent = ".lbcards{display:flex;flex-direction:column;gap:10px;margin:8px 0}.lbc{border-radius:16px;padding:14px;color:#fff;cursor:pointer}.lbc b{display:block;font-size:17px}.lbc small{opacity:.85}.lbc1{background:linear-gradient(135deg,#f5873b,#e84a9b)}.lbc3{background:linear-gradient(135deg,#2fd27f,#2ee86a);display:flex;align-items:center;gap:10px}.lbmain{flex:1}.lbplay{font-size:22px;padding:0 10px}.lbgear{font-size:22px;padding:0 6px;border-left:1px solid rgba(255,255,255,.3)}.lbp{display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid rgba(255,255,255,.08)}.lbav{width:46px;height:46px;border-radius:50%;background:#2a1fc9;display:flex;align-items:center;justify-content:center;font-weight:700;color:#fff;font-size:18px}.lbinf{flex:1}.lbinf b{display:block}.lbinf small{opacity:.7}.lbpr{box-shadow:0 0 0 3px #f5b82e,0 0 12px rgba(245,184,46,.7)}.lbinv{background:#6b5cf0;color:#fff;border:0;border-radius:14px;padding:7px 12px}";
        document.head.appendChild(st);
      }
      var fromCache = !hasLobbyState && !!plCache && Date.now() - plCache.at < 15 * 60000 && !window.__lbF;   // ⚡ server holati hali kelmagan — saqlangan ro'yxat (tugmalarsiz)
      var me = S.me ? S.me.uid : (fromCache ? plCache.me : "");
      window.lbFriendAdd = function (u) { sendMsg({ type: "lbFriendReq", uid: String(u) }); };
      window.lbIsOnline = function (u) { u = String(u); return (S.players || []).some(function (p) { return String(p.uid) === u && !p.offline; }); };
      window.lbChallengeUid = function (u, stake) { var tc = window.__nvTc || ($("lbTc") && $("lbTc").value) || "3+2"; sendMsg({ type: "lbChallenge", toUid: String(u), tc: tc, stake: stake || 0 }); };
      // 💰 tikib o'ynash: tasodifiy raqib (bir xil vaqt va tikish)
      window.lbStakeOpen = function () {
        var TC = ["1+1", "2+2", "3+2", "5+3"], tc = ($("lbTc") && $("lbTc").value) || "3+2", stake = 50;
        var _old = document.getElementById("lbStakeOv"); if (_old) _old.remove();
        var ov = document.createElement("div"); ov.id = "lbStakeOv"; ov.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:14px";
        var bx = document.createElement("div"); bx.style.cssText = "width:100%;max-width:400px;max-height:92%;overflow-y:auto;background:#0b0e1a;color:#fff;border:1px solid #b45309;border-radius:22px;padding:16px;font-family:inherit";
        ov.appendChild(bx); document.body.appendChild(ov); ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
        var top = [];
        fetch("/api/wager").then(function (r) { return r.json(); }).then(function (d) { top = d.top || []; draw(); }).catch(function () {});
        function chip(v, on, k) { return "<button data-" + k + "='" + v + "' style='flex:1;border:2px solid " + (on ? "#f59e0b" : "#2c3270") + ";background:" + (on ? "#3a2a00" : "transparent") + ";color:#fff;border-radius:12px;padding:10px 0;font-size:15px;font-weight:700'>" + v + "</button>"; }
        function draw() {
          var sk = S.seekers || {}, n = sk[tc + "s" + stake] || 0, q = S.inQueue && S.myStake;
          var h = "<div style='display:flex;align-items:center;margin-bottom:6px'><b style='font-size:19px'>💰 Tikib o‘ynash</b><span data-x style='margin-left:auto;font-size:24px;padding:2px 8px;cursor:pointer'>✕</span></div>" +
            "<div style='font-size:13px;opacity:.8;margin-bottom:10px;line-height:1.5'>Ikkalangiz bir xil tanga tikasiz. G‘olib bankni oladi (10% komissiya), durangda tanga qaytadi.</div>" +
            "<div style='font-size:12px;opacity:.65;margin-bottom:6px'>⏱ VAQT</div><div style='display:flex;gap:6px;margin-bottom:10px'>" + TC.map(function (t) { return chip(t, t === tc, "tc"); }).join("") + "</div>" +
            "<div style='font-size:12px;opacity:.65;margin-bottom:6px'>💰 TIKISH</div><div style='display:flex;gap:6px'>" + [10, 50, 100, 500].map(function (v) { return chip(v, v === stake, "st"); }).join("") + "</div>" +
            "<div style='text-align:center;margin:12px 0;font-size:14px'>G‘olibga: <b style='color:#ffd54a'>" + Math.floor(stake * 1.8) + " 🪙</b>" + (n ? " · 🟢 " + n + " kishi kutyapti" : "") + "</div>" +
            "<button data-go style='width:100%;border:0;border-radius:14px;padding:14px;font-size:16px;font-weight:800;color:#fff;background:" + (q ? "#5a2a35" : "linear-gradient(90deg,#f59e0b,#ea580c)") + "'>" + (q ? "⏳ Raqib kutilmoqda… (bekor qilish)" : "▶ " + stake + " 🪙 tikib o‘ynash") + "</button>";
          if (top.length) h += "<div style='margin-top:14px;font-size:12px;opacity:.65'>🏆 ENG KO‘P YUTGANLAR</div>" + top.map(function (x, i) { return "<div style='display:flex;justify-content:space-between;font-size:14px;padding:4px 0'><span>" + (i + 1) + ". " + esc(x.name) + "</span><b style='color:" + (x.net >= 0 ? "#7ee08a" : "#ff6b7f") + "'>" + (x.net >= 0 ? "+" : "") + x.net + " 🪙</b></div>"; }).join("");
          bx.innerHTML = h;
          bx.querySelector("[data-x]").onclick = function () { ov.remove(); };
          [].forEach.call(bx.querySelectorAll("[data-tc]"), function (b) { b.onclick = function () { tc = b.getAttribute("data-tc"); draw(); }; });
          [].forEach.call(bx.querySelectorAll("[data-st]"), function (b) { b.onclick = function () { stake = +b.getAttribute("data-st"); draw(); }; });
          bx.querySelector("[data-go]").onclick = function () {
            if (S.inQueue) sendMsg({ type: "lbQuickCancel" });
            else sendMsg({ type: "lbQuick", tc: tc, pos: "std", games: 1, stake: stake });
            setTimeout(draw, 500);
          };
        }
        draw();
        var iv = setInterval(function () { if (!document.body.contains(ov)) return clearInterval(iv); draw(); }, 3000);
      };
      window.lbFriendRemove = function (u) { sendMsg({ type: "lbFriendRemove", uid: String(u) }); };
      window.lbBlock = function (u, on) { u = String(u); S.blocked = (S.blocked || []).filter(function (x) { return String(x) !== u; }); if (on) { S.blocked.push(u); S.friends = (S.friends || []).filter(function (f) { return String(f.uid) !== u; }); } sendMsg({ type: "lbBlock", uid: u, on: !!on }); };
      window.lbFriendState = function (u) { try { u = String(u); if (u === String(me)) return "me"; if (/^bot(_|$)/.test(u)) return "bot"; if ((S.blocked || []).some(function (x) { return String(x) === u; })) return "blocked"; return (S.friends || []).some(function (f) { return String(f.uid) === u; }) ? "friend" : "ok"; } catch (e) { return "ok"; } };
      var out = (S.outgoing || []).reduce(function (a, o) { a[o.toUid] = 1; return a; }, {});
      var outB = (S.outgoing || []).reduce(function (a, o) { if (o.bot) a[o.toUid] = 1; return a; }, {});
      function agoTxt(t) { var d = Math.max(0, Date.now() - t) / 1000; if (d < 60) return "hozirgina"; d /= 60; if (d < 60) return Math.floor(d) + " daqiqa oldin"; d /= 60; if (d < 24) return Math.floor(d) + " soat oldin"; d /= 24; if (d < 2) return "kecha"; if (d < 7) return Math.floor(d) + " kun oldin"; if (d < 30) return Math.floor(d / 7) + " hafta oldin"; if (d < 365) return Math.floor(d / 30) + " oy oldin"; return Math.floor(d / 365) + " yil oldin"; }

      if (!document.getElementById("lbTickCss")) {
        var tk = document.createElement("style"); tk.id = "lbTickCss";
        tk.textContent = "#lbTick{overflow:hidden;white-space:nowrap;margin:6px -2px;padding:7px 0;border-radius:12px;background:rgba(255,255,255,.08);font-size:13px}#lbTick span{display:inline-block;padding-left:100%;animation:lbMq 28s linear infinite}@keyframes lbMq{to{transform:translateX(-100%)}}";
        document.head.appendChild(tk);
      }
      if (!window.__lbTk) window.__lbTk = { t: Date.now(), txt: "" };   // eski lenta yashirin; yangi reyting lentasi homex.js da (/api/leaders, yengil)
      if (!document.getElementById("lbTick") && panel) {
        var td = document.createElement("div"); td.id = "lbTick"; td.innerHTML = "<span></span>";
        td.firstChild.textContent = window.__lbTk.txt || "";
        td.style.display = window.__lbTk.txt ? "block" : "none";
        var hd = panel.querySelector("h2"); var row = hd && hd.parentNode;
        if (row && row.nextSibling) row.parentNode.insertBefore(td, row.nextSibling); else panel.insertBefore(td, panel.firstChild);
      }
      var all = ((fromCache ? plCache.p : S.players) || []).filter(function (p) { return String(p.uid) !== String(me) && !isBotUid(p.uid) && (!p.adm || (S.me && S.me.adm) || window.SP_DGN); });   // 🐉 ochilmagan bot — faqat adminga; o'yinchining o'zi va botlar ro'yxatda ko'rinmaydi (botlar — «Botlar» kartasida)
    var AVC = ['#3b82f6,#1d4ed8', '#f97316,#c2410c', '#a855f7,#7e22ce', '#22c55e,#15803d', '#eab308,#a16207', '#ec4899,#be185d', '#14b8a6,#0f766e'];   // rasmi yo‘q odamga: bosh harf, rangi ID dan
    function avh(uid, has, name, pr) { return '<div class="lbav' + (pr ? ' lbpr' : '') + '" style="overflow:hidden;cursor:pointer' + (has || window.SP_ESKI ? '' : ';background:linear-gradient(145deg,' + AVC[(Number(String(uid).slice(-3)) || 0) % AVC.length] + ')') + '" onclick="window.spUser&&spUser(\'' + String(uid).replace(/[^0-9A-Za-z_-]/g, '') + '\')">' + (has ? '<img src="/api/av/' + encodeURIComponent(uid) + (/^bot/.test(String(uid)) ? '?botav=2' : '') + '" style="width:100%;height:100%;border-radius:50%;object-fit:cover">' : window.SP_ESKI ? '👤' : esc((Array.from(String(name || '?').trim())[0] || '?').toUpperCase())) + '</div>'; }
      var list = (fromCache ? all.slice() : displayPresence(all, Date.now())).sort(function (a, b) { return (b.uid === me ? 1 : 0) - (a.uid === me ? 1 : 0) || String(a.uid).localeCompare(String(b.uid)); });
    var fl = S.friends || [], fin = S.freqIn || [], fset = {}, showF = !!window.__lbF;
    fl.forEach(function (f) { fset[f.uid] = 1; });
    if (showF) list = fl.map(function (f) { return { uid: f.uid, name: f.name, elo: f.elo, gems: f.gems, hasAv: f.hasAv, busy: false, offline: !f.online, ls: f.ls || 0 }; });
      var h = "<div class=\"tabs\"><button class=\"lbtb" + (showF ? "" : " on") + "\" data-t=\"pl\"><span class=\"lbtI\">🌐<i class=\"lbtOn\"></i></span><span class=\"lbtT\"><small>Online o‘yinchilar</small><b>" + presenceLabel("visible", all.length) + "</b></span></button>" +
        "<button class=\"lbtb" + (showF ? " on" : "") + "\" data-t=\"f\"><span class=\"lbtI\">👥" + (fin.length ? "<i class=\"lbtNew\"></i>" : "") + "</span><span class=\"lbtT\"><small>Do‘stlar</small><b>" + presenceLabel("friends", fl.length) + "</b></span></button></div><div class=\"lbRw" + "\">";
    fin.forEach(function (r) { h += '<div class="lbp lbin">' + avh(r.uid, r.hasAv, r.name, false) + '<div class="lbinf"><b>' + esc(r.name) + '</b><small>do‘st bo‘lishni taklif qildi</small></div><button class="lbacc" data-f="acc" data-id="' + esc(r.uid) + '">Qabul</button><button class="lbrej" data-f="rej" data-id="' + esc(r.uid) + '">Rad</button></div>'; });
      if (window.spTk) h += window.spTk.html(S.incoming);   // 🎯 kelgan takliflar — ro'yxat boshida
      var seeking = null;
      if (hasLobbyState && S.ugOffers && S.ugOffers.length && !showF) {
        seeking = new Set();
        S.ugOffers.forEach(function (r) {
          var host = list.find(function (p) { return String(p.uid) === r.uid; });
          seeking.add(r.uid);
          h += '<div class="lbp lbin" style="padding:10px">' + avh(r.uid, host && host.hasAv, r.name, host && host.prem) +
            '<div class="lbinf" style="min-width:0;overflow-wrap:anywhere"><b>' + esc(r.name) +
            '</b><small>Ugolki · ' + esc(r.tc) + ' · Raqib qidirmoqda</small></div>' +
            '<button type="button" class="lbacc grn" data-a="ugjoin" data-id="' + esc(r.id) + '">Qabul qilish</button></div>';
        });
        list = list.filter(function (p) { return !seeking.has(String(p.uid)); });
      }
      if (!list.length && !seeking) h += hasLobbyState ? "<div class=\"card muted\">" + (showF ? "Hozircha do‘stlar yo‘q." : "Hozircha boshqa o‘yinchi yo‘q. “Tasodifiy o‘yin” ▶ ni bosib raqib kutishingiz mumkin.") + "</div>" : "<div class=\"card muted\">Ro‘yxat yuklanmoqda…</div>";
      if (fromCache && list.length) h += "<div class=\"muted\" style=\"padding:4px 8px;font-size:12px\">Jonli holat yangilanmoqda</div>";
      var ES = window.SP_ESKI;   // ro'yxat doim to'liq ochiq
      list.forEach(function (p) {
        var rating = p.elo === null ? "Reytingsiz" : "ELO " + (p.elo || 1000) + (ES ? " · 🪙 " + (p.gems || 0) : p.busy ? "" : " · <span style=\"white-space:nowrap\"><i class=\"lbco\"></i>" + String(p.gems || 0).replace(/\B(?=(\d{3})+$)/g, "\u00a0") + "</span>"), lp = "lbp";
        if (p.reconnecting) { h += '<div class="' + lp + '">' + avh(p.uid,p.hasAv,p.name,p.prem) + '<div class="lbinf"><b>' + esc(p.name) + '</b><small>Aloqa tekshirilmoqda…</small></div></div>'; return; }
        h += "<div class=\"" + lp + "\">" + avh(p.uid, p.hasAv, p.name, p.prem) +
          "<div class=\"lbinf\"><b>" + (p.bot ? esc(p.name).replace(/BOT\s*$/, "<span style=\"color:#ff2b2b;text-shadow:0 0 8px #ff0000\">BOT</span>") : esc(p.name)) + (p.prem || (p.bot && /^bot_(champ|monster|terminator|kingkong)$/.test(p.uid)) ? " <span style=\"color:#f5b82e\">👑</span>" : "") + (p.busy ? " " + ({ game: "🎮", arena: "🏆", room: "🟡" }[p.act] || "🟡") : "") + "</b><small>" + rating + (p.busy ? " · " + (p.act === "room" ? "xonada" : p.act === "arena" ? "arenada" : "o‘ynayapti") + (p.opp ? " · " + esc(p.opp) : "") + (p.sec >= 60 ? " · " + Math.floor(p.sec / 60) + " daq" : "") : (p.act === "wait" ? " · arena kutmoqda" : "")) + (p.offline ? "<br>" + (outB[p.uid] ? "bot orqali taklif yuborildi · kutilmoqda" : "oflayn" + (p.ls ? " · " + agoTxt(p.ls) : "")) : "") + "</small></div>" +
          (fromCache ? (p.uid === me ? "<i class='muted'>Bu siz</i>" : "") : (p.uid === me ? "<i class='muted'>Bu siz</i>" : p.offline ? (out[p.uid] ? "<button class=\"lbinv\" style=\"background:#8a2b2b\" data-a=\"cx\" data-id=\"" + esc(p.uid) + "\">✕ Bekor</button>" : "<button class=\"lbinv\" data-a=\"ch\" data-id=\"" + esc(p.uid) + "\">O‘yinga taklif</button>") : (fset[p.uid] || /^bot(_|$)/.test(String(p.uid))) ? "" : "") + (p.uid === me || p.offline ? "" : out[p.uid] ? "<button class=\"lbinv\" style=\"background:#8a2b2b\" data-a=\"cx\" data-id=\"" + esc(p.uid) + "\">✕ Bekor</button>" : (p.busy ? (p.room ? '<a class="lbinv" style="background:#3b3f8f;text-decoration:none;color:#fff" href="?room=' + p.room + '">👁 Tomosha</a>' : "") : (/^bot(_|$)/.test(String(p.uid)) || !/^\d+$/.test(String(p.uid)) ? "" : "<button class=\"lbinv\" style=\"background:linear-gradient(90deg,#f59e0b,#ea580c);margin-right:6px;padding-left:10px;padding-right:10px\" data-a=\"stk\" data-id=\"" + esc(p.uid) + "\">💰</button>") + "<button class=\"lbinv\" data-a=\"ch\" data-id=\"" + esc(p.uid) + "\">O‘yinga taklif</button>"))) + "</div>";
      });
      h += '</div>';
      if (presenceTimer) clearTimeout(presenceTimer);
      if (list.some(function(p){return p.reconnecting;})) presenceTimer=setTimeout(function(){if(panelOpen && curTab === "pl" && !document.hidden && !$("rcFrameOv") && !$("mxOv")) renderPlayers();}, 3500);
      var playerBox = $("lbPl");
      if (playerBox.__lastPlayersHtml === h) return;
      playerBox.__lastPlayersHtml = h;
      playerBox.innerHTML = h;
    Array.prototype.forEach.call($("lbPl").querySelectorAll('[data-t]'), function (b) {
      b.onclick = function () { window.__lbF = b.getAttribute('data-t') === 'f'; renderAll(); };
    });
    Array.prototype.forEach.call($("lbPl").querySelectorAll('[data-f]'), function (b) {
      b.onclick = function () {
        var a = b.getAttribute('data-f'), id = b.getAttribute('data-id');
        if (a === 'add') { sendMsg({ type: 'lbFriendReq', uid: id }); b.textContent = '✓ Yuborildi'; b.disabled = true; }
        else sendMsg({ type: 'lbFriendResp', uid: id, accept: a === 'acc' });
      };
    });
    }

    // ---------- Simul (bitta xo'jayin ko'p o'yinchi bilan bir vaqtda) ----------
    function fmtMs(ms) {
      var s = Math.ceil(ms / 1000);
      return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
    }

    var masterPeriod="all",masterStatsData=null,masterStatsAt=0;
    function smEventStats(s){
      var games=Array.isArray(s.games)?s.games:[],v={games:games.length,active:0,w:0,d:0,l:0,other:0,reward:0,pending:0,events:1};
      games.forEach(g=>{if(!g.done)v.active++;else if(g.result==="host")v.w++;else if(g.result==="draw")v.d++;else if(g.result==="player")v.l++;else v.other++;v.reward+=Number(g.reward)||0;if(g.rewardPending)v.pending++;});
      return v;
    }
    function masterStatsHtml(selected){
      var h='<div class="card smStats"><div class="smRegHeading">'+(selected?'Master-klass natijalari':'Master-klass statistikasi')+'</div>';
      if(!selected&&(!masterStatsData||masterStatsData.period!=="all"))return h+'<div class="muted">Yuklanmoqda…</div></div>';
      var groups=selected?[[selected.name||"Master-klass",smEventStats(selected),selected.test?"Yopiq sinov · mezbon natijalari":"Mezbon natijalari"]]:[["Umumiy natijalar",masterStatsData.all,"Barcha mezbonlar"],["Mening natijalarim",masterStatsData.personal,"Ishtirokchi sifatida"],["Mening sianslarim",masterStatsData.host,"Mezbon sifatida"]];
      groups.forEach(function(a){
        var v=a[1];if(!v)return;var w=Math.max(0,Number(v.w)||0),d=Math.max(0,Number(v.d)||0),l=Math.max(0,Number(v.l)||0),n=w+d+l,score=n?Math.round((w+d/2)*1000/n)/10:0;
        h+='<section class="smStatGroup smStatCard"><div class="smStatTitle"><b>'+esc(a[0])+'</b><small>'+a[2]+'</small></div><div class="smStatOverview"><div class="smStatTotals"><div><small>'+(selected?"🏁 Jarayonda":"♛ Sianslar")+'</small><b>'+Number((selected?v.active:v.events)||0)+'</b></div><div><small>♟ Partiyalar</small><b>'+Number(v.games||0)+'</b></div></div><div class="smStatRing" style="--score:'+score+'%"><div><b>'+(n?score+'%':'—')+'</b><small>Natija</small></div></div></div><div class="smStatResults">'+[["🏆 G‘alaba",w,"smW"],["🤝 Durrang",d,"smD"],["❌ Mag‘lubiyat",l,"smL"]].map(x=>'<div class="'+x[2]+'"><b>'+x[1]+'</b><small>'+x[0]+'</small></div>').join("")+'</div><div class="smStatBar" aria-hidden="true">'+(n?[[w,"#82b64e"],[d,"#b5b8af"],[l,"#d6746d"]].map(x=>'<i style="width:'+(100*x[0]/n)+'%;background:'+x[1]+'"></i>').join(""):"")+'</div>'+(selected&&v.other?'<div class="smMeta">Hisoblanmagan: '+v.other+'</div>':'')+'<div class="smStatReward"><span>🪙 '+Number(v.reward||0)+' tanga</span><span>⏳ Tekshiruvda: '+Number(v.pending||0)+'</span></div></section>';
      });
      if(selected&&!(selected.games||[]).length)h+='<div class="smStatNote">Partiyalar boshlangandan keyin natijalar shu yerda ko‘rinadi.</div>';
      if(!selected&&(!masterStatsData.all||!masterStatsData.all.games))h+='<div class="smStatNote">Statistika rasmiy tugagan partiyalardan hisoblanadi. Yopiq sinovlar kiritilmaydi.</div>';
      var reviewItems=(masterStatsData&&Array.isArray(masterStatsData.reviews)?masterStatsData.reviews:[]).filter(x=>!selected||String(x.sid)===String(selected.id));
      if(reviewItems.length){h+='<div><b>🛡 Mukofot tekshiruvi ('+reviewItems.length+')</b>';reviewItems.forEach(function(v){h+='<div class="pl"><span>'+esc(v.name)+' · '+esc(v.event)+' · '+v.amount+' 🪙 · '+v.plies+' yurish<br>'+(v.evidence?'KestoG mosligi '+v.evidence.pct+'% ('+v.evidence.n+' pozitsiya)':'Dvigatel dalili yetarli emas yoki tahlil kutilmoqda')+'</span><button data-a="smreview" data-id="'+esc(v.sid)+'" data-room="'+esc(v.roomId)+'" data-ok="1">Tasdiq</button><button class="red" data-a="smreview" data-id="'+esc(v.sid)+'" data-room="'+esc(v.roomId)+'" data-ok="0">Rad</button></div>';});h+='</div>';}
      return h+'</div>';
    }
    var smListMode={},smSelected="",smHistory=false;
    function smRole(sm,uid){
      if(!sm||uid==null||String(uid)==="")return "viewer";
      if(String(sm.hostUid)===String(uid))return "host";
      if(!sm.test&&(sm.players||[]).some(p=>String(p.uid)===String(uid)))return "player";
      return "viewer";
    }
    window.lbMasterRole=smRole;
    function smEditForm(sm){
      if(!sm)return;var old=$("smEdit");if(old)old.remove();
      var el=document.createElement("div");el.id="smEdit";el.style.cssText="position:fixed;inset:0;z-index:2147480000;background:#1b211c;color:white;padding:16px;overflow:auto";
      el.innerHTML='<h3>Master-klassni tahrirlash</h3><form style="display:grid;gap:9px"><label>Nomi<input name="name" required maxlength="60"></label><label>E’lon matni (guruhga shu yozuv tushadi)<textarea name="adText" maxlength="1000" rows="14" disabled placeholder="Yuklanmoqda…"></textarea><small>O‘zingiz yozsangiz, aynan shu matn chiqadi. Bo‘shatib saqlasangiz, matnni bot o‘zi tuzadi.</small></label><label>Mezbon ismi (e’londa)<input name="hostTitle" maxlength="48"></label><fieldset style="border:1px solid #59645b;border-radius:12px;padding:12px;margin:0;min-width:0"><legend>Mezbonning vaqti</legend><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>Daqiqa<input name="hostBase" type="number" min="0" max="180" step="any" required></label><label>Har yurishga + soniya<input name="hostInc" type="number" min="0" max="30" step="1" required></label></div></fieldset><fieldset style="border:1px solid #59645b;border-radius:12px;padding:12px;margin:0;min-width:0"><legend>Ishtirokchining vaqti</legend><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>Daqiqa<input name="base" type="number" min="0" max="60" step="any" required></label><label>Har yurishga + soniya<input name="inc" type="number" min="0" max="30" step="1" required></label></div></fieldset><label>Joylar<select name="max">'+[5,10,15,20,25,30,40,50].map(x=>'<option>'+x+'</option>').join("")+'</select></label><label>G‘alaba<input name="winReward" type="number" min="0" max="10000"></label><label>Durrang<input name="drawReward" type="number" min="0" max="10000"></label><label>Toshkent vaqti<input name="at" type="datetime-local"></label><label><input name="weekly" type="checkbox"> Har hafta</label><label>Yangi rasm<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><label><input name="remove" type="checkbox"> Rasmni olib tashlash</label><div id="smEditErr" role="alert"></div><button type="submit">Saqlash</button><button type="button" data-close>Bekor qilish</button></form>';
      document.body.appendChild(el);var f=el.querySelector("form");
      ["name","max","winReward","drawReward"].forEach(k=>f.elements[k].value=sm[k]??0);f.elements.hostTitle.value=sm.hostTitle||"";el.dataset.sid=String(sm.id);sendMsg({type:"lbSMAdText",sid:sm.id});
      var [base,inc]=String(sm.tc).split("+"),[hb,hi]=String(sm.hostTc||(Number(base)+Number(sm.bonus||0))+"+"+inc).split("+");
      f.elements.base.value=base;f.elements.inc.value=inc;f.elements.hostBase.value=hb;f.elements.hostInc.value=hi;
      f.querySelectorAll("label").forEach(x=>{if(!x.querySelector('input[type=checkbox]')){x.style.display="grid";x.style.gap="5px";}});
      f.querySelectorAll("input:not([type=checkbox]),select,textarea").forEach(x=>{x.style.cssText="box-sizing:border-box;width:100%;min-width:0;min-height:42px;padding:8px;background:#282f29;color:#fff;border:1px solid #59645b;border-radius:8px;font-size:16px;font-family:inherit";});f.elements.at.value=sm.startAt?new Date(sm.startAt+18000000).toISOString().slice(0,16):"";f.elements.weekly.checked=!!sm.weekly;
      el.querySelector("[data-close]").onclick=()=>el.remove();
      f.onsubmit=async e=>{e.preventDefault();var b=f.querySelector('[type=submit]'),err=el.querySelector("#smEditErr");b.disabled=true;try{
        var m={type:"lbSMEdit",sid:sm.id,name:f.elements.name.value,hostTitle:f.elements.hostTitle.value,tc:f.elements.base.value+"+"+f.elements.inc.value,max:+f.elements.max.value,hostTc:f.elements.hostBase.value+"+"+f.elements.hostInc.value,winReward:+f.elements.winReward.value,drawReward:+f.elements.drawReward.value,startAt:f.elements.at.value?Date.parse(f.elements.at.value+":00+05:00"):0,weekly:f.elements.weekly.checked};
        var ad=f.elements.adText;if(!ad.disabled&&ad.value!==ad.dataset.was)m.adText=ad.value;
        var file=f.elements.photo.files[0];if(f.elements.remove.checked)m.cover="";
        else if(file){if(file.size>20*1024*1024)throw Error("Rasm 20 MB dan katta");var url=URL.createObjectURL(file),im=new Image();try{im.src=url;await im.decode();var can=document.createElement("canvas"),max=900,q=.8;for(var i=0;i<14;i++){var z=Math.min(1,max/Math.max(im.width,im.height));can.width=Math.max(1,Math.round(im.width*z));can.height=Math.max(1,Math.round(im.height*z));var ctx=can.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,can.width,can.height);ctx.drawImage(im,0,0,can.width,can.height);m.cover=can.toDataURL("image/jpeg",q);if(m.cover.length<=48000)break;if(q>.45)q-=.12;else{max=Math.round(max*.7);q=.7;}}if(m.cover.length>48000)throw Error("Rasm katta");}finally{URL.revokeObjectURL(url);}}
        sendMsg(m);err.textContent="Saqlash so‘rovi yuborildi";
      }catch(e){err.textContent=e.message;}finally{b.disabled=false;}};
    }
    function smReplay(m){
      var old=$("smReplay");if(old)old.remove();
      var el=document.createElement("div");el.id="smReplay";el.style.cssText="position:fixed;inset:0;z-index:2147480000;background:#151b25;color:white;padding:20px;overflow:auto";
      var close=document.createElement("button");close.textContent="‹ Qaytish";close.onclick=()=>el.remove();el.appendChild(close);
      var title=document.createElement("h3");title.textContent=m.name+" · Partiya yurishlari";el.appendChild(title);
      var list=document.createElement("ol");var sq=x=>x&&Number.isInteger(x.c)&&Number.isInteger(x.r)?"abcdefgh"[x.c]+(8-x.r):"?";
      (m.replay.moves||[]).forEach(x=>{var li=document.createElement("li");li.textContent=sq(x.from)+((x.captures||[]).length?":":"–")+sq(x.to);list.appendChild(li);});
      var frames=m.frames||[],i=0,board=document.createElement("div");board.style.cssText="display:grid;grid-template-columns:repeat(8,1fr);width:min(90vw,420px);aspect-ratio:1;margin:10px auto";var controls=document.createElement("div"),prev=document.createElement("button"),next=document.createElement("button"),label=document.createElement("span");prev.textContent="‹ Oldingi";next.textContent="Keyingi ›";controls.append(prev,label,next);function draw(){board.innerHTML="";var bd=frames[i]||"";for(var j=0;j<64;j++){var q=Number(bd[j])||0,cell=document.createElement("div");cell.style.cssText="display:grid;place-items:center;background:"+((Math.floor(j/8)+j%8)%2?"#76954e":"#e8e3ce");if(q){var d=document.createElement("span");d.style.cssText="width:78%;height:78%;border-radius:50%;display:grid;place-items:center;background:"+(q%2?"#fff9e8;color:#332":"#222;color:#f5d788");d.textContent=q>=3?"♛":"";cell.appendChild(d);}board.appendChild(cell);}label.textContent=" "+i+"/"+Math.max(0,frames.length-1)+" ";prev.disabled=i===0;next.disabled=i>=frames.length-1;}prev.onclick=()=>{if(i>0)i--;draw();};next.onclick=()=>{if(i<frames.length-1)i++;draw();};if(frames.length){el.append(board,controls);draw();}el.appendChild(list);document.body.appendChild(el);
    }
    function smAction(sm,uid){
      var role=smRole(sm,uid);
      if(sm.status==="running")return role==="host"?"♛ Boshqarish":role==="player"?"▶ O‘ynash":"👁 Kuzatish";
      if(sm.status==="cancelled")return "Bekor qilingan";
      if(sm.status==="finished")return "Natijalar";
      return {host:"♛ Boshqarish",joined:"✓ Ro‘yxatdan o‘tdingiz",join:"＋ Qo‘shilish",pending:"⏳ Tasdiq kutilmoqda",full:"Joylar to‘lgan",closed:"Batafsil"}[masterJoinState(sm,uid)]||"Batafsil";
    }
    window.lbMasterAction=smAction;
    function smBoardHtml(g,sm,me){
      var v=g.view||{},bd=String(v.bd||''),flip=g.hc==='black',host=smRole(sm,me)==='host',mine=!sm.test&&String(g.uid)===String(me);
      if(!host&&mine)flip=!flip;
      var status=g.done?(g.result==='host'?'GM g‘alabasi':g.result==='draw'?'Durrang':g.result==='player'?'Raqib g‘alabasi':'Hisoblanmadi'):(g.hostTurn?(host?'Yurish sizda':'GM navbati'):(mine?'Yurish sizda':'Raqib navbati'));
      var cls=g.done?(g.result==='host'?'win':g.result==='player'?'loss':'draw'):g.hostTurn?'ready':'wait';
      var number=sm.games.indexOf(g)+1,top=flip?'white':'black',bottom=flip?'black':'white';
      var time=function(col){return v.clock&&Number.isFinite(v.clock[col])?fmtMs(v.clock[col]):'–:–';};
      var clock=function(col){return '<span class="smClock'+(!g.done&&v.clockRunning&&v.turn===col?' ticking':'')+'" data-ms="'+(v.clock&&Number.isFinite(v.clock[col])?Math.max(0,v.clock[col]):'')+'" data-at="'+Date.now()+'">'+time(col)+'</span>';};
      var b='<div class="smMini">';
      if(/^[0-4]{64}$/.test(bd)){for(var i=0;i<64;i++){var j=flip?63-i:i,q=Number(bd[j]),dark=(Math.floor(j/8)+j%8)%2===1,last=Array.isArray(v.lastMove)&&v.lastMove.includes(j);b+='<span class="smSq '+(dark?'dark':'light')+(last?' last':'')+'">'+(q?'<i class="smPiece '+(q===1||q===3?'white':'black')+(q>=3?' king':'')+'">'+(q>=3?'♛':'')+'</i>':'')+'</span>';}}
      else b+='<span class="smUnavailable">Doska holati mavjud emas</span>';
      b+='</div>';
      var label=host?'O‘ynash':mine?'O‘yinga kirish':'Kuzatish';
      var p=(sm.players||[]).find(x=>String(x.uid)===String(g.uid)),elo=Number(g.elo||(p&&p.elo)||0);
      var nameFor=function(col){return col===g.hc?esc(sm.hostName||'GM'):'#'+number+' '+esc(g.name)+(elo>0?' <small>'+elo+'</small>':'');};
      var scoreFor=function(col){var result=g.result,pts=result==='draw'?1:result==='host'?(col===g.hc?2:0):result==='player'?(col===g.hc?0:2):'–';return '<span class="smClock smResult">'+pts+'</span>';};
      var sideFor=function(col){return '<span class="smBoardClock"><span>'+nameFor(col)+'</span>'+(g.done?scoreFor(col):clock(col))+'</span>';};
      return '<button type="button" class="smBoardCard '+cls+'" data-key="'+esc(g.roomId)+'" '+(!g.done?'data-a="go" data-id="'+esc(g.roomId)+'"':g.replay?'data-a="smreplay" data-sid="'+esc(sm.id)+'" data-id="'+esc(g.roomId)+'"':'disabled')+' aria-label="'+esc(g.name+' · '+status)+'">'+sideFor(top)+b+sideFor(bottom)+'<span class="smBoardStatus">'+esc(status)+'</span><span class="smBoardFoot">'+(g.done?('🪙 '+(sm.test?(g.testReward||0):g.rewardPending?'Tekshiruvda':g.reward||0)):label)+(sm.test?' · Zaxira: '+(g.botFallback||0):'')+(!g.done||g.spectators?' · 👁 '+(g.spectators||0):'')+'</span></button>';
    }
    function smBoardCss(){
      if($("smBoardStyle"))return;
      var st=document.createElement("style");st.id="smBoardStyle";st.textContent='#lbSs .smGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:10px 0}#lbSs .smBoardCard{display:flex!important;flex-direction:column;gap:4px;width:100%;min-width:0!important;max-width:none!important;padding:7px!important;box-sizing:border-box;text-align:left;border-radius:11px!important;background:#171e2b!important;color:#fff!important;border:2px solid #646a75!important;box-shadow:none!important;white-space:normal!important}#lbSs .smBoardCard.ready,#lbSs .smBoardCard.win{border-color:#81b64c!important}#lbSs .smBoardCard.loss{border-color:#d65b5b!important}#lbSs .smBoardCard.draw{border-color:#a8a8a8!important}#lbSs .smBoardCard:disabled{opacity:1!important}#lbSs .smCardHead{display:flex;align-items:center;justify-content:space-between;gap:3px;font-size:12px;min-width:0}#lbSs .smCardHead b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#lbSs .smCardHead small{flex:none;font-size:10px}#lbSs .smMini{position:relative;width:100%;aspect-ratio:1;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-template-rows:repeat(8,minmax(0,1fr));overflow:hidden;border-radius:3px}#lbSs .smSq{position:relative;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0}#lbSs .smSq.light{background:#e9e1c4}#lbSs .smSq.dark{background:#76954e}#lbSs .smSq.last{background:#e2c45b}#lbSs .smPiece{display:flex;align-items:center;justify-content:center;border-radius:50%;width:78%;height:78%;box-sizing:border-box;border:1px solid #777;box-shadow:0 1px 1px #0007,inset 0 0 0 1px #7775;font-style:normal;font-size:clamp(7px,2.4vw,15px);line-height:1}#lbSs .smPiece.white{background:#fff9e8;color:#42321c}#lbSs .smPiece.black{background:#232323;color:#efcf79}#lbSs .smPiece.king{border:1px solid #d6b15d}#lbSs .smBoardClock{display:flex;justify-content:space-between;font-size:11px;align-items:center}#lbSs .smClock{font-variant-numeric:tabular-nums;font-weight:bold}#lbSs .smClock.ticking{background:#c7e7a0;color:#18270c;padding:1px 4px;border-radius:3px}#lbSs .smBoardStatus{font-size:11px;color:#ddd}#lbSs .smBoardCard.ready .smBoardStatus{color:#a8e67b}#lbSs .smBoardFoot{font-size:10px;color:#c7c7c7}#lbSs .smUnavailable{grid-area:1/1/9/9;display:grid;place-items:center;background:#303849;font-size:11px;padding:5px;text-align:center}@media(min-width:620px){#lbSs .smGrid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(min-width:1000px){#lbSs .smGrid{grid-template-columns:repeat(5,minmax(0,1fr))}}';st.textContent+="html body.smPage{overflow:hidden!important}html body.smPage #lbPanel#lbPanel.smPagePanel{position:fixed!important;inset:0!important;display:block!important;max-width:none!important;width:auto!important;height:auto!important;margin:0!important;z-index:100010!important;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px calc(env(safe-area-inset-bottom,0px) + 18px)!important;box-sizing:border-box!important;background-color:#241f18!important;overflow-y:auto!important;overscroll-behavior:contain}html body.smPage #lbPanel#lbPanel.smPagePanel>:not(#lbS){display:none!important}html body.smPage #lbPanel#lbPanel.smPagePanel #lbS{display:block!important;position:relative;min-width:0}html body.smPage #lbLegacySimul,html body.smPage #nvBar,html body.smPage #nvPlayBtn,html body.smPage #nvTcChip,html body.smPage #nvMore,html body.smPage #hzHero#hzHero,html body.smPage #hzMe,html body.smPage #nvPg,html body.smPage #nvPlay{display:none!important}html body.smPage #lbNext:not(.smInRoom){display:none!important}#lbPanel.smPagePanel #lbSs .smHeader{position:sticky;top:0;z-index:4;display:flex;align-items:center;gap:10px;padding:8px 0 11px;background:#241f18;color:#f3ecd9}#lbPanel.smPagePanel #lbSs .smHeader b{flex:1;font-size:18px;line-height:1.2}#lbPanel.smPagePanel #lbSs .smHeader button{flex:none;min-width:40px;padding:8px!important}#lbPanel.smPagePanel #lbSs .smEvent{background:#242a20!important;border:1px solid #8d784a!important;border-radius:14px!important;padding:12px!important;box-sizing:border-box;overflow:hidden}#lbPanel.smPagePanel #lbSs .smEventHead{display:flex;gap:10px;align-items:center;margin-bottom:9px}#lbPanel.smPagePanel #lbSs .smCover{flex:0 0 86px;width:86px;height:86px;object-fit:contain;border-radius:9px;background:#171b15}#lbPanel.smPagePanel #lbSs .smInfo{flex:1;min-width:0;overflow-wrap:anywhere}#lbPanel.smPagePanel #lbSs .smK{font-size:11px;font-weight:750;letter-spacing:.5px;color:#e6c675}#lbPanel.smPagePanel #lbSs .smName{font-size:18px;font-weight:750;line-height:1.2;margin:3px 0}#lbPanel.smPagePanel #lbSs .smMeta{font-size:12px;color:#c9c4b5}#lbPanel.smPagePanel #lbSs .smStatus{color:#c2de9d;font-size:12px;font-weight:650}#lbPanel.smPagePanel #lbSs .smStatus.live{color:#ffa58a}#lbPanel.smPagePanel #lbSs .smTabs{display:flex;gap:5px;margin:12px 0 8px}#lbPanel.smPagePanel #lbSs .smTabs button{flex:1;min-width:0;font-size:12px;padding:9px 4px!important;white-space:nowrap;border-radius:8px!important}#lbPanel.smPagePanel #lbSs button.sec{background:#ffffff12!important;color:#e8dfc9!important}#lbPanel.smPagePanel #lbSs button.grn{background:#6a9d41!important;color:#fff!important}#lbPanel.smPagePanel #lbSs .smScore{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:9px 0}#lbPanel.smPagePanel #lbSs .smScore>div{background:#ffffff0b;border-radius:8px;padding:8px 2px;text-align:center;font-size:11px;color:#d7d2c5}#lbPanel.smPagePanel #lbSs .smScore b{display:block;font-size:21px;color:#f0e7d4}#lbPanel.smPagePanel #lbSs .smScore>div:first-child b{color:#a3d176}#lbPanel.smPagePanel #lbSs .smScore>div:last-child b{color:#ed8a82}#lbPanel.smPagePanel #lbSs .smBoardCard{background:#1c241d!important;border-width:1.5px!important;border-radius:10px!important}#lbPanel.smPagePanel #lbSs .smBoardClock{gap:5px}#lbPanel.smPagePanel #lbSs .smBoardClock>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#lbPanel.smPagePanel #lbSs .smClock{flex:none}#lbPanel.smPagePanel #lbSs .smCoverFallback{display:grid;place-items:center;color:#e6c675;font-size:32px}#lbPanel.smPagePanel #lbSs .smBoardFoot{display:block;width:100%;box-sizing:border-box;text-align:center;padding:6px 2px;margin-top:3px;border-radius:6px;background:#ffffff12;color:#e5ddc9;font-size:11px}#lbPanel.smPagePanel #lbSs .smEmpty{padding:15px;text-align:center;color:#c8c1b0;font-size:13px}#lbPanel.smPagePanel #lbSs .pl{flex-wrap:wrap;gap:5px}#lbPanel.smPagePanel #lbSs .row{flex-wrap:wrap;gap:6px}";st.textContent+="#lbPanel.smPagePanel #lbSs .smRegTop,#lbPanel.smPagePanel #lbSs .smRegSection{background:#232820;border:1px solid #a18b534d;border-radius:14px;padding:12px;margin:8px 0;box-sizing:border-box;color:#f4efdf}#lbPanel.smPagePanel #lbSs .smRegHero{display:flex;gap:12px;align-items:center}#lbPanel.smPagePanel #lbSs .smRegArt{width:92px;flex:0 0 92px;aspect-ratio:1;overflow:hidden;border-radius:10px;background:#192119;display:grid;place-items:center}#lbPanel.smPagePanel #lbSs .smRegArt .smCover{width:100%;height:100%;object-fit:contain;display:block}#lbPanel.smPagePanel #lbSs .smRegArt .smCoverFallback{display:grid;place-items:center}#lbPanel.smPagePanel #lbSs .smRegInfo{flex:1;min-width:0;overflow-wrap:anywhere}#lbPanel.smPagePanel #lbSs .smRegOpen{display:block;color:#a8d77d;font-size:12px;margin-top:5px}#lbPanel.smPagePanel #lbSs .smRegDate{margin:10px 0;font-size:12px;color:#d5c6a5}#lbPanel.smPagePanel #lbSs .smRegFacts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}#lbPanel.smPagePanel #lbSs .smRegFacts>div{background:#ffffff0a;padding:8px 3px;text-align:center;border-radius:8px}#lbPanel.smPagePanel #lbSs .smRegFacts small,#lbPanel.smPagePanel #lbSs .smPersonText small,#lbPanel.smPagePanel #lbSs .smRequest small{display:block;font-size:11px;color:#babdb2}#lbPanel.smPagePanel #lbSs .smRegFacts b{display:block;font-size:15px;margin-top:4px}#lbPanel.smPagePanel #lbSs .smRegPrize{display:flex;justify-content:space-between;gap:7px;font-size:12px;color:#ebd28b;margin-top:10px;flex-wrap:wrap}#lbPanel.smPagePanel #lbSs .smRegProgress{height:4px;background:#ffffff15;border-radius:5px;margin:12px 0;overflow:hidden}#lbPanel.smPagePanel #lbSs .smRegProgress i{display:block;height:100%;background:#c9ad68}#lbPanel.smPagePanel #lbSs .smRegMain,#lbPanel.smPagePanel #lbSs .smRegManage{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;align-items:stretch}#lbPanel.smPagePanel #lbSs .smRegMain button,#lbPanel.smPagePanel #lbSs .smRegManage button{min-height:40px;width:100%;min-width:0;white-space:normal;font-size:13px;padding:8px 5px!important;margin:0!important;border-radius:8px!important;box-shadow:none!important}#lbPanel.smPagePanel #lbSs .smRegMain button[data-a=sj],#lbPanel.smPagePanel #lbSs .smRegState{grid-column:1/-1}#lbPanel.smPagePanel #lbSs .smRegMain button[data-a=slink]:last-child:nth-child(odd){grid-column:1/-1}#lbPanel.smPagePanel #lbSs .smRegState{background:#81b64c15;color:#b7df92;padding:9px;border-radius:8px;text-align:center;font-size:13px;font-weight:600}#lbPanel.smPagePanel #lbSs .smRegState.pending{background:#d7ab4218;color:#ebce85}#lbPanel.smPagePanel #lbSs .smRegHeading{font-size:15px;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px}#lbPanel.smPagePanel #lbSs .smRegHeading span{color:#e1cc91;font-size:12px}#lbPanel.smPagePanel #lbSs .smRequestTitle{margin-top:14px}#lbPanel.smPagePanel #lbSs .smPerson{display:flex;align-items:center;gap:7px;padding:10px 0;border-bottom:1px solid #ffffff12}#lbPanel.smPagePanel #lbSs .smPersonNo{color:#c6bfa9;font-size:11px;min-width:13px}#lbPanel.smPagePanel #lbSs .smPersonAvatar{width:32px;height:32px;flex:none;display:grid;place-items:center;border-radius:50%;background:#3a5133;color:#f1dfaa;font-size:14px}#lbPanel.smPagePanel #lbSs .smPersonText{flex:1;min-width:0;overflow-wrap:anywhere;font-size:13px}#lbPanel.smPagePanel #lbSs .smPersonText b small{display:inline}#lbPanel.smPagePanel #lbSs .smPersonReady{font-size:10px;color:#b9b9af;flex:none}#lbPanel.smPagePanel #lbSs .smPersonReady.on{color:#a8d77d}#lbPanel.smPagePanel #lbSs .smRequest{background:#ffffff09;border-radius:8px;padding:9px;margin:7px 0;overflow-wrap:anywhere;font-size:13px}#lbPanel.smPagePanel #lbSs .smRequest .smRegManage{margin-top:7px}#lbPanel.smPagePanel #lbSs .smApproved{display:flex;align-items:center;justify-content:space-between;gap:7px}#lbPanel.smPagePanel #lbSs .smRegManage button:disabled{opacity:.45;cursor:default}#lbPanel.smPagePanel #lbSs .smHeader button{font-size:24px;line-height:1}#lbPanel.smPagePanel #lbSs .smTabs button{min-height:40px}";st.textContent+="\nhtml body.smPage #lbPanel#lbPanel.smPagePanel{background:linear-gradient(160deg,#292219,#1c2019 75%)!important;color:#f3f1e9!important;font:14px/1.45 system-ui,-apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif!important;padding:8px 12px calc(env(safe-area-inset-bottom,0px) + 18px)!important}\nhtml body.smPage #lbPanel#lbPanel.smPagePanel::before{display:none!important}\n#lbPanel.smPagePanel #lbSs{max-width:680px;margin:0 auto;min-width:0}\n#lbPanel.smPagePanel #lbSs .smHeader{position:relative;top:auto;background:transparent!important;padding:6px 0 13px;gap:9px}\n#lbPanel.smPagePanel #lbSs .smHeader b{font-size:20px;font-weight:750;letter-spacing:-.35px}\n#lbPanel.smPagePanel #lbSs .smHeader button{background:transparent!important;color:#eee9db!important;min-height:40px}\n#lbPanel.smPagePanel #lbSs .card,#lbPanel.smPagePanel #lbSs .smRegSection,#lbPanel.smPagePanel #lbSs .smRegTop{background:#21271f!important;border:1px solid #3b4335!important;border-radius:14px!important;padding:13px!important;box-shadow:none!important;margin:9px 0!important;color:#f3f1e9!important}\n#lbPanel.smPagePanel #lbSs .smRegTop,#lbPanel.smPagePanel #lbSs .smEvent{border-color:#89764a!important}\n#lbPanel.smPagePanel #lbSs .smRegHero{gap:12px}\n#lbPanel.smPagePanel #lbSs .smRegArt{width:76px;flex-basis:76px;border-radius:12px;background:#171e17}\n#lbPanel.smPagePanel #lbSs .smRegArt .smCover{object-fit:cover}\n#lbPanel.smPagePanel #lbSs .smCoverFallback svg{width:48px;height:48px;display:block}\n#lbPanel.smPagePanel #lbSs .smName{font-size:23px;font-weight:750;letter-spacing:-.4px;color:#f3f1e9}\n#lbPanel.smPagePanel #lbSs .smK{font-size:11px;letter-spacing:.6px;color:#d8b966}\n#lbPanel.smPagePanel #lbSs .smMeta,#lbPanel.smPagePanel #lbSs .muted{color:#aeb6a7!important;font-size:12px}\n#lbPanel.smPagePanel #lbSs .smRegDate{font-size:11px;color:#bdb9a8;margin:10px 0 8px}\n#lbPanel.smPagePanel #lbSs .smRegFacts{gap:6px}\n#lbPanel.smPagePanel #lbSs .smRegFacts>div,#lbPanel.smPagePanel #lbSs .smStatFacts>div{background:#2d3329!important;border-radius:9px;padding:9px 3px;text-align:center;min-width:0}\n#lbPanel.smPagePanel #lbSs .smRegFacts b,#lbPanel.smPagePanel #lbSs .smStatFacts b{font-size:17px;color:#f3f1e9;line-height:1.3;font-weight:750}\n#lbPanel.smPagePanel #lbSs .smRegFacts small,#lbPanel.smPagePanel #lbSs .smStatFacts small{display:block;font-size:11px;color:#aeb6a7}\n#lbPanel.smPagePanel #lbSs .smRegProgress{margin:10px 0;height:4px;background:#363c30}\n#lbPanel.smPagePanel #lbSs .smRegProgress i{background:#cfb369;border-radius:4px}\n#lbPanel.smPagePanel #lbSs button.sec{background:#353b31!important;color:#f3f1e9!important;border:0!important;box-shadow:none!important}\n#lbPanel.smPagePanel #lbSs button.grn{background:#79ac4b!important;color:#fff!important;border:0!important;box-shadow:none!important;font-weight:650}\n#lbPanel.smPagePanel #lbSs button:disabled{opacity:.5!important;cursor:default}\n#lbPanel.smPagePanel #lbSs .smRegMain button,#lbPanel.smPagePanel #lbSs .smRegManage button{min-height:42px;font-weight:600;font-size:13px}\n#lbPanel.smPagePanel #lbSs .smRegMain button[data-a=slink]{grid-column:auto}\n#lbPanel.smPagePanel #lbSs .smRegMain button[data-a=slink]:last-child{grid-column:1/-1}\n#lbPanel.smPagePanel #lbSs .smRegState{background:#2c3824;color:#b2d48c;padding:11px 6px}\n#lbPanel.smPagePanel #lbSs .smRegState.pending{background:#383526;color:#ebce85}\n#lbPanel.smPagePanel #lbSs .smTabs,#lbPanel.smPagePanel #lbSs .smPeriods{display:flex;gap:3px;padding:4px;background:#191d17!important;border-radius:10px;margin:10px 0}\n#lbPanel.smPagePanel #lbSs .smTabs button,#lbPanel.smPagePanel #lbSs .smPeriods button{flex:1;min-width:0;min-height:40px;margin:0!important;border-radius:7px!important;padding:6px 3px!important;font-size:12px;white-space:normal;line-height:1.2}\n#lbPanel.smPagePanel #lbSs .smTabs button.sec,#lbPanel.smPagePanel #lbSs .smPeriods button.sec{background:transparent!important;color:#aeb6a7!important}\n#lbPanel.smPagePanel #lbSs .smTabs button.grn,#lbPanel.smPagePanel #lbSs .smPeriods button.grn{background:#3b4335!important;color:#fff!important}\n#lbPanel.smPagePanel #lbSs .smRegHeading{font-size:17px;font-weight:750;letter-spacing:-.2px;margin-bottom:7px}\n#lbPanel.smPagePanel #lbSs .smPerson{gap:9px;padding:12px 0}\n#lbPanel.smPagePanel #lbSs .smPersonAvatar{width:40px;height:40px;background:#3d5334;font-size:16px}\n#lbPanel.smPagePanel #lbSs .smPersonText{font-size:14px}\n#lbPanel.smPagePanel #lbSs .smPersonReady{border-radius:6px;background:#38372a;color:#dbc17f;padding:5px;font-size:10px}\n#lbPanel.smPagePanel #lbSs .smPersonReady.on{background:#2c3824;color:#b2d48c}\n#lbPanel.smPagePanel #lbSs .smRequest{background:#2d3329;border-radius:9px}\n#lbPanel.smPagePanel #lbSs .smRequestTitle{margin-top:16px;border-top:1px solid #3b4335;padding-top:13px}\n#lbPanel.smPagePanel #lbSs .smRegManage button[data-a=ss]{grid-column:1/-1}\n#lbPanel.smPagePanel #lbSs .smCancel{margin-top:14px;border-top:1px solid #3b4335;padding-top:9px}\n#lbPanel.smPagePanel #lbSs .smCancel button{width:100%;min-height:42px;background:transparent!important;color:#e38b83!important;border:0!important;box-shadow:none!important}\n#lbPanel.smPagePanel #lbSs .smStatGroup{border-top:1px solid #3b4335;padding:12px 0;display:grid;gap:8px}\n#lbPanel.smPagePanel #lbSs .smStatGroup b{font-size:14px}\n#lbPanel.smPagePanel #lbSs .smStatFacts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}\n#lbPanel.smPagePanel #lbSs .smStatBar{height:6px;display:flex;overflow:hidden;background:#3b4335;border-radius:5px}\n#lbPanel.smPagePanel #lbSs .smStatBar i{display:block;height:100%}\n#lbPanel.smPagePanel #lbSs .smStatLegend{display:flex;flex-wrap:wrap;justify-content:space-between;gap:5px;font-size:11px}\n#lbPanel.smPagePanel #lbSs .smW{color:#a3cb79}#lbPanel.smPagePanel #lbSs .smD{color:#d0d0c7}#lbPanel.smPagePanel #lbSs .smL{color:#e38b83}\n#lbPanel.smPagePanel #lbSs .smEmpty{color:#aeb6a7!important;padding:18px 6px}\n#lbPanel.smPagePanel #lbSs .smUnavailable{background:#2d3329}\n@media(max-width:350px){#lbPanel.smPagePanel #lbSs .smRegArt{width:60px;flex-basis:60px}#lbPanel.smPagePanel #lbSs .smName{font-size:20px}#lbPanel.smPagePanel #lbSs .smRegFacts b{font-size:15px}#lbPanel.smPagePanel #lbSs .smPerson{gap:5px}#lbPanel.smPagePanel #lbSs .smPersonAvatar{width:32px;height:32px}}\n";st.textContent+="\nhtml body.smPage #lbPanel#lbPanel.smPagePanel:has(#lbSs .smGrid){padding-left:6px!important;padding-right:6px!important}\n#lbPanel.smPagePanel #lbSs .smGrid{gap:10px 6px;margin:10px 0 0;align-items:start}\n#lbPanel.smPagePanel #lbSs .smGrid .smBoardCard{padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;gap:3px;margin:0!important;min-height:0!important;opacity:1!important}\n#lbPanel.smPagePanel #lbSs .smGrid .smMini{border-radius:2px}\n#lbPanel.smPagePanel #lbSs .smGrid .smBoardClock{font-size:12px;width:100%;line-height:1.45}\n#lbPanel.smPagePanel #lbSs .smGrid .smBoardClock small{font-size:10px;color:#aeb6a7}\n#lbPanel.smPagePanel #lbSs .smGrid .smBoardStatus{font-size:11px}\n#lbPanel.smPagePanel #lbSs .smGrid .smBoardCard.win .smBoardStatus{color:#a3d176}\n#lbPanel.smPagePanel #lbSs .smGrid .smBoardCard.loss .smBoardStatus{color:#ed8a82}\n#lbPanel.smPagePanel #lbSs .smGrid .smBoardFoot{background:transparent!important;text-align:left;padding:0;margin:0;font-size:10px;overflow-wrap:anywhere}\n#lbPanel.smPagePanel #lbSs .smScore{grid-template-columns:repeat(4,minmax(0,1fr));gap:2px;margin:12px 0}\n#lbPanel.smPagePanel #lbSs .smScore>div{background:transparent;border-radius:0;padding:5px 0;font-size:10px;overflow-wrap:anywhere}\n#lbPanel.smPagePanel #lbSs .smScore b{font-size:clamp(23px,7vw,36px);line-height:1.15;margin-bottom:5px;color:#f0e7d4}\n#lbPanel.smPagePanel #lbSs .smScore>div:nth-child(2) b{color:#a3d176}\n#lbPanel.smPagePanel #lbSs .smScore>div:nth-child(4) b{color:#ed8a82}";st.textContent+="\nhtml body.smPage #lbPanel#lbPanel.smPagePanel{padding:6px 6px calc(env(safe-area-inset-bottom,0px) + 12px)!important}\n#lbPanel.smPagePanel #lbS,#lbPanel.smPagePanel #lbSs{width:100%;box-sizing:border-box;min-width:0;padding:0!important}\n#lbPanel.smPagePanel #lbSs{max-width:1100px}\n#lbPanel.smPagePanel #lbSs .smHeader{padding:3px 2px 7px;gap:8px;margin:0;min-height:42px}\n#lbPanel.smPagePanel #lbSs .smHeader button{width:40px;min-height:40px;padding:4px!important;margin:0!important;border-radius:8px!important}\n#lbPanel.smPagePanel #lbSs .smHeader b{font-size:19px}\n#lbPanel.smPagePanel #lbSs .card,#lbPanel.smPagePanel #lbSs .smRegSection,#lbPanel.smPagePanel #lbSs .smRegTop{width:100%;min-width:0;box-sizing:border-box;margin:6px 0!important;padding:10px!important;border-radius:11px!important}\n#lbPanel.smPagePanel #lbSs .smRegHero{gap:10px;align-items:center}\n#lbPanel.smPagePanel #lbSs .smRegArt{width:76px;flex:0 0 76px;border-radius:8px}\n#lbPanel.smPagePanel #lbSs .smRegInfo{min-width:0}\n#lbPanel.smPagePanel #lbSs .smName{font-size:clamp(19px,6vw,25px);line-height:1.15}\n#lbPanel.smPagePanel #lbSs .smRegOpen{margin-top:3px}\n#lbPanel.smPagePanel #lbSs .smRegSchedule{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0;padding:8px 9px;border-radius:8px;background:#191f18}\n#lbPanel.smPagePanel #lbSs .smRegSchedule>div{min-width:0}\n#lbPanel.smPagePanel #lbSs .smRegSchedule small{display:block;color:#aeb6a7;font-size:10px;line-height:1.3}\n#lbPanel.smPagePanel #lbSs .smRegSchedule b{display:block;font-size:13px;font-weight:650;line-height:1.35;overflow-wrap:anywhere}\n#lbPanel.smPagePanel #lbSs .smRegCountdown{text-align:right;flex:0 1 auto}\n#lbPanel.smPagePanel #lbSs .smRegCountdown b{font-size:clamp(15px,5.5vw,23px);color:#b9df89;font-variant-numeric:tabular-nums;letter-spacing:.25px;white-space:nowrap}\n#lbPanel.smPagePanel #lbSs .smRegCountdown.urgent b{color:#e9c272}\n#lbPanel.smPagePanel #lbSs .smRegCountdown.wait b{font-size:12px;white-space:normal;letter-spacing:0}\n#lbPanel.smPagePanel #lbSs .smRegFacts{gap:5px}\n#lbPanel.smPagePanel #lbSs .smRegFacts>div,#lbPanel.smPagePanel #lbSs .smStatFacts>div{padding:7px 2px;border-radius:7px}\n#lbPanel.smPagePanel #lbSs .smRegFacts b{margin-top:2px;font-size:17px;line-height:1.2}\n#lbPanel.smPagePanel #lbSs .smRegPrize{margin-top:9px;font-size:12px;gap:4px}\n#lbPanel.smPagePanel #lbSs .smRegProgress{margin:8px 0 10px;height:4px}\n#lbPanel.smPagePanel #lbSs .smRegMain,#lbPanel.smPagePanel #lbSs .smRegManage{gap:6px}\n#lbPanel.smPagePanel #lbSs .smRegMain button,#lbPanel.smPagePanel #lbSs .smRegManage button{min-height:40px;margin:0!important;border-radius:8px!important}\n#lbPanel.smPagePanel #lbSs .smRegState{padding:8px 4px;border-radius:7px}\n#lbPanel.smPagePanel #lbSs .smTabs,#lbPanel.smPagePanel #lbSs .smPeriods{margin:6px 0;padding:3px;gap:3px;border-radius:8px}\n#lbPanel.smPagePanel #lbSs .smTabs button,#lbPanel.smPagePanel #lbSs .smPeriods button{min-height:40px;font-size:12px}\n#lbPanel.smPagePanel #lbSs .smRegHeading{font-size:16px;margin-bottom:8px}\n#lbPanel.smPagePanel #lbSs .smAdminHint{margin-top:6px;line-height:1.35}\n#lbPanel.smPagePanel #lbSs .smAdminHint:empty{display:none}\n#lbPanel.smPagePanel #lbSs .smRequestTitle{margin-top:12px;padding-top:10px}\n#lbPanel.smPagePanel #lbSs .smRequest{padding:8px;margin:5px 0}\n#lbPanel.smPagePanel #lbSs .smEmpty{padding:12px 4px}\n#lbPanel.smPagePanel #lbSs .smStatGroup{padding:9px 0;gap:6px}\n#lbPanel.smPagePanel #lbSs .smStatLegend{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;font-size:10px}\n#lbPanel.smPagePanel #lbSs .smStatLegend span:last-child{text-align:right}\n#lbPanel.smPagePanel #lbSs .smStatLegend span:nth-child(2){text-align:center}\n#lbPanel.smPagePanel #lbSs .smPerson{padding:8px 0}\n@media(max-width:350px){#lbPanel.smPagePanel #lbSs .smRegTop,#lbPanel.smPagePanel #lbSs .smRegSection{padding:8px!important}#lbPanel.smPagePanel #lbSs .smRegArt{width:60px;flex-basis:60px}#lbPanel.smPagePanel #lbSs .smRegFacts b{font-size:15px}#lbPanel.smPagePanel #lbSs .smRegCountdown b{font-size:16px}}";st.textContent+="\n#lbPanel.smPagePanel #lbSs .smHeader .smChatBtn{width:auto;min-width:72px;font-size:13px;line-height:1.2;padding:8px!important;background:#3b4832!important;color:#dcebc8!important;white-space:nowrap}\n#lbPanel.smPagePanel #lbSs .smStats{background:transparent!important;border:0!important;padding:0!important}\n#lbPanel.smPagePanel #lbSs .smStats>.smRegHeading{padding:6px 4px;font-size:19px}\n#lbPanel.smPagePanel #lbSs .smStatCard{background:#242b22;border:1px solid #414a39;border-radius:10px;margin:7px 0;padding:11px;gap:9px}\n#lbPanel.smPagePanel #lbSs .smStatTitle b{font-size:16px;display:block}\n#lbPanel.smPagePanel #lbSs .smStatTitle small,#lbPanel.smPagePanel #lbSs .smStatTotals small,#lbPanel.smPagePanel #lbSs .smStatRing small,#lbPanel.smPagePanel #lbSs .smStatResults small{display:block;color:#b6bdaf;font-size:11px}\n#lbPanel.smPagePanel #lbSs .smStatOverview{display:grid;grid-template-columns:minmax(0,1fr) 88px;align-items:center;gap:8px}\n#lbPanel.smPagePanel #lbSs .smStatTotals{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}\n#lbPanel.smPagePanel #lbSs .smStatTotals>div{text-align:center;background:#30372c;border-radius:7px;padding:10px 2px}\n#lbPanel.smPagePanel #lbSs .smStatTotals b{display:block;font-size:24px;line-height:1.2}\n#lbPanel.smPagePanel #lbSs .smStatRing{width:80px;aspect-ratio:1;border-radius:50%;background:conic-gradient(#91c261 var(--score),#41483b 0);display:grid;place-items:center;margin:auto}\n#lbPanel.smPagePanel #lbSs .smStatRing>div{width:66px;aspect-ratio:1;border-radius:50%;background:#242b22;display:flex;flex-direction:column;align-items:center;justify-content:center}\n#lbPanel.smPagePanel #lbSs .smStatRing b{font-size:17px;color:#b8dc91;line-height:1.25}\n#lbPanel.smPagePanel #lbSs .smStatResults{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));text-align:center;gap:4px}\n#lbPanel.smPagePanel #lbSs .smStatResults b{display:block;font-size:26px;line-height:1.1;font-variant-numeric:tabular-nums}\n#lbPanel.smPagePanel #lbSs .smStatReward{display:flex;justify-content:space-between;gap:6px;color:#d8c796;font-size:11px}\n#lbPanel.smPagePanel #lbSs .smStatNote{font-size:11px;color:#b6bdaf;padding:6px}\n#smChatOverlay{position:fixed;inset:0;z-index:2147480001;background:#0009;display:flex;align-items:flex-end;justify-content:center}\n#smChatOverlay .smChatSheet{width:min(100%,680px);height:min(75dvh,650px);box-sizing:border-box;border-radius:16px 16px 0 0;background:#21281f;color:#f3f1e9;display:flex;flex-direction:column;padding:12px 10px calc(10px + env(safe-area-inset-bottom,0px));gap:8px;font:14px system-ui}\n#smChatOverlay header{display:flex;align-items:center;justify-content:space-between;gap:8px}#smChatOverlay header small{display:block;color:#b6bdaf}\n#smChatOverlay button{border:0;border-radius:7px;background:#394735;color:#e5efdf;padding:8px;cursor:pointer;box-shadow:none;font:inherit}\n#smChatOverlay .smChatRule,#smChatOverlay .smChatNotice{font-size:11px;color:#b6bdaf}#smChatOverlay .smChatNotice:empty{display:none}\n#smChatOverlay .smChatList{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:7px}\n#smChatOverlay article{background:#2d3529;border-radius:9px;padding:8px;max-width:95%;box-sizing:border-box;align-self:flex-start;overflow-wrap:anywhere}#smChatOverlay article.mine{align-self:flex-end;background:#3b5132}#smChatOverlay article>div{display:flex;justify-content:space-between;gap:8px}#smChatOverlay article small{font-size:10px;color:#bcc3b4}#smChatOverlay article p{margin:5px 0;white-space:pre-wrap}#smChatOverlay footer{display:flex;gap:4px}#smChatOverlay footer:empty{display:none}#smChatOverlay footer button{font-size:10px;padding:3px 5px;background:#ffffff0d}\n#smChatOverlay form{display:flex;gap:6px;margin:0}#smChatOverlay input{flex:1;min-width:0;font:16px system-ui;background:#171e16;color:#fff;padding:10px;border:1px solid #48533e;border-radius:8px;box-sizing:border-box}#smChatOverlay form button{background:#78a64a;min-width:42px}#smChatOverlay button:disabled{opacity:.4}#smChatOverlay .smChatEmpty{text-align:center;margin:auto;color:#aeb6a7}\n";st.textContent+="\n#lbPanel.smPagePanel #lbSs .smChatBadge{background:#c74d46;color:#fff;font-size:10px;font-weight:700;display:inline-grid;place-items:center;min-width:17px;height:17px;border-radius:12px;padding:0 3px}\n#lbPanel.smPagePanel #lbSs .smChatBadge[hidden],#smChatOverlay [hidden]{display:none!important}\n#smChatOverlay .smChatSheet{height:min(83dvh,720px);max-height:100%;gap:8px}\n#smChatOverlay .smChatHead{display:flex!important;align-items:center;gap:9px;flex:none;padding:1px 0 7px;border-bottom:1px solid #414b39}\n#smChatOverlay .smChatHead>div{flex:1;min-width:0}#smChatOverlay .smChatHead b{display:block;font-size:16px}#smChatOverlay .smChatHead small{display:block;color:#b6bdaf;font-size:11px}\n#smChatOverlay .smChatHead button{min-width:35px;font-size:20px;padding:4px 8px}\n#smChatOverlay .smChatPin,#smChatOverlay .smChatReply{display:flex;align-items:center;gap:8px;padding:8px;background:#303c2a;border-radius:7px;flex:none}\n#smChatOverlay .smChatPin>div,#smChatOverlay .smChatReply>div{flex:1;min-width:0}\n#smChatOverlay .smChatPin b,#smChatOverlay .smChatReply b{display:block;color:#c6dba6;font-size:12px}\n#smChatOverlay .smChatPin small,#smChatOverlay .smChatReply small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#d1d8c8;font-size:11px}\n#smChatOverlay .smChatRow{display:flex;align-items:flex-end;gap:6px;max-width:95%;align-self:flex-start;min-width:0}\n#smChatOverlay .smChatRow.mine{align-self:flex-end;flex-direction:row-reverse}\n#smChatOverlay .smChatAvatar{width:32px;height:32px;flex:0 0 32px;border-radius:50%;position:relative;overflow:hidden;background:#506340;display:grid;place-items:center;font-weight:700}\n#smChatOverlay .smChatAvatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n#smChatOverlay .smChatRow article{max-width:none;min-width:0;flex:1;background:#303a2b;border-radius:12px 12px 12px 3px;align-self:auto}\n#smChatOverlay .smChatRow.mine article{background:#3d5132;border-radius:12px 12px 3px 12px}\n#smChatOverlay .smChatMeta{display:flex;align-items:start;gap:7px;justify-content:space-between}\n#smChatOverlay .smChatMeta b{font-size:12px;color:#e1d1a2;overflow-wrap:anywhere}#smChatOverlay .smChatMeta em{font-style:normal;font-size:10px;color:#e2c578}#smChatOverlay .smChatMeta small{white-space:nowrap}\n#smChatOverlay .smChatQuote{display:block!important;border-left:3px solid #93bd68;background:#ffffff0b;border-radius:4px;padding:5px 7px;margin:5px 0}\n#smChatOverlay .smChatQuote b,#smChatOverlay .smChatQuote small{display:block;font-size:11px;white-space:normal;overflow-wrap:anywhere;color:#c1d4ab}\n#smChatOverlay article footer{display:flex;gap:4px;flex-wrap:wrap}#smChatOverlay article footer button{font-size:12px;border-radius:12px;padding:3px 6px;min-height:24px;background:#ffffff12}#smChatOverlay article footer button.on{background:#597942;box-shadow:inset 0 0 0 1px #9ac26e}\n#smChatOverlay .smChatMenu{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin-top:7px}\n#smChatOverlay .smChatMenu button{font-size:11px;padding:7px;white-space:normal}\n#smChatOverlay .smChatEmoji{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:3px;flex:none}#smChatOverlay .smChatEmoji button{font-size:19px;padding:3px}\n#smChatOverlay form button[data-emoji-toggle]{background:#323e2b;min-width:35px;padding:5px;font-size:20px}\n@media(max-width:350px){#smChatOverlay .smChatRow{max-width:100%}#smChatOverlay .smChatAvatar{width:27px;height:27px;flex-basis:27px}#smChatOverlay .smChatEmoji{grid-template-columns:repeat(5,minmax(0,1fr))}}\n";st.textContent+="\n#lbPanel.smPagePanel #lbSs .smRegCompact{border:0!important;background:transparent!important;padding:8px 6px!important;overflow:visible!important;margin:2px 0!important}\n#lbPanel.smPagePanel #lbSs .smRegCompact .smRegHero{gap:8px;align-items:center}\n#lbPanel.smPagePanel #lbSs .smRegCompact .smRegArt{width:48px;flex:0 0 48px;border-radius:8px}\n#lbPanel.smPagePanel #lbSs .smRegCompact .smCoverFallback svg{width:32px;height:32px}\n#lbPanel.smPagePanel #lbSs .smRegCompact .smName{font-size:18px;margin:0 0 3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n#lbPanel.smPagePanel #lbSs .smHostLine{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px}\n#lbPanel.smPagePanel #lbSs .smRegCompact .smRegCountdown{min-width:0;max-width:42%;flex:0 1 auto}\n#lbPanel.smPagePanel #lbSs .smRegCompact .smRegCountdown b{display:block;font-size:clamp(16px,5vw,23px);line-height:1.25}\n#lbPanel.smPagePanel #lbSs .smRegCompact .smRegCountdown.wait b{font-size:11px;white-space:normal}\n#lbPanel.smPagePanel #lbSs .smRegCompact .smRegCountdown small{display:block;font-size:9px;white-space:normal;color:#aeb6a7}\n#lbPanel.smPagePanel #lbSs .smRegMore{position:relative;flex:none}\n#lbPanel.smPagePanel #lbSs .smRegMore summary{list-style:none;cursor:pointer;display:grid;place-items:center;width:34px;height:40px;font-size:23px;color:#d9ddcf}\n#lbPanel.smPagePanel #lbSs .smRegMore summary::-webkit-details-marker{display:none}\n#lbPanel.smPagePanel #lbSs .smRegMore>div{position:absolute;right:0;top:100%;z-index:8;padding:5px;background:#30372c;border-radius:8px;box-shadow:0 4px 12px #0008;min-width:115px}\n#lbPanel.smPagePanel #lbSs .smRegMore button{width:100%;min-height:40px;margin:0!important;white-space:nowrap}\n#lbPanel.smPagePanel #lbSs .smRegCompactFacts{display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px 10px;padding:9px 0 8px;margin-top:7px;border-top:1px solid #ffffff12;font-size:12px;color:#ded7c0}\n#lbPanel.smPagePanel #lbSs .smRegCompact .smRegMain:empty{display:none}\n#lbPanel.smPagePanel #lbSs .smRegCompact .smRegState{background:transparent;padding:2px 0;text-align:left;font-size:11px}\n#lbPanel.smPagePanel #lbSs .smRegPendingLine{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:6px;color:#ebce85;font-size:12px}\n#lbPanel.smPagePanel #lbSs .smRegPendingLine button{width:auto;flex:none;min-height:38px;padding:6px 10px!important}\n#lbPanel.smPagePanel #lbSs .smRegList{border:0!important;background:transparent!important;padding:10px 6px!important;margin-top:12px!important}\n#lbPanel.smPagePanel #lbSs .smRegList .smRegHeading{font-size:18px;margin:0 0 8px}\n#lbPanel.smPagePanel #lbSs .smRegList .smRegProgress{margin:0 0 10px;height:3px}\n#lbPanel.smPagePanel #lbSs .smRegList .smPerson{padding:11px 0;gap:9px}\n#lbPanel.smPagePanel #lbSs .smRegList button[data-tab=manage]{width:100%;margin:12px 0 0!important;min-height:42px}\n#lbPanel.smPagePanel #lbSs .smTabs:has(+.smRegList),#lbPanel.smPagePanel #lbSs .smRegCompact+.smTabs{background:transparent!important;padding:0;border-radius:0;border-bottom:1px solid #ffffff15;gap:2px}\n#lbPanel.smPagePanel #lbSs .smRegCompact+.smTabs button{background:transparent!important;border-radius:0!important;border-bottom:2px solid transparent!important}\n#lbPanel.smPagePanel #lbSs .smRegCompact+.smTabs button.grn{background:transparent!important;border-bottom-color:#94bd6d!important;color:#b9dc95!important}\n#smChatOverlay .smChatMenu[hidden]{display:none!important}\n@media(max-width:350px){#lbPanel.smPagePanel #lbSs .smRegCompact .smRegArt{width:40px;flex-basis:40px}#lbPanel.smPagePanel #lbSs .smRegCompact .smName{font-size:16px}#lbPanel.smPagePanel #lbSs .smRegCompactFacts{font-size:11px;gap:5px}#lbPanel.smPagePanel #lbSs .smRegMore summary{width:28px}}#lbPanel.smPagePanel #lbSs .smPerson,#lbSs .smReqBar{display:flex;align-items:center;gap:10px;height:46px;padding:0 2px;border-bottom:1px solid #ffffff0f;margin:0}#lbSs .smPerson:nth-of-type(even){background:rgba(255,255,255,.028)}#lbSs .smReqBar{background:rgba(129,182,76,.10)}#lbPanel.smPagePanel #lbSs .smPersonNo{width:16px;text-align:right;color:#857c70;font-size:12px;font-weight:700;flex:none;min-width:0}#lbPanel.smPagePanel #lbSs .smPersonAvatar{position:relative;width:30px;height:30px;border-radius:5px;overflow:hidden;font-size:13px;font-weight:800;color:#fff;flex:none}#lbSs .smPersonAvatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}#lbSs .smPersonText{flex:1;min-width:0;display:flex;align-items:baseline;gap:7px;font-size:14px;overflow:hidden}#lbSs .smPersonText b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#lbSs .smPersonText i{font-style:normal;font-size:12px;font-weight:600;color:#9a9185;flex:none;white-space:nowrap}#lbSs .smPersonText i u{text-decoration:none;font-size:9px;letter-spacing:.3px;color:#7d7468;margin-right:2px}#lbSs .smMe{background:#45502f;color:#d6e8bd;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:700;flex:none}#lbPanel.smPagePanel #lbSs .smPersonReady{display:flex;align-items:center;gap:3px;background:none;padding:0;font-size:11px;font-weight:700;color:#9ccf72;flex:none}#lbSs .smIco{width:13px;height:13px;flex:none}#lbSs .smPersonReady .smIco{width:11px;height:11px;stroke-width:3.4}#lbSs .smKick{display:grid;place-items:center;background:#ffffff12;border:0;border-radius:5px;width:26px;height:26px;color:#9a9185;flex:none;padding:0;cursor:pointer}#lbSs .smKick:active{background:#6e2a2a;color:#ffd9d9}#lbSs .smReqOk,#lbSs .smReqNo{display:grid;place-items:center;border:0;border-radius:5px;width:28px;height:28px;flex:none;padding:0;cursor:pointer}#lbSs .smReqOk{background:#81B64C;box-shadow:inset 0 -2px 0 #5D8A2F;color:#fff}#lbSs .smReqNo{background:#ffffff14;color:#9a9185}#lbSs .smReqOk .smIco{width:15px;height:15px}#lbSs .smSum{display:block;padding:9px 2px 4px;font-size:10.5px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#9a9185;background:none;border:0;border-radius:0;margin:0}#lbSs .smAdmBar{display:flex;gap:8px;margin:6px 0 7px}#lbSs .smAdmBar button{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:6px;padding:11px 0;font-size:13.5px;font-weight:700;border:0;box-shadow:inset 0 -3px 0 rgba(0,0,0,.28)}#lbSs .smAdmBar button[disabled]{background:#ffffff0f!important;background-image:none!important;color:#8d8578!important;box-shadow:inset 0 -3px 0 rgba(0,0,0,.28)!important;opacity:1;text-shadow:none!important}#lbSs .smCancel button.lnk{background:none;border:0;color:#c08580;font-size:12.5px;font-weight:600;padding:13px 0;width:100%;cursor:pointer}#lbPanel.smPagePanel #lbSs .smRegHeading{font-size:15px;font-weight:800}#lbPanel.smPagePanel #lbSs .smRequestTitle{display:flex;align-items:center;justify-content:space-between;font-size:10.5px!important;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#9a9185;border-top:0;margin:9px 0 0;padding:0 2px 4px}#lbSs .smRequestTitle span{color:#e9c45c}#lbSs .smRegState{display:flex;align-items:center;gap:6px;color:#c2de9d;font-size:12px;font-weight:650}#lbSs .smRegState .smIco{width:13px;height:13px;color:#e9c45c}#lbSs .smRegCompactFacts{display:flex;gap:0;padding:0;margin-top:9px;border-top:1px solid #ffffff14;border-bottom:1px solid #ffffff14;background:rgba(255,255,255,.03)}#lbSs .smRegCompactFacts span{display:flex;flex-direction:column;align-items:center;gap:2px;flex:1;padding:8px 0;border-right:1px solid #ffffff10;text-align:center}#lbSs .smRegCompactFacts span:last-child{border-right:0}#lbSs .smRegCompactFacts span u{text-decoration:none;font-size:8.5px;letter-spacing:.5px;text-transform:uppercase;color:#9a9185;font-weight:700}#lbSs .smRegCompactFacts span b{display:flex;align-items:center;gap:4px;font-size:13px;font-weight:700;color:#efe7da}#lbSs .smRegCompactFacts span b.g{color:#e9c45c}#lbSs .smRegCompactFacts span b.n{color:#9ccf72}#lbSs .smRegProgress{height:4px;border-radius:2px}#lbSs [data-a=\"smtab\"]{display:flex;align-items:center;justify-content:center;gap:6px}#lbSs [data-a=\"smtab\"] .smIco{width:14px;height:14px}\n";document.head.appendChild(st);
    }
    setInterval(function(){if(document.hidden||curTab!=="s")return;var box=$("lbSs");if(!box)return;box.querySelectorAll(".smClock.ticking[data-ms]").forEach(function(el){if(el.dataset.ms!=="")el.textContent=fmtMs(Math.max(0,Number(el.dataset.ms)-(Date.now()-Number(el.dataset.at))));});},250);
    function masterJoinState(sm,uid){
      if(!sm||sm.status!=="reg"||!uid)return "closed";
      if(smRole(sm,uid)==="host")return "host";
      if(sm.test)return "closed";
      if((sm.players||[]).some(p=>String(p.uid)===String(uid)))return "joined";
      if(sm.private&&sm.private.pending)return "pending";
      if((sm.players||[]).length>=sm.max)return "full";
      return "join";
    }
    window.lbMasterJoinState=masterJoinState;
    // ✕ Ro'yxatdan chiqish — turnir ro'yxati ochiq bo'lganda
    window.lbMasterLeave=function(id){ sendMsg({type:"lbSLeave",sid:String(id)}); };
    // ➤ Guruhga yuborish — havola to'g'ridan-to'g'ri shu master-klassni ochadi (startapp=lbs_<id>)
    window.lbMasterShare=function(id){
      if (!S.me?.adm) return;
      var sm=(S.simuls||[]).find(function(x){return String(x.id)===String(id);})||{};
      var base=(window.TG_APP_LINK||'https://t.me/DraughtsPRObot/play').replace(/\/$/,'');
      var link=base+'?startapp=lbs_'+encodeURIComponent(String(id));
      var txt='\u265B Master-klass: '+(sm.name||'turnir')
        +(sm.tc?' \u00B7 '+sm.tc:'')
        +(sm.startAt?' \u00B7 '+new Date(sm.startAt+18000000).toISOString().slice(0,16).replace('T',' ')+' (Toshkent)':'')
        +'\nRo\u2018yxatdan o\u2018tish uchun bosing';
      var u='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(txt);
      try{ var T=window.Telegram&&Telegram.WebApp; if(T&&T.openTelegramLink)T.openTelegramLink(u); else window.open(u,'_blank','noopener'); }catch(e){ window.open(u,'_blank','noopener'); }
    };
    window.lbMasterOpen=function(id,join,watch){
      var sm=(S.simuls||[]).find(x=>String(x.id)===String(id));
      if(!watch&&join&&masterJoinState(sm,S.me&&S.me.uid)==="join")sendMsg({type:"lbSJoin",sid:id});
      if(watch)smListMode[String(id)]=sm&&sm.status==="reg"?"players":"boards";
      smSelected=String(id);smHistory=false;
      if(window.lbNav)window.lbNav.open("s");
      if(panel)panel.scrollTop=0;
    };
    function smPageTabs(id,mode,items){
      return '<div class="smTabs">'+items.map(a=>'<button type="button" data-a="smtab" data-id="'+esc(id)+'" data-tab="'+a[0]+'" class="'+(mode===a[0]?'grn':'sec')+'">'+a[1]+'</button>').join('')+'</div>';
    }
    function smScoreHtml(sc,active){return '<div class="smScore">'+[['Jarayonda',active],['G‘alaba',sc.w],['Durrang',sc.d],['Mag‘lubiyat',sc.l]].map(a=>'<div><b>'+Number(a[1]||0)+'</b>'+a[0]+'</div>').join('')+'</div>';}
    var smChatSeen={};
    function smChatKey(id){return "smChatSeen:"+String(S.me&&S.me.uid||"")+":"+id;}
    function smChatSeenAt(id){var k=smChatKey(id);if(smChatSeen[k]===undefined){try{smChatSeen[k]=Number(localStorage.getItem(k))||0;}catch(e){smChatSeen[k]=0;}}return smChatSeen[k];}
    function smChatUnread(id){return ((S.masterChatUnread||{})[id]||[]).filter(t=>Number(t)>smChatSeenAt(id)).length;}
    function smChatMark(id,at){var k=smChatKey(id),n=Math.max(smChatSeenAt(id),Number(at)||0);smChatSeen[k]=n;try{localStorage.setItem(k,String(n));}catch(e){}var b=document.querySelector(".smChatBtn .smChatBadge");if(b){var count=smChatUnread(id);b.hidden=!count;b.textContent=count>99?"99+":count;}}
    function smChatClose(){var el=$("smChatOverlay");if(el)el.remove();}
    function smChatSetReply(el,x){el.__reply=x||null;var r=el.querySelector(".smChatReply");r.hidden=!x;r.querySelector("b").textContent=x?x.name:"";r.querySelector("small").textContent=x?x.text:"";}
    function smChatSend(el,act,extra){if(!ready||!ws||ws.readyState!==1){el.querySelector(".smChatNotice").textContent="Server bilan aloqa yo‘q.";return false;}sendMsg(Object.assign({type:"lbSMChat",sid:el.dataset.sid,act},extra||{}));return true;}
    function smChatOpen(id){
      smChatClose();var sm=(S.simuls||[]).find(x=>String(x.id)===String(id));if(!sm||sm.test)return;
      var el=document.createElement("div");el.id="smChatOverlay";el.dataset.sid=String(id);
      el.innerHTML='<section class="smChatSheet" role="dialog" aria-label="Master-klass chati"><div class="smChatHead"><button type="button" data-close aria-label="Yopish">‹</button><div><b>💬 Master-klass chati</b><small>'+esc(sm.name)+'</small></div><button type="button" data-close aria-label="Yopish">×</button></div><div class="smChatPin" hidden><span>📌</span><div><b>Qadalgan xabar</b><small></small></div><button type="button" data-pin-close>×</button></div><div class="smChatRule">O‘yin haqida yozing. Shaxsiy ma’lumotlar va havolalarni yubormang.</div><div class="smChatList" role="log"></div><div class="smChatNotice" role="status">Yuklanmoqda…</div><div class="smChatReply" hidden><span>↩</span><div><b></b><small></small></div><button type="button" data-reply-close>×</button></div><div class="smChatEmoji" hidden>'+["😀","😂","👍","❤️","🔥","👏","🤝","🏆","♟️","💪","🎉","😎","😊","👑","✅"].map(e=>'<button type="button" data-emoji="'+e+'">'+e+'</button>').join("")+'</div><form><button type="button" data-emoji-toggle aria-label="Emoji">😊</button><input maxlength="200" autocomplete="off" placeholder="Xabar yozing…" aria-label="Xabar" disabled><button type="submit" aria-label="Yuborish" disabled>➤</button></form></section>';
      document.body.appendChild(el);el.querySelectorAll("[data-close]").forEach(b=>b.onclick=smChatClose);el.onclick=e=>{if(e.target===el)smChatClose();};
      el.querySelector("[data-reply-close]").onclick=()=>smChatSetReply(el,null);
      el.querySelector("[data-pin-close]").onclick=()=>{el.__hiddenPin=el.__pin&&el.__pin.id;el.querySelector(".smChatPin").hidden=true;};
      el.querySelector("[data-emoji-toggle]").onclick=()=>{var p=el.querySelector(".smChatEmoji");p.hidden=!p.hidden;};
      el.querySelector(".smChatEmoji").onclick=e=>{var b=e.target.closest("[data-emoji]"),input=el.querySelector("input");if(!b||input.disabled)return;input.value=(input.value+b.dataset.emoji).slice(0,200);input.focus();};
      el.querySelector("form").onsubmit=e=>{e.preventDefault();var input=el.querySelector("input"),tx=input.value.trim();if(!tx||input.disabled||el.__sending)return;el.__pending=tx;if(smChatSend(el,"send",{text:tx,re:el.__reply?el.__reply.id:""})){el.__sending=true;el.querySelector('[type=submit]').disabled=true;setTimeout(()=>{if(el.isConnected&&el.__sending){el.__sending=false;el.querySelector('[type=submit]').disabled=input.disabled;}},5000);}};
      el.querySelector(".smChatList").addEventListener("error",e=>{if(e.target.tagName==="IMG")e.target.remove();},true);
      el.querySelector(".smChatList").onclick=e=>{var btn=e.target.closest("button[data-act]");if(!btn)return;var act=btn.dataset.act,x=(el.__messages||[]).find(m=>m.id===btn.dataset.mid);
        if(act==="menu"){var menu=btn.closest("article").querySelector(".smChatMenu"),opening=menu.hidden;el.querySelectorAll(".smChatMenu").forEach(y=>y.hidden=true);menu.hidden=!opening;return;}if(!x)return;
        if(act==="reply"){smChatSetReply(el,x);el.querySelector("input").focus();}
        else if(act==="copy"){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(x.text).then(()=>el.querySelector(".smChatNotice").textContent="Nusxa olindi.").catch(()=>{});else el.querySelector(".smChatNotice").textContent="Nusxa olish mavjud emas.";}
        else if(act==="react"){smChatSend(el,act,{mid:x.id,emoji:btn.dataset.emoji});return;}
        else if(act==="report"){var reason=prompt("Shikoyat sababi: 1 — haqorat, 2 — spam, 3 — boshqa","1");if(reason!==null)smChatSend(el,act,{mid:x.id,reason:reason==="1"?"insult":reason==="2"?"spam":"other"});}
        else if(act==="pin")smChatSend(el,act,{mid:x.id});
        else if((act==="delete"||act==="block")&&confirm(act==="delete"?"Xabar o‘chirilsinmi?":"Ishtirokchining yozishi bloklansinmi?"))smChatSend(el,act,{mid:x.id});
        el.querySelectorAll(".smChatMenu").forEach(y=>y.hidden=true);
      };
      smChatSend(el,"get");
    }
    function smChatRender(m){
      var el=$("smChatOverlay");if(!el||el.dataset.sid!==String(m.sid))return;
      var notice=el.querySelector(".smChatNotice"),input=el.querySelector("input"),btn=el.querySelector('[type=submit]'),list=el.querySelector(".smChatList");
      if(m.sent||m.error)el.__sending=false;input.disabled=!m.canWrite;btn.disabled=input.disabled||!!el.__sending;
      if(m.sent&&input.value.trim()===el.__pending){input.value="";smChatSetReply(el,null);el.querySelector(".smChatEmoji").hidden=true;}
      if(m.error||m.notice)notice.textContent=m.error||m.notice;else if(!m.canWrite)notice.textContent="Chat hozir faqat o‘qish uchun.";else if(m.sent||notice.textContent==="Yuklanmoqda…")notice.textContent="";
      if(!Array.isArray(m.messages)){list.innerHTML="";el.__messages=[];el.querySelector(".smChatPin").hidden=true;smChatSetReply(el,null);return;}
      el.__messages=m.messages;el.__pin=m.pin;var pin=el.querySelector(".smChatPin");pin.hidden=!m.pin||el.__hiddenPin===m.pin.id;if(m.pin)pin.querySelector("small").textContent=m.pin.name+" — "+m.pin.text;
      if(m.participants!=null){var sm=(S.simuls||[]).find(x=>String(x.id)===el.dataset.sid);el.querySelector(".smChatHead small").textContent=(sm?sm.name:"Master-klass")+" · "+m.participants+" ishtirokchi";}
      smChatMark(m.sid,Math.max(0,...m.messages.map(x=>Number(x.at)||0)));
      var html=m.messages.map(x=>{
        var mid=esc(x.id),name=String(x.name||"Ishtirokchi"),avatar=/^\/api\/av\/\d+$/.test(x.avatar||"")?'<img src="'+esc(x.avatar)+'" alt="">':"";
        var action=(a,t)=>'<button type="button" data-act="'+a+'" data-mid="'+mid+'">'+t+'</button>';
        var quote=x.reply?'<div class="smChatQuote"><b>'+esc(x.reply.name)+'</b><small>'+esc(x.reply.text)+'</small></div>':"";
        var reactions=(x.reactions||[]).map(r=>'<button type="button" class="'+(r.mine?'on':'')+'" data-act="react" data-mid="'+mid+'" data-emoji="'+esc(r.emoji)+'">'+esc(r.emoji)+(r.count?' '+Number(r.count):'')+'</button>').join("");
        return '<div class="smChatRow '+(x.mine?'mine':'')+'"><span class="smChatAvatar">'+esc(Array.from(name.trim())[0]||"?")+avatar+'</span><article><div class="smChatMeta"><b>'+esc(name)+(x.role==="host"?' <em>👑 Mezbon</em>':x.role==="admin"?' <em>🛡 Admin</em>':'')+'</b><small>'+new Date(Number(x.at)||0).toLocaleTimeString("uz-UZ",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Tashkent"})+'</small></div>'+quote+'<p>'+esc(x.text)+'</p><footer>'+reactions+action("menu","⋮")+'</footer><div class="smChatMenu" hidden>'+action("reply","↩ Javob berish")+action("copy","Nusxa olish")+(!x.mine?action("report","⚑ Shikoyat"):"")+(m.manage?action("pin",m.pin&&m.pin.id===x.id?"Qadashni olib tashlash":"📌 Qadash"):"")+(x.canDelete?action("delete","O‘chirish"):"")+(x.canBlock?action("block","Bloklash"):"")+'</div></article></div>';
      }).join("")||'<div class="smChatEmpty">Hali xabarlar yo‘q.</div>';
      if(list.__h!==html){var bottom=list.scrollHeight-list.scrollTop-list.clientHeight<80,menu=list.querySelector(".smChatMenu:not([hidden])"),mid=menu&&menu.querySelector("button")&&menu.querySelector("button").dataset.mid;list.innerHTML=html;list.__h=html;if(mid){var row=[...list.querySelectorAll(".smChatMenu")].find(y=>y.querySelector("button")&&y.querySelector("button").dataset.mid===mid);if(row)row.hidden=false;}if(bottom||m.sent)list.scrollTop=list.scrollHeight;}
    }
    setInterval(function(){var el=$("smChatOverlay");if(!el||document.hidden)return;if(curTab!=="s"||!panelOpen||String(smSelected)!==el.dataset.sid){smChatClose();return;}if(ready&&ws&&ws.readyState===1)smChatSend(el,"get");},2500);
    function smHeaderHtml(selected){
      var chat=selected&&selected.master&&!selected.test&&(smRole(selected,S.me&&S.me.uid)!=="viewer"||S.me&&S.me.adm),n=chat?smChatUnread(selected.id):0;
      return '<div class="smHeader"><button type="button" class="sec" data-a="smback" aria-label="Orqaga">‹</button><b>'+(selected?'Master-klass':'Master-klasslar')+'</b>'+(selected?(chat?'<button type="button" class="sec smChatBtn" data-a="smchat" data-id="'+esc(selected.id)+'" aria-label="Master-klass chati">💬 Chat <span class="smChatBadge"'+(n?'':' hidden')+'>'+(n>99?'99+':n)+'</span></button>':''):'<button class="sec" data-a="smhistory">'+(smHistory?'Jonli':'Tarix')+'</button>')+'</div>';
    }
    function smCommitHtml(box,html){
      var tpl=document.createElement('template');tpl.innerHTML=html;
      var grid=tpl.content.querySelector('.smGrid'),old=box.querySelector('.smGrid');
      if(grid){
        var cards=[...grid.children],prev=old?[...old.children]:[];
        var marker=document.createElement('div');marker.className='smGrid';
        grid.replaceWith(marker);var shell=tpl.innerHTML;
        if(old&&box.__smShell===shell&&cards.length===prev.length&&cards.every((x,i)=>x.dataset.key===prev[i].dataset.key)){
          cards.forEach((x,i)=>{
            var y=prev[i];
            if(y.className!==x.className||y.dataset.a!==x.dataset.a||y.disabled!==x.disabled){y.replaceWith(x);return;}
            y.setAttribute('aria-label',x.getAttribute('aria-label'));
            var aa=[...x.children],bb=[...y.children];
            aa.forEach((n,j)=>{
              var o=bb[j];if(!o)return;
              if(n.classList.contains('smBoardClock')){
                var nc=n.querySelector('.smClock'),oc=o.querySelector('.smClock');
                if(nc&&oc&&n.firstElementChild&&o.firstElementChild&&n.firstElementChild.textContent===o.firstElementChild.textContent){oc.className=nc.className;oc.dataset.ms=nc.dataset.ms;oc.dataset.at=nc.dataset.at;oc.textContent=nc.textContent;return;}
              }
              if(n.outerHTML!==o.outerHTML)o.replaceWith(n);
            });
          });return;
        }
        marker.replaceWith(grid);box.__smShell=shell;
      }else{box.__smShell=null;if(box.__smHtml===html&&!old)return;}
      box.__smHtml=html;box.replaceChildren(tpl.content);
    }
    function smRegCountdown(at,now){
      var n=Number(at);
      if(!Number.isFinite(n)||n<=0)return {value:'Vaqt belgilanmagan',waiting:true};
      var left=Math.ceil((n-now)/1000);
      if(left<=0)return {value:'Boshlanishi kutilmoqda',waiting:true};
      var pad=x=>String(x).padStart(2,'0'),d=Math.floor(left/86400);
      return {value:(d?d+' kun ':'')+pad(Math.floor(left%86400/3600))+':'+pad(Math.floor(left%3600/60))+':'+pad(left%60),urgent:left<=60};
    }
    function smRegTick(box,now){
      if(!box)return;
      var el=box.querySelector('.smRegCountdown[data-start-at]');
      if(el){var t=smRegCountdown(el.dataset.startAt,now),b=el.querySelector('b');
        if(b&&b.textContent!==t.value)b.textContent=t.value;
        el.classList.toggle('urgent',!!t.urgent);el.classList.toggle('wait',!!t.waiting);
      }
      var start=box.querySelector('.smRegManage button[data-sm-start]');
      if(start){var count=Number(start.dataset.smPlayers),at=Number(start.dataset.smStart),enabled=count>0&&(!at||at<=now);
        start.disabled=!enabled;
        var hint=box.querySelector('.smAdminHint'),msg=enabled?'':count>0?smStartHint(at):'Kamida bitta ishtirokchi kerak.';
        if(hint&&hint.textContent!==msg)hint.textContent=msg;
      }
    }
    setInterval(function(){if(!document.hidden&&curTab==="s"&&document.body.classList.contains("smPage"))smRegTick($("lbSs"),Date.now());},1000);
    document.addEventListener("visibilitychange",function(){if(!document.hidden&&curTab==="s")smRegTick($("lbSs"),Date.now());});
    // 🎨 ism/uid bo'yicha doimiy avatar rangi — ro'yxatda yuzlar ajralib tursin
    // 🖼 master-klass ekrani uchun tekis belgilar — emoji har telefonda har xil chiqadi
    var SMI={
      clock:'<svg class="smIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2" stroke-linecap="round"/></svg>',
      crown:'<svg class="smIco" viewBox="0 0 24 24" fill="currentColor"><path d="M3 7l4 4 5-7 5 7 4-4v11H3z"/></svg>',
      cup:'<svg class="smIco" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12v3a6 6 0 01-5 5.9V15h3v3H8v-3h3v-3.1A6 6 0 016 6zM3 5h2v2a3 3 0 01-2-2zm16 0h2a3 3 0 01-2 2z"/></svg>',
      hand:'<svg class="smIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12l4-4 5 4 5-4 4 4-6 6-3-2-3 2z"/></svg>',
      ppl:'<svg class="smIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="9" cy="8" r="3.4"/><path d="M3 20a6 6 0 0112 0M17 11a3 3 0 100-6M18 20a5.6 5.6 0 00-2-4.3"/></svg>',
      bars:'<svg class="smIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
      play:'<svg class="smIco" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z"/></svg>',
      ok:'<svg class="smIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>',
      x:'<svg class="smIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
    };
    // rasm faqat premiumda beriladi (store.avOf) — yo'q bo'lsa 404 qaytadi va harf ko'rinib turaveradi
    function smAvi(uid,name,cls){var L=esc(Array.from(String(name||'?').trim())[0]||'?');
      return '<span class="'+(cls||'smPersonAvatar')+'" style="background:'+smAvC(uid||name)+'">'+L
        +(uid?'<img src="/api/av/'+encodeURIComponent(uid)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'</span>';}
    function smAvC(k){var t=String(k||''),x=0;for(var i=0;i<t.length;i++)x=(x*31+t.charCodeAt(i))>>>0;return 'hsl('+((x*137)%360)+' 42% 38%)';}
    function smStartHint(ms){try{var d=new Date(Number(ms)+18000000);if(!Number(ms)||isNaN(d))return 'Boshlanish vaqti belgilanmagan.';return d.toISOString().slice(11,16)+' da boshlanadi';}catch(e){return 'Belgilangan boshlanish vaqtini kuting.';}}
    function smRegHtml(s,me,admin){
      var role=smRole(s,me),host=role==="host",manage=host||admin,priv=s.private||{},js=masterJoinState(s,me);
      var req=Array.isArray(priv.requests)?priv.requests:[],players=s.players||[],ready=players.filter(p=>p.ready).length,id=esc(s.id);
      var mode=smListMode[s.id]||"players";
      if(!["players","stats"].includes(mode))mode="players";   // «Boshqaruv» tabi olib tashlandi: mezbon amallari ro'yxat ichida
      var button=(act,label,cls,extra="")=>'<button type="button" class="'+cls+'" data-a="'+act+'" data-id="'+id+'" '+extra+'>'+label+'</button>';
      var cover=s.coverUrl?'<img class="smCover" src="'+esc(s.coverUrl)+'" alt="Master-klass">':'<span class="smCover smCoverFallback"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 18 22 29 32 12 42 29 54 18 47 46H17Z M18 53H46" fill="none" stroke="#d8b966" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/></svg></span>';
      var at=s.startAt?new Date(Number(s.startAt)+18000000):null;
      var date=at&&!isNaN(at)?at.toISOString().slice(8,10)+'.'+at.toISOString().slice(5,7)+'.'+at.toISOString().slice(0,4)+' · '+at.toISOString().slice(11,16):"Belgilanmagan";
      var h='<section class="smRegTop smRegCompact"><div class="smRegHero"><div class="smRegArt">'+cover+'</div><div class="smRegInfo"><div class="smName">'+esc(s.name)+'</div><div class="smMeta smHostLine">👑 '+esc(s.hostName)+'</div></div><div class="smRegCountdown" data-start-at="'+(Number(s.startAt)||0)+'"><small>'+esc(date)+'</small><b></b></div>'+(S.me?.adm?'<details class="smRegMore"><summary aria-label="Boshqa amallar">⋯</summary><div>'+button("slink","↗ Ulashish","sec",'data-n="'+esc(s.name)+'"')+'</div></details>':'')+'</div><div class="smRegCompactFacts"><span><u>Ishtirokchi</u><b>'+SMI.clock+esc(s.tc)+'</b></span><span><u>Mezbon</u><b class="g">'+SMI.crown+esc(s.hostTc||((Number(String(s.tc).split("+")[0])+Number(s.bonus||0))+"+"+String(s.tc).split("+")[1]))+'</b></span>';
      if(s.winReward||s.drawReward)h+='<span><u>G‘olibga</u><b class="g">'+SMI.cup+Number(s.winReward||0)+'</b></span><span><u>Durangga</u><b class="n">'+SMI.hand+Number(s.drawReward||0)+'</b></span>';
      h+='</div><div class="smRegMain">';
      if(host)h+='<div class="smRegState">'+SMI.crown+'Siz mezbonsiz</div>';
      else if(js==="joined"){h+=button("smready",priv.ready?"✓ Tayyorman":"Tayyorman","grn",'data-ok="'+(priv.ready?"0":"1")+'"')+button("sl","Chiqish","sec");}
      else if(js==="pending")h+='<div class="smRegPendingLine"><span>⏳ Tasdiq kutilmoqda</span>'+button("sl","Bekor qilish","sec")+'</div>';
      else if(js==="join")h+=button("sj","＋ Qo‘shilish","grn");
      else if(js==="full")h+='<div class="smRegState">Joylar to‘lgan</div>';
      h+='</div></section>';
      h+=smPageTabs(s.id,mode,[["players",SMI.ppl+"Ishtirokchilar"],["stats",SMI.bars+"Statistika"]]);
      if(mode==="stats")return h+masterStatsHtml(s);
      h+='<section class="smRegSection smRegList">';
      {
        var canStart=players.length>0&&(!s.startAt||Number(s.startAt)<=Date.now());
        h+='<div class="smRegHeading">Ishtirokchilar <span>'+players.length+'/'+Number(s.max||0)+'</span></div><div class="smRegProgress"><i style="width:'+Math.min(100,100*players.length/Math.max(1,s.max||1))+'%"></i></div>';
        // 👑 mezbon amallari — avval alohida «Boshqaruv» tabida edi, endi shu ro'yxat ustida
        if(manage){
          h+='<div class="smAdmBar">'+button("ss",SMI.play+"Boshlash","grn",'data-sm-start="'+(Number(s.startAt)||0)+'" data-sm-players="'+players.length+'" '+(canStart?"":"disabled"))+button("smedit","Tahrirlash","sec")+(S.me?.adm?button("smannounce","E’lon","sec"):'')+'</div>'+(S.me?.adm?'<div class="smAdmBar">'+button("smannall",s.dmAt?"Bot a’zolariga yuborilgan":"Bot a’zolariga yuborish","sec",s.dmAt?"disabled":"")+'</div>':'');
          h+='<div class="smMeta smAdminHint">'+(canStart?"":players.length?smStartHint(s.startAt):"Kamida bitta ishtirokchi kerak.")+'</div>';
          if(req.length){
            h+='<div class="smRegHeading smRequestTitle">Qo‘shilish so‘rovlari <span>'+req.length+'</span></div>';
            req.forEach(function(q){var rn=String(q.name||"O‘yinchi");
              h+='<div class="smReqBar">'+smAvi(q.uid,rn)
               +'<div class="smPersonText"><b>'+esc(rn)+'</b><i><u>ELO</u>'+Number(q.elo||0)+'</i></div>'
               +'<button type="button" class="smReqOk" data-a="smdecide" data-id="'+id+'" data-u="'+esc(q.uid)+'" data-ok="1" title="Qabul qilish">'+SMI.ok+'</button>'
               +'<button type="button" class="smReqNo" data-a="smdecide" data-id="'+id+'" data-u="'+esc(q.uid)+'" data-ok="0" title="Rad etish">'+SMI.x+'</button></div>';});
          }
        }
        if(!players.length)h+='<div class="smEmpty">Hali ishtirokchilar yo‘q.</div>';
        else h+='<div class="smSum">'+ready+' kishi tayyor · '+(players.length-ready)+' kishi kutilmoqda</div>';
        players.forEach(function(q,i){var name=String(q.name||"O‘yinchi"),self=String(q.uid)===me;
          h+='<div class="smPerson"><span class="smPersonNo">'+(i+1)+'</span>'+smAvi(q.uid,name)
           +'<div class="smPersonText"><b>'+esc(name)+'</b>'+(self?'<span class="smMe">Siz</span>':'')+'<i><u>ELO</u>'+Number(q.elo||0)+'</i></div>'
           +(q.ready?'<span class="smPersonReady on">'+SMI.ok+'Tayyor</span>':'')
           +(manage&&!self?'<button type="button" class="smKick" data-a="sk" data-id="'+id+'" data-u="'+esc(q.uid)+'" data-n="'+esc(name)+'" title="Chiqarish">'+SMI.x+'</button>':'')
           +'</div>';});
        if(manage)h+='<div class="smCancel">'+button("sc","Master-klassni bekor qilish","lnk")+'</div>';
      }
      return h+'</section>';
    }
    function renderSimuls() {
      var box = $("lbSs");
      if (!box) return;
      smBoardCss();
      var me = S.me ? String(S.me.uid) : "";
      var ss = S.simuls || [];
      var selected=ss.find(x=>String(x.id)===smSelected);
      // Creation acknowledgment can arrive before lbState. Retain the selected ID.
      if(smSelected&&!selected){smCommitHtml(box,smHeaderHtml(true)+'<div class="smEmpty">Master-klass ma’lumotlari yuklanmoqda yoki tadbir mavjud emas.</div>');return;}
      if(Date.now()-masterStatsAt>15000){masterStatsAt=Date.now();sendMsg({type:"lbSMStats",period:masterPeriod});}
      if (!ss.length) { smCommitHtml(box,smHeaderHtml(null)+"<div class=\"smEmpty\">Hozircha Master-klass yo‘q.</div>"); return; }
      var order = { running: 0, reg: 1, finished: 2, cancelled: 3 };
      ss = ss.slice().sort(function (a, b) { return order[a.status] - order[b.status]; });
      var h=smHeaderHtml(selected);
      if(!selected){
        var entries=ss.filter(x=>smHistory?["finished","cancelled"].includes(x.status):["reg","running"].includes(x.status));
        h+=entries.map(x=>'<div class="card"><b>'+esc(x.name)+'</b><div class="muted">'+esc(x.hostName)+' · '+esc(x.tc)+(x.test?' · 🧪 Yopiq sinov':'')+'</div><button class="grn" data-a="smopen" data-id="'+esc(x.id)+'">'+smAction(x,me)+'</button></div>').join("");
        smCommitHtml(box,h+(entries.length?'':'<div class="smEmpty">Master-klass mavjud emas</div>')+masterStatsHtml());return;
      }
      if(selected.master&&!selected.test&&selected.status==="reg"){
        smCommitHtml(box,h+smRegHtml(selected,me,!!(S.me&&S.me.adm)||!!window.__isAdmin));smRegTick(box,Date.now());applyHl();return;
      }
      ss=[selected];
      ss.forEach(function (s) {
        var host = smRole(s,me)==="host";
        var joined = s.players.some(function (p) { return String(p.uid) === me; });
        var stTxt = s.status === "reg" ? "Ro‘yxat ochiq" : (s.status === "running" ? "🔴 JONLI" : s.status === "cancelled" ? "Bekor qilingan" : s.interrupted ? "Uzilish bilan tugagan" : "Tugagan");
        var colTxt = s.color === "w" ? "mezbon oq" : (s.color === "b" ? "mezbon qora" : "ranglar navbat bilan");
        var cover=s.master&&s.coverUrl&&s.status==="reg"?'<img class="smCover" src="'+esc(s.coverUrl)+'" alt="Master-klass">':'';
        h+='<div class="card smEvent" id="lbsc_'+esc(s.id)+'"><div class="smEventHead">'+cover+'<div class="smInfo"><div class="smK">♛ '+(s.test?'YOPIQ SINOV':'MASTER-KLASS')+'</div><div class="smName">'+esc(s.name)+'</div><div class="smMeta">'+esc(s.hostName)+' · '+(s.master?'Ishtirokchi '+esc(s.tc)+' · Mezbon '+esc(s.hostTc||((Number(String(s.tc).split('+')[0])+Number(s.bonus||0))+'+'+String(s.tc).split('+')[1])):esc(s.tc)+(s.bonus?' · +'+s.bonus+' daq':''))+'</div><div class="smMeta">'+s.players.length+'/'+s.max+' ishtirokchi · '+esc(colTxt)+(s.pos==='idf'?' · IDF 780':'')+'</div><div class="smStatus'+(s.status==='running'?' live':'')+'">'+esc(stTxt)+'</div></div></div><div class="row">';
        if(s.master) h += "<span style=\"color:#d4ad60\">♛ Master-klass"+((s.winReward||s.drawReward)?" · G‘alaba "+s.winReward+" / Durrang "+s.drawReward+" 🪙":"")+(s.startAt?" · "+esc(new Date(s.startAt+18000000).toISOString().slice(0,16).replace("T"," "))+" (Toshkent)":"")+"</span>";
        if(s.test){h+="<span>🧪 Yopiq sinov · haqiqiy mukofot yo‘q</span>";if(s.status==="running")h+="<button class=\"red\" data-a=\"smstop\" data-id=\""+esc(s.id)+"\">Sinovni to‘xtatish</button>";}
        if(!s.test && (!s.master || S.me?.adm))h += "<button class=\"sec\" data-a=\"slink\" data-id=\"" + esc(s.id) + "\" data-n=\"" + esc(s.name) + "\">🔗 Havola</button>";
        if (s.status === "reg") {
          if (host || (s.master && window.__isAdmin)) h += "<button class=\"grn\" data-a=\"ss\" data-id=\"" + s.id + "\">▶ Boshlash</button><button class=\"red\" data-a=\"sc\" data-id=\"" + s.id + "\">Bekor qilish</button>";
          if(s.master){
            var js=masterJoinState(s,me);
            if(js==="host")h+='<span class="muted" style="width:100%">Siz mezbonsiz · Ishtirokchilar: '+s.players.length+'/'+s.max+'</span>';
            else if(js==="joined")h+='<span style="color:#a8e67b">✓ Ro‘yxatdan o‘tdingiz</span><button class="sec" data-a="sl" data-id="'+esc(s.id)+'">Chiqish</button>';
            else if(js==="pending")h+='<span>⏳ Admin tasdig‘i kutilmoqda</span><button class="sec" data-a="sl" data-id="'+esc(s.id)+'">So‘rovni bekor qilish</button>';
            else if(js==="join")h+='<button class="grn" style="width:100%;font-weight:700" data-a="sj" data-id="'+esc(s.id)+'">＋ Qo‘shilish</button>';
            else if(js==="full")h+='<button disabled>Joylar to‘lgan</button>';
          }else if(!host){
            if(joined)h+="<button class=\"sec\" data-a=\"sl\" data-id=\""+s.id+"\">Chiqish</button>";
            else h+="<button data-a=\"sj\" data-id=\""+s.id+"\">Qo‘shilish</button>";
          }
        }
        h += "</div>";
        if (s.status === "reg") {
          var regMode=smListMode[s.id]==="stats"?"stats":"players";
          h+=smPageTabs(s.id,regMode,[["players","Ishtirokchilar"],["stats","Statistika"]]);
          if(regMode==="stats"){h+="</div>"+masterStatsHtml(s);return;}
          if(s.master&&!s.test){var priv=s.private||{},manage=host||!!(S.me&&S.me.adm);
            h+='<div class="row">'+(joined?'<button class="grn" data-a="smready" data-id="'+esc(s.id)+'" data-ok="'+(priv.ready?"0":"1")+'">'+(priv.ready?"✓ Tayyorman":"Tayyorman") +'</button>':"")+(manage?'<button class="sec" data-a="smedit" data-id="'+esc(s.id)+'">✏ Tahrirlash</button>':"")+(manage&&S.me?.adm?'<button class="sec" data-a="smannounce" data-id="'+esc(s.id)+'">📢 E’lon</button>':"")+'</div>';
            if(manage){h+='<b>Qo‘shilish so‘rovlari ('+(priv.requests||[]).length+')</b>';(priv.requests||[]).forEach(q=>{h+='<div class="pl"><span>'+esc(q.name)+' · ELO '+Number(q.elo||0)+'</span><button class="grn" data-a="smdecide" data-id="'+esc(s.id)+'" data-u="'+esc(q.uid)+'" data-ok="1">Qabul qilish</button><button class="red" data-a="smdecide" data-id="'+esc(s.id)+'" data-u="'+esc(q.uid)+'" data-ok="0">Rad</button></div>';});}
            h+='<div class="muted">Tasdiqlangan: '+s.players.length+'/'+s.max+' · Tayyor: '+s.players.filter(p=>p.ready).length+'</div>';
          }
          if(!s.players.length)h+='<div class="smEmpty">Hali ishtirokchilar yo‘q.</div>';
          s.players.forEach(function (p) {
            h += "<div class=\"pl\"><span>" + esc(p.name) + (p.elo?" · ELO "+Number(p.elo):"") + (String(p.uid) === me ? " · Siz" : "")+(s.master?(p.ready?" · ✓ Tayyor":" · Kutilmoqda"):"") + "</span>" +
              (host ? "<button class=\"sec\" data-a=\"sk\" data-id=\"" + s.id + "\" data-u=\"" + esc(p.uid) + "\">✕</button>" : "") + "</div>";
          });
        } else if(s.games.length) {
          var sc = s.score || { w: 0, d: 0, l: 0 };
          if(s.master&&s.status==="running"){if(s.paused)h+='<b style="color:#e6c275">⏸ Master-klass pauzada</b>';if(host||(S.me&&S.me.adm))h+='<button class="sec" data-a="smpause" data-id="'+esc(s.id)+'" data-ok="'+(s.paused?"0":"1")+'">'+(s.paused?"▶ Davom ettirish":"⏸ Pauza")+'</button>';}
          if(s.master&&s.status==="finished"){var n=sc.w+sc.d+sc.l;h+='<div style="padding:12px;text-align:center;color:#e6c275"><b>♛ Master-klass yakunlandi</b><h2>'+(n?Math.round((sc.w+sc.d/2)*1000/n)/10:0)+'%</h2><div>'+sc.w+' g‘alaba · '+sc.d+' durrang · '+sc.l+' mag‘lubiyat</div><small>Tarqatilgan mukofot: '+s.games.reduce((a,g)=>a+(g.reward||0),0)+' 🪙</small></div>';}
          h += smScoreHtml(sc,s.games.filter(g=>!g.done).length)+"<div class=\"muted\">"+s.games.length+" ta doska · 👁 "+s.games.reduce((n,g)=>n+(g.spectators||0),0)+"</div>";
          var turnGames = s.games.filter(function (g) { return !g.done && g.hostTurn; })
            .sort(function (a, b) { return a.hostMs - b.hostMs; });
          if (host && s.status === "running" && turnGames.length) {
            h += "<div class=\"row\"><button class=\"grn\" data-a=\"go\" data-id=\"" + esc(turnGames[0].roomId) + "\">▶ Keyingi taxta (" + turnGames.length + ")</button></div>";
          }
          var mine = s.test?null:s.games.find(function (g) { return String(g.uid) === me; });
          if (!host && mine && !mine.done) h += "<div class=\"row\"><button class=\"grn\" data-a=\"go\" data-id=\"" + esc(mine.roomId) + "\">▶ O‘yinga o‘tish</button></div>";
          if(s.master){
            var mode=smListMode[s.id]||"boards";if(!["boards","table","stats"].includes(mode))mode="boards";
            h+=smPageTabs(s.id,mode,[["boards",s.status==="running"&&!host&&!mine?"Kuzatish":"Doskalar"],["table","Jadval"],["stats","Statistika"]]);
            if(mode==="stats"){h+='</div>'+masterStatsHtml(s);return;}
            if(mode==="boards"){h+='</div><div class="smGrid">'+s.games.map(function(g){return smBoardHtml(g,s,me);}).join("")+'</div>';return;}
          }
          h += "<table><tr><th>#</th><th>O‘yinchi</th><th>Natija</th><th>🪙</th><th></th></tr>";
          var rows = s.games.slice().sort(function (a, b) {
            if (a.done !== b.done) return a.done ? 1 : -1;
            if (a.hostTurn !== b.hostTurn) return a.hostTurn ? -1 : 1;
            return a.hostMs - b.hostMs;
          });
          rows.forEach(function (g, i) {
            var st;
            if (g.done) st = g.result === "host" ? "Mag‘lubiyat" : (g.result === "draw" ? "Durrang" : (g.result === "player" ? "G‘alaba" : "Hisoblanmadi"));
            else st = (g.hostTurn ? (host?"🟢 Yurish sizda · ":"🟢 GM navbati · ") : "⏳ Raqib navbati · ") + fmtMs(g.hostMs);
            h += "<tr><td>" + (i + 1) + "</td><td>" + esc(g.name) + (g.uid === me ? " 👈" : "") + "</td><td>" + st + "</td><td>" + (s.test?((g.testReward||0)+" (sinov) · zaxira: "+(g.botFallback||0)):g.rewardPending?"Tekshiruvda":(g.reward||0)) + "</td><td>" +
              (!g.done ? "<button data-a=\"go\" data-id=\"" + esc(g.roomId) + "\">"+(host||(!s.test&&String(g.uid)===me)?"▶":"👁 "+(g.spectators||0))+"</button>" : "") + "</td></tr>";
          });
          h += "</table>";
        } else {var emptyMode=smListMode[s.id]==="stats"?"stats":"boards";h+=smPageTabs(s.id,emptyMode,[["boards","Doskalar"],["stats","Statistika"]]);if(emptyMode==="stats"){h+="</div>"+masterStatsHtml(s);return;}h+='<div class="smEmpty">Jonli doskalar mavjud emas.</div>';}
        h += "</div>";
      });
      smCommitHtml(box,h);
      applyHl();
    }

    // Xo'jayin uchun suzuvchi tugma: navbat o'zida bo'lgan keyingi taxtaga o'tadi (vaqti eng kam bo'lgani)
    var smAutoRequest=null,smAutoEnabled=true;
    try{smAutoEnabled=localStorage.getItem("smAutoEnabled")!=="0";}catch(e){}
    function smDockModel(sm,id,uid,auto){
      if(!sm||!sm.master||sm.status!=="running"||smRole(sm,uid)!=="host")return null;
      var games=sm.games||[],idx=games.findIndex(g=>String(g.roomId)===String(id));
      if(idx<0)return null;
      var ready=games.filter(g=>!g.done&&g.hostTurn&&g.roomId!==id).sort((a,b)=>a.hostMs-b.hostMs);
      var prev=null;
      for(var i=1;i<games.length;i++){var g=games[(idx-i+games.length)%games.length];if(!g.done){prev=g.roomId;break;}}
      return {sid:sm.id,cur:id,index:idx+1,total:games.length,ready:ready.length,next:ready.length?ready[0].roomId:null,prev,auto,score:sm.score||{w:0,d:0,l:0},games:games.map((g,i)=>({id:g.roomId,n:i+1,name:g.name,done:!!g.done,result:g.result,turn:!!g.hostTurn,ms:Math.max(0,Number(g.hostMs)||0),view:g.view||null,hc:g.hc}))};
    }
    function smDockState(id){
      var ov=$("rcFrameOv"),me=S.me&&S.me.uid;
      if(!ov||ov.dataset.room!==id||!me)return null;
      var sm=(S.simuls||[]).find(s=>s.master&&s.status==="running"&&smRole(s,me)==="host"&&(s.games||[]).some(g=>g.roomId===id));
      return smDockModel(sm,id,me,smAutoEnabled);
    }
    window.lbMasterDockState=smDockState;
    window.lbMasterFinished=function(id){
      var ov=$("rcFrameOv"),uid=S.me&&S.me.uid;
      if(!ov||ov.dataset.room!==id)return false;
      var sm=(S.simuls||[]).find(x=>x.master&&x.games.some(g=>g.roomId===id)&&(smRole(x,uid)==="host"||smRole(x,uid)==="player"));
      if(!sm)return false;
      var next=smRole(sm,uid)==="host"&&smAutoEnabled&&!sm.paused?sm.games.filter(g=>!g.done&&g.hostTurn&&g.roomId!==id).sort((a,b)=>a.hostMs-b.hostMs)[0]:null;
      if(next){go(next.roomId);return true;}
      smSelected=String(sm.id);smHistory=false;curTab="s";window.rcClose();openPanel();return true;
    };
    window.lbMasterReminder=function(id,on){sendMsg({type:"lbSMRemind",sid:id,on:!!on});};
    window.lbMasterShare=function(id){if(!S.me?.adm)return;var sm=(S.simuls||[]).find(x=>x.id===id);if(sm)shareLink("lbs_","s",id,"♛ "+sm.name+" — ShashkaPRO");};
    window.lbMasterDockAction=function(id,act,target){
      var model=smDockState(id);if(!model)return false;
      if(act==="auto"){smAutoEnabled=!smAutoEnabled;smAutoRequest=null;try{localStorage.setItem("smAutoEnabled",smAutoEnabled?"1":"0");}catch(e){}return true;}
      if(act==="all"){smAutoRequest=null;smSelected=String(model.sid);smHistory=false;smListMode[model.sid]="boards";curTab="s";window.rcClose();openPanel();return true;}
      var next=act==="next"?model.next:act==="prev"?model.prev:act==="board"?target:null;
      if(!next||next===id||!model.games.some(g=>g.id===next&&!g.done))return false;
      smAutoRequest=null;go(next);return true;
    };
    window.lbSimulMoved=function(id,steps){
      var ov=$("rcFrameOv");if(!smAutoEnabled||!ov||ov.dataset.room!==id)return;
      var me=S.me&&S.me.uid,sm=(S.simuls||[]).find(function(s){return s.master&&String(s.hostUid)===String(me)&&s.status==="running"&&s.games.some(function(g){return g.roomId===id;});});
      if(sm)smAutoRequest={id:id,sid:sm.id,steps:Number(steps)||0,until:Date.now()+8000};
    };
    function updateSimulBtn() {
      var me = S && S.me ? S.me.uid : "";
      var ov=$("rcFrameOv");var cur=ov?ov.dataset.room:(typeof curRoom !== "undefined" ? curRoom : null);
      var active=(S.simuls||[]).find(s=>s.status==="running"&&smRole(s,me)==="host"&&(ov?s.games.some(g=>g.roomId===cur):panelOpen&&curTab==="s"&&String(s.id)===smSelected));
      var best = null, n = 0;
      (active?[active]:[]).forEach(function (s) {
        if (String(s.hostUid) !== String(me) || s.status !== "running") return;
        s.games.forEach(function (g) {
          if (g.done || !g.hostTurn || g.roomId === cur) return;
          n++;
          if (!best || g.hostMs < best.hostMs) best = g;
        });
      });
      if(!smAutoEnabled)smAutoRequest=null;
      if(smAutoRequest){
        var req=smAutoRequest,sm=(S.simuls||[]).find(function(s){return s.id===req.sid&&String(s.hostUid)===String(me);});
        if(Date.now()>req.until||cur!==req.id||!sm)smAutoRequest=null;
        else {
          var prev=sm.games.find(function(g){return g.roomId===req.id;});
          if(prev&&(prev.done||!prev.hostTurn||(prev.view&&req.steps>0&&prev.view.steps>=req.steps))){
            var next=sm.games.filter(function(g){return !g.done&&g.hostTurn&&g.roomId!==cur;}).sort(function(a,b){return a.hostMs-b.hostMs;})[0];
            if(next){smAutoRequest=null;go(next.roomId);return;}
          }
        }
      }
      var b = document.getElementById("lbNext");
      if(ov&&active&&active.master){try{var f=ov.querySelector("iframe");if(f&&f.contentWindow.__rcMasterDockReady){if(b)b.style.display="none";return;}}catch(e){}}
      if (!best || (!ov&&curTab==="s")) { if (b) b.style.display = "none"; return; }
      if (!b) {
        b = document.createElement("button");
        b.id = "lbNext";
        b.style.cssText = "position:fixed;right:12px;bottom:112px;z-index:2147482000;padding:10px 14px;border-radius:20px;border:0;background:#2e9e4f;color:#fff;font:700 14px Arial;box-shadow:0 2px 10px rgba(0,0,0,.4);cursor:pointer";
        document.body.appendChild(b);
      }
      b.classList.toggle("smInRoom",!!ov);b.style.display = "";
      b.textContent = "🎭 Keyingi taxta · " + n;
      b.onclick = function () { go(best.roomId); };
    }

    var clubAll = false, clubView = null, clubOpen = true, clubImgData = "", clubN = "", clubD = "", clubQ = "", clubBio = null, clubX = { rows: [], end: false }, clubN2 = 60;
    window.lbCQ = function (v) { clubQ = v; clearTimeout(window.__cq); window.__cq = setTimeout(function () { clubDraw(); if (v.trim()) sendMsg({ type: "lbClubFind", q: v }); }, 250); };
    function clubAll2() { var has = {}, A = (S.clubs || []).slice(); A.forEach(function (c) { has[c.id] = 1; }); clubX.rows.forEach(function (c) { if (!has[c.id]) { has[c.id] = 1; A.push(c); } }); return A; }
    window.__lbClubFound = function (m) { (m.rows || []).forEach(function (r) { clubX.rows = clubX.rows.filter(function (x) { return x.id !== r.id; }).concat(r); }); if (!m.q) clubX.end = m.off + (m.rows || []).length >= m.total; clubDraw(); };
    window.lbCImg = function (inp, cid) {
      var f = inp.files && inp.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        var im = new Image();
        im.onload = function () {
          var c = document.createElement("canvas"); c.width = c.height = 96;
          var s = Math.min(im.width, im.height);
          c.getContext("2d").drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 96, 96);
          var d = c.toDataURL("image/jpeg", 0.7);
          if (cid) sendMsg({ type: "lbClubImg", cid: cid, img: d }); else { clubImgData = d; renderClubs(); }
        };
        im.src = r.result;
      };
      r.readAsDataURL(f); inp.value = "";
    };
    window.lbCA = function (act, id, u) {
      var n0 = $("lbCn"), d0 = $("lbCdsc"); if (n0) clubN = n0.value; if (d0) clubD = d0.value;
      if (act === "cmore") { clubN2 += 120; sendMsg({ type: "lbClubView", cid: id, n: clubN2 }); }
      else if (act === "cnext") { sendMsg({ type: "lbClubFind", q: "", off: clubAll2().length }); return; }
      else if (act === "cv") { clubView = id; clubN2 = 60; clubAll = false; sendMsg({ type: "lbClubView", cid: id }); }
      else if (act === "cb") { clubView = null; sendMsg({ type: "lbClubView", cid: "" }); }
      else if (act === "ca") { clubAll = !clubAll; }
      else if (act === "cj") sendMsg({ type: "lbClubJoin", cid: id });
      else if (act === "cl") sendMsg({ type: "lbClubLeave", cid: id });
      else if (act === "cd") {   // Telegram ichida confirm() ishlamaydi — showConfirm orqali
        var go = function () { sendMsg({ type: "lbClubDisband", cid: id }); clubView = null; renderClubs(); };
        try {
          var W = window.Telegram && window.Telegram.WebApp;
          if (W && W.showConfirm) { W.showConfirm("Klub butunlay yopilsinmi?", function (ok) { if (ok) go(); }); return; }
        } catch (e) {}
        if (confirm("Klub butunlay yopilsinmi?")) go();
        return;
      }
      else if (act === "ck") sendMsg({ type: "lbClubKick", cid: id, uid: u });
      else if (act === "cy") sendMsg({ type: "lbClubAccept", cid: id, uid: u });
      else if (act === "cx") sendMsg({ type: "lbClubReject", cid: id, uid: u });
      else if (act === "cm") sendMsg({ type: "lbClubAdmin", cid: id, uid: u });
      else if (act === "ct") sendMsg({ type: "lbClubSet", cid: id, open: u === "1" });
      else if (act === "co") { clubOpen = !clubOpen; }
      else if (act === "cp") { var f = $(id ? "lbCfileA" : "lbCfile"); if (f) f.click(); return; }
      else if (act === "cbio") { clubBio = id; }
      else if (act === "cbx") { clubBio = null; }
      else if (act === "cbs") { var ta = $("lbCbio"); sendMsg({ type: "lbClubSet", cid: id, desc: ta ? ta.value : "" }); clubBio = null; }
      else if (act === "cc") { var ci = $("lbCch"); var tx = ci ? ci.value.trim() : ""; if (!tx) return; sendMsg({ type: "lbClubChat", cid: id, text: tx }); ci.value = ""; return; }
      else if (act === "ccall") {   // 📣 a'zolarni turnirga chaqirish
        var ts = (S.tournaments || []).filter(function (t) { return t.status === "reg" || (t.type === "arena" && t.status === "running"); })
          .filter(function (t) { return /^reg_/.test(id) ? t.flag || (t.clubIds || []).indexOf(id) >= 0 : (!(t.clubIds || []).length && !t.flag) || (t.clubIds || []).indexOf(id) >= 0; })
          .sort(function (a, b) { return ((b.clubIds || []).length ? 1 : 0) - ((a.clubIds || []).length ? 1 : 0) || (a.startAt || 0) - (b.startAt || 0); });   // avval shu jamoa qatnashadigani
        if (!ts.length) { alert("Jamoangiz qatnasha oladigan ochiq turnir yo‘q"); return; }
        sendMsg({ type: "lbClubCall", cid: id, tid: ts[0].id });
        return;
      }
      else if (act === "cn") { sendMsg({ type: "lbClubCreate", name: clubN, desc: clubD, open: clubOpen, img: clubImgData }); clubN = ""; clubD = ""; clubImgData = ""; clubOpen = true; }
      renderClubs();
    };
    function cav(c, big) {
      var sz = big ? 64 : 44, st = "width:" + sz + "px;height:" + sz + "px;flex:none";
      if (c.hasImg && c.id) return "<div class=\"lbav2\" style=\"" + st + ";background:url(/api/clubav/" + encodeURIComponent(c.id) + "?v=" + (c.iv || 0) + ") center/cover\"></div>";
      if (c.img) return "<div class=\"lbav2\" style=\"" + st + ";background:url(" + esc(c.img) + ") center/cover\"></div>";
      return "<div class=\"lbav2\" style=\"" + st + "\">" + (window.spClubBadge ? window.spClubBadge(c) : "") + "</div>";
    }
    window.spClubBadge = function (c) {   // rasm yo'q: viloyat — SRX kabi belgi, klub — nomining bosh harflari (boshidagi emoji olinadi)
      var R = { "Toshkent": "TSH", "Andijon": "AND", "Farg‘ona": "FAR", "Namangan": "NAM", "Samarqand": "SAM", "Buxoro": "BUX", "Navoiy": "NAV", "Qashqadaryo": "QSH", "Surxondaryo": "SRX", "Jizzax": "JIZ", "Sirdaryo": "SIR", "Xorazm": "XOR", "Qoraqalpog‘iston": "QQR" };
      if (c.reg && R[c.reg]) return "<span style=\"font-size:14px\">" + R[c.reg] + "</span>";
      var w = String(c.name || "").replace(/^[^\p{L}\p{N}]+/u, "").split(/\s+/).filter(Boolean).slice(0, 2);
      return esc(w.map(function (x) { return Array.from(x)[0]; }).join("").toUpperCase() || "?");
    };
    function clubDraw() { var a = document.activeElement, q = a && a.id === "lbCq" ? a.selectionStart : -1; if (q >= 0) a.blur(); renderClubs(); if (q >= 0) { var n = $("lbCq"); if (n) { n.focus(); try { n.setSelectionRange(q, q); } catch (e) {} } } }   // qidiruv yozilayotganda ham ro'yxat yangilansin
    function renderClubs() {
      var box = $("lbT"); if (!box) return;
      if (!document.getElementById("lbCStyle")) {
        var st = document.createElement("style"); st.id = "lbCStyle";
        st.textContent = "#lbT.lbhide #lbTbar,#lbT.lbhide #lbTs,#lbT.lbhide #lbTform{display:none!important}.lbcl{border-radius:18px;background:#161a3a;border:1px solid rgba(255,255,255,.1);padding:14px;margin:8px 0}.lbcr{display:flex;align-items:center;gap:12px;padding:10px;margin-top:8px;border-radius:14px;background:#1e2348;cursor:pointer}.lbav2{width:44px;height:44px;border-radius:12px;background:#3a2fc9;display:flex;align-items:center;justify-content:center;font-weight:700;color:#fff;font-size:18px}.lbcr .lbinf{flex:1}.lbcr .lbinf b{display:block}.lbcr .lbinf small{opacity:.7}.lbl{color:#8b7cff;cursor:pointer}.lbcm{display:flex;justify-content:space-between;align-items:center;padding:8px 2px;border-bottom:1px solid rgba(255,255,255,.07)}" + ".lbsec{font-size:11px;letter-spacing:.1em;color:#8e97bd;font-weight:800;margin:13px 2px 7px}.lbcapb{margin-top:9px;background:rgba(245,183,43,.12);border:1px solid rgba(245,183,43,.3);border-radius:12px;padding:8px 11px;font-size:14px}.lbbio{margin-top:9px;background:rgba(255,255,255,.05);border:1px dashed rgba(255,255,255,.16);border-radius:12px;padding:9px 11px;font-size:13.5px;line-height:1.45}.lbchat{background:rgba(255,255,255,.04);border-radius:12px;padding:9px;max-height:190px;overflow:auto}.lbmsg{font-size:13.5px;padding:4px 0}.lbmsg b{color:#ffd76a}"+".lbcl b,.lbcl .muted{word-break:break-word;overflow-wrap:anywhere}.lbcl textarea{width:100%;box-sizing:border-box;margin-bottom:6px;min-height:64px;resize:vertical}.lbbd{font-size:12px;padding:2px 8px;border-radius:10px;background:#2a3166;margin-left:6px}";
        document.head.appendChild(st);
      }
      var el = $("lbClubs");
      if (!el) { el = document.createElement("div"); el.id = "lbClubs"; box.insertBefore(el, box.firstChild); }
      var ae = document.activeElement;
      if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA") && el.contains(ae)) return;
      var cs = clubAll2(), me = S.me ? S.me.uid : "", h = "";
      // to'liq ma'lumot serverdan faqat ochilgan klub uchun keladi (S.clubOne); kelguncha yengil qatordan ko'rsatamiz
      var cur = null;
      if (clubView) {
        var lite = cs.filter(function (x) { return x.id === clubView; })[0];
        cur = (S.clubOne && S.clubOne.id === clubView) ? S.clubOne : (lite ? { id: lite.id, reg: lite.reg, name: lite.name, count: lite.count, open: lite.open, hasImg: lite.hasImg, iv: lite.iv, joined: lite.joined, requested: lite.requested, elo: lite.elo, tw: lite.tw, desc: "", members: null, chat: [], pend: [], cap: null, canEdit: false, isAdmin: false, leaderUid: "" } : null);
        if (!cur) clubView = null;
      }
      box.classList.toggle("lbhide", !!cur);
      if (cur) {
        var lead = cur.leaderUid === me, adm = !!cur.isAdmin, canEd = !!cur.canEdit, isRg = /^reg_/.test(cur.id);
        h += "<div class=\"lbcl\"><div class=\"row\"><button class=\"sec\" onclick=\"lbCA('cb')\">←</button>" + cav(cur, true) +
          "<b style=\"font-size:18px;flex:1\">" + esc(cur.name) + "</b>" +
          (canEd ? "<button class=\"sec\" onclick=\"lbCA('cp','" + cur.id + "')\">🖼 Rasm</button><input id=\"lbCfileA\" type=\"file\" accept=\"image/*\" style=\"position:absolute;opacity:0;width:1px;height:1px\" onchange=\"lbCImg(this,'" + cur.id + "')\">" : "") + "</div>" +
          "<div class=\"muted\" style=\"margin-top:8px\">" + (cur.open ? "🔓 Ochiq klub" : "🔒 Yopiq klub") + " · " + cur.count + " a‘zo · 🏆 " + (cur.elo || 1000) + (cur.tw ? " · 🏅 " + cur.tw + " g‘alaba" : "") + "</div>" +
          "<div class=\"lbcapb\">👑 Kapitan: <b>" + (cur.cap && cur.cap.name ? esc(cur.cap.name) : "—") + "</b>" + (!cur.cap ? " <span class=\"muted\">" + (isRg ? "(adminlar tayinlaydi)" : "") + "</span>" : "") + "</div>";
        if (clubBio === cur.id) {
          h += "<textarea id=\"lbCbio\" maxlength=\"300\" placeholder=\"Klub haqida: mashg‘ulot vaqti, qoidalar, maqsad…\">" + esc(cur.desc || "") + "</textarea>" +
            "<div class=\"row\"><button onclick=\"lbCA('cbs','" + cur.id + "')\">Saqlash</button><button class=\"sec\" onclick=\"lbCA('cbx')\">Bekor</button></div>";
        } else {
          h += "<div class=\"lbbio\">" + (cur.desc ? esc(cur.desc) : "<span class=\"muted\">Klub haqida hali yozilmagan</span>") +
            (canEd ? " <span class=\"lbl\" onclick=\"lbCA('cbio','" + cur.id + "')\">✏️ tahrirlash</span>" : "") + "</div>";
        }
        h += "<div class=\"row\" style=\"margin-top:10px;flex-wrap:wrap\">";
        if (isRg) h += cur.joined ? "<div class=\"muted\" style=\"flex:1 1 100%\">Siz shu viloyat jamoasidasiz</div>" : "<div class=\"muted\" style=\"flex:1 1 100%\">Bu jamoaga profilida shu viloyatni tanlaganlar o‘zi qo‘shiladi</div>";
        else if (cur.joined) h += "<button class=\"sec\" onclick=\"lbCA('cl','" + cur.id + "')\">Chiqish</button>";
        else if (cur.requested) h += "<button class=\"sec\" disabled>So‘rov yuborildi ⏳</button>";
        else h += "<button onclick=\"lbCA('cj','" + cur.id + "')\">" + (cur.open ? "Qo‘shilish" : "So‘rov yuborish") + "</button>";
        if (canEd) h += "<button onclick=\"lbCA('ccall','" + cur.id + "')\">📣 A‘zolarni chaqirish</button>";
        if (adm && !isRg) h += "<button class=\"sec\" onclick=\"lbCA('ct','" + cur.id + "','" + (cur.open ? "0" : "1") + "')\">" + (cur.open ? "🔒 Yopiq qilish" : "🔓 Ochiq qilish") + "</button>";
        if (lead && !isRg) h += "<button class=\"red\" onclick=\"lbCA('cd','" + cur.id + "')\">🗑 Klubni yopish</button>";
        h += "</div>";
        if (cur.joined) {   // 💬 klub chati
          var ch = cur.chat || [];
          h += "<div class=\"lbsec\">💬 KLUB CHATI</div><div class=\"lbchat\" id=\"lbCchBox\">";
          if (!ch.length) h += "<div class=\"muted\">Hali xabar yo‘q — birinchi bo‘lib yozing</div>";
          ch.forEach(function (x) { h += "<div class=\"lbmsg\"><b>" + esc(x.name) + ":</b> " + esc(x.text) + "</div>"; });
          h += "</div><div class=\"row\" style=\"margin-top:7px\"><input id=\"lbCch\" maxlength=\"300\" placeholder=\"Xabar yozing…\" style=\"flex:1\" onkeydown=\"if(event.key==='Enter')lbCA('cc','" + cur.id + "')\"><button onclick=\"lbCA('cc','" + cur.id + "')\">➤</button></div>";
        }
        if (adm && cur.pend && cur.pend.length) {
          h += "<div style=\"margin-top:12px\"><b>📩 Qo‘shilish so‘rovlari (" + cur.pend.length + ")</b>";
          cur.pend.forEach(function (p) {
            h += "<div class=\"lbcm\"><span>" + esc(p.name) + "</span><span><button onclick=\"lbCA('cy','" + cur.id + "','" + esc(p.uid) + "')\">✓</button> <button class=\"sec\" onclick=\"lbCA('cx','" + cur.id + "','" + esc(p.uid) + "')\">✕</button></span></div>";
          });
          h += "</div>";
        }
        h += "<div class=\"lbsec\">👥 A‘ZOLAR · " + cur.count + "</div><div>";
        if (!cur.members) h += "<div class=\"muted\">Yuklanmoqda…</div>";
        (cur.members || []).forEach(function (m) {
          var isL = String(m.uid) === String(cur.leaderUid), isC = !!(cur.cap && String(cur.cap.uid) === String(m.uid));
          h += "<div class=\"lbcm\"><span>" + (isC ? "👑 " : (m.admin ? "⭐ " : "")) + esc(m.name) + (String(m.uid) === String(me) ? " 👈" : "") + (m.elo ? " <b style=\"color:#f5b72b\">" + m.elo + "</b>" : "") + "</span><span>" +
            (lead && !isL ? "<button class=\"sec\" onclick=\"lbCA('cm','" + cur.id + "','" + esc(m.uid) + "')\">" + (m.admin ? "⭐✕" : "⭐") + "</button> " : "") +
            (adm && String(m.uid) !== String(me) && !isL && (lead || !m.admin) ? "<button class=\"sec\" onclick=\"lbCA('ck','" + cur.id + "','" + esc(m.uid) + "')\">✕</button>" : "") + "</span></div>";
        });
        if (cur.members && cur.members.length < cur.count) h += "<button class=\"sec\" style=\"width:100%;margin-top:8px\" onclick=\"lbCA('cmore','" + cur.id + "')\">Yana ko‘rsatish (" + (cur.count - cur.members.length) + ")</button>";
        h += "</div></div>";
      } else {
        var q = (clubQ || "").toLowerCase();
        var all = cs.filter(function (c) { return !q || c.name.toLowerCase().indexOf(q) >= 0; });
        var regs = all.filter(function (c) { return /^reg_/.test(c.id); });
        var oth = all.filter(function (c) { return !/^reg_/.test(c.id); });
        h += "<div class=\"lbcl\"><div class=\"row\" style=\"justify-content:space-between\"><b>👥 Klublar</b><span class=\"lbl\" onclick=\"lbCA('ca')\">" + (clubAll ? "Yopish" : "➕ Klub ochish") + "</span></div>" +
          "<input id=\"lbCq\" placeholder=\"🔍 Klub qidirish…\" value=\"" + esc(clubQ || "") + "\" oninput=\"lbCQ(this.value)\" style=\"width:100%;margin-top:8px\">";
        function rowOf(c) {
          return "<div class=\"lbcr\" onclick=\"lbCA('cv','" + c.id + "')\">" + cav(c, false) + "<div class=\"lbinf\"><b>" + esc(c.name) + "</b><small>" + (c.open ? "🔓 Ochiq" : "🔒 Taklif bilan") + " · " + c.count + " a‘zo" + (c.joined ? " · <span style=\"color:#86efac;font-weight:700\">✓ a‘zosiz</span>" : (c.requested ? " · ⏳ so‘rov yuborilgan" : "")) + "</small></div><b style=\"color:#f5b72b\">" + (c.elo || 1000) + "</b><span>›</span></div>";
        }
        if (regs.length) { h += "<div class=\"lbsec\">🏳️ VILOYAT JAMOALARI</div>"; regs.forEach(function (c) { h += rowOf(c); }); }
        if (oth.length) { h += "<div class=\"lbsec\">👥 KLUBLAR</div>"; oth.forEach(function (c) { h += rowOf(c); }); }
        if (!q && !clubX.end && (S.clubs || []).length >= 60) h += "<button class=\"sec\" style=\"width:100%;margin-top:8px\" onclick=\"lbCA('cnext')\">Yana ko‘rsatish</button>";
        if (!all.length) h += "<div class=\"muted\" style=\"margin-top:10px\">Topilmadi</div>";
        if (clubAll) {
          h += "<div style=\"margin-top:12px\"><div class=\"row\" style=\"margin-bottom:6px\">" + (clubImgData ? cav({ img: clubImgData }, true) : "") +
            "<button class=\"sec\" onclick=\"lbCA('cp','')\">🖼 Klub rasmi</button>" +
            "<button class=\"sec\" onclick=\"lbCA('co')\">" + (clubOpen ? "🔓 Ochiq klub" : "🔒 Yopiq klub") + "</button></div>" +
            "<input id=\"lbCfile\" type=\"file\" accept=\"image/*\" style=\"position:absolute;opacity:0;width:1px;height:1px\" onchange=\"lbCImg(this,'')\">" +
            "<input id=\"lbCn\" maxlength=\"40\" placeholder=\"Klub nomi\" value=\"" + esc(clubN) + "\" style=\"width:100%;margin-bottom:6px\">" +
            "<textarea id=\"lbCdsc\" maxlength=\"300\" placeholder=\"Tavsif (ixtiyoriy)\">" + esc(clubD) + "</textarea>" +
            "<div class=\"muted\" style=\"margin-bottom:6px\">" + (clubOpen ? "Ochiq klubga hamma darhol qo‘shiladi." : "Yopiq klubga faqat admin ruxsati bilan qo‘shiladi.") + "</div>" +
            "<button style=\"width:100%\" onclick=\"lbCA('cn')\">➕ Klub ochish</button></div>";
        }
        h += "</div>";
      }
      el.innerHTML = h;
    }
    window.lbAt = function () { var e = $("lbTat"); if (!e || !e.value) return 0; var t = new Date(e.value).getTime(); return isNaN(t) ? 0 : t; };
    window.lbAtOk = function () {
      var t = window.lbAt(); if (!t) return true;
      var n = Date.now();
      if (t < n + 60000 || t > n + 183 * 86400000) { alert("Boshlanish vaqti hozirdan 1 daqiqadan 6 oygacha bo‘lishi kerak"); return false; }
      return true;
    };
    document.addEventListener("click", function (e) { if (e.target && e.target.id === "lbTatX") { var i = $("lbTat"); if (i) i.value = ""; } });
    window.lbClubIds = function () {
      var r = [];
      [].forEach.call(document.querySelectorAll("#lbTclRow input[data-cl]:checked"), function (x) { if (r.indexOf(x.value) < 0 && r.length < 6) r.push(x.value); });
      return r;
    };
    window.lbClubTbl = function (t) {
      if (!t.clubIds || !t.clubIds.length) return "";
      var cs = t.clubs || [];
      var h = "<div style=\"margin-top:10px\"><b>🛡 " + (cs.length > 1 ? "Klublar hisobi" : "Klub turniri") + "</b>";
      cs.forEach(function (c, i) {
        h += "<div class=\"lbcm\"><span>" + (i + 1) + ". " + esc(c.name) + " <small class=\"muted\">(" + c.players + " o‘yinchi)</small></span><b>" + c.score + "</b></div>";
      });
      return h + "</div>";
    };
    var clSig = "";
    setInterval(function () {
      var f = $("lbTform"); if (!f) return;
      var cs = (S.clubs || []).filter(function (c) { return !/^reg_/.test(c.id) || (S.me && S.me.adm); });   // viloyatlar turnirini faqat admin ochadi
      var sig = cs.map(function (c) { return c.id + (c.isAdmin ? "a" : "m"); }).join();
      var row = $("lbTclRow");
      if (row && sig === clSig) return;
      var keepIds = window.lbClubIds ? window.lbClubIds() : [];
      if (!row) { row = document.createElement("div"); row.id = "lbTclRow"; row.className = "row"; f.insertBefore(row, f.children[1] || null); }
      clSig = sig;
      var adm = cs.filter(function (c) { return c.isAdmin; });
      row.style.display = adm.length ? "" : "none";
      row.className = "";
      row.innerHTML = "<details id=\"lbTclD\" style=\"width:100%;margin:6px 0\"><summary id=\"lbTclS\" style=\"cursor:pointer;padding:10px;border-radius:12px;background:#161a3a;border:1px solid #262b5a\">🛡 Klub turniri: yo‘q</summary><div style=\"padding:6px 4px\"><div class=\"muted\" style=\"margin-bottom:6px\">Qatnashadigan klublarni belgilang (6 tagacha). Kamida bittasida admin bo‘lishingiz kerak (⭐).</div>" +
        cs.slice().sort(function (p, q) { return (q.isAdmin ? 1 : 0) - (p.isAdmin ? 1 : 0); }).map(function (c) {
          return "<label style=\"display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid rgba(255,255,255,.07)\"><input type=\"checkbox\" data-cl=\"1\" value=\"" + esc(c.id) + "\" style=\"width:22px;height:22px\"><span style=\"flex:1\">" + esc(c.name) + "</span>" + (c.isAdmin ? "<span>⭐</span>" : "") + "</label>";
        }).join("") + "</div></details>";
      var upd = function () { var ids = window.lbClubIds(), sm = $("lbTclS"); if (sm) sm.textContent = ids.length ? "🛡 Klub turniri: " + ids.length + " ta klub" : "🛡 Klub turniri: yo‘q"; };
      [].forEach.call(row.querySelectorAll("input[data-cl]"), function (x) {
        if (keepIds.indexOf(x.value) >= 0) x.checked = true;
        x.onchange = function () { if (row.querySelectorAll("input[data-cl]:checked").length > 6) x.checked = false; upd(); };
      });
      upd();
    }, 1000);
    
(function () {
      var tg = window.Telegram && Telegram.WebApp;
      var sp = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || "";
      var sent = false, hid = false;
      if (!document.getElementById("promoCss")) {
        var st = document.createElement("style"); st.id = "promoCss";
        st.textContent = "@keyframes pmS{0%{background-position:200% 0}100%{background-position:-200% 0}}@keyframes pmG{0%,100%{box-shadow:0 0 8px #ffb300}50%{box-shadow:0 0 22px #ff5e00}}" +
          "#promoBar{position:fixed;left:8px;right:8px;bottom:74px;z-index:9998;padding:10px 38px 10px 12px;border-radius:14px;color:#2a1600;font-weight:700;font-size:14px;line-height:1.25;cursor:pointer;" +
          "background:linear-gradient(110deg,#ffb300 20%,#fff4b0 40%,#ffb300 60%,#ff7a00 80%);background-size:300% 100%;animation:pmS 3s linear infinite,pmG 1.6s ease-in-out infinite}" +
          "#promoBar small{display:block;font-weight:600;opacity:.8}#promoX{position:absolute;right:10px;top:8px;font-size:16px}";
        document.head.appendChild(st);
      }
      setInterval(function () {
        try {
          if (window.__tRefInv && S.me && !window.__tRefDone && !localStorage.getItem("tRefSent_" + window.__tRefInv)) { window.__tRefDone = true; localStorage.setItem("tRefSent_" + window.__tRefInv, "1"); sendMsg({ type: "lbTRef", ref: window.__tRefInv }); }
          if (!sent && /^ref_/.test(sp) && S.me && !localStorage.getItem("refSent")) {
            sent = true; localStorage.setItem("refSent", "1"); sendMsg({ type: "lbRef", ref: sp });
          }
        } catch (e) {}
        var p = S.promo, el = document.getElementById("promoBar");
        if (true) { if (el) el.remove(); return; }   // 👥 taklif endi doimiy — menyu va lobbidagi kartada
        var left = Math.max(0, p.end - Date.now()), d = Math.floor(left / 86400000), h = Math.floor(left % 86400000 / 3600000), m = Math.floor(left % 3600000 / 60000);
        var html = "🔥 Shoshiling! Do‘stingni taklif qil — +200 🪙<small>Aksiya tugashiga: " + d + " kun " + h + " soat " + m + " daq · bosib ulashing</small><span id=\"promoX\">✕</span>";
        if (!el) {
          el = document.createElement("div"); el.id = "promoBar"; document.body.appendChild(el);
          el.onclick = function (e) {
            if (e.target.id === "promoX") { hid = true; el.remove(); return; }
            var link = (window.TG_APP_LINK || "https://t.me/DraughtsPRObot/play") + "?startapp=ref_" + S.me.uid;
            var u = "https://t.me/share/url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent("Shashka PRO — kel, 500 🪙 sovg‘a!");
            if (tg && tg.openTelegramLink) tg.openTelegramLink(u); else window.open(u, "_blank");
          };
        }
        if (el.dataset.t !== html) { el.dataset.t = html; el.innerHTML = html; }
      }, 1000);
    })();
    
(function () {
      var tg = window.Telegram && Telegram.WebApp;
      if (!document.getElementById("topCss")) {
        var st = document.createElement("style"); st.id = "topCss";
        st.textContent = "#promoBar{display:none!important}#lbTop{display:flex;gap:10px;align-items:stretch;margin:6px 0 10px}" +
          "#lbTop .lbc{flex:1 1 0;min-width:0;margin:0!important;padding:12px!important}#lbTop .lbc b{font-size:15px}#lbTop .lbc small{font-size:11px;display:block;margin-top:4px}" +
          "#lbPromoC{flex:1 1 0;min-width:0;border-radius:18px;padding:12px;color:#2a1600;font-weight:700;font-size:13px;line-height:1.25;cursor:pointer;" +
          "background:linear-gradient(110deg,#ffb300 20%,#fff4b0 40%,#ffb300 60%,#ff7a00 80%);background-size:300% 100%;animation:pmS 3s linear infinite,pmG 1.6s ease-in-out infinite}" +
          "#lbPromoC small{display:block;font-weight:600;opacity:.85;margin-top:4px;font-size:11px}" +
          "@keyframes pmS{0%{background-position:200% 0}100%{background-position:-200% 0}}@keyframes pmG{0%,100%{box-shadow:0 0 8px #ffb300}50%{box-shadow:0 0 22px #ff5e00}}";
        document.head.appendChild(st);
      }
      setInterval(function () {
        var sb = document.getElementById("lbSnd");
        if (sb && sb.parentElement && sb.parentElement.parentElement) sb.parentElement.parentElement.style.display = "none";
        var f = document.querySelector(".lbc1"); if (!f) return;
        var top = document.getElementById("lbTop");
        if (!top) { top = document.createElement("div"); top.id = "lbTop"; f.parentNode.insertBefore(top, f); top.appendChild(f); }
        var sm = f.querySelector("small"); if (sm && !sm.getAttribute("data-hy")) { sm.setAttribute("data-hy", "1"); sm.textContent = "Havola yuboring"; }
        var el = document.getElementById("lbPromoC");
        if (!S.me || !/^\d+$/.test(String(S.me.uid))) { if (el) el.remove(); return; }
        var html = "👥 Do‘stingni taklif qil<br>300 🪙 gacha<small>har bir faol do‘st uchun</small>";
        if (!el) {
          el = document.createElement("div"); el.id = "lbPromoC"; top.appendChild(el);
          window.refGo = window.refGo || function () { if (window.refOpen) return window.refOpen(); var s = document.createElement("script"); s.src = "/refpanel.js?v=" + Date.now(); s.onload = function () { window.refOpen(); }; document.head.appendChild(s); };
          el.onclick = function () { window.refGo(); };
        }
        if (el.dataset.t !== html) { el.dataset.t = html; el.innerHTML = html; }
      }, 1000);
    })();
    
;(function () {
      var tgw = window.Telegram && window.Telegram.WebApp;
      var hero = null, daily = null, dailyT = 0, recent = null, recentT = 0, recSig = "";
      if (!document.getElementById("hzCss")) {
        var st = document.createElement("style"); st.id = "hzCss";
        st.textContent = [
          "#lbPanel .lbcards{display:none!important}",
          "@keyframes hzSh{0%{left:-60%}60%,100%{left:140%}}",
          "@keyframes hzS{0%{background-position:200% 0}100%{background-position:-200% 0}}",
          "@keyframes hzG{0%,100%{box-shadow:0 0 8px #ffb300}50%{box-shadow:0 0 22px #ff5e00}}",
          ".hz{margin:4px 0 12px;color:#fff;text-align:left}",
          ".hzHead{display:flex;align-items:center;gap:12px;padding:6px 2px 10px}",
          ".hzLogo{width:50px;height:50px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:25px;flex:none;background:radial-gradient(circle at 35% 30%,#5b3fd0,#1d1350);box-shadow:0 0 0 2px #9a7bff,0 0 18px rgba(154,123,255,.7)}",
          ".hzHt{flex:1;min-width:0}.hzHt b{display:block;font-size:19px;letter-spacing:.2px}.hzHt span{font-size:12px;color:#a9b8ff}",
          ".hzOn{display:flex;align-items:center;gap:7px;padding:7px 13px;border-radius:20px;border:1.5px solid #19c8a0;background:rgba(25,200,160,.14);font-weight:700;font-size:14px;flex:none}",
          ".hzOn i{width:10px;height:10px;border-radius:50%;background:#2dff72;box-shadow:0 0 8px #2dff72}",
          ".hzTitle{display:flex;align-items:center;gap:10px;margin:2px 0 12px}",
          ".hzPad{font-size:34px;flex:none}.hzTitle h1{margin:0;font-size:28px;font-weight:900;letter-spacing:.5px;line-height:1.05}",
          ".hzTitle p{margin:3px 0 0;font-size:13px;opacity:.82;line-height:1.25}",
          ".hzGrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}",
          ".hzC{position:relative;overflow:hidden;border-radius:22px;padding:14px;min-height:158px;display:flex;flex-direction:column;cursor:pointer;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.32),0 8px 22px rgba(0,0,0,.4);-webkit-tap-highlight-color:transparent;transition:transform .12s}",
          ".hzC:active,.hzW:active{transform:scale(.97)}",
          ".hzC::after,.hzW::after{content:'';position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.26),transparent);transform:skewX(-20deg);animation:hzSh 4.2s infinite;pointer-events:none}",
          ".hzIc{width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:26px;flex:none;background:rgba(255,255,255,.2);box-shadow:inset 0 0 0 2px rgba(255,255,255,.6),0 0 14px rgba(255,255,255,.28)}",
          ".hzC b{display:block;font-size:17px;margin-top:10px;line-height:1.15}",
          ".hzC small{display:block;font-size:12px;opacity:.92;margin-top:4px;line-height:1.3}",
          ".hzFoot{margin-top:auto;padding-top:10px;display:flex;align-items:center;justify-content:space-between;gap:6px}",
          ".hzGo{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.95);color:#5a2fd0;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:17px;flex:none;margin-left:auto}",
          ".hzPl{padding:9px 16px;border-radius:20px;border:2px solid rgba(255,255,255,.9);background:rgba(255,255,255,.14);font-weight:800;font-size:14px;margin-left:auto}",
          ".hzChip{padding:6px 10px;border-radius:14px;background:rgba(0,0,0,.22);font-weight:700;font-size:12px;white-space:nowrap}",
          ".hzC1{background:linear-gradient(145deg,#ff5d8f 0%,#c13cff 58%,#7a3dff 100%)}",
          ".hzC2{background:linear-gradient(145deg,#2c7bff 0%,#1fa6ff 60%,#1ad0ff 100%)}",
          ".hzC3{background:linear-gradient(145deg,#ff9a1f 0%,#ff6a1f 55%,#ff3d4f 100%)}",
          ".hzC4{background:linear-gradient(145deg,#18d27a 0%,#0fb58a 60%,#0e8fa0 100%)}",
          ".hzW{position:relative;overflow:hidden;margin-top:12px;border-radius:22px;padding:14px;display:flex;align-items:center;gap:12px;cursor:pointer;background:linear-gradient(100deg,#8a3dff,#5a35e0 60%,#6f3cf0);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.32),0 8px 22px rgba(0,0,0,.4);transition:transform .12s}",
          ".hzW .hzIc{width:46px;height:46px;font-size:23px}.hzW b{display:block;font-size:17px;white-space:nowrap}.hzW small{display:block;font-size:12px;opacity:.92;margin-top:3px;line-height:1.3}",
          ".hzBtn{margin-left:auto;flex:none;padding:9px 12px;border-radius:20px;border:2px solid rgba(255,255,255,.88);background:rgba(255,255,255,.14);font-weight:800;font-size:13px;white-space:nowrap}",
          ".hzPromo{margin-top:12px;border-radius:18px;padding:12px 14px;color:#2a1600;font-weight:800;font-size:14px;line-height:1.25;cursor:pointer;background:linear-gradient(110deg,#ffb300 20%,#fff4b0 40%,#ffb300 60%,#ff7a00 80%);background-size:300% 100%;animation:hzS 3s linear infinite,hzG 1.6s ease-in-out infinite}",
          ".hzPromo small{display:block;font-weight:700;opacity:.8;font-size:12px;margin-top:3px}",
          ".hzDaily{margin-top:12px;border-radius:18px;padding:12px 14px;display:flex;align-items:center;gap:12px;cursor:pointer;background:linear-gradient(110deg,#2a1b6e,#4b2aa8 50%,#2a1b6e);box-shadow:inset 0 0 0 1.5px #f5c542,0 0 18px rgba(245,197,66,.35)}",
          ".hzDi{font-size:30px;flex:none}.hzDaily small{display:block;color:#f5c542;font-weight:700;font-size:12px}.hzDaily b{display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
          ".hzN{flex:none;padding:7px 12px;border-radius:14px;background:rgba(245,197,66,.18);color:#ffd96b;font-weight:800;font-size:14px}",
          ".hzCnt{display:flex;gap:12px;margin-top:12px}",
          ".hzCn{position:relative;flex:1;min-width:0;border-radius:18px;padding:12px 8px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;cursor:pointer;background:rgba(255,255,255,.06);white-space:nowrap}",
          ".hzDot{position:absolute;top:8px;right:10px;width:11px;height:11px;border-radius:50%;background:#ff3b4e;box-shadow:0 0 8px #ff3b4e}",
          ".hzCn b{font-size:21px}",
          "#hzCp{box-shadow:inset 0 0 0 1.5px #1fcf8a;color:#9dffd0}#hzCf{box-shadow:inset 0 0 0 1.5px #4d8dff;color:#b6d0ff}",
          ".hzRec{margin-top:12px;border-radius:20px;padding:12px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1.5px rgba(139,124,255,.55)}",
          ".hzRh{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.hzRh b{font-size:16px}.hzRh span{font-size:13px;color:#9fb0ff;cursor:pointer}",
          ".hzRl{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px}",
          ".hzG{flex:1 0 82px;min-width:82px;border-radius:14px;padding:9px 6px;background:rgba(255,255,255,.07);text-align:center;cursor:pointer}",
          ".hzV{display:flex;align-items:center;justify-content:center;gap:5px;height:34px}",
          ".hzV img,.hzV .hzO,.hzV .hzMe{width:28px;height:28px;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;background:#3b34a8;font-size:15px;font-weight:700}",
          ".hzV small{opacity:.6;font-size:11px}",
          ".hzG em{display:block;font-style:normal;font-size:12px;font-weight:700;border-radius:10px;padding:3px 0;margin:7px 4px 4px}",
          ".hzG em.w{background:rgba(32,200,110,.22);color:#7dffb0}.hzG em.l{background:rgba(255,80,90,.22);color:#ff9aa2}.hzG em.d{background:rgba(160,170,210,.22);color:#cfd6f5}",
          ".hzG small{display:block;font-size:10px;opacity:.65;white-space:nowrap}",
          "@media (prefers-reduced-motion:reduce){.hzC::after,.hzW::after,.hzPromo{animation:none!important}}"
        ].join("");
        document.head.appendChild(st);
      }
      var HTML =
        "<div class=\"hzHead\"><div class=\"hzLogo\">👑</div><div class=\"hzHt\"><b>ShashkaPROBot</b><span>O‘yin • Do‘stlar • G‘alaba</span></div><div class=\"hzOn\"><i></i>Online</div></div>" +
        "<div class=\"hzTitle\"><span class=\"hzPad\">🎮</span><div><h1>O‘YIN ZALI</h1><p>O‘yiningizga mos o‘yinni tanlang va boshlang!</p></div></div>" +
        "<div class=\"hzGrid\">" +
        "<div class=\"hzC hzC1\" id=\"hzFr\"><div class=\"hzIc\">🤝</div><b>Do‘st bilan o‘ynash</b><small>Havola yuboring — do‘stingiz bossa, o‘yin boshlanadi</small><div class=\"hzFoot\"><span class=\"hzGo\">➜</span></div></div>" +
        "<div class=\"hzC hzC2\" id=\"hzRnd\"><div class=\"hzIc\">🔀</div><b>Tasodifiy raqib</b><small>Tasodifiy o‘yinchi bilan o‘ynang</small><div class=\"hzFoot\"><span class=\"hzPl\" id=\"hzRndB\">▶ O‘ynash</span></div></div>" +
        "<div class=\"hzC hzC3\" id=\"hzQk\"><div class=\"hzIc\">⚡</div><b>Tezkor o‘yin</b><small>Vaqtingiz kammi? Tez o‘yin tanlang!</small><div class=\"hzFoot\"><span class=\"hzChip\" id=\"hzQkC\">⏱ Tez</span><span class=\"hzGo\">➜</span></div></div>" +
        "<div class=\"hzC hzC4\" id=\"hzAi\"><div class=\"hzIc\">🤖</div><b>Kompyuterga qarshi</b><small>Sun‘iy intellekt bilan mahoratingizni sinang!</small><div class=\"hzFoot\"><span class=\"hzChip\">🎯 Mashq</span><span class=\"hzGo\">➜</span></div></div>" +
        "</div>" +
        "<div class=\"hzW\" id=\"hzMkR\"><div class=\"hzIc\">🏠</div><div style=\"min-width:0\"><b>Xona yaratish</b><small>Vaqt va pozitsiyani tanlang, do‘stlarni taklif qiling.</small></div><span class=\"hzBtn\">＋ Yaratish</span></div>" +
        "<div class=\"hzPromo\" id=\"hzPromo\" style=\"display:none\"></div>" +
        "<div class=\"hzDaily\" id=\"hzDaily\" style=\"display:none\"></div>" +
        "<div class=\"hzCnt\"><div class=\"hzCn\" id=\"hzCp\"></div><div class=\"hzCn\" id=\"hzCf\"></div></div>" +
        "<div class=\"hzRec\" id=\"hzRec\" style=\"display:none\"></div>";
      function ago(ts) {
        var m = Math.max(0, Math.floor((Date.now() - ts) / 60000));
        if (m < 1) return "hozir";
        if (m < 60) return m + " daqiqa oldin";
        var h = Math.floor(m / 60);
        if (h < 24) return h + " soat oldin";
        return Math.floor(h / 24) + " kun oldin";
      }
      function shortTc() {
        var sel = document.getElementById("lbTc"); if (!sel) return null;
        var best = null, bv = 1e9, i, v;
        for (i = 0; i < sel.options.length; i++) {
          v = parseFloat(sel.options[i].value);
          if (isFinite(v) && v > 0 && v < bv) { bv = v; best = sel.options[i].value; }
        }
        return best;
      }
      function addMk(e) {
        if (document.getElementById("hzMk")) return;
        var d = document.createElement("div"); d.className = "row";
        d.innerHTML = "<button id=\"hzMk\" style=\"flex:1\">🔗 Havola yaratish va ulashish</button>";
        e.appendChild(d);
        document.getElementById("hzMk").onclick = function () { window.lbFriend(); };
      }
      function openSet() {
        var e = $("lbSet"); if (!e) return;
        var show = e.style.display === "none";
        e.style.display = show ? "block" : "none";
        if (show) { addMk(e); try { e.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (x) {} }
      }
      function quickShort() {
        var sel = $("lbTc"), q = $("lbQuick"), t = shortTc();
        if (!sel || !q) return;
        if (S.inQueue) { q.click(); return; }
        if (!t) { openSet(); return; }
        var old = sel.value; sel.value = t; q.click(); sel.value = old;
      }
      function goList(f) {
        curTab = "pl"; window.__lbF = f; renderAll();
        var l = $("lbPl"); try { l.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (x) {}
      }
      function sharePromo() {
        if (!S.me) return;
        var link = (window.TG_APP_LINK || "https://t.me/DraughtsPRObot/play") + "?startapp=ref_" + S.me.uid;
        var u = "https://t.me/share/url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent("Shashka PRO — kel, 500 🪙 sovg‘a!");
        if (tgw && tgw.openTelegramLink) tgw.openTelegramLink(u); else window.open(u, "_blank");
      }
      function loadDaily() {
        if (Date.now() - dailyT < 60000) return; dailyT = Date.now();
        fetch("/api/puzzles/day", { headers: { "x-init-data": initData } })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) { daily = d && d.top && d.top[0] ? d.top[0] : null; })
          .catch(function () {});
      }
      function loadRecent() {
        if (Date.now() - recentT < 90000) return; recentT = Date.now();
        fetch("/api/archive", { headers: { "x-init-data": initData } })
          .then(function (r) { return r.json(); })
          .then(function (d) { recent = ((d && d.list) || []).slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); }).slice(0, 4); })
          .catch(function () {});
      }
      function openGame(g) {
        if (!window.spAnalyze) return;
        window.spBoardOpen({
          white: g.w, black: g.b, winner: g.win,
          moves: (g.m || []).map(function (x) { return { from: { r: x[0], c: x[1] }, to: { r: x[2], c: x[3] }, captures: (x[4] || []).map(function (y) { return { r: y[0], c: y[1] }; }) }; })
        });
      }
      function renderRecent() {
        var box = document.getElementById("hzRec"); if (!box) return;
        box.style.display = "none"; return;
        var nm = (S.me && S.me.name) || (typeof myName === "string" ? myName : "");
        var sig = recent.map(function (g) { return g.at; }).join(",") + "|" + nm + "|" + Math.floor(Date.now() / 60000);
        box.style.display = "block";
        if (sig === recSig) return;
        recSig = sig;
        var meAv = S.me && S.me.uid ? "<img src=\"/api/av/" + encodeURIComponent(S.me.uid) + "\" onerror=\"this.outerHTML='<span class=hzMe>👤</span>'\">" : "<span class=\"hzMe\">👤</span>";
        var h = "<div class=\"hzRh\"><b>🕒 Oxirgi o‘yinlar</b><span data-hz=\"all\">Barchasi ›</span></div><div class=\"hzRl\">";
        recent.forEach(function (g, i) {
          var mc = g.w === nm ? "white" : (g.b === nm ? "black" : null);
          var opp = mc === "black" ? g.w : g.b, lab, cls;
          if (g.win === "white" || g.win === "black") {
            if (mc) { var won = g.win === mc; lab = won ? "G‘alaba" : "Mag‘lubiyat"; cls = won ? "w" : "l"; }
            else { lab = g.win === "white" ? "⚪ yutdi" : "⚫ yutdi"; cls = "d"; }
          } else { lab = "Durang"; cls = "d"; }
          h += "<div class=\"hzG\" data-hz=\"g" + i + "\"><div class=\"hzV\">" + meAv + "<small>vs</small><span class=\"hzO\">" + esc(String(opp || "?").charAt(0).toUpperCase()) + "</span></div><em class=\"" + cls + "\">" + lab + "</em><small>" + ago(g.at) + "</small></div>";
        });
        box.innerHTML = h + "</div>";
      }
      function build() {
        var anchor = panel && panel.querySelector(".lbcards"); if (!anchor) return;
        hero = document.createElement("div"); hero.id = "hzHero"; hero.className = "hz";
        hero.innerHTML = HTML;
        anchor.parentNode.insertBefore(hero, anchor);
        $("hzFr").onclick = function () { window.lbFriend(); };
        $("hzRnd").onclick = function () { var q = $("lbQuick"); if (q) q.click(); };
        $("hzQk").onclick = quickShort;
        $("hzAi").onclick = function () {
          if (!window.aiShow) return;
          try { if (window.lbNav) window.lbNav.close(); } catch (x) {}
          window.aiShow("play");
        };
        $("hzMkR").onclick = openSet;
        $("hzPromo").onclick = sharePromo;
        $("hzDaily").onclick = function () { if (window.mnA) window.mnA("@puz"); };
        $("hzCp").onclick = function () { goList(false); };
        $("hzCf").onclick = function () { goList(true); };
        $("hzRec").onclick = function (e) {
          var t = e.target; while (t && t !== this && !(t.getAttribute && t.getAttribute("data-hz"))) t = t.parentNode;
          var k = t && t.getAttribute ? t.getAttribute("data-hz") : "";
          if (k === "all") { if (window.mnA) window.mnA("@arch"); }
          else if (/^g\d+$/.test(k || "") && recent && recent[Number(k.slice(1))]) openGame(recent[Number(k.slice(1))]);
        };
      }
      function setHtml(el, html) { if (el && el.dataset.t !== html) { el.dataset.t = html; el.innerHTML = html; } }
      function tick() {
        if (!panel) return;
        if (!hero) { build(); if (!hero) return; }
        var show = curTab === "pl", want = show ? "" : "none";
        if (hero.style.display !== want) hero.style.display = want;
        if (!show || document.hidden || $("rcFrameOv") || $("mxOv")) return;
        var rb = $("hzRndB"), tx = S.inQueue ? "⏳ Bekor qilish" : "▶ O‘ynash";
        if (rb && rb.textContent !== tx) rb.textContent = tx;
        var qc = $("hzQkC"), t = shortTc(), qt = t ? "⏱ " + t : "⏱ Tez";
        if (qc && qc.textContent !== qt) qc.textContent = qt;
        var fl = S.friends || [], nf = fl.filter(function (f) { return f.online; }).length;
        setHtml($("hzCp"), "👥 <b>" + presenceLabel("all", (S.players || []).filter(function (p) { return !isBotUid(p.uid); }).length) + "</b> o‘yinchi online" + ((S.incoming || []).length ? "<i class=\"hzDot\"></i>" : ""));
        setHtml($("hzCf"), "🤝 <b>" + presenceLabel("friendsOnline", nf) + "</b> do‘st online" + ((S.freqIn || []).length ? "<i class=\"hzDot\"></i>" : ""));
        var p = S.promo, pe = $("hzPromo");
        if (!p || !p.on || !S.me) pe.style.display = "none";
        else {
          var left = Math.max(0, p.end - Date.now()), d = Math.floor(left / 86400000), h = Math.floor(left % 86400000 / 3600000), m = Math.floor(left % 3600000 / 60000);
          pe.style.display = "block";
          setHtml(pe, "🔥 Shoshiling! Do‘stingni taklif qil: +200 🪙<small>" + d + " kun " + h + " soat " + m + " daq qoldi · bosib ulashing</small>");
        }
        var de = $("hzDaily");
        if (!daily) de.style.display = "none";
        else {
          de.style.display = "flex";
          setHtml(de, "<div class=\"hzDi\">🧩</div><div style=\"flex:1;min-width:0\"><small>Kunning masala ustasi</small><b>👑 " + esc(daily.name) + "</b></div><span class=\"hzN\">✅ " + esc(daily.n) + " ta</span>");
        }
        if (panelOpen && !document.hidden && !$("rcFrameOv") && !$("mxOv")) { loadDaily(); }
        renderRecent();
      }
      window.spBuildHome = tick;
      setInterval(tick, 1000);
    })();
    // O'ynash sahifasi (navbar.js) uchun: tanlangan vaqt bilan raqib qidirish / do'stga havola
    function botPrem(id) {   // Premium botlar: bepul foydalanuvchiga Premium oynasi
      if (!/^bot_(champ|monster|terminator|kingkong)$/.test(id) || (S.me && S.me.prem)) return false;
      toast("👑 Bu bot faqat Premium uchun", null, 2500); if (window.premGo) window.premGo(); return true;
    }
    window.lbPlay = {
      bot: function (uid, tc, color, pos) { if (!botPrem(uid)) sendMsg({ type: "lbChallenge", toUid: uid, tc: tc, color: color || "white", pos: pos || "std", games: 1 }); },   // «Botlar» oynasidan (navbar.js)
      addBots: function (tid, ids, club) { sendMsg({ type: "lbTAddBots", tid: tid, botIds: ids, club: !!club }); },
      bcast: function (tc) { sendMsg({ type: "lbBroadcast", tc: tc, pos: window.nvPos || "std" }); },
      quick: function (tc, voice) { if (S.inQueue) sendMsg({ type: "lbQuickCancel" }); sendMsg({ type: "lbQuick", tc: tc, pos: window.nvPos || ($("lbPos") || {}).value || "std", games: 1, voice: !!voice }); },
      cancel: function () { sendMsg({ type: "lbQuickCancel" }); },
      friend: function (tc, voice) { sendMsg({ type: "lbFriendNew", tc: tc, pos: window.nvPos || ($("lbPos") || {}).value || "std", games: 1, voice: !!voice }); toast("🔗 Havola tayyorlanmoqda…", null, 2000); },
      state: function () { return { inQueue: !!S.inQueue, tc: S.myQueueTc || null, seekers: S.seekers || {}, online: (S.players || []).length, friendsOnline: (S.friends || []).filter(function (f) { return f.online; }).length }; },
      // 🏠 bosh sahifa (homex.js) uchun: o‘qish uchun nusxa va javob amallari
      snap: function () { return { me: S.me || null, players: S.players || [], friends: S.friends || [], incoming: S.incoming || [], freqIn: S.freqIn || [], tournaments: S.tournaments || [], simuls: S.simuls || [] }; },
      respond: function (id, ok) { sendMsg({ type: "lbRespond", id: id, accept: !!ok }); },
      friendResp: function (uid, ok) { sendMsg({ type: "lbFriendResp", uid: uid, accept: !!ok }); }
    };
    window.lbFriend = function () { sendMsg({ type: "lbFriendNew", tc: $("lbTc").value, pos: $("lbPos").value, games: Number($("lbGm").value) }); toast("🔗 Havola tayyorlanmoqda…", null, 2000); };
    var tFil = "new";
    window.lbTF = function (f) { tFil = f === 2 ? "fin" : "new"; renderTournaments(); };
    window.lbSend = sendMsg;   // tform.js (🔁 doimiy turnirlar) uchun
    window.lbTPlus = function () { var f = $("lbTform"); if (f) f.style.display = f.style.display === "none" ? "block" : "none"; };
    window.lbTRef = function () { renderTournaments(); };
    function renderTournaments() {
      if (!document.getElementById("lbTStyle")) {
        var stt = document.createElement("style"); stt.id = "lbTStyle";
        stt.textContent = "#lbT{padding-top:4px}#lbTbar{display:flex;align-items:center;gap:8px;margin:6px 0 10px}#lbTbar .tabs{flex:1;display:flex;gap:6px;margin:0}#lbTbar .tabs button{flex:1;padding:11px 6px;border-radius:14px}#lbTbar .tabs button.on{background:#12a966;color:#fff}#lbTbar .ib{width:44px;height:44px;padding:0;font-size:20px;border-radius:14px}#lbTs .card,#lbTform{border-radius:18px;background:#161a3a;border:1px solid rgba(255,255,255,.1)}";
        document.head.appendChild(stt);
      }
      if (!document.getElementById("lbArena")) { var _as = document.createElement("style"); _as.id = "lbArena"; _as.textContent = "" +
"#lbHero{margin:0 0 12px}" +
".lbhb{position:relative;overflow:hidden;border-radius:20px;padding:16px;background:radial-gradient(circle at 85% 20%,rgba(245,183,43,.28),transparent 55%),linear-gradient(135deg,#2a1d52,#1a1440 60%,#3a2a08);border:1px solid #f5b72b;box-shadow:0 0 22px rgba(245,183,43,.35)}" +
".lbhb .tg{display:inline-block;font-size:11px;font-weight:800;padding:3px 9px;border-radius:9px;background:#ff8a1f;color:#fff}" +
".lbhb h3{margin:8px 0 2px;font-size:22px;font-weight:900;color:#fff}" +
".lbhb p{margin:0 0 8px;font-size:13px;opacity:.8}" +
".lbhb .tm{font-size:13px;opacity:.9;margin-bottom:10px}.lbhb .tm b{font-size:16px}" +
".lbhb button{border:0;border-radius:14px;padding:11px 18px;font-weight:800;font-size:15px;color:#2a1d00;background:linear-gradient(180deg,#ffd45a,#f5a623)}" +
"#lbTbar .tabs button{border:1px solid #2a3470;border-radius:14px;background:#10143a}" +
"#lbTbar .tabs button.on{border-color:#2fc8ff;box-shadow:0 0 10px rgba(47,200,255,.5)}" +
"#lbTs .card{border-radius:18px;border:1px solid #3d5bd9;background:linear-gradient(180deg,#1b2350,#10143a);box-shadow:0 0 14px rgba(61,91,217,.35)}" +
"#lbTs .card.lbta{border-color:#2fd37a;background:linear-gradient(180deg,#0f3a2c,#0c1a22);box-shadow:0 0 14px rgba(47,211,122,.35)}" +
"#lbTs .card.lbts{border-color:#7a5cf0;background:linear-gradient(180deg,#2a1f6e,#14123a);box-shadow:0 0 14px rgba(122,92,240,.4)}" +
".lbcl{border-radius:20px!important;border:1px solid #2a3470!important;background:linear-gradient(180deg,#141a44,#0e1233)!important;box-shadow:0 0 14px rgba(61,91,217,.25)}" +
".lbcr{border-radius:16px!important;border:1px solid #2a3470!important}" +
".lbmy{margin:10px 0}.lbmy .r{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 2px;border-top:1px solid rgba(255,255,255,.08);cursor:pointer}.lbmy .r:first-of-type{border-top:0}" +
".lbdr{display:flex;align-items:center;gap:10px;margin:10px 0;padding:12px;border-radius:18px;background:#10143a;border:1px solid #3d5bd9;box-shadow:0 0 14px rgba(61,91,217,.3)}";
document.head.appendChild(_as); }
      var _bx = $("lbT");
      if (_bx && !$("lbTbar")) {
        var _f = _bx.querySelector(".card"); if (_f) { _f.id = "lbTform"; _f.style.display = "none"; }
        var _d = document.createElement("div"); _d.id = "lbTbar"; _bx.insertBefore(_d, _bx.firstChild);
      }
      renderClubs();
      if ($("lbTbar")) {
        var _n = (S.tournaments || []).filter(function (t) { return t.status !== "finished"; }).length;
        $("lbTbar").innerHTML = '<div class="tabs"><button class="' + (tFil === "new" ? "on" : "") + '" onclick="lbTF(1)">⚡ Yangi ' + _n + '</button><button class="' + (tFil === "fin" ? "on" : "") + '" onclick="lbTF(2)" style="flex:0 0 52px;min-width:52px;max-width:52px;padding:0;font-size:22px">🏁</button><button type="button" onclick="window.spBgPicker&&window.spBgPicker()" style="flex:0 0 52px;min-width:52px;max-width:52px;padding:0;font-size:22px">🎨</button></div>' +
          '<button class="sec ib" onclick="lbTPlus()">➕</button><button class="sec ib" onclick="lbTRef()">🔄</button>';
      }
      var me = S.me ? S.me.uid : "";
      var ts = (S.tournaments || []).filter(function (t) { return tFil === "fin" ? t.status === "finished" : t.status !== "finished"; }).sort(function (a, b) {
        var o = { running: 0, reg: 1, finished: 2 };
        return o[a.status] - o[b.status];
      });
      if (!document.getElementById("lbArena2")) { var _s2 = document.createElement("style"); _s2.id = "lbArena2"; _s2.textContent = "" +
".lbhb::before,.lbhb::after,.lbhb *::before,.lbhb *::after{content:none!important;display:none!important}" +
".lbhb *{box-shadow:none!important;filter:none!important;text-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;outline:0!important}" +
".lbhb h3,.lbhb p,.lbhb .tm,.lbhb b{background:none!important;border:0!important;margin-left:0}" +
".lbhb .tg{background:#ff8a1f!important;color:#fff!important}" +
".lbhb button{background:linear-gradient(180deg,#ffd45a,#f5a623)!important;color:#2a1d00!important;border:0!important;width:auto!important}"; document.head.appendChild(_s2); }
      if (!document.getElementById("lbRayCss")) { var _s3 = document.createElement("style"); _s3.id = "lbRayCss"; _s3.textContent = "" +
"@keyframes lbSw{0%{left:-50%}55%,100%{left:135%}}" +
"@keyframes lbGlG{0%,100%{box-shadow:0 0 14px rgba(245,183,43,.35)}50%{box-shadow:0 0 30px rgba(245,183,43,.8)}}" +
"@keyframes lbGlB{0%,100%{box-shadow:0 0 14px rgba(47,200,255,.35)}50%{box-shadow:0 0 30px rgba(47,200,255,.8)}}" +
".lbray{position:absolute;top:-30%;bottom:-30%;left:-50%;width:30%;pointer-events:none;z-index:2;transform:skewX(-22deg);background:linear-gradient(90deg,transparent,rgba(255,255,255,.38),transparent);animation:lbSw 3.2s ease-in-out infinite}" +
".lbray.b{width:12%;background:linear-gradient(90deg,transparent,rgba(255,214,102,.6),transparent);animation-delay:.45s}" +
".lbhb{animation:lbGlG 2.6s ease-in-out infinite}" +
".lbhb.lbcb{animation-name:lbGlB;background:radial-gradient(circle at 85% 20%,rgba(47,200,255,.28),transparent 55%),linear-gradient(135deg,#10285a,#14123a 60%,#0b3a4a);border-color:#2fc8ff}" +
".lbhb.lbcb .tg{background:#1f8fff!important}" +
".lbhb.lbcb button{background:linear-gradient(180deg,#5ad0ff,#2f7bff)!important;color:#fff!important}"; document.head.appendChild(_s3); }
      window.lbRays = function () {
        [].forEach.call(document.querySelectorAll(".lbhb,#lbHero div[onclick]"), function (e) {
          if (e.getAttribute("data-ray")) return;
          e.setAttribute("data-ray", "1");
          if (getComputedStyle(e).position === "static") e.style.position = "relative";
          e.style.overflow = "hidden";
          e.insertAdjacentHTML("beforeend", "<i class='lbray'></i><i class='lbray b'></i>");
        });
      };
      window.lbClubFix = function () {
        var card = null, all = document.querySelectorAll(".lbcl");
        for (var i = 0; i < all.length; i++) if (/Klublarga|клубы|clubs/i.test(all[i].textContent)) { card = all[i]; break; }
        var bn = document.getElementById("lbClubBn");
        if (!card) { if (bn) bn.remove(); return; }
        card.style.display = window.__lbCO ? "" : "none";
        if (bn && bn.nextSibling !== card) { bn.remove(); bn = null; }
        if (!bn) {
          bn = document.createElement("div"); bn.id = "lbClubBn"; bn.className = "lbhb lbcb";
          bn.style.cssText = "cursor:pointer;margin:0 0 12px";
          bn.onclick = function () { window.__lbCO = !window.__lbCO; window.lbClubFix(); };
          card.parentNode.insertBefore(bn, card);
        }
        var st = window.__lbCO ? "1" : "0";
        if (bn.getAttribute("data-st") !== st) {
          bn.setAttribute("data-st", st); bn.removeAttribute("data-ray");
          bn.innerHTML = "<span class='tg'>KLUBLAR</span><h3>👥 Klublar</h3><p>Klub safida o‘ynang va turnirlarda birga qatnashing.</p><button type='button'>" + (window.__lbCO ? "Yopish ‹" : "Klublarni ko‘rish ›") + "</button>";
        }
        var par = card.parentNode;
        if (window.__lbOE !== par) {
          if (window.__lbOb) window.__lbOb.disconnect();
          window.__lbOE = par;
          window.__lbOb = new MutationObserver(function () {
            if (window.__lbBz) return; window.__lbBz = 1;
            try { window.lbClubFix(); } finally { setTimeout(function () { window.__lbBz = 0; }, 0); }
          });
          window.__lbOb.observe(par, { childList: true });
        }
        window.lbRays();
      };
      
      var _hb = $("lbHero");
      if (!_hb && $("lbTbar")) { _hb = document.createElement("div"); _hb.id = "lbHero"; $("lbTbar").parentNode.insertBefore(_hb, $("lbTbar")); }
      if (_hb) {
        var _a = (S.tournaments || []).filter(function (t) { return t.status === "running"; })[0] || (S.tournaments || []).filter(function (t) { return t.status === "reg"; })[0];
        if (tFil === "fin") _hb.innerHTML = "";
        else if (!_a) {
          var _qc = function (bg, bd, ic, t1, t2) { return "<div onclick=\"lbTPlus()\" style=\"flex:1;cursor:pointer;border-radius:18px;padding:14px 12px;background:" + bg + ";border:1px solid " + bd + ";box-shadow:0 0 14px " + bd + "66\"><div style=\"font-size:26px\">" + ic + "</div><b style=\"display:block;margin-top:6px\">" + t1 + "</b><div class=\"muted\" style=\"font-size:12px;margin-top:2px\">" + t2 + "</div></div>"; };
          _hb.innerHTML = "<div class='lbhb'><span class='tg'>TURNIRLAR</span><h3>🏆 Birinchi turnirni oching!</h3><p>Do‘stlaringizni yig‘ing va eng kuchli o‘yinchi bo‘ling.</p><button onclick=\"lbTPlus()\">Turnir ochish ›</button></div>" +
            "<div style='display:flex;gap:10px;margin-top:12px'>" + _qc("linear-gradient(180deg,#0f3a2c,#0c1a22)", "#2fd37a", "⚔️", "Arena turnir", "Vaqt bo‘yicha, ochko yig‘ing") + _qc("linear-gradient(180deg,#2a1f6e,#14123a)", "#7a5cf0", "🏆", "Swiss turnir", "Turlar bo‘yicha o‘ynaladi") + "</div>";
        }
        
        else {
          var _ms = _a.status === "reg" ? (_a.startAt ? _a.startAt - Date.now() : 0) : (_a.endAt ? _a.endAt - Date.now() : 0), _lt = "";
          if (_ms > 0) { var _m = Math.floor(_ms / 60000), _d = Math.floor(_m / 1440), _h = Math.floor(_m % 1440 / 60); _m = _m % 60; _lt = "<div class='tm'>🕒 " + (_a.status === "reg" ? "Boshlanishiga" : "Qolgan vaqt") + ": <b>" + (_d ? _d + " kun " : "") + (_h || _d ? _h + " soat " : "") + _m + " daqiqa</b></div>"; }
          var _jn = _a.players.some(function (p) { return p.uid === me; });
          _hb.innerHTML = "<div class='lbhb'><span class='tg'>" + (_a.status === "running" ? "AKTIV TURNIR 🔥" : "RO‘YXAT OCHIQ") + "</span><h3>" + esc(_a.name) + "</h3><p>" + esc(_a.tc) + (_a.pos === "idf" ? " · IDF 780" : _a.pos === "chk" ? " · Checkers" : "") + " · " + _a.players.length + " o‘yinchi</p>" + _lt +
            "<button onclick=\"var e=document.getElementById('lbtc_" + esc(_a.id) + "');if(e)e.scrollIntoView({behavior:'smooth',block:'center'})\">" + (_jn ? "Ko‘rish ›" : "Qo‘shilish ›") + "</button></div>";
        }
      }
      window.lbClubFix(); window.lbRays();
      var _tsb = $("lbTs");
      if (_tsb) {
        var _dr = $("lbDream");
        if (!_dr) { _dr = document.createElement("div"); _dr.id = "lbDream"; _tsb.parentNode.insertBefore(_dr, _tsb.nextSibling); }
        var _my = (S.tournaments || []).filter(function (t) { return t.players.some(function (p) { return p.uid === me; }); }).slice(0, 4), _mh = "";
        if (false && _my.length) {
          _mh = "<div class='lbcl lbmy'><b>👤 Mening turnirlarim</b>" + _my.map(function (t) {
            var k = 0; t.players.forEach(function (p, i) { if (p.uid === me) k = i + 1; });
            var tx = t.status === "finished" ? "Tugatildi" : (t.status === "running" ? "Davom etmoqda" : "Ro‘yxat ochiq");
            return "<div class='r' onclick=\"var e=document.getElementById('lbtc_" + esc(t.id) + "');if(e)e.scrollIntoView({behavior:'smooth',block:'center'})\"><span>" + (t.type === "arena" ? "⚔️" : "🏆") + " " + esc(t.name) + " <small class='muted'>" + tx + "</small></span><b>" + k + "-o‘rin</b></div>";
          }).join("") + "</div>";
        }
        _dr.innerHTML = _mh + "<div class='lbdr'><span style='font-size:28px'>🎯</span><div><b>Orzular sari! 💪</b><div class='muted'>Turnirda g‘alaba qozon va eng kuchli o‘yinchi bo‘l!</div></div></div>";
      }
      if (!ts.length) { $("lbTs").innerHTML = tFil === "fin" ? "<div class=\"card muted\">Tugagan turnirlar hali yo‘q.</div>" : ""; return; }
      var h = "";
      window.__tOpen = window.__tOpen || {};
    (function () { if (document.getElementById("tkStyle")) return; var st = document.createElement("style"); st.id = "tkStyle"; st.textContent = `
.lbtk{background:linear-gradient(160deg,#181e45,#12162f);border:1px solid #2a3160;border-radius:18px;padding:14px;margin:12px 0}
.lbtk.lbta{border-color:#5b4a9e}
.tkh{display:flex;align-items:center;gap:10px;cursor:pointer}
.tki{width:44px;height:44px;border-radius:12px;background:#222a5a;display:flex;align-items:center;justify-content:center;font-size:22px;flex:none}
.lbtk.lbta .tki{background:#3a2f6e}
.tkn{flex:1;min-width:0;font-size:17px;font-weight:700;color:#fff;line-height:1.25;word-break:break-word}
.tkn small{display:block;font-size:12px;font-weight:400;color:#8f97c8;margin-top:3px}
.tkb{font-size:12px;padding:5px 10px;border-radius:10px;white-space:nowrap;font-weight:600;background:#1d2a5c;color:#7ea6ff}
.tkb_running{background:#143d33;color:#2ecc71}
.tkb_finished{background:#2a2f4a;color:#9aa0c0}
.tks{margin-top:12px;padding:9px 12px;border-radius:10px;font-size:14px;font-weight:600;background:#1b2350;color:#9fb8ff}
.tks_running{background:#143d33;color:#4ee08a}
.tks_finished{background:#2a2f4a;color:#9aa0c0}
.tkg{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.tkc{font-size:12px;padding:5px 10px;border-radius:8px;background:#1e2552;color:#c3c9ee}
.tkf{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 12px;margin-top:12px;font-size:13px;color:#8f97c8}
.tkf b{color:#fff}
.tkd{color:#aab0d6;font-size:14px;margin:6px 0}
.tkd b{color:#fff}
.lbtk .muted{margin-top:6px}
.lbtk .row{margin-top:12px;gap:8px;flex-wrap:wrap}
.lbtk .row button{flex:1 1 calc(50% - 8px);min-width:110px}
.lbtk .tbody{border:1px solid #2a3160;border-radius:14px;margin-top:12px}
.lbtk table{width:100%;border-collapse:collapse;font-size:14px}
.lbtk th{color:#8087b8;font-size:11px;text-transform:uppercase;text-align:left;padding:9px 8px;background:#1c2250}
.lbtk td{padding:11px 8px;border-top:1px solid #262c58}
.lbtk td:nth-child(3){color:#f5c542;font-weight:700}
`; document.head.appendChild(st); })(); window.lbTog = function (id) { window.__tOpen[id] = !window.__tOpen[id]; var e = document.querySelector("#lbtc_" + id + " .tbody"); if (e) e.style.display = window.__tOpen[id] ? "block" : "none"; };
      ts.forEach(function (t) {
        var joined = t.players.some(function (p) { return p.uid === me; });
        var arena = t.type === "arena";
        var mins = function (ms) { return Math.max(0, Math.ceil(ms / 60000)) + " daq"; };
        var st = arena
          ? (t.status === "reg" ? (t.startAt ? "" : "Ro‘yxat ochiq") : (t.status === "running" ? (t.ending ? "Tugayapti…" : "") : "Tugagan"))
          : (t.status === "reg" ? "Ro‘yxat ochiq · " + (t.roundsWanted || "?") + " tur" + "" : (t.status === "running" ? t.round + "/" + t.rounds + "-tur" : "Tugagan"));
        var _p2 = function (n) { return ("0" + n).slice(-2); }, _ex = [];
        if (t.startAt && t.status === "reg") { var _d = new Date(t.startAt); _ex.push("🕐 " + (_d.toDateString() === new Date().toDateString() ? "" : _p2(_d.getDate()) + "." + _p2(_d.getMonth() + 1) + " ") + _p2(_d.getHours()) + ":" + _p2(_d.getMinutes())); }
        if (t.prize > 0) _ex.push("🪙 Mukofot: " + t.prize + " (" + (t.places || 3) + " o‘ringa)");
        if (arena || (t.type === 'swiss' && t.berserk)) _ex.push(t.berserk === false ? "⚡ Berserk yo‘q" : "⚡ Berserk");
        _ex.push(t.rated === false ? "🤝 Reytingsiz" : "⭐ Reytingli");
        var _st0 = st; if (_ex.length) st += (st ? "<br>" : "") + _ex.join(" · ");
        var _bs = t.status === "reg" ? "Ro‘yxat ochiq" : (t.status === "running" ? "O‘ynalmoqda" : "Tugagan");
        var _chips = _ex.map(function (x) { return "<span class=\"tkc\">" + x + "</span>"; }).join("");
        h += "<div class=\"card lbtk " + (arena ? "lbta" : "lbts") + "\" id=\"lbtc_" + esc(t.id) + "\">" +
          "<div class=\"tkh\" onclick=\"lbTog('" + esc(t.id) + "')\"><div class=\"tki\">" + (arena ? "⚔️" : "🏆") + "</div><div class=\"tkn\">" + esc(t.name) + "<small>⏱ " + esc(t.tc) + " · " + (t.pos === "idf" ? "IDF 780" : t.pos === "chk" ? "Checkers" : "♟ Standart") + "</small></div><span class=\"tkb tkb_" + t.status + "\">" + _bs + "</span></div>" +
          (_st0 ? "<div class=\"tks tks_" + t.status + "\">" + _st0 + "</div>" : "") +
          "<div class=\"tkg\">" + _chips + "</div>" +
          "<div class=\"tkf\"><span>👥 Ishtirokchilar: <b>" + t.players.length + "</b></span><span>👤 Yaratuvchi: <b>" + esc(t.creatorName) + "</b></span></div>" +
          "<div class=\"row\">";
        h += "<button class=\"sec\" data-a=\"tlink\" data-id=\"" + esc(t.id) + "\" data-n=\"" + esc(t.name) + "\">🔗 Havola</button>";
        if (t.status === "reg") {
          if (!joined) h += "<button data-a=\"tj\" data-id=\"" + t.id + "\">Qo‘shilish</button>";
          else if (t.creatorUid !== me) h += "<button class=\"sec\" data-a=\"tl\" data-id=\"" + t.id + "\">Chiqish</button>";
          if (t.creatorUid === me) {
            if (!t.startAt) h += "<button class=\"grn\" data-a=\"ts\" data-id=\"" + t.id + "\">▶ Boshlash</button>"; h += "<button class=\"red\" data-a=\"tc\" data-id=\"" + t.id + "\">Bekor qilish</button>";
          } else if (window.__isAdmin) h += "<button class=\"red\" data-a=\"tc\" data-id=\"" + t.id + "\">Bekor qilish</button>";
        }
        if (!arena && t.status === "running") {
          var meS = t.players.filter(function (p) { return p.uid === me; })[0];
          if (meS && !meS.withdrawn) h += "<button class=\"sec\" data-a=\"tl\" data-id=\"" + t.id + "\">⏸ Pauza</button>";
          else if (meS || t.round <= Math.ceil(t.rounds / 2)) h += "<button data-a=\"tj\" data-id=\"" + t.id + "\">" + (meS ? "Qaytish" : "Qo‘shilish") + "</button>";
        }
        if (arena && t.status === "running" && !t.ending) {
          var meP = t.players.filter(function (p) { return p.uid === me; })[0];
          if (!meP || meP.withdrawn) h += "<button data-a=\"tj\" data-id=\"" + t.id + "\">Qo‘shilish</button>";
          else h += "<button class=\"sec\" data-a=\"tl\" data-id=\"" + t.id + "\">⏸ Pauza</button>";
        }
        if (t.status === "running") {
          var mine = t.boards.filter(function (b) { return !b.done && (b.white === me || b.black === me); })[0];
          if (mine) h += "<button class=\"grn\" data-a=\"go\" data-id=\"" + esc(mine.roomId) + "\">▶ O‘yinga o‘tish</button>";
          else if (t.bye === me) h += "<span class=\"muted\">Bu turda dam olasiz (+1)</span>";
          else if (t.nextAt) h += "<span class=\"muted\">Keyingi tur: " + Math.max(0, Math.ceil((t.nextAt - Date.now()) / 1000)) + " s</span>";
          else if (joined) h += "<span class=\"muted\">" + (arena ? "Raqib qidirilmoqda…" : "Stolingiz tugadi, boshqalarni kuting") + "</span>";
        }
        h += "</div>";
        h += "<div class=\"tbody\" style=\"max-height:260px;overflow:auto;display:" + (window.__tOpen[t.id] ? "block" : "none") + "\"><table><tr><th>#</th><th>O‘yinchi</th><th>Ochko</th><th>" + (arena ? "O‘yin" : "SB") + "</th>" + (arena ? "" : "<th>Bux.</th>") + "</tr>";
        t.players.slice(0, 12).forEach(function (p, i) {
          h += "<tr><td>" + (i + 1) + "</td><td>" + esc(p.name) + (p.uid === me ? " 👈" : "") + (p.withdrawn ? " <span class=\"muted\">(chiqdi)</span>" : "") + "</td><td>" + p.score + (p.fire ? " 🔥" : "") + "</td><td>" + (arena ? p.games : p.sb) + "</td>" + (arena ? "" : "<td>" + p.buch + "</td>") + "</tr>";
        });
        h += "</table></div>";
        h += lbClubTbl(t); if (t.players.length > 12) h += "<div class=\"muted\">… va yana " + (t.players.length - 12) + " o‘yinchi</div>";
        h += "</div>";
      });
      $("lbTs").innerHTML = h;
      applyHl();
    }

    // keyingi tur sanog'i uchun sekin yangilash
    setInterval(function () { if (panelOpen && curTab === "t" && !document.hidden && !$("rcFrameOv") && !$("mxOv")) renderTournaments(); }, 2000);

    // Turnir boshlanishidan oldin 10 → 1 sanash (faqat qo'shilgan o'yinchilarga)
    (function () {
      var lastKey = "";
      setInterval(function () {
        var me = S && S.me ? S.me.uid : null;
        if (!me || !window.SPSound) return;
        var now = Date.now() + (window.__lbSkew || 0);
        (S.tournaments || []).forEach(function (t) {
          if (t.status !== "reg" || !t.startAt) return;
          if (t.type !== "arena" && t.players.length < 3) return;
          if (!t.players.some(function (p) { return p.uid === me; })) return;
          var left = Math.ceil((t.startAt - now) / 1000);
          if (left >= 1 && left <= 10) {
            var key = t.id + ":" + left;
            if (key !== lastKey) { lastKey = key; window.SPSound.count(left); }
          }
        });
      }, 200);
    })();

    connect();
  }
})();

;(function () {
  var list = [], sig = "", box = null, n = 0;
  var ugList = [], inList = [];   // inList — 100 katakli
  var COL = { "1+1": "#c0605f", "2+2": "#6aaed4", "3+2": "#6aaed4", "5+3": "#88aa3c", "7+5": "#88aa3c" };
  // jonli stol kartasidagi kichik emoji ikonlar
  var LVE = { bot: "🤖", rocket: "🚀", zap: "⚡", timer: "⏱️", eye: "👁" };
  function LVI(k) { return "<span class=\"hzE\">" + (LVE[k] || "") + "</span>"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
  if (!document.getElementById("hzLvCss")) {
    var st = document.createElement("style"); st.id = "hzLvCss";
    st.textContent = ".hzLv{margin-top:12px;border-radius:20px;padding:12px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1.5px rgba(245,197,66,.55)}.hzLvH{display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:16px;margin-bottom:10px}.hzLvH small{opacity:.7;font-weight:400}.hzLvG{display:grid;grid-template-columns:1fr 1fr;gap:10px}.hzLvC{border-radius:10px;overflow:hidden;background:#dcdcdc;color:#333;text-align:center;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.3)}.hzLvC b{display:block;padding:6px 4px;color:#fff;font-size:14px}.hzLvC div{padding:5px 4px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hzLvC i{display:block;font-style:normal;font-size:11px;color:#777}.hzLvC u{display:block;text-decoration:none;font-size:11px;color:#555;padding:3px 0 7px}.hzLvE{text-align:center;opacity:.7;padding:10px;font-size:13px}";
    document.head.appendChild(st);
  }
  function render() {
    if (!box) return;
    var s = JSON.stringify([list,ugList,inList]); if (s === sig) return; sig = s;
    var h = "<div class=\"hzLvH\"><span>Jonli stollar</span><small data-n=\"" + (list.length + ugList.length + inList.length) + "\">" + (list.length + ugList.length + inList.length) + " ta o‘yin</small></div>";
    if (!list.length && !ugList.length && !inList.length) h += "<div class=\"hzLvE\">Hozir o‘ynalayotgan o‘yin yo‘q</div>";
    else {
      h += "<div class=\"hzLvG\">";
      var mixed = []; for (var j=0;j<10 && mixed.length<10;j++){if(inList[j])mixed.push(inList[j]);if(list[j]&&mixed.length<10)mixed.push(list[j]);if(ugList[j]&&mixed.length<10)mixed.push(ugList[j]);} mixed.slice(0,10).forEach(function (r) {
        var ug = r.g === "ug", x100 = r.g === "intl"; var bot = !ug && !x100 && (r.vsBot || /BOT/.test(String(r.white)+String(r.black))); var tcl = bot ? (r.tc && r.tc !== "∞" ? r.tc.replace(/^0\.25\+/, "¼+").replace(/^0\.5\+/, "½+").replace(/^0\.75\+/, "¾+") : "∞") : r.tc; var c = bot ? "#8e6bd6" : (COL[r.tc] || "#6aaed4");
        var bm = bot ? "" : (function (t) { var m = /^(\d+(?:\.\d+)?)(?:\+(\d+))?/.exec(String(t || "")); if (!m) return ""; var x = +m[1] * 60 + (+m[2] || 0) * 40; return x < 180 ? "🚀 Bullet " : x < 480 ? "⚡ Blits " : "⏱ Rapid "; })(r.tc);
        if (!bot) c = /Bullet/.test(bm) ? "#d9534f" : /Blits/.test(bm) ? "#3b82f6" : /Rapid/.test(bm) ? "#16a34a" : c;
        var mb = ""; if (r.bd && r.bd.length === 64) { mb = "<div class=\"hzLvB\">"; for (var q = 0; q < 64; q++) { var rr = q >> 3, cc = q & 7, dk = (rr + cc) % 2 === 1, pv = r.bd.charAt(q); mb += "<i class=\"" + (dk ? "d" : "l") + "\">" + (pv !== "0" ? "<s class=\"p" + pv + "\"></s>" : "") + "</i>"; } mb += "</div>"; }
        if (x100 && r.bd && r.bd.length === 50) { mb = "<div class=\"hzLvB x100\">"; for (var z = 0; z < 100; z++) { var zd = ((z / 10 | 0) + z % 10) % 2 === 1, zp = zd ? r.bd.charAt(z >> 1) : "0"; mb += "<i class=\"" + (zd ? "d" : "l") + "\">" + (zp !== "0" ? "<s class=\"p" + zp + "\"></s>" : "") + "</i>"; } mb += "</div>"; }
        if(ug)c="#7754bd"; if(x100)c="#5a4fb0"; var kd = ug || x100 ? null : bot ? ["bot", "Bot"] : /Bullet/.test(bm) ? ["rocket", "Bullet"] : /Blits/.test(bm) ? ["zap", "Blits"] : /Rapid/.test(bm) ? ["timer", "Rapid"] : null;
        h += "<div class=\"hzLvC\" data-r=\"" + esc(r.id) + "\"><b style=\"background:" + c + "\">" + (ug ? "Ugolki · " : x100 ? "<span>100 katakli</span> " : kd ? LVI(kd[0]) + "<span>" + kd[1] + "</span> " : "") + esc(tcl) + "</b>" + mb +
          "<div class=\"hzLp\"><span class=\"hzDw\"></span><span class=\"hzNm\">" + esc(r.white) + "</span><em>" + (ug ? "" : esc(r.wElo || 1000)) + "</em></div>" +
          "<div class=\"hzLp\"><span class=\"hzDb\"></span><span class=\"hzNm\">" + esc(r.black) + "</span><em>" + (ug ? "" : esc(r.bElo || 1000)) + "</em></div>" +
          "<u>" + LVI("eye") + (r.spectators || 0) + " · " + Math.ceil((r.moves || 0) / 2) + " yurish</u></div>";
      });
      h += "</div>";
    }
    if(!ugList.length)h += "<div class=\"hzLvE\">Ugolki · Hozir jonli o‘yin yo‘q</div>";
    box.innerHTML = h;
  }
  // 🟢 «Jonli stollar» zal ulanishi orqali so'raladi (ilgari bu yerda ikkinchi WebSocket ochilardi — har foydalanuvchiga 2 ta ulanish).
  // Javob (roomLive) zalning onMsg'idan window.__lvLive ga keladi. Birinchi javobgacha har soniyada, keyin 5 s da bir so'raladi.
  var got = false;
  window.__lvLive = function (m) { got = true; list = (m && m.list) || []; ugList = (m && m.ugList) || []; inList = (m && m.intlList) || []; render(); };
  function ask() { if (window.__lbLiveAsk) window.__lbLiveAsk(); }
  setInterval(function () {
    var hero = document.getElementById("hzHero");
    if (document.hidden || document.getElementById("rcFrameOv") || document.getElementById("mxOv") || !hero || hero.offsetParent === null) { got = false; return; }
    if (!box || !box.parentNode) {
      var rec = document.getElementById("hzRec"); if (!rec) return;
      box = document.createElement("div"); box.className = "hzLv"; box.id = "hzLive";
      rec.parentNode.insertBefore(box, rec);
      box.onclick = function (e) {
        var t = e.target; while (t && t !== box && !(t.getAttribute && t.getAttribute("data-r"))) t = t.parentNode;
        var id = t && t.getAttribute ? t.getAttribute("data-r") : "";
        if (id) { if (/^i100:/.test(id)) { if (window.sp100See) window.sp100See(id.slice(5)); } else if (/^mx:ug:/.test(id) && window.mxOpen) window.mxOpen(id); else if (window.rcOpen) window.rcOpen(id); else location.href = location.pathname + "?room=" + encodeURIComponent(id); }
      };
      sig = ""; render();
    }
    n++; if (!got || n % 5 === 0) ask();
  }, 1000);
})();

;(function () {
  if (!document.getElementById("hzSeekCss")) {
    var st = document.createElement("style"); st.id = "hzSeekCss";
    st.textContent = "#hzFr,#hzRnd,#hzQk{display:none!important}#hzAi{grid-column:1/-1;flex:1 1 100%;width:100%;box-sizing:border-box;min-height:120px!important}#hzSeek{grid-column:1/-1;flex:1 1 100%;width:100%;box-sizing:border-box;display:block;margin:4px 0 12px;padding:16px 12px;border:0;border-radius:18px;font:700 20px/1.2 inherit;color:#fff;text-align:center;cursor:pointer;background:linear-gradient(100deg,#13b955,#0e9f6e);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.35),0 6px 18px rgba(16,185,129,.45)}#hzSeek.on{background:linear-gradient(100deg,#f59e0b,#ef6c00);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.35),0 6px 18px rgba(245,158,11,.45)}";
    document.head.appendChild(st);
  }
  setInterval(function () {
    var hero = document.getElementById("hzHero"); if (!hero) return;
    var b = document.getElementById("hzSeek");
    if (!b) {
      var first = hero.querySelector(".hzC"); if (!first) return;
      b = document.createElement("button"); b.id = "hzSeek"; b.type = "button";
      first.parentNode.insertBefore(b, first);
      b.onclick = function () { var r = document.getElementById("hzRnd"); if (r) r.click(); };
    }
    var rb = document.getElementById("hzRndB");
    var q = window.lbPlay ? !!window.lbPlay.state().inQueue : !!(rb && /Bekor/.test(rb.textContent));
    var tx = q ? "⏳ Qidirilmoqda… (bekor qilish)" : "🔍 Raqib qidirish";
    if (b.textContent !== tx) b.textContent = tx;
    b.classList.toggle("on", q); // className= hzOff (yashirish) ni o'chirib, miltillatardi
  }, 500);
})();

;(function () {
  if (document.getElementById("hzHideCss")) return;
  var st = document.createElement("style"); st.id = "hzHideCss";
  st.textContent = ".hzHead{display:none!important}#hzAi{display:none!important}";
  document.head.appendChild(st);
})();

;(function () {
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
  if (!document.getElementById("hzLayoutCss")) {
    var st = document.createElement("style"); st.id = "hzLayoutCss";
    st.textContent =
      ".hzTitle,#lbTick,.hzCnt{display:none!important}" +
      "#hzSeek{position:relative;padding:24px 60px;border-radius:30px;font-size:30px;border:2px solid #4dff7c;background:linear-gradient(180deg,#22c955,#0f8f3a);box-shadow:0 0 22px rgba(60,255,110,.55),inset 0 0 0 2px rgba(255,255,255,.18)}" +
      "#hzSeek::after{content:'➜';position:absolute;right:26px;top:50%;transform:translateY(-50%);font-size:30px}" +
      "#hzSeek.on{background:linear-gradient(180deg,#f59e0b,#ea6a00);border-color:#ffd27a;box-shadow:0 0 22px rgba(255,170,40,.55),inset 0 0 0 2px rgba(255,255,255,.18)}" +
      "#hzPromo[style*='block']{display:flex!important;align-items:center;gap:12px;padding:12px 14px}" +
      ".pgI{font-size:52px;flex:none;line-height:1}.pgB{flex:1;min-width:0}.pgT{font-weight:800;font-size:19px;line-height:1.25}" +
      ".pgP{display:inline-block;background:#e8590c;color:#fff;border-radius:14px;padding:3px 10px;font-size:16px;margin-left:6px;white-space:nowrap}" +
      ".pgS{font-size:14px;margin-top:4px;opacity:.85}.pgA{font-size:34px;flex:none;color:#fff}" +
      "#hzDaily::after{content:'›';font-size:30px;margin-left:8px;opacity:.9}";
    document.head.appendChild(st);
  }
  setInterval(function () {
    var pe = document.getElementById("hzPromo");
    if (pe && pe.style.display !== "none") {
      var sm = pe.querySelector("small");
      if (sm && !pe.querySelector(".pgT")) {
        pe.innerHTML = "<div class=\"pgI\">🎁</div><div class=\"pgB\"><div class=\"pgT\">Do‘st taklif qiling</div><span class=\"pgP\">+200 🪙</span><div class=\"pgS\">⏳ " + esc(sm.textContent.split(" · ")[0].replace(" qoldi", "")) + "</div></div>";
      }
    }
    var lv = document.getElementById("hzLive");
    if (lv) lv.style.display = lv.querySelector(".hzLvC") ? "" : "none";
  }, 500);
})();

// Legacy fixed profile bar was permanently hidden by hzFix2Css. The real home profile is mounted by arenaview.js.


;(function () {
  if (!document.getElementById("hzFixCss")) {
    var st = document.createElement("style"); st.id = "hzFixCss";
    st.textContent =
      ".hzGone{display:none!important}" +
      "#hzSeek{background:linear-gradient(180deg,#22c955,#0f8f3a)!important;border-color:#4dff7c!important}" +
      "#lbPanel{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 170px)!important}";
    document.head.appendChild(st);
  }
  setInterval(function () {
    var p = document.getElementById("lbPanel"); if (!p) return;
    ["lbTc", "lbPos", "lbGm", "lbQuick"].forEach(function (id) {
      var e = document.getElementById(id); if (!e) return;
      var r = e.closest(".row"); if (!r || r === p) r = e;
      r.classList.add("hzGone");
    });
    Array.prototype.forEach.call(p.querySelectorAll("button"), function (b) {
      if (b.id === "hzMk" || /Havola yaratish/.test(b.textContent || "")) b.classList.add("hzGone");
    });
  }, 500);
})();

;(function () {
  if (document.getElementById("hzOrdCss")) return;
  var st = document.createElement("style"); st.id = "hzOrdCss";
  st.textContent =
    "#hzHero{display:flex!important;flex-direction:column}#hzHero>*{order:9}" +
    "#hzPromo{order:2!important;margin:0 0 10px!important;padding:8px 12px!important;border-radius:18px!important}" +
    "#hzPromo .pgI{font-size:36px!important}#hzPromo .pgT{font-size:16px!important}#hzPromo .pgP{font-size:13px!important;padding:2px 8px!important}#hzPromo .pgS{font-size:12px!important;margin-top:2px!important}#hzPromo .pgA{font-size:26px!important}" +
    "#hzRow2{order:3!important;display:flex;gap:10px;margin:0 0 10px}" +
    "#hzRow2>*{flex:1 1 0;min-width:0;margin:0!important;box-sizing:border-box}" +
    "#hzRow2 #hzDaily{padding:10px!important}#hzRow2 #hzDaily .hzN{display:none!important}#hzRow2 #hzDaily::after{display:none!important}" +
    "#hzTrn{display:flex;align-items:center;gap:10px;padding:10px;border-radius:18px;cursor:pointer;color:#fff;font-weight:800;font-size:17px;background:linear-gradient(100deg,#2b7cff,#6a3df0);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.35)}" +
    "#hzTrn span{font-size:30px;flex:none}#hzTrn small{display:block;font-weight:400;font-size:12px;opacity:.85}" +
    "#hzMkR{order:4!important}#hzLive{order:6!important}#hzRec{order:7!important}";
  document.head.appendChild(st);
})();

;(function () {
  function navTo(label) {
    var hero = document.getElementById("hzHero"), all = document.querySelectorAll("button,div,a,span,li");
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (hero && hero.contains(e)) continue;
      var tx = (e.textContent || "").replace(/\s+/g, " ").trim();
      if (tx === label || (tx.split(" ").pop() === label && e.children.length <= 2 && tx.length < label.length + 4)) { try { e.click(); } catch (x) {} return; }
    }
  }
  setInterval(function () {
    var hero = document.getElementById("hzHero"); if (!hero) return;
    var seek = document.getElementById("hzSeek");
    if (seek) seek.style.order = "1";
    var daily = document.getElementById("hzDaily"); if (!daily) return;
    var row = document.getElementById("hzRow2");
    if (!row) {
      row = document.createElement("div"); row.id = "hzRow2";
      hero.insertBefore(row, daily);
      row.appendChild(daily);
      var t = document.createElement("div"); t.id = "hzTrn";
      t.innerHTML = "<span>🏆</span><div>Turnirlar<small>Yangi va tugagan</small></div>";
      t.onclick = function () { navTo("Turnir"); };
      row.appendChild(t);
    }
  }, 500);
})();

;(function () {
  var st = document.createElement("style"); st.id = "hzFix2Css";
  st.textContent = "#hzMe{display:none!important}#hzHero{padding-bottom:0!important}#lbPanel{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 90px)!important}";
  document.head.appendChild(st);
  setInterval(function () {
    var h = document.getElementById("hzHero"), s = document.getElementById("hzSeek");
    if (h && s && s.parentNode && s.parentNode !== h) s.parentNode.style.order = "1";
  }, 500);
})();

;(function () {
  var st = document.createElement("style"); st.id = "hzSwapCss";
  st.textContent = "#hzTrn{display:none!important}#hzRow2 #hzMkR{padding:10px!important;gap:8px!important;min-height:0!important;border-radius:18px!important}#hzRow2 #hzMkR small,#hzRow2 #hzMkR .hzBtn{display:none!important}#hzRow2 #hzMkR b{font-size:17px!important}#hzRow2 #hzMkR .hzIc{font-size:30px!important}";
  document.head.appendChild(st);
  setInterval(function () {
    var row = document.getElementById("hzRow2"), mk = document.getElementById("hzMkR");
    if (row && mk && mk.parentNode !== row) row.appendChild(mk);
  }, 500);
})();

;(function () {
  var DEF = ["hzSeek", "hzPromo", "hzDaily", "hzMkR", "hzLive"], HALF = { hzDaily: 1, hzMkR: 1 };
  var GONE = { hzSeek: 1, hzPromo: 1, hzDaily: 1 }; // bosh sahifadan butunlay olib tashlangan (Raqib qidirish, Do‘st taklif, Kunning masala ustasi)
  var AC = [["nav:Turnir", "🏆 Turnir"], ["nav:Reyting", "📊 Reyting"], ["nav:Menyu", "☰ Menyu"], ["nav:Profil", "👤 Profil"], ["puz", "🧩 Masalalar"], ["arch", "📁 Arxiv"], ["ai", "🤖 Kompyuterga qarshi"], ["url", "🔗 Havola"]];
  var CL = [["#2b7cff", "Ko‘k"], ["#16a34a", "Yashil"], ["#e8590c", "To‘q sariq"], ["#c0392b", "Qizil"], ["#7c3aed", "Binafsha"], ["#0f766e", "Moviy-yashil"]];
  var init = ""; try { init = (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || ""; } catch (e) {}
  var L = null, draft = null, admin = false, editing = false, lastLoad = 0;
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o || {})); }
  function opts(a) { return a.map(function (x) { return "<option value=\"" + x[0] + "\">" + x[1] + "</option>"; }).join(""); }
  function say(t) { try { Telegram.WebApp.showAlert(t); } catch (e) { try { alert(t); } catch (x) {} } }
  var st = document.createElement("style");
  st.textContent =
    "#hzHero{position:relative!important;flex-direction:row!important;flex-wrap:wrap!important;gap:10px!important;align-content:flex-start}#hzRow2{display:contents!important}" +
    "#hzHero>*,#hzRow2>*{margin:0!important;box-sizing:border-box}.hzOff,html body #hzHero #hzPromo.hzOff{display:none!important}.hzDim{opacity:.35}" +
    ".hzCus{display:flex;align-items:center;gap:10px;padding:14px;border-radius:18px;cursor:pointer;color:#fff;font-weight:800;font-size:17px;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.35)}.hzCus .cI{font-size:28px;flex:none}" +
    ".hzEd{outline:2px dashed rgba(255,255,255,.5);outline-offset:-2px}" +
    ".hzTb{position:absolute;display:flex;gap:4px;z-index:5;transform:translateX(-100%)}.hzTb i{font-style:normal;background:rgba(0,0,0,.7);color:#fff;border-radius:8px;padding:5px 9px;font-size:15px;line-height:1.2}" +
    "#hzEdBtn{position:fixed;right:10px;top:28px;z-index:9700;border:0;border-radius:50%;width:30px;height:30px;padding:0;line-height:30px;opacity:.85;background:#2b7cff;color:#fff;font-size:20px;font-weight:700;display:none}" +
    "#hzEdBar{position:fixed;left:10px;right:10px;bottom:176px;z-index:9700;display:none;gap:6px;flex-wrap:wrap;padding:8px;border-radius:16px;background:rgba(15,12,50,.97);box-shadow:inset 0 0 0 1.5px rgba(110,120,255,.6)}#hzEdBar button{flex:1 1 30%;border:0;border-radius:12px;padding:10px 6px;background:#262b66;color:#fff;font-size:14px}#hzEdBar .ok{background:#16a34a}#hzEdBar .no{background:#c0392b}" +
    "#hzMd{position:fixed;inset:0;z-index:9800;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}.hzMb{width:100%;max-width:380px;background:#1a1450;color:#fff;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px}.hzMb input,.hzMb select{background:#0f0c33;color:#fff;border:1px solid #3a3a8a;border-radius:10px;padding:10px;font-size:15px}.hzMr{display:flex;gap:8px}.hzMr button{flex:1;border:0;border-radius:10px;padding:11px;background:#2b7cff;color:#fff;font-size:15px}";
  document.head.appendChild(st);
  function navTo(label) {
    var hero = $("hzHero"), all = document.querySelectorAll("button,div,a,span,li");
    for (var i = 0; i < all.length; i++) {
      var e = all[i]; if (hero && hero.contains(e)) continue;
      var tx = (e.textContent || "").replace(/\s+/g, " ").trim();
      if (tx === label || (tx.split(" ").pop() === label && e.children.length <= 2 && tx.length < label.length + 4)) { try { e.click(); } catch (x) {} return; }
    }
  }
  function go(c) {
    var a = c.a || "";
    if (a.indexOf("nav:") === 0) navTo(a.slice(4));
    else if (a === "puz") { if (window.mnA) window.mnA("@puz"); }
    else if (a === "arch") { if (window.mnA) window.mnA("@arch"); }
    else if (a === "ai") { if (window.aiShow) { try { if (window.lbNav) window.lbNav.close(); } catch (x) {} window.aiShow("play"); } }
    else if (a === "url" && /^https?:\/\//.test(c.u || "")) { try { Telegram.WebApp.openLink(c.u); } catch (e) { window.open(c.u, "_blank"); } }
  }
  function ids(c) {
    var o = (c && c.o) || [], r = [], all = DEF.concat(((c && c.c) || []).map(function (x) { return x.id; }));
    o.forEach(function (i) { if (all.indexOf(i) >= 0 && r.indexOf(i) < 0) r.push(i); });
    all.forEach(function (i) { if (r.indexOf(i) < 0) r.push(i); });
    return r;
  }
  function isHalf(c, id) { var w = (c.w || {})[id]; return w ? w === "half" : !!HALF[id]; }
  function cur() { return (editing ? draft : L) || {}; }
  function apply() {
    var hero = $("hzHero"); if (!hero) return;
    var c = cur(), cs = {}, sk = $("hzSeek");
    (c.c || []).forEach(function (x) { cs[x.id] = x; });
    if (sk && sk.parentNode !== hero) { var ow = sk.parentNode; hero.appendChild(sk); if (ow && ow !== hero) ow.classList.add("hzOff"); }
    Array.prototype.forEach.call(hero.querySelectorAll(".hzCus"), function (e) { if (!cs[e.id]) e.remove(); });
    (c.c || []).forEach(function (x) {
      var e = $(x.id);
      if (!e) {
        e = document.createElement("div"); e.id = x.id; e.className = "hzCus"; hero.appendChild(e);
        e.onclick = function () { var q = cur().c || []; for (var i = 0; i < q.length; i++) if (q[i].id === e.id) return go(q[i]); };
      }
      var s = x.t + "|" + x.i + "|" + x.k;
      if (e.dataset.s !== s) { e.dataset.s = s; e.style.background = x.k; e.innerHTML = "<span class=\"cI\">" + esc(x.i) + "</span><b>" + esc(x.t) + "</b>"; }
    });
    ids(c).forEach(function (id, n) {
      var e = $(id); if (!e) return;
      e.style.setProperty("order", String(n + 1), "important");
      e.style.setProperty("flex", isHalf(c, id) ? "1 1 calc(50% - 5px)" : "1 1 100%", "important");
      e.style.setProperty("min-width", "0", "important");
      var off = !!GONE[id] || !!(c.h && c.h[id]);
      e.classList.toggle("hzOff", off && !editing);
      e.classList.toggle("hzDim", off && editing);
      e.classList.toggle("hzEd", editing);
    });
    // Taklif banneri doim tepada, profil kartasi yonida yarim kenglikda
    var pr = $("hzPromo"), pf = $("pfCard"), prOn = !!(pr && pr.style.display !== "none" && !pr.classList.contains("hzOff"));
    if (pr && !editing) { pr.style.setProperty("order", "0", "important"); pr.style.setProperty("flex", "1 1 calc(50% - 5px)", "important"); }
    if (pf) pf.classList.toggle("pfHalf", prOn && !editing);
  }
  function tbs() {
    var hero = $("hzHero"); if (!hero) return;
    var old = hero.querySelectorAll(".hzTb");
    if (!editing) { Array.prototype.forEach.call(old, function (t) { t.remove(); }); return; }
    var c = draft || {}, list = ids(c), cs = {};
    (c.c || []).forEach(function (x) { cs[x.id] = 1; });
    Array.prototype.forEach.call(old, function (t) { if (list.indexOf(t.getAttribute("data-id")) < 0) t.remove(); });
    list.forEach(function (id) {
      var e = $(id); if (!e) return;
      var tb = hero.querySelector(".hzTb[data-id=\"" + id + "\"]");
      if (!tb) {
        tb = document.createElement("span"); tb.className = "hzTb"; tb.setAttribute("data-id", id);
        tb.innerHTML = "<i data-a=\"up\">▲</i><i data-a=\"dn\">▼</i><i data-a=\"w\">↔</i><i data-a=\"h\">👁</i>" + (cs[id] ? "<i data-a=\"x\">✖</i>" : "");
        hero.appendChild(tb);
      }
      if (!e.offsetParent) { tb.style.display = "none"; return; }
      tb.style.display = "flex"; tb.style.top = (e.offsetTop + 6) + "px"; tb.style.left = (e.offsetLeft + e.offsetWidth - 6) + "px";
    });
  }
  function act(a, id) {
    var o = ids(draft), i = o.indexOf(id);
    if (a === "up" && i > 0) o.splice(i - 1, 0, o.splice(i, 1)[0]);
    else if (a === "dn" && i >= 0 && i < o.length - 1) o.splice(i + 1, 0, o.splice(i, 1)[0]);
    else if (a === "w") { draft.w = draft.w || {}; draft.w[id] = isHalf(draft, id) ? "full" : "half"; }
    else if (a === "h") { draft.h = draft.h || {}; if (draft.h[id]) delete draft.h[id]; else draft.h[id] = 1; }
    else if (a === "x") { draft.c = (draft.c || []).filter(function (x) { return x.id !== id; }); o = o.filter(function (x) { return x !== id; }); }
    draft.o = o; apply();
  }
  function clickH(ev) {
    if (!editing) return;
    var t = ev.target, tb = t.closest ? t.closest(".hzTb") : null;
    ev.stopPropagation(); ev.preventDefault();
    var a = t.getAttribute && t.getAttribute("data-a");
    if (tb && a) act(a, tb.getAttribute("data-id"));
  }
  function newBtn() {
    if ($("hzMd")) return;
    var m = document.createElement("div"); m.id = "hzMd";
    m.innerHTML = "<div class=\"hzMb\"><b>Yangi tugma</b><input id=\"hzMn\" placeholder=\"Nomi\" maxlength=\"24\"><input id=\"hzMi\" value=\"⭐\" maxlength=\"4\"><select id=\"hzMc\">" + opts(CL) + "</select><select id=\"hzMa\">" + opts(AC) + "</select><input id=\"hzMu\" placeholder=\"https://...\" style=\"display:none\"><div class=\"hzMr\"><button id=\"hzMok\">Qo‘shish</button><button id=\"hzMx\" style=\"background:#c0392b\">Bekor</button></div></div>";
    document.body.appendChild(m);
    $("hzMa").onchange = function () { $("hzMu").style.display = this.value === "url" ? "block" : "none"; };
    $("hzMx").onclick = function () { m.remove(); };
    $("hzMok").onclick = function () {
      var t = $("hzMn").value.trim(); if (!t) return;
      var x = { id: "hzC" + Date.now().toString(36), t: t, i: $("hzMi").value || "⭐", k: $("hzMc").value, a: $("hzMa").value, u: $("hzMu").value.trim() };
      draft.c = (draft.c || []).concat([x]); draft.o = ids(draft); m.remove(); apply();
    };
  }
  function save() {
    fetch("/api/layout", { method: "POST", headers: { "Content-Type": "application/json", "x-init-data": init }, body: JSON.stringify({ layout: draft }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.ok) { L = clone(draft); editing = false; draft = null; say("Saqlandi ✅"); } else say("Saqlanmadi: " + ((d && d.error) || "xato")); })
      .catch(function () { say("Aloqa xatosi"); });
  }
  function ui() {
    var hero = $("hzHero"), vis = !!(hero && hero.offsetParent !== null);
    var eb = $("hzEdBtn");
    if (!eb) { eb = document.createElement("button"); eb.id = "hzEdBtn"; eb.textContent = "+"; document.body.appendChild(eb); eb.onclick = function () { if (admin) { editing = true; draft = clone(L); } }; }
    eb.style.display = "none"; // suzib yuruvchi «+» halaqit berardi — endi ⚙️ Sozlamalar → «Bosh sahifani tahrirlash»
    window.hzIsAdmin = function () { return !!admin; };
    window.hzEdit = function () { if (admin) { editing = true; draft = clone(L); } };
    var bar = $("hzEdBar");
    if (!bar) {
      bar = document.createElement("div"); bar.id = "hzEdBar";
      bar.innerHTML = "<button id=\"hzB1\">➕ Yangi tugma</button><button id=\"hzB2\">🏅 Pro ko‘rinish</button><button id=\"hzB3\">↺ Asl holat</button><button id=\"hzB4\" class=\"ok\">💾 Saqlash</button><button id=\"hzB5\" class=\"no\">✖ Bekor</button>";
      document.body.appendChild(bar);
      $("hzB1").onclick = newBtn;
      $("hzB2").onclick = function () { draft = { o: ["hzSeek", "hzDaily", "hzMkR", "hzLive", "hzPromo"], h: { hzPromo: 1 }, w: { hzDaily: "half", hzMkR: "half" }, c: (draft && draft.c) || [] }; apply(); };
      $("hzB3").onclick = function () { draft = {}; apply(); };
      $("hzB4").onclick = save;
      $("hzB5").onclick = function () { editing = false; draft = null; apply(); };
    }
    bar.style.display = (editing && vis) ? "flex" : "none";
  }
  function load() {
    fetch("/api/layout", { headers: { "x-init-data": init } }).then(function (r) { return r.json(); }).then(function (d) { admin = !!d.admin; if (!editing) L = d.layout || null; }).catch(function () {});
  }
  setInterval(function () {
    var hero = $("hzHero"); if (!hero) return;
    if (!hero._hzE) { hero._hzE = 1; hero.addEventListener("click", clickH, true); }
    if (Date.now() - lastLoad > 60000) { lastLoad = Date.now(); load(); }
    if (document.hidden || $("rcFrameOv") || $("mxOv")) return;
    apply(); tbs(); ui();
  }, 500);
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

;(function(){if(document.querySelector('script[src^="/arenaview.js"]'))return;var s=document.createElement("script");s.src="/arenaview.js";document.head.appendChild(s)})();

;(function(){var s=document.createElement("script");s.src="/uzclock.js";document.head.appendChild(s)})();


;(function () {
  var adm = false;
  function ini() { return (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || ''; }
  try { fetch('/api/botadmin', { headers: { 'x-init-data': ini() } }).then(function (r) { return r.json(); }).then(function (j) { adm = !!(j && j.admin); }).catch(function () {}); } catch (e) {}
  document.addEventListener('click', function (e) {
    if (!adm) return;
    var t = e.target.closest && e.target.closest('.lbav'); if (!t) return;
    var m = /spUser\('(bot(?:_[a-z0-9]+)*)'\)/.exec(t.getAttribute('onclick') || ''); if (!m) return;
    e.stopPropagation(); e.preventDefault(); openEd(m[1]);
  }, true);
  window.spBotEdit = function (uid) { if (!adm || !/^bot(?:_[a-z0-9]+)*$/.test(String(uid))) return false; openEd(uid); return true; };   // botlar ro'yxatidan ham tahrirlash
  function openEd(uid) {
    var o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000a;display:flex;align-items:center;justify-content:center';
    o.innerHTML = '<div style="background:#1b1b3a;color:#fff;padding:18px;border-radius:16px;width:80%;max-width:340px;font-size:15px"><b>Botni tahrirlash</b><input id="beN" placeholder="Yangi nom (masalan: Arslon BOT)" maxlength="24" style="width:100%;box-sizing:border-box;margin:12px 0;padding:10px;border-radius:10px;border:0"><input id="beF" type="file" accept="image/*" style="margin-bottom:12px;width:100%"><div style="display:flex;gap:8px"><button id="beS" style="flex:1;padding:10px;border:0;border-radius:10px;background:#2f7bff;color:#fff">Saqlash</button><button id="beC" style="flex:1;padding:10px;border:0;border-radius:10px;background:#444;color:#fff">Bekor</button></div><div id="beM" style="margin-top:8px;font-size:13px"></div></div>';
    document.body.appendChild(o);
    function $(i) { return o.querySelector('#' + i); }
    $('beC').onclick = function () { o.remove(); };
    $('beS').onclick = function () {
      var name = $('beN').value.trim(), f = $('beF').files && $('beF').files[0];
      if (!name && !f) { $('beM').textContent = 'Nom yoki rasm tanlang'; return; }
      $('beS').disabled = true;
      $('beC').disabled = true;
      $('beM').textContent = 'Saqlanmoqda…';
      function fail(msg) {
        $('beM').textContent = '⚠️ ' + msg;
        $('beS').disabled = false; $('beC').disabled = false;
      }
      function send(img) {
        var body = { uid: uid }; if (name) body.name = name; if (img) body.img = img;
        fetch('/api/botedit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-init-data': ini() }, body: JSON.stringify(body) })
          .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, data: j }; }); })
          .then(function (r) {
            if (!r.ok || !r.data || !r.data.ok) return fail((r.data && r.data.error) || 'Saqlash xatosi');
            $('beM').textContent = '✅ Saqlandi';
            if (img) document.querySelectorAll('img').forEach(function (im) {
              try { if (new URL(im.src, location.href).pathname === '/api/av/' + encodeURIComponent(uid)) im.src = '/api/av/' + encodeURIComponent(uid) + '?botav=2'; } catch (e) {}
            });
            setTimeout(function () { location.reload(); }, 600);
          }).catch(function () { fail('Tarmoq xatosi'); });
      }
      if (!f) return send(null);
      var rd = new FileReader();
      rd.onerror = function () { fail('Rasmni o‘qib bo‘lmadi'); };
      rd.onload = function () {
        var im = new Image();
        im.onerror = function () { fail('Rasmni ochib bo‘lmadi'); };
        im.onload = function () {
          try {
            var z = 256, cv = document.createElement('canvas'); cv.width = z; cv.height = z;
            var mm = Math.min(im.naturalWidth, im.naturalHeight);
            if (!mm) return fail('Rasm noto‘g‘ri');
            var ctx = cv.getContext('2d');
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, z, z);
            ctx.drawImage(im, (im.naturalWidth - mm) / 2, (im.naturalHeight - mm) / 2, mm, mm, 0, 0, z, z);
            var img = '';
            for (var q = 0.86; q >= 0.36; q -= 0.1) {
              img = cv.toDataURL('image/jpeg', q);
              if (img.indexOf('data:image/jpeg;base64,') === 0 && img.length <= 150000) return send(img);
            }
            fail('Rasm hajmi juda katta');
          } catch (e) { fail('Rasmni tayyorlab bo‘lmadi'); }
        };
        im.src = rd.result;
      };
      try { rd.readAsDataURL(f); } catch (e) { fail('Rasmni o‘qib bo‘lmadi'); }
    };
  }
})();
;(function(){
  if (document.getElementById("lbGreenCss")) return;
  var LEAF = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><g opacity='.55'><path fill='%23238b45' d='M100 5C150 40 160 110 100 195C40 110 50 40 100 5Z'/><path stroke='%2357c27a' stroke-width='3' fill='none' d='M100 15V185'/><path fill='%23186c34' transform='rotate(55 100 100)' d='M100 20C140 50 148 105 100 175C52 105 60 50 100 20Z'/><path fill='%232fa356' transform='rotate(-50 100 100)' d='M100 30C135 55 140 105 100 165C60 105 65 55 100 30Z'/></g></svg>";
  var ARR = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M6 9l6 6 6-6' stroke='%2390f0b0' stroke-width='2.5' fill='none' stroke-linecap='round'/></svg>";
  var P = "#lbPanel.lbTMode ";
  var css =
  "#lbPanel.lbTMode{background:url(\"data:image/svg+xml," + LEAF + "\") right -40px top -30px/190px no-repeat,url(\"data:image/svg+xml," + LEAF + "\") left -60px bottom 40px/220px no-repeat,radial-gradient(circle at 15% 10%,rgba(80,200,120,.25),transparent 40%),radial-gradient(circle at 90% 85%,rgba(40,160,90,.22),transparent 45%),linear-gradient(160deg,#06281a,#0b3b24 45%,#04170f)!important}" +
  "#lbPanel.lbTMode::before{display:none!important}" +
  P+"h2{color:#eafff0;text-shadow:0 2px 8px rgba(0,0,0,.5)}" +
  P+"#lbT>.card{background:linear-gradient(180deg,rgba(10,60,35,.9),rgba(5,35,20,.94))!important;border:1px solid rgba(110,230,150,.35)!important;border-radius:22px!important;padding:16px!important;box-shadow:0 10px 30px rgba(0,0,0,.45),inset 0 1px 0 rgba(160,255,190,.15)!important}" +
  P+"#lbT .row{gap:10px;align-items:center;margin:10px 0}" +
  P+"#lbT .muted{color:#9fe3b4!important;font-weight:600}" +
  P+"#lbT input:not([type=checkbox]),"+P+"#lbT select{background-color:rgba(3,30,16,.8)!important;color:#eafff0!important;border:1px solid rgba(90,210,130,.45)!important;border-radius:14px!important;padding:11px 12px!important;outline:none;color-scheme:dark;box-shadow:inset 0 2px 6px rgba(0,0,0,.35)}" +
  P+"#lbT select{-webkit-appearance:none;appearance:none;background-image:url(\"data:image/svg+xml," + ARR + "\")!important;background-repeat:no-repeat!important;background-position:right 10px center!important;background-size:16px!important;padding-right:34px!important}" +
  P+"#lbT input:focus,"+P+"#lbT select:focus{border-color:#5ee08a!important;box-shadow:0 0 0 3px rgba(94,224,138,.25)!important}" +
  P+"#lbT input::placeholder{color:#7fbf95}" +
  P+"#lbTCreate{background:linear-gradient(180deg,#45d873,#1e9e45)!important;color:#fff!important;border:1px solid #7dff9f!important;border-radius:14px!important;font-weight:800;padding:11px 16px!important;box-shadow:0 4px 14px rgba(40,200,90,.45)}" +
  P+"#lbT .sec{background:rgba(5,40,22,.85)!important;color:#dfffe8!important;border:1px solid rgba(90,210,130,.45)!important;border-radius:14px!important}" +
  P+"#lbTclS{background:rgba(3,30,16,.8)!important;border:1px solid rgba(90,210,130,.45)!important;color:#eafff0}" +
  P+"#lbTbzr label{color:#8ff0ae;font-weight:700;display:flex;align-items:center;gap:10px}" +
  P+"#lbT input[type=checkbox]{accent-color:#2fbf5b;width:22px;height:22px}" +
  P+"#lbTbzr{padding-bottom:10px;border-bottom:1px solid rgba(110,230,150,.18)}" +
  P+"#lbTpzc{color:#cdeed7!important;font-size:13px!important;padding:2px 0 10px;border-bottom:1px solid rgba(110,230,150,.18)}" +
  P+"#lbTinfo{position:relative;background:rgba(20,80,50,.55);border:1px solid rgba(110,230,150,.3);border-radius:14px;padding:10px 12px 10px 40px;margin-top:10px;color:#cdeed7!important;font-weight:400!important}" +
  P+"#lbTinfo::before{content:'ℹ️';position:absolute;left:12px;top:10px}" +
  P+"#lbTs .card{background:rgba(6,45,26,.88)!important;border:1px solid rgba(110,230,150,.25)!important;border-radius:18px!important}";
  var st = document.createElement("style"); st.id = "lbGreenCss"; st.textContent = css;
  document.head.appendChild(st);
})();

/*TVIEW-START*/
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
  ".tvTb .sc{color:#ffd76a;font-weight:800}" +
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
  '<div class="tvHead"><button class="tvIc" id="tvBack">←</button><div class="tvTit"><b id="tvName"></b><small id="tvSub"></small></div><button class="tvIc" id="tvBell" type="button" data-tv="bell" title="Boshlanganda eslatish" style="display:none"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 1112 0c0 6 2.5 7 2.5 7h-17S6 15 6 9zM10 20a2 2 0 004 0"/></svg></button><button class="tvIc" id="tvRef">🔄</button></div>' +
  '<div id="tvBody">' +
    '<div class="tvInfo" id="tvInfo"></div>' +
    '<div class="tvSec"><div class="tvSh" id="tvChatH">💬 Chat <span id="tvChatN"></span><i id="tvChatArr">▾</i></div>' +
      '<div id="tvChatBox"><div id="tvPin"></div><div id="tvMsgs"></div><div id="tvRp"></div><div class="tvIn"><input id="tvTxt" maxlength="200" placeholder="Xabar yozing..."><button id="tvSend" type="button" aria-label="Yuborish"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z"/></svg></button></div></div></div>' +
    '<div class="tvSec"><div class="tvSh">🔴 Live o‘yinlar <span id="tvLiveN"></span></div><div id="tvLive" class="tvLive"></div></div>' +
    '<div id="tvPod"></div>' + '<div class="tvSec"><div class="tvSh">🏅 Jadval</div><div id="tvTable"></div></div>' +
  '</div>' +
  '<div class="tvFoot" id="tvFoot"></div>';

  var st = document.createElement('style'); st.id = 'tvCss'; st.textContent = CSS; document.head.appendChild(st);

  var P = null, curId = null, chatOpen = true, lastMain = '', lastChat = '', timer = null;
  var chatSel = '', replyTo = null;   // chat: tanlangan xabar va javob yozilayotgan xabar
  var SV = {
    reply: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 8L4 13l6 5M4 13h10a6 6 0 016 6"/></svg>',
    like: '<svg width="13" height="13" viewBox="0 0 24 24" fill="#5aa9ff" aria-hidden="true"><path d="M2 10h4v11H2zM8 21h9a2 2 0 002-1.5l2-7A2 2 0 0019 10h-5l1-4a2 2 0 00-2-2.5L8 10z"/></svg>',
    heart: '<svg width="13" height="13" viewBox="0 0 24 24" fill="#ff5d7a" aria-hidden="true"><path d="M12 21s-8-5.2-8-11a4.6 4.6 0 018-3 4.6 4.6 0 018 3c0 5.8-8 11-8 11z"/></svg>',
    pin: '<svg width="13" height="13" viewBox="0 0 24 24" fill="#f5b72b" aria-hidden="true"><path d="M14 2l8 8-4 1-3 3 1 5-2 2-4-5-6 6-1-1 6-6-5-4 2-2 5 1 3-3z"/></svg>',
    x: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    crown: '<svg width="22" height="16" viewBox="0 0 24 18" fill="#f5b72b" aria-hidden="true"><path d="M2 5l5 4 5-8 5 8 5-4-2 12H4z"/></svg>',
    flame: '<svg class="lzFl" width="10" height="12" viewBox="0 0 24 28" fill="#ff8a3d" aria-hidden="true"><path d="M12 0c1 6 8 8 8 16a8 8 0 01-16 0c0-4 2-6 3-8 1 3 3 3 3 3 1-4-1-7 2-11z"/></svg>'
  };
  // profil rasmi (Telegram foydalanuvchisi) yoki ismning birinchi harfi
  function tvAvS(p, size){
    p = p || {}; var n = String(p.name || '?').replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?', z = size || 22;
    var st = ' style="width:' + z + 'px;height:' + z + 'px;font-size:' + Math.round(z * 0.42) + 'px"';
    return /^\d+$/.test(String(p.uid)) ? '<span class="avS"' + st + '><img src="/api/av/' + encodeURIComponent(p.uid) + '" alt="" onerror="this.parentNode.textContent=\'' + n.replace(/'/g, '') + '\'"></span>' : '<span class="avS avI"' + st + '>' + esc(n) + '</span>';
  }
  var CHC = ['#b9a8ff', '#7fe0a0', '#ffc46b', '#ff9d8f', '#8ec5ff', '#f29fd7'];
  function chCol(u){ var h = 0, x = String(u); for (var i = 0; i < x.length; i++) h = (h * 31 + x.charCodeAt(i)) >>> 0; return CHC[h % CHC.length]; }
  function chTxt(x, myName){ return esc(x).replace(/@([^\s@<>&]{2,32})/g, function(m, n){ return '<span class="cmen' + (myName && n === myName ? ' me' : '') + '">@' + n + '</span>'; }); }
  function dTxt(d){ return d > 0 ? '+' + d : d < 0 ? '−' + Math.abs(d) : '0'; }

  function build(){
    if (P) return;
    P = document.createElement('div'); P.id = 'tvP'; P.innerHTML = HTML; document.body.appendChild(P);
    g('tvBack').onclick = close;
    g('tvRef').onclick = function(){ lastMain = ''; lastChat = ''; render(); };
    g('tvChatH').onclick = function(){ chatOpen = !chatOpen; g('tvChatBox').style.display = chatOpen ? '' : 'none'; g('tvChatArr').textContent = chatOpen ? '▾' : '▸'; };
    g('tvSend').onclick = sendChat;
    g('tvTxt').onkeydown = function(e){ if (e.key === 'Enter') sendChat(); };
    P.addEventListener('dblclick', function(e){ var x = e.target.closest('.cb[data-mid]'); if (x && x.getAttribute('data-mid')) send({ type: 'lbTChatLike', tid: curId, mid: x.getAttribute('data-mid') }); }); /*TVDBL*/
    P.addEventListener('click', function(e){
      var b = e.target.closest('[data-tv]'); if (!b) return;
      var a = b.getAttribute('data-tv');
      if (a === 'join') send({ type: 'lbTJoin', tid: curId });
      else if (a === 'leave') { if (confirm('Turnirdan chiqasizmi?')) send({ type: 'lbTLeave', tid: curId }); }
      else if (a === 'game') { if(b.hasAttribute('data-round')){var tr=b.closest('[data-uid]'),uid=tr&&tr.getAttribute('data-uid');window.__tvArchiveRequest={tid:String(curId),uid:String(uid),round:Number(b.getAttribute('data-round'))};send({type:'lbTGame',...window.__tvArchiveRequest});}else if(window.__tvShowGame)window.__tvShowGame(b.getAttribute('data-rid')); }
      else if (a === 'pg') { var _N = window.__tvNav || { np: 1, me: 0 }, _PG = window.__tvPg || (window.__tvPg = {}), _c = _PG[curId] || 0, _k = b.getAttribute('data-pg'); if (_k === 'first') _c = 0; else if (_k === 'prev') _c = Math.max(0, _c - 1); else if (_k === 'next') _c = Math.min(_N.np - 1, _c + 1); else if (_k === 'last') _c = _N.np - 1; else if (_k === 'me') _c = _N.me; _PG[curId] = _c; lastMain = ''; render(); }
      else if (a === 'pl') showPl(b.getAttribute('data-uid'));
      else if (a === 'plch') { try { if (window.lbChallengeUid) window.lbChallengeUid(b.getAttribute('data-uid')); } catch (e) {} var _o1 = g('tvPlOv'); if (_o1) _o1.remove(); }
      else if (a === 'plpr') { var _o2 = g('tvPlOv'); if (_o2) _o2.remove(); try { if (window.spUser) window.spUser(b.getAttribute('data-uid')); } catch (e) {} }
      else if (a === 'bell') send({ type: 'lbTRemind', tid: curId });
      else if (a === 'msg') { var _m = b.getAttribute('data-mid') || ''; chatSel = (_m && chatSel !== _m) ? _m : ''; lastChat = ''; render(); }
      else if (a === 'cr') { var _t2 = findT(curId), _mid = b.getAttribute('data-mid'); ((_t2 && _t2.chat) || []).forEach(function(x){ if (x.id === _mid && !x.sys) replyTo = { id: x.id, name: x.name, text: String(x.text || '').slice(0, 90) }; }); chatSel = ''; lastChat = ''; render(); try { g('tvTxt').focus(); } catch (e) {} }
      else if (a === 'rx') { send({ type: 'lbTChatLike', tid: curId, mid: b.getAttribute('data-mid'), k: b.getAttribute('data-k') || 'h' }); chatSel = ''; lastChat = ''; render(); }
      else if (a === 'pin') { send({ type: 'lbTChatPin', tid: curId, mid: b.getAttribute('data-mid') }); chatSel = ''; lastChat = ''; render(); }
      else if (a === 'rpx') { replyTo = null; lastChat = ''; render(); }
      else if (a === 'men') { var _n = b.getAttribute('data-n') || '', _i = g('tvTxt'); if (_n && _i && !b.getAttribute('data-me')) { _i.value = (_i.value ? _i.value.replace(/\s*$/, ' ') : '') + '@' + _n + ' '; try { _i.focus(); } catch (e) {} } }
      else if (a === 'ann') send({ type: 'lbTAnnList', tid: curId });
      else if(a==='hide'){if(St()?.me?.adm&&confirm('Natija yashirilsinmi? Reyting va partiyalar saqlanadi.')){send({type:'lbTHide',tid:curId});}}
      else if (a === 'cancel') { if (confirm('Turnir o‘chirilsinmi? E’lon kanal va guruhlardan ham o‘chiriladi.')) send({ type: 'lbTCancel', tid: curId }); }
      else if (a === 'share') { if (window.spTLink) window.spTLink.share(curId); }
      else if (a === 'start') send({ type: 'lbTStart', tid: curId });
      else if (a === 'like') send({ type: 'lbTChatLike', tid: curId, mid: b.getAttribute('data-mid') }); /*TVLKC*/
      else if (a === 'watch') { var r = b.getAttribute('data-room'), l = L(); close(); if (l && l.go) l.go(r); }
    });
  }

  function sendChat(){
    var v = g('tvTxt').value.trim(); if (!v || !curId) return;
    send({ type: 'lbTChat', tid: curId, text: v, re: replyTo ? replyTo.id : '' });
    g('tvTxt').value = ''; replyTo = null; chatSel = ''; lastChat = ''; render();
  }

  function render(){
    if (!P || !curId) return;
    var t = findT(curId);
    if (!t) { g('tvSub').textContent = 'Turnir topilmadi yoki bekor qilingan'; return; }
    var now = Date.now(), ar = t.type === 'arena';
    g('tvSub').textContent =
      t.status === 'reg' ? (t.startAt ? '⏳ Boshlanishiga ' + fmt(t.startAt - now) : '📝 Ro‘yxat ochiq') :
      t.status === 'running' ? (ar ? (t.ending ? '⌛ Yakunlanmoqda' : '🔥 Tugashiga ' + fmt(t.endAt - now)) : 'Tur ' + t.round + '/' + t.rounds + (t.nextAt ? ' · keyingisi ' + fmt(t.nextAt - now) : '')) :
      '🏁 Turnir tugagan';
    var sig = JSON.stringify([t.status, t.players, t.boards, t.name, t.ending, meUid(), t.round, t.nextAt || 0, t.startAt || 0, (t.remind || []).indexOf(meUid()) >= 0]);
    if (sig !== lastMain) { lastMain = sig; renderMain(t); }
    var cs = JSON.stringify([t.chat || [], t.pin || null, chatSel, replyTo && replyTo.id, t.creatorUid]);
    if (cs !== lastChat) { lastChat = cs; renderChat(t); }
  }

  function renderMain(t){
    var ar = t.type === 'arena';
    g('tvName').textContent = t.name;
    var ch = ['🎯 ' + (ar ? 'Arena' : t.type === 'olympic' ? 'Olimpiya' : 'Swiss'), '⏱ ' + t.tc, '👥 ' + (t.players || []).length];
    // Prize is shown on the outer tournament card.
    if ((ar || t.type === 'swiss') && t.berserk) ch.push('⚡ Berserk');
    ch.push(t.rated === false ? '🤝 Reytingsiz' : '⭐ Reytingli');
    if (t.startAt && t.status === 'reg') ch.push('🕐 ' + hm(t.startAt));
    // Organizer is shown on the outer tournament card.
    g('tvInfo').innerHTML = ch.map(function(x){ return '<span class="tvChip">' + esc(x) + '</span>'; }).join('');

    var live = (t.boards || []).filter(function(b){ return !b.done; });
    g('tvLiveN').textContent = live.length ? '(' + live.length + ')' : '';
    g('tvLive').innerHTML = live.length ? live.map(function(b){
      return '<div class="tvG"><span class="lv">● LIVE</span><div class="n">⚪ ' + esc(b.whiteName) + '</div><div class="n">⚫ ' + esc(b.blackName) + '</div><button data-tv="watch" data-room="' + esc(b.roomId) + '">👁 Tomosha</button></div>';
    }).join('') : '<div class="tvEmpty">' + (t.status === 'running' ? 'Hozir jonli o‘yin yo‘q, juftlash kutilmoqda…' : 'O‘yinlar turnir boshlangach shu yerda chiqadi') + '</div>';

    function tvAv(p){ var n = String(p.name || '?').replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?'; var ini0 = esc(n); return /^\d+$/.test(String(p.uid)) ? '<span class="avS"><img src="/api/av/' + encodeURIComponent(p.uid) + '" alt="" onerror="this.parentNode.textContent=\'' + n.replace(/'/g, '') + '\'"></span>' : '<span class="avS avI">' + ini0 + '</span>'; }
    // ---- Jadval: raqib/vaqt paneli, shohsupa, sahifalash, tur ustunlari, «sizning o‘rningiz» ----
    var me = meUid(), M = ['🥇', '🥈', '🥉'], ps = t.players || [];
    var R = Math.max(1, t.rounds || 1), PER = 10, fin = t.status === 'finished';
    var pod = false, off = 0, list = ps.slice();
    var np = Math.max(1, Math.ceil(list.length / PER));
    var myIdx = -1, byU = {}, rankByUid={}; ps.forEach(function(p, i){ rankByUid[String(p.uid)]=i+1;byU[String(p.uid)] = p; if (String(p.uid) === me) myIdx = i; });
    var mePg = myIdx >= off ? Math.floor((myIdx - off) / PER) : 0;
    var PG = window.__tvPg || (window.__tvPg = {}), pk = String(t.id);
    if (PG[pk] == null) PG[pk] = mePg;
    var pg = Math.max(0, Math.min(np - 1, PG[pk] || 0)); PG[pk] = pg;
    window.__tvNav = { np: np, me: mePg };
    var hasD = t.type==="olympic" && ps.some(function(p){ return p.d != null; });
    var liveOf = {}; (t.boards || []).forEach(function(b){ if (!b.done && b.roomId) { liveOf[String(b.white)] = b.roomId; liveOf[String(b.black)] = b.roomId; } });
    var IC = function(d){ return '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + d + '"/></svg>'; };

    // raqib / vaqt paneli
    var ban = '', mine = null;
    (t.boards || []).forEach(function(b){ if (!b.done && b.roomId && (String(b.white) === me || String(b.black) === me)) mine = b; });
    if (mine) {
      var iw = String(mine.white) === me, ou = iw ? mine.black : mine.white, on = iw ? mine.blackName : mine.whiteName, op = byU[String(ou)] || { uid: ou, name: on };
      ban = '<div class="lzBan"><div class="lzCap2">' + (t.round || 0) + '-tur · raqibingiz</div><div class="bw">' + tvAvS(op, 40) + '<div class="tx"><b>' + esc(on) + '</b><small>' + (op.elo ? op.elo + ' · ' : '') + 'siz ' + ((mine.g === 'go' || mine.g === 'gomoku' ? !iw : iw) ? 'oq' : 'qora') + ' bilan</small></div><button class="go" data-tv="watch" data-room="' + esc(mine.roomId) + '">O‘yinga o‘tish</button></div></div>';
    } else if(t.status==='running'&&byU[me]?.joinedRound>t.round){ban='<div class="lzBan">Siz '+byU[me].joinedRound+'-turdan o‘ynaysiz. Oldingi turlar: 0 ochko.</div>';
    } else if (t.status === 'reg' && t.startAt) {
      ban = '<div class="lzBan"><div class="bw"><div class="tx"><div class="lzCap2">Turnir boshlanishiga</div><small>' + ps.length + ' o‘yinchi yozildi</small></div><b class="cd" data-cd="' + t.startAt + '"></b></div></div>';
    } else if (t.status === 'running' && t.nextAt) {
      ban = '<div class="lzBan"><div class="bw"><div class="tx"><div class="lzCap2">' + ((t.round || 0) + 1) + '-tur boshlanishiga</div><small>Juftliklar tur boshida e’lon qilinadi</small></div><b class="cd" data-cd="' + t.nextAt + '"></b></div></div>';
    }

    // shohsupa (turnir ketayotganda birinchi uch o‘rin)
    var podH = '';
    if (pod) {
      var pd = function(i, z){ var p = ps[i]; return '<div class="pd pd' + (i + 1) + '" data-tv="pl" data-uid="' + esc(p.uid) + '">' + (i === 0 ? SV.crown + '<br>' : '') + tvAvS(p, z) + '<div class="nm">' + esc(p.name) + '</div><small>' + (p.elo || '') + '</small><div class="st">' + (p.score || 0) + '<span>' + (i + 1) + '-o‘rin</span></div></div>'; };
      podH = '<div class="lzPod">' + pd(1, 44) + pd(0, 54) + pd(2, 44) + '</div>';
    }

    var bar = '<div class="lzBar">' +
      '<button class="lzI" data-tv="pg" data-pg="me" title="Meni top"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg></button>' +
      '<button class="lzI" data-tv="pg" data-pg="first"' + (pg <= 0 ? ' disabled' : '') + '>' + IC('M5 5h2.5v14H5zM19 5v14l-9-7z') + '</button>' +
      '<button class="lzI" data-tv="pg" data-pg="prev"' + (pg <= 0 ? ' disabled' : '') + '>' + IC('M17 5v14l-10-7z') + '</button>' +
      '<span class="lzPn">' + (list.length ? (off + pg * PER + 1) + '-' + (off + Math.min(list.length, pg * PER + PER)) + ' / ' + ps.length : (ps.length ? '1-' + ps.length + ' / ' + ps.length : '0')) + '</span>' +
      '<button class="lzI" data-tv="pg" data-pg="next"' + (pg >= np - 1 ? ' disabled' : '') + '>' + IC('M7 5v14l10-7z') + '</button>' +
      '<button class="lzI" data-tv="pg" data-pg="last"' + (pg >= np - 1 ? ' disabled' : '') + '>' + IC('M16.5 5H19v14h-2.5zM5 5v14l9-7z') + '</button>' +
      (window.spTLink ? '<button class="lzI lzSh" data-tv="share" title="Ulashish"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4"/></svg></button>' : '') +
      (fin ? '' : joined(t) ? '<button class="lzJ lv" data-tv="leave">CHIQISH</button>' : (t.status==='reg'||t.canLateJoin||t.type==='arena'&&!t.ending) ? '<button class="lzJ" data-tv="join"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4v16l14-8z"/></svg>QO‘SHILISH</button>':'') +
      '</div>';
    var h = '<div class="swT">';
    list.slice(pg * PER, pg * PER + PER).forEach(function(p, k){
      var i = off + pg * PER + k, gm = {}; (p.grid || []).forEach(function(x){ gm[x.rd] = x; });
      var cells = '', run = 0;
      for (var rr = 1; rr <= R; rr++) {
        var x = gm[rr], lr = liveOf[String(p.uid)];
        if (x && !x.bye) run = x.pts >= 2 ? run + 1 : 0;
        if (x && x.bye) cells += '<i class="swC m">B</i>';
        else if (x) {
          var cl = x.pts >= 2 ? 'w' : (x.pts >= 1 ? 'd' : 'l'), opp=rankByUid[String(x.opp)]||'–', cell=(Number(x.pts) || 0)+'<small>#'+opp+'</small>';
          cells += x.rid ? '<button type="button" class="swC ' + cl + '" data-tv="game" data-rid="' + esc(x.rid) + '" data-round="'+rr+'" aria-label="'+rr+'-tur, '+esc((byU[String(x.opp)]||{}).name||'Raqib')+'">' + cell + '</button>' : '<i class="swC ' + cl + '">' + cell + '</i>';
        }
        else if (t.status === 'running' && rr === (t.round || 0) && lr) cells += '<button type="button" class="swC g" data-tv="watch" data-room="' + esc(lr) + '" aria-label="O‘yinni kuzatish">' + SV.eye + '</button>';
        else if (rr < (t.round || 0) || (fin && rr <= (t.round || 0))) cells += '<i class="swC m">–</i>';
      }
      var rank = fin ? (i+1) : (p.withdrawn ? '<span class="lzPs"></span>' : (i + 1));
      var last = hasD ? (p.d != null ? '<small class="' + (p.d > 0 ? 'up' : p.d < 0 ? 'dn' : '') + '">' + dTxt(p.d) + '</small>' : '') : (p.buch != null ? '<small><u>BH</u> ' + p.buch + '</small>' : '');
      h += '<div class="swR' + (String(p.uid) === me ? ' me' : '') + (p.withdrawn ? ' wd' : '') + '" data-tv="pl" data-uid="' + esc(p.uid) + '"><span class="swK k' + (i + 1) + '">' + rank + '</span>' + tvAvS(p, 46) +
        '<div class="swM"><div class="swN"><b>' + esc(p.name) + '</b>' + (p.elo ? '<small>' + p.elo + '</small>' : '') + (!fin && p.fire ? SV.flame || '' : '') + '</div>' + (cells ? '<div class="swG">' + cells + '</div>' : '') + '</div>' +
        '<div class="swS"><b>' + (p.score || 0) + '</b>' + last + '</div></div>';
    });
    var pct = Math.min(100, Math.round((t.round || 0) / (t.rounds || 1) * 100));
    var prog = '<div class="tvProg" title="Tur ' + (t.round || 0) + '/' + (t.rounds || 0) + '"><i style="width:' + pct + '%"></i></div>';
    g('tvTable').innerHTML = (fin?'':prog + ban + podH) + (window.spTLink ? '<div style="padding:0 10px">' + window.spTLink.html(t.id) + '</div>' : '') + bar + (list.length ? h + '</div>' : (ps.length ? '' : '<div class="tvEmpty" style="padding:14px 12px">Hali ishtirokchi yo‘q</div>'));

    // «sizning o‘rningiz» — jadval ostida doim ko‘rinib turadi
    try {
      var sec0 = g('tvTable').closest('.tvSec'), mb = g('tvMeBar');
      if (!mb && sec0) { mb = document.createElement('div'); mb.id = 'tvMeBar'; mb.className = 'tvPaneT'; sec0.parentNode.insertBefore(mb, sec0.nextSibling); }
      if (mb) {
        var mp = myIdx >= 0 ? ps[myIdx] : null;
        mb.style.display = mp ? '' : 'none';
        try { var sc0 = mb.parentNode, pb0 = 0; while (sc0 && sc0 !== document.body) { var oy = getComputedStyle(sc0).overflowY; if (oy === 'auto' || oy === 'scroll') { pb0 = parseFloat(getComputedStyle(sc0).paddingBottom) || 0; break; } sc0 = sc0.parentNode; } mb.style.bottom = (8 - pb0) + 'px'; } catch (e) {}   // aylantiriladigan qism pastki bo‘shlig‘i hisobga olinadi
        mb.innerHTML = mp ? '<div class="lzMe" data-tv="pl" data-uid="' + esc(mp.uid) + '">' + tvAvS(mp, 34) + '<div><div class="lzCap2">Sizning o‘rningiz</div><b class="big">' + (myIdx + 1) + '</b> <span class="mu">/ ' + ps.length + '</span></div><div class="sp"><b>' + (mp.score || 0) + ' ochko</b>' + (mp.d != null ? '<br>reyting <i class="' + (mp.d > 0 ? 'rw' : mp.d < 0 ? 'rl' : '') + '">' + dTxt(mp.d) + '</i>' : '') + '</div></div>' : '';
      }
      var bl = g('tvBell'); if (bl) { bl.style.display = (t.status === 'reg' && /^\d+$/.test(me)) ? '' : 'none'; bl.classList.toggle('on', (t.remind || []).indexOf(me) >= 0); }
    } catch (e) {}

    // pastki panel: faqat tashkilotchi/admin amallari (Qo‘shilish va Ulashish — jadval ustidagi qatorda)
    var f = '', own = String(t.creatorUid) === me;
    if (fin) { try { window.spPod(t); } catch (e) {} if(St()?.me?.adm)f+='<button class="tvL" data-tv="hide">Ro‘yxatdan olib tashlash</button>'; }
    else if (t.status === 'reg') {
      if (own) f += '<button class="tvS" data-tv="start">Boshlash</button>';
      if (St()?.me?.adm) f += '<button class="tvJ" data-tv="ann">Guruhga yuborish</button>';
      if (own || window.__isAdmin) f += '<button class="tvL" data-tv="cancel">O‘chirish</button>';
    }
    var _ft = g('tvFoot'); _ft.innerHTML = f; _ft.style.display = f ? '' : 'none';
    try { var _root = g('tvP'); if (_root) _root.style.paddingBottom = f ? (_ft.offsetHeight + 12) + 'px' : ''; } catch (e) {}   // jadval pastki panel ostida qolmasin
  }

  function renderChat(t){
    var c = t.chat || [], me = meUid(), box = g('tvMsgs'), S0 = St(), myName = S0 && S0.me ? String(S0.me.name || '') : '';
    var inpW = document.querySelector('#tvChatBox .tvIn'); if (inpW) inpW.style.display = t.chatOff ? 'none' : '';
    if (t.chatOff) { box.innerHTML = '<div class="muted" style="padding:6px 2px">Bu turnirda chat o‘chirilgan</div>'; g('tvChatN').textContent = ''; if (g('tvPin')) g('tvPin').innerHTML = ''; if (g('tvRp')) g('tvRp').innerHTML = ''; return; }
    var own = String(t.creatorUid) === me || !!window.__isAdmin;
    g('tvChatN').textContent = c.length ? '(' + c.length + ')' : '';
    var atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    var pe = g('tvPin'), pin = t.pin;
    if (pe) pe.innerHTML = pin ? '<div class="cpin">' + SV.pin + '<span><b>' + esc(pin.name) + ':</b> ' + esc(pin.text) + '</span>' + (own ? '<button class="cx" type="button" data-tv="pin" data-mid="' + esc(pin.id) + '" title="Qadashni olib tashlash">' + SV.x + '</button>' : '') + '</div>' : '';
    var rcl = function(v){ return v >= 2 ? 'rw' : v >= 1 ? 'rd' : 'rl'; };
    box.innerHTML = c.length ? c.map(function(m){
      if (m.sys === 'res') return '<div class="csys"><div class="cres">' + tvAvS({ uid: m.wu, name: m.w }, 22) + '<b>' + esc(m.w) + '</b><span class="sc"><i class="' + rcl(m.sw) + '">' + m.sw + '</i> : <i class="' + rcl(m.sb) + '">' + m.sb + '</i></span><b>' + esc(m.b) + '</b>' + tvAvS({ uid: m.bu, name: m.b }, 22) + '</div></div>';
      if (m.sys) return '<div class="csys"><span>' + esc(m.text) + '</span></div>';
      var mine = String(m.uid) === me, lk = (m.likes || []).map(String), up = (m.ups || []).map(String), mid = esc(m.id || ''), sel = !!m.id && chatSel === m.id;
      var rx = '';
      if (up.length) rx += '<span class="rxc' + (up.indexOf(me) >= 0 ? ' on' : '') + '" data-tv="rx" data-k="l" data-mid="' + mid + '">' + SV.like + up.length + '</span>';
      if (lk.length) rx += '<span class="rxc' + (lk.indexOf(me) >= 0 ? ' on' : '') + '" data-tv="rx" data-k="h" data-mid="' + mid + '">' + SV.heart + lk.length + '</span>';
      var act = sel ? '<div class="cact"><button type="button" data-tv="cr" data-mid="' + mid + '" title="Javob berish">' + SV.reply + '</button><button type="button" data-tv="rx" data-k="l" data-mid="' + mid + '" title="Yoqdi">' + SV.like + '</button><button type="button" data-tv="rx" data-k="h" data-mid="' + mid + '" title="Yurak">' + SV.heart + '</button>' + (own ? '<button type="button" data-tv="pin" data-mid="' + mid + '" title="Qadash">' + SV.pin + '</button>' : '') + '</div>' : '';
      return '<div class="cm' + (mine ? ' me' : '') + (sel ? ' sel' : '') + '">' + tvAvS({ uid: m.uid, name: m.name }, 32) +
        '<div class="cb" data-tv="msg" data-mid="' + mid + '">' + act +
        '<div class="ch"><b style="color:' + chCol(m.uid) + '" data-tv="men" data-n="' + esc(m.name) + '"' + (mine ? ' data-me="1"' : '') + '>' + (mine ? 'Siz' : esc(m.name)) + '</b>' + (String(m.uid) === String(t.creatorUid) ? '<span class="crl">Tashkilotchi</span>' : '') + '<span class="ctm">' + hm(m.at) + '</span></div>' +
        (m.re ? '<div class="cq"><b>' + esc(m.re.name) + '</b><span>' + esc(m.re.text) + '</span></div>' : '') +
        '<div class="ct">' + chTxt(m.text, myName) + '</div>' + (rx ? '<div class="crx">' + rx + '</div>' : '') + '</div></div>';
    }).join('') : '<div class="tvEmpty">Hali xabar yo‘q. Birinchi bo‘lib yozing!</div>';
    var rp = g('tvRp');
    if (rp) rp.innerHTML = replyTo ? '<div class="crp">' + SV.reply + '<div class="ln"><b>' + esc(replyTo.name) + ' ga javob</b><span>' + esc(replyTo.text) + '</span></div><button class="cx" type="button" data-tv="rpx" title="Bekor qilish">' + SV.x + '</button></div>' : '';
    if (atBottom || !box.__init) { box.scrollTop = box.scrollHeight; box.__init = 1; }
  }

  // 👤 o‘yinchi kartasi: o‘rni, ochkosi, har turda kim bilan va qanday o‘ynagani
  function showPl(uid){
    var t = findT(curId); if (!t || !P) return;
    var ps = t.players || [], p = null, rk = 0, byU = {}, me = meUid();
    ps.forEach(function(x, i){ byU[String(x.uid)] = x; if (String(x.uid) === String(uid)) { p = x; rk = i + 1; } });
    var old = g('tvPlOv'); if (old) old.remove();
    if (!p) return;
    var W = 0, D = 0, Lo = 0, gr = (p.grid || []).slice().sort(function(a, b){ return (a.rd || 0) - (b.rd || 0); });
    gr.forEach(function(x){ if (x.bye) return; if (x.pts >= 2) W++; else if (x.pts >= 1) D++; else Lo++; });
    var tot = W + D + Lo;
    var rows = gr.map(function(x){
      if (x.bye) return '<div class="plG"><span class="t">' + (x.rd || '') + '</span><span class="avS avI" style="width:30px;height:30px;font-size:13px">–</span><div class="o"><b>O‘yinsiz tur</b><small>juftlik yetmadi</small></div><span class="rs rm">+' + (x.pts || 0) + '</span><span class="e"></span></div>';
      var o = byU[String(x.opp)], nm = o ? o.name : 'Raqib', cl = x.pts >= 2 ? 'rw' : (x.pts >= 1 ? 'rd' : 'rl');
      return '<div class="plG"><span class="t">' + (x.rd || '') + '</span>' + tvAvS(o || { name: nm }, 30) + '<div class="o"><b>' + esc(nm) + '</b>' + (o && o.elo ? '<i>' + o.elo + '</i>' : '') + '<small>' + (x.col === 'w' ? 'oq bilan' : x.col === 'b' ? 'qora bilan' : '&nbsp;') + '</small></div><span class="rs ' + cl + '">' + (Number(x.pts) || 0) + '</span>' + (x.rid ? '<button class="e" type="button" data-tv="game" data-rid="' + esc(x.rid) + '" title="O‘yinni ko‘rish">' + SV.eye + '</button>' : '<span class="e"></span>') + '</div>';
    }).join('');
    var isMe = String(p.uid) === me, tgU = /^\d+$/.test(String(p.uid));
    var btns = '';
    if (!isMe && tgU && window.lbChallengeUid) btns += '<button class="b1" type="button" data-tv="plch" data-uid="' + esc(p.uid) + '">Chaqirish</button>';
    if (tgU && window.spUser) btns += '<button class="b2" type="button" data-tv="plpr" data-uid="' + esc(p.uid) + '">Profilni ochish</button>';
    var ov = document.createElement('div'); ov.id = 'tvPlOv';
    ov.innerHTML = '<div class="plS"><div class="grab"></div>' +
      '<div class="plTop">' + tvAvS(p, 58) + '<div class="nm"><h2>' + esc(p.name) + '</h2><p>' + (p.elo || '') + (p.d != null ? ' <i class="' + (p.d > 0 ? 'rw' : p.d < 0 ? 'rl' : '') + '">' + dTxt(p.d) + '</i>' : '') + (p.withdrawn ? ' · chiqqan' : '') + '</p></div><div class="pl"><b>' + rk + '</b><span>O‘RIN</span></div></div>' +
      '<div class="plSt"><div><b>' + (p.score || 0) + '</b><span>Ochko</span></div><div><b class="rw">' + W + '</b><span>G‘alaba</span></div><div><b class="rd">' + D + '</b><span>Durang</span></div><div><b class="rl">' + Lo + '</b><span>Mag‘lub</span></div></div>' +
      (tot ? '<div class="plWl"><i style="width:' + (W / tot * 100) + '%;background:#57c26a"></i><i style="width:' + (D / tot * 100) + '%;background:#e5a93a"></i><i style="width:' + (Lo / tot * 100) + '%;background:#ee6a5a"></i></div>' : '') +
      '<div class="plTb">SB: ' + (p.sb != null ? p.sb : 0) + ' · Buxgols: ' + (p.buch != null ? p.buch : 0) + '</div>' +
      (rows ? '<div class="lzCap2">Turlar bo‘yicha</div>' + rows : '<div class="plNo">Hali o‘yin o‘ynalmagan</div>') +
      (btns ? '<div class="plBt">' + btns + '</div>' : '') + '</div>';
    P.appendChild(ov);
    ov.addEventListener('click', function(e){ if (e.target === ov) ov.remove(); });
  }

  function open(id){
    try {
      var _S = window.__lb && window.__lb.S, _T = null;
      ((_S && _S.tournaments) || []).forEach(function (x) { if (String(x.id) === String(id)) _T = x; });
      var _n = open.__r || 0;
      // turnirlar ro'yxati hali kelmagan bo'lsa (sekin internet) — 20 s gacha kutamiz; eski jadval arena uchun hech qachon ochilmaydi
      if ((!_T || !window.taOpen) && _n < 50) { open.__r = _n + 1; setTimeout(function () { open(id); }, 400); return; }
      open.__r = 0;
      if (window.taOpen && (!_T || _T.type === 'arena')) { try { close(); } catch (e) {} return window.taOpen(id); }
    } catch (e) {}

    build(); curId = String(id); window.__tvCur = curId; lastMain = ''; lastChat = ''; g('tvMsgs').__init = 0;
    P.classList.add('on'); render();
    if (timer) clearInterval(timer); timer = setInterval(render, 1000);
  }
  function close(){
    try { var _po = g('tvPlOv'); if (_po) _po.remove(); } catch (e) {} chatSel = ''; replyTo = null;
    if (P) P.classList.remove('on'); curId = null;window.__tvArchiveRequest=null;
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
        ? '<button class="tvCL" data-a="tl" data-id="' + esc(id) + '">✅ Qo‘shildingiz</button>'
        : '<button class="tvCJ" data-a="tj" data-id="' + esc(id) + '">➕ Qo‘shilish</button>')) +
        '<button class="tvCE" data-tvopen="1">🏟 Kirish ›</button>';
      card.appendChild(row);
      card.style.cursor = 'pointer';
      (function(tid){
        card.addEventListener('click', function(e){
          if (e.target.closest('[data-tvopen]')) return (window.tvOpen||open)(tid);
          if (e.target.closest('button,a,input,select,summary,label')) return;
          (window.tvOpen||open)(tid);
        });
      })(id);
    }
  }
  new MutationObserver(function(){ if (!pend) { pend = true; decorate(); } })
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
      btn.innerHTML = 'Chat<b></b>';
      head.insertBefore(btn, ref || null);
      btn.onclick = function(){ if(sheet&&sheet.classList.contains('on'))closeChat();else openChat(); };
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
    for (var i = 0; i < c.length; i++) if (c[i].at > seen && !c[i].sys && String(c[i].uid) !== u) n++;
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
    '#tvClub3{position:fixed;z-index:2147480000;display:none;align-items:center;justify-content:center;border:0;border-radius:14px;background:rgba(255,255,255,.09);color:#fff;font-size:22px;box-shadow:0 3px 0 #0e0b30;padding:0;min-height:0;margin:0}' +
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
  if (/[?&]room=/.test(location.search)) return; // o'yin xonasiga o'tilgan - turnir sahifasini ochmaymiz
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

/*TVIEW-END*/

/* ===== spBg: fon tanlash (kunduzgi / kechki / o'z rangi / o'z rasmi) ===== */
;(function () {
  if (window.spBgInit2) return; window.spBgInit2 = true;
  var STARS = "radial-gradient(1.5px 1.5px at 12% 18%,#fff,transparent),radial-gradient(1px 1px at 28% 42%,#fff,transparent),radial-gradient(1.5px 1.5px at 46% 12%,#fff,transparent),radial-gradient(1px 1px at 63% 33%,#fff,transparent),radial-gradient(2px 2px at 81% 16%,#fff,transparent),radial-gradient(1px 1px at 90% 48%,#fff,transparent),radial-gradient(1px 1px at 8% 62%,#fff,transparent),radial-gradient(1.5px 1.5px at 37% 72%,#fff,transparent),radial-gradient(1px 1px at 72% 66%,#fff,transparent),radial-gradient(1px 1px at 55% 88%,#fff,transparent),";
  var BG = [
    ["auto", "🔄 Avto", "", 0],
    ["day", "☀️ Kunduzgi osmon", "linear-gradient(180deg,#0f3d7a 0%,#1f62b0 50%,#3a86cf 100%)", 0],
    ["dawn", "🌅 Tong", "linear-gradient(180deg,#3b2c7a 0%,#8a3f78 55%,#b8606a 100%)", 0],
    ["sunset", "🌇 Quyosh botishi", "linear-gradient(180deg,#2b1055 0%,#a3375c 50%,#f28c38 100%)", 0],
    ["evening", "🌆 Kechki", "linear-gradient(180deg,#141e46 0%,#2e3b8f 55%,#6a4c9c 100%)", 0],
    ["night", "🌙 Tungi yulduzli", STARS + "radial-gradient(circle at 80% 10%,rgba(255,255,220,.35),transparent 18%),linear-gradient(180deg,#05081f 0%,#0d1440 60%,#1b1a4f 100%)", 0],
    ["purple", "💜 Binafsha", "linear-gradient(180deg,#1a1650 0%,#3a2a8a 55%,#4a2a9a 100%)", 0],
    ["samarqand", "🕌 Samarqand ko‘k", "linear-gradient(180deg,#073b4c 0%,#0f6e8c 50%,#1fa3b5 100%)", 0],
    ["garden", "🌿 Bog‘", "linear-gradient(180deg,#0b3d2e 0%,#1d6b45 55%,#4f9a5a 100%)", 0],
    ["color", "🎨 O‘z rangim", "", 0],
    ["photo", "🖼 O‘z rasmim", "", 0]
  ];
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ""; if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return ""; } }
  function lum(hex) { var n = parseInt(String(hex).replace("#", ""), 16); if (isNaN(n)) return 0; return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; }
  function resolve() {
    var id = ls("spBg");
    if (!id) return null;
    if (id === "auto") { var h = new Date().getHours(); id = (h >= 6 && h < 18) ? "day" : "night"; }
    if (id === "color") { var c = ls("spBgColor") || "#1a1650"; return { css: lum(c) > 0.5 ? "linear-gradient(rgba(0,0,0,.5),rgba(0,0,0,.5))," + c : c, light: false }; }
    if (id === "photo") { var u = ls("spBgImg"); return u ? { css: 'linear-gradient(rgba(10,8,40,.45),rgba(10,8,40,.45)),url("' + u + '") center/cover no-repeat', light: false } : null; }
    for (var i = 0; i < BG.length; i++) if (BG[i][0] === id && BG[i][2]) return { css: BG[i][2], light: !!BG[i][3] };
    return null;
  }
  function sweep(on) {
    var vw = window.innerWidth, vh = window.innerHeight;
    if (!on) { Array.prototype.forEach.call(document.querySelectorAll("[data-spbg]"), function (el) { el.style.removeProperty("background"); el.removeAttribute("data-spbg"); }); return; }
    var all = document.body ? document.body.getElementsByTagName("*") : [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.hasAttribute("data-spbg") || el.id === "spBgSheet" || el.id === "spSetSheet" || el.id === "tvP" || el.id === "taP") continue;   // turnir sahifalari o‘z fonini oladi (shaffof bo‘lmasin)
      if (el.tagName === "CANVAS" || el.tagName === "IMG" || el.tagName === "SVG") continue;
      var r = el.getBoundingClientRect();
      if (r.width < vw * 0.9 || r.height < vh * 0.6) continue;
      if (el.closest && el.closest("#spBgSheet,#spSetSheet")) continue;
      var cs = getComputedStyle(el);
      if ((parseFloat(cs.borderTopLeftRadius) || 0) > 6) continue;
      var m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/), a = 0;
      if (m) { var p = m[1].split(","); a = p.length > 3 ? parseFloat(p[3]) : 1; }
      if (a >= 0.85 || cs.backgroundImage !== "none") { el.setAttribute("data-spbg", "1"); el.style.setProperty("background", "transparent", "important"); }
    }
  }
  function apply() {
    var b = resolve(), st = document.getElementById("spBgCss");
    if (!b) { if (st) st.remove(); sweep(false); if (document.body) document.body.classList.remove("spLight"); return; }
    if (!st) { st = document.createElement("style"); st.id = "spBgCss"; document.head.appendChild(st); }
    st.textContent = "html body.nvT{background:" + b.css + " !important;background-attachment:fixed !important;background-size:cover !important;min-height:100vh}html body div#tvP#tvP,html body div#taP#taP#taP{background:" + b.css + " !important;background-attachment:fixed !important;background-size:cover !important}" +
      "html body div#tvP#tvP .tvHead{background:rgba(8,6,32,.55)!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}html body div#tvP#tvP #tvTabs{background:transparent!important}html body div#tvP#tvP .tvFoot{background:linear-gradient(180deg,transparent,rgba(8,6,32,.75) 45%)!important}html body div#tvP#tvP .tvSec:not(.spPdW){background:rgba(42,36,112,.82)!important}" +
      "body.spLight,body.spLight *{text-shadow:0 0 2px rgba(0,0,0,.85),0 1px 3px rgba(0,0,0,.55)}";
    document.body.classList.remove("spLight");
    sweep(document.body.classList.contains("nvT"));
  }
  function pickColor(done) {
    var i = document.createElement("input"); i.type = "color"; i.value = ls("spBgColor") || "#1a1650";
    i.style.cssText = "position:fixed;left:-100px;top:0;opacity:0"; document.body.appendChild(i);
    i.oninput = i.onchange = function () { ls("spBgColor", i.value); ls("spBg", "color"); apply(); };
    i.onblur = function () { setTimeout(function () { i.remove(); }, 300); };
    i.click(); done();
  }
  function pickPhoto(done) {
    var i = document.createElement("input"); i.type = "file"; i.accept = "image/*";
    i.style.cssText = "position:fixed;left:-100px;top:0;opacity:0"; document.body.appendChild(i);
    i.onchange = function () {
      var f = i.files && i.files[0]; i.remove(); if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var im = new Image();
        im.onload = function () {
          var W = 1080, sc = Math.min(1, W / im.width), cv = document.createElement("canvas");
          cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
          cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
          var q = 0.82, u = cv.toDataURL("image/jpeg", q);
          while (u.length > 1500000 && q > 0.4) { q -= 0.1; u = cv.toDataURL("image/jpeg", q); }
          try { localStorage.setItem("spBgImg", u); ls("spBg", "photo"); apply(); } catch (e) { alert("Rasm juda katta, boshqa rasm tanlang"); }
        };
        im.src = rd.result;
      };
      rd.readAsDataURL(f);
    };
    i.click(); done();
  }
  function picker() {
    var old = document.getElementById("spBgSheet"); if (old) { old.remove(); return; }
    var ov = document.createElement("div"); ov.id = "spBgSheet";
    ov.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end";
    var cur = ls("spBg") || "", h = '<div style="width:100%;max-height:85vh;overflow:auto;background:#141040;color:#fff;border-radius:20px 20px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:system-ui,sans-serif;text-shadow:none">' +
      '<div style="display:flex;align-items:center;margin-bottom:12px"><b style="font-size:19px">🎨 Fon tanlash</b><span id="spBgOff" style="margin-left:auto;font-size:13px;opacity:.75;text-decoration:underline;padding:4px 8px">↺ Standart</span><span id="spBgX" style="font-size:24px;padding:4px 8px">✕</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">';
    BG.forEach(function (b) {
      var prev = b[0] === "auto" ? "linear-gradient(135deg,#62b2f5 0 50%,#0d1440 50% 100%)" :
        b[0] === "color" ? (ls("spBgColor") ? ls("spBgColor") : "conic-gradient(#f44,#fd4,#4d4,#4df,#44f,#f4f,#f44)") :
        b[0] === "photo" ? (ls("spBgImg") ? "url('" + ls("spBgImg") + "') center/cover no-repeat" : "linear-gradient(135deg,#3a2a8a,#1f62b0)") : b[2];
      h += '<div data-bg="' + b[0] + '" style="cursor:pointer;text-align:center;font-size:12px">' +
        '<div style="height:70px;border-radius:12px;background:' + prev + ';border:3px solid ' + (b[0] === cur ? "#4c8dff" : "rgba(255,255,255,.15)") + ';display:flex;align-items:center;justify-content:center;font-size:24px;position:relative;overflow:hidden">' + (b[0] !== "photo" ? "" : ls("spBgImg")
          ? '<span style="position:absolute;right:5px;bottom:5px;font-size:12px;font-weight:700;background:rgba(0,0,0,.65);border-radius:8px;padding:3px 7px">📷 Almashtirish</span>'
          : '<span style="display:flex;flex-direction:column;align-items:center;gap:2px;font-size:12px;font-weight:700"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/><path d="M18 2v5M15.5 4.5h5"/></svg>Rasm yuklash</span>') + '</div>' +
        '<div style="margin-top:5px;opacity:.9">' + b[1] + '</div></div>';
    });
    ov.innerHTML = h + '</div></div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); }
    ov.onclick = function (e) { if (e.target === ov || e.target.id === "spBgX") close(); };
    ov.querySelector("#spBgOff").onclick = function () { ls("spBg", null); apply(); close(); };
    Array.prototype.forEach.call(ov.querySelectorAll("[data-bg]"), function (el) {
      el.onclick = function () {
        var id = el.getAttribute("data-bg");
        if (id === "color") return pickColor(close);
        if (id === "photo") return pickPhoto(close);
        ls("spBg", id); apply(); close();
      };
    });
  }
  window.spBgPicker = picker; window.spBgOff = function () { if (ls("spBg")) { ls("spBg", null); apply(); } };   // yangi fon tanlansa eski fon o‘chadi
  function boot() {
    if (!document.body) return setTimeout(boot, 50);
    var old = document.getElementById("spBgBtn"); if (old) old.remove();
    // bir marta: avval tanlangan fonlar o‘chiriladi — hammada klassik (mavzu) fon; keyin xohlagan yana tanlay oladi
    try { if (!localStorage.getItem("spBgMig1")) { localStorage.removeItem("spBg"); localStorage.setItem("spBgMig1", "1"); } } catch (e) {}
    apply();
    setInterval(function () { if (resolve()) { if (ls("spBg") === "auto") apply(); else sweep(document.body.classList.contains("nvT")); } else sweep(false); }, 1500);
  }
  boot();
})();

/* ===== turnir o'yinidan keyin turnir oynasiga qaytish ===== */
;(function () {
  function run(wait) {
    if (/[?&]room=|startapp=/.test(location.search)) return;
    var tid; try { tid = sessionStorage.getItem("spOpenT"); if (tid) sessionStorage.removeItem("spOpenT"); } catch (e) {}
    if (!tid) return;
    var k = 0, iv = setInterval(function () {
      if (window.tvOpen && window.__lb) { clearInterval(iv); setTimeout(function () { try { if (!document.getElementById('rcFrameOv') && !document.getElementById('mxOv')) window.tvOpen(tid); } catch (e) {} }, wait); }
      else if (++k > 60) clearInterval(iv);
    }, 250);
  }
  // 🪟 o'yin oynasi yopilganda (qayta yuklanmasdan): turnir oynasi va etyudlar
  window.lbAfterRoom = function () { run(50); try { if (window.lbEtOpen) window.lbEtOpen(); } catch (e) {} };
  run(700);
})();

/* TVTABS — turnir sahifasida 3 ta tab: Juftliklar · Jadval · LIVE (jonli doskalar) */
;(function(){
  if (window.__tvTabs) return; window.__tvTabs = 1;
  function St(){ try { return window.__lb ? window.__lb.S : null; } catch(e){ return null; } }
  function findT(id){ var s = St(); if (!s || !s.tournaments) return null; for (var i = 0; i < s.tournaments.length; i++) if (String(s.tournaments[i].id) === String(id)) return s.tournaments[i]; return null; }
  function me(){ var s = St(); return s && s.me ? String(s.me.uid) : ''; }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(x){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]; }); }
  function g(id){ return document.getElementById(id); }
  function fmtC(ms){ ms = Math.max(0, ms); var s = Math.ceil(ms / 1000), m = Math.floor(s / 60), x = s % 60; return m + ':' + (x < 10 ? '0' : '') + x; }

  var BG = 'var(--spBg2,#1b130d)', CARD = 'var(--spCard,rgba(30,22,16,.82))', DEEP = 'rgba(0,0,0,.3)', BTN = 'rgba(255,255,255,.09)', LINE = 'rgba(255,255,255,.12)', GR = '#81b64c', MU = 'var(--spMute,#b9ab98)';
  var css =
  '#tvTabs{position:sticky;top:0;z-index:3;display:flex;gap:6px;margin:0 -12px 12px;padding:8px 12px;background:' + BG + '}' +
  '#tvTabs button{flex:1;min-width:0;min-height:44px!important;padding:0 6px!important;border-radius:12px!important;background:' + CARD + '!important;color:' + MU + '!important;border:2px solid transparent!important;box-shadow:0 3px 0 #0e0b30!important;font-weight:800;font-size:13px;letter-spacing:.3px;display:flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap}' +
  '#tvTabs button.on{color:#fff!important;border-color:' + GR + '!important;background:' + BTN + '!important}' +
  '#tvTabs button i{font-style:normal;font-size:11px;background:' + DEEP + ';border-radius:999px;padding:2px 7px;color:#fff}' +
  '#tvTabs button.on i{background:' + GR + '}' +
  '#tvTabs .dot{width:8px;height:8px;border-radius:50%;background:#ff4d4d;box-shadow:0 0 0 0 rgba(255,77,77,.7);animation:tvPulse 1.6s infinite}' +
  '@keyframes tvPulse{0%{box-shadow:0 0 0 0 rgba(255,77,77,.7)}70%{box-shadow:0 0 0 7px rgba(255,77,77,0)}100%{box-shadow:0 0 0 0 rgba(255,77,77,0)}}' +
  '#tvBody .tvOldLive{display:none!important}' +
  '#tvBody[data-tab="p"] .tvPaneT,#tvBody[data-tab="p"] .tvPaneL{display:none!important}' +
  '#tvBody[data-tab="t"] .tvPaneP,#tvBody[data-tab="t"] .tvPaneL{display:none!important}' +
  '#tvBody[data-tab="l"] .tvPaneP,#tvBody[data-tab="l"] .tvPaneT{display:none!important}' +
  '.tvPr{display:flex;align-items:center;gap:10px;background:' + DEEP + ';border-radius:12px;padding:8px 10px;margin-bottom:8px}' +
  '.tvPr .no{width:22px;text-align:center;color:' + MU + ';font-weight:700;font-size:13px;flex:none}' +
  '.tvPr .pl{flex:1;min-width:0}' +
  '.tvPr .pn{display:flex;align-items:center;gap:6px;font-size:14px;padding:3px 0;min-width:0}' +
  '.tvPr .pn+.pn{border-top:1px solid ' + BTN + '}' +
  '.tvPr .pn span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.tvPr .pn small{color:' + MU + ';font-size:12px;flex:none}' +
  '.tvPr .pn.me span{color:' + GR + ';font-weight:700}' +
  '.tvPr .w{flex:none;font-size:11px;font-weight:800;background:#f5c542;color:#1a1205;border-radius:6px;padding:1px 6px}' +
  '.tvPr .rs{flex:none;font-size:12px;font-weight:800;border-radius:8px;padding:5px 9px}' +
  '.tvPr .rs.d{background:rgba(245,197,66,.15);color:#f5c542}' +
  '.tvPr button.rs{min-height:0!important;background:' + BTN + '!important;color:#fff!important;border:0!important;box-shadow:0 3px 0 #0e0b30!important}' +
  '.tvPh{color:' + MU + ';font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;margin:4px 2px 8px}' +
  '.tvLg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}' +
  '.tvLc{background:' + DEEP + ';border-radius:12px;padding:6px;cursor:pointer;position:relative}' +
  '.tvLc .ln{display:flex;align-items:center;gap:4px;font-size:12px;padding:3px 2px;min-width:0}' +
  '.tvLc .ln span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.tvLc .ln b{flex:none;font-variant-numeric:tabular-nums;font-size:12px;background:' + BTN + ';border-radius:5px;padding:1px 5px;color:' + MU + '}' +
  '.tvLc .ln b.run{background:#fff;color:#1b130d}' +
  '.tvLc .ln b.low{background:#e04a4a;color:#fff}' +
  '.tvMb{display:grid;grid-template-columns:repeat(8,1fr);aspect-ratio:1;border-radius:6px;overflow:hidden;border:2px solid #302217}' +
  '.tvMb div{position:relative}' +
  '.tvMb .lt{background:#f0d9b5}.tvMb .dk{background:#b58863}.tvMb .dk.hl{background:#c9a23f}' +
  '.tvMb .pc{position:absolute;inset:12%;border-radius:50%}' +
  '.tvMb .pw{background:radial-gradient(circle at 35% 30%,#fff,#d9d9d9);box-shadow:0 1px 1px rgba(0,0,0,.5)}' +
  '.tvMb .pb{background:radial-gradient(circle at 35% 30%,#555,#111);box-shadow:0 1px 1px rgba(0,0,0,.5)}' +
  '.tvMb .kg:after{content:"";position:absolute;inset:28%;border-radius:50%;border:2px solid #f5c542}' +
  '.tvLc .sp{position:absolute;top:8px;right:8px;font-size:10px;font-weight:800;color:#fff;background:#e04a4a;border-radius:5px;padding:1px 5px;opacity:.95}' +
  '.tvLe{color:' + MU + ';font-size:13px;padding:6px 2px}' +
  '.tvFoot{flex-wrap:wrap}' +
  '.tvWrap{overflow-x:auto;-webkit-overflow-scrolling:touch}' +
  '.tvGrid{min-width:100%}' +
  '.tvGrid th.rn{width:28px;text-align:center;font-size:10px}' +
  '.tvGrid td.rc{padding:6px 1px;text-align:center}' +
  '.tvGrid td:nth-child(2){min-width:110px}' +
  '.rbtn{min-width:24px;height:24px;border:0;background:transparent;font-weight:800;font-size:15px;padding:0;cursor:pointer;text-decoration:underline;text-underline-offset:3px}' +
  '.rbtn.rw{color:#2f9e5e}.rbtn.rd{color:#d9a21b}.rbtn.rl{color:#e0533d}' +
  '.tvGrid td.rc{border-left:1px dotted rgba(255,255,255,.14)}.tvGrid td.sc{font-weight:800}' +
  '.rw,.rd,.rl{font-weight:800;font-style:normal}.rw{color:#2f9e5e}.rd{color:#b8891f}.rl{color:#c0392b}' +
  '.rbye{font-style:normal;color:#8aa;font-weight:700}.rz{font-style:normal;opacity:.35}' +
  '.tvProg{height:6px;border-radius:6px;background:rgba(127,127,160,.25);margin:4px 2px 12px;overflow:hidden}' +
  '.tvProg i{display:block;height:100%;background:#4fb477;border-radius:6px;transition:width .4s}' +
  '.tvTb td.nmc{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.avS{display:inline-block;width:22px;height:22px;border-radius:50%;overflow:hidden;vertical-align:middle;margin-right:6px;background:#3a4a6b;color:#fff;font-size:11px;font-weight:700;line-height:22px;text-align:center}' +
  '.avS img{width:100%;height:100%;object-fit:cover;display:block}' +
  '#tvLead{flex:0 0 100%;display:flex;flex-direction:column;align-items:center;padding:6px 8px 8px;background:' + DEEP + ';border-radius:14px;border:1px solid ' + BTN + ';box-sizing:border-box;margin-bottom:2px}' +
  '#tvLead .ldH{font-size:11px;color:#f5c542;font-weight:800;margin-bottom:4px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#tvLead .tvMb{width:min(100%,340px);max-width:100%;margin:0 auto}' +
  '#tvLead .tvLe2{font-size:11px;color:' + MU + ';padding:14px 0}';
  var st = document.createElement('style'); st.id = 'tvTabsCss'; st.textContent = css; document.head.appendChild(st);

  (function(){
    var X = 'html body div#tvP#tvP#tvP ';
    var c =
    X + '.tvSec.tvPaneT{padding:0!important;overflow:hidden!important}' +
    X + '.tvSec.tvPaneT>.tvSh{display:none!important}' +
    X + '.tvProg{height:4px!important;margin:0!important;border-radius:0!important;background:rgba(255,255,255,.08)!important}' +
    X + '.tvProg i{background:#f5b72b!important;border-radius:0!important}' +
    X + '.lzBar{display:flex;align-items:center;padding:6px;background:rgba(0,0,0,.2);border-bottom:1px solid rgba(255,255,255,.1)}' +
    X + '.lzBar .lzI{min-height:0!important;min-width:0!important;width:27px;height:34px;padding:0!important;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;color:inherit!important;display:grid;place-items:center;border-radius:8px!important;flex:none}' +
    X + '.lzBar .lzI:disabled{opacity:.3}' +
    X + '.lzBar .lzPn{font-size:13px;padding:0 3px;white-space:nowrap;opacity:.9}' +
    X + '.lzBar .lzJ{margin:0 0 0 auto!important;min-height:0!important;width:auto!important;padding:9px 10px!important;border:0!important;border-radius:9px!important;background:#3fa34d!important;color:#fff!important;font-weight:800!important;font-size:12px!important;letter-spacing:.03em;display:flex;align-items:center;gap:6px;box-shadow:none!important;white-space:nowrap;flex:none}' +
    X + '.lzBar .lzJ.lv{background:rgba(255,255,255,.14)!important}' +
    X + '.lzBar .lzSh{margin-left:2px!important}' +
    '@media (max-width:379px){' + X + '.lzBar [data-pg="first"],' + X + '.lzBar [data-pg="last"]{display:none!important}}' +
    X + '.lzT{width:100%;border-collapse:collapse;table-layout:auto;font-size:14px}' +
    X + '.lzT th{font-size:10px!important;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:5px 0!important;text-align:center!important;border:0!important;background:rgba(0,0,0,.2)!important;opacity:1}' +
    X + '.lzT th.nmh{text-align:left!important;padding-left:2px!important}' +
    X + '.lzT th.sch{text-align:right!important;padding-right:4px!important}' +
    X + '.lzT th.sbh{text-align:right!important;padding-right:10px!important}' +
    X + '.lzT td{height:44px;padding:0!important;border:0!important;vertical-align:middle;background:transparent!important}' +
    X + '.lzT tr:nth-child(odd) td{background:rgba(255,255,255,.04)!important}' +
    X + '.lzT tr.me td{background:rgba(245,183,43,.14)!important}' +
    X + '.lzT tr.me td.lzRk{box-shadow:inset 3px 0 0 #f5b72b}' +
    X + '.lzT td.lzRk{width:28px;min-width:28px;text-align:center;font-size:13px;opacity:.75}' +
    X + '.lzT td.nmc{width:99%;max-width:0;min-width:0}' +
    X + '.lzT .nw{min-width:84px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    X + '.lzT .el{font-style:italic;font-size:11px;opacity:.6;margin-left:5px}' +
    X + '.lzT td.rc,' + X + '.lzT th.rn{width:22px;min-width:22px;text-align:center}' +
    X + '.lzT td.rc{border-left:1px dotted rgba(255,255,255,.16)!important}' +
    X + '.lzT td.rc i{font-style:normal;font-weight:800}' +
    X + '.lzT .rbtn{min-height:0!important;min-width:0!important;width:100%;height:44px;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;padding:0!important;font-weight:800!important;font-size:14px!important;text-decoration:none!important;border-radius:0!important;display:block}' +
    X + '.lzT .rw{color:#57c26a!important}' + X + '.lzT .rd{color:#e5a93a!important}' + X + '.lzT .rl{color:#ee6a5a!important}' + X + '.lzT .rg{color:#5aa9ff!important}' +
    X + '.lzT td.rc i.rm{opacity:.45;font-weight:600}' +
    X + '.lzT td.sc{width:46px;min-width:46px;white-space:nowrap;text-align:right;font-weight:800;font-size:15px;padding-right:6px!important;color:inherit!important}' +
    X + '.lzT td.sbc{width:36px;min-width:36px;text-align:right;font-size:13px;opacity:.7;padding-right:10px!important}' +
    X + '.lzT.lzMany .el{display:inline!important}' + X + '.lzT.lzMany td.sbc,' + X + '.lzT.lzMany th.sbh{display:table-cell!important}' +
    X + '.lzT td.rc,' + X + '.lzT th.rn{width:30px;min-width:30px}' + X + '.lzT .nmc,' + X + '.lzT .nmh{position:sticky;left:27px;z-index:2;background:var(--spCard,#242547)!important;min-width:110px}' + X + '.lzT .lzRk,' + X + '.lzT th:first-child{position:sticky;left:0;z-index:3;background:var(--spCard,#242547)!important;width:27px;min-width:27px}' + X + '.lzT .rbtn{height:auto!important;min-height:34px!important;line-height:1.15!important}' + X + '.tvWrap{overflow-x:auto!important}' +
    X + '.lzT.lzMany td.sc{padding-right:10px!important;width:48px;min-width:48px}' + X + '.lzT.lzMany th.sch{padding-right:10px!important}' +
    X + '.lzT.lzMany .nw{min-width:78px}' +
    X + '.lzPs{display:inline-block;width:9px;height:11px;border-left:3px solid currentColor;border-right:3px solid currentColor;vertical-align:middle}' +
    X + '#tvLead{display:block!important;margin:10px 0 0!important;padding:8px 10px 12px!important;background:rgba(0,0,0,.3)!important;border:0!important;border-radius:12px!important;box-sizing:border-box}' +
    X + '#tvLead .lzCap{font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;opacity:.6;padding:2px 2px 4px}' +
    X + '#tvLead .lzNo{font-size:12px;opacity:.6;padding:8px 2px 4px}' +
    X + '#tvLead .lzPl{display:flex;align-items:center;gap:8px;padding:5px 2px;font-size:14px;min-width:0}' +
    X + '#tvLead .lzPl .lzR{font-weight:800;color:#f5b72b;flex:none}' +
    X + '#tvLead .lzPl .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    X + '#tvLead .lzPl .el{font-style:italic;font-size:12px;opacity:.6;flex:none}' +
    X + '#tvLead .lzPl b{margin-left:auto;flex:none;font-variant-numeric:tabular-nums;font-size:15px;font-weight:700;background:rgba(255,255,255,.12);color:inherit;padding:2px 8px;border-radius:6px}' +
    X + '#tvLead .lzPl b.run{background:#3fa34d;color:#fff}' + X + '#tvLead .lzPl b.low{background:#e04a4a;color:#fff}' +
    X + '#tvLead .lzBd{cursor:pointer}' +
    X + '#tvLead .tvLd{display:grid;grid-template-columns:repeat(8,1fr);width:100%;max-width:420px;margin:4px auto;border:4px solid #7a4016;border-radius:4px;box-sizing:border-box}' +
    X + '#tvLead .tvMb{width:100%!important;max-width:420px;margin:0 auto;border:0!important;border-radius:6px}' +
    X + '#tvLead .tvMb .lt{background:#cbb9ee}' + X + '#tvLead .tvMb .dk{background:#6d55b8}' + X + '#tvLead .tvMb .dk.hl{background:#9a8f4a}' +
    X + '.tvFoot button{font-size:14px!important;min-height:46px!important;padding:0 6px!important}' +
    // --- sarlavha: chat tugmasi tabga ko'chdi, qo'ng'iroq qo'shildi ---
    X + '#tvRef{display:none!important}' +
    X + '#tvBell{display:grid;place-items:center}' + X + '#tvBell.on{color:#f5b72b!important}' + X + '#tvBell.on svg{fill:#f5b72b}' +
    // --- tablar: bitta qatorli ixcham boshqaruv ---
    X + '#tvTabs{gap:4px!important;padding:4px!important;margin:10px 0 12px!important;background:rgba(0,0,0,.28)!important;border-radius:14px!important}' +
    X + '#tvTabs button{flex:1 1 0!important;min-width:0!important;min-height:36px!important;height:36px!important;padding:0 2px!important;margin:0!important;border:0!important;border-radius:10px!important;background:transparent!important;box-shadow:none!important;transform:none!important;opacity:1!important;color:rgba(255,255,255,.62)!important;font-size:13px!important;font-weight:600!important;white-space:nowrap;display:flex!important;align-items:center;justify-content:center;gap:4px}' +
    X + '#tvTabs button.on{background:rgba(255,255,255,.17)!important;color:#fff!important;box-shadow:0 2px 8px rgba(0,0,0,.3)!important}' +
    X + '#tvTabs button i{font-style:normal;min-width:17px;height:17px;line-height:17px;padding:0 4px!important;border-radius:9px!important;background:rgba(255,255,255,.16)!important;color:#fff!important;font-size:10.5px!important;font-weight:700}' +
    X + '#tvTabs button[data-tab="l"] i{background:#3fa34d!important}' + X + '#tvTabs button[data-tab="c"] i{background:#e0533d!important}' +
    X + '#tvTabs .dot{display:none!important}' +
    X + '.avS{display:inline-grid;place-items:center;border-radius:50%;overflow:hidden;flex:none;vertical-align:middle}' + X + '.avS img{width:100%;height:100%;object-fit:cover;display:block}' +
    X + '.rw{color:#57c26a!important}' + X + '.rd{color:#e5a93a!important}' + X + '.rl{color:#ee6a5a!important}' +
    X + '.lzCap2{font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;opacity:.7}' +
    // --- raqib / vaqt paneli ---
    X + '.lzBan{margin:10px 10px 4px;border-radius:14px;padding:11px 13px;background:linear-gradient(135deg,rgba(129,182,76,.55),rgba(74,112,38,.8))}' +
    X + '.lzBan .bw{display:flex;align-items:center;gap:10px}' + X + '.lzBan .lzCap2+.bw{margin-top:8px}' +
    X + '.lzBan .tx{min-width:0;flex:1}' + X + '.lzBan .tx b{display:block;font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' + X + '.lzBan small{font-size:12px;opacity:.85}' +
    X + '.lzBan .cd{font-size:24px;font-weight:800;font-variant-numeric:tabular-nums;flex:none}' +
    X + '.lzBan .go{flex:none;min-height:0!important;width:auto!important;margin:0!important;padding:10px 12px!important;border:0!important;border-radius:10px!important;background:#3fa34d!important;color:#fff!important;font-size:13px!important;font-weight:800!important;box-shadow:none!important;white-space:nowrap}' +
    // --- shohsupa ---
    X + '.lzPod{display:flex;align-items:flex-end;gap:8px;padding:12px 10px 0}' +
    X + '.lzPod .pd{flex:1;min-width:0;text-align:center;cursor:pointer}' +
    X + '.lzPod .nm{font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:5px}' + X + '.lzPod small{font-size:11px;opacity:.7}' +
    X + '.lzPod .st{margin-top:7px;border-radius:10px 10px 0 0;padding-top:7px;font-weight:800;font-size:18px;line-height:1.1}' + X + '.lzPod .st span{display:block;font-size:10px;font-weight:700;opacity:.75}' +
    X + '.lzPod .pd1 .st{height:70px;background:linear-gradient(#f5b72b,#b98312);color:#221700}' + X + '.lzPod .pd2 .st{height:54px;background:linear-gradient(#aab4c4,#6f7a8c);color:#10141c}' + X + '.lzPod .pd3 .st{height:42px;background:linear-gradient(#cd8a52,#8a5429);color:#1d0f04}' +
    X + '.lzT tr[data-tv]{cursor:pointer}' + X + '.lzFireSlot{display:inline-block;width:12px;margin-left:2px;text-align:center;vertical-align:baseline}.lzFl{margin-left:0;vertical-align:-1px}' +
    X + '.lzT td.dl{font-size:12px;font-weight:700;opacity:1}' +
    // --- sizning o'rningiz ---
    X + '#tvMeBar{position:sticky;bottom:8px;z-index:3;margin-top:10px}' +
    X + '.lzMe{display:flex;align-items:center;gap:10px;padding:9px 14px;border-radius:14px;background:rgba(30,22,16,.9);border:1px solid rgba(245,183,43,.55);box-shadow:0 6px 18px rgba(0,0,0,.4);cursor:pointer}' +
    X + '.lzMe .big{font-size:20px;font-weight:800}' + X + '.lzMe .mu{opacity:.65}' + X + '.lzMe .sp{margin-left:auto;text-align:right;font-size:12px;opacity:.95}' + X + '.lzMe .sp b{font-size:15px}' + X + '.lzMe .sp i{font-style:normal;font-weight:700}' +
    // --- chat ---
    X + '#tvChatSheet #tvMsgs{gap:10px!important;padding:4px 2px 8px!important}' +
    X + '.cpin{display:flex;align-items:center;gap:8px;margin:0 0 8px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.09);font-size:12.5px}' + X + '.cpin span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' + X + '.cpin b{color:#f5b72b}' +
    X + '.cx{flex:none;min-height:0!important;width:26px!important;height:26px;padding:0!important;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;color:inherit!important;opacity:.7;display:grid;place-items:center}' +
    X + '.cm{display:flex;gap:8px;align-items:flex-end;max-width:100%}' + X + '.cm.me{flex-direction:row-reverse}' +
    X + '.cb{position:relative;min-width:0;max-width:78%;background:rgba(255,255,255,.09);border-radius:16px 16px 16px 4px;padding:7px 11px 8px;font-size:14px;word-wrap:break-word;overflow-wrap:anywhere;cursor:pointer}' +
    X + '.cm.me .cb{background:rgba(124,92,255,.42);border-radius:16px 16px 4px 16px}' + X + '.cm.sel .cb{box-shadow:0 0 0 2px rgba(255,255,255,.35)}' +
    X + '.ch{display:flex;align-items:baseline;gap:6px;font-size:12.5px;margin-bottom:1px}' + X + '.ch b{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}' +
    X + '.crl{flex:none;font-size:9px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;background:#f5b72b;color:#1a1500;border-radius:5px;padding:1px 5px}' +
    X + '.ctm{margin-left:auto;flex:none;font-size:10.5px;opacity:.6;padding-left:8px}' +
    X + '.cq{border-left:3px solid #7c5cff;background:rgba(124,92,255,.2);border-radius:6px;padding:4px 8px;margin:3px 0 5px;font-size:12px}' + X + '.cq b{display:block;color:#b9a8ff;font-size:11.5px}' + X + '.cq span{display:block;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    X + '.cmen{color:#ffc46b;font-weight:700}' + X + '.cmen.me{background:rgba(255,196,107,.22);border-radius:4px;padding:0 3px}' +
    X + '.crx{display:flex;gap:5px;margin-top:6px;flex-wrap:wrap}' + X + '.rxc{display:inline-flex;align-items:center;gap:4px;background:rgba(255,255,255,.12);border-radius:10px;padding:2px 7px;font-size:11.5px;font-weight:700}' + X + '.rxc.on{background:rgba(90,169,255,.28);box-shadow:inset 0 0 0 1px #5aa9ff}' +
    X + '.cact{position:absolute;right:6px;top:-30px;z-index:2;display:flex;gap:2px;background:#0f0c33;border:1px solid rgba(255,255,255,.25);border-radius:12px;padding:3px 5px;box-shadow:0 6px 16px rgba(0,0,0,.5)}' + X + '.cm:first-child .cact{top:auto;bottom:-30px}' +
    X + '.cact button{min-height:0!important;width:32px!important;height:28px;padding:0!important;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;color:#cfcaff!important;display:grid;place-items:center}' +
    X + '.csys{text-align:center;margin:2px 0}' + X + '.csys>span{display:inline-block;background:rgba(0,0,0,.25);border-radius:12px;padding:4px 12px;font-size:11.5px;opacity:.85}' +
    X + '.cres{display:inline-flex;align-items:center;gap:8px;max-width:100%;background:rgba(0,0,0,.25);border-radius:14px;padding:7px 12px;font-size:13px}' + X + '.cres b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:90px}' + X + '.cres .sc{font-weight:800;font-size:15px;flex:none}' + X + '.cres i{font-style:normal}' +
    X + '.crp{display:flex;align-items:center;gap:8px;padding:8px 2px 2px;font-size:12px}' + X + '.crp .ln{flex:1;min-width:0;border-left:3px solid #7c5cff;padding-left:8px}' + X + '.crp b{display:block;color:#b9a8ff}' + X + '.crp span{display:block;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    X + '.tvIn{align-items:center}' + X + '.tvIn input{border-radius:22px!important;padding:11px 14px!important;background:rgba(255,255,255,.09)!important;border:0!important;color:inherit!important;font-size:14px}' +
    X + '.tvIn #tvSend{width:42px!important;height:42px!important;min-height:0!important;padding:0!important;border-radius:50%!important;background:#3fa34d!important;color:#fff!important;border:0!important;box-shadow:none!important;display:grid;place-items:center;flex:none}' +
    // --- o'yinchi kartasi ---
    X + '#tvPlOv{position:absolute;inset:0;z-index:8;background:rgba(6,4,28,.72);display:flex;align-items:flex-end}' +
    X + '.plS{width:100%;max-height:86%;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#1c1856;border-radius:22px 22px 0 0;padding:10px 16px calc(16px + env(safe-area-inset-bottom,0px));box-shadow:0 -10px 40px rgba(0,0,0,.5);box-sizing:border-box}' +
    X + '.plS .grab{width:40px;height:4px;border-radius:2px;background:rgba(255,255,255,.25);margin:0 auto 12px}' +
    X + '.plTop{display:flex;align-items:center;gap:14px}' + X + '.plTop .nm{min-width:0;flex:1}' + X + '.plTop h2{margin:0;font-size:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' + X + '.plTop p{margin:2px 0 0;font-size:13px;opacity:.8}' + X + '.plTop p i{font-style:normal;font-weight:700}' +
    X + '.plTop .pl{flex:none;text-align:center;background:rgba(255,255,255,.08);border-radius:14px;padding:8px 14px}' + X + '.plTop .pl b{display:block;font-size:22px;color:#f5b72b;line-height:1}' + X + '.plTop .pl span{font-size:10px;font-weight:700;letter-spacing:.05em;opacity:.7}' +
    X + '.plSt{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0 12px}' + X + '.plSt div{background:rgba(255,255,255,.07);border-radius:12px;padding:9px 4px;text-align:center}' + X + '.plSt b{display:block;font-size:17px}' + X + '.plSt span{font-size:10.5px;opacity:.7}' +
    X + '.plWl{display:flex;height:6px;border-radius:3px;overflow:hidden;margin-bottom:8px}' + X + '.plWl i{display:block}' +
    X + '.plTb{font-size:11.5px;opacity:.65;margin-bottom:12px}' + X + '.plNo{font-size:13px;opacity:.7;padding:6px 0 4px}' +
    X + '.plG{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid rgba(255,255,255,.08)}' + X + '.plG .t{width:18px;flex:none;text-align:center;font-size:12px;opacity:.6}' +
    X + '.plG .o{flex:1;min-width:0}' + X + '.plG .o b{font-weight:600}' + X + '.plG .o i{font-size:11px;opacity:.6;margin-left:5px;font-style:italic}' + X + '.plG .o small{display:block;font-size:11px;opacity:.6}' +
    X + '.plG .rs{flex:none;width:28px;height:26px;border-radius:8px;display:grid;place-items:center;font-weight:800;background:rgba(255,255,255,.08)}' + X + '.plG .rs.rm{opacity:.7;font-size:12px}' +
    X + '.plG .e{flex:none;width:30px;height:30px;min-height:0!important;padding:0!important;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;color:inherit!important;opacity:.75;display:grid;place-items:center}' +
    X + '.plBt{display:flex;gap:10px;margin-top:14px}' + X + '.plBt button{flex:1;min-height:46px!important;margin:0!important;border:0!important;border-radius:14px!important;font-size:14px!important;font-weight:700!important;box-shadow:none!important;color:#fff!important}' + X + '.plBt .b1{background:#3fa34d!important}' + X + '.plBt .b2{background:rgba(255,255,255,.12)!important}';
    var e = document.createElement('style'); e.id = 'tvLzCss'; e.textContent = c; document.head.appendChild(e);
  })();

  var tab = null, tabFor = null, lastP = '', lastL = '', pairRound = 0;
  function key(){ return 'tvTab_' + window.__tvCur; }

  function setup(){
    var body = g('tvBody'), info = g('tvInfo'), tb = g('tvTable'), lv = g('tvLive'), pod = g('tvPod');
    if (!body || !info || !tb) return false;
    if (g('tvTabs')) return true;
    var bar = document.createElement('div'); bar.id = 'tvTabs';
    bar.innerHTML = '<button data-tab="p">Juftliklar <i id="tvTabPn">0</i></button><button data-tab="t">Jadval</button><button data-tab="l"><span class="dot" id="tvTabDot"></span>Jonli <i id="tvTabLn">0</i></button>';
    info.parentNode.insertBefore(bar, info.nextSibling);
    var ps = document.createElement('div'); ps.className = 'tvSec tvPaneP'; ps.innerHTML = '<div id="tvPairs"></div>';
    var ls = document.createElement('div'); ls.className = 'tvSec tvPaneL'; ls.innerHTML = '<div id="tvLiveB"></div>';
    bar.parentNode.insertBefore(ls, bar.nextSibling);
    bar.parentNode.insertBefore(ps, bar.nextSibling);
    tb.closest('.tvSec').classList.add('tvPaneT');
    if (pod) pod.classList.add('tvPaneT');
    if (lv && lv.closest('.tvSec')) lv.closest('.tvSec').classList.add('tvOldLive');
    bar.addEventListener('click', function(e){
      var b = e.target.closest('[data-tab]'); if (!b) return;
      if (b.getAttribute('data-tab') === 'c') { var cb = g('tvChatBtn'); if (cb) cb.click(); return; }   // Chat — pastdan ochiladigan oyna
      setTab(b.getAttribute('data-tab'), true);
    });
    var P = g('tvP');
    g('tvPairs').addEventListener('click',function(e){var b=e.target.closest('[data-rd]');if(b){pairRound=Number(b.getAttribute('data-rd'))||0;var t=findT(window.__tvCur);if(t)renderPairs(t);}});
    P.addEventListener('click', function(e){
      var c = e.target.closest('.swB[data-room]'); if (!c || e.target.closest('[data-tv]')) return;
      var w = document.createElement('button'); w.setAttribute('data-tv', 'watch'); w.setAttribute('data-room', c.getAttribute('data-room')); w.style.display = 'none';
      c.appendChild(w); w.click(); c.removeChild(w);
    });
    return true;
  }

  function setTab(k, save){
    tab = k;
    var body = g('tvBody'); if (body) body.setAttribute('data-tab', k);
    var bs = document.querySelectorAll('#tvTabs [data-tab]');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-tab') === k);
    if (save) { try { sessionStorage.setItem(key(), k); } catch(e){} }
    if (k === 'l' || k === 'p') peek();
  }

  function mixLabel(b) {
    return ({ mm: 'Xotira', ug: 'Ugolki', go: 'Go 9×9', gomoku: 'Gomoku', chess: 'Shaxmat', pod: 'Poddavki' })[b.g] || '';
  }
  function mixCard(b) {
    return '<button type="button" class="rs" data-tv="watch" data-room="' + esc(b.roomId) + '">' + esc(mixLabel(b)) + ' · Kuzatish</button>';
  }
  function liveBoards(t){ return (t.boards || []).filter(function(b){ return !b.done; }); }

  function renderPairs(t){
    var pm = {}, ps = t.players || [], u = me();
    ps.forEach(function(p){ pm[String(p.uid)] = p; });
    // bitta o'yinchi qatori: rasm, dona rangi, ism, reyting, ochko; o'ngda jonli soat yoki shu o'yindagi ochko
    function line(uid, name, dot, right){
      var p = pm[String(uid)] || {}, sub = (p.elo ? p.elo + ' · ' : '') + (p.score || 0) + ' ochko';
      return '<div class="swL' + (String(uid) === u ? ' me' : '') + '">' + av(uid, name) + (dot ? '<i class="' + dot + '"></i>' : '') + '<div><b>' + esc(name) + '</b><small>' + sub + '</small></div>' + (right || '') + '</div>';
    }
    function row(no, b, live, rd){
      var inv = b.g === 'go' || b.g === 'gomoku', mx = mixLabel(b);
      function pts(uid, col){
        if (live) return mx ? '' : clk(b.roomId, col);
        var z = rd && ((pm[String(uid)] || {}).grid || []).find(function(x){ return Number(x.rd) === rd; });
        var n = z ? Number(z.pts) || 0 : ar ? null : b.noShow === 'both' ? 0 : b.winner === col ? 2 : b.winner === 'white' || b.winner === 'black' ? 0 : 1;
        return n == null ? (b.winner === col ? '<em class="swC w">✓</em>' : '') : '<em class="swC ' + (n >= 2 ? 'w' : n >= 1 ? 'd' : 'l') + '">' + n + '</em>';
      }
      var st = live ? '<b class="on">' + esc(mx || 'O‘ynalmoqda') + '</b>' : '<span>' + (b.noShow ? (b.noShow === 'both' ? 'Ikkalasi kelmadi' : 'Texnik g‘alaba') : 'Tugadi') + '</span>';
      var bt = live ? '<button type="button" class="swW" data-tv="watch" data-room="' + esc(b.roomId) + '">Kuzatish</button>'
        : rd && b.roomId && !b.noShow ? '<button type="button" class="swW p" data-tv="game" data-uid="' + esc(b.white) + '" data-rid="' + esc(b.roomId) + '" data-round="' + rd + '">Takrorlash</button>' : '';
      return '<div class="swA' + (live ? ' lv' : '') + '"><div class="swH"><span>' + no + '-doska</span>' + st + '</div>' +
        line(b.white, b.whiteName, inv ? 'b' : 'w', pts(b.white, 'white')) + line(b.black, b.blackName, inv ? 'w' : 'b', pts(b.black, 'black')) + bt + '</div>';
    }
    function rest(uid, name){ return '<div class="swA"><div class="swH"><span>O‘yinsiz tur</span></div>' + line(uid, name) + '</div>'; }
    var h = '', bs = t.boards || [], ar = t.type === 'arena';
    if (ar) {
      var lv = liveBoards(t), hs = (t.hist || []).slice().reverse();
      if (lv.length) { h += '<div class="tvPh">🔴 Hozir o‘ynalmoqda</div>'; lv.forEach(function(b, i){ h += row(i + 1, b, true); }); }
      if (hs.length) { h += '<div class="tvPh">🏁 Tugagan o‘yinlar</div>'; hs.forEach(function(b, i){ h += row(i + 1, b, false); }); }
    } else {
      var maxR=Math.max(0,Number(t.round)||0,...ps.flatMap(function(p){return (p.grid||[]).map(function(x){return Number(x.rd)||0;});}));
      var rd=Math.min(maxR,pairRound||maxR), nPairs=0;
      if(maxR){
        h='<div class="swRd">'+Array.from({length:maxR},function(_,i){var z=i+1;return '<button type="button" data-rd="'+z+'"'+(z===rd?' class="on"':'')+'>'+z+'-tur</button>';}).join('')+'</div>';
        var seen=new Set(), byRoom=new Set();
        if(rd===Number(t.round)){
          bs.forEach(function(b,i){h+=row(b.board||i+1,b,!b.done,rd);nPairs++;if(b.roomId)byRoom.add(String(b.roomId));seen.add(String(b.white));seen.add(String(b.black));});
          if(t.bye){var bp=pm[String(t.bye)];seen.add(String(t.bye));h+=rest(t.bye,bp?bp.name:'?');}
        }
        ps.forEach(function(p){var x=(p.grid||[]).find(function(z){return Number(z.rd)===rd;});if(!x||seen.has(String(p.uid)))return;
          if(x.bye){seen.add(String(p.uid));h+=rest(p.uid,p.name);return;}
          var opp=pm[String(x.opp)];if(!opp||!x.rid||byRoom.has(String(x.rid)))return;
          var y=(opp.grid||[]).find(function(z){return Number(z.rd)===rd&&String(z.rid)===String(x.rid);});
          var w=x.col==='b'?opp:p,b=x.col==='b'?p:opp,wp=x.col==='b'?y:x,bp=x.col==='b'?x:y;
          var winner=wp&&bp?(Number(wp.pts)>Number(bp.pts)?'white':Number(wp.pts)<Number(bp.pts)?'black':'draw'):null;
          seen.add(String(p.uid));seen.add(String(opp.uid));byRoom.add(String(x.rid));
          h+=row(++nPairs,{white:w.uid,black:b.uid,whiteName:w.name,blackName:b.name,roomId:x.rid,done:true,winner:winner},false,rd);
        });
        if(!nPairs&&!t.bye)h+='<div class="tvLe">Bu turda saqlangan juftliklar yo‘q.</div>';
      }
    }
    if (!h) h = '<div class="tvLe">' + (t.status === 'reg' ? 'Juftliklar turnir boshlangach shu yerda chiqadi' : t.status === 'finished' ? 'Turnir tugagan' : 'Juftlash kutilmoqda…') + '</div>';
    var oldR = g('tvPairs').querySelector('.swRd'), sx = oldR ? oldR.scrollLeft : -1;
    g('tvPairs').innerHTML = h;
    var nr = g('tvPairs').querySelector('.swRd'); if (nr) nr.scrollLeft = sx >= 0 ? sx : 9999;
    var n = ar ? liveBoards(t).length + (t.hist || []).length : (nPairs||0);
    g('tvTabPn').textContent = n;
  }

  // ---------- LIVE: jonli doskalar ----------
  var ws = null, peekData = {}, peekAt = 0, boardCache = {}, gameCache = {};
  function conn(){
    if (ws) return;
    try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host); } catch(e){ ws = null; return; }
    ws.onopen = function(){ peek(); if (window.__gameWait) askRoom(window.__gameWait); };
    ws.onmessage = function(ev){
      var m; try { m = JSON.parse(ev.data); } catch(e){ return; }
      if (!m || m.type !== 'roomPeek') return;
      var gs = m.games || [], gw = window.__gameWait;
      if (gw) {
        var hit = null; gs.forEach(function(x){ if (String(x.id) === String(gw)) hit = x; });
        var tt = findT(window.__tvCur), isLive = !!tt && liveBoards(tt).some(function(b){ return String(b.roomId) === String(gw); });
        if (hit) { gameCache[gw] = hit; window.__gameWait = ''; var _gb = document.getElementById('tvGameB'); if (_gb) _gb.innerHTML = miniBoard(hit); }
        if (!isLive && (hit ? gs.length === 1 : !gs.length)) return;   // bu faqat bitta o'yin so'rovining javobi
      }
      peekAt = Date.now(); peekData = {};
      gs.forEach(function(x){ peekData[x.id] = x; });
      renderLive(); tickClocks();
    };
    ws.onclose = function(){ ws = null; };
  }
  function drop(){ try { if (ws) ws.close(); } catch(e){} ws = null; }
  function peek(){
    var t = findT(window.__tvCur); if (!t) return;
    var ids = liveBoards(t).filter(function(b){ return !mixLabel(b); }).map(function(b){ return b.roomId; });
    if (!ids.length) { peekData = {}; return; }
    if (!ws) return conn();
    if (ws.readyState === 1) { try { ws.send(JSON.stringify({ type: 'roomPeek', ids: ids })); } catch(e){} }
  }

  function boardOf(x){
    var ck = x.id + ':' + x.moves.length;
    if (boardCache[x.id] && boardCache[x.id].k === ck) return boardCache[x.id].b;
    if (typeof window.initialBoard !== 'function' || typeof window.applyStep !== 'function') return null;
    var b = window.initialBoard();
    if (x.opening && x.opening.id === 'chk') b.chk = 1;
    if (x.opening && x.opening.board) {
      var k = 0;
      for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
        if ((r + c) % 2 !== 1) { b[r][c] = 0; continue; }
        var ch = x.opening.board.charAt(k++);
        b[r][c] = ch === 'w' ? 1 : ch === 'b' ? 2 : ch === 'W' ? 3 : ch === 'B' ? 4 : 0;
      }
    }
    try { for (var i = 0; i < x.moves.length; i++) b = window.applyStep(b, x.moves[i]); } catch(e){}
    boardCache[x.id] = { k: ck, b: b };
    return b;
  }

  function miniBoard(x){
    var b = boardOf(x); if (!b) return '<div class="tvMb"></div>';
    var lm = x.moves.length ? x.moves[x.moves.length - 1] : null, h = '<div class="tvMb">';
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var dk = (r + c) % 2 === 1, p = b[r][c];
      var hl = lm && ((lm.from && lm.from.r === r && lm.from.c === c) || (lm.to && lm.to.r === r && lm.to.c === c));
      h += '<div class="' + (dk ? 'dk' : 'lt') + (hl ? ' hl' : '') + '">' +
        (p ? '<i class="pc ' + (p === 1 || p === 3 ? 'pw' : 'pb') + (p >= 3 ? ' kg' : '') + '"></i>' : '') + '</div>';
    }
    return h + '</div>';
  }

  function clkIn(id, col){
    var x = peekData[id]; if (!x || !x.clock) return ['', '–:–'];
    var ms = x.clock[col], run = x.running && x.turn === col && !x.finished;
    if (run) ms -= Date.now() - peekAt;
    return [run ? (ms < 10000 ? 'low' : 'run') : '', fmtC(ms)];
  }
  function clk(id, col){ var c = clkIn(id, col); return '<em class="swX ' + c[0] + '" data-ck="' + esc(id) + '" data-col="' + col + '">' + c[1] + '</em>'; }
  function tickClocks(){   // faqat soat yozuvlari yangilanadi, doskalar qayta chizilmaydi
    var P = g('tvP'), L = P ? P.querySelectorAll('[data-ck]') : [];
    for (var i = 0; i < L.length; i++) { var c = clkIn(L[i].getAttribute('data-ck'), L[i].getAttribute('data-col')); if (L[i].textContent !== c[1]) L[i].textContent = c[1]; if (L[i].className !== 'swX ' + c[0]) L[i].className = 'swX ' + c[0]; }
  }
  function av(uid, name){
    var n = String(name || '?').replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?';
    return '<span class="swV">' + (/^\d+$/.test(String(uid)) ? '<img src="/api/av/' + encodeURIComponent(uid) + '" alt="" onerror="this.parentNode.textContent=\'' + n + '\'">' : esc(n)) + '</span>';
  }

  // lider o‘yini: eng ko‘p ochkoli o‘yinchining jonli doskasi (topilmasa birinchi o‘yin)
  function leaderBoard(t, lv){
    var ps = (t.players || []).slice().sort(function(a, b){ return (b.score || 0) - (a.score || 0); });
    for (var i = 0; i < ps.length; i++) for (var j = 0; j < lv.length; j++)
      if (String(lv[j].black) === String(ps[i].uid) || String(lv[j].white) === String(ps[i].uid)) return lv[j];
    return lv[0] || null;
  }
  // 🎯 tugagan/jonli o'yinni ochish: raqam bosilganda doska oynada chiqadi
  function askRoom(rid){ if (!ws) return conn(); if (ws.readyState === 1) { try { ws.send(JSON.stringify({ type: 'roomPeek', ids: [rid] })); } catch (e) {} } }
  function showGame(rid){
    var old = document.getElementById('tvGameOv'); if (old) old.remove();
    var x = gameCache[rid] || peekData[rid];
    var ov = document.createElement('div'); ov.id = 'tvGameOv';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box';
    ov.innerHTML = '<div style="background:' + DEEP + ';border-radius:16px;padding:12px;width:min(100%,380px);box-sizing:border-box"><div class="ldH" style="text-align:center;margin-bottom:8px">O‘yin</div><div id="tvGameB">' + (x ? miniBoard(x) : '<div class="tvLe2" style="text-align:center">Yuklanmoqda…</div>') + '</div><button id="tvGameX" style="margin-top:10px;width:100%;min-height:42px;border-radius:12px;border:0;background:' + BTN + ';color:#fff;font-weight:700">Yopish</button></div>';
    document.body.appendChild(ov);
    ov.onclick = function(ev){ if (ev.target === ov) { window.__gameWait = ''; ov.remove(); } };
    document.getElementById('tvGameX').onclick = function(){ window.__gameWait = ''; ov.remove(); };
    if (!x) {
      window.__gameWait = String(rid); askRoom(rid);
      setTimeout(function(){ var gb = document.getElementById('tvGameB'); if (window.__gameWait === String(rid)) window.__gameWait = ''; if (gb && !gameCache[rid] && !peekData[rid] && /Yuklanmoqda/.test(gb.textContent)) gb.innerHTML = '<div class="tvLe2" style="text-align:center">O‘yin ma’lumoti topilmadi. Server yangilangan bo‘lishi mumkin, o‘yin muddati ham o‘tgan bo‘lishi mumkin.</div>'; }, 4000);
    }
  }
  window.__tvShowGame = showGame;
  function renderLive(){
    var t = findT(window.__tvCur), box = g('tvLiveB'); if (!t || !box) return;
    var lv = liveBoards(t);
    g('tvTabLn').textContent = lv.length;
    g('tvTabDot').style.display = lv.length ? '' : 'none';
    var sig = JSON.stringify([lv.map(function(b){ return b.roomId; }), (t.players || []).map(function(p){ return p.uid; }), Object.keys(peekData).map(function(k){ var x = peekData[k]; return [k, x.moves.length, x.finished, x.spectators]; })]);
    if (sig === lastL) return;
    lastL = sig;
    if (!lv.length) {
      box.innerHTML = '<div class="tvLe">' + (t.status === 'running' ? 'Hozir jonli o‘yin yo‘q, juftlash kutilmoqda…' : t.status === 'finished' ? 'Turnir tugagan' : 'Jonli o‘yinlar turnir boshlangach shu yerda chiqadi') + '</div>';
      return;
    }
    var EYE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
    var pm = {}; (t.players || []).forEach(function(p, i){ pm[String(p.uid)] = { r: i + 1, elo: p.elo }; });
    function side(b, col, mx){
      var uid = b[col], nm = b[col + 'Name'], p = pm[String(uid)] || {};
      return '<div class="swL">' + av(uid, nm) + '<div><b>' + esc(nm) + '</b><small>' + (p.r ? '#' + p.r + (p.elo ? ' · ' : '') : '') + (p.elo || '') + '</small></div>' + (mx ? '' : clk(b.roomId, col)) + '</div>';
    }
    function card(b, big){
      var mx = mixLabel(b), x = peekData[b.roomId];
      return '<div class="swB' + (big ? ' big' : '') + '"' + (mx ? '' : ' data-room="' + esc(b.roomId) + '"') + '><div class="swH"><span>' + (big ? 'Yetakchi o‘yini · ' : '') + (b.board ? b.board + '-doska' : '') + '</span>' + (x && x.spectators ? '<span>' + EYE + x.spectators + '</span>' : '') + '</div>' +
        side(b, 'black', mx) + (mx ? mixCard(b) : x ? miniBoard(x) : '<div class="tvMb">' + emptyGrid() + '</div>') + side(b, 'white', mx) + '</div>';
    }
    var top = leaderBoard(t, lv.filter(function(b){ return !mixLabel(b); }));
    box.innerHTML = (top ? card(top, true) : '') + '<div class="swQ">' + lv.filter(function(b){ return b !== top; }).map(function(b){ return card(b, false); }).join('') + '</div>';
  }
  function emptyGrid(){ var h = ''; for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) h += '<div class="' + ((r + c) % 2 ? 'dk' : 'lt') + '"></div>'; return h; }

  // ---------- asosiy sikl ----------
  var lastPeek = 0;
  setInterval(function(){
    var P = g('tvP');
    if (!P || !P.classList.contains('on')) { if (ws) drop(); tabFor = null; return; }
    if (!setup()) return;
    var t = findT(window.__tvCur); if (!t) return;
    if (tabFor !== window.__tvCur) {
      tabFor = window.__tvCur; lastP = ''; lastL = ''; pairRound=0; peekData = {}; boardCache = {};
      var sv = null; try { sv = sessionStorage.getItem(key()); } catch(e){}
      setTab(t.status==='finished'?'t':(sv==='p'||sv==='l')?sv:'t', false);
    }
    g('tvTabs').style.display='flex';var liveBtn=g('tvTabs').querySelector('[data-tab="l"]');if(liveBtn)liveBtn.style.removeProperty('display');
    var sp = JSON.stringify([t.boards, t.hist, t.bye, t.round, t.status, (t.players || []).map(function(p){ return [p.uid, p.score, p.grid]; }), me()]);
    if (sp !== lastP) { lastP = sp; renderPairs(t); }
    renderLive(); tickClocks();
    var n = Date.now();
    try {
      var cds = P.querySelectorAll('[data-cd]');
      for (var ci = 0; ci < cds.length; ci++) { var ms = Number(cds[ci].getAttribute('data-cd')) - n, sx = Math.max(0, Math.ceil(ms / 1000)), tx = Math.floor(sx / 60) + ':' + (sx % 60 < 10 ? '0' : '') + (sx % 60); if (cds[ci].textContent !== tx) cds[ci].textContent = tx; }
      var cbb = document.querySelector('#tvChatBtn b'), ctn = g('tvTabCn');
      if (ctn) { var un = cbb && g('tvChatBtn').classList.contains('has') ? cbb.textContent : ''; if (ctn.textContent !== un) ctn.textContent = un; ctn.style.display = un ? '' : 'none'; }
    } catch (e) {}
    if (n - lastPeek > (tab==='p' ? 4000 : 1500)) { lastPeek = n; if (((tab==='l'||tab==='p')&&liveBoards(t).length) || window.__gameWait) { if (!ws) conn(); else peek(); } else if (ws && !document.getElementById('tvGameOv')) drop(); }   // lider doskasi har tabda yangilanadi
  }, 500);
})();

/* TVTAP — bosilganda faqat tugma sezilsin, butun karta emas */
;(function(){
  if (document.getElementById('tvTapCss')) return;
  var s = document.createElement('style'); s.id = 'tvTapCss';
  s.textContent =
    '#lbTs .lbtk,#lbTs .lbtk *{-webkit-tap-highlight-color:transparent!important}' +
    '#lbTs .lbtk{-webkit-user-select:none;user-select:none}' +
    '#lbTs .lbtk:active{transform:none!important;filter:none!important}' +
    '#lbTs .lbtk .row [data-a="tj"],#lbTs .lbtk .row [data-a="tl"]{display:none!important}' +
    '#lbTs .lbtk button{transition:transform .08s,filter .08s}' +
    '#lbTs .lbtk button:active{transform:translateY(2px) scale(.98);filter:brightness(.9)}';
  document.head.appendChild(s);
})();

/* SWCARD — turnir ichi: jadval, juftliklar va jonli doskalar (rasmli qatorlar) */
;(function(){
  if (document.getElementById('swCardCss')) return;
  var s = document.createElement('style'); s.id = 'swCardCss';
  s.textContent = `
.swPod{display:flex;gap:8px;align-items:flex-end;margin:4px 0 12px;color:#fff}
.swPd{flex:1 1 0;min-width:0;max-width:220px;margin:0 auto;text-align:center;padding:12px 6px 10px;border-radius:16px;background:#151b52;border:1px solid #2a2f6b;cursor:pointer}
.swPd.swP1{padding:14px 6px 16px;border-color:#7c6cf0}
.swPh{--m:#f2c94c;position:relative;width:60px;height:60px;margin:0 auto 7px}.swP1 .swPh{width:74px;height:74px}.swP2 .swPh{--m:#cfd6e0}.swP3 .swPh{--m:#e3a06a}
.swPh>span{display:flex;align-items:center;justify-content:center;width:100%;height:100%;box-sizing:border-box;border:3px solid var(--m);border-radius:50%;overflow:hidden;background:#3a4a8b;font-size:24px;font-weight:800}
.swPh img{width:100%;height:100%;object-fit:cover;display:block}
.swPh i{position:absolute;right:-3px;bottom:-1px;width:22px;height:22px;line-height:22px;border-radius:50%;background:var(--m);color:#1b1436;font-size:12px;font-weight:900;font-style:normal}
.swPd b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.swPd strong{display:block;font-size:22px;line-height:28px}.swPd small{font-size:12.5px;color:#c7cbef}
.swT{color:#fff;overflow:hidden;border-radius:0 0 12px 12px}
.swR{display:grid;grid-template-columns:22px 46px minmax(0,1fr) auto;gap:10px;align-items:center;padding:9px 12px 9px 6px;border-top:1px solid #262c66;background:#0f1442;cursor:pointer}
.swR:nth-child(even){background:#12174a}.swR.me{background:#2a2470;box-shadow:inset 3px 0 0 #a78bfa}.swR.wd{opacity:.6}
.swK{text-align:center;font-weight:800;font-size:14px;color:#aab0e6}.swK.k1{color:#f2c94c}.swK.k2{color:#cfd6e0}.swK.k3{color:#e3a06a}
html body #tvP .swR>.avS{border-radius:8px!important;margin:0!important;width:46px!important;height:46px!important}
.swM{min-width:0}.swN{display:flex;align-items:baseline;gap:7px}.swN b{min-width:0;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.swN small,.swS small{flex:none;font-size:12.5px;color:#aab0e6}
.swG{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}
html body #tvP .swC{display:inline-flex!important;flex-direction:column;align-items:center;justify-content:center;flex:none;width:30px!important;min-width:0!important;height:30px!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:7px!important;box-shadow:none!important;font-size:14px!important;font-weight:800!important;font-style:normal;line-height:14px!important}
.swC small{font-size:9.5px;font-weight:600;line-height:10px;opacity:.9}.swC svg{width:16px;height:16px}
html body #tvP .swC.w{background:#14532d!important;color:#86efac!important}html body #tvP .swC.d{background:#4a3a10!important;color:#fcd34d!important}html[data-classic-mode=light] body #tvP .swC.d{background:#fdf0c4!important;color:#7a4b00!important}html body #tvP .swC.l{background:#4c1d2b!important;color:#fda4af!important}html body #tvP .swC.g{background:#1e3a8a!important;color:#bfdbfe!important}html body #tvP .swC.m{background:#1d2360!important;color:#aab0e6!important}
.swS{text-align:right}.swS b{display:block;font-size:23px;line-height:26px}.swS u{text-decoration:none}.swS .up{color:#4ade80}.swS .dn{color:#fda4af}
.swRd{display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;margin:0 0 10px}.swRd::-webkit-scrollbar{display:none}
html body #tvP .swRd button{flex:1 0 62px;min-height:40px!important;margin:0!important;padding:0!important;border:0!important;border-radius:10px!important;box-shadow:none!important;background:#1d2360!important;color:#fff!important;font-size:14px!important;font-weight:800!important}
html body #tvP .swRd button.on{background:linear-gradient(90deg,#6366f1,#8b5cf6)!important}
.swA,.swB{color:#fff;background:#12174a;border:1px solid #262c66;border-radius:14px;min-width:0;box-sizing:border-box}
.swA{padding:9px 11px 11px;margin:0 0 10px}.swA.lv{border-color:#2f6f4a}
.swH{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:12.5px;color:#aab0e6;min-height:18px}.swH .on{color:#4ade80}.swH span{display:inline-flex;align-items:center;gap:4px}
.swL{display:flex;align-items:center;gap:9px;padding:5px 0;min-width:0}.swL>div{flex:1;min-width:0}.swL b{display:block;font-size:15.5px;line-height:19px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.swL small{display:block;font-size:12.5px;color:#aab0e6}.swL.me b{color:#c4b5fd}
.swL>i{flex:none;width:11px;height:11px;box-sizing:border-box;border-radius:50%;border:1.5px solid #8f98d6}.swL>i.w{background:#fff}.swL>i.b{background:#111}
.swV{flex:none;width:38px;height:38px;border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#3a4a8b;font-weight:800;font-size:16px}.swV img{width:100%;height:100%;object-fit:cover;display:block}
.swX{flex:none;font-style:normal;font-weight:800;font-variant-numeric:tabular-nums;font-size:16px;border-radius:8px;padding:4px 9px;background:#1d2360;color:#c7cbef}.swX.run{background:#fff;color:#11153c}.swX.low{background:#dc2626;color:#fff}
html body #tvP .swA .swW{display:block;width:100%!important;min-height:40px!important;margin:6px 0 0!important;padding:0!important;border:0!important;border-radius:10px!important;box-shadow:none!important;background:#1e3a8a!important;color:#dbeafe!important;font-size:14px!important;font-weight:800!important}html body #tvP .swA .swW.p{background:#1d2360!important;color:#e5e7ff!important}
.swB{padding:6px 7px;cursor:pointer}.swB .tvMb{width:100%}.swB .rs{width:100%;margin:6px 0}
.swB.big{padding:0;border:0;background:none;max-width:560px;margin:0 auto 10px}.swB.big .swH{color:#c7cbef;font-weight:700}.swB.big .swX{font-size:18px}
.swQ{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.swQ .swL{gap:6px}.swQ .swV{width:26px;height:26px;border-radius:6px;font-size:12px}.swQ .swL b{font-size:13px;line-height:16px}.swQ .swL small{font-size:11px}.swQ .swX{font-size:13px;padding:3px 6px;border-radius:6px}.swQ .swH{font-size:11.5px}
html body #tvP .tvSec.tvPaneP,html body #tvP .tvSec.tvPaneL{padding-left:0!important;padding-right:0!important;border-left:0!important;border-right:0!important}
.swL small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:759px){html body #tvP .tvSec.tvPaneT{margin-left:-12px!important;margin-right:-12px!important;border-left:0!important;border-right:0!important;border-radius:0!important}.swT{border-radius:0}}
@media(max-width:359px){.swQ .swV{display:none}}
@media(min-width:760px){.swQ{grid-template-columns:repeat(3,minmax(0,1fr))}}
`;
  document.head.appendChild(s);
})();

/* TVLOOK — ichkarida ma'lumot chiplari yashiriladi (ular kartada bor), tablar rangli */
;(function(){
  if (document.getElementById('tvLookCss')) return;
  var s = document.createElement('style'); s.id = 'tvLookCss';
  var B = 'html body #tvP #tvTabs button';
  s.textContent =
    'html body #tvP #tvInfo{display:none!important}' +
    'html body #tvP #tvTabs{gap:10px!important;padding-top:12px!important}' +
    B + '{border:2px solid transparent!important;color:#fff!important;opacity:.72}' +
    B + '[data-tab="p"]{background:#3a2e24!important;box-shadow:0 4px 0 #1f1812!important}' +
    B + '[data-tab="t"]{background:#120d09!important;box-shadow:0 4px 0 #000!important}' +
    B + '[data-tab="l"]{background:#b33430!important;box-shadow:0 4px 0 #7a201d!important}' +
    B + '.on{opacity:1;border-color:#fff!important;transform:translateY(-1px)}' +
    B + ' i{background:rgba(255,255,255,.18)!important}' +
    'html body #tvP #tvTabs .dot{background:#fff!important}';
  document.head.appendChild(s);
})();

/* PFROW — profil + taklif bir qatorda (yarim/yarim) */
;(function(){
  if (document.getElementById('pfRowCss')) return;
  var s = document.createElement('style'); s.id = 'pfRowCss';
  s.textContent =
    '#pfCard{order:-1!important;flex:1 1 100%!important;min-width:0!important;margin:0!important;box-sizing:border-box}' +
    '#pfCard.pfHalf{flex:1 1 calc(50% - 5px)!important;padding:10px!important;gap:9px!important}' +
    '#pfCard.pfHalf .pfA{width:46px!important;height:46px!important;border-radius:13px!important}' +
    '#pfCard.pfHalf .pfC{font-size:18px!important}' +
    '#pfCard.pfHalf .pfE{font-size:15px!important;margin-top:2px!important}' +
    '#pfCard.pfHalf .pfE small,#pfCard.pfHalf .pfG{display:none!important}' +
    '#hzPromo[style*="block"]{gap:8px!important;padding:10px!important;border-radius:18px!important;min-width:0!important;box-sizing:border-box}' +
    '#hzPromo .pgI{font-size:34px!important}' +
    '#hzPromo .pgT{font-size:15px!important;line-height:1.15!important}' +
    '#hzPromo .pgP{margin:3px 0 0!important;font-size:13px!important;padding:2px 8px!important}' +
    '#hzPromo .pgS{font-size:12px!important;margin-top:3px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}';
  document.head.appendChild(s);
})();

/* Quiet compact podium. */
/* TKCD — kartada katta teskari sanoq (Havola va Bekor qilish orasida) + yaqqolroq matn */
;(function(){
  if (window.__tkCd) return; window.__tkCd = 1;
  var P = 'html body #lbPanel #lbTs .lbtk ';
  var s = document.createElement('style'); s.id = 'tkCdCss';
  s.textContent =
    P + '.tkd{color:#f1f0ff!important;font-size:16px!important;line-height:1.45!important}' +
    P + '.tkd b{color:#fff!important}' +
    P + '.muted{color:#e2e0ff!important;font-size:15px!important;font-weight:700!important;opacity:1!important}' +
    P + '.row{align-items:center!important}' +
    P + '.tkCd{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05;pointer-events:none}' +
    P + '.tkCd small{font-size:12px;font-weight:700;color:#c9c6f5;letter-spacing:.3px}' +
    P + '.tkCd b{font-size:30px;font-weight:900;color:#fff;font-variant-numeric:tabular-nums;letter-spacing:.5px}' +
    P + '.tkCd.soon b{color:#ffb547}' + P + '.tkCd.now b{color:#ff5a5a}';
  document.head.appendChild(s);
  function St(){ try { return window.__lb ? window.__lb.S : null; } catch(e){ return null; } }
  function f2(n){ return (n < 10 ? '0' : '') + n; }
  function fmt(ms){ ms = Math.max(0, ms); var x = Math.ceil(ms / 1000), h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), sc = x % 60; return (h ? h + ':' + f2(m) : f2(m)) + ':' + f2(sc); }
  setInterval(function(){
    var S = St(); if (!S || !S.tournaments) return;
    var skew = window.__lbSkew || 0, now = Date.now() + skew;
    S.tournaments.forEach(function(t){
      var card = document.getElementById('lbtc_' + t.id); if (!card) return;
      var row = card.querySelector('.row'); if (!row) return;
      var target = 0, label = '';
      if (t.status === 'reg' && t.startAt) { target = t.startAt; label = 'boshlanishiga'; }
      else if (t.status === 'running' && t.type === 'arena' && t.endAt && !t.ending) { target = t.endAt; label = 'tugashiga'; }
      var cd = row.querySelector('.tkCd');
      if (!target) { if (cd) cd.remove(); return; }
      if (!cd) {
        cd = document.createElement('div'); cd.className = 'tkCd'; cd.innerHTML = '<small></small><b></b>';
        var lk = row.querySelector('[data-a="tlink"]');
        if (lk && lk.nextSibling) row.insertBefore(cd, lk.nextSibling); else row.appendChild(cd);
      }
      var left = target - now;
      cd.querySelector('small').textContent = label;
      cd.querySelector('b').textContent = fmt(left);
      cd.classList.toggle('soon', left <= 60000 && left > 10000);
      cd.classList.toggle('now', left <= 10000);
    });
  }, 250);
})();

/* CARDTHEME — turnir kartalari: qora fon (ko'zga yengil) */
;(function(){
  if (document.getElementById('cardThemeCss')) return;
  var s = document.createElement('style'); s.id = 'cardThemeCss';
  s.textContent = "html body #lbPanel #lbTs .card.lbtk{background:#1c1c22!important;border:1px solid #2e2e38!important;box-shadow:0 3px 0 #000!important;color:#c9c9d2!important}html body #lbPanel #lbTs .card.lbtk>div:first-child b{color:#ffffff!important}html body #lbPanel #lbTs .card.lbtk .muted{color:#b4b4bf!important}html body #lbPanel #lbTs .card.lbtk .tkd{color:#c9c9d2!important}html body #lbPanel #lbTs .card.lbtk .tkd b{color:#ffffff!important}html body #lbPanel #lbTs .card.lbtk .tkb{background:#2c2c35!important;color:#b4b4bf!important}html body #lbPanel #lbTs .card.lbtk .tkb_running{background:#143d2a!important;color:#2ecc71!important}html body #lbPanel #lbTs .card.lbtk .tkb_reg{background:#1f2a4d!important;color:#8fb0ff!important}html body #lbPanel #lbTs .card.lbtk [data-a=\"tlink\"]{background:#2c2c35!important;color:#ffffff!important;border:0!important;box-shadow:0 2px 0 #000!important}html body #lbPanel #lbTs .card.lbtk .tvCE{background:#34343f!important;color:#ffffff!important;border:0!important;box-shadow:0 3px 0 #000!important}html body #lbPanel #lbTs .card.lbtk .tbody{border-color:#2c2c35!important}html body #lbPanel #lbTs .card.lbtk th{background:#24242c!important;color:#9a9aa6!important}html body #lbPanel #lbTs .card.lbtk td{border-top-color:#2c2c35!important;color:#c9c9d2!important}html body #lbPanel #lbTs .card.lbtk .tkCd small{color:#b4b4bf!important}html body #lbPanel #lbTs .card.lbtk .tkCd b{color:#ffffff!important}";
  document.head.appendChild(s);
})();

;(function () {
  if (document.getElementById('tvPolishCss')) return;
  var s = document.createElement('style'); s.id = 'tvPolishCss';
  s.textContent =
    '#tvP,#tvP *,#lbPanel,#lbPanel *{font-family:system-ui,Roboto,"Segoe UI",sans-serif!important}' +
    '.tvCL{background:linear-gradient(180deg,#45d873,#1e9e45)!important;box-shadow:0 3px 12px rgba(40,200,90,.35)!important}' +
    '.tvL{background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.22)!important;color:#ffb4b4!important;box-shadow:none!important;font-size:14px!important;padding:9px 16px!important}';
  document.head.appendChild(s);
  var Q = '[data-a="tl"],[data-a="sl"],[data-tv="leave"]';
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest(Q) : null;
    if (!b) return;
    if (b.__ok) { b.__ok = false; return; }
    e.stopImmediatePropagation(); e.preventDefault();
    var msg = b.getAttribute('data-a') === 'sl' ? 'Sians‘dan chiqasizmi?' : 'Turnirdan chiqasizmi?';
    function go() { b.__ok = true; b.click(); }
    try { var tg = window.Telegram && Telegram.WebApp; if (tg && tg.showConfirm) { tg.showConfirm(msg, function (ok) { if (ok) go(); }); return; } } catch (x) {}
    if (confirm(msg)) go();
  }, true);
})();

/* CHESSCARD — turnir kartasi chess.com uslubida */
;(function(){
if(window.__chessCard)return;window.__chessCard=1;
var P='html body #lbPanel #lbTs .lbtk.tcxOn';
var css=[
P+'{background:#2b2926!important;border:1px solid #3a3835!important;box-shadow:none!important;border-radius:16px!important;padding:16px!important;color:#fff!important}',
P+'>div:first-child{display:flex!important;align-items:center!important;gap:10px!important;background:none!important;border:0!important;padding:0!important}',
P+'>div:first-child>b{display:flex!important;align-items:center!important;gap:12px!important;flex:1 1 auto;min-width:0;color:#fff!important}',
P+' .tcIc{flex:0 0 52px;width:52px;height:52px;border-radius:12px;background:#3a3835;display:grid;place-items:center;font-size:26px}',
P+' .tcT{display:flex;flex-direction:column;min-width:0}',
P+' .tcNm{font-size:20px;font-weight:700;line-height:1.15;color:#fff;word-break:break-word}',
P+' .tcSb{font-size:13px;font-weight:400;color:#9b9a97;margin-top:3px}',
P+' .tkb{flex:0 0 auto;font-size:13px!important;padding:6px 10px!important;border-radius:6px!important}',
P+' .tkb_reg{background:#2f5e22!important;color:#9fd47f!important}',
P+' .tkb_running{background:#5b4310!important;color:#ffc857!important}',
P+' .tkb_finished{background:#3a3835!important;color:#9b9a97!important}',
P+'>.muted,'+P+'>.tkd,'+P+' .tkCd{display:none!important}',
P+' .tcx{display:flex;justify-content:space-between;gap:8px;background:#363431;border-radius:12px;padding:12px 14px;margin-top:14px}',
P+' .tcx>div{min-width:0}',
P+' .tcx small{display:block;font-size:12px;font-weight:600;color:#9b9a97}',
P+' .tcx b{display:block;font-size:24px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums;line-height:1.2}',
P+' .tcx b.txt{font-size:17px;padding-top:4px}',
P+' .tcx b.gold{color:#f5c542}',
P+' .tcx b.soon{color:#ffb547}',
P+' .tcx b.now{color:#ff5a5a}',
P+' .row{display:flex!important;flex-wrap:wrap!important;gap:10px!important;margin-top:14px!important;align-items:stretch!important}',
P+' .row button{border:0!important;border-radius:10px!important;padding:14px!important;font-size:16px!important;font-weight:700!important;color:#fff!important;order:2;flex:1 1 100px;background:#363431!important;box-shadow:0 4px 0 #1f1e1c!important}',
P+' .row button:active{transform:translateY(3px);box-shadow:0 1px 0 #1f1e1c!important}',
P+' .row [data-a="tj"],'+P+' .row [data-a="go"],'+P+' .row [data-a="ts"]{order:1;flex:2 1 150px;font-size:18px!important;background:#81b64c!important;box-shadow:0 4px 0 #5d8f35!important}',
P+' .row [data-a="tc"]{background:#b33a3a!important;box-shadow:0 4px 0 #7a2424!important}',
P+' .row [data-a="tlink"]{order:3;flex:0 0 auto}',
P+' .row .muted{order:4;flex:1 0 100%;color:#9b9a97!important;font-size:14px!important}',
P+' .tcF{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:14px;color:#9b9a97;margin-top:12px}',
P+' .tcF .ok{color:#81b64c;font-weight:600}'
].join('');
var stl=document.createElement('style');stl.id='chessCardCss';stl.textContent=css;document.head.appendChild(stl);
function S(){try{return window.__lb?window.__lb.S:null}catch(e){return null}}
function f2(n){return(n<10?'0':'')+n}
function fmt(ms){ms=Math.max(0,ms);var x=Math.ceil(ms/1000),h=Math.floor(x/3600),m=Math.floor(x%3600/60),s=x%60;return(h?h+':'+f2(m):f2(m))+':'+f2(s)}
function mk(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function cell(lbCls,vCls,label){var d=mk('div');d.appendChild(mk('small',lbCls,label));d.appendChild(mk('b',vCls,''));return d}
function build(card,t){
  var hd=card.firstElementChild;if(!hd)return false;
  var b=hd.querySelector('b'),mu=null,i;
  for(i=0;i<card.children.length;i++){if(card.children[i].className==='muted'){mu=card.children[i];break}}
  var row=null;for(i=0;i<card.children.length;i++){if(card.children[i].className==='row'){row=card.children[i];break}}
  if(!b||!row)return false;
  var tx=b.textContent,k=tx.indexOf(' '),ic=k>0?tx.slice(0,k):'⚔️',nm=k>0?tx.slice(k+1):tx;
  var sub=mu?mu.textContent:'';
  var px=mk('div','tcx');
  px.appendChild(cell('tcAl','tcAv','Holat'));
  px.appendChild(cell('','tcPv gold','Mukofot'));
  px.appendChild(cell('','tcNv','Ishtirokchi'));
  var ft=mk('div','tcF');ft.appendChild(mk('span','tcFl'));ft.appendChild(mk('span','tcFr'));
  b.textContent='';
  b.appendChild(mk('span','tcIc',ic));
  var col=mk('span','tcT');col.appendChild(mk('span','tcNm',nm));col.appendChild(mk('span','tcSb',sub));b.appendChild(col);
  hd.insertAdjacentElement('afterend',px);
  row.insertAdjacentElement('afterend',ft);
  return true;
}
function upd(card,t,now){
  var px=card.querySelector('.tcx');if(!px)return;
  var target=0,label='Holat',txt='',cls='';
  if(t.status==='reg'&&t.startAt){target=t.startAt;label='Boshlanishiga'}
  else if(t.status==='running'&&t.type==='arena'&&t.endAt&&!t.ending){target=t.endAt;label='Tugashiga'}
  if(target){var left=target-now;txt=fmt(left);cls=left<=10000?'now':(left<=60000?'soon':'')}
  else{
    cls='txt';
    if(t.status==='reg')txt='Kutilmoqda';
    else if(t.status==='running'){if(t.type==='arena')txt=t.ending?'Tugayapti…':'O‘ynalmoqda';else{label='Tur';txt=t.round+'/'+t.rounds}}
    else txt='Tugagan';
  }
  px.querySelector('.tcAl').textContent=label;
  var v=px.querySelector('.tcAv');if(v.textContent!==txt)v.textContent=txt;v.className='tcAv '+cls;
  px.querySelector('.tcPv').textContent=t.prize>0?t.prize:'—';
  px.querySelector('.tcNv').textContent=t.players?t.players.length:0;
  var joined=!!card.querySelector('[data-a="tl"],[data-a="go"]');
  var fl=card.querySelector('.tcFl'),fr=card.querySelector('.tcFr');
  if(fl)fl.textContent='👤 '+(t.creatorName||'');
  if(fr){fr.textContent=joined?'✓ Qo‘shildingiz':(t.type==='arena'?(t.berserk===false?'⚡ Berserk yo‘q':'⚡ Berserk'):'');fr.className='tcFr'+(joined?' ok':'')}
}
function tick(){
  var s=S();if(!s||!s.tournaments)return;
  var now=Date.now()+(window.__lbSkew||0);
  s.tournaments.forEach(function(t){
    var card=document.getElementById('lbtc_'+t.id);if(!card)return;
    if(!card.classList.contains('tcxOn')){try{if(build(card,t))card.classList.add('tcxOn')}catch(e){}}
    if(card.classList.contains('tcxOn'))upd(card,t,now);
  });
}
setInterval(tick,250);
var hooked=null;
setInterval(function(){var el=document.getElementById('lbTs');if(el&&el!==hooked){hooked=el;try{new MutationObserver(tick).observe(el,{childList:true})}catch(e){}}},1000);
})();

/* DESIGN2 — 2-rasmdagidek karta dizayni */
(function(){
var css=[
'.card.lbtk{background:linear-gradient(180deg,#101c40,#0a1230)!important;border:1px solid rgba(60,130,255,.45)!important;box-shadow:0 0 22px rgba(30,110,255,.28)!important}',
'.card.lbtk .tcx{background:#0d1735!important;border:1px solid rgba(120,140,255,.18);padding:12px 4px!important}',
'.card.lbtk .tcx>div{flex:1;text-align:center;border-left:1px solid rgba(255,255,255,.08)}',
'.card.lbtk .tcx>div:first-child{border-left:0}',
'.card.lbtk .tcAv::before{content:"🕒 ";font-size:.65em}',
'.card.lbtk .tcPv::before{content:"🏆 ";font-size:.65em}',
'.card.lbtk .tcNv::before{content:"👥 ";font-size:.65em}',
'.card.lbtk .tkb_reg::before{content:"● ";color:#2ee66b}',
'.card.lbtk .tcIc{font-size:20px!important;letter-spacing:-5px;background:linear-gradient(135deg,#0c3b22,#14602f)!important;border:2px solid #2ee66b!important;border-radius:16px!important}',
'.card.lbtk .tvRow{display:flex!important;flex-wrap:wrap;gap:10px;margin-top:14px}',
'.card.lbtk .tvCE{order:1;flex:1 1 0;background:linear-gradient(180deg,#8fdc4f,#5fb82e)!important;color:#fff!important;border:0!important;border-radius:14px!important;padding:15px!important;font-size:19px!important;font-weight:800!important;box-shadow:0 4px 0 #3f8a1f!important}',
'.card.lbtk .tvRow [data-a="tlink"]{order:2;flex:0 0 60px;background:#141f45!important;border:1px solid rgba(120,140,255,.35)!important;border-radius:14px!important;font-size:22px!important;padding:0!important;box-shadow:none!important}',
'.card.lbtk .tvCL{order:3;flex:1 0 100%;background:none!important;border:0!important;box-shadow:none!important;color:#3ddc6b!important;font-weight:700;font-size:16px;padding:4px!important}',
'.card.lbtk .tvCJ{order:3;flex:1 0 100%;background:#141f45!important;border:1px solid rgba(120,140,255,.35)!important;border-radius:12px!important;color:#fff!important}',
'#nxtBox{margin:18px 0}',
'#nxtBox .nxH{font-size:20px;font-weight:700;color:#fff;margin:0 0 10px}',
'#nxtBox .nxI{display:flex;align-items:center;gap:12px;background:linear-gradient(180deg,#101c40,#0a1230);border:1px solid rgba(60,130,255,.35);border-radius:16px;padding:12px;margin-bottom:10px;cursor:pointer}',
'#nxtBox .nxIc{flex:0 0 52px;height:52px;border-radius:12px;background:#1a2550;display:flex;align-items:center;justify-content:center;font-size:28px}',
'#nxtBox .nxT b{display:block;font-size:18px;color:#fff}',
'#nxtBox .nxT small{color:#8fa3ff;font-size:14px}',
'#nxtBox .nxA{margin-left:auto;color:#fff;font-size:22px}'
].join('');
var st=document.createElement('style');st.id='design2Css';st.textContent=css;document.head.appendChild(st);
function S(){try{return window.__lb?window.__lb.S:null}catch(e){return null}}
function f2(n){return(n<10?'0':'')+n}
function fix(){
  document.querySelectorAll('.card.lbtk').forEach(function(card){
    var sm=card.querySelectorAll('.tcx small');
    if(sm[2]&&sm[2].textContent==='Ishtirokchi')sm[2].textContent='Ishtirokchilar';
    var ic=card.querySelector('.tcIc');
    if(ic&&ic.textContent.indexOf('⚔')>=0)ic.textContent='⚫⚪';
    var tr=card.querySelector('.tvRow');
    if(tr&&!card.getAttribute('data-d2')){
      var lk=card.querySelector('[data-a="tlink"]');
      if(lk){tr.appendChild(lk);lk.textContent='🔗';}
      var ce=tr.querySelector('.tvCE');if(ce)ce.textContent='➜ Kirish';
      var row=card.querySelector(':scope>.row');
      if(row&&!row.querySelector('button'))row.style.setProperty('display','none','important');
      card.setAttribute('data-d2','1');
    }
  });
}
function nxt(){
  var s=S(),el=document.getElementById('lbTs');
  if(!s||!s.tournaments||!el)return;
  var now=Date.now()+(window.__lbSkew||0);
  var L=s.tournaments.filter(function(t){return t.status==='reg'&&t.startAt&&t.startAt>now}).sort(function(a,b){return a.startAt-b.startAt}).slice(1,5);
  var box=document.getElementById('nxtBox');
  if(box&&box.previousElementSibling!==el){box.remove();box=null}
  if(!box){box=document.createElement('div');box.id='nxtBox';el.insertAdjacentElement('afterend',box)}
  var sig=L.map(function(t){return t.id+':'+t.startAt}).join(',');
  if(box.getAttribute('data-sig')===sig)return;
  box.setAttribute('data-sig',sig);box.textContent='';
  if(!L.length)return;
  var h=document.createElement('div');h.className='nxH';h.textContent='🏆 Keyingi turnirlar';box.appendChild(h);
  L.forEach(function(t){
    var d=new Date(t.startAt);
    var it=document.createElement('div');it.className='nxI';
    var ic=document.createElement('div');ic.className='nxIc';ic.textContent=t.type==='arena'?'⚡':'🏆';
    var tt=document.createElement('div');tt.className='nxT';
    var b=document.createElement('b');b.textContent=String(t.name||'Turnir').replace(/^\S+\s/,'');
    var sm=document.createElement('small');sm.textContent='🕒 '+f2(d.getHours())+':'+f2(d.getMinutes());
    tt.appendChild(b);tt.appendChild(sm);
    var ar=document.createElement('div');ar.className='nxA';ar.textContent='›';
    it.appendChild(ic);it.appendChild(tt);it.appendChild(ar);
    it.onclick=function(){var c=document.getElementById('lbtc_'+t.id);if(c)c.scrollIntoView({behavior:'smooth',block:'center'})};
    box.appendChild(it);
  });
}
(function(){var el=null;function go(){try{fix();nxt();}catch(e){}}setInterval(function(){var e=document.getElementById('lbTs');if(e&&e!==el){el=e;try{new MutationObserver(go).observe(e,{childList:true,subtree:true})}catch(x){}go()}},300)})();
})();

/* DESIGN3 */
(function(){
var Q='html :is(#lbTs,body) .card.lbtk.lbtk';
var css=[
'html,body{background:#050a22!important}',
'body{background:radial-gradient(90% 45% at 50% 100%,rgba(30,120,255,.5),transparent 70%),radial-gradient(60% 35% at 0% 25%,rgba(30,120,255,.28),transparent 70%),linear-gradient(180deg,#050a22,#0a1647)!important;background-attachment:fixed!important}',
Q+'{background:linear-gradient(180deg,#0f1c48,#081030)!important;border:1px solid rgba(70,140,255,.55)!important;box-shadow:0 0 24px rgba(40,130,255,.35)!important;border-radius:22px!important}',
Q+' .tcx{background:rgba(8,14,40,.7)!important;border:1px solid rgba(120,140,255,.2)!important;border-radius:16px!important;padding:12px 4px!important}',
Q+' .tcx>div{flex:1;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:0 6px;border-left:1px solid rgba(255,255,255,.1)}',
Q+' .tcx>div:first-child{border-left:0}',
Q+' .tcx small{flex:0 0 100%;text-align:center;color:#aab4e6!important}',
Q+' .tcx b{font-size:26px!important}',
Q+' .d2i{font-size:20px;line-height:1}',
Q+' .tcAv::before,'+Q+' .tcPv::before,'+Q+' .tcNv::before{content:none!important}',
Q+' .tkb_reg{background:radial-gradient(circle at 13px 50%,#2ee66b 5px,transparent 6px),#0f3d22!important;padding-left:26px!important;color:#7dffa8!important;border:1px solid #1f7a3d!important}',
Q+' .tcF{display:none!important}',
Q+' .tvRow{display:flex!important;flex-wrap:wrap;gap:10px;margin-top:14px}',
Q+' .tvRow .tvCE{order:1;flex:1 1 0;background:linear-gradient(180deg,#9be35a,#5cb82a)!important;color:#fff!important;border:0!important;border-radius:16px!important;padding:16px!important;font-size:21px!important;font-weight:800!important;box-shadow:0 4px 0 #3b8a1c,0 0 18px rgba(120,230,60,.35)!important}',
Q+' .tvRow [data-a="tlink"]{order:2;flex:0 0 64px;background:#111c46!important;border:1px solid rgba(120,140,255,.4)!important;border-radius:16px!important;font-size:24px!important;padding:0!important;box-shadow:none!important;color:#fff!important}',
Q+' .tvRow .tvCJ{order:3;flex:1 0 100%;background:transparent!important;border:1px solid rgba(120,140,255,.4)!important;border-radius:14px!important;color:#fff!important;box-shadow:none!important;padding:12px!important;font-size:16px!important}',
Q+' .tvRow .tvCL{order:3;flex:1 0 100%;background:transparent!important;border:0!important;box-shadow:none!important;color:#3ddc6b!important;font-weight:700!important;font-size:17px!important;padding:2px!important}'
].join('');
var st=document.createElement('style');st.id='design3Css';st.textContent=css;document.head.appendChild(st);
function icons(){
  document.querySelectorAll('.card.lbtk .tcx').forEach(function(px){
    var I=['🕒','🏆','👥'],c=px.children;
    for(var i=0;i<3&&i<c.length;i++){
      if(c[i].querySelector('.d2i'))continue;
      var s=document.createElement('span');s.className='d2i';s.textContent=I[i];
      var b=c[i].querySelector('b');if(b)c[i].insertBefore(s,b);
    }
  });
}
(function(){var el=null;function go(){try{icons();}catch(e){}}setInterval(function(){var e=document.getElementById('lbTs');if(e&&e!==el){el=e;try{new MutationObserver(go).observe(e,{childList:true,subtree:true})}catch(x){}go()}},300)})();
})();

/* DESIGN4 — ixcham Keyingi turnirlar */
(function(){
var css=[
'#nxtBox{display:none!important}',
'#lbTs .card.lbtk ~ .card.lbtk{display:none!important}',
'#lbTs .card.lbtk.d4h{display:none!important}',
'#lbTs .card.lbtk ~ .card.lbtk.d4o,#lbTs .card.lbtk.d4h.d4o{display:block!important}',
'html #lbTs .card.lbtk.lbtk .tcx b{font-size:23px!important;white-space:nowrap}',
'html #lbTs .card.lbtk.lbtk .tcx>div{flex-wrap:nowrap!important;flex-direction:row!important;flex-wrap:wrap!important}',
'#nxtBox2{margin:18px 0 90px}',
'#nxtBox2 .nxH{display:flex;align-items:center;justify-content:space-between;font-size:20px;font-weight:700;color:#fff;margin:0 4px 10px}',
'#nxtBox2 .nxH span{font-size:15px;font-weight:600;color:#6f9bff;cursor:pointer}',
'#nxtBox2 .nxI{display:flex;align-items:center;gap:12px;background:linear-gradient(180deg,#0f1c48,#081030);border:1px solid rgba(70,140,255,.4);border-radius:16px;padding:10px 12px;margin-bottom:10px;cursor:pointer}',
'#nxtBox2 .nxIc{flex:0 0 54px;height:54px;border-radius:12px;background:radial-gradient(circle at 50% 40%,rgba(255,190,40,.35),#141c44 70%);border:1px solid rgba(255,190,60,.25);display:flex;align-items:center;justify-content:center;font-size:30px}',
'#nxtBox2 .nxT{min-width:0}',
'#nxtBox2 .nxT b{display:block;font-size:19px;color:#fff;font-weight:700}',
'#nxtBox2 .nxT small{display:block;color:#8fa3ff;font-size:14px;margin-top:2px}',
'#nxtBox2 .nxA{margin-left:auto;flex:0 0 38px;height:38px;border-radius:10px;background:#1a2552;color:#fff;font-size:22px;display:flex;align-items:center;justify-content:center}'
].join('');
var st=document.createElement('style');st.id='design4Css';st.textContent=css+'#nxtBox2 .nxRun{background:linear-gradient(180deg,#0f3a24,#08200f)!important;border-color:rgba(60,220,120,.7)!important;box-shadow:0 0 14px rgba(60,220,120,.25)}#nxtBox2 .nxRun .nxIc{background:radial-gradient(circle at 50% 40%,rgba(80,255,140,.35),#0f2a1c 70%)!important;border-color:rgba(80,255,140,.4)!important}';document.head.appendChild(st);
function S(){try{return window.__lb?window.__lb.S:null}catch(e){return null}}
function f2(n){return(n<10?'0':'')+n}
function run(){
  var el=document.getElementById('lbTs');if(!el)return;
  var cards=[].slice.call(el.querySelectorAll('.card.lbtk'));
  var s=S(),T=(s&&s.tournaments)||[];
  var rest=[];
  cards.forEach(function(c,i){if(i===0)c.classList.remove('d4h');else{c.classList.add('d4h');rest.push(c)}});
  function dayLbl(d){var n=new Date(),a=new Date(n.getFullYear(),n.getMonth(),n.getDate()).getTime(),b=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime(),k=Math.round((b-a)/864e5);return (k===0?'Bugun, ':k===1?'Ertaga, ':'')+f2(d.getDate())+'.'+f2(d.getMonth()+1)}
function cdTxt(ms){var x=Math.ceil(ms/1000),dd=Math.floor(x/86400),h=Math.floor(x%86400/3600),m=Math.floor(x%3600/60),sc=x%60;return (dd?dd+' kun ':'')+f2(h)+':'+f2(m)+':'+f2(sc)}
function nxLink(c,id){if(window.spTLink)return window.spTLink.share(id);var base=window.TG_APP_LINK||'https://t.me/DraughtsPRObot/play';var url=base+'?startapp=lbt_'+encodeURIComponent(id);var text='Shashka PRO turniri — qo‘shiling!';var tg=window.Telegram&&window.Telegram.WebApp;if(tg&&tg.openTelegramLink){tg.openTelegramLink('https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(text));return}if(navigator.share){navigator.share({title:'ShashkaPRO',text:text,url:url}).catch(function(){});return}var done=function(){try{if(window.toast)window.toast('🔗 Havola nusxalandi',null,2500)}catch(x){}};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(url).then(done,function(){prompt('Havola:',url)});else prompt('Havola:',url)}
if(!window.__nxCd){window.__nxCd=setInterval(function(){var now=Date.now()+(window.__lbSkew||0);[].slice.call(document.querySelectorAll('.nxCd')).forEach(function(el){var left=(+el.getAttribute('data-t'))-now;el.textContent=(el.getAttribute('data-p')||'⏳ ')+(left>0?cdTxt(left):(el.getAttribute('data-e')||'Boshlanmoqda…'))})},1000)}
var box=document.getElementById('nxtBox2');
  if(!rest.length){if(box)box.remove();return}
  if(!box){box=document.createElement('div');box.id='nxtBox2'}
  if(box.previousElementSibling!==el)el.insertAdjacentElement('afterend',box);
  var sig=rest.map(function(c){var tid=c.id.replace('lbtc_','');var t2=null;for(var q=0;q<T.length;q++)if(String(T[q].id)===tid){t2=T[q];break}return c.id+':'+(t2?t2.status+(t2.ending?'e':'')+(t2.players?t2.players.length:0):'')}).join(',');
  if(box.getAttribute('data-sig')===sig)return;
  box.setAttribute('data-sig',sig);box.textContent='';
  var h=document.createElement('div');h.className='nxH';
  var ht=document.createElement('div');ht.textContent='🏆 Keyingi turnirlar';h.appendChild(ht);
  var all=document.createElement('span');all.textContent='Barchasi ›';
  all.onclick=function(){var on=rest[0].classList.contains('d4o');rest.forEach(function(c){c.classList.toggle('d4o',!on)})};
  h.appendChild(all);box.appendChild(h);
  rest.forEach(function(c){
    var id=c.id.replace('lbtc_',''),t=null;
    for(var i=0;i<T.length;i++)if(String(T[i].id)===id){t=T[i];break}
    var nm=String((t&&t.name)||(c.querySelector('.tcNm')||{}).textContent||'Turnir').replace(/^[^\p{L}\p{N}]+\s*/u,'');
    var sb=((c.querySelector('.tcSb')||{}).textContent||'').split('·')[0].trim();
    var when='';
    if(t&&t.status==='reg'&&t.startAt){var d=new Date(t.startAt);when=dayLbl(d)+' · '+f2(d.getHours())+':'+f2(d.getMinutes())}
    else if(t&&t.status==='running')when='O‘ynalmoqda';
    else if(t&&t.status==='finished')when='Tugagan';
                                                        else when='Boshlanish vaqti aniqlanmoqda…';
    var it=document.createElement('div');it.className='nxI'+((t&&t.status==='running')?' nxRun':'');
    var ic=document.createElement('div');ic.className='nxIc';ic.textContent=(t&&t.type==='arena')?'⚡':'🏆';
    var tt=document.createElement('div');tt.className='nxT';
    var b=document.createElement('b');b.textContent=nm;
    var sm=document.createElement('small');sm.textContent='🕒 '+(sb?sb+' · ':'')+when;
    tt.appendChild(b);if(t&&t.tc){var tcl=document.createElement('small');tcl.style.cssText='color:#cdd6ff;font-weight:700';tcl.textContent='⏱ '+t.tc+(t.type==='arena'?' · Arena':'')+(t.prize?' · 🪙 '+t.prize:'');tt.appendChild(tcl)}tt.appendChild(sm);if(t&&t.status==='reg'&&t.startAt){var cd=document.createElement('small');cd.className='nxCd';cd.style.cssText='color:#ffd35a;font-weight:700';cd.setAttribute('data-t',t.startAt);cd.textContent='⏳ '+cdTxt(t.startAt-(Date.now()+(window.__lbSkew||0)));tt.appendChild(cd)}else if(t&&t.status==='running'&&t.type==='arena'&&t.endAt&&!t.ending){var cd2=document.createElement('small');cd2.className='nxCd';cd2.style.cssText='color:#7cff9b;font-weight:700';cd2.setAttribute('data-t',t.endAt);cd2.setAttribute('data-p','🔥 Tugashiga ');cd2.setAttribute('data-e','Tugayapti…');cd2.textContent='🔥 Tugashiga '+cdTxt(t.endAt-(Date.now()+(window.__lbSkew||0)));tt.appendChild(cd2)}
    var ar=document.createElement('div');ar.className='nxA';ar.textContent='›';
    it.appendChild(ic);it.appendChild(tt);
if(t&&(t.status==='reg'||t.status==='running')){
  var meU=String((S()&&S().me&&S().me.uid)||''),inn=false;
  (t.players||[]).forEach(function(p){if(String(p.uid)===meU&&!p.withdrawn)inn=true});
  var jb=document.createElement('div');jb.className='nxA';
  jb.style.cssText='margin-left:auto;flex:0 0 auto;padding:0 12px;font-size:14px;font-weight:700;background:'+(inn?'#1d6b3a':'#3b7a1e');
  jb.textContent=inn?'✓ Siz bor':'Qo‘shilish';
  jb.onclick=function(e){e.stopPropagation();if(inn)return;if(window.__lb)window.__lb.send({type:'lbTJoin',tid:id});jb.textContent='✓ Siz bor';inn=true;jb.style.background='#1d6b3a'};
  it.appendChild(jb);{ar.style.marginLeft='0';ar.textContent='🔗';ar.onclick=function(e){e.stopPropagation();nxLink(c,id)};}
}
it.appendChild(ar);
    it.onclick=function(){if(window.tvOpen){window.tvOpen(id);return}c.classList.toggle('d4o');if(c.classList.contains('d4o'))c.scrollIntoView({behavior:'smooth',block:'center'})};
    box.appendChild(it);
  });
}
(function(){var el=null;setInterval(function(){var e=document.getElementById('lbTs');if(e&&e!==el){el=e;try{new MutationObserver(function(){try{run()}catch(x){}}).observe(e,{childList:true,subtree:true})}catch(x){}}try{run()}catch(x){}},700)})();
})();

/* TARENA — arena turniri lidraughts uslubidagi sahifada (tarena.js) */
;(function(){var s=document.createElement("script");s.src="/tarena.js?v=quiet-archive3";document.head.appendChild(s)})();

;(function () {
  if (window.__tvAddBots) return; window.__tvAddBots = 1;
  var adm = false;
  var BOTS = [['bot_easy', 'Shogird'], ['bot_mid', 'Jangchi'], ['bot', 'Yo‘lbars'], ['bot_pro', 'Arslon'], ['bot_gm', 'Sulton'], ['bot_champ', 'Legend'], ['bot_monster', 'Monster'], ['bot_terminator', 'Terminator'], ['bot_kingkong', '🦍 King Kong'], ['bot_dragon', '🐉 Dragon']];
  function ini() { return (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || ''; }
  try { fetch('/api/botadmin', { headers: { 'x-init-data': ini() } }).then(function (r) { return r.json(); }).then(function (j) { adm = !!(j && j.admin); }).catch(function () {}); } catch (x) {}
  var btn = document.createElement('button'); btn.id = 'tvAddBots'; btn.textContent = '🤖 Bot qo‘shish';
  btn.style.cssText = 'position:fixed;right:14px;bottom:calc(140px + env(safe-area-inset-bottom));z-index:2147482000;display:none;padding:9px 14px;border:0;border-radius:14px;background:#2c2f66;color:#fff;font:700 13px system-ui,sans-serif;box-shadow:0 3px 0 #0e0f2a';
  document.body.appendChild(btn);
  setInterval(function () {
    var p = document.getElementById('tvP'), cs = p ? getComputedStyle(p) : null;
    btn.style.display = (adm && cs && cs.display !== 'none' && window.__tvCur) ? 'block' : 'none';
  }, 700);
  btn.onclick = function () {
    var old = document.getElementById('tvBotSheet'); if (old) old.remove();
    var d = document.createElement('div'); d.id = 'tvBotSheet';
    d.style.cssText = 'position:fixed;inset:0;z-index:2147482500;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;font-family:system-ui,sans-serif';
    d.innerHTML = '<div style="width:100%;background:#141040;color:#fff;border-radius:20px 20px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box;max-height:80vh;overflow:auto"><div style="display:flex;align-items:center"><b style="font-size:18px">🤖 Arenaga bot qo‘shish</b><span data-x="1" style="margin-left:auto;font-size:24px;padding:4px 8px">✕</span></div>' +
      BOTS.map(function (b) { return '<label style="display:flex;align-items:center;gap:12px;padding:12px 4px;border-bottom:1px solid rgba(255,255,255,.08);font-size:16px"><input type="checkbox" class="tvbk" value="' + b[0] + '" style="width:20px;height:20px"> ' + b[1] + '</label>'; }).join('') +
      '<button data-club="1" style="width:100%;margin-top:14px;padding:12px;border:1px solid rgba(255,255,255,.25);border-radius:12px;background:none;color:#fff;font:700 15px system-ui,sans-serif">🤖 Botlar klubini qo‘shish (hammasi)</button>' +
      '<button data-ok="1" style="width:100%;margin-top:14px;padding:14px;border:0;border-radius:12px;background:linear-gradient(#7fb847,#5f9a2f);color:#fff;font:800 17px system-ui,sans-serif">Qo‘shish</button></div>';
    document.body.appendChild(d);
    d.onclick = function (e) {
      var t = e.target;
      if (t === d || (t.getAttribute && t.getAttribute('data-x'))) return d.remove();
      if (t.getAttribute && t.getAttribute('data-club')) { d.remove(); if (window.lbPlay && window.lbPlay.addBots) window.lbPlay.addBots(window.__tvCur, [], true); return; }
      if (t.getAttribute && t.getAttribute('data-ok')) {
        var ids = [].map.call(d.querySelectorAll('.tvbk'), function (x) { return x.checked ? x.value : null; }).filter(Boolean);
        d.remove();
        if (ids.length && window.lbPlay && window.lbPlay.addBots) window.lbPlay.addBots(window.__tvCur, ids);
      }
    };
  };
})();
;(function(){
var BOTS=[['bot_easy','Shogird',0.1],['bot_mid','Jangchi',0.3],['bot','Yo‘lbars',0.7],['bot_pro','Arslon',1.2],['bot_gm','Sulton',2],['bot_champ','Legend',3],['bot_monster','Monster',5],['bot_terminator','Terminator',10],['bot_kingkong','🦍 King Kong',15],['bot_dragon','🐉 Dragon',10]];
var ANCH=[[1,800],[12,1200],[31,1300],[46,1500],[56,1700],[65,1800],[72,2000],[81,2300],[93,2400],[100,2500]];
function ini(){try{return (window.Telegram&&window.Telegram.WebApp&&window.Telegram.WebApp.initData)||''}catch(e){return ''}}
function defPct(s){return Math.max(1,Math.min(100,Math.round(100*Math.log(s/0.05)/Math.log(300))))}
function eloOf(p){for(var i=1;i<ANCH.length;i++){if(p<=ANCH[i][0]){var a=ANCH[i-1],b=ANCH[i];return Math.round((a[1]+(b[1]-a[1])*(p-a[0])/(b[0]-a[0]))/10)*10}}return 2500}
function secsOf(p){return Math.round(0.05*Math.pow(300,p/100)*100)/100}
function blOf(p){return p<70?(70-p)/70*0.3:0}
function infoTxt(p,isSet){var t='≈ '+eloOf(p)+' ELO';if(isSet)t+=' · '+secsOf(p)+' s · xato '+Math.round(blOf(p)*100)+'%';else t+=' · standart sozlama';return t}
var ov=null,power={};
function api(m,b){return fetch('/api/botpower',{method:m,headers:{'x-init-data':ini(),'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined}).then(function(r){return r.json()})}
function mk(t,s,x){var e=document.createElement(t);if(s)e.style.cssText=s;if(x!=null)e.textContent=x;return e}
function closeP(){if(ov){ov.remove();ov=null}}
function openP(){api('GET').then(function(j){power=(j&&j.power)||{};draw()}).catch(function(){power={};draw()})}
function applyPre(k,btn){
  btn.textContent='⏳';btn.disabled=true;
  var chain=Promise.resolve();
  BOTS.forEach(function(b){chain=chain.then(function(){var d=defPct(b[2]);return api('POST',{uid:b[0],pct:k?Math.max(1,Math.min(100,Math.round(d*k))):0})})});
  chain.then(function(){openP()}).catch(function(){btn.textContent='⚠️';btn.disabled=false});
}
function draw(){
  closeP();
  ov=mk('div','position:fixed;inset:0;z-index:2147483000;background:rgba(5,4,20,.94);overflow-y:auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 14px 90px;box-sizing:border-box;color:#fff;font-family:system-ui,Roboto,sans-serif');
  var h=mk('div','display:flex;justify-content:space-between;align-items:center;font-size:20px;font-weight:700;margin-bottom:6px','⚙️ Botlar kuchi');
  var x=mk('button','border:0;border-radius:10px;padding:8px 14px;background:#352d86;color:#fff;font-size:16px','✕');x.onclick=closeP;h.appendChild(x);ov.appendChild(h);
  ov.appendChild(mk('div','color:#8fa3ff;font-size:13px;margin-bottom:10px','1% — juda zaif, 100% — to‘liq kuch. O‘zgarish yangi boshlangan o‘yinlarga ta’sir qiladi. ↺ — standart kuchga qaytarish.'));
  var pr=mk('div','display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px');
  [['🌱 Yengil',0.6],['⚖️ O‘rta',0.8],['🔥 Kuchli',1.15],['↺ Standart',0]].forEach(function(q){var pb=mk('button','flex:1 1 40%;border:0;border-radius:12px;padding:10px 8px;background:#2a2f7a;color:#fff;font-size:15px;font-weight:700',q[0]);pb.onclick=function(){applyPre(q[1],pb)};pr.appendChild(pb)});
  ov.appendChild(pr);
  BOTS.forEach(function(b){
    var uid=b[0],set=power[uid],def=defPct(b[2]),v=set||def;
    var row=mk('div','background:#141040;border:1px solid #2a2f7a;border-radius:14px;padding:10px 12px;margin-bottom:10px');
    var top=mk('div','display:flex;justify-content:space-between;align-items:center;margin-bottom:6px');
    var lb=mk('span','font-weight:700;color:#ffd35a;font-size:16px');
    var inf=mk('div','color:#8fa3ff;font-size:12px;margin-top:6px','');
    function lab(val,isSet){lb.textContent=val+'%'+(isSet?'':' (standart)');inf.textContent=infoTxt(val,isSet)}
    lab(v,!!set);
    top.appendChild(mk('b','font-size:16px',b[1]));top.appendChild(lb);row.appendChild(top);
    var line=mk('div','display:flex;align-items:center;gap:10px');
    var r=mk('input','flex:1;height:34px');r.type='range';r.min=1;r.max=100;r.value=v;
    var rs=mk('button','border:0;border-radius:10px;padding:6px 10px;background:#1a2552;color:#fff;font-size:16px','↺');
    r.oninput=function(){lab(+r.value,true)};
    r.onchange=function(){api('POST',{uid:uid,pct:+r.value}).then(function(j){if(j&&j.ok){power=j.power||power;lab(+r.value,true)}else lb.textContent='⚠️ xato'}).catch(function(){lb.textContent='⚠️ xato'})};
    rs.onclick=function(){api('POST',{uid:uid,pct:0}).then(function(j){if(j&&j.ok){power=j.power||power;r.value=def;lab(def,false)}})};
    line.appendChild(r);line.appendChild(rs);row.appendChild(line);row.appendChild(inf);ov.appendChild(row);
  });
  document.body.appendChild(ov);
}
function addBtn(){if(document.getElementById('bpBtn'))return;var b=mk('button','position:fixed;left:10px;bottom:96px;z-index:2147482000;width:44px;height:44px;border:0;border-radius:50%;background:rgba(53,45,134,.95);color:#fff;font-size:22px;box-shadow:0 2px 8px rgba(0,0,0,.5)','⚙️');b.id='bpBtn';b.onclick=openP;document.body.appendChild(b)}
function init(){fetch('/api/botadmin',{headers:{'x-init-data':ini()}}).then(function(r){return r.json()}).then(function(j){if(j&&j.admin)addBtn()}).catch(function(){})}
if(document.readyState==='complete')setTimeout(init,1500);else window.addEventListener('load',function(){setTimeout(init,1500)});
})();

/* TLIST — turnirlar ro'yxati chess.com/lichess uslubida (tlist.js) */
;(function(){var s=document.createElement("script");s.src="/tlist.js?v=pair-admin-create";document.head.appendChild(s)})();
/* TFORM — turnir yaratish: lidraughts kabi vaqt, bayroqli, tavsif, e'lon, 🔁 doimiy (tform.js) */
;(function(){var s=document.createElement("script");s.src="/tform.js?v=swiss-custom-time1";document.head.appendChild(s)})();
/* HOMEX — bosh sahifa: kunlik masala, reytinglar, o'yinlarim, do'stlar (homex.js) */
;(function(){if(document.querySelector('script[src^="/homex.js"]'))return;var s=document.createElement("script");s.src="/homex.js?v=master13";document.head.appendChild(s)})();
/* DRAGONBOT — «tez kunda» banner va kutayotganlar (dragon.js) */
;(function(){var s=document.createElement("script");s.src="/dragon.js?v=2";document.head.appendChild(s)})();
/* TAKLIF — kelgan o'yin takliflari: onlayn ro'yxat boshida yashil ramkada (2 tasi, qolgani «Yana N ta taklif»), ro'yxat ko'rinmay turganda
   tepada bitta ixcham qator (6 soniya), «Bosh» belgisida son. O'yin paytida faqat revansh so'rovi (renderIncoming). */
;(function () {
  if (window.spTk) return;
  var MUTE = {}, SEEN = {}, AVC = ['#3b82f6,#1d4ed8', '#f97316,#c2410c', '#a855f7,#7e22ce', '#22c55e,#15803d', '#eab308,#a16207', '#ec4899,#be185d', '#14b8a6,#0f766e'];
  var LIST = [], strip = null, stripT = 0, all = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // bir odamdan bitta taklif (shaxsiysi qidiruvdan ustun, keyin eng yangisi); shaxsiylar tepada
  function pick(inc, now) {
    var by = {};
    (inc || []).forEach(function (c) {
      if (c.rm || (c.grp && MUTE[c.fromUid] > now)) return;
      var k = c.fromUid || c.id, o = by[k]; if (!o || (o.grp && !c.grp) || (!!o.grp === !!c.grp && (c.at || 0) > (o.at || 0))) by[k] = c;
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return (a.grp ? 1 : 0) - (b.grp ? 1 : 0) || (b.at || 0) - (a.at || 0); });
  }
  function row(c, more) {
    var L = Array.from(String(c.fromName || '?').trim())[0] || '?', G = AVC[(Number(String(c.fromUid).slice(-3)) || 0) % AVC.length];
    return '<div class="tkR"><span class="tkA" style="background:linear-gradient(145deg,' + G + ')">' + (c.av && c.fromUid ? '<img src="/api/av/' + encodeURIComponent(c.fromUid) + '" alt="">' : esc(L.toUpperCase())) + '</span><div class="tkI"><b data-noi18n>' + esc(c.fromName) + '</b><small>' +
      '<span>' + esc(c.tc) + '</span>' + (c.stake ? ' · 💰 ' + Number(c.stake) : '') + (!more && c.elo ? ' · ELO ' + Number(c.elo) : '') + ' · <span>' + (more > 1 ? 'yana ' + (more - 1) + ' ta taklif bor' : 'o‘yinga taklif') + '</span>' +
      '</small></div><button type="button" class="tkY" data-a="acc" data-id="' + esc(c.id) + '">Qabul</button><button type="button" class="tkN" data-a="rej" data-id="' + esc(c.id) + '" aria-label="Rad etish">✕</button></div>';
  }
  function html(inc) {
    LIST = pick(inc, Date.now()); if (LIST.length < 3) all = false;
    if (!LIST.length) return '';
    return '<div class="tkB" data-nott="1">' + (all ? LIST : LIST.slice(0, 2)).map(function (c) { return row(c); }).join('') + (LIST.length > 2 ? '<button type="button" class="tkM" data-a="tkmore">' + (all ? 'Yig‘ish' : 'Yana ' + (LIST.length - 2) + ' ta taklif') + '</button>' : '') + '</div>';
  }
  function drop() { clearTimeout(stripT); if (strip) strip.remove(); strip = null; }
  function inView() { var b = document.querySelector('#lbPl .tkB'); if (!b || !b.offsetParent) return false; var r = b.getBoundingClientRect(); return r.bottom > 50 && r.top < innerHeight - 170; }
  function busy() {   // doska ochiq: taklif to'smaydi
    return !!(document.getElementById('rcFrameOv') || document.getElementById('mxOv') || document.getElementById('ugOv') || document.getElementById('spBd') || (window.sp100Busy && window.sp100Busy()) || document.body.classList.contains('taOn'));
  }
  function mute(id) { LIST.forEach(function (c) { if (c.id === id && c.grp) MUTE[c.fromUid] = Date.now() + 600000; }); }
  function badge(n) {
    var b = document.querySelector('#nvBar [data-k="pl"]'); if (!b) return; var i = b.querySelector('.tkC');
    if (!n) { if (i) i.remove(); return; }
    if (!i) { i = document.createElement('i'); i.className = 'tkC'; b.appendChild(i); } if (i.textContent !== String(n)) i.textContent = n;
  }
  function buzz() { try { var T = window.Telegram && Telegram.WebApp; if (T && T.HapticFeedback) T.HapticFeedback.notificationOccurred('success'); else if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {} }
  // S.incoming o'zgarganda: box — #lbToasts, act(id, ha) — javob yuborish
  function sync(inc, box, act, inRoom) {
    var now = Date.now(); LIST = pick(inc, now); badge(inRoom ? 0 : LIST.length);
    if (strip && (busy() || !LIST.some(function (c) { return c.id === strip.__id; }))) drop();
    var nw = LIST.filter(function (c) { return !(SEEN[c.fromUid || c.id] > now); }); LIST.forEach(function (c) { SEEN[c.fromUid || c.id] = now + 70000; });
    if (strip) return paint(LIST.filter(function (c) { return c.id === strip.__id; })[0]);
    if (!nw.length || inRoom || busy() || document.hidden) return;
    buzz(); setTimeout(function () {
      var c = LIST.filter(function (x) { return x.id === nw[0].id; })[0]; if (strip || !c || inView() || busy()) return;
      strip = document.createElement('div'); strip.id = 'tkP'; strip.setAttribute('data-nott', '1'); strip.__id = c.id; paint(c);
      strip.onclick = function (e) {
        var t = e.target.closest('[data-a]'), id = strip.__id; if (t) { var yes = t.getAttribute('data-a') === 'acc'; if (!yes) mute(id); drop(); act(id, yes); return; }
        drop(); var h = document.querySelector('#nvBar [data-k="pl"]'); if (h && !h.classList.contains('on')) h.click(); setTimeout(function () { var l = document.getElementById('lbPl'); if (l) l.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 250);
      };
      box.insertBefore(strip, box.firstChild); stripT = setTimeout(drop, 6000);
    }, 150);
  }
  function paint(c) { var h = c && row(c, LIST.length); if (strip && c && strip.__h !== h) { strip.__h = h; strip.innerHTML = h; } }
  if (typeof document !== 'undefined' && document.head) {
    var st = document.createElement('style');
    st.textContent = '.tkB,#tkP{border-radius:14px;overflow:hidden;color:#fff;font-family:Roboto,system-ui,sans-serif;text-align:left;border:1px solid rgba(129,182,76,.7)}.tkB{margin:0 0 8px;background:linear-gradient(rgba(129,182,76,.24),rgba(129,182,76,.24)),rgba(20,28,52,.82)}#tkP{pointer-events:auto;background:#24423a;box-shadow:0 6px 18px rgba(0,0,0,.45);cursor:pointer}' +
      '.tkR{display:flex;align-items:center;gap:9px;min-height:54px;padding:8px 10px;box-sizing:border-box}.tkR+.tkR{border-top:1px solid rgba(255,255,255,.14)}.tkA{flex:none;width:40px;height:40px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:17px}.tkA img{width:100%;height:100%;object-fit:cover}' +
      '.tkI{flex:1;min-width:0}.tkI b{display:block;font-size:15px;font-weight:700;line-height:1.25;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tkI small{display:block;margin-top:1px;font-size:12.5px;line-height:1.3;color:#dfe8e0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.tkR .tkY.tkY,.tkR .tkN.tkN{flex:none!important;width:auto!important;min-width:0!important;height:38px!important;min-height:0!important;margin:0!important;border:0!important;border-radius:9px!important;color:#fff!important;box-shadow:none!important;text-shadow:none!important;cursor:pointer}.tkR .tkY.tkY{padding:0 13px!important;background:linear-gradient(#5f9a30,#4a7e25)!important;font:700 14px/1 Roboto,system-ui,sans-serif!important}.tkR .tkN.tkN{width:38px!important;padding:0!important;background:rgba(255,255,255,.17)!important;font:400 16px/1 system-ui,sans-serif!important}' +
      '.tkB .tkM.tkM{display:block;width:100%!important;height:40px!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-top:1px solid rgba(255,255,255,.14)!important;border-radius:0!important;background:none!important;color:#fff!important;box-shadow:none!important;font:600 13.5px/1 Roboto,system-ui,sans-serif!important;cursor:pointer}' +
      '#nvBar [data-k="pl"]{position:relative}#nvBar .tkC{position:absolute;left:50%;top:3px;margin-left:9px;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;background:#d92d33;color:#fff;font:700 11.5px/18px Roboto,system-ui,sans-serif;text-align:center}';
    document.head.appendChild(st);
  }
  window.spTk = { html: html, sync: sync, mute: mute, toggle: function () { all = !all; }, _pick: pick };
})();
/* TANGA DARAXTI — bosh sahifa kartasi (daraxt.js) */
;(function(){var s=document.createElement("script");s.src="/daraxt.js?v=2";document.head.appendChild(s)})();


;(function(){var st=document.createElement('style');st.textContent=`html body div#tvP#tvP#tvP .tvHead{background:transparent!important;border-bottom:1px solid #35405f!important;box-shadow:none!important}html body div#tvP#tvP#tvP #tvChatBtn{display:flex!important;align-items:center;justify-content:center;width:auto!important;padding:0 12px!important;background:#6654d8!important;color:#fff!important;font-size:13px!important;font-weight:800!important;border-radius:7px!important;box-shadow:none!important}html body div#tvP#tvP#tvP #tvRef,html body div#tvP#tvP#tvP #tvBell{display:none!important}html body div#tvP#tvP#tvP .tvTit b{font-weight:900!important;font-size:17px!important}html body div#tvP#tvP#tvP .tvSec:not(.spPdW),html body div#tvP#tvP#tvP .tvPr,html body div#tvP#tvP#tvP .tvLc{background:transparent!important;box-shadow:none!important}html body div#tvP#tvP#tvP #tvTabs{margin:5px 0 8px!important;padding:4px!important;gap:4px!important;background:transparent!important}html body div#tvP#tvP#tvP #tvTabs button{background:transparent!important;color:#c4cee8!important;font-weight:800!important;border:1px solid #35405f!important;box-shadow:none!important;transform:none!important}html body div#tvP#tvP#tvP #tvTabs button.on{background:#29334c!important;color:#f3ce81!important;border-color:#d0b06e!important}html body div#tvP#tvP#tvP #tvTabs button[data-tab=l] i{background:#23885c!important}html body div#tvP#tvP#tvP #tvChatSheet{top:0!important;bottom:auto!important;height:min(60%,400px)!important;border-radius:0 0 12px 12px!important;transform:translateY(-105%)!important}html body div#tvP#tvP#tvP #tvChatSheet.on{transform:translateY(0)!important}html body div#tvP#tvP#tvP .tvLg{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important}html body div#tvP#tvP#tvP .tvLc{padding:3px!important;border:1px solid #35405f!important;border-radius:6px!important}html body div#tvP#tvP#tvP .tvLc .ln{font-weight:800!important}html body div#tvP#tvP#tvP .lzT .nw{font-weight:800!important}html body div#tvP#tvP#tvP .lzT td{height:35px!important}html body div#tvP#tvP#tvP .lzT td.sc{font-weight:900!important}html body div#tvP#tvP#tvP #tvLead{display:none!important}`;document.head.appendChild(st);})();
