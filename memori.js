/* memori.js — 🧠 Xotira o'yini: juft kartalarni toping.
   Doskalar: 4×6 (12 juftlik), 6×6 (18). Rejimlar: 🤖 bot bilan, 👥 do'st bilan (onlayn, havola orqali).
   Vaqt: vaqtsiz yoki har yurishga 10/20 soniya. API: window.spMemori(opts) — opts.onCoins(g), opts.join (kod) */
;(function () {
  if (window.spMemori) return;
  var tg = window.Telegram && window.Telegram.WebApp;
  function T(s) { return window.spT ? window.spT(s) : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(p, body) {
    return fetch(p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'x-init-data': (tg && tg.initData) || '' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json(); }).catch(function () { return null; });
  }
  // 🔊 ovozlar (WebAudio): karta ochilishi, to'g'ri juftlik, xato
  var AC = null, SND = true;
  try { SND = localStorage.getItem('spMemSnd') !== '0'; } catch (e) {}
  function ac() { if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); } if (AC.state === 'suspended') AC.resume(); return AC; }
  document.addEventListener('pointerdown', function () { try { if (SND) ac(); } catch (e) {} }, true);
  function tone(f, t, d, g, type, f2) {
    var a = ac(); if (!a) return; var o = a.createOscillator(), v = a.createGain(), t0 = a.currentTime + t;
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(g, t0 + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(v); v.connect(a.destination); o.start(t0); o.stop(t0 + d + 0.05);
  }
  function snd(k) {
    if (!SND) return;
    try {
      if (k === 'flip') { tone(1400, 0, 0.05, 0.18, 'triangle', 700); tone(520, 0.02, 0.08, 0.12, 'sine', 380); }
      else if (k === 'ok') { [659.25, 830.6, 987.8, 1318.5].forEach(function (f, i) { tone(f, 0.04 + i * 0.075, 0.28, 0.22); }); }
      else if (k === 'no') { tone(330, 0, 0.16, 0.16, 'square', 250); tone(247, 0.17, 0.26, 0.16, 'square', 180); }
      else if (k === 'win') { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, i * 0.12, 0.4, 0.22); }); }
    } catch (e) {}
  }
  function hap(k) { try { if (tg && tg.HapticFeedback) { if (k === 'ok') tg.HapticFeedback.notificationOccurred('success'); else if (k === 'no') tg.HapticFeedback.impactOccurred('light'); else tg.HapticFeedback.selectionChanged(); } } catch (e) {} }
  var THEMES = {
    shashka: { ic: '♟', t: 'Shashka', s: '♟️👑🏆🥇🥈🥉🎯⭐🔥💎🎲🧩📖⏱️🛡️⚔️🦁🐯🦅🐺🦍🤖👹🦾🎓🏅🎖️🪙💰🧠⚡🌙' },
    animals: { ic: '🐶', t: 'Hayvonlar', s: '🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🦓🐸🐵🐔🐧🐦🦆🦉🐴🦄🐝🦋🐢🦜🐙🦀🐬🐳🦒🐘' },
    fruits: { ic: '🍐', t: 'Mevalar', s: '🍏🍎🍐🍊🍋🍌🍉🍇🍓🥜🍈🍒🍑🥭🍍🥥🥝🍅🍆🥑🥦🥬🥒🌶️🌽🥕🧄🧅🥔🍠🥐🍯' },
    romantic: { ic: '🌹', t: 'Romantik', s: '💖💘💝💞💗💓🌹🌷🌸🌺🌻💐🦋🦢🕊️🐞🌈⭐🧸🎀🎁💌💍💎🍓🍒🍫🧁🍭🎂🌙✨🕯️🎈🪷🌼' },
    letters: { ic: '🔤', t: 'Harflar', s: 'A B C D E F G H I J K L M N O P Q R S T U V W X Y Z 1 2 3 4 5 6' },
    // yangi to'plamlar — bo'sh joy bilan ajratilgan (bayroqlar 2 ta belgidan iborat)
    sport: { ic: '⚽', t: 'Sport', s: '⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥊 🥋 ⛳ 🏒 🏏 🎳 🏹 🎿 ⛸️ 🥅 🏆 🥇 🛹 🚴 🏊 🏄 🤸 🎯' },
    transport: { ic: '🚗', t: 'Transport', s: '🚗 🚕 🚌 🏎️ 🚓 🚑 🚒 🚚 🚜 🏍️ 🛵 🚲 🛴 🚂 🚇 🚁 ✈️ 🚀 🛸 ⛵ 🚤 🛳️ ⚓ 🚦 🛺 🛶 🚠' },
    food: { ic: '🍔', t: 'Taomlar', s: '🍔 🍕 🌭 🌮 🌯 🥪 🍟 🍗 🥩 🍳 🥞 🧇 🥐 🥨 🧀 🍝 🍜 🍲 🍣 🍱 🥟 🍤 🍙 🍦 🍩 🍪 🎂 🧁 🍫 🍭 🍿 ☕' },
    flags: { ic: '🌍', t: 'Bayroqlar', s: '🇺🇿 🇰🇿 🇰🇬 🇹🇯 🇹🇲 🇹🇷 🇦🇿 🇷🇺 🇨🇳 🇯🇵 🇰🇷 🇮🇳 🇵🇰 🇸🇦 🇦🇪 🇪🇬 🇩🇪 🇫🇷 🇮🇹 🇪🇸 🇬🇧 🇺🇸 🇨🇦 🇧🇷 🇦🇷 🇦🇺 🇸🇪 🇬🇷 🇨🇭 🇵🇹' },
    smileys: { ic: '😀', t: 'Smayliklar', s: '😀 😂 🥰 😍 😎 🤩 🥳 😇 🤔 😴 🤯 😱 😡 🥶 🤠 🤡 👻 👽 🤖 😬 😈 🙈 🤓 😜 🥺 😭 🤗 🤫 😷 🤑' },
    nature: { ic: '🌳', t: 'Tabiat', s: '🌲 🌴 🌵 🍀 🍁 🍄 🌻 🌷 🌾 🌿 🌺 🌈 ☀️ 🌙 ⭐ ⚡ ❄️ 🔥 🌊 💧 ⛰️ 🌋 🏝️ 🌪️ ☁️ 🌍 🐚 🌸 ⛄ 🌱' }
  };
  function symbols(theme) {
    var s = (THEMES[theme] || THEMES.shashka).s;
    if (s.indexOf(' ') >= 0) return s.split(' ').filter(Boolean);
    return Array.from(s).reduce(function (a, c) { if (/[‍️]/.test(c) && a.length) { a[a.length - 1] += c; } else a.push(c); return a; }, []);
  }
  var SIZES = [{ k: '4x6', w: 4, h: 6, t: '4×6', p: 12, r: 3 }, { k: '6x6', w: 6, h: 6, t: '6×6', p: 18, r: 5 }];
  var LV = [{ k: 0, t: '😊 Oson', mem: 0.35 }, { k: 1, t: '😐 O‘rta', mem: 0.65 }, { k: 2, t: '🔥 Qiyin', mem: 0.92 }];
  var TCS = [{ k: 30, t: '30 s', s: 'har yurishga' }, { k: '2+2', t: '2+2', s: '2 daq + 2 s' }, { k: '3+2', t: '3+2', s: '3 daq + 2 s' }, { k: '5+3', t: '5+3', s: '5 daq + 3 s' }];
  var FC = { '2+2': { b: 120e3, i: 2e3 }, '3+2': { b: 180e3, i: 2e3 }, '5+3': { b: 300e3, i: 3e3 } };   // ⏱ har o'yinchining o'z soati: b — boshida, i — har yurishdan keyin
  var RULES = [{ k: 'streak', t: '🔥 Seriya bonusi', d: '3 ta juftlik ketma-ket topilsa +1' }, { k: 'shuffle', t: '🔀 Aralashtirish', d: 'Har 5 ta xatodan keyin 2 karta joy almashadi' }, { k: 'black', t: '💀 Qora karta', d: 'Uni topgan raqibdan 1 ochko oladi' }];
  var CFG = { size: '4x6', theme: 'shashka', mode: 'bot', lv: 1, tc: 30, rules: {} };
  try { var sv = JSON.parse(localStorage.getItem('spMemCfg2') || 'null'); if (sv) for (var k in CFG) if (sv[k] !== undefined) CFG[k] = sv[k]; } catch (e) {}
  if (!SIZES.some(function (z) { return z.k === CFG.size; })) CFG.size = '4x6';
  if (!THEMES[CFG.theme]) CFG.theme = 'shashka';
  if (!TCS.some(function (t) { return t.k === CFG.tc; })) CFG.tc = 30;   // eski tanlovlar (∞, 10 s, 20 s, ⚡ 2 daqiqa) — 30 s ga
  if (!CFG.rules || typeof CFG.rules !== 'object') CFG.rules = {};
  function saveCfg() { try { localStorage.setItem('spMemCfg2', JSON.stringify(CFG)); } catch (e) {} }
  // 🎮 mini o'yinlar markazi (mghub.js) shu sozlamalarni ishlatadi: doska va rasmlar
  window.spMemCfg = function (p) { if (p) { if (p.size && SIZES.some(function (z) { return z.k === p.size; })) CFG.size = p.size; if (p.theme && THEMES[p.theme]) CFG.theme = p.theme; saveCfg(); } return CFG; };
  window.spMemThemes = { T: THEMES, syms: symbols };
  function sizeOf(k) { return SIZES.filter(function (z) { return z.k === k; })[0] || SIZES[0]; }

  function css() {
    if (document.getElementById('spMemCss')) return;
    var s = document.createElement('style'); s.id = 'spMemCss';
    s.textContent =
      '#spMem{position:fixed;inset:0;z-index:2147482600;overflow-y:auto;color:#fff;font-family:Roboto,system-ui,sans-serif;background:radial-gradient(circle at 50% 0,#1f4a8a 0,#0d1f45 50%,#060d22 100%);padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 40px;box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;overscroll-behavior:none}' +
      '#spMem .top{display:flex;align-items:center;gap:10px;margin-bottom:10px}#spMem .bk{width:40px;height:40px;border-radius:12px;border:0;background:#ffffff1a;color:#fff;font-size:26px;line-height:1}' +
      '#spMem h2{margin:0;font-size:22px;flex:1}#spMem .cd{background:#ffffff12;border-radius:16px;padding:12px;margin:10px 0}' +
      '#spMem .lb{font-size:14px;opacity:.85;margin:12px 0 6px}#spMem .row{display:flex;gap:8px;flex-wrap:wrap}' +
      '#spMem .op{flex:1;min-width:70px;border:0;border-radius:12px;padding:12px 6px;background:#26344f;color:#fff;font:600 15px system-ui;position:relative}#spMem .op.on{background:linear-gradient(#3fa34d,#2b7a36);box-shadow:0 0 0 2px #8ff09a inset}' +
      '#spMem .op small{display:block;font-weight:400;font-size:11px;opacity:.75;margin-top:2px}' +
      '#spMem select{width:100%;padding:12px;border-radius:12px;border:0;background:#26344f;color:#fff;font:600 16px system-ui;appearance:none;-webkit-appearance:none;background-image:linear-gradient(45deg,transparent 50%,#fff 50%),linear-gradient(135deg,#fff 50%,transparent 50%);background-position:calc(100% - 20px) 50%,calc(100% - 14px) 50%;background-size:6px 6px;background-repeat:no-repeat}' +
      '#spMem input{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:0;background:#26344f;color:#fff;font:700 18px system-ui;letter-spacing:3px;text-transform:uppercase;text-align:center}' +
      '#spMem .go{display:block;width:100%;margin-top:16px;padding:15px;border:0;border-radius:14px;background:linear-gradient(90deg,#2e9d3a,#5cb85c);color:#fff;font:800 20px system-ui;letter-spacing:1px;box-shadow:0 4px 14px #0007}#spMem .go.g2{background:#26344f;font-size:17px;margin-top:10px}' +
      '#spMem .hud{display:flex;justify-content:space-between;align-items:center;gap:6px;margin:6px 0 10px;font-weight:700}#spMem .hud span{background:#ffffff14;border-radius:10px;padding:6px 10px;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:40%}#spMem .hud .turn{box-shadow:0 0 0 2px #ffd54f inset}' +
      '#spMem .tb{height:6px;border-radius:3px;background:#ffffff1a;overflow:hidden;margin:-4px 0 10px}#spMem .tb i{display:block;height:100%;background:linear-gradient(90deg,#ffd54f,#ff7043);transition:width .25s linear}' +
      '#spMem .bd{display:grid;gap:var(--g);width:100%;max-width:var(--mw);margin:0 auto;perspective:800px}' +
      '#spMem .c{position:relative;aspect-ratio:1;cursor:pointer}#spMem .c>b,#spMem .c>u{position:absolute;inset:0;border-radius:var(--r);display:flex;align-items:center;justify-content:center;backface-visibility:hidden;-webkit-backface-visibility:hidden;transition:transform .35s}' +
      '#spMem .c>b{background:linear-gradient(145deg,#3b5ba8,#22397a);box-shadow:inset 0 0 0 2px #ffffff22,0 2px 4px #0006}#spMem .c>b:after{content:"♛";opacity:.25;font-size:calc(var(--f) * .8)}' +
      '#spMem .c>u{text-decoration:none;background:#fdf6e3;color:#222;font-size:var(--f);font-weight:800;transform:rotateY(180deg);box-shadow:0 2px 6px #0007}' +
      '#spMem .c.up>b{transform:rotateY(180deg)}#spMem .c.up>u{transform:rotateY(0)}#spMem .c.ok>u{background:#c8f7c5;box-shadow:0 0 0 2px #3fa34d inset}#spMem .c.ok.bt>u{background:#ffd9cf;box-shadow:0 0 0 2px #e0533d inset}#spMem .c.ok{animation:spMemP .4s}' +
      '@keyframes spMemP{50%{transform:scale(1.12)}}#spMem .msg{text-align:center;min-height:22px;margin:10px 0;font-weight:600}#spMem .end{text-align:center}#spMem .end .big{font-size:52px}' +
      '#spMem .rl{display:flex;align-items:center;gap:10px;background:#26344f;border-radius:12px;padding:10px 12px;margin:6px 0;cursor:pointer}#spMem .rl b{display:block;font-size:15px}#spMem .rl small{opacity:.7;font-size:12px}#spMem .rl .sw{margin-left:auto;width:44px;height:26px;border-radius:13px;background:#3a4560;position:relative;flex:none}#spMem .rl .sw:after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .2s}#spMem .rl.on .sw{background:#3fa34d}#spMem .rl.on .sw:after{left:21px}' +
      '#spMem .tour{display:flex;align-items:center;gap:12px;background:linear-gradient(110deg,#6b3a00,#c27c0e);border:1px solid #ffd27a;border-radius:16px;padding:12px 14px;margin:6px 0 4px;cursor:pointer;box-shadow:0 0 16px #ffb34744}#spMem .tour b{display:block;font-size:17px}#spMem .tour small{opacity:.85;font-size:12px}' +
      '#spMem .ev{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:5;background:#000c;border-radius:16px;padding:14px 20px;font:800 20px system-ui;text-align:center;animation:spMemE 1.6s forwards;pointer-events:none}@keyframes spMemE{0%{opacity:0;transform:translate(-50%,-50%) scale(.6)}15%{opacity:1;transform:translate(-50%,-50%) scale(1.05)}80%{opacity:1}100%{opacity:0}}' +
      '#spMem table{width:100%;border-collapse:collapse;font-size:14px}#spMem td{padding:6px 4px;border-bottom:1px solid #ffffff14}#spMem tr.me td{color:#ffd54f;font-weight:700}' +
      '#spMem .code{font:900 34px system-ui;letter-spacing:6px;text-align:center;margin:8px 0;color:#ffd54f}' +
      // ⏱ 2+2 / 3+2 soatlari va 💬 chat tugmasi (gchat.js) — Xotira oynasi ustida, yuqori o'ngda
      '#spMem .ck{display:flex;justify-content:space-between;gap:8px;margin:-4px 0 10px}#spMem .ck span{min-width:86px;text-align:center;padding:5px 10px;border-radius:10px;background:#ffffff14;font:800 18px system-ui;font-variant-numeric:tabular-nums}#spMem .ck span.on{background:#ffd54f;color:#1a1a1a}#spMem .ck span.lo{background:#e0533d;color:#fff}' +
      '#gcB{display:none!important}#gcX{z-index:2147482660!important}' +
      // ⬇️ pastki tugmalar (shashka xonasidagidek): Chat, Taslim, Durang; durang taklifi — ular ustida
      '#mmBar{position:fixed;left:0;right:0;bottom:0;z-index:2147482620;display:none;justify-content:space-around;align-items:flex-start;padding:8px 6px calc(env(safe-area-inset-bottom,0px) + 8px);background:#0b1631;box-shadow:0 -6px 18px rgba(0,0,0,.35)}' +
      '#mmBar button{all:unset;flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;color:#cfd8ee;font:600 12.5px system-ui,sans-serif;position:relative;-webkit-tap-highlight-color:transparent}' +
      '#mmBar button i{width:50px;height:50px;border-radius:14px;display:flex;align-items:center;justify-content:center;color:#fff}#mmBar button i svg{width:26px;height:26px;stroke-width:2.4}' +
      '#mmBar [data-bb=chat] i{background:linear-gradient(135deg,#6f86f2,#7b52d6);box-shadow:0 5px 12px rgba(111,100,230,.4)}#mmBar [data-bb=res] i,#mmBar [data-bb=draw] i{background:linear-gradient(180deg,#ffa726,#fb8c00);box-shadow:0 5px 12px rgba(251,140,0,.38)}' +
      '#mmBar button.off{opacity:.38}#mmBar .bd{position:absolute;top:-4px;left:calc(50% + 14px);min-width:18px;height:18px;border-radius:9px;background:#e04a3a;color:#fff;font:700 11px/18px system-ui,sans-serif;text-align:center;padding:0 4px;box-sizing:border-box}#mmBar .bd[hidden]{display:none}' +
      '#mmDraw{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 90px);z-index:2147482630;width:min(94vw,520px);box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:12px;background:#1f2d55;color:#fff;font:600 14px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.45)}' +
      '#mmDraw span{flex:1;line-height:1.35}#mmDraw button{border:0;border-radius:10px;padding:9px 12px;font:700 14px system-ui,sans-serif;color:#fff;background:#3fa34d}#mmDraw [data-n]{background:#5b2330}';
    document.head.appendChild(s);
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  var ov = null, opts = {}, G = {}, WS = null, NET = null;
  function stopAll() { G.over = true; if (G.tm) clearInterval(G.tm); if (G.tt) clearTimeout(G.tt); if (G.bt) clearInterval(G.bt); if (G.ft) clearInterval(G.ft); }
  function close() { stopAll(); netLeave(); if (ov) ov.remove(); ov = null; }
  function shell() { css(); if (!document.getElementById('spMemTidy')) { var _s = document.createElement('style'); _s.id = 'spMemTidy'; _s.textContent = "#spMem .top{margin-bottom:6px!important}#spMem .top h2{font-size:20px!important}#spMem .bk{width:38px!important;height:38px!important;font-size:18px!important}#spMem .sum{padding:6px 10px!important;font-size:12px!important}#spMem .go{padding:10px 6px!important;font-size:14px!important;min-height:0!important;border-radius:12px!important}#spMem .cd{padding:8px 10px!important}#spMem .lb{font-size:13px!important;margin:8px 0 4px!important}#spMem [data-pl]{min-height:44vh!important;padding:6px 10px!important}#spMem [data-live]{min-height:0!important}#spMem [data-sh]{padding:9px!important;font-size:13px!important}"; document.head.appendChild(_s); } if (!ov) { ov = document.createElement('div'); ov.id = 'spMem'; document.body.appendChild(ov); } }

  // ---------------- menyu = 🎮 Xotira o'yin zali: sozlamalar tepada, zaldagi o'yinchilar, tasodifiy raqib, jonli efir
  var SETO = false, SETO2 = false, PLT = null;
  function stopPoll() { if (PLT) clearInterval(PLT); PLT = null; HALL = false; }
  function menu() {
    shell(); stopAll(); netLeave(); stopPoll(); CFG.rules = {};
    var z = sizeOf(CFG.size), th = THEMES[CFG.theme] || THEMES.shashka, tcx = TCS.filter(function (t) { return t.k === CFG.tc; })[0] || TCS[0];
    var h = '<div class="top"><button class="bk" data-x>‹</button><h2>🧠 ' + T('Xotira') + '</h2><button class="bk" data-snd style="font-size:20px">' + (SND ? '🔊' : '🔇') + '</button><button class="bk" data-set style="font-size:20px' + (SETO ? ';background:#3fa34d' : '') + '">⚙️</button></div>';
    // sozlamalar qisqacha (bosilsa ochiladi)
    h += '<div class="cd sum" data-set2 style="display:none;align-items:center;gap:8px;cursor:pointer;padding:10px 12px"><span style="flex:1">📐 <b>' + z.t + '</b> · ' + th.ic + ' ' + T(th.t) + ' · ' + T(tcx.t) + rulesTxt(CFG.rules) + ' · 🤖 ' + T(LV[CFG.lv].t) + '</span><span style="opacity:.7">' + (SETO ? '▲' : '⚙️ ▼') + '</span></div>';
    if (SETO) {
      h += '<div class="cd" style="margin-top:-4px"><div class="lb" style="margin-top:0">📐 ' + T('Doska') + '</div><div class="row">';
      SIZES.forEach(function (zz) { h += '<button class="op' + (CFG.size === zz.k ? ' on' : '') + '" data-s="' + zz.k + '">' + zz.t + '<small>' + zz.p + ' ' + T('juftlik') + ' · 🪙' + zz.r + '</small></button>'; });
      h += '</div><div class="lb">🤖 ' + T('Bot xotirasi') + '</div><div class="row">';
      LV.forEach(function (l) { h += '<button class="op' + (CFG.lv === l.k ? ' on' : '') + '" data-l="' + l.k + '">' + T(l.t) + '</button>'; });
      h += '</div><div class="lb">⏱ ' + T('Vaqt') + '</div><div class="row">';
      TCS.forEach(function (t) { h += '<button class="op' + (CFG.tc === t.k ? ' on' : '') + '" data-t="' + t.k + '">' + T(t.t) + '<small>' + T(t.s) + '</small></button>'; });
      h += '</div><div class="lb">🎨 ' + T('Rasmlar') + '</div><select data-th>';
      for (var k in THEMES) h += '<option value="' + k + '"' + (CFG.theme === k ? ' selected' : '') + '>' + THEMES[k].ic + '  ' + T(THEMES[k].t) + '</option>';
      h += '</select></div>';
    }
    h += '<div class="row" style="margin-top:4px"><button class="go" data-rnd style="flex:1;margin-top:0">' + T('Tasodifiy raqib') + '</button><button class="go g2" data-bot style="flex:1;margin-top:0;font-size:18px">🤖 ' + T('Bot bilan') + '</button></div>';
    h += '<div data-hmsg></div>';
    h += '<div class="lb" style="display:flex;justify-content:space-between"><span>🟢 ' + T('O‘yin zali') + ' <span data-pn></span></span><span style="opacity:.7;font-size:12px">' + T('o‘yinchini taklif qiling') + '</span></div><div data-pl class="cd" style="padding:4px 10px;margin-top:0"><div style="text-align:center;padding:10px;opacity:.7">⏳</div></div>';
    h += '<button class="go g2" data-sh style="margin-top:4px">📤 ' + T('Guruhga yoki do‘stga yuborish') + '</button>';
    h += '<div class="lb">📺 ' + T('Jonli efir') + '</div><div data-live class="cd" style="padding:4px 10px;margin-top:0"><div style="text-align:center;padding:10px;opacity:.7">⏳</div></div>';
    h += '<div class="tour" data-tour style="display:none"><span style="font-size:30px">🏆</span><div><b>' + T('Kunlik turnir') + '</b><small>' + T('6×6 · kam yurish yutadi · top-3 ga 100/60/30 🪙') + '</small></div><span style="margin-left:auto;font-size:24px">›</span></div>';
    h += '<div class="cd" style="display:none">' + T('Kartalarni ochib, bir xil juftliklarni toping. Juftlik topsangiz — yana yurasiz. Ko‘p juftlik yig‘gan yutadi!') + '</div>';
    ov.innerHTML = h;
    var q = function (s) { return ov.querySelector(s); };
    q('[data-x]').onclick = close;
    q('[data-snd]').onclick = function () { SND = !SND; try { localStorage.setItem('spMemSnd', SND ? '1' : '0'); } catch (e) {} this.textContent = SND ? '🔊' : '🔇'; if (SND) snd('ok'); };
    q('[data-set]').onclick = q('[data-set2]').onclick = function () { SETO = !SETO; menu(); };
    if (q('[data-more]')) q('[data-more]').onclick = function () { SETO2 = !SETO2; menu(); };
    if (q('[data-th]')) q('[data-th]').onchange = function () { CFG.theme = this.value; saveCfg(); menu(); };
    [].forEach.call(ov.querySelectorAll('[data-s]'), function (b) { b.onclick = function () { CFG.size = b.getAttribute('data-s'); saveCfg(); menu(); }; });
    [].forEach.call(ov.querySelectorAll('[data-l]'), function (b) { b.onclick = function () { CFG.lv = +b.getAttribute('data-l'); saveCfg(); menu(); }; });
    [].forEach.call(ov.querySelectorAll('[data-t]'), function (b) { b.onclick = function () { var v = b.getAttribute('data-t'); CFG.tc = FC[v] ? v : +v; saveCfg(); menu(); }; });
    [].forEach.call(ov.querySelectorAll('[data-rule]'), function (b) { b.onclick = function () { var k = b.getAttribute('data-rule'); CFG.rules[k] = !CFG.rules[k]; saveCfg(); menu(); }; });
    q('[data-tour]').onclick = function () { stopPoll(); tourMenu(); };
    q('[data-bot]').onclick = function () { stopPoll(); startBot(); };
    q('[data-rnd]').onclick = function () {   // qayta bosilsa — qidiruv bekor
      if (NET && NET.bg && NET.pend.all) return bgCancel();
      if (NET && NET.bg && NET.code) { NET.pend.all = 1; sendN({ type: 'mmInviteAll', code: NET.code }); bgUi(); return; }
      bgCreate({ all: 1 });
    };
    q('[data-sh]').onclick = function () { if (NET && NET.bg && NET.code) shareNow(NET.code); else bgCreate({ share: 1 }); };
    // zal va jonli efirni har 4 soniyada yangilash
    HALL = true;
    var poll = function () { sendN({ type: 'mmPlayers', init: (tg && tg.initData) || '' }); sendN({ type: 'mmLive' }); };
    bgUi();
    net(poll); PLT = setInterval(function () { if (!ov || !HALL) return stopPoll(); if (WS && WS.readyState === 1) poll(); else net(poll); }, 4000);
  }
  var HALL = false;
  function hallPlayers(m) {
    var pl = ov && ov.querySelector('[data-pl]'); if (!pl) return;
    var pn = ov.querySelector('[data-pn]'); if (pn) pn.textContent = '· ' + m.list.length;
    if (!m.list.length) { pl.innerHTML = '<div style="text-align:center;padding:10px;opacity:.75">😔 ' + T('Hozir zalda hech kim yo‘q. Guruhga yuboring yoki bot bilan o‘ynang!') + '</div>'; return; }
    pl.innerHTML = m.list.map(function (p) { return '<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.08)"><span style="flex:1;text-align:left">' + (p.busy ? '🎮 ' : '🟢 ') + esc(p.name) + (p.busy ? ' <small style="opacity:.6">' + T('o‘yinda') + '</small>' : '') + '</span><button class="op" style="flex:none;min-width:90px;padding:9px 10px" data-inv="' + esc(p.uid) + '" data-nm="' + esc(p.name) + '"' + (NET && NET.bg && NET.sentTo[p.uid] ? ' disabled>✅ ' + T('Yuborildi') : '>' + T('Taklif')) + '</button></div>'; }).join('');
    [].forEach.call(pl.querySelectorAll('[data-inv]'), function (b) { b.onclick = function () {
      var uid = b.getAttribute('data-inv');
      if (NET && NET.bg && NET.code) { sendN({ type: 'mmInvite', code: NET.code, toUid: uid }); NET.sentTo[uid] = 1; b.textContent = '⏳'; b.disabled = true; }
      else { bgCreate({ to: uid, name: b.getAttribute('data-nm') }); b.textContent = '⏳'; b.disabled = true; }
    }; });
  }
  function hallLive(m) {
    var lv = ov && ov.querySelector('[data-live]'); if (!lv) return;
    if (!m.list.length) { lv.innerHTML = '<div style="text-align:center;padding:10px;opacity:.75">' + T('Hozir hech kim o‘ynamayapti') + '</div>'; return; }
    lv.innerHTML = m.list.map(function (g) { return '<div data-w="' + esc(g.code) + '" style="display:flex;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.08);cursor:pointer"><span style="flex:1;text-align:left">🔴 <b>' + esc(g.a) + '</b> ' + g.sa + ' : ' + g.sb + ' <b>' + esc(g.b) + '</b> <small style="opacity:.6">' + esc(g.size.replace('x', '×')) + '</small></span><span style="opacity:.75;font-size:13px">👁 ' + g.v + '</span><button class="op" style="flex:none;min-width:80px;padding:8px 10px">' + T('Ko‘rish') + '</button></div>'; }).join('');
    [].forEach.call(lv.querySelectorAll('[data-w]'), function (e) { e.onclick = function () { netWatch(e.getAttribute('data-w')); }; });
  }

  // ---------------- doska chizish (umumiy)
  function boardHtml(z, cards) {
    var gap = z.w === 6 ? 6 : 8, f = z.w === 6 ? 28 : 34, mw = z.w === 6 ? 520 : 400;
    var h = '<div class="bd" style="grid-template-columns:repeat(' + z.w + ',1fr);--g:' + gap + 'px;--f:' + f + 'px;--r:10px;--mw:' + mw + 'px">';
    for (var i = 0; i < z.w * z.h; i++) {
      var c = cards[i];
      h += '<div class="c' + (c ? (c.up ? ' up' : '') + (c.ok ? ' up ok' + (c.bt ? ' bt' : '') : '') : '') + '" data-i="' + i + '"><b></b><u>' + (c && c.s ? esc(c.s) : '') + '</u></div>';
    }
    return h + '</div>';
  }
  function timerBar(left, tot) { return tot ? '<div class="tb"><i data-tbar style="width:' + Math.max(0, Math.min(100, left / tot * 100)) + '%"></i></div>' : ''; }

  // ---------------- 🤖 bot bilan (o'yinchi 0 — siz, 1 — bot)
  function evShow(t) { if (!ov) return; var d = document.createElement('div'); d.className = 'ev'; d.innerHTML = t; ov.appendChild(d); setTimeout(function () { d.remove(); }, 1700); }
  function evText(ev, mine) {
    var o = [];
    String(ev || '').split(',').forEach(function (e) {
      if (e === 'steal') o.push('💀 ' + (mine ? T('Qora karta! Raqibdan 1 ochko oldingiz') : T('Qora karta! Raqib sizdan 1 ochko oldi')));
      else if (e === 'black') o.push('💀 ' + T('Qora karta!'));
      else if (e === 'bonus') o.push('🔥 ' + (mine ? T('Seriya bonusi +1!') : T('Raqibga seriya bonusi +1')));
      else if (e === 'shuffle') o.push('🔀 ' + T('2 ta karta joy almashdi!'));
      else if (e === 'timeout') o.push('⏰ ' + T('Vaqt tugadi — navbat o‘tdi'));
      else if (e === 'flag') o.push('⏰ ' + (mine ? T('Vaqtingiz tugadi!') : T('Raqibning vaqti tugadi!')));
    });
    return o.join('<br>');
  }
  function startBot() {
    var z = sizeOf(CFG.size);
    G = { z: z, S: MemCore.newGame({ pairs: z.p, symbols: symbols(CFG.theme), rules: CFG.rules }), mv: 0, busy: false, mem: {}, over: false, lv: CFG.lv, tc: CFG.tc, t0: Date.now() };
    G.fc = FC[G.tc] || null; G.run = 0; G.flag = null; if (G.fc) G.clk = [G.fc.b, G.fc.b];
    if (G.tc < 0) { G.bEnd = Date.now() + (-G.tc) * 1000; G.bt = setInterval(function () { var left = G.bEnd - Date.now(), e = ov && ov.querySelector('[data-blz]'); if (e) e.textContent = '⚡ ' + Math.max(0, Math.ceil(left / 1000)) + ' s'; if (left <= 0) { clearInterval(G.bt); if (!G.over) { G.S.over = true; check(true); } } }, 250); }
    drawBot();
  }
  function cardsOf(S, me) { var c = []; for (var i = 0; i < S.deck.length; i++) c.push({ s: S.deck[i], up: S.up.indexOf(i) >= 0, ok: !!S.done[i], bt: S.done[i] && S.done[i] - 1 !== me }); return c; }
  function drawBot() {
    var z = G.z;
    var h = '<div class="top"><button class="bk" data-x>‹</button><h2>' + T('Xotira') + ' · ' + z.t + '</h2><button class="bk" data-r style="font-size:20px">↻</button></div>' +
      '<div class="hud"><span data-pme>🧑 ' + T('Siz') + ': <b data-sme>0</b></span><span data-st></span><span data-pbot>🤖 ' + T('Bot') + ': <b data-sbot>0</b></span></div>' +
      (G.fc ? '<div class="ck"><span data-ck="0">' + fmtC(G.clk[0]) + '</span><span data-ck="1">' + fmtC(G.clk[1]) + '</span></div>'   // ⏱ chapda — siz, o'ngda — bot
        : G.tc < 0 ? '<div style="text-align:center;font-weight:800;margin:-4px 0 8px" data-blz>⚡ ' + (-G.tc) + ' s</div>' : timerBar(1, G.tc > 0 ? G.tc : 0)) +
      boardHtml(z, cardsOf(G.S, 0)) + '<div class="msg" data-msg></div>';
    ov.innerHTML = h;
    ov.querySelector('[data-x]').onclick = menu;
    ov.querySelector('[data-r]').onclick = function () { stopAll(); startBot(); };
    [].forEach.call(ov.querySelectorAll('[data-i]'), function (e) { e.onclick = function () { tap(+e.getAttribute('data-i')); }; });
    hud(); turnStart();
  }
  function el(i) { return ov && ov.querySelector('[data-i="' + i + '"]'); }
  function hud() {
    if (!ov) return;
    var q = function (s) { return ov.querySelector(s); }; if (!q('[data-sme]')) return;
    var S = G.S, me = S.turn === 0;
    q('[data-sme]').textContent = S.sc[0]; q('[data-sbot]').textContent = S.sc[1];
    q('[data-pme]').className = me && !G.over ? 'turn' : ''; q('[data-pbot]').className = !me && !G.over ? 'turn' : '';
    q('[data-st]').textContent = G.over ? '🏁 ' + T('Tugadi') : me ? '👉 ' + T('Navbat sizda') : '🤖 ' + T('Bot o‘ylayapti…');
  }
  function redraw() {   // aralashtirishdan keyin kartalar mazmuni yangilanadi
    var S = G.S; for (var i = 0; i < S.deck.length; i++) { var e = el(i); if (e) { e.querySelector('u').textContent = S.deck[i]; e.className = 'c' + (S.done[i] ? ' up ok' + (S.done[i] === 2 ? ' bt' : '') : S.up.indexOf(i) >= 0 ? ' up' : ''); e.setAttribute('data-i', i); } }
  }
  // ⏱ 2+2 / 3+2 / 5+3 (bot bilan): navbatdagi tomonning soati yuradi, har yurishdan keyin +i soniya; soati tugasa qolgan juftliklar raqibga o'tadi
  function fShow() {
    [0, 1].forEach(function (k) {
      var e = ov && ov.querySelector('[data-ck="' + k + '"]'); if (!e) return;
      var on = !!G.run && G.S.turn === k, left = G.clk[k] - (on ? Date.now() - G.run : 0);
      e.textContent = fmtC(left); e.className = (on ? 'on' : '') + (left < 10000 ? ' lo' : '');
    });
  }
  function fStart() {
    if (G.ft) clearInterval(G.ft); G.run = Date.now(); fShow();
    G.ft = setInterval(function () {
      if (G.over || !G.run) return clearInterval(G.ft);
      var t = G.S.turn, left = G.clk[t] - (Date.now() - G.run);
      fShow();
      if (left <= 0 && !G.busy) { clearInterval(G.ft); G.clk[t] = 0; G.run = 0; fShow(); fFlag(t); }
    }, 200);
  }
  function fStop() { if (!G.fc || !G.run) return; var t = G.S.turn; G.clk[t] = Math.max(0, G.clk[t] - (Date.now() - G.run)) + G.fc.i; G.run = 0; if (G.ft) clearInterval(G.ft); fShow(); }
  function fFlag(t) {
    var S = G.S, o = 1 - t, n = 0; S.up = [];
    for (var i = 0; i < S.deck.length; i++) if (!S.done[i]) { S.done[i] = o + 1; n++; }
    S.sc[o] += n / 2; S.over = true; G.flag = t; redraw(); evShow(evText('flag', t === 0)); check(true);
  }
  function turnStart() {
    if (G.tm) clearInterval(G.tm); if (G.over) return;
    if (G.fc) fStart();
    if (G.S.turn === 1) { setTimeout(botTurn, 650); return; }
    if (!(G.tc > 0)) return;
    var end = Date.now() + G.tc * 1000;
    G.tm = setInterval(function () {
      var left = end - Date.now(), bar = ov && ov.querySelector('[data-tbar]');
      if (bar) bar.style.width = Math.max(0, left / (G.tc * 1000) * 100) + '%';
      if (left <= 0 && !G.busy) {
        clearInterval(G.tm);
        G.S.up.forEach(function (x) { var e = el(x); if (e) e.classList.remove('up'); });
        MemCore.timeout(G.S); evShow(evText('timeout')); hud(); turnStart();
      }
    }, 200);
  }
  function remember(i) { if (Math.random() < LV[G.lv].mem) G.mem[i] = G.S.deck[i]; else delete G.mem[i]; }
  function flip(i) {
    var S = G.S, who = S.turn, pre = S.up.slice(), r = MemCore.flip(S, i);
    if (!r) return false;
    var e = el(i); if (e) e.classList.add('up'); hap(); snd('flip'); remember(i);
    if (r.match === true || r.match === false) fStop();   // yurish tugadi — soat to'xtaydi (+i soniya)
    if (r.match === true) {
      G.mv++; G.busy = true;
      var a = pre[0], b = i;
      delete G.mem[a]; delete G.mem[b];
      setTimeout(function () { [a, b].forEach(function (x) { var e2 = el(x); if (e2) { e2.classList.add('ok'); if (who === 1) e2.classList.add('bt'); } }); G.busy = false; hap('ok'); snd('ok'); if (r.ev.length) evShow(evText(r.ev.join(','), who === 0)); hud(); if (!check()) turnStart(); }, 380);
    } else if (r.match === false) {
      G.mv++; G.busy = true; if (G.tm) clearInterval(G.tm); setTimeout(function () { snd('no'); }, 380);
      var up = S.up.slice();
      setTimeout(function () {
        up.forEach(function (x) { var e2 = el(x); if (e2) e2.classList.remove('up'); });
        var t = MemCore.endTurn(S); G.busy = false; hap('no');
        if (t.shuffled) { t.shuffled.forEach(function (x) { delete G.mem[x]; }); setTimeout(function () { redraw(); t.shuffled.forEach(function (x) { var e3 = el(x); if (e3) { e3.style.animation = 'spMemP .5s 2'; } }); evShow(evText('shuffle')); }, 380); }
        hud(); turnStart();
      }, who === 1 ? 1100 : 850);
    }
    return true;
  }
  function tap(i) { if (G.over || G.busy || G.S.turn !== 0) return; flip(i); }
  function botTurn() {
    var S = G.S;
    if (G.over || S.turn !== 1 || G.busy || !ov) return;
    var left = []; for (var i = 0; i < S.deck.length; i++) if (!S.done[i]) left.push(i);
    if (!left.length) return;
    var seen = {}, pair = null;
    for (var k in G.mem) { var v = G.mem[k]; if (S.done[k]) continue; if (seen[v] != null) { pair = [seen[v], +k]; break; } seen[v] = +k; }
    var first = pair ? pair[0] : null;
    if (first == null) { var unk = left.filter(function (x) { return G.mem[x] == null; }); var pool = unk.length ? unk : left; first = pool[Math.floor(Math.random() * pool.length)]; }
    flip(first);
    setTimeout(function () {
      if (G.over || !ov) return;
      var sec = pair ? pair[1] : null;
      if (sec == null) { for (var k2 in G.mem) if (+k2 !== first && !S.done[k2] && G.mem[k2] === S.deck[first]) { sec = +k2; break; } }
      if (sec == null) { var rest = left.filter(function (x) { return x !== first && G.mem[x] == null; }); if (!rest.length) rest = left.filter(function (x) { return x !== first; }); sec = rest[Math.floor(Math.random() * rest.length)]; }
      flip(sec);
    }, 750);
  }
  function check(force) {
    if ((!G.S.over && !force) || G.over) return false;
    stopAll(); if (G.bt) clearInterval(G.bt); G.over = true; hud();
    var w = MemCore.winner(G.S), win = w === 0, draw = w === -1;
    setTimeout(function () {
      endCard(win ? '🏆' : draw ? '🤝' : '🤖', (G.flag == null && force ? '⚡ ' + T('Vaqt tugadi!') + '<br>' : '') + (win ? T('Siz yutdingiz!') : draw ? T('Durang!') : T('Bot yutdi')), G.S.sc[0] + ' : ' + G.S.sc[1] +
        (G.flag != null ? '<br><small>⏰ ' + T(G.flag === 0 ? 'Vaqtingiz tugadi — qolgan juftliklar botga o‘tdi' : 'Botning vaqti tugadi — qolgan juftliklar sizga o‘tdi') + '</small>' : ''), function () { stopAll(); startBot(); });
      api('/api/memori/done', { n: G.z.k, mode: 'bot', lv: G.lv, mv: Math.max(G.mv, G.z.p), ms: Date.now() - G.t0, win: win, me: G.S.sc[0], bot: G.S.sc[1] }).then(function (d) {
        var rw = ov && ov.querySelector('[data-rw]'); if (!d || !rw) return;
        var t = []; if (d.gain) t.push('+' + d.gain + ' 🪙'); if (d.capped) t.push(T('Bugungi tanga limiti tugadi'));
        rw.textContent = t.join(' · '); if (d.gain && opts.onCoins) try { opts.onCoins(d.gain); } catch (e) {}
      });
    }, 500);
    return true;
  }
  function endCard(ic, title, sub, again, o) {   // o: { quiet — ovoz va aylantirishsiz (qayta chizilganda), back: [matn, fn] }
    o = o || {};
    if (ic === '🏆' && !o.quiet) setTimeout(function () { snd('win'); }, 250);
    var m = ov && ov.querySelector('[data-msg]'); if (!m) return;
    m.innerHTML = '<div class="cd end"><div class="big">' + ic + '</div><b style="font-size:20px">' + title + '</b><div style="margin-top:6px;font-size:18px">' + sub + '</div><div data-rw style="margin-top:6px;color:#ffd54f"></div>' +
      (again ? '<button class="go" data-again>↻ ' + T('Yana o‘ynash') + '</button>' : '') + '<button class="go g2" data-menu>' + (o.back ? o.back[0] : '☰ ' + T('Menyu')) + '</button></div>';
    if (again) m.querySelector('[data-again]').onclick = again;
    m.querySelector('[data-menu]').onclick = o.back ? o.back[1] : menu;
    if (!o.quiet) m.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ---------------- 🏆 kunlik turnir (kartalar serverda, har ochish — so'rov)
  function fmtT(ms) { var x = Math.floor(ms / 1000); return Math.floor(x / 60) + ':' + ('0' + x % 60).slice(-2); }
  function tourMenu() {
    shell(); stopAll(); netLeave();
    ov.innerHTML = '<div class="top"><button class="bk" data-x>‹</button><h2>🏆 ' + T('Kunlik turnir') + '</h2></div><div class="cd" style="text-align:center">⏳</div>';
    ov.querySelector('[data-x]').onclick = menu;
    api('/api/memori/tour').then(function (d) {
      if (!ov || !d || d.error) { if (ov) ov.querySelector('.cd').textContent = '⚠️ ' + T('Yuklanmadi'); return; }
      var left = Math.max(0, d.ends - Date.now()), hh = Math.floor(left / 3600e3), mm = Math.floor(left % 3600e3 / 60e3);
      var h = '<div class="top"><button class="bk" data-x>‹</button><h2>🏆 ' + T('Kunlik turnir') + '</h2></div>' +
        '<div class="cd" style="font-size:14px;line-height:1.45">' + T('6×6 doska, 18 juftlik. Hamma juftliklarni eng kam yurishda toping — teng bo‘lsa, tezroq tugatgan yuqorida.') + '<br>🎁 ' + T('Sovrin:') + ' 🥇' + d.prize[0] + ' · 🥈' + d.prize[1] + ' · 🥉' + d.prize[2] + ' 🪙<br>⏳ ' + T('Tugashiga:') + ' ' + hh + ' ' + T('soat') + ' ' + mm + ' ' + T('daqiqa') + '</div>';
      if (d.me) h += '<div class="cd" style="text-align:center">' + T('Sizning eng yaxshi natijangiz') + ': <b>' + d.me.mv + ' ' + T('yurish') + ' · ' + fmtT(d.me.ms) + '</b><br>' + T('O‘rin') + ': <b>' + d.rank + '</b> / ' + d.players + '</div>';
      h += d.tries > 0 ? '<button class="go" data-start>▶ ' + T('BOSHLASH') + ' (' + d.tries + ' ' + T('urinish qoldi') + ')</button>' : '<div class="cd" style="text-align:center">✅ ' + T('Bugungi 3 urinish tugadi. Ertaga yana!') + '</div>';
      h += '<div class="cd"><b>📊 ' + T('Bugungi jadval') + '</b>' + (d.top.length ? '<table>' + d.top.map(function (r, i) { return '<tr' + (r.me ? ' class="me"' : '') + '><td>' + (i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1) + '</td><td>' + esc(r.name) + '</td><td style="text-align:right">' + r.mv + ' · ' + fmtT(r.ms) + '</td></tr>'; }).join('') + '</table>' : '<div style="opacity:.7;margin-top:6px">' + T('Hali hech kim o‘ynamadi — birinchi bo‘ling!') + '</div>') + '</div>';
      if (d.last && d.last.length) h += '<div class="cd"><b>🏅 ' + T('Kechagi g‘oliblar') + '</b><table>' + d.last.map(function (r, i) { return '<tr><td>' + ['🥇', '🥈', '🥉'][i] + '</td><td>' + esc(r.name) + '</td><td style="text-align:right">+' + r.prize + ' 🪙</td></tr>'; }).join('') + '</table></div>';
      ov.innerHTML = h;
      ov.querySelector('[data-x]').onclick = menu;
      var st = ov.querySelector('[data-start]'); if (st) st.onclick = tourStart;
    });
  }
  function tourStart() {
    api('/api/memori/tour/start', {}).then(function (d) {
      if (!ov) return;
      if (!d || d.error) { tourMenu(); setTimeout(function () { var c = ov && ov.querySelector('.cd'); if (c) c.innerHTML = '⚠️ ' + esc(T((d && d.error) || 'Xato')) + '<br>' + c.innerHTML; }, 600); return; }
      var z = sizeOf('6x6');
      G = { tour: d.id, z: z, open: {}, done: {}, up: [], mv: 0, busy: false, t0: 0, over: false, q: Promise.resolve() };
      var h = '<div class="top"><button class="bk" data-x>‹</button><h2>🏆 ' + T('Turnir') + '</h2></div>' +
        '<div class="hud"><span>🔁 ' + T('Yurish') + ': <b data-mv>0</b></span><span>⏱ <b data-tm>0:00</b></span><span>✅ <b data-pr>0</b>/18</span></div>' +
        boardHtml(z, []) + '<div class="msg" data-msg>' + T('Birinchi kartani bosing — vaqt boshlanadi') + '</div>';
      ov.innerHTML = h;
      ov.querySelector('[data-x]').onclick = function () {
        if (G.over || !G.t0) return tourMenu();
        var q = T('Chiqsangiz bu urinish hisoblanadi. Chiqasizmi?');
        if (tg && tg.showConfirm) tg.showConfirm(q, function (ok) { if (ok) { G.over = true; clearInterval(G.tm); tourMenu(); } }); else { G.over = true; clearInterval(G.tm); tourMenu(); }
      };
      [].forEach.call(ov.querySelectorAll('[data-i]'), function (e) { e.onclick = function () { tourFlip(+e.getAttribute('data-i')); }; });
    });
  }
  function tourFlip(i) {
    if (G.over || G.busy || G.done[i] || G.up.indexOf(i) >= 0 || G.up.length >= 2) return;
    if (!G.t0) { G.t0 = Date.now(); G.tm = setInterval(function () { var t = ov && ov.querySelector('[data-tm]'); if (t) t.textContent = fmtT(Date.now() - G.t0); }, 500); var m0 = ov.querySelector('[data-msg]'); if (m0) m0.textContent = ''; }
    G.up.push(i); if (G.up.length === 2) G.busy = true;
    var e = el(i); if (e) e.classList.add('up'); hap(); snd('flip');
    api('/api/memori/tour/flip', { id: G.tour, i: i }).then(function (r) {
      if (!ov || !r || r.error || r.bad) { G.up = G.up.filter(function (x) { return x !== i; }); if (e) e.classList.remove('up'); G.busy = false; return; }
      if (e) e.querySelector('u').textContent = r.s;
      if (r.mv) { G.mv = r.mv; var mv = ov.querySelector('[data-mv]'); if (mv) mv.textContent = r.mv; }
      if (r.ok) { var pr = G.up.slice(); G.up = []; pr.forEach(function (x) { G.done[x] = 1; var e2 = el(x); if (e2) e2.classList.add('ok'); }); G.busy = false; hap('ok'); snd('ok'); var p2 = ov.querySelector('[data-pr]'); if (p2) p2.textContent = Object.keys(G.done).length / 2; }
      if (r.miss) { var pr2 = G.up.slice(); setTimeout(function () { snd('no'); }, 300); setTimeout(function () { pr2.forEach(function (x) { var e3 = el(x); if (e3) e3.classList.remove('up'); }); G.up = []; G.busy = false; hap('no'); }, 800); }
      if (r.done) {
        G.over = true; clearInterval(G.tm);
        var m = ov.querySelector('[data-msg]');
        m.innerHTML = '<div class="cd end"><div class="big">🏆</div><b style="font-size:20px">' + T('Tayyor!') + '</b><div style="margin-top:6px;font-size:18px">' + r.done.mv + ' ' + T('yurish') + ' · ⏱ ' + fmtT(r.done.ms) + '</div>' +
          '<div style="margin-top:6px;color:#ffd54f">' + (r.record ? '🏅 ' + T('Yangi shaxsiy rekord!') + ' · ' : '') + T('O‘rin') + ': ' + r.rank + '</div><button class="go" data-menu>📊 ' + T('Jadvalga qaytish') + '</button></div>';
        m.querySelector('[data-menu]').onclick = tourMenu; m.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }

  // ---------------- 👥 do'st bilan (onlayn)
  function wsUrl() { return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host; }
  function net(cb) {
    if (WS && WS.readyState === 1) return cb();
    try { if (WS) WS.close(); } catch (e) {}
    WS = new WebSocket(wsUrl());
    WS.onopen = cb;
    WS.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } onNet(m); };
    WS.onclose = function () { if (NET && NET.code && ov && !NET.left) setTimeout(function () { if (NET && !NET.left) net(function () { WS.send(JSON.stringify(joinMsg(NET.code))); }); }, 1500); };
  }
  // 🎨 markaz o'yinida har kim o'z rasmlarini ko'radi — tanlangan to'plam serverga yuboriladi (boshqa xonalarda e'tiborsiz)
  function joinMsg(code) { return { type: 'mmJoin', init: (tg && tg.initData) || '', code: code, th: CFG.theme, syms: symbols(CFG.theme) }; }
  function sendN(o) { if (WS && WS.readyState === 1) WS.send(JSON.stringify(o)); }
  function netCreate(pend) {
    stopPoll(); HALL = false;
    shell(); ov.innerHTML = '<div class="top"><button class="bk" data-x>‹</button><h2>👥 ' + T('Do‘st bilan') + '</h2></div><div class="cd" style="text-align:center">⏳ ' + T('Ulanmoqda…') + '</div>';
    ov.querySelector('[data-x]').onclick = menu;
    NET = { left: false, pend: pend || {} };
    net(function () { sendN({ type: 'mmCreate', init: (tg && tg.initData) || '', size: CFG.size, tc: CFG.tc, rules: CFG.rules, theme: CFG.theme, symbols: symbols(CFG.theme) }); });
  }
  // zaldan chiqmasdan (fon rejimida) o'yin yaratish: taklif/so'rov yuboriladi, qabul qilinsa o'yin o'zi boshlanadi
  function bgCreate(pend) {
    NET = { left: false, bg: true, pend: pend || {}, sentTo: {} };
    if (pend && pend.to) NET.sentTo[pend.to] = 1;
    net(function () { sendN({ type: 'mmCreate', init: (tg && tg.initData) || '', size: CFG.size, tc: CFG.tc, rules: CFG.rules, theme: CFG.theme, symbols: symbols(CFG.theme) }); });
    bgUi();
  }
  function bgCancel() { if (NET && NET.code) sendN({ type: 'mmLeave', code: NET.code }); NET = null; bgUi(); }
  function shareNow(code) {
    var u = 'https://t.me/share/url?url=' + encodeURIComponent(shareLink(code)) + '&text=' + encodeURIComponent('🧠 ' + T('Xotira o‘yinini o‘ynaymizmi? Bosing va o‘yinga kiring!'));
    try { if (tg && tg.openTelegramLink) tg.openTelegramLink(u); else window.open(u, '_blank'); } catch (e) { window.open(u, '_blank'); }
  }
  function bgUi(extra) {   // zal ekranidagi holat qatori
    if (!ov || !HALL) return;
    var rb = ov.querySelector('[data-rnd]'), hm = ov.querySelector('[data-hmsg]');
    if (rb) rb.innerHTML = NET && NET.bg && NET.pend.all ? '⏳ ' + T('Raqib qidirilmoqda…') + '<br><small style="font-size:12px;font-weight:600;opacity:.85">' + T('bekor qilish uchun bosing') + '</small>' : '' + T('Tasodifiy raqib');
    if (hm) {
      var t = '';
      if (NET && NET.bg) t = NET.pend.all ? '' + T('Zaldagi hammaga so‘rov yuborildi — kim birinchi qabul qilsa, o‘yin o‘zi boshlanadi.') : NET.pend.share ? '🔗 ' + T('Havola yuborildi — do‘stingiz kirishi bilan o‘yin boshlanadi.') : '📨 ' + T('Taklif yuborildi — qabul qilinishi bilan o‘yin o‘zi boshlanadi.');
      hm.innerHTML = (t ? '<div class="cd" style="display:flex;gap:8px;align-items:center;margin:8px 0 0;border:1px solid #ffd54f55"><span style="flex:1;font-size:14px;line-height:1.4">' + t + (extra ? '<br>' + extra : '') + '</span><button class="op" data-bgx style="flex:none;min-width:0;padding:8px 10px;background:#5b2330">✕</button></div>' : (extra ? '<div class="cd" style="margin:8px 0 0;font-size:14px">' + extra + '</div>' : ''));
      var bx = hm.querySelector('[data-bgx]'); if (bx) bx.onclick = bgCancel;
    }
  }
  function netWatch(code) {
    stopPoll(); HALL = false;
    shell(); ov.innerHTML = '<div class="top"><button class="bk" data-x>‹</button><h2>📺 ' + T('Jonli efir') + '</h2></div><div class="cd" style="text-align:center">⏳ ' + T('Ulanmoqda…') + '</div>';
    ov.querySelector('[data-x]').onclick = menu;
    NET = { code: code, left: false, watch: true };
    net(function () { sendN({ type: 'mmWatch', code: code }); });
  }
  function netJoin(code) {
    stopPoll(); HALL = false;
    shell(); ov.innerHTML = '<div class="top"><button class="bk" data-x>‹</button><h2>👥 ' + T('Do‘st bilan') + '</h2></div><div class="cd" style="text-align:center">⏳ ' + T('Ulanmoqda…') + '</div>';
    ov.querySelector('[data-x]').onclick = menu;
    NET = { code: code, left: false };
    net(function () { sendN(joinMsg(code)); });
  }
  function netLeave() { chatOff(); if (NET && NET.code) { NET.left = true; sendN({ type: NET.watch ? 'mmUnwatch' : 'mmLeave', code: NET.code }); } NET = null; try { if (WS) WS.close(); } catch (e) {} WS = null; }
  // 💬 o'yin chati (gchat.js — Ugolki/Gomoku/Go bilan bir xil)
  var CHL = false, CHI = false;
  function myName() { var s = NET && NET.st; return s && s.players && s.players[s.me] ? s.players[s.me].name : ''; }
  function chatOn(m) {
    if (!window.GCHAT) { if (!CHL) { CHL = true; var sc = document.createElement('script'); sc.src = '/gchat.js?v=1'; sc.onload = function () { if (NET && NET.st && !NET.watch && NET.st.status !== 'wait') chatOn(NET.st); }; document.head.appendChild(sc); } return; }
    if (!CHI) { CHI = true; GCHAT.init(function (t) { if (NET && NET.code && !NET.watch) sendN({ type: 'mmChat', code: NET.code, text: t }); }); GCHAT.onBadge = function (n) { var b = BAR && BAR.querySelector('.bd'); if (b) { b.textContent = n > 9 ? '9+' : n; b.hidden = !n; } }; }
    GCHAT.show(true); GCHAT.set(m.chat || [], myName());
  }
  function chatOff() { try { if (window.GCHAT && CHI) GCHAT.show(false); } catch (e) {} barOff(); }
  // ⬇️ pastki tugmalar: 💬 Chat · 🏳 Taslim · 🤝 Durang (shashka xonasidagi belgilar)
  var BAR = null;
  var SVG = function (p) { return '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  var ICO = {
    chat: SVG('<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>'),
    flag: SVG('<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" fill="currentColor"/><path d="M4 22v-7"/>'),
    hand: SVG('<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/>')
  };
  function barOn(m) {
    if (!BAR) {
      BAR = document.createElement('div'); BAR.id = 'mmBar';
      BAR.innerHTML = '<button data-bb="chat"><i>' + ICO.chat + '</i>' + T('Chat') + '<b class="bd" hidden></b></button><button data-bb="res"><i>' + ICO.flag + '</i>' + T('Taslim') + '</button><button data-bb="draw"><i>' + ICO.hand + '</i>' + T('Durang') + '</button>';
      document.body.appendChild(BAR);
      BAR.querySelector('[data-bb=chat]').onclick = function () { if (window.GCHAT && GCHAT.open) GCHAT.open(); };
      BAR.querySelector('[data-bb=res]').onclick = function () {
        var s = NET && NET.st; if (!s || s.status !== 'play' || s.hold) return;
        var go = function () { if (NET && NET.code) sendN({ type: 'mmResign', code: NET.code }); };
        if (tg && tg.showConfirm) tg.showConfirm(T('Taslim bo‘lasizmi?'), function (ok) { if (ok) go(); }); else go();
      };
      BAR.querySelector('[data-bb=draw]').onclick = function () { var s = NET && NET.st; if (!s || s.status !== 'play' || s.hold || s.dro === s.me) return; sendN({ type: 'mmDraw', code: NET.code }); hap(); };
    }
    BAR.style.display = 'flex';
    var on = m.status === 'play' && !m.hold;
    BAR.querySelector('[data-bb=res]').classList.toggle('off', !on);
    BAR.querySelector('[data-bb=draw]').classList.toggle('off', !on || m.dro === m.me);
    if (ov) ov.style.paddingBottom = 'calc(110px + env(safe-area-inset-bottom,0px))';
    var dr = document.getElementById('mmDraw');
    if (!(on && m.dro != null)) { if (dr) dr.remove(); return; }
    if (!dr) { dr = document.createElement('div'); dr.id = 'mmDraw'; document.body.appendChild(dr); }
    if (m.dro === m.me) { dr.innerHTML = '<span>🤝 ' + T('Durang taklif qilindi — raqib javobi kutilmoqda') + '</span>'; return; }
    dr.innerHTML = '<span>🤝 ' + T('Raqib durang taklif qilyapti') + '</span><button data-y>' + T('Qabul') + '</button><button data-n>' + T('Rad etish') + '</button>';
    dr.querySelector('[data-y]').onclick = function () { sendN({ type: 'mmDraw', code: NET.code }); dr.remove(); };
    dr.querySelector('[data-n]').onclick = function () { sendN({ type: 'mmDrawNo', code: NET.code }); dr.remove(); };
  }
  function barOff() { if (BAR) BAR.style.display = 'none'; var dr = document.getElementById('mmDraw'); if (dr) dr.remove(); if (ov) ov.style.paddingBottom = ''; }
  // ⚙️ o'yin boshlanmagan bo'lsa, stolga birinchi kirgan tanlaydi (server m.cfg: 'edit' — darhol yuboriladi, 'sit' — «Qo‘shilish» bilan)
  function cfgVal(m, mode) { if (mode === 'sit') return (NET.sc = NET.sc || { size: m.size, tc: m.tc, theme: THEMES[m.theme] ? m.theme : CFG.theme }); return { size: m.size, tc: m.tc, theme: THEMES[m.theme] ? m.theme : CFG.theme }; }
  function cfgHtml(m, mode) {
    var v = cfgVal(m, mode);
    var h = '<div class="cd" style="text-align:left"><div class="lb" style="margin-top:0">📐 ' + T('Doska') + '</div><div class="row">';
    SIZES.forEach(function (zz) { h += '<button class="op' + (v.size === zz.k ? ' on' : '') + '" data-cs="' + zz.k + '">' + zz.t + '<small>' + zz.p + ' ' + T('juftlik') + '</small></button>'; });
    h += '</div><div class="lb">⏱ ' + T('Vaqt') + '</div><div class="row">';
    TCS.forEach(function (t) { h += '<button class="op' + (String(v.tc) === String(t.k) ? ' on' : '') + '" data-ct="' + t.k + '">' + T(t.t) + '<small>' + T(t.s) + '</small></button>'; });
    h += '</div><div class="lb">🎨 ' + T('Rasmlar') + '</div><select data-cth>';
    for (var k in THEMES) h += '<option value="' + k + '"' + (v.theme === k ? ' selected' : '') + '>' + THEMES[k].ic + '  ' + T(THEMES[k].t) + '</option>';
    return h + '</select></div>';
  }
  function cfgBind(m, mode) {
    var v = cfgVal(m, mode);
    var apply = function () {
      if (SIZES.some(function (z) { return z.k === v.size; })) CFG.size = v.size; if (TCS.some(function (t) { return t.k === v.tc; })) CFG.tc = v.tc; if (THEMES[v.theme]) CFG.theme = v.theme; saveCfg();
      if (mode === 'edit') sendN({ type: 'mmCfg', code: m.code, size: v.size, tc: v.tc, theme: v.theme, symbols: symbols(v.theme) }); else onNet(NET.st);
      hap();
    };
    [].forEach.call(ov.querySelectorAll('[data-cs]'), function (b) { b.onclick = function () { v.size = b.getAttribute('data-cs'); apply(); }; });
    [].forEach.call(ov.querySelectorAll('[data-ct]'), function (b) { b.onclick = function () { var x = b.getAttribute('data-ct'); v.tc = FC[x] ? x : +x; apply(); }; });
    var s = ov.querySelector('[data-cth]'); if (s) s.onchange = function () { v.theme = this.value; apply(); };
  }
  function tcLbl(tc) { return typeof tc === 'string' && tc.indexOf('+') > 0 ? '⏱ ' + tc : tc > 0 ? '⏱ ' + tc + ' s' : tc < 0 ? '⚡ ' + (-tc / 60) + ' ' + T('daqiqa') : '∞'; }
  function fmtC(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function rulesTxt(r) { r = r || {}; var o = []; if (r.streak) o.push('🔥'); if (r.shuffle) o.push('🔀'); if (r.black) o.push('💀'); return o.length ? ' · ' + o.join(' ') : ''; }
  function shareLink(code) { return (window.TG_APP_LINK || 'https://t.me/DraughtsPRObot/play') + '?startapp=mm_' + code; }
  function onNet(m) {
    if (ov && HALL && m.type === 'mmPlayers') return hallPlayers(m);
    if (ov && HALL && m.type === 'mmLive') return hallLive(m);
    if (!ov || !NET) return;
    if (NET.bg && m.type === 'mmErr') { NET = null; bgUi('⚠️ ' + esc(T(m.msg))); return; }
    if (m.type === 'mmErr') { ov.innerHTML = '<div class="top"><button class="bk" data-x>‹</button><h2>Xotira</h2></div><div class="cd" style="text-align:center">⚠️ ' + esc(T(m.msg)) + '</div><button class="go g2" data-x2>☰ ' + T('Menyu') + '</button>'; ov.querySelector('[data-x]').onclick = menu; ov.querySelector('[data-x2]').onclick = menu; NET = null; return; }
    if (m.type === 'mmAgainAsk') { var mm = ov.querySelector('[data-rw]'); if (mm) mm.textContent = '🔁 ' + T(NET.st && NET.st.mg ? 'Raqib yana o‘ynashni xohlayapti' : 'Do‘stingiz yana o‘ynashni xohlayapti'); return; }
    if (m.type === 'mmChat') { if (window.GCHAT && CHI && !NET.watch) GCHAT.set(m.chat || [], myName()); return; }   // 💬 doska qayta chizilmaydi
    if (m.type === 'mmPlayers') {   // zaldagi onlayn o'yinchilar
      var pl = ov.querySelector('[data-pl]'); if (!pl) return;
      if (!m.list.length) { pl.innerHTML = '<div class="cd" style="text-align:center">😔 ' + T('Hozir o‘yin zalida hech kim yo‘q. Guruhga yuboring!') + '</div>'; return; }
      pl.innerHTML = '<div class="cd" style="padding:6px 10px">' + m.list.map(function (p) { return '<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.08)"><span style="flex:1;text-align:left">' + (p.busy ? '🎮 ' : '🟢 ') + esc(p.name) + (p.busy ? ' <small style="opacity:.6">' + T('o‘yinda') + '</small>' : '') + '</span><button class="op" data-inv="' + esc(p.uid) + '">' + T('Taklif') + '</button></div>'; }).join('') + '</div>';
      [].forEach.call(pl.querySelectorAll('[data-inv]'), function (b) { b.onclick = function () { if (!NET || !NET.code) return; sendN({ type: 'mmInvite', code: NET.code, toUid: b.getAttribute('data-inv') }); b.textContent = '⏳'; b.disabled = true; }; });
      return;
    }
    if (NET.bg && m.type === 'mmInviteAllRes') { if (!m.n) bgUi('😔 ' + T('Zalda hozir bo‘sh o‘yinchi yo‘q. Guruhga yuboring yoki bot bilan o‘ynang!')); return; }
    if (NET.bg && m.type === 'mmInviteRes') { var bb = ov.querySelector('[data-inv="' + m.toUid + '"]'); if (bb) bb.textContent = m.ok ? '✅ ' + T('Yuborildi') : '📴'; return; }
    if (NET.bg && m.type === 'mmDeclined') { bgUi('🙅 ' + esc(m.name) + ' ' + T('taklifni rad etdi')); return; }
    if (m.type === 'mmInviteAllRes') { var an = ov.querySelector('[data-an]'); if (an) an.innerHTML = '<br><small>(' + m.n + ' ' + T('kishiga') + ')</small>'; if (!m.n) { var dc = ov.querySelector('[data-dec]'); if (dc) dc.innerHTML = '<div class="cd" style="text-align:center">😔 ' + T('Zalda hozir hech kim yo‘q. Guruhga yuboring!') + '</div>'; } return; }
    if (m.type === 'mmInviteRes') { var bi = ov.querySelector('[data-inv="' + m.toUid + '"]'); if (bi) bi.textContent = m.ok ? '✅ ' + T('Yuborildi') : '📴 ' + T('Chiqib ketgan'); return; }
    if (m.type === 'mmDeclined') { var pl2 = ov.querySelector('[data-dec]') || ov.querySelector('[data-pl]'); if (pl2) pl2.insertAdjacentHTML('afterbegin', '<div class="cd" style="text-align:center">🙅 ' + esc(m.name) + ' ' + T('taklifni rad etdi') + '</div>'); return; }
    if (m.type !== 'mmState') return;
    NET.code = m.code; NET.st = m;
    var z = sizeOf(m.size), me = m.me, op = 1 - me;
    if (NET.bg && m.status === 'wait') {
      if (!NET.sent) { NET.sent = 1; var pd0 = NET.pend; if (pd0.to) sendN({ type: 'mmInvite', code: m.code, toUid: pd0.to }); if (pd0.all) sendN({ type: 'mmInviteAll', code: m.code }); if (pd0.share) shareNow(m.code); }
      return;
    }
    if (NET.bg && m.status !== 'wait') { NET.bg = false; stopPoll(); hap('ok'); }
    if (m.watch || m.status === 'wait') chatOff();
    if (m.watch) {   // 📺 tomoshabin
      if (m.status === 'wait') {   // guruh kartasi: raqib kutilmoqda — qo'shilish
        var pick = m.canSit && m.cfg === 'sit', pv = pick ? cfgVal(m, 'sit') : m;   // ⚙️ chaqiruvchi ilovada emas — birinchi o'tirgan tanlaydi
        ov.innerHTML = '<div class="top"><button class="bk" data-x>‹</button><h2>🧠 ' + T('Xotira') + '</h2></div>' +
          '<div class="cd" style="text-align:center;line-height:1.5"><div style="font-size:42px">🧠</div><b>' + esc(m.host || '') + '</b> ' + T('raqib kutyapti') + '<div style="opacity:.7;font-size:13px;margin-top:6px">' + sizeOf(pv.size).t + ' · ' + tcLbl(pv.tc) + '</div>' +
          (pick ? '<div style="font-size:13px;margin-top:6px">' + T('Stolga birinchi siz o‘tirasiz — doska, vaqt va rasmlarni tanlang') + '</div>' : '') + '</div>' +
          (pick ? cfgHtml(m, 'sit') : '') +
          (m.canSit ? '<button class="go" data-sit>▶ ' + T('O‘yinga qo‘shilish') + '</button>' : '<div class="cd" style="text-align:center">' + T('Raqib topildi — o‘yin tez orada boshlanadi') + '</div>') +
          '<div class="cd" style="text-align:center;opacity:.75;font-size:13px">' + T('yoki shunchaki tomosha qiling') + ' 👁</div>';
        ov.querySelector('[data-x]').onclick = menu;
        if (pick) cfgBind(m, 'sit');
        var bs = ov.querySelector('[data-sit]'); if (bs) bs.onclick = function () {
          var o = { type: 'mmSit', code: m.code, init: (tg && tg.initData) || '' };
          if (pick && NET.sc) { o.size = NET.sc.size; o.tc = NET.sc.tc; o.theme = NET.sc.theme; o.symbols = symbols(NET.sc.theme); }
          sendN(o); bs.disabled = true; bs.textContent = '⏳';
        };
        return;
      }
      var cw = m.cards.map(function (c) { return c ? { s: c.s, up: !c.o, ok: !!c.o, bt: c.o === 2 } : null; }), Pw = m.players;
      var hw = '<div class="top"><button class="bk" data-x>‹</button><h2>📺 ' + T('Jonli efir') + ' · ' + z.t + '</h2><span style="opacity:.8">👁 ' + (m.viewers || 1) + '</span></div>' +
        '<div class="hud"><span class="' + (m.turn === 0 && m.status === 'play' ? 'turn' : '') + '">🟢 ' + esc(Pw[0] ? Pw[0].name : '') + ': <b>' + (Pw[0] ? Pw[0].sc : 0) + '</b></span><span>' + (m.status === 'over' ? '🏁' : '⚔️') + '</span><span class="' + (m.turn === 1 && m.status === 'play' ? 'turn' : '') + '">🔴 ' + esc(Pw[1] ? Pw[1].name : '') + ': <b>' + (Pw[1] ? Pw[1].sc : 0) + '</b></span></div>' +
        boardHtml(z, cw) + '<div class="msg">' + (m.status === 'over' ? '🏁 ' + (m.winner === -1 ? T('Durang!') : '🏆 ' + esc(Pw[m.winner] ? Pw[m.winner].name : '') + ' ' + T('yutdi!')) : '👉 ' + esc(Pw[m.turn] ? Pw[m.turn].name : '') + ' ' + T('yurmoqda…')) + '</div>' +
        '<button class="go g2" data-back>☰ ' + T('Zalga qaytish') + '</button>';
      ov.innerHTML = hw; ov.querySelector('[data-x]').onclick = menu; ov.querySelector('[data-back]').onclick = menu;
      return;
    }
    if (m.status === 'wait' && m.players && m.players.length === 2) {   // ikkala o'rin band (guruh kubogi / revansh): ikkinchisi kutilmoqda
      var oth = m.players[1 - me] || {};
      ov.innerHTML = '<div class="top"><button class="bk" data-x>‹</button><h2>⏳ ' + T('Raqib kutilmoqda') + '</h2></div><div class="cd" style="text-align:center;line-height:1.5"><div style="font-size:42px">🧠</div><b>' + esc(oth.name || '') + '</b> ' + T('kirishi bilan o‘yin boshlanadi') + '<div style="opacity:.7;font-size:13px;margin-top:6px">' + z.t + ' · ' + tcLbl(m.tc) + '</div>' + (m.pinged && me === 1 ? '<div style="opacity:.75;font-size:13px;margin-top:8px">📩 ' + T('Unga botdan xabar yuborildi. 3 daqiqada kirmasa, o‘rin bo‘shaydi') + '</div>' : '') + '</div>' +
        (m.cfg === 'edit' ? cfgHtml(m, 'edit') : '') + '<button class="go g2" data-x2>☰ ' + T('Menyu') + '</button>';
      ov.querySelector('[data-x]').onclick = menu; ov.querySelector('[data-x2]').onclick = menu;
      if (m.cfg === 'edit') cfgBind(m, 'edit');
      return;
    }
    if (m.status === 'wait') {
      var link = shareLink(m.code), pd = NET.pend || {};
      if (!NET.sent) {   // yaratilgach: kutilgan amal (taklif / hammaga so'rov / ulashish)
        NET.sent = 1;
        if (pd.to) sendN({ type: 'mmInvite', code: m.code, toUid: pd.to });
        if (pd.all) sendN({ type: 'mmInviteAll', code: m.code });
        if (pd.share) setTimeout(function () { var b = ov && ov.querySelector('[data-sh]'); if (b) b.click(); }, 200);
      }
      var stx = pd.all ? '' + T('Zaldagi barcha o‘yinchilarga so‘rov yuborildi. Kim birinchi qabul qilsa — o‘sha bilan o‘ynaysiz!') + ' <span data-an></span>'
        : pd.to ? '📨 <b>' + esc(pd.name || '') + '</b> ' + T('ga taklif yuborildi. Javobini kuting…') : '⏳ ' + T('Do‘stingiz kutilmoqda…');
      ov.innerHTML = '<div class="top"><button class="bk" data-x>‹</button><h2>⏳ ' + T('Raqib kutilmoqda') + '</h2></div>' +
        '<div class="cd" style="text-align:center;line-height:1.5"><div style="font-size:38px">🧠</div>' + stx + '<div style="opacity:.7;font-size:13px;margin-top:6px">' + z.t + ' · ' + tcLbl(m.tc) + rulesTxt(m.rules) + '</div></div>' +
        (m.cfg === 'edit' ? cfgHtml(m, 'edit') : '') + '<div data-dec></div><button class="go g2" data-hall>🎮 ' + T('Yana o‘yinchi taklif qilish') + '</button><div data-pl></div>' +
        '<button class="go g2" data-sh>📤 ' + T('Guruhga yoki do‘stga yuborish') + '</button><button class="go g2" data-cancel style="background:#5b2330">❌ ' + T('Bekor qilish') + '</button>';
      ov.querySelector('[data-x]').onclick = menu; ov.querySelector('[data-cancel]').onclick = menu;
      ov.querySelector('[data-sh]').onclick = function () {
        var txt = '🧠 ' + T('Xotira o‘yinini o‘ynaymizmi? Bosing va o‘yinga kiring!');
        var u = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(txt);
        try { if (tg && tg.openTelegramLink) tg.openTelegramLink(u); else window.open(u, '_blank'); } catch (e) { window.open(u, '_blank'); }
      };
      if (m.cfg === 'edit') cfgBind(m, 'edit');   // ⚙️ do'st kutilmoqda — doska, vaqt, rasmlarni o'zgartirish mumkin
      ov.querySelector('[data-hall]').onclick = function () { var pl = ov.querySelector('[data-pl]'); if (pl) pl.innerHTML = '<div class="cd" style="text-align:center">⏳</div>'; sendN({ type: 'mmPlayers', init: (tg && tg.initData) || '' }); };
      return;
    }
    var wasOver = NET.pSt === 'over';
    if (m.cards && m.status !== 'wait') {   // onlayn: o'zgarishga qarab ovoz
      var nUp = 0, nOk = 0; m.cards.forEach(function (c) { if (c) { if (c.o) nOk++; else nUp++; } });
      if (NET.pOk != null) {
        if (nOk > NET.pOk) snd('ok');
        else if (nUp > NET.pUp) { snd('flip'); if (nUp >= 2) setTimeout(function () { snd('no'); }, 380); }
      }
      NET.pOk = nOk; NET.pUp = nUp; NET.pSt = m.status;
    }
    var cards = m.cards.map(function (c) { return c ? { s: c.s, up: !c.o, ok: !!c.o, bt: c.o && c.o - 1 !== me } : null; });
    var P = m.players, myTurn = m.turn === me && m.status === 'play', mg = !!m.mg, OPP = 'Raqib';
    var ck = function (i) { return '<span data-ck="' + i + '" class="' + (m.run && m.turn === i ? 'on' : '') + (m.clk[i] < 10000 ? ' lo' : '') + '">' + fmtC(m.clk[i]) + '</span>'; };
    var timer = m.fc && m.clk ? '<div class="ck">' + ck(me) + ck(op) + '</div>'   // ⏱ 2+2 / 3+2: chapda — siz, o'ngda — raqib
      : m.tc < 0 ? '<div style="text-align:center;font-weight:800;margin:-4px 0 8px" data-blz>⚡ ' + Math.ceil(m.blitz / 1000) + ' s</div>' : timerBar(m.left, m.tc > 0 ? m.tc * 1000 : 0);
    var h = '<div class="top"><button class="bk" data-x>‹</button><h2>' + T('Xotira') + ' · ' + z.t + '</h2></div>' +
      '<div class="hud"><span class="' + (myTurn ? 'turn' : '') + '">🧑 ' + esc(P[me] ? P[me].name : T('Siz')) + ': <b>' + (P[me] ? P[me].sc : 0) + '</b></span><span>' +
      (m.status === 'over' ? '🏁' : myTurn ? '👉 ' + T('Siz') : '⏳') + '</span><span class="' + (!myTurn && m.status === 'play' ? 'turn' : '') + '">' + (P[op] && !P[op].on ? '📴 ' : '👤 ') + esc(P[op] ? P[op].name : '…') + ': <b>' + (P[op] ? P[op].sc : 0) + '</b></span></div>' +
      timer + boardHtml(z, cards) + '<div class="msg" data-msg>' + (m.status === 'play' ? (m.hold ? '⏳ ' + T('Raqib ulanmoqda…') : myTurn ? '👉 ' + T('Navbat sizda') : '⏳ ' + T(OPP + ' yurmoqda…')) : '') + '</div>';
    ov.innerHTML = h;
    var back = function () {   // markaz o'yini: chiqish — mag'lubiyat, shuning uchun so'raladi; keyin markazga qaytadi
      if (!mg) return menu();
      if (m.status !== 'play' || m.hold || !NET || !NET.st || NET.st.status !== 'play') return close();
      var q = T('O‘yindan chiqsangiz, mag‘lubiyat hisoblanadi. Chiqasizmi?');
      if (tg && tg.showConfirm) tg.showConfirm(q, function (ok) { if (ok) close(); }); else close();
    };
    ov.querySelector('[data-x]').onclick = back;
    [].forEach.call(ov.querySelectorAll('[data-i]'), function (e) { e.onclick = function () { if (NET && NET.st && NET.st.turn === NET.st.me && NET.st.status === 'play' && !NET.st.hold) { sendN({ type: 'mmFlip', code: NET.code, i: +e.getAttribute('data-i') }); hap(); } }; });
    if (G.tm) clearInterval(G.tm);
    if (m.ev && m.ev.t) evShow(evText(m.ev.t, m.ev.by === me));
    if (m.status === 'play' && m.tc < 0 && m.blitz) { var bend = Date.now() + m.blitz; G.tm = setInterval(function () { var e = ov && ov.querySelector('[data-blz]'); if (!e) return clearInterval(G.tm); e.textContent = '⚡ ' + Math.max(0, Math.ceil((bend - Date.now()) / 1000)) + ' s'; }, 250); }
    if (m.status === 'play' && m.tc > 0 && m.left) {
      var end = Date.now() + m.left;
      G.tm = setInterval(function () { var bar = ov && ov.querySelector('[data-tbar]'); if (!bar) return clearInterval(G.tm); bar.style.width = Math.max(0, (end - Date.now()) / (m.tc * 1000) * 100) + '%'; }, 200);
    }
    if (m.status === 'play' && m.fc && m.clk && m.run) {   // navbatdagi soat yuradi (server har yurishda aniq qiymatni yuboradi)
      var c0 = Date.now(), base = m.clk[m.turn], ce = ov.querySelector('[data-ck="' + m.turn + '"]');
      G.tm = setInterval(function () { if (!ce || !ce.isConnected) return clearInterval(G.tm); var left = base - (Date.now() - c0); ce.textContent = fmtC(left); ce.className = 'on' + (left < 10000 ? ' lo' : ''); }, 200);
    }
    if (m.status !== 'wait' && !m.watch) { chatOn(m); barOn(m); }   // 💬 · 🏳 · 🤝
    if (m.status === 'over') {
      var win = m.winner === me, draw = m.winner === -1, toHub = mg ? { back: ['‹ ' + T('Mini o‘yinlar'), close], quiet: wasOver } : { quiet: wasOver };
      if (m.ns) endCard('😴', T('Raqib o‘yinga kirmadi'), '<small>' + T('Reyting o‘zgarmaydi') + '</small>', null, toHub);
      else endCard(win ? '🏆' : draw ? '🤝' : '😔', win ? T('Siz yutdingiz!') : draw ? T('Durang!') : T(OPP + ' yutdi'),
        (P[me] ? P[me].sc : 0) + ' : ' + (P[op] ? P[op].sc : 0) + (m.quit != null ? '<br><small>' + T(m.quit === me ? (m.qwhy === 'resign' ? 'Siz taslim bo‘ldingiz' : 'Siz o‘yindan chiqdingiz') : (m.qwhy === 'resign' ? 'Raqib taslim bo‘ldi' : 'Raqib o‘yindan chiqdi')) + '</small>' : '') + (m.agreed ? '<br><small>' + T('Kelishilgan durang') + '</small>' : '') +
          (m.flag != null ? '<br><small>⏰ ' + (m.flag === me ? T('Vaqtingiz tugadi — qolgan juftliklar raqibga o‘tdi') : T('Raqibning vaqti tugadi — qolgan juftliklar sizga o‘tdi')) + '</small>' : '') +
          (m.rt ? '<br><span style="font-size:16px;font-weight:800">' + (m.rt.capped ? '<small style="font-weight:600;opacity:.8">⭐ Bugun shu raqib bilan reytingli o‘yinlar tugadi (kuniga 3 ta)</small>' : '⭐ ' + m.rt.from + ' → ' + m.rt.to + ' <span style="color:' + (m.rt.to >= m.rt.from ? '#4ade80' : '#f87171') + '">' + (m.rt.to >= m.rt.from ? '+' : '') + (m.rt.to - m.rt.from) + '</span>') + '</span>' : ''),   // ⭐ mini o'yin reytingi (mgplay.js)
        function () { sendN({ type: 'mmAgain', code: NET.code }); var b = ov.querySelector('[data-again]'); if (b) b.textContent = '⏳ ' + T(OPP + ' kutilmoqda…'); }, toHub);
      var rw = ov.querySelector('[data-rw]'); if (rw && m.gain && m.gain[me]) { rw.textContent = '+' + m.gain[me] + ' 🪙'; if (opts.onCoins && !NET.paid) { NET.paid = 1; try { opts.onCoins(m.gain[me]); } catch (e) {} } }
      if (m.status === 'over') NET.paid = NET.paid || 0;
    } else if (NET) NET.paid = 0;
  }

  window.spMemoriClose = function () { if (ov) close(); };
  window.spMemori = function (o) {
    if (!window.MemCore) { var sc = document.createElement('script'); sc.src = '/memcore.js?v=1'; sc.onload = function () { window.spMemori(o); }; document.head.appendChild(sc); return; }
    opts = o || {};
    if (ov) { stopAll(); netLeave(); ov.remove(); ov = null; }
    if (opts.join) return netJoin(String(opts.join).toUpperCase());
    menu();
  };
  // havola orqali kirish: startapp=mm_KOD
  try {
    var sp = tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param;
    var mjoin = /^mm_([A-Z0-9]{6})$/i.exec(sp || '');
    if (mjoin && !window.__mmJoined) { window.__mmJoined = 1; setTimeout(function () { window.spMemori({ join: mjoin[1] }); }, 1200); }
  } catch (e) {}
})();
