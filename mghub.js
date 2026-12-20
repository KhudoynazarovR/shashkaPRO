/* mghub.js — 🎮 Mini o'yinlar markazi: 🧠 Xotira, 🏁 Ugolki, ⭕ Gomoku, ⚪ Go 9×9.
   Markaz: o'yin plitkalari (reyting + hozir o'ynayotganlar), 🏆 shohsupa (o'yin bo'yicha) va o'rningiz.
   O'yin sahifasi: reytingingiz, vaqt, «▶ O‘ynash» (raqib qidirish), «👥 Do‘stni chaqirish», kutayotganlar (Qo‘shilish),
   onlayn o'yinchilar (⚔ Chaqirish), 📖 qoidalar. Chaqiruv oynasi: Qabul / Rad (Telegramga ham boradi).
   Server — mgplay.js: zal ulanishi orqali (window.__lbSend → mg… xabarlar), javoblar lobbyclient.js → window.spMgMsg. */
;(function () {
  if (window.spMgHub) return;
  var G = {
    mm: { ic: '🧠', n: 'Xotira', s: 'Juftliklarni toping', bg: '#3b82f6,#1e3a8a', ib: '#bfdbfe,#3b82f6', tcs: ['30', '2+2', '3+2', '5+3'] },
    ug: { ic: '🏁', n: 'Ugolki', s: 'Burchakdan burchakka', bg: '#ef4444,#991b1b', ib: '#fecaca,#ef4444', tcs: ['3+2', '5+3', '10+0'] },
    gomoku: { ic: '⭕', n: 'Gomoku', s: '5 talik', bg: '#14b8a6,#115e59', ib: '#99f6e4,#14b8a6', tcs: ['1+1', '3+2', '5+3'] },
    go: { ic: '⚪', n: 'Go 9×9', s: 'Hudud uchun kurash', bg: '#f59e0b,#92400e', ib: '#fde68a,#f59e0b', tcs: ['3+2', '5+3', '10+5'] }
  };
  var ORD = ['mm', 'ug', 'gomoku', 'go'];
  var RULES = {
    mm: ['Kartalar yopiq holda aralashtirilgan, har birining jufti bor. Doska: 4×6 (12 juftlik) yoki 6×6 (18 juftlik).', 'Navbatingizda 2 ta kartani ochasiz: bir xil bo‘lsa — 1 ochko va yana yurasiz, har xil bo‘lsa — kartalar yopiladi, navbat raqibga o‘tadi.', 'Hamma juftliklar topilganda ko‘p ochko to‘plagan yutadi, teng bo‘lsa — durang.', '30 s — har yurishga 30 soniya. Vaqt tugasa, navbat raqibga o‘tadi.', '2+2, 3+2 va 5+3 — har o‘yinchining o‘z soati: 2, 3 yoki 5 daqiqa, har yurishdan keyin +2 soniya (5+3 da +3). Soati tugagan o‘yinchining qolgan juftliklari raqibga o‘tadi.', 'Rasmlarni har kim o‘zi tanlaydi: raqibingiz boshqa rasmlarni ko‘rishi mumkin.'],
    ug: ['Doska 8×8. Har tomonda 12 ta dona: oqlar chap yuqori, qoralar o‘ng pastki burchakda (3×4).', 'Dona 1 katak yonga, oldinga yoki orqaga yuradi (diagonal emas) yoki yonidagi dona ustidan bo‘sh katakka sakraydi — bir yurishda ketma-ket bir necha marta. Urish yo‘q.', 'Hamma 12 donani raqib burchagiga birinchi olib kirgan yutadi. Oq to‘ldirsa, qoraga bitta yurish beriladi — u ham to‘ldirsa, durang.', '40-yurishdan keyin o‘z uyida dona qolgan yoki donasini uyiga qaytargan o‘yinchi yutqazadi. 80 yurishdan keyin manzilga ko‘proq dona kiritgan yutadi.'],
    gomoku: ['Doska 15×15. Qora boshlaydi, navbat bilan bittadan tosh qo‘yiladi.', 'Gorizontal, vertikal yoki diagonal bo‘yicha 5 ta (yoki ko‘proq) toshni qatorga birinchi tergan yutadi.', 'Doska to‘lib qolsa — durang.'],
    go: ['Doska 9×9, qora boshlaydi. Tosh chiziqlar kesishgan nuqtaga qo‘yiladi va surilmaydi.', 'Raqib toshlarini har tomondan o‘rab olsangiz (bo‘sh nuqtasi qolmasa), ular olib tashlanadi.', 'Ko qoidasi: oldingi holatni darhol takrorlab bo‘lmaydi.', 'Ikkala o‘yinchi ketma-ket «Pas» desa, hisob: toshlar + o‘ralgan hudud, oqqa 7.5 ochko (komi). Ko‘p ochko to‘plagan yutadi.']
  };
  var RNOTE = '⭐ Reyting: do‘st bilan onlayn o‘yinlar hisoblanadi. Bir raqib bilan kuniga 3 ta o‘yin, juda qisqa o‘yin va kelmaganlik hisoblanmaydi.';
  var INFO = null, cur = null, qSt = null, outV = null, inV = {}, pollT = 0, tickT = 0;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { return ''; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function send(m) { if (window.__lbSend) window.__lbSend(m); }
  function hap(t) { try { Telegram.WebApp.HapticFeedback.impactOccurred(t || 'light'); } catch (e) {} }
  function tcs(g) { return (INFO && INFO.games && INFO.games[g] && INFO.games[g].tcs) || G[g].tcs; }
  var DEF = { mm: '30', ug: '3+2', gomoku: '3+2', go: '5+3' };   // eng ko'p o'ynaladigan vaqt — birinchi kirganda shu tanlanadi
  function tcOf(g) { var L = tcs(g), t = ls('mgTc_' + g); return L.indexOf(t) >= 0 ? t : L.indexOf(DEF[g]) >= 0 ? DEF[g] : L[0]; }
  function tcTxt(g, t) { return '⏱ ' + (g === 'mm' && t === '30' ? '30 s' : t); }
  // 🧠 Xotira: doska va rasmlar (memori.js bilan bir xil sozlama — localStorage spMemCfg2; rasmlar ro'yxati memori.js da)
  var SZ = [{ k: '4x6', t: '4×6', p: 12 }, { k: '6x6', t: '6×6', p: 18 }];
  var TH = [['shashka', '♟', 'Shashka'], ['animals', '🐶', 'Hayvonlar'], ['fruits', '🍐', 'Mevalar'], ['romantic', '🌹', 'Romantik'], ['letters', '🔤', 'Harflar'], ['sport', '⚽', 'Sport'],
    ['transport', '🚗', 'Transport'], ['food', '🍔', 'Taomlar'], ['flags', '🌍', 'Bayroqlar'], ['smileys', '😀', 'Smayliklar'], ['nature', '🌳', 'Tabiat']];
  var MMSUB = { '30': 'har yurishga', '2+2': '2 daq + 2 s', '3+2': '3 daq + 2 s', '5+3': '5 daq + 3 s' };
  function memCfg(p) {
    if (window.spMemCfg) return window.spMemCfg(p);
    var c = {}; try { c = JSON.parse(localStorage.getItem('spMemCfg2') || '{}') || {}; } catch (e) {}
    if (p) { for (var k in p) c[k] = p[k]; try { localStorage.setItem('spMemCfg2', JSON.stringify(c)); } catch (e) {} }
    return c;
  }
  function szOf() { var s = memCfg().size; return s === '6x6' ? '6x6' : '4x6'; }
  function thOf() { var t = memCfg().theme; return TH.some(function (x) { return x[0] === t; }) ? t : 'shashka'; }
  function setTxt(g, tc, sz) { return (g === 'mm' ? String(sz || '4x6').replace('x', '×') + ' · ' : '') + tcTxt(g, tc); }
  function rt(o) { return o ? o.r + (o.p ? '<i>?</i>' : '') : '1500<i>?</i>'; }
  var COL = ['#2563eb', '#db2777', '#16a34a', '#9333ea', '#ea580c', '#0891b2', '#ca8a04', '#dc2626'];
  function av(uid, name, sz, has) {
    var h = 0, s = String(uid || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return '<span class="mg-av" style="width:' + sz + 'px;height:' + sz + 'px;font-size:' + Math.round(sz * .4) + 'px;background:' + COL[h % COL.length] + '">' + esc(String(name || '?').trim().charAt(0).toUpperCase() || '?') +
      (has ? '<img src="/api/av/' + encodeURIComponent(uid) + '" alt="" onerror="this.remove()">' : '') + '</span>';
  }
  function bgOf() { var b = getComputedStyle(document.body); return 'background-color:' + b.backgroundColor + ';background-image:' + b.backgroundImage + ';background-size:' + b.backgroundSize + ';background-repeat:' + b.backgroundRepeat + ';background-attachment:fixed'; }

  var GLs = 'background:var(--spCard,rgba(14,22,82,.84));border:1px solid var(--spLine,rgba(232,196,106,.28));box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 8px 22px rgba(0,0,0,.28)';
  var GR = 'linear-gradient(180deg,#5fbf4a,#3a8f2e)';
  var css = document.createElement('style'); css.id = 'mgCss';
  css.textContent =
    '.mgO{position:fixed;inset:0;z-index:99998;overflow-y:auto;-webkit-overflow-scrolling:touch;color:#fff;box-sizing:border-box;padding:calc(14px + env(safe-area-inset-top,0px)) 14px calc(96px + env(safe-area-inset-bottom,0px))}' +
    '.mgO *{box-sizing:border-box}.mgO .mg-hd{display:flex;align-items:center;gap:12px;margin-bottom:14px}.mgO .mg-bk{width:42px;height:42px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-size:24px;flex:none;cursor:pointer;' + GLs + '}' +
    '.mgO .mg-hd b{font-size:22px;font-weight:800;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mgO .mg-ru{font-size:13px;font-weight:700;padding:8px 12px;border-radius:12px;cursor:pointer;flex:none;' + GLs + '}' +
    '.mgO .mg-h{display:flex;justify-content:space-between;align-items:baseline;margin:4px 2px 10px;font-weight:700;font-size:16px}.mgO .mg-h a{font-size:12px;font-weight:600;color:#e8c46a;cursor:pointer}.mgO .mg-cnt{font-style:normal;font-size:12px;font-weight:800;background:#16a34a;border-radius:9px;padding:1px 7px;margin-left:6px;vertical-align:2px}' +
    '.mg-av{position:relative;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;color:#fff;font-weight:800;box-shadow:0 0 0 2px #e8c46a;flex:none;overflow:hidden}.mg-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
    '.mgO .mg-gr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:18px}' +
    '.mgO .mg-t{position:relative;border-radius:20px;padding:13px;min-height:158px;display:flex;flex-direction:column;justify-content:space-between;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 5px 0 rgba(0,0,0,.28),0 10px 18px rgba(0,0,0,.25);transition:transform .12s}.mgO .mg-t:active{transform:scale(.97)}' +
    '.mgO .mg-ic{width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:27px;box-shadow:inset 0 1px 0 rgba(255,255,255,.55),0 4px 8px rgba(0,0,0,.28)}' +
    '.mgO .mg-ar{position:absolute;right:12px;top:12px;width:28px;height:28px;border-radius:50%;background:rgba(0,0,0,.22);display:flex;align-items:center;justify-content:center;font-size:17px}' +
    '.mgO .mg-t b{display:block;font-size:17px;font-weight:800;line-height:1.15;margin-top:8px}.mgO .mg-t small{display:block;margin-top:2px;font-size:11.5px;opacity:.9}' +
    '.mgO .mg-cp{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}.mgO .mg-cp span{font-size:12px;font-weight:800;padding:5px 9px;border-radius:10px;background:rgba(0,0,0,.25);white-space:nowrap}.mgO i{font-style:normal;opacity:.5;font-size:.72em;margin-left:1px}' +
    '.mgO .mg-tb{display:flex;gap:6px;margin-bottom:6px}.mgO .mg-tb span{flex:1;text-align:center;padding:7px 0;border-radius:10px;font-size:12.5px;font-weight:700;cursor:pointer;' + GLs + '}.mgO .mg-tb span.on{background:#3a2a05;border-color:#f59e0b;color:#ffd54a}' +
    '.mgO .mg-pod{display:flex;align-items:flex-end;gap:8px;margin:28px 0 8px}.mgO .mg-pl{flex:1;display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0}.mgO .mg-pa{position:relative;margin-bottom:5px}.mgO .mg-cr{position:absolute;left:50%;top:-21px;transform:translateX(-50%);font-size:22px}' +
    '.mgO .mg-pl b{font-size:13.5px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mgO .mg-pl small{font-size:12px;font-weight:800;color:#ffd54a;margin-bottom:5px}' +
    '.mgO .mg-st{width:100%;border-radius:14px 14px 4px 4px;display:flex;flex-direction:column;align-items:center;padding-top:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 6px 14px rgba(0,0,0,.3)}.mgO .mg-st span{font-size:20px}.mgO .mg-st em{font-style:normal;font-size:20px;font-weight:900;opacity:.85}' +
    '.mgO .mg-p1 .mg-st{height:92px;background:linear-gradient(180deg,#fcd34d,#b45309)}.mgO .mg-p2 .mg-st{height:70px;background:linear-gradient(180deg,#e5e7eb,#6b7280)}.mgO .mg-p3 .mg-st{height:54px;background:linear-gradient(180deg,#fdba74,#9a3412)}.mgO .mg-pl.mg-e{opacity:.35}' +
    '.mgO .mg-me{display:flex;align-items:center;gap:10px;padding:11px 14px;border-radius:14px;margin-top:8px;background:rgba(63,163,77,.18);border:1px solid rgba(63,163,77,.45);font-size:14.5px}.mgO .mg-me em{font-style:normal;font-weight:800;opacity:.75;min-width:26px}.mgO .mg-me span{flex:1;font-weight:700}' +
    '.mgO .mg-nt{margin:8px 4px 0;font-size:12px;color:var(--spMute,#cdbfae);text-align:center;line-height:1.4}' +
    '.mgO .mg-hero{display:flex;align-items:center;gap:14px;padding:14px;border-radius:20px;margin-bottom:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 5px 0 rgba(0,0,0,.28),0 10px 18px rgba(0,0,0,.25)}.mgO .mg-hero .mg-ic{width:62px;height:62px;font-size:36px;border-radius:18px}' +
    '.mgO .mg-hero small{display:block;font-size:12px;opacity:.85}.mgO .mg-hero b{display:block;font-size:28px;font-weight:900;line-height:1.1}.mgO .mg-hero em{display:block;font-style:normal;font-size:12px;opacity:.9;margin-top:2px}' +
    '.mgO .mg-lb{font-size:12px;font-weight:700;color:var(--spMute,#cdbfae);margin:0 2px 8px;letter-spacing:.3px}.mgO .mg-ts{display:flex;gap:6px;margin-bottom:12px}.mgO .mg-ts span{flex:1;text-align:center;padding:10px 0;border-radius:12px;font-size:15px;font-weight:800;cursor:pointer;' + GLs + '}.mgO .mg-ts span.on{background:#3a2a05;border-color:#f59e0b;color:#ffd54a}' +
    '.mgO .mg-ts span small{display:block;font-size:10.5px;font-weight:600;opacity:.75;margin-top:2px}.mgO .mg-ts.mm span{padding:8px 0 7px}' +
    '.mgO .mg-th{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:14px}.mgO .mg-th span{text-align:center;padding:7px 2px 6px;border-radius:12px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' + GLs + '}' +
    '.mgO .mg-th span b{display:block;font-size:22px;line-height:1.2;margin-bottom:1px}.mgO .mg-th span.on{background:#3a2a05;border-color:#f59e0b;color:#ffd54a}' +
    '.mgO .mg-go{display:flex;flex-direction:column;align-items:center;padding:12px;border-radius:18px;font-size:20px;font-weight:900;cursor:pointer;background:' + GR + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 5px 0 #2a6b20;margin-bottom:10px;user-select:none}.mgO .mg-go small{font-size:12px;font-weight:700;opacity:.9}.mgO .mg-go:active{transform:translateY(2px)}' +
    '.mgO .mg-go.q{background:linear-gradient(180deg,#d4a017,#a16207);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 5px 0 #6b4006}' +
    '.mgO .mg-fr{display:flex;align-items:center;justify-content:center;gap:8px;padding:12px;border-radius:14px;font-size:15px;font-weight:800;margin-bottom:16px;cursor:pointer;' + GLs + '}' +
    '.mgO .mg-rw{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:14px;margin-bottom:7px;' + GLs + '}.mgO .mg-rw .mg-tx{flex:1;min-width:0}.mgO .mg-rw .mg-tx b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mgO .mg-rw .mg-tx small{font-size:12px;color:var(--spMute,#cdbfae)}' +
    '.mgO .mg-jb{font-size:13px;font-weight:800;padding:8px 12px;border-radius:11px;background:#3fa34d;cursor:pointer;flex:none}.mgO .mg-em{padding:12px;border-radius:14px;font-size:13px;color:var(--spMute,#cdbfae);text-align:center;margin-bottom:12px;' + GLs + '}' +
    '.mgO .mg-onl{display:flex;gap:8px;overflow-x:auto;margin:0 -14px 10px;padding:2px 14px 6px;scrollbar-width:none}.mgO .mg-onl::-webkit-scrollbar{display:none}' +
    '.mgO .mg-pc{flex:0 0 112px;border-radius:14px;padding:10px 6px 8px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;' + GLs + '}.mgO .mg-aw{position:relative;margin-bottom:3px}.mgO .mg-dot{position:absolute;right:0;bottom:1px;width:11px;height:11px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 2px #2a1d14}' +
    '.mgO .mg-pc b{font-size:12.5px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mgO .mg-pc small{font-size:11px;font-weight:700;color:#ffd54a}.mgO .mg-pc .mg-bz{font-size:10.5px;color:var(--spMute,#cdbfae);max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:4px}' +
    '.mgO .mg-ch{margin-top:5px;font-size:11.5px;font-weight:800;padding:6px 9px;border-radius:9px;background:#3fa34d;cursor:pointer}' +
    // oynalar (chaqiruv, javob kutish, qoidalar, ro'yxat)
    '.mgM{position:fixed;inset:0;z-index:2147482700;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;color:#fff;box-sizing:border-box}.mgM *{box-sizing:border-box}' +
    '.mgM .mg-md{width:100%;max-width:420px;border-radius:24px;padding:20px 18px 18px;text-align:center;background:var(--spFade,#1f160f);border:1px solid var(--spLine,rgba(232,196,106,.35));box-shadow:0 20px 50px rgba(0,0,0,.6)}' +
    '.mgM .mg-k{font-size:13px;font-weight:700;color:#e8c46a;letter-spacing:.4px}.mgM .mg-who{display:flex;flex-direction:column;align-items:center;gap:6px;margin:16px 0 12px}.mgM .mg-who b{font-size:19px}.mgM .mg-who small{font-size:13px;color:#ffd54a;font-weight:800}' +
    '.mgM .mg-gp{display:inline-flex;align-items:center;gap:8px;padding:9px 16px;border-radius:14px;font-size:17px;font-weight:900;box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 4px 0 rgba(0,0,0,.3)}.mgM .mg-gp em{font-style:normal;font-size:14px;font-weight:800;background:rgba(0,0,0,.25);padding:3px 8px;border-radius:8px}' +
    '.mgM .mg-bar{height:6px;border-radius:3px;background:rgba(255,255,255,.12);margin:16px 6px 6px;overflow:hidden}.mgM .mg-bar i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#fde047,#f59e0b);transition:width .9s linear}.mgM .mg-tm{font-size:12px;color:var(--spMute,#cdbfae)}' +
    '.mgM .mg-bb{display:flex;gap:8px;margin-top:14px}.mgM .mg-bb span{flex:1;padding:13px 0;border-radius:14px;font-size:16px;font-weight:900;cursor:pointer}.mgM .mg-bb .n{' + GLs + '}.mgM .mg-bb .y{background:' + GR + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 4px 0 #2a6b20}' +
    '.mgM.mg-sh{align-items:flex-end;padding:0}.mgM .mg-shc{width:100%;max-height:82%;overflow-y:auto;border-radius:22px 22px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px));background:var(--spFade,#1f160f);border-top:1px solid var(--spLine,rgba(232,196,106,.3));text-align:left}' +
    '.mgM .mg-shh{display:flex;align-items:center;margin-bottom:12px}.mgM .mg-shh b{font-size:18px;flex:1}.mgM .mg-shh span{font-size:22px;padding:2px 8px;cursor:pointer}' +
    '.mgM .mg-ol{margin:0;padding:0 0 0 20px;font-size:14.5px;line-height:1.5}.mgM .mg-ol li{margin-bottom:8px}.mgM .mg-rn{margin-top:10px;padding:10px 12px;border-radius:12px;font-size:12.5px;line-height:1.45;color:var(--spMute,#cdbfae);background:rgba(255,255,255,.05)}' +
    '.mgM .mg-li{display:flex;align-items:center;gap:10px;padding:9px 4px;border-top:1px solid rgba(255,255,255,.07);font-size:14.5px}.mgM .mg-li:first-child{border-top:0}.mgM .mg-li em{font-style:normal;min-width:28px;text-align:center;font-weight:800;opacity:.75}.mgM .mg-li .mg-nm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}.mgM .mg-li b i{font-style:normal;opacity:.5;font-size:.72em}.mgM .mg-li.me{background:rgba(63,163,77,.16);border-radius:10px}' +
    '.mgTo{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:2147482800;max-width:92%;padding:11px 16px;border-radius:14px;background:rgba(20,14,8,.95);border:1px solid rgba(232,196,106,.4);color:#fff;font-size:14px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.5)}';
  document.head.appendChild(css);

  function toast(t, ms) { var o = document.createElement('div'); o.className = 'mgTo'; o.innerHTML = t; document.body.appendChild(o); setTimeout(function () { o.remove(); }, ms || 3500); }
  function el(id) { return document.getElementById(id); }
  function overlay(id) { var o = el(id); if (!o) { o = document.createElement('div'); o.id = id; o.className = 'mgO'; document.body.appendChild(o); } o.style.cssText = bgOf(); return o; }
  function frame(url) {   // eski oynalar (do'st bilan o'yin) — ustma-ust iframe
    var o = document.createElement('div'); o.id = 'mxOv'; o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#161512';
    o.innerHTML = '<iframe src="' + url + '" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe><button style="position:absolute;top:calc(10px + env(safe-area-inset-top,0px));right:10px;z-index:2;width:40px;height:40px;border:0;border-radius:50%;background:#000a;color:#fff;font-size:20px">✕</button>';
    o.querySelector('button').onclick = function () { o.remove(); refresh(); };
    document.body.appendChild(o);
  }
  function memori(opts) { var go = function () { window.spMemori(opts); }; if (window.spMemori) go(); else { var s = document.createElement('script'); s.src = '/memori.js?v=9'; s.onload = go; document.head.appendChild(s); } }

  // ---------------- 🎨 kartalar rasmi (hajmli doskalar)
  var ART = (function () {
    function bd(n, cell, pcs, lines, bg) {
      var h = '<div class="mz-bd" style="grid-template-columns:repeat(' + n + ',1fr);background:' + (bg || 'transparent') + '">';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) h += '<b style="background:' + cell(r, c) + '"></b>';
      if (lines) { var l = ''; for (var i = 0; i < n; i++) { var q = (i + .5) / n * 100; l += '<line x1="' + q + '" y1="' + (50 / n) + '" x2="' + q + '" y2="' + (100 - 50 / n) + '"/><line y1="' + q + '" x1="' + (50 / n) + '" y2="' + q + '" x2="' + (100 - 50 / n) + '"/>'; } h += '<svg viewBox="0 0 100 100" stroke="#7a4b14" stroke-width="1.6">' + l + '</svg>'; }
      pcs.forEach(function (x) { h += '<span class="mz-pc ' + x[2] + '" style="width:' + (84 / n) + '%;left:' + ((x[1] + .08) / n * 100) + '%;top:' + ((x[0] + .08) / n * 100) + '%"></span>'; });
      return h + '</div>';
    }
    var Y = 'linear-gradient(135deg,#ffd84a,#f39c12)', cd = function (l, t, rot, red) { return '<span class="mz-cd" style="left:' + l + '%;top:' + t + '%;transform:rotate(' + rot + 'deg);background:' + (red ? '#fff' : Y) + '">' + (red ? '<span class="mz-pc rp"></span>' : '') + '</span>'; };
    var none = function () { return 'transparent'; };
    return {
      mm: '<div class="mz-cds">' + cd(4, 8, -12, 1) + cd(35, 2, 3) + cd(66, 10, 14, 1) + cd(20, 52, -5) + cd(52, 50, 8) + '</div>',
      ug: bd(6, function (r, c) { return (r + c) % 2 ? '#a8693d' : '#f3dcb3'; }, [[0, 0, 'wp'], [0, 1, 'wp'], [1, 0, 'wp'], [1, 1, 'wp'], [0, 2, 'wp'], [4, 4, 'bp'], [4, 5, 'bp'], [5, 4, 'bp'], [5, 5, 'bp'], [5, 3, 'bp']]),
      gomoku: bd(6, none, [[1, 1, 'bp'], [2, 2, 'bp'], [3, 3, 'bp'], [4, 4, 'bp'], [1, 3, 'wp'], [2, 4, 'wp'], [3, 1, 'wp']], 1, '#f1d79b'),
      go: bd(6, none, [[1, 2, 'bp'], [2, 1, 'bp'], [2, 3, 'bp'], [3, 2, 'wp'], [3, 3, 'wp'], [4, 2, 'wp'], [1, 4, 'bp']], 1, '#e3b062')
    };
  })();
  var TB = { mm: '150deg,#6aa8ff,#2d5fd6 55%,#1b3a9a', ug: '150deg,#ff7a6b,#d42f2f 55%,#8e1414', gomoku: '150deg,#4fe0c0,#14a085 55%,#0b5e50', go: '150deg,#ffc25a,#e8890f 55%,#9a5205' };
  var TD = { mm: '#1b3a9a', ug: '#8e1414', gomoku: '#0b5e50', go: '#9a5205' };
  var zcss = document.createElement('style'); zcss.id = 'mzCss';
  zcss.textContent =
    '#mgHub{padding-bottom:calc(150px + env(safe-area-inset-bottom,0px))}' +
    '.mz-gs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:2px 0 6px}' +
    '.mz-gt{display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;opacity:.62;transform:scale(.92);transition:transform .2s,opacity .2s;-webkit-tap-highlight-color:transparent}.mz-gt.on{opacity:1;transform:scale(1)}' +
    '.mz-ic{position:relative;width:100%;aspect-ratio:1;border-radius:20px;overflow:hidden;display:flex;align-items:center;justify-content:center;box-shadow:0 5px 0 rgba(0,0,0,.35),inset 0 2px 0 rgba(255,255,255,.45)}' +
    '.mz-ic:after{content:"";position:absolute;left:0;right:0;top:0;height:45%;background:linear-gradient(rgba(255,255,255,.33),rgba(255,255,255,0));border-radius:20px 20px 50% 50%/20px 20px 18px 18px;pointer-events:none}' +
    '.mz-gt.on .mz-ic{outline:3px solid #ffd84a;outline-offset:2px}.mz-gt b{font-size:12.5px;font-weight:800}.mz-gt small{font-size:10.5px;font-weight:700;background:rgba(0,0,0,.35);border-radius:999px;padding:1px 7px}' +
    '.mz-lv{position:absolute;top:6px;right:6px;z-index:2;font-size:9.5px;font-weight:800;background:#ff3b3b;border-radius:999px;padding:1px 6px}' +
    '.mz-bd{position:relative;width:62%;aspect-ratio:1;border-radius:6px;display:grid;transform:perspective(120px) rotateX(18deg);box-shadow:0 4px 0 rgba(0,0,0,.35)}.mz-bd b{display:block}.mz-bd svg{position:absolute;inset:0;width:100%;height:100%}' +
    '.mz-pc{position:absolute;border-radius:50%;aspect-ratio:1}.wp{background:radial-gradient(circle at 35% 30%,#fff 0 30%,#d9d9d9 60%,#9a9a9a 100%)}.bp{background:radial-gradient(circle at 35% 30%,#777 0 20%,#2a2a2a 60%,#000 100%)}.rp{background:radial-gradient(circle at 35% 30%,#ff9a9a 0 20%,#e2262b 60%,#8a0f12 100%)}' +
    '.mz-cds{position:relative;width:70%;height:70%}.mz-cd{position:absolute;width:30%;aspect-ratio:.72;border-radius:4px;box-shadow:0 2px 0 rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center}.mz-cd .mz-pc{position:static;width:55%}' +
    '.mz-inf{display:flex;align-items:center;gap:8px;border-radius:16px;padding:11px 12px;margin:12px 0 4px;box-shadow:inset 0 1px 0 rgba(255,255,255,.2)}.mz-inf div{flex:1;min-width:0}.mz-inf b{display:block;font-size:15px}.mz-inf small{font-size:12px;opacity:.85}' +
    '.mz-pl{font-size:12.5px;font-weight:800;padding:7px 12px;border-radius:999px;background:rgba(0,0,0,.3);cursor:pointer;flex:none}.mz-pl.y{background:#ffc94a;color:#3a2a05}' +
    '.mz-h{display:flex;justify-content:space-between;align-items:baseline;margin:16px 2px 8px;font-weight:800;font-size:15px}.mz-h small{font-size:12px;font-weight:600;color:var(--spMute,#cdbfae)}' +
    '.mz-lr{display:flex;gap:8px;overflow-x:auto;margin:0 -14px;padding:0 14px 4px;scrollbar-width:none}.mz-lr::-webkit-scrollbar{display:none}' +
    '.mz-lg{flex:0 0 124px;border-radius:14px;padding:8px;cursor:pointer;' + GLs + '}.mz-lg .mz-mb{position:relative;aspect-ratio:1.6;border-radius:8px;display:flex;align-items:center;justify-content:center;overflow:hidden;margin-bottom:6px}.mz-lg .mz-mb>*{transform:scale(.62)}' +
    '.mz-lg b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mz-lg small{font-size:11px;color:var(--spMute,#cdbfae)}' +
    '.mz-rw{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:14px;margin-bottom:6px;' + GLs + '}.mz-rw.w{background:rgba(34,120,70,.3);border-color:rgba(95,224,138,.45)}.mz-rw.me{background:#3a2a05;border-color:#f59e0b}' +
    '.mz-rw .mz-tx{flex:1;min-width:0}.mz-rw .mz-tx b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mz-rw .mz-tx small{font-size:12px;color:var(--spMute,#cdbfae)}.mz-rw .mz-tx small.g{color:#5fe08a;font-weight:700}' +
    '.mz-aw{position:relative;flex:none}.mz-dt{position:absolute;right:-1px;bottom:0;width:11px;height:11px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 2px #1a1540}.mz-dt.b{background:#f0a020}' +
    '.mz-bt{flex:none;min-width:84px;text-align:center;font-size:13px;font-weight:800;padding:8px 10px;border-radius:11px;cursor:pointer}.mz-bt.g{background:#3fa34d}.mz-bt.y{background:#ffc94a;color:#3a2a05}.mz-bt.s{background:#3a2a05;color:#ffc94a}.mz-bt.n{background:rgba(255,255,255,.1)}.mz-bt.d{background:none;color:var(--spMute,#cdbfae);font-weight:600;min-width:0}' +
    '.mz-rk{display:flex;align-items:center;gap:10px;margin-top:16px;padding:11px 12px;border-radius:16px;cursor:pointer;background:linear-gradient(120deg,#3a2a05,#5a3f08);border:1px solid #ffc94a}.mz-rk div{flex:1;min-width:0}.mz-rk b{display:block;font-size:15px}.mz-rk small{font-size:12px;color:#f3dca0}' +
    '.mz-stk{display:flex}.mz-stk .mg-av{margin-left:-8px;box-shadow:0 0 0 2px #3a2a05}' +
    '.mz-opt{display:flex;gap:6px;margin-top:10px;overflow-x:auto;scrollbar-width:none}.mz-opt::-webkit-scrollbar{display:none}.mz-opt span{flex:none;font-size:12.5px;font-weight:700;padding:7px 11px;border-radius:999px;cursor:pointer;' + GLs + '}.mz-opt span.on{background:#3a2a05;border-color:#f59e0b;color:#ffd54a}' +
    '#mzDock{position:fixed;left:16px;right:16px;bottom:calc(68px + env(safe-area-inset-bottom,0px));display:flex;gap:8px;z-index:3}' +
    '#mzDock .mz-go{flex:1;height:54px;border-radius:14px;display:flex;align-items:center;justify-content:center;font:800 22px system-ui,sans-serif;background:linear-gradient(#7fb847,#5f9a2f);box-shadow:0 5px 0 #3f6f1c;cursor:pointer;user-select:none;white-space:nowrap;overflow:hidden}' +
    '#mzDock .mz-go.q{background:linear-gradient(#e0a43a,#c4730e);box-shadow:0 5px 0 #7a4705;font-size:16px}#mzDock .mz-go:active{transform:translateY(2px)}' +
    '#mzDock .mz-ch{height:54px;border-radius:14px;display:flex;align-items:center;justify-content:center;font:800 16px system-ui,sans-serif;background:#1f2147;box-shadow:0 5px 0 #0e0f2a;cursor:pointer;flex:none}' +
    '.mgM .mz-pod{display:flex;align-items:flex-end;gap:8px;margin:26px 0 12px}.mgM .mz-pod>div{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;text-align:center}.mgM .mz-pod b{font-size:13px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:4px}.mgM .mz-pod small{font-size:12.5px;font-weight:800;color:#ffd54a}' +
    '.mgM .mz-ps{width:100%;border-radius:12px 12px 4px 4px;margin-top:6px;display:flex;justify-content:center;padding-top:6px;font-size:20px;font-weight:900}';
  document.head.appendChild(zcss);

  // ---------------- 🎮 zal: kartalar, jonli o'yinlar, onlayn o'yinchilar, reyting, pastda «O‘ynash»
  var sel = G[ls('mgSel')] ? ls('mgSel') : 'ug', invSent = {};
  function hub() {
    var o = overlay('mgHub'), I = INFO || {}, me = I.me || {}, g = sel, M = G[g], m = me[g] || {}, tc = tcOf(g), q = qSt && qSt.g === g, live = I.liveN || {};
    var h = '<div class="mg-hd"><div class="mg-bk" data-x="1">‹</div><b>Mini o‘yinlar</b></div><div class="mz-gs">';
    ORD.forEach(function (k) { h += '<div class="mz-gt' + (k === g ? ' on' : '') + '" data-g="' + k + '"><div class="mz-ic" style="background:linear-gradient(' + TB[k] + ')">' + (live[k] ? '<span class="mz-lv">' + live[k] + ' jonli</span>' : '') + ART[k] + '</div><b>' + G[k].n.replace(' 9×9', '') + '</b><small>' + rt(me[k]) + '</small></div>'; });
    h += '</div><div class="mz-inf" style="background:' + TD[g] + '"><div><b>' + M.n + '</b><small>' + M.s + '</small></div><span class="mz-pl y" data-rk="1">Reyting</span><span class="mz-pl" data-ru="1">Qoida</span></div>';
    if (g === 'mm') {
      var sz = szOf(), th = thOf();
      h += '<div class="mz-opt">' + SZ.map(function (z) { return '<span data-sz="' + z.k + '"' + (z.k === sz ? ' class="on"' : '') + '>' + z.t + '</span>'; }).join('') + TH.map(function (x) { return '<span data-th="' + x[0] + '"' + (x[0] === th ? ' class="on"' : '') + '>' + x[1] + ' ' + x[2] + '</span>'; }).join('') + '</div>';
    }
    var L = I.g === g ? (I.live || []) : [];
    if (L.length) h += '<div class="mz-h"><span>Jonli o‘yinlar</span><small>' + L.length + ' ta</small></div><div class="mz-lr">' + L.map(function (x) { return '<div class="mz-lg" data-w="' + esc(x.id) + '"><div class="mz-mb" style="background:linear-gradient(' + TB[g] + ')">' + ART[g] + '</div><b>' + esc(x.a) + ' — ' + esc(x.b) + '</b><small>Tomosha qilish</small></div>'; }).join('') + '</div>';
    var W = I.g === g ? (I.wait || []) : [], O = I.g === g ? (I.online || []) : [], wu = {};
    W.forEach(function (p) { wu[p.uid] = 1; });
    h += '<div class="mz-h"><span>Onlayn o‘yinchilar</span><small>' + (W.length + O.filter(function (p) { return !wu[p.uid]; }).length) + ' kishi</small></div>';
    if (q) h += '<div class="mz-rw me">' + av('', 'Siz', 38) + '<div class="mz-tx"><b>Siz</b><small>' + setTxt(g, qSt.tc, qSt.sz) + ' · raqib kutyapsiz, hamma ko‘radi</small></div></div>';
    h += W.map(function (p) { return '<div class="mz-rw w"><span class="mz-aw">' + av(p.uid, p.name, 38, p.av) + '<span class="mz-dt"></span></span><div class="mz-tx"><b>' + esc(p.name) + ' <i>' + rt(p) + '</i></b><small class="g">' + setTxt(g, p.tc, p.sz) + ' kutyapti' + (p.ga ? ' · guruhdan' : '') + '</small></div><span class="mz-bt g" ' + (p.ga ? 'data-w="' + esc(p.ga) + '"' : 'data-jq="' + esc(p.uid) + '"') + '>O‘ynash</span></div>'; }).join('');
    h += O.filter(function (p) { return !wu[p.uid]; }).map(function (p) {
      var b = p.busy ? (p.w ? '<span class="mz-bt n" data-w="' + esc(p.w) + '">Tomosha</span>' : '<span class="mz-bt d">band</span>') : invSent[p.uid] ? '<span class="mz-bt s">Yuborildi</span>' : '<span class="mz-bt y" data-inv="' + esc(p.uid) + '" data-nm="' + esc(p.name) + '">Taklif</span>';
      return '<div class="mz-rw"><span class="mz-aw">' + av(p.uid, p.name, 38, p.av) + '<span class="mz-dt' + (p.busy ? ' b' : '') + '"></span></span><div class="mz-tx"><b>' + esc(p.name) + ' <i>' + rt(p) + '</i></b><small>' + (p.busy ? esc(p.busy) : 'bo‘sh') + '</small></div>' + b + '</div>';
    }).join('');
    if (!W.length && !O.length && !q) h += '<div class="mg-em">Hozir onlayn o‘yinchi yo‘q. «O‘ynash»ni bosing — e’loningiz Telegram guruhlariga ham boradi.</div>';
    var T = (I.top && I.top[g]) || [];
    h += '<div class="mz-rk" data-rk="1"><div><b>' + M.n + ' reytingi</b><small>' + (m.rank ? 'Siz ' + m.rank + '-o‘rindasiz · ' + rt(m) : 'Hali o‘ynamagansiz · 1500 dan boshlaysiz') + '</small></div><span class="mz-stk">' + T.slice(0, 3).map(function (p) { return av(p.uid, p.name, 28, p.av); }).join('') + '</span><span style="font-size:20px;color:#ffc94a">›</span></div>';
    h += '<div id="mzDock"><div class="mz-go' + (q ? ' q' : '') + '" data-go="1">' + (q ? '<span>Kutilmoqda <span data-qt="1">0:00</span> · bekor</span>' : 'O‘ynash') + '</div><div class="mz-ch" data-fr="1" style="width:46px" aria-label="Do‘stni chaqirish">…</div><div class="mz-ch" data-tc="1" style="width:84px">' + (g === 'mm' && tc === '30' ? '30 s' : tc) + '</div></div>';
    o.innerHTML = h;
    var $$ = function (s, f) { [].forEach.call(o.querySelectorAll(s), function (e) { e.onclick = function (ev) { ev.stopPropagation(); f(e); }; }); };
    o.querySelector('[data-x]').onclick = closeAll;
    $$('[data-g]', function (e) { var k = e.getAttribute('data-g'); if (k === sel) return; hap(); select(k); });
    $$('[data-rk]', function () { topSheet(g); });
    $$('[data-ru]', function () { rules(g); });
    var requeue = function () { if (qSt && qSt.g === g) { qSt.tc = tcOf(g); qSt.sz = g === 'mm' ? szOf() : ''; send({ type: 'mgQueue', g: g, tc: qSt.tc, sz: qSt.sz }); } };
    $$('[data-sz]', function (e) { memCfg({ size: e.getAttribute('data-sz') }); hap(); requeue(); hub(); });
    $$('[data-th]', function (e) { memCfg({ theme: e.getAttribute('data-th') }); hap(); hub(); });
    $$('[data-tc]', function () { var Lt = tcs(g), i = Lt.indexOf(tcOf(g)); ls('mgTc_' + g, Lt[(i + 1) % Lt.length]); hap(); requeue(); hub(); });
    $$('[data-go]', function () {
      hap('medium');
      if (qSt && qSt.g === g) { send({ type: 'mgCancel' }); qSt = null; hub(); return; }
      if (qSt) send({ type: 'mgCancel' });
      qSt = { g: g, tc: tcOf(g), sz: g === 'mm' ? szOf() : '', at: Date.now() }; send({ type: 'mgQueue', g: g, tc: qSt.tc, sz: qSt.sz }); hub();
    });
    $$('[data-fr]', function () { friend(g); });
    $$('[data-jq]', function (e) { hap('medium'); e.textContent = '⏳'; send({ type: 'mgJoinQ', uid: e.getAttribute('data-jq') }); });
    $$('[data-inv]', function (e) { hap('medium'); invSent[e.getAttribute('data-inv')] = Date.now(); invite(g, e.getAttribute('data-inv'), e.getAttribute('data-nm')); });
    $$('[data-w]', function (e) { hap(); if (e.classList.contains('g') && qSt) { send({ type: 'mgCancel' }); qSt = null; } if (window.mxOpen) window.mxOpen(e.getAttribute('data-w')); });
    qTick();
  }
  function select(k) { sel = k; cur = k; ls('mgSel', k); hub(); send({ type: 'mgInfo', g: k }); }
  function closeAll() { ['mgGame', 'mgHub'].forEach(function (id) { var e = el(id); if (e) e.remove(); }); cur = null; clearInterval(pollT); }
  function game(g) { select(g); }
  function render() { if (el('mgHub')) hub(); }
  function qTick() {
    clearInterval(tickT);
    tickT = setInterval(function () {
      var e = document.querySelector('#mgHub [data-qt]'); if (!e || !qSt) return clearInterval(tickT);
      var s = Math.floor((Date.now() - qSt.at) / 1000); e.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
    }, 1000);
  }
  function friend(g) {
    if (g === 'mm') return memori();
    frame(g === 'ug' ? '/ugolki.html?m=net' : '/duo.html?g=' + encodeURIComponent(g));
  }
  function refresh() { send({ type: 'mgInfo', g: cur || sel }); }

  // ---------------- 📖 qoidalar va 🏆 to'liq ro'yxat
  function sheet(title, body) {
    var o = document.createElement('div'); o.className = 'mgM mg-sh';
    o.innerHTML = '<div class="mg-shc"><div class="mg-shh"><b>' + title + '</b><span data-c="1">✕</span></div>' + body + '</div>';
    o.onclick = function (e) { if (e.target === o || (e.target.closest && e.target.closest('[data-c]'))) o.remove(); };
    document.body.appendChild(o); return o;
  }
  function rules(g) { sheet('📖 ' + G[g].ic + ' ' + G[g].n + ' qoidalari', '<ol class="mg-ol">' + RULES[g].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol><div class="mg-rn">' + RNOTE + '</div>'); }
  var topBox = null;
  function topSheet(g) { topBox = sheet(G[g].n + ' — reyting', '<div data-tl="' + g + '" class="mg-tm" style="padding:16px 0;text-align:center">Yuklanmoqda…</div>'); send({ type: 'mgTop', g: g }); }
  function topFill(m) {
    var box = topBox && topBox.querySelector('[data-tl="' + m.g + '"]'); if (!box) return;
    var myUid = ''; try { myUid = String(Telegram.WebApp.initDataUnsafe.user.id); } catch (e) {}
    if (!m.list || !m.list.length) { box.textContent = 'Hali hech kim o‘ynamagan — birinchi bo‘ling!'; return; }
    box.className = ''; box.style.cssText = '';
    var L = m.list, P = [[1, 50, 56, 'linear-gradient(180deg,#e5e7eb,#6b7280)'], [0, 64, 78, 'linear-gradient(180deg,#fcd34d,#b45309)'], [2, 50, 42, 'linear-gradient(180deg,#fdba74,#9a3412)']];
    var h = '<div class="mz-pod">' + P.map(function (x) { var p = L[x[0]]; return '<div style="' + (p ? '' : 'opacity:.35') + '">' + (p ? av(p.uid, p.name, x[1], p.av) : av('', '?', x[1])) + '<b>' + (p ? esc(p.name) : '—') + '</b><small>' + (p ? p.r + (p.p ? '<i>?</i>' : '') : '&nbsp;') + '</small><div class="mz-ps" style="height:' + x[2] + 'px;background:' + x[3] + '">' + (x[0] + 1) + '</div></div>'; }).join('') + '</div>';
    var mine = -1; L.forEach(function (p, i) { if (p.uid === myUid) mine = i; });
    h += L.slice(3).map(function (p, i) { return '<div class="mg-li' + (p.uid === myUid ? ' me' : '') + '"><em>' + (i + 4) + '</em>' + av(p.uid, p.name, 32, p.av) + '<span class="mg-nm">' + esc(p.name) + '</span><b>' + p.r + (p.p ? '<i>?</i>' : '') + '</b></div>'; }).join('');
    var me = INFO && INFO.me && INFO.me[m.g];
    if (mine < 0 && me) h += '<div class="mg-li me" style="margin-top:8px"><em>' + (me.rank || '—') + '</em>' + av(myUid, 'Siz', 32) + '<span class="mg-nm">Siz</span><b>' + rt(me) + '</b></div>';
    box.innerHTML = h + '<div class="mg-rn">' + RNOTE + '</div>';
  }

  // ---------------- ⚔ chaqiruv
  window.spMgInviteUg = function (uid, name, tc) { invite('ug', uid, name, tc); };
  function invite(g, uid, name, clock) {
    var tc = clock || tcOf(g), sz = g === 'mm' ? szOf() : '';
    outV = { g: g, tc: tc, sz: sz, uid: uid, name: name, at: Date.now(), ms: 60000, id: '' };
    if (qSt) { send({ type: 'mgCancel' }); qSt = null; }
    send({ type: 'mgInvite', g: g, tc: tc, sz: sz, to: uid });
    outBox();
  }
  function outBox(state) {
    var v = outV; if (!v) return;
    var o = el('mgOut'); if (!o) { o = document.createElement('div'); o.id = 'mgOut'; o.className = 'mgM'; document.body.appendChild(o); }
    var M = G[v.g], left = Math.max(0, v.ms - (Date.now() - v.at));
    var top = state === 'declined' ? '😔 ' + esc(v.name) + ' rad etdi' : state === 'timeout' ? '⌛ ' + esc(v.name) + ' javob bermadi' : state === 'err' ? '⚠️ O‘yinni ochib bo‘lmadi' : '⏳ ' + esc(v.name) + ' javobini kutyapmiz…';
    o.innerHTML = '<div class="mg-md"><div class="mg-k">⚔ CHAQIRUV YUBORILDI</div><div class="mg-who">' + av(v.uid, v.name, 64, 1) + '<b>' + esc(v.name) + '</b><small>' + top + '</small></div>' +
      '<span class="mg-gp" style="background:linear-gradient(160deg,' + M.bg + ')">' + M.ic + ' ' + M.n + ' <em>' + setTxt(v.g, v.tc, v.sz) + '</em></span>' +
      (state ? '' : '<div class="mg-bar"><i style="width:' + (left / v.ms * 100) + '%"></i></div><div class="mg-tm">' + Math.ceil(left / 1000) + ' soniya · taklif Telegramga ham yuborildi</div>') +
      '<div class="mg-bb">' + (state ? '<span class="n" data-c="1">Yopish</span>' : '<span class="n" data-cx="1">Bekor qilish</span>') + '</div></div>';
    var c = o.querySelector('[data-c]'); if (c) c.onclick = function () { o.remove(); outV = null; };
    var cx = o.querySelector('[data-cx]'); if (cx) cx.onclick = function () { if (v.id) send({ type: 'mgInvCancel', id: v.id }); o.remove(); outV = null; };
    if (!state) { clearTimeout(o._t); o._t = setTimeout(function () { if (outV === v && el('mgOut')) outBox(); }, 1000); }
  }
  function inBox(m) {
    var M = G[m.g]; if (!M) return;
    var id = 'mgIn_' + m.id, o = el(id); if (!o) { o = document.createElement('div'); o.id = id; o.className = 'mgM'; document.body.appendChild(o); }
    inV[m.id] = { m: m, at: inV[m.id] ? inV[m.id].at : Date.now() };
    var left = Math.max(0, (m.ms || 60000) - (Date.now() - inV[m.id].at)); if (!left) { o.remove(); delete inV[m.id]; return; }
    var f = m.from || {};
    o.innerHTML = '<div class="mg-md"><div class="mg-k">⚔ SIZNI O‘YINGA CHAQIRISHDI</div><div class="mg-who">' + av(f.uid, f.name, 64, 1) + '<b>' + esc(f.name) + '</b><small>⭐ ' + f.r + (f.p ? '?' : '') + ' · ' + M.n + '</small></div>' +
      '<span class="mg-gp" style="background:linear-gradient(160deg,' + M.bg + ')">' + M.ic + ' ' + M.n + ' <em>' + setTxt(m.g, m.tc, m.sz) + '</em></span>' +
      '<div class="mg-bar"><i style="width:' + (left / (m.ms || 60000) * 100) + '%"></i></div><div class="mg-tm">' + Math.ceil(left / 1000) + ' soniya qoldi</div>' +
      '<div class="mg-bb"><span class="n" data-no="1">Rad etish</span><span class="y" data-ok="1">✓ Qabul qilish</span></div></div>';
    o.querySelector('[data-no]').onclick = function () { send({ type: 'mgDecline', id: m.id }); o.remove(); delete inV[m.id]; };
    o.querySelector('[data-ok]').onclick = function () { hap('medium'); send({ type: 'mgAccept', id: m.id }); this.textContent = '⏳'; };
    clearTimeout(o._t); o._t = setTimeout(function () { if (inV[m.id] && el(id)) inBox(m); }, 1000);
  }

  // ---------------- 📨 server xabarlari
  window.spMgMsg = function (m) {
    if (!m || !m.type) return;
    if (m.type === 'mgInfo') {
      INFO = m;
      if (m.q && !qSt) qSt = { g: m.q.g, tc: m.q.tc, sz: m.q.sz, at: m.q.at };
      if (!m.q && qSt && Date.now() - qSt.at > 3000) qSt = null;
      if (el('mgHub')) hub();
      return;
    }
    if (m.type === 'mgTop') return topFill(m);
    if (m.type === 'mgQueued') { qSt = qSt && qSt.g === m.g ? qSt : { g: m.g, tc: m.tc, at: Date.now() }; qSt.tc = m.tc; qSt.sz = m.sz; render(); return; }
    if (m.type === 'mgQueueEnd') { qSt = null; render(); if (m.why === 'timeout') toast('⌛ Raqib topilmadi — qayta urinib ko‘ring yoki onlayn o‘yinchini chaqiring'); return; }
    if (m.type === 'mgGo') {
      qSt = null; outV = null; var oo = el('mgOut'); if (oo) oo.remove();
      for (var k in inV) { var ie = el('mgIn_' + k); if (ie) ie.remove(); } inV = {};
      render();
      toast('🎮 ' + esc((G[m.g] || {}).n || '') + ' · raqib: <b>' + esc(m.opp || '') + '</b>', 2500);
      hap('heavy');
      if (window.mxOpen) window.mxOpen(m.id);
      else { var p = String(m.id).split(':'); if (p[1] === 'mm') memori({ join: p[2] }); else frame(p[1] === 'ug' ? '/ugolki.html?room=' + p[2] : '/duo.html?g=' + encodeURIComponent(p[1]) + '&room=' + p[2]); }
      return;
    }
    if (m.type === 'mgInviteIn') return inBox(m);
    if (m.type === 'mgInviteGone') { var g2 = el('mgIn_' + m.id); if (g2) g2.remove(); delete inV[m.id]; return; }
    if (m.type === 'mgInviteSent') { if (outV) { outV.id = m.id; outV.ms = m.ms || outV.ms; outV.at = Date.now(); outBox(); } return; }
    if (m.type === 'mgInviteRes') { if (m.why) { for (var iu in invSent) delete invSent[iu]; render(); } if (outV && (!outV.id || outV.id === m.id)) { if (m.ok) { var o2 = el('mgOut'); if (o2) o2.remove(); outV = null; } else outBox(m.why || 'declined'); } return; }
    if (m.type === 'mgErr') {
      if (outV && !outV.id) { var failed = el('mgOut'); if (failed) failed.remove(); outV = null; }
      if (m.resume && window.mxOpen) { toast('🏁 O‘yiningiz davom etyapti — qaytilmoqda…', 2500); window.mxOpen(m.resume); render(); return; }   // band bo‘lsa o‘z o‘yiniga qaytaradi
      toast('⚠️ ' + esc(m.msg || 'Xatolik')); render(); return; }
  };
  window.spMgDisconnected = function () {
    if (!qSt || qSt.g !== 'ug') return;
    qSt = null; render();
    toast('Aloqa uzildi. Ugolki qidiruvini qayta boshlang.');
  };
  // Home dock uses the same free matchmaking queue as the mini-game hub.
  window.spMgQuickState = function () { return qSt; };
  window.spMgCancelQuick = function () { if(qSt){send({type:'mgCancel'});qSt=null;render();} };
  window.spMgQuick = function (g, tc) {
    if(!Object.prototype.hasOwnProperty.call(G,g))return;
    if(qSt && qSt.g===g){window.spMgCancelQuick();return;}
    if(qSt)window.spMgCancelQuick();
    var L=tcs(g); if(L.indexOf(tc)<0)tc=tcOf(g); ls('mgTc_'+g,tc);
    qSt={g:g,tc:tc,sz:g==='mm'?szOf():'',at:Date.now()};
    send({type:'mgQueue',g:g,tc:tc,sz:qSt.sz}); render();
  };
  window.spMgHub = function () { cur = sel; hub(); send({ type: 'mgInfo', g: sel }); clearInterval(pollT); pollT = setInterval(function () { if (!el('mgHub')) return clearInterval(pollT); if (document.hidden) return; send({ type: 'mgInfo', g: sel }); }, 4000); };
  window.spMgGame = function (g) { if (G[g]) { sel = g; ls('mgSel', g); } window.spMgHub(); };
})();
