// sound.js — ShashkaPRO mahalliy WAV ovozlari va Web Audio zaxirasi.
// window.SPSound.play("move"|"capture"|"king"|"low"|"tick"), SPSound.count(n), SPSound.openSettings()
(function () {
  "use strict";
  var KEY = "sp_snd3";
  var DEF = { on: true, vol: 0.6, move: true, capture: true, king: true, low: true, count: true, speech: true, btn: true, berserk: true };

  function load() {
    var cfg = {}, k, x = null;
    try { x = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    for (k in DEF) cfg[k] = (x && typeof x[k] === typeof DEF[k]) ? x[k] : DEF[k];
    return cfg;
  }
  var cfg = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }

  // ---------- Web Audio ----------
  var ac = null, master = null, noiseBuf = null;
  var pendBer = 0;   // uxlab turgan ovoz tizimida kelgan Berserk: birinchi tegishdan keyin 5 soniya ichida chaladi
  function ctx() {
    try {
      if (!ac) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ac = new C();
        master = ac.createGain();
        master.connect(ac.destination);
        loadMove(ac);
        loadCap(ac);
        try { loadBer(ac); } catch (e) {}
      }
      if (ac.state === "suspended" && ac.resume) ac.resume();
      else if (pendBer && Date.now() - pendBer < 5000) { pendBer = 0; try { play("berserk", true); } catch (e) {} } else pendBer = 0;
      master.gain.value = Math.max(0, Math.min(1, cfg.vol));
      return ac;
    } catch (e) { return null; }
  }
  // brauzer ovozni faqat foydalanuvchi bosganidan keyin ruxsat beradi
  ["touchstart", "pointerdown", "click", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, function () { ctx(); }, { passive: true });
  });

  function noise(a) {
    if (noiseBuf) return noiseBuf;
    var len = Math.floor(a.sampleRate * 0.12);
    noiseBuf = a.createBuffer(1, len, a.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  // ravon ovoz: sinus yoki uchburchak, tez so'nadi
  function tone(a, t, freq, dur, type, gain, endFreq) {
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // yog'och "tak": filtrlangan shovqin + past zarba
  function knock(a, t, pitch, gain) {
    var src = a.createBufferSource(), f = a.createBiquadFilter(), lp = a.createBiquadFilter(), g = a.createGain();
    src.buffer = noise(a);
    f.type = "bandpass"; f.frequency.value = pitch; f.Q.value = 0.8;
    lp.type = "lowpass"; lp.frequency.value = 1600;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(f); f.connect(lp); lp.connect(g); g.connect(master);
    src.start(t); src.stop(t + 0.12);
    tone(a, t, 170, 0.11, "sine", gain * 1.1, 70);
  }

  // Ovoz fayllari sahifa ochilishi bilan oldindan olinadi: birinchi tegishni kutsak, o'yin boshida zaxira (sintez) ovoz chiqib qolardi
  var RAW = {}, FILES = { move: ["/sounds/move.mp3?v=1", "/sounds/move.wav?v=4"], capture: ["/sounds/capture.mp3?v=1", "/sounds/capture.wav?v=1"], berserk: ["/sounds/berserk.mp3?v=1"] };
  function raw(n) {
    if (RAW[n]) return RAW[n];
    var get = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(n + " audio"); return r.arrayBuffer(); }); }, F = FILES[n];
    var p = RAW[n] = get(F[0]).catch(function (e) { if (F[1]) return get(F[1]); throw e; });
    p.catch(function () { if (RAW[n] === p) RAW[n] = null; });   // keyingi safar qayta urinadi
    return p;
  }
  function oldindan() { setTimeout(function () { if (cfg.on) for (var n in FILES) try { raw(n); } catch (e) {} }, 800); }
  if (document.readyState === "complete" || /[?&]room=/.test(location.search)) oldindan(); else addEventListener("load", oldindan);   // bosh sahifada fayllar skriptlar bilan internetni talashmasin

  // yumshoq taxta ovozi (/sounds/move.wav); yuklanmasa eski sintez ovoz ishlaydi
  var moveBuf = null, moveLoading = false;
  var _dbgT = null;
  function dbg(m) {
    return;
    try {
      var e = document.getElementById("spDbg");
      if (!e) {
        e = document.createElement("div"); e.id = "spDbg";
        e.style.cssText = "position:fixed;top:70px;right:8px;z-index:2147483000;background:rgba(0,0,0,.75);color:#fff;font:12px Arial;padding:4px 8px;border-radius:8px;pointer-events:none";
        document.body.appendChild(e);
      }
      e.textContent = m; e.style.display = "block";
      clearTimeout(_dbgT); _dbgT = setTimeout(function () { e.style.display = "none"; }, 1500);
    } catch (x) {}
  }
  function loadMove(a) {
    if (moveBuf || moveLoading) return;
    moveLoading = true;
    try {
      raw("move").then(function (ab) {
        a.decodeAudioData(ab.slice(0), function (b) { moveBuf = b; dbg("wav yuklandi " + b.duration.toFixed(2) + "s"); }, function () { moveLoading = false; dbg("wav dekod xato"); });
      }).catch(function () { moveLoading = false; dbg("wav fetch xato"); });
    } catch (e) { moveLoading = false; }
  }
  function wood(a, t, gain, rate, fbPitch, fbGain) {
    if (!moveBuf) { loadMove(a); dbg("🔈 zaxira ovoz"); knock(a, t, fbPitch, fbGain); return; }
    var s = a.createBufferSource(), g = a.createGain();
    s.buffer = moveBuf; s.playbackRate.value = rate || 1;
    g.gain.value = gain;
    s.connect(g); g.connect(master);
    s.start(t); dbg("🔊 wav ijro");
  }

  var capBuf = null, capLoading = false;
  function loadCap(a) { if (capBuf || capLoading) return; capLoading = true;
    try { raw("capture").then(function (ab) {
      a.decodeAudioData(ab.slice(0), function (b) { capBuf = b; }, function () { capLoading = false; }); }).catch(function () { capLoading = false; });
    } catch (e) { capLoading = false; } }
  // Berserk: lidraughts'dagi tayyor ovoz (/sounds/berserk.mp3); yuklanmasa pastdagi sintez ovoz ishlaydi
  var berBuf = null, berLoading = false;
  function loadBer(a) { if (berBuf || berLoading) return; berLoading = true;
    try { raw("berserk").then(function (ab) {
      a.decodeAudioData(ab.slice(0), function (b) { berBuf = b; }, function () { berLoading = false; }); }).catch(function () { berLoading = false; });
    } catch (e) { berLoading = false; } }
  var SOUNDS = {
    move: function (a, t) { loadCap(a); wood(a, t, 0.9, 1, 520, 0.3); },
    capture: function (a, t) { if (!capBuf) { loadCap(a); knock(a, t, 620, 0.42); return; }
      var s = a.createBufferSource(), g = a.createGain(); s.buffer = capBuf; g.gain.value = 1; s.connect(g); g.connect(master); s.start(t); },
    king: function (a, t) {
      wood(a, t, 0.8, 1, 520, 0.28);
      tone(a, t + 0.07, 660, 0.14, "triangle", 0.35);
      tone(a, t + 0.17, 880, 0.14, "triangle", 0.35);
      tone(a, t + 0.27, 1320, 0.28, "triangle", 0.32);
    },
    low: function (a, t) { tone(a, t, 1000, 0.09, "sine", 0.5); tone(a, t + 0.14, 1000, 0.09, "sine", 0.5); tone(a, t + 0.28, 1000, 0.09, "sine", 0.5); },
    tick: function (a, t) { tone(a, t, 820, 0.045, "sine", 0.28); },
    click: function (a, t) { tone(a, t, 1250, 0.03, "triangle", 0.16, 900); },
    beep: function (a, t) { tone(a, t, 900, 0.09, "sine", 0.35); },
    // Original short metallic sweep; no external audio asset or download.
    berserk: function (a,t) { tone(a,t,310,.15,"triangle",.38,670); tone(a,t+.035,670,.19,"triangle",.42,1420); tone(a,t+.09,1440,.15,"sine",.25,900); },
    go: function (a, t) { tone(a, t, 1250, 0.35, "sine", 0.45); }
  };
  var FLAG = { move: "move", capture: "capture", king: "king", low: "low", tick: "low", click: "btn", berserk: "berserk" };

  var lastBoardSound = { move: -Infinity, capture: -Infinity };
  function play(name, force) {
    if (!force) {
      if (!cfg.on) return;
      if (FLAG[name] && !cfg[FLAG[name]]) return;
    }
    var a = ctx();
    if (!a || !SOUNDS[name]) return;
    if (!force && Object.prototype.hasOwnProperty.call(lastBoardSound, name)) {
      var now = a.currentTime;
      if (now - lastBoardSound[name] < 0.1) return;
      lastBoardSound[name] = now;
    }
    loadBer(a);
    var t0 = Date.now();
    function emit() { try {
      if (name === "berserk" && !berBuf && berLoading && Date.now() - t0 < 2000) { setTimeout(emit, 60); return; }   // fayl yuklanguncha kutamiz: kim olsa ham bir xil ovoz
      if (name === "berserk" && berBuf) { var bs = a.createBufferSource(), bg = a.createGain(); bs.buffer = berBuf; bg.gain.value = 1; bs.connect(bg); bg.connect(master); bs.start(a.currentTime + 0.005); return; }
      SOUNDS[name](a,a.currentTime+0.005); } catch(e) {} }
    // A confirmed Berserk can arrive before the mobile WebView finishes unlocking audio.
    if(name==="berserk" && a.state==="suspended") {
      pendBer = Date.now();
      try { var rp = a.resume && a.resume(); if (rp && typeof rp.then === "function") rp.then(function () { if (a.state === "running" && pendBer && Date.now() - pendBer < 5000 && (force || (cfg.on && cfg.berserk))) { pendBer = 0; emit(); } }).catch(function () {}); } catch (e) {}
      return;
    }
    emit();
  }

  // ---------- Inglizcha sanash ----------
  var WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  var voice = null;
  function pickVoice() {
    try {
      if (!window.speechSynthesis) return null;
      var vs = window.speechSynthesis.getVoices() || [];
      voice = null;
      for (var i = 0; i < vs.length; i++) if (/^en[-_]US/i.test(vs[i].lang)) { voice = vs[i]; break; }
      if (!voice) for (var j = 0; j < vs.length; j++) if (/^en/i.test(vs[j].lang)) { voice = vs[j]; break; }
    } catch (e) {}
    return voice;
  }
  try { if (window.speechSynthesis) { pickVoice(); window.speechSynthesis.onvoiceschanged = pickVoice; } } catch (e) {}

  function count(n, force) {
    if (!force && !(cfg.on && cfg.count)) return;
    n = Math.max(1, Math.min(10, Math.round(n)));
    var spoken = false;
    if (cfg.speech && window.speechSynthesis && window.SpeechSynthesisUtterance) {
      try {
        var u = new window.SpeechSynthesisUtterance(WORDS[n]);
        u.lang = "en-US"; u.rate = 1.05; u.pitch = 1; u.volume = Math.max(0, Math.min(1, cfg.vol));
        if (voice || pickVoice()) u.voice = voice;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
        spoken = true;
      } catch (e) {}
    }
    // ovoz chiqmasa yoki nutq o'chiq bo'lsa, signal beradi; oxirgi soniyada yuqoriroq
    if (!spoken) play(n === 1 ? "go" : "beep", true);
    else play("tick", true);
  }

  // ---------- Sozlamalar oynasi ----------
  var ROWS = [
    ["move", "Dona yurishi", "move"],
    ["capture", "Dona olish", "capture"],
    ["king", "Damkaga chiqish", "king"],
    ["low", "Vaqt kam qolganda signal (oxirgi 10 soniya)", "low"],
    ["count", "Turnir boshlanishidan oldin sanash (10 → 1)", "count"],
    ["speech", "Sanashni inglizcha ovozda aytish", null],
    ["berserk", "Berserk signali", "berserk"],
    ["btn", "Tugma bosilganda ovoz", "click"]
  ];
  var overlay = null;

  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }

  function closeSettings() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
  }

  function openSettings() {
    if (overlay) { closeSettings(); return; }
    overlay = el("div", "position:fixed;inset:0;z-index:2147483600;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:14px");
    var box = el("div", "background:#0f1722;color:#e9eef5;font:14px/1.4 Arial,sans-serif;border:1px solid #2a3647;border-radius:14px;padding:14px;width:100%;max-width:380px;max-height:90vh;overflow-y:auto;box-shadow:0 8px 30px rgba(0,0,0,.6)");
    var head = el("div", "display:flex;align-items:center;justify-content:space-between;margin-bottom:10px");
    head.appendChild(el("b", "font-size:17px", "🔊 Ovoz sozlamalari"));
    var x = el("button", "background:#1c2733;color:#fff;border:0;border-radius:8px;padding:6px 12px;font-size:15px;cursor:pointer", "✕");
    x.onclick = closeSettings;
    head.appendChild(x);
    box.appendChild(head);

    function row(label, key, test) {
      var r = el("label", "display:flex;align-items:center;gap:10px;padding:9px 2px;border-top:1px solid #1d2a3a");
      var cb = el("input"); cb.type = "checkbox"; cb.checked = !!cfg[key];
      cb.style.cssText = "width:20px;height:20px;flex:none";
      cb.onchange = function () { cfg[key] = cb.checked; save(); refreshMain(); };
      r.appendChild(cb);
      r.appendChild(el("span", "flex:1", label));
      if (test) {
        var b = el("button", "background:#1c2733;color:#fff;border:0;border-radius:8px;padding:6px 10px;font-size:14px;cursor:pointer", "▶");
        b.onclick = function (e) { e.preventDefault(); if (test === "count") { count(3, true); setTimeout(function () { count(2, true); }, 900); setTimeout(function () { count(1, true); }, 1800); } else play(test, true); };
        r.appendChild(b);
      }
      box.appendChild(r);
      return cb;
    }

    var mainCb = row("Ovoz yoqilgan", "on", null);
    var others = [];
    function refreshMain() {
      for (var i = 0; i < others.length; i++) others[i].disabled = !cfg.on;
    }
    ROWS.forEach(function (r) { others.push(row(r[1], r[0], r[2])); });
    refreshMain();

    var vr = el("div", "display:flex;align-items:center;gap:10px;padding:12px 2px;border-top:1px solid #1d2a3a");
    vr.appendChild(el("span", "flex:none", "Balandlik"));
    var rng = el("input"); rng.type = "range"; rng.min = "0"; rng.max = "100"; rng.value = String(Math.round(cfg.vol * 100));
    rng.style.cssText = "flex:1";
    rng.oninput = function () { cfg.vol = rng.value / 100; save(); if (master) master.gain.value = cfg.vol; };
    rng.onchange = function () { play("move", true); };
    vr.appendChild(rng);
    box.appendChild(vr);

    box.appendChild(el("div", "color:#8fa0b5;font-size:12px;padding-top:4px", "Brauzer ovozni faqat ekranga bir marta tekkaningizdan keyin chiqaradi. Sanash ovozi telefondagi inglizcha nutq tizimiga bog‘liq; bo‘lmasa, signal beriladi."));
    overlay.appendChild(box);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeSettings(); });
    document.body.appendChild(overlay);
  }

  // ---------- Suzuvchi tugma ----------
  function addButton() {
    if (!document.body || document.getElementById("spSndBtn")) return;
    var b = el("button", "position:fixed;right:12px;bottom:68px;z-index:2147483000;width:38px;height:38px;border-radius:50%;border:0;background:#1c2733;color:#fff;font-size:18px;opacity:.85;box-shadow:0 2px 8px rgba(0,0,0,.4);cursor:pointer", "🔊");
    b.id = "spSndBtn";
    b.setAttribute("aria-label", "Ovoz sozlamalari");
    b.onclick = openSettings; b.style.setProperty("display", "none", "important");
    document.body.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addButton);
  else addButton();

  // 🔘 tugma ovozi: hamma tugma va kartalar (doska kataklari va yozish maydonlaridan tashqari)
  var lastClick = 0;
  var BTN_SEL = "button,a[href],select,summary,[onclick],[role=button],[data-a],[data-g],[data-st],[data-s],[data-t],[data-f],.mqK,.lbinv,.lbc,#nvBar button,#nvStolRow,#nvBotRow,#nvMemRow";
  document.addEventListener("click", function (e) {
    try {
      if (!cfg.on || !cfg.btn) return;
      var t = e.target; if (!t || !t.closest) return;
      if (t.closest("#rcBerserk,#rcBoard,.i100Board,#board,[data-r][data-c],input,textarea,[contenteditable]")) return;
      var b = t.closest(BTN_SEL); if (!b || b.disabled) return;
      var now = Date.now(); if (now - lastClick < 60) return; lastClick = now;
      play("click");
    } catch (er) {}
  }, true);
  window.SPSound = { play: play, count: count, openSettings: openSettings, unlock: ctx, cfg: cfg };
})();
