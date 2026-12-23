/* tlist.js — 🏆 Turnirlar ro'yxati (chess.com / lichess uslubida, ixcham).
   «Turnir» tabidagi eski kartalar (lbTs), hero, «Keyingi turnirlar» va «Orzular» bloklari o'rniga.
   Bo'limlar: Hozir o'ynalmoqda (tugash vaqti bo'yicha) · Tez orada (boshlanish vaqti bo'yicha) · Tugaganlar tabida.
   Qatorni bosish → turnir sahifasi (arena — tarena.js, qolganlari — eski oyna). Yaratish — mavjud forma (lbTPlus). */
;(function () {
  if (window.__tList) return; window.__tList = 1;
  // chiziqli belgilar (emoji o'rniga) — ro'yxat kartalari
  var TLI = {"cup": "<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z\"/><path d=\"M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3\"/></svg>", "eye": "<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/></svg>", "link": "<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1\"/></svg>", "gift": "<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z\"/></svg>", "bell": "<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0\"/></svg>"};
  // 🎨 ro'yxat kartalari — bosh sahifadagi to'q ko'k-binafsha uslub (sariq yo'q): karta, holat yo'lagi, tugmalar, binafsha asosiy tugma
  (function () {
    if (document.getElementById('tlIndigo')) return;
    var R = 'html body #tlList .r', st = document.createElement('style'); st.id = 'tlIndigo';
    st.textContent =
      'html body #tlKinds button.on{background:linear-gradient(90deg,#6366f1,#8b5cf6)!important;color:#fff!important;border-color:#a78bfa!important}' +
      'html body #tlTabs{background:#141840!important;border:1px solid #2a2f6b!important}' +
      'html body #tlTabs button{color:#c7cbef!important}html body #tlTabs button.on{background:#16a34a!important;color:#fff!important;border-bottom-color:transparent!important}' +
      'html body #tlHead button.add{background:linear-gradient(90deg,#16a34a,#22c55e)!important}' +
      R + '{background:#171b45!important;border:1.5px solid #2a2f6b!important;border-radius:22px!important;box-shadow:none!important}' +
      R + '.me{border-color:rgba(139,92,246,.75)!important;background:#1b1d52!important}' +
      R + ' .hd .i{background:#232963!important;color:#8b9cff!important;font-size:0!important}' + R + ' .hd .i svg.ic{width:23px;height:23px}' +
      R + ' .nm{color:#fff!important}' + R + ' .t2 small{color:#a3a8d6!important}' +
      R + ' .pz{background:rgba(99,102,241,.16)!important;box-shadow:none!important;border:1px solid rgba(139,92,246,.45)!important}' +
      R + ' .pz b{color:#fff!important}' + R + ' .pz small{color:#a5b4fc!important}' +
      R + ' .sbar{background:rgba(34,197,94,.10)!important;border-radius:14px!important;padding:10px 12px!important;margin-top:10px!important}' +
      R + ' .sbar .lbl{color:#4ade80!important}' + R + ' .sbar .val{color:#4ade80!important;font-family:inherit!important}' + R + ' .sbar .when{color:#a3a8d6!important}' +
      R + ' .sbar.b-reg{background:rgba(99,102,241,.14)!important}' + R + ' .sbar.b-reg .lbl,' + R + ' .sbar.b-reg .val{color:#a5b4fc!important}' +
      R + ' .pbar{background:rgba(255,255,255,.08)!important}' + R + ' .pbar i{background:linear-gradient(90deg,#6366f1,#8b5cf6)!important}' +
      R + ' .c{background:rgba(255,255,255,.06)!important;color:#c7cbef!important;border:1px solid #2a2f6b!important}' +
      R + ' .crl{color:#a3a8d6!important}' + R + ' .crl b{color:#a5b4fc!important}' +
      R + ' .btns button{display:inline-flex!important;align-items:center;justify-content:center;gap:6px;background:transparent!important;border:1.5px solid #2a2f6b!important;color:#e5e7ff!important;border-radius:14px!important;height:42px!important;font-size:13.5px!important;font-weight:600!important}' +
      R + ' .btns button svg.ic{width:16px;height:16px;flex:none}' +
      R + ' .btns .shr[data-spn]{color:#4ade80!important;border-color:rgba(34,197,94,.45)!important;background:rgba(34,197,94,.08)!important}' +
      R + ' .mine{background:rgba(139,92,246,.14)!important;border:1px solid rgba(139,92,246,.4)!important;color:#ddd6fe!important}' + R + ' .c.y{color:#86efac!important;border-color:rgba(34,197,94,.35)!important;background:rgba(34,197,94,.08)!important}' +
      'html body #tlList h5{color:#a3a8d6!important}html body #tlHead button.add{color:#fff!important}' +
      R + '.r .btns .cta,' + R + '.r.s-run .btns .cta{height:50px!important;border:0!important;border-radius:16px!important;font-size:16px!important;color:#fff!important;background:linear-gradient(90deg,#6366f1,#8b5cf6)!important;box-shadow:none!important}' +
      R + '.r .btns .cta.jn,' + R + '.r.s-run .btns .cta.jn{background:linear-gradient(90deg,#16a34a,#22c55e)!important}';
    (document.head || document.documentElement).appendChild(st);
    // boshqa uslublar keyin qo'shilsa ham bu oxirida tursin
    setTimeout(function () { try { document.head.appendChild(st); } catch (e) {} }, 1500);
  })();

  function g(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]; }); }
  function St() { try { return window.__lb ? window.__lb.S : null; } catch (e) { return null; } }
  function me() { var s = St(); return s && s.me ? String(s.me.uid) : ''; }
  function f2(n) { return (n < 10 ? '0' : '') + n; }
  function speed(tc) {
    var a = String(tc || '').split('+'), b = Number(a[0]) || 0, inc = Number(a[1]) || 0, est = b * 60 + inc * 40;
    if (!tc || tc === '∞') return ['♟', ''];
    return est < 30 ? ['⚡', 'Giper'] : est < 180 ? ['🚀', 'Bullet'] : est < 480 ? ['🔥', 'Blits'] : est < 1500 ? ['🐇', 'Tezkor'] : ['🐢', 'Klassik'];
  }
  function tcTxt(tc) { var a = String(tc || '').split('+'), b = Number(a[0]) || 0; return (b > 0 && b < 1 ? Math.round(b * 60) + ' s' : b) + ' + ' + (Number(a[1]) || 0); }
  function dur(ms) {   // ⏱ jonli sanoq: soniyagacha
    var s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
    if (d >= 1) return d + ' kun ' + f2(h) + ':' + f2(m) + ':' + f2(ss);
    if (h >= 1) return h + ':' + f2(m) + ':' + f2(ss);
    return m + ':' + f2(ss);
  }
  function dayLbl(ts) {
    var d = new Date(ts), n = new Date(), t0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(), dd = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - t0) / 864e5);
    return dd === 0 ? '' : dd === 1 ? 'Ertaga ' : f2(d.getDate()) + '.' + f2(d.getMonth() + 1) + ' ';
  }
  var css = '' +
    '#lbT.tlOn>#lbTbar,#lbT.tlOn>#lbHero,#lbT.tlOn #lbTs,#lbT.tlOn #lbDream,#lbT.tlOn #nxtBox2,#lbT.tlOn #lbTsH{display:none!important}' +
    '#lbT.tlOn:not(.tlClub) #lbClubs,#tvClub3{display:none!important}#lbT.tlClub #tlList{display:none}' +
    'body.tlOnB #tvClub3{display:none!important}' +
    '#tlHead{display:flex;align-items:center;gap:8px;margin:4px 0 6px}#tlHead b{flex:1;font-size:21px;font-weight:800}' +
    '#tlHead button{border:0;border-radius:12px;height:40px;padding:0 12px;font-weight:700;font-size:14px;color:#fff;background:rgba(255,255,255,.09)}#tlHead button.add{background:#81b64c}' +
    '#tlTabs{display:flex;border-bottom:1px solid rgba(255,255,255,.12);margin-bottom:4px}#tlTabs button{flex:1;border:0;background:none;color:var(--spMute,#b9ab98);font-weight:700;font-size:15px;padding:11px 0;border-bottom:3px solid transparent}' +
    '#tlTabs button.on{color:#fff;border-bottom-color:#6cc04a}' +
    '#tlList h5{margin:14px 4px 4px;font-size:12px;letter-spacing:.8px;color:#9c8f80;font-weight:700}' +
    '#tlList .r{display:flex;align-items:center;gap:12px;padding:11px 8px;border-bottom:1px solid rgba(255,255,255,.07);cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#tlList .r:active{background:rgba(255,255,255,.05)}#tlList .r.me{background:rgba(108,192,74,.09);box-shadow:inset 3px 0 0 #6cc04a}' +
    '#tlList .i{font-size:25px;width:32px;text-align:center;flex:none}#tlList .t{flex:1;min-width:0}' +
    '#tlList .t b{display:block;font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#tlList .t small{display:block;color:var(--spMute,#b9ab98);font-size:13px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#tlList .t small .p{color:#f5b72b}#tlList .t small .y{color:#86efac}' +
    '#tlList .w{text-align:right;font-size:12.5px;color:#d6ccbd;white-space:nowrap;flex:none}#tlList .w b{display:block;color:#fff;font-size:15px}#tlList .w b.l{color:#6cc04a}' +
    '#tlList .e{padding:28px 10px;text-align:center;color:var(--spMute,#b9ab98)}#tlList .e button{margin-top:12px;border:0;border-radius:12px;padding:11px 18px;background:#81b64c;color:#fff;font-weight:700;font-size:15px}';
  css += '#tlKinds{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:4px;padding:2px 0;margin:4px 0 6px;scrollbar-width:none}#tlKinds::-webkit-scrollbar{display:none}#tlKinds button{flex:1 0 auto;text-align:center;white-space:nowrap;font-size:12px;font-weight:650;padding:7px 9px;min-height:34px;border-radius:9px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.2);color:var(--spMute,#ddd)}#tlKinds button.on{background:linear-gradient(180deg,#ffd76a,#e8ab2a);color:#2a1a00}.tlManage{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}.tlManage button{padding:10px;border-radius:10px;color:inherit;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.15)}';
  var stl = document.createElement('style'); stl.textContent = css; document.head.appendChild(stl);
  var ccss = document.createElement('style'); ccss.textContent = `/*tlCardV2*/
#tlList .r{display:block;padding:12px;margin:8px 0;border:1px solid rgba(255,255,255,.1);border-radius:16px;background:rgba(255,255,255,.05);box-shadow:inset 4px 0 0 var(--ac,#5b8def)}
#tlList .r.s-run{--ac:#6cc04a}
#tlList .r.s-fin{--ac:#7b8196}
#tlList .r.me{background:rgba(108,192,74,.1);border-color:rgba(108,192,74,.4)}
#tlList .r .top{display:flex;align-items:flex-start;gap:12px}
#tlList .r .i{width:44px;height:44px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-size:24px;flex:none;background:rgba(255,255,255,.08)}
#tlList .r .i.k-gp,#tlList .r .i.k-mx{background:rgba(170,120,255,.24)}
#tlList .r .i.k-bl{background:rgba(91,141,239,.26)}
#tlList .r .i.k-bz{background:rgba(255,140,60,.24)}
#tlList .r .i.k-rp{background:rgba(108,192,74,.22)}
#tlList .r .i.k-kl{background:rgba(64,200,190,.22)}
#tlList .r .i.k-tr{background:rgba(245,183,43,.22)}
#tlList .r .t{padding-top:2px}
#tlList .r .t b{white-space:normal;overflow:visible;text-overflow:clip;line-height:1.3;word-break:break-word}
#tlList .r .w{padding-top:1px}
#tlList .r .chs{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
#tlList .r .c{font-size:12.5px;padding:4px 9px;border-radius:8px;background:rgba(255,255,255,.08);color:#d6ccbd}
#tlList .r .c.p{background:rgba(245,183,43,.16);color:#f5b72b}
#tlList .r .c.y{background:rgba(134,239,172,.14);color:#86efac}
`; document.head.appendChild(ccss);
  var c4 = document.createElement('style'); c4.textContent = `/*tlCardV4*/
#tlList .r{padding:14px;margin:12px 0;border-radius:20px;background:linear-gradient(160deg,#181e45,#12162f);border:1px solid #2a3160}
#tlList .r::before{display:none}
#tlList .r.me{border-color:rgba(108,192,74,.5)}
#tlList .r .hd{display:flex;align-items:center;gap:12px}
#tlList .r .hd .i{width:46px;height:46px;font-size:25px;border-radius:14px}
#tlList .r .nm{flex:1;min-width:0;font-size:18px;font-weight:800;line-height:1.25;word-break:break-word}
#tlList .r .bdg{font-size:12.5px;font-weight:700;padding:5px 11px;border-radius:10px;white-space:nowrap}
#tlList .r .b-run{background:#143d33;color:#4ee08a}
#tlList .r .b-reg{background:#1d2a5c;color:#8fb0ff}
#tlList .r .b-fin{background:#2a2f4a;color:#9aa0c0}
#tlList .r .sbar{margin:12px 0 6px;padding:10px 12px;border-radius:12px;font-size:14.5px;font-weight:700}
#tlList .r .rw{display:flex;gap:10px;align-items:flex-start;font-size:14.5px;color:#aab0d6;margin:9px 0;line-height:1.35}
#tlList .r .rw i{font-style:normal;width:22px;text-align:center;flex:none}
#tlList .r .rw b{color:#fff}
#tlList .r .rw b.cr{color:#8fa4ff}
#tlList .r .ft{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 4px 32px}
#tlList .r .btns{display:flex;gap:8px;margin-top:14px}
#tlList .r .btns button{flex:1;border:0;border-radius:14px;height:46px;font-size:15px;font-weight:700;color:#fff;background:rgba(255,255,255,.09)}
#tlList .r .btns .cta{flex:2;background:linear-gradient(90deg,#6366f1,#8b5cf6)}
#tlList .r[data-master] .btns{flex-wrap:wrap}
#tlList .r[data-master] .btns .cta{flex:1 1 100%}
#tlList .r .btns .cta2{flex:1;background:rgba(255,255,255,.11);border:1px solid rgba(255,255,255,.18);font-size:14px}
#tlList .r .btns .cta2.danger{background:rgba(190,60,60,.20);border-color:rgba(226,110,110,.42);color:#ffd9d9}
#tlList .r .btns button:active{filter:brightness(.88);transform:translateY(1px)}
`; document.head.appendChild(c4);
  var c5 = document.createElement('style'); c5.textContent = `/*tlCardV5*/
#tlList .r{box-shadow:none!important;background:rgba(0,0,0,.38)!important;border-color:rgba(255,255,255,.13)!important}
#tlList .r::before{display:none!important}
#tlList .r .b-reg{background:rgba(91,141,239,.22)!important}
#tlList .r .b-run{background:rgba(76,224,138,.16)!important}
#tlList .r .b-fin{background:rgba(255,255,255,.09)!important}
#tlList .r .rw{margin:7px 0}
#tlList .r .sbar{margin:10px 0 4px;font-size:14px}
`; document.head.appendChild(c5);
  var c6 = document.createElement('style'); c6.textContent = '/*tlShareV1*/#tlList .r .btns .shr{flex:0 0 52px;font-size:19px;padding:0}'; document.head.appendChild(c6);
  var c8 = document.createElement('style'); c8.textContent = `/*tlAvatarV1*/
#tlList .r .rw.tlAv{display:flex;align-items:center;gap:10px}
#tlList .r .rw.tlAv .av{display:flex;flex:0 0 auto}
#tlList .r .rw.tlAv .av i{width:30px;height:30px;border-radius:50%;margin-left:-9px;border:2px solid rgba(255,255,255,.22);background:#3b4a7a;color:#e6ecff;font:700 13px/26px system-ui;font-style:normal;text-align:center;overflow:hidden;display:block;flex:0 0 auto}
#tlList .r .rw.tlAv .av i:first-child{margin-left:0}
#tlList .r .rw.tlAv .av i img{width:100%;height:100%;object-fit:cover;display:block}
#tlList .r .rw.tlAv .av i.mo{background:#56659c;font-size:12px;letter-spacing:-.5px}
#tlList .r .ft .c.tk{background:rgba(129,182,76,.18);border:1px solid rgba(129,182,76,.4);color:#b7e58a;font-weight:700}
#tlList .r .ft .c.tk.on{background:linear-gradient(180deg,#ffd76a,#e2a21f);border-color:#e2a21f;color:#2a1a00}
`; document.head.appendChild(c8);
  var c7 = document.createElement('style'); c7.textContent = '/*tlBellV1*/#tlList .r .btns .bel{flex:0 0 62px;font-size:17px;padding:0}#tlList .r .btns .bel.on{background:rgba(76,224,138,.22);color:#4ee08a}'; document.head.appendChild(c7);
  var c9 = document.createElement('style'); c9.textContent = `/*tlProV1 — oltin-yashil karta*/
#tlHead button.add{background:linear-gradient(180deg,#9ad455,#6ba32c)!important;color:#16260a!important;box-shadow:0 3px 0 #4a7117;border-radius:13px!important;height:42px!important}
#tlTabs{border-bottom:0!important;background:rgba(0,0,0,.3);border-radius:12px;padding:4px;gap:4px;margin-bottom:12px}
#tlTabs button{border-radius:9px;padding:9px 0!important;color:#a2927a!important}
#tlTabs button.on{color:#2a1a00!important;background:linear-gradient(180deg,#ffd76a,#e8ab2a);border-bottom-color:transparent!important}
#tlList h5{color:#8d7d66!important;letter-spacing:1.3px!important;font-size:11px!important;margin:14px 3px 9px!important}
#tlList .r{position:relative;overflow:hidden;padding:14px!important;border-radius:20px!important;
 background:linear-gradient(170deg,rgba(255,214,130,.09),rgba(0,0,0,0) 38%),linear-gradient(180deg,#2e1f11,#171009)!important;
 border:1px solid rgba(255,196,96,.26)!important;box-shadow:0 12px 24px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,228,170,.09)!important}
#tlList .r:after{content:'';position:absolute;right:-30px;top:-30px;width:150px;height:150px;opacity:.06;pointer-events:none;
 background:repeating-conic-gradient(from 0deg,#fff 0 25%,transparent 0 50%) 0 0/26px 26px;transform:rotate(12deg)}
#tlList .r.s-run{background:linear-gradient(170deg,rgba(90,220,140,.1),rgba(0,0,0,0) 38%),linear-gradient(180deg,#132618,#0b1409)!important;border-color:rgba(90,220,140,.38)!important}
#tlList .r>*{position:relative;z-index:1}
#tlList .r .hd{align-items:flex-start!important;gap:11px!important}
#tlList .r .hd .i{width:46px;height:46px;border-radius:14px;background:linear-gradient(180deg,#9a5a18,#4a2a08)!important;border:1px solid rgba(255,196,96,.4);box-shadow:inset 0 1px 0 rgba(255,220,150,.25)}
#tlList .r.s-run .hd .i{background:linear-gradient(180deg,#1e7a44,#0c3b20)!important;border-color:rgba(90,220,140,.45)}
#tlList .r .t2{flex:1;min-width:0}
#tlList .r .t2 b.nm{display:block;font-size:18.5px;font-weight:800;line-height:1.18;letter-spacing:-.2px;word-break:break-word}
#tlList .r .t2 small{display:block;font-size:13px;font-weight:600;color:#a9977c;margin-top:3px}
#tlList .r .pz{flex:0 0 auto;text-align:center;border-radius:13px;padding:7px 11px;background:linear-gradient(180deg,#ffdf8d,#e0a120);box-shadow:0 3px 0 #9b6b0d}
#tlList .r .pz b{display:block;font:900 17px system-ui;color:#3a2500;line-height:1}
#tlList .r .pz small{display:block;font:800 9px system-ui;color:#6b4a06;letter-spacing:.7px;margin-top:2px}
#tlList .r .sbar{display:flex;align-items:center;gap:10px;margin:12px 0 0!important;padding:9px 11px!important;border-radius:13px!important;
 background:rgba(0,0,0,.32)!important;border:1px solid rgba(255,196,96,.18);color:#efe6d7!important}
#tlList .r.s-run .sbar{border-color:rgba(90,220,140,.25)}
#tlList .r .sbar .lbl{font:800 10px system-ui;color:#9d8a6c;letter-spacing:.8px;flex:0 0 auto}
#tlList .r .sbar .val{font:800 19px ui-monospace,SFMono-Regular,monospace;color:#ffd76a;letter-spacing:.5px;line-height:1.1;flex:1;min-width:0}
#tlList .r.s-run .sbar .val{color:#7ee8a2}
#tlList .r.s-fin .sbar .val{font-size:15px;color:#e8dcc4}
#tlList .r .sbar .when{margin-left:auto;text-align:right;font:600 12px system-ui;color:#a9977c;flex:0 0 auto;line-height:1.3}
#tlList .r .pbar{height:4px;border-radius:3px;background:rgba(255,255,255,.08);margin:9px 0 0;overflow:hidden}
#tlList .r .pbar i{display:block;height:100%;background:linear-gradient(90deg,#e8ab2a,#ffe7a8)}
#tlList .r.s-run .pbar i{background:linear-gradient(90deg,#3fa96a,#8ff0b4)}
#tlList .r .ft{margin:11px 0 0!important;gap:6px!important}
#tlList .r .ft .c{font-size:12.5px!important;padding:6px 10px!important;border-radius:9px!important;background:rgba(255,255,255,.07)!important;border:1px solid rgba(255,255,255,.07);color:#e3d6bd!important}
#tlList .r .ft .c.tk{background:rgba(154,212,85,.16)!important;border-color:rgba(154,212,85,.4)!important;color:#c2ea92!important;font-weight:800}
#tlList .r .ft .c.tk.on{background:linear-gradient(180deg,#ffdf8d,#e0a120)!important;border-color:#e0a120!important;color:#3a2500!important}
#tlList .r .pod{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:11px}
#tlList .r .pod div{background:rgba(255,255,255,.06);border-radius:12px;padding:9px 6px;text-align:center}
#tlList .r .pod i{display:block;width:30px;height:30px;margin:0 auto 5px;border-radius:50%;font-style:normal;font:800 13px/30px system-ui;color:#fff}
#tlList .r .pod b{display:block;font:700 12.5px system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tlList .r .pod small{font:800 13px system-ui;color:#ffd76a}
#tlList .r .rw.tlAv{margin-top:12px!important;gap:10px!important;align-items:center!important}
#tlList .r .rw.tlAv.empty{color:#c2ea92;font-weight:700;font-size:13.5px}
#tlList .r .rw.tlAv .av i{width:32px!important;height:32px!important;margin-left:-10px!important;border:2px solid rgba(255,215,140,.5)!important;
 font:800 14px/28px system-ui!important;color:#fff!important;box-shadow:0 2px 6px rgba(0,0,0,.45)}
#tlList .r .rw.tlAv .av i:first-child{margin-left:0!important}
#tlList .r .rw.tlAv .tx{font:700 14px system-ui;color:#f0e5d0}
#tlList .r .rw.tlAv .av i.a1,#tlList .r .pod i.a1{background:linear-gradient(135deg,#ff9566,#e2552a)}
#tlList .r .rw.tlAv .av i.a2,#tlList .r .pod i.a2{background:linear-gradient(135deg,#7cc8ff,#2f7fd0)}
#tlList .r .rw.tlAv .av i.a3,#tlList .r .pod i.a3{background:linear-gradient(135deg,#a5e07a,#4f9a2d)}
#tlList .r .rw.tlAv .av i.a4,#tlList .r .pod i.a4{background:linear-gradient(135deg,#d9a7ff,#8a4ed0)}
#tlList .r .rw.tlAv .av i.a5,#tlList .r .pod i.a5{background:linear-gradient(135deg,#ffd76a,#dd9f1c);color:#3a2500!important}
#tlList .r .rw.tlAv .av i.a6,#tlList .r .pod i.a6{background:linear-gradient(135deg,#6ad0c0,#1f8d7d)}
#tlList .r .rw.tlAv .av i.mo{background:linear-gradient(135deg,#8a6a3a,#4e3819)!important;font-size:11px!important}
#tlList .r .ftm{display:flex;align-items:center;gap:8px;margin-top:11px;padding:9px 11px;border-radius:11px;background:rgba(255,255,255,.06);font:600 13.5px system-ui;color:#dfe3ff}
#tlList .r .ftm .d{font-weight:800;color:#fff}#tlList .r .ftm .s{margin-left:auto;color:#9aa3d6}
#tlList .r .pod2{display:grid;gap:7px;align-items:end;margin-top:12px}
#tlList .r .pod2 .pp{min-width:0;text-align:center}
#tlList .r .pod2 .pa{position:relative;display:flex;width:48px;height:48px;margin:0 auto 6px;border-radius:50%;box-sizing:border-box;border:3px solid var(--mc);background:#3b3fa8;align-items:center;justify-content:center}
#tlList .r .pod2 .pp.pp1 .pa{width:60px;height:60px}
#tlList .r .pod2 .pa i{font:800 18px system-ui;font-style:normal;color:#fff}
#tlList .r .pod2 .pa img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%}
#tlList .r .pod2 .pa u{position:absolute;right:-4px;bottom:-3px;width:19px;height:19px;border-radius:50%;background:var(--mc);color:#2b1d0e;font:800 10.5px/15px system-ui;text-decoration:none;text-align:center;border:2px solid #10164a;box-sizing:border-box}
#tlList .r .pod2 b{display:block;font:700 13px system-ui;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tlList .r .pod2 small{display:block;font:700 12px system-ui;color:#ffd76a}
#tlList .r .btns.fb{display:flex}#tlList .r .btns.fb .cta{flex:1}#tlList .r .btns.fb .sq{flex:0 0 50px!important;width:50px!important;padding:0!important}
#tlList .r .mine{margin-top:10px;font:700 13px system-ui;color:#c2ea92;background:rgba(154,212,85,.13);border:1px solid rgba(154,212,85,.22);border-radius:11px;padding:9px 11px}
#tlList .r .spB{margin-top:11px;background:rgba(255,214,130,.07);border:1px solid rgba(255,196,96,.25);border-radius:14px;padding:10px 11px}
#tlList .r .spH{display:flex;justify-content:space-between;font:800 13px system-ui;color:#ffd76a;margin-bottom:7px}
#tlList .r .spL{display:flex;align-items:center;gap:9px;padding:4px 0;font:600 13.5px system-ui;color:#efe2c8}
#tlList .r .spL i{width:26px;height:26px;border-radius:50%;flex:none;font-style:normal;text-align:center;font:800 12px/26px system-ui;color:#fff}
#tlList .r .spL span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tlList .r .spL b.bs{font:800 10.5px system-ui;color:#2a1a00;background:linear-gradient(180deg,#ffdf8d,#e0a120);border-radius:8px;padding:2px 7px}
#tlList .r .spL em{font-style:normal;font-weight:900;color:#ffd76a}
#tlList .r .spM{font:600 12px system-ui;color:#9d8a6c;margin-top:5px}
#tlList .r .crl{margin-top:9px;font:600 12.5px system-ui;color:#9d8a6c}
#tlList .r .crl b{color:#d9c8a8;font-weight:800}
#tlList .r .btns{margin-top:13px!important;gap:8px!important}
#tlList .r .btns button{border-radius:14px!important;height:50px!important;font-size:16px!important;font-weight:800!important;
 background:rgba(255,255,255,.08)!important;color:#f0e5d0!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)!important}
#tlList .r .btns.ico{margin-top:11px!important;gap:8px}
#tlList .r .btns.ico button{flex:1!important;height:46px!important;font-size:17px!important;padding:0!important}
#tlList .r .btns.ico+.btns{margin-top:8px!important}
#tlList .r .btns .cta{flex:1;color:#16260a!important;background:linear-gradient(180deg,#a8e163,#6ea52c)!important;box-shadow:0 4px 0 #46700f!important}
#tlList .r.s-run .btns .cta{background:linear-gradient(180deg,#7ee8a2,#2f9b5b)!important;box-shadow:0 4px 0 #1b5e35!important}
#tlList .r .btns button:active{transform:translateY(2px);filter:brightness(.95)}
#tlList .r .bdg{background:rgba(255,255,255,.08)!important;color:#e3d6bd!important}
#tlList .r .bdg.b-run{background:rgba(90,220,140,.18)!important;color:#7ee8a2!important}
`; document.head.appendChild(c9);

  // category: all (Swiss va Arena birga) | group | club | admin; tab: live (Yangi) | fin (Tugagan).
  // Swiss / Arena tugmalari bo'lim emas — shu turdagi turnirni yaratish formasini ochadi.
  var tab = 'live', category = 'all', sig = '';var archiveRequest='',wasInT=false,typeFixed=false;
  function inList(t, cat) { var k = t.type || 'swiss'; return cat === 'admin' || k === 'swiss' || k === 'arena'; }
  function archiveKind(cat) { return cat === 'admin' ? 'admin' : 'all'; }
  var groupTab='directory',groupItems=[],groupRevision=null,groupPending=0,groupEditor=null,groupAdmin=false,groupFetchedAt=0,groupUid='';
  function getGroups(){if(!window.lbSend||Date.now()-groupPending<2000)return;groupPending=Date.now();window.lbSend({type:'lbGroupsList'});}
  window.__tlGroupsResponse=function(m){
    if(m.type==='lbGroupsError'){if(groupEditor){groupEditor.querySelector('#gdErr').textContent=m.error||'Xatolik';groupEditor.querySelector('#gdSave').disabled=false;}else alert(m.error||'Xatolik');return;}
    if(String(m.uid)!==String(St()?.me?.uid))return;groupItems=Array.isArray(m.items)?m.items:[];groupRevision=m.revision;groupPending=0;groupFetchedAt=Date.now();
    if(m.type==='lbGroupsList')groupAdmin=!!m.admin;
    if(m.type==='lbGroupsSaved'&&groupEditor){groupEditor.remove();groupEditor=null;}
    sig='';if(category==='group')render();
  };
  function groupEdit(id){
    if(!adminAllowed(St())||!groupAdmin)return;
    var x=groupItems.find(a=>a.id===id)||{},inp='width:100%;box-sizing:border-box;padding:11px;border:1px solid #665438;border-radius:10px;background:#20180f;color:#fff;margin:5px 0 10px';
    var flags=['🌐','🇺🇿','🇰🇿','🇷🇺','🇰🇬','🇹🇯','🇹🇲','🇬🇧','🇹🇷','🇧🇾','🇺🇦','🇦🇿','🇦🇲','🇨🇳','🇮🇳','🇧🇷','♟️'];
    if(groupEditor)groupEditor.remove();
    var ov=sheet(id?'Guruhni tahrirlash':'Guruh qo‘shish','<label>Guruh nomi<input id="gdName" maxlength="60" style="'+inp+'" value="'+esc(x.name||'')+'"></label><label>Telegram havolasi<input id="gdLink" placeholder="https://t.me/..." style="'+inp+'" value="'+esc(x.link||'')+'"></label><label>Yopiq guruh chat ID (ixtiyoriy)<input id="gdChat" placeholder="-100..." style="'+inp+'" value="'+esc(String(x.chatId||'').startsWith('-')?x.chatId:'')+'"></label><label>Bayroq<select id="gdFlag" style="'+inp+'">'+flags.map(v=>'<option'+(v===(x.flag||'🌐')?' selected':'')+'>'+v+'</option>').join('')+'</select></label><label>Ro‘yxatdagi tartib<input id="gdOrder" type="number" min="0" max="9999" style="'+inp+'" value="'+(x.order??groupItems.length+1)+'"></label><label><input id="gdOfficial" type="checkbox"'+(x.official?' checked':'')+'> Rasmiy guruh</label><p id="gdErr" style="color:#ff9292"></p><button id="gdSave" class="aB" style="width:100%;padding:12px;border-radius:10px;background:#eac358;color:#251d0d;font-weight:700">Saqlash</button>');
    groupEditor=ov;var q=s=>ov.querySelector(s);q('#gdSave').onclick=function(){q('#gdErr').textContent='';if(!q('#gdName').value.trim()||!q('#gdLink').value.trim()){q('#gdErr').textContent='Nom va havolani kiriting';return;}this.disabled=true;window.lbSend({type:'lbGroupsEdit',action:'save',id:id||'',name:q('#gdName').value,link:q('#gdLink').value,chatId:q('#gdChat').value,flag:q('#gdFlag').value,order:Number(q('#gdOrder').value),official:q('#gdOfficial').checked});};
  }
  function rewardCards(){
    var coins='<svg aria-hidden="true" viewBox="0 0 100 94" style="width:84px;height:84px;flex:none"><g fill="#d9a32e" stroke="#f6d77d" stroke-width="2"><ellipse cx="68" cy="79" rx="25" ry="10"/><ellipse cx="68" cy="71" rx="25" ry="10"/><ellipse cx="68" cy="63" rx="25" ry="10"/><ellipse cx="68" cy="55" rx="25" ry="10"/></g><circle cx="37" cy="39" r="29" fill="#dca83b" stroke="#ffe29a" stroke-width="3"/><circle cx="37" cy="39" r="22" fill="none" stroke="#a76c19" stroke-width="2"/><path d="M22 30L29 36L37 23L45 36L52 30L48 50H26Z" fill="#fff0b0"/></svg>';
    var friends='<svg aria-hidden="true" viewBox="0 0 100 94" style="width:84px;height:84px;flex:none"><circle cx="34" cy="29" r="14" fill="#8ed7ad"/><path d="M9 68V61Q9 44 34 44Q59 44 59 61V68Z" fill="#65ad87"/><circle cx="70" cy="30" r="12" fill="#b5edcd"/><path d="M51 65V58Q51 45 70 45Q89 45 89 58V65Z" fill="#8ed7ad"/><circle cx="68" cy="71" r="19" fill="#dca83b" stroke="#ffe29a" stroke-width="2.5"/><path d="M68 61V81M58 71H78" stroke="#fff0b0" stroke-width="4" stroke-linecap="round"/></svg>';
    function card(kind,title,prize,desc,foot,button,art){
      var gold=kind==='bot', bg=gold?'#302638':'#203b38',border=gold?'#98733e':'#427f63',btn=gold?'#eac358;color:#30230c':'#39875d;color:#fff';
      return '<div style="background:'+bg+';border:1px solid '+border+';border-radius:16px;padding:12px;margin:8px 0"><div style="display:flex;gap:8px;align-items:center"><div style="flex:1;min-width:0"><b style="font-size:15px">'+title+'</b><div style="font-size:23px;font-weight:900;color:#ffd16b;line-height:1.3;margin:3px 0">'+prize+'</div><div style="font-size:12px;opacity:.9;line-height:1.4">'+desc+'</div></div>'+art+'</div><button type="button" data-gd-'+kind+'="1" style="width:100%;padding:11px;border:0;border-radius:10px;background:'+btn+';font-weight:700;margin-top:8px">'+button+'</button><small style="display:block;opacity:.78;font-size:11px;margin-top:6px;line-height:1.4">'+foot+'</small></div>';
    }
    return card('bot','Botni guruhga admin qil!','1000 tangagacha','Har bir a’zo uchun 1 tanga','Botning o‘zi hisoblanmaydi. Adminlik olib tashlansa mukofot qaytarib olinadi.','＋ Botni guruhga qo‘shish',coins)+card('invite','Do‘stlaringizni taklif qiling!','+100 🪙','Har bir yangi do‘st uchun','Do‘stingiz shaxsiy havolangiz orqali yangi foydalanuvchi sifatida kirganda.','Do‘stlarni taklif qilish',friends);
  }
  function inviteUrl(uid,base){
    uid=String(uid||'');if(!/^\d{1,20}$/.test(uid))return '';
    base=String(base||'');if(!/^https:\/\/t\.me\/DraughtsPRObot(?:\/[A-Za-z0-9_]{1,64})?$/i.test(base))base='https://t.me/DraughtsPRObot/play';
    var link=base+'?startapp=ref_'+uid;
    return 'https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent('ShashkaPRO — do‘stim, shashka o‘ynashga qo‘shil!');
  }
  function directoryHtml(admin){
    return rewardCards()+'<div class="e" style="padding:8px;text-align:left">Rasmiy guruhlarimiz va shashka hamjamiyatlari</div><div style="border-radius:14px;background:rgba(255,255,255,.05);overflow:hidden">'+groupItems.filter(x=>admin||!x.hidden).map(x=>'<div style="display:flex;align-items:center;gap:10px;padding:12px 8px;border-bottom:1px solid rgba(255,255,255,.09)"><span style="font-size:27px;flex:0 0 36px;text-align:center">'+esc(x.flag)+'</span><div style="min-width:0;flex:1"><b style="font-size:15px;overflow-wrap:anywhere">'+esc(x.name)+(x.official?' <span style="color:#eac358">✓</span>':'')+'</b><div style="font-size:12px;opacity:.75">'+(x.hidden?'Yashirilgan':x.count===null?'A’zolar soni mavjud emas':x.count.toLocaleString('uz-UZ')+' a’zo')+'</div></div>'+(x.hidden?'':'<button type="button" data-gd-open="'+esc(x.link)+'" style="border:0;border-radius:10px;padding:8px 9px;background:#284b40;color:#a7e8b7;font-weight:700">Qo‘shilish</button>')+(admin?'<button type="button" data-gd-edit="'+esc(x.id)+'" aria-label="Tahrirlash">✎</button><button type="button" data-gd-toggle="'+esc(x.id)+'" aria-label="'+(x.hidden?'Tiklash':'Yashirish')+'">'+(x.hidden?'↺':'×')+'</button>':'')+'</div>').join('')+'</div>'+(!groupItems.length?'<div class="e">'+(groupRevision===null?'Guruhlar yuklanmoqda…':'Hozircha guruh qo‘shilmagan')+'</div>':'')+(admin?'<button type="button" class="cta" data-gd-add="1" style="width:100%;margin-top:10px">＋ Guruh qo‘shish</button>':'');
  }
  function requestArchive(page){if(tab!=='fin'||!['all','admin'].includes(category)||!window.lbSend)return;var s=St(),kind=archiveKind(category),key=kind+'|'+page+'|'+(s&&s.archiveEpoch);if(archiveRequest===key)return;archiveRequest=key;window.lbSend({type:'lbTArchivePage',kind:kind,page:page});setTimeout(function(){if(archiveRequest===key)archiveRequest='';},3000);}
  function adminAllowed(s) { return !!(s && s.me && s.me.adm); }
  function categoryTabs(admin) {
    return [['swiss','Swiss'],['arena','Arena'],['group','Guruh'],['club','Klublar']]   // Swiss / Arena — yaratish; Yangi / Tugagan — ostida (#tlTabs)
      .concat(admin ? [['admin','Admin']] : []);
  }
  function selectCategory(kind) {
    if (kind === 'live' || kind === 'fin') {   // Yangi / Tugagan: umumiy ro'yxat (Admin bo'limida — o'sha yerda qoladi)
      if (category !== 'admin') category = 'all';
      tab = kind;
    } else {
      category = kind;
    }
    window.__tlAdminForm = false;
    archiveRequest = '';
    var form = g('lbTform');
    if (form) form.style.display = 'none';
    sig = '';
    render();
  }
  function createKind(k, admin) { return ['master','mix','mixArena'].includes(k) ? (admin ? k : null) : ['swiss','arena'].includes(k) ? k : null; }
  function openCreate(k) { var allowed = createKind(k, adminAllowed(St())); if (!allowed) return; var f = g('lbTform'), sel = g('lbTk'); if (!f || !sel) return; window.__tlAdminForm = category === 'admin' && adminAllowed(St()); var game=g('tfGame');if(game&&game.dataset.game!=='sh'){game.dataset.game='sh';game.querySelectorAll('button[data-game]').forEach(function(b){b.classList.toggle('on',b.dataset.game==='sh');});} f.style.display='block'; enhanceForm(); if (window.__tfRefresh) window.__tfRefresh(); enhanceForm(); if (!Array.from(sel.options).some(function(o){return o.value===allowed;})) return; sel.value=allowed; sel.dispatchEvent(new Event('change',{bubbles:true})); if(window.__tfRefresh)window.__tfRefresh(); enhanceForm(); f.scrollIntoView({block:'start'}); }
  function formMode() {   // forma ochiq bo'lsa — faqat forma ko'rinadi (sarlavha, tugmalar, ro'yxat yashiriladi)
    var bx = g('lbT'), f = g('lbTform'); if (!bx) return;
    var on = !!(f && f.parentNode === bx && getComputedStyle(f).display !== 'none');
    if (!on) typeFixed = false;
    bx.classList.toggle('tlFormOn', on);
    if (f) f.classList.toggle('tlTypeFixed', on && typeFixed);
    if (f && !f.__tlObs && window.MutationObserver) { f.__tlObs = new MutationObserver(formMode); f.__tlObs.observe(f, { attributes: true, attributeFilter: ['style'] }); }
  }
  function adminPanel() { return '<div class="tlManage"><button type="button" data-tcreate="master">♛ Seans / Master klass</button><button type="button" data-tcreate="mix">🔀 Miks turnir</button><button type="button" data-tcreate="mixArena">🔀 Miks Arena</button><button type="button" data-tcreate="swiss">⚙ Doimiy turnir / sozlamalar</button></div><h5>TURNIRLARNI BOSHQARISH</h5>'; }
  // 🎟 CHIPTA: 20 🪙 — 24 soat turnirlarga cheksiz kirish
  var TK = { left: 0, price: 20, hours: 24 };
  function idt() { try { return (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) || ''; } catch (e) { return ''; } }
  function tkTxt() { if (TK.left > 0) { var m = Math.floor(TK.left / 60000), h = Math.floor(m / 60); return 'Chipta: ' + (h ? h + ' soat' : Math.max(1, m) + ' daq') + ' qoldi'; } return 'Chipta ' + TK.price + ' tanga'; }
  function tkLoad() {
    fetch('/api/ticket', { headers: { 'x-init-data': idt() } }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || typeof j.left !== 'number') return;
      TK.left = j.left; TK.price = j.price || TK.price; TK.hours = j.hours || TK.hours; sig = ''; render();
    }).catch(function () {});
  }
  function tkMsg(s) { try { var w = window.Telegram && window.Telegram.WebApp; if (w && w.showAlert) return w.showAlert(s); } catch (e) {} if (window.toast) window.toast(s, null, 3000); else alert(s); }
  function tkBuy() {
    if (TK.left > 0) return tkMsg('Chiptangiz amal qilmoqda — ' + tkTxt().replace('Chipta: ', '') + '. Turnirlarga bepul kirasiz.');
    var q = 'Chipta ' + TK.price + ' tanga — ' + TK.hours + ' soat davomida barcha turnirlarga bepul kirasiz. Olasizmi?';
    var go = function () {
      fetch('/api/ticket', { method: 'POST', headers: { 'x-init-data': idt(), 'Content-Type': 'application/json' }, body: '{}' })
        .then(function (r) { return r.json(); }).then(function (j) {
          if (j && j.ok) { TK.left = Math.max(0, (j.until || 0) - Date.now()); sig = ''; render(); tkMsg('Chipta olindi — ' + TK.hours + ' soat amal qiladi'); }
          else tkMsg(j && j.need ? 'Chipta uchun ' + j.need + ' tanga kerak' : 'Chipta olinmadi');
        }).catch(function () { tkMsg('Chipta olinmadi'); });
    };
    try { var w = window.Telegram && window.Telegram.WebApp; if (w && w.showConfirm) return w.showConfirm(q, function (ok) { if (ok) go(); }); } catch (e) {}
    if (confirm(q)) go();
  }
  setInterval(function () { if (TK.left > 0) { TK.left = Math.max(0, TK.left - 60000); sig = ''; } }, 60000);
  setTimeout(tkLoad, 1200); setInterval(tkLoad, 300000);
  // 📣 turnir yaratilgandan so'ng e'lon joyini shu yerda tanlanadi (alohida bosqich bo'lmaydi)
  var annAsked = {};
  function annCheck(T, u) {
    if (!St()?.me?.adm) return;
    for (var i = 0; i < T.length; i++) {
      var t = T[i]; if (t.status !== 'reg' || String(t.creatorUid) !== String(u) || annAsked[t.id]) continue;
      var age = Date.now() - (t.created || 0); if (!(age >= 0 && age < 120000)) continue;
      var k = 'tAnn_' + t.id, seen = false; try { seen = localStorage.getItem(k) === '1'; } catch (e) {}
      annAsked[t.id] = 1; if (seen) continue;
      try { localStorage.setItem(k, '1'); } catch (e) {}
      if (window.lbSend) window.lbSend({ type: 'lbTAnnList', tid: t.id });
    }
  }
  function fmtN(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function avCls(uid) { var s = String(uid || ''), h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997; return 'a' + (h % 6 + 1); }
  function ini(n) { n = String(n || '').replace(/^[^0-9A-Za-zА-Яа-яЎўҚқҒғҲҳ]+/, '').trim(); return esc((n.charAt(0) || '•').toUpperCase()); }
  // 💰 homiylik oynasi
  function sheet(title, html) {
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147482900;background:rgba(0,0,0,.6);display:flex;align-items:flex-end';
    ov.innerHTML = '<div style="width:100%;max-height:88vh;overflow:auto;background:#1b1209;color:#f2e9da;border:1px solid rgba(255,196,96,.3);border-radius:22px 22px 0 0;padding:14px 14px calc(env(safe-area-inset-bottom,0px) + 14px);box-sizing:border-box">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><b style="font-size:17px">' + title + '</b>' +
      '<button data-x="1" style="border:0;background:rgba(255,255,255,.1);color:#fff;border-radius:10px;width:36px;height:36px;font-size:16px">✕</button></div>' + html + '</div>';
    document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov || e.target.closest('[data-x]')) ov.remove(); };
    return ov;
  }
  function sponsor(tid) {
    var t = (St() && St().tournaments || []).filter(function (x) { return String(x.id) === String(tid); })[0] || {};
    var ov = sheet('💰 Homiy bo‘lish',
      '<div style="font-size:14px;color:#c9b793;line-height:1.5;margin-bottom:12px">«' + esc(t.name || '') + '» mukofot jamg‘armasiga qo‘shasiz. Eng kami <b style="color:#ffd76a">100 tanga</b>. Homiylik qilgach botga chiroyli rasm yuboriladi.</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' + [100, 300, 500, 1000, 5000].map(function (n) {
        return '<button data-s="' + n + '" style="flex:1;min-width:84px;border:1px solid rgba(255,214,130,.35);background:rgba(255,255,255,.07);color:#ffd76a;border-radius:12px;padding:11px 6px;font-weight:800;font-size:15px">' + n + '</button>';
      }).join('') + '</div>' +
      '<input id="spSum" type="number" min="100" placeholder="Boshqa miqdor (100 dan ko‘p)" style="width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #4a3a1c;background:#120c05;color:#fff;font-size:16px;margin-bottom:10px">' +
      '<button id="spGo" style="width:100%;border:0;border-radius:13px;padding:14px;font-weight:800;font-size:16px;color:#3a2500;background:linear-gradient(180deg,#ffdf8d,#e0a120)">💰 Homiylik qilish</button>' +
      '<div id="spErr" style="color:#ff9a9a;font-size:13.5px;min-height:18px;margin-top:8px"></div>');
    var inp = ov.querySelector('#spSum');
    ov.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { inp.value = b.getAttribute('data-s'); }; });
    ov.querySelector('#spGo').onclick = function () {
      var n = Math.floor(Number(inp.value) || 0);
      if (n < 100) { ov.querySelector('#spErr').textContent = 'Eng kami 100 tanga'; return; }
      if (window.lbSend) window.lbSend({ type: 'lbTSponsor', tid: tid, sum: n });
      ov.remove();
    };
  }
  // ⋯ tashkilotchi amallari
  function actions(tid) {
    var t = (St() && St().tournaments || []).filter(function (x) { return String(x.id) === String(tid); })[0] || {};
    if(t.status==='finished'){if(!adminAllowed(St()))return;var ov=sheet('Turnir natijasi','<button type="button" data-hide="1">🗑 Ro‘yxatdan olib tashlash</button>');ov.querySelector('[data-hide]').onclick=function(){if(confirm('Natija ro‘yxatdan yashirilsinmi? Reyting va o‘yin tarixi saqlanadi.')){if(!window.lbSend){alert('Server bilan aloqa yo‘q.');return;}window.lbSend({type:'lbTHide',tid:tid});ov.remove();}};return;}
    var reg = t.status === 'reg';
    var ov = sheet('⋯ Amallar',
      (reg && !t.startAt ? '<button data-a="start" class="aB">▶ Boshlash</button>' : '') +
      ((reg || (t.status === 'running' && t.type === 'arena' && !t.ending)) && St()?.me?.adm ? '<button data-a="invite" class="aB">📣 Bot a‘zolariga yuborish</button>' : '') +
      (St()?.me?.adm ? '<button data-a="ann" class="aB">📨 Guruhga yuborish</button>' : '') +
      '<div class="aT">⏱ Vaqtni siljitish</div>' +
      '<div style="display:flex;gap:8px;margin-bottom:10px">' + [['+15', 15], ['+1 soat', 60], ['+1 kun', 1440], ['−15', -15]].map(function (p) {
        return '<button data-add="' + p[1] + '" style="flex:1;border:1px solid rgba(255,214,130,.3);background:rgba(255,255,255,.07);color:#ffd76a;border-radius:12px;padding:11px 4px;font-weight:800;font-size:14px">' + p[0] + '</button>';
      }).join('') + '</div>' +
      '<button data-a="when" class="aB">📅 Aniq sana va vaqt</button>' +
      '<button data-a="edit" class="aB">✏️ Turnir sozlamalari</button>' +
      (reg ? '<button data-a="cancel" class="aB d">🗑 Turnirni o‘chirish</button>' : ''));
    var st = document.createElement('style');
    st.textContent = '.aB{width:100%;border:0;border-radius:13px;padding:13px;margin-bottom:8px;background:#2b1f10;color:#f2e9da;font-size:15.5px;font-weight:700;text-align:left}.aB.d{background:#4a1b1b;color:#ffd9d9}.aT{font-size:11.5px;letter-spacing:1px;color:#9d8a6c;margin:12px 2px 7px;font-weight:800}';
    ov.appendChild(st);
    ov.querySelectorAll('[data-add]').forEach(function (b) {
      b.onclick = function () { if (window.lbSend) window.lbSend({ type: 'lbTEdit', tid: tid, addMin: Number(b.getAttribute('data-add')) }); ov.remove(); };
    });
    ov.querySelectorAll('[data-a]').forEach(function (b) {
      b.onclick = function () {
        var a = b.getAttribute('data-a');
        if (a === 'start') window.lbSend({ type: 'lbTStart', tid: tid });
        else if (a === 'invite' && St()?.me?.adm) { if (!confirm('Turnir taklifi botdagi barcha a‘zolarga yuborilsinmi?')) return; window.lbSend({ type: 'lbTInvite', tid: tid }); }
        else if (a === 'ann' && St()?.me?.adm) window.lbSend({ type: 'lbTAnnList', tid: tid });
        else if (a === 'cancel') { if (!confirm('Turnir o‘chirilsinmi?')) return; window.lbSend({ type: 'lbTCancel', tid: tid }); }
        else if (a === 'when') {
          var cur = t.startAt ? new Date(t.startAt) : new Date(Date.now() + 36e5);
          var pad = function (n) { return (n < 10 ? '0' : '') + n; };
          var val = cur.getFullYear() + '-' + pad(cur.getMonth() + 1) + '-' + pad(cur.getDate()) + 'T' + pad(cur.getHours()) + ':' + pad(cur.getMinutes());
          var ov2 = sheet('📅 Boshlanish vaqti',
            '<input id="whIn" type="datetime-local" value="' + val + '" style="width:100%;box-sizing:border-box;padding:13px;border-radius:12px;border:1px solid #4a3a1c;background:#120c05;color:#fff;font-size:16px;margin-bottom:10px">' +
            '<button id="whGo" style="width:100%;border:0;border-radius:13px;padding:14px;font-weight:800;font-size:16px;color:#3a2500;background:linear-gradient(180deg,#ffdf8d,#e0a120)">Saqlash</button>');
          ov2.querySelector('#whGo').onclick = function () {
            var v = ov2.querySelector('#whIn').value; if (!v) return;
            var ts = new Date(v).getTime();
            if (!ts || ts < Date.now() + 30000) { alert('Vaqt o‘tib ketgan'); return; }
            window.lbSend({ type: 'lbTEdit', tid: tid, startAt: ts });
            ov2.remove();
          };
          ov.remove(); return;
        }
        else if (a === 'edit') { ov.remove(); editSheet(tid); return; }
        ov.remove();
      };
    });
  }
  // ✏️ turnir sozlamalari: nom, mukofot, davomiylik, vaqt nazorati, pozitsiya, berserk, reyting, chat, 🏳️ viloyatlar
  function editSheet(tid) {
    var t = (St() && St().tournaments || []).filter(function (x) { return String(x.id) === String(tid); })[0] || {};
    var reg = t.status === 'reg', adm = !!window.__isAdmin;
function swissTime(tc){const m=/^(\d{1,3}(?:\.\d{1,2})?)\+(\d{1,2})$/.exec(String(tc||''));if(!m)return false;const a=+m[1],b=+m[2];return b<=60&&((a===0&&b>0)||(a>=.25&&a<=180&&Number.isInteger(a*60)));}
    var TC = ['1+0', '2+1', '3+2', '5+3', '10+5'];var swiss=t.type==='swiss'&&!t.mix, tcParts=String(t.tc||'5+3').split('+');
    var inp = 'width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #4a3a1c;background:#120c05;color:#fff;font-size:16px';
    var lab = 'font-size:11.5px;letter-spacing:1px;color:#9d8a6c;margin:12px 2px 6px;font-weight:800';
    function chips(id, arr, cur) {
      return '<div id="' + id + '" style="display:flex;gap:7px;flex-wrap:wrap">' + arr.map(function (p) {
        var on = String(p[1]) === String(cur);
        return '<button data-v="' + p[1] + '" style="flex:1;min-width:62px;border:1px solid ' + (on ? '#ffd76a' : 'rgba(255,255,255,.14)') + ';background:' + (on ? 'rgba(255,214,130,.16)' : 'rgba(255,255,255,.05)') + ';color:' + (on ? '#ffd76a' : '#e8ddcc') + ';border-radius:11px;padding:10px 6px;font-weight:800;font-size:14px">' + p[0] + '</button>';
      }).join('') + '</div>';
    }
    var html =
      '<div style="' + lab + '">NOM</div><input id="eNm" value="' + String(t.name || '').replace(/"/g, '&quot;') + '" maxlength="30" style="' + inp + '">' +
      '<div style="display:flex;gap:9px">' +
        '<div style="flex:1"><div style="' + lab + '">MUKOFOT (TANGA)</div><input id="ePz" type="number" min="0" value="' + (t.prize || 0) + '" style="' + inp + '"' + (reg ? '' : ' disabled') + '></div>' +
        '<div style="flex:1"><div style="' + lab + '">DAVOMIYLIK (DAQ.)</div><input id="eDu" type="number" min="5" max="600" value="' + (t.durationMin || 60) + '" style="' + inp + '"' + (reg ? '' : ' disabled') + '></div>' +
      '</div>' +
      (reg ? '<div style="' + lab + '">VAQT NAZORATI</div>' + (swiss?'<div style="display:flex;gap:8px"><label style="flex:1">Daqiqa<input id="eBase" type="number" min="0" max="180" step="any" value="'+esc(tcParts[0])+'" style="'+inp+'"></label><label style="flex:1">Soniyaga qo‘shimcha<input id="eInc" type="number" min="0" max="60" step="1" value="'+esc(tcParts[1])+'" style="'+inp+'"></label></div>':chips('eTc', TC.map(function (x) { return [x, x]; }), t.tc || '3+2')) : '') +
      (reg ? '<div style="' + lab + '">BOSHLANG‘ICH HOLAT</div>' + chips('ePos', [['Standart', 'std'], ['Tasodifiy (IDF)', 'idf']], t.pos || 'std') : '') +
      (reg && (t.type === 'arena' || (t.type === 'swiss' && !t.mix)) ? '<div style="' + lab + '">BERSERK</div>' + chips('eBz', [['Yoniq', '1'], ['O‘chiq', '0']], t.berserk !== false ? '1' : '0') : '') +
      (reg ? '<div style="' + lab + '">REYTINGGA TA’SIR</div>' + chips('eRt', [['Ha', '1'], ['Yo‘q', '0']], t.rated !== false ? '1' : '0') : '') +
      (reg ? '<div style="' + lab + '">CHAT</div>' + chips('eCh', [['Ochiq', '1'], ['Yopiq', '0']], t.chatOff ? '0' : '1') : '') +
      (reg && adm && (t.type === 'arena') ? '<div style="' + lab + '">🏳️ VILOYATLAR KUBOGI</div>' + chips('eFl', [['Ha', '1'], ['Yo‘q', '0']], t.flag ? '1' : '0') : '') +
      '<div style="' + lab + '">IZOH</div><input id="eDs" value="' + esc(t.desc || '') + '" maxlength="500" placeholder="ixtiyoriy" style="' + inp + '">' +
      '<button id="eGo" style="width:100%;border:0;border-radius:13px;padding:14px;margin-top:14px;font-weight:800;font-size:16px;color:#3a2500;background:linear-gradient(180deg,#ffdf8d,#e0a120)">Saqlash</button>';
    var ov = sheet('✏️ Turnir sozlamalari', html);
    var pick = {};
    ['eTc', 'ePos', 'eBz', 'eRt', 'eCh', 'eFl'].forEach(function (id) {
      var box = ov.querySelector('#' + id); if (!box) return;
      pick[id] = box.querySelector('[data-v]') ? null : null;
      Array.prototype.forEach.call(box.querySelectorAll('[data-v]'), function (b) {
        b.onclick = function () {
          pick[id] = b.getAttribute('data-v');
          Array.prototype.forEach.call(box.querySelectorAll('[data-v]'), function (x) {
            var on = x === b;
            x.style.borderColor = on ? '#ffd76a' : 'rgba(255,255,255,.14)';
            x.style.background = on ? 'rgba(255,214,130,.16)' : 'rgba(255,255,255,.05)';
            x.style.color = on ? '#ffd76a' : '#e8ddcc';
          });
        };
      });
    });
    ov.querySelector('#eGo').onclick = function () {
      var o = { type: 'lbTEdit', tid: tid };
      var nm2 = ov.querySelector('#eNm').value.trim(); if (nm2) o.name = nm2;
      if (reg) {
        o.prize = Number(ov.querySelector('#ePz').value) || 0;
        o.duration = Number(ov.querySelector('#eDu').value) || 0;
        o.desc = ov.querySelector('#eDs').value;
        if(swiss){o.tc=ov.querySelector('#eBase').value+'+'+ov.querySelector('#eInc').value;if(!swissTime(o.tc)){alert('Vaqt noto‘g‘ri: 0–180 daqiqa, 0–60 soniya, 0+0 mumkin emas.');return;}}else if(pick.eTc)o.tc=pick.eTc;
        if (pick.ePos) o.pos = pick.ePos;
        if (pick.eBz) o.berserk = pick.eBz === '1';
        if (pick.eRt) o.rated = pick.eRt === '1';
        if (pick.eCh) o.chat = pick.eCh === '1';
        if (pick.eFl) o.flag = pick.eFl === '1';
      }
      if (window.lbSend) window.lbSend(o);
      ov.remove();
    };
  }
  // 💰 homiylar ro'yxati
  function spRow(t) {
    var sp = (t.sponsors || []).slice().sort(function (a, b) { return b.sum - a.sum; });
    if (!sp.length) return '';
    var tot = sp.reduce(function (n, x) { return n + (x.sum || 0); }, 0);
    var top = sp.slice(0, 3).map(function (x, i) {
      return '<div class="spL"><i class="' + avCls(x.uid) + '">' + ini(x.name) + '</i><span>' + esc(String(x.name || '').slice(0, 14)) + (i === 0 ? ' <b class="bs">bosh homiy</b>' : '') + '</span><em>' + fmtN(x.sum) + '</em></div>';
    }).join('');
    return '<div class="spB"><div class="spH">💰 Homiylar<span>' + fmtN(tot) + ' tanga</span></div>' + top +
      (sp.length > 3 ? '<div class="spM">yana ' + (sp.length - 3) + ' homiy</div>' : '') + '</div>';
  }
  // 🥇 jonli turnirda top-3
  function podium(t) {
    var ps = (t.players || []).filter(function (p) { return (p.score || 0) > 0 || p.games > 0; }).slice(0, 3);
    if (!ps.length) return '';
    var mc = ['#f2c94c', '#cfd6e0', '#e3a06a'], ord = ps.length === 3 ? [1, 0, 2] : ps.map(function (p, i) { return i; });
    return '<div class="pod2" style="grid-template-columns:repeat(' + ps.length + ',minmax(0,1fr))">' + ord.map(function (i) {
      var p = ps[i], id = String(p.uid == null ? '' : p.uid), ch = String(p.name || '?').replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?';
      var im = /^\d+$/.test(id) ? '<img src="/api/av/' + encodeURIComponent(id) + '" alt="" onerror="this.remove()">' : '';
      return '<div class="pp' + (i === 0 ? ' pp1' : '') + '" style="--mc:' + mc[i] + '"><span class="pa"><i>' + esc(ch) + '</i>' + im + '<u>' + (i + 1) + '</u></span><b>' + esc(p.name) + '</b><small>' + (p.score || 0) + ' ochko</small></div>';
    }).join('') + '</div>';
  }
  // 🕒 sana va vaqt (O'zbekiston vaqti, UTC+5)
  var UZM = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  function uzD(ts) { var d = new Date(ts + 18e6), p2 = function (n) { return (n < 10 ? '0' : '') + n; }; return { day: d.getUTCDate() + '-' + UZM[d.getUTCMonth()], hm: p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()), key: d.getUTCFullYear() * 1e4 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate() }; }
  function finDur(m) { return m < 60 ? m + ' daq.' : Math.floor(m / 60) + ' soat' + (m % 60 ? ' ' + (m % 60) + ' daq.' : ''); }
  function finTime(t) {
    var e = t.finishedAt || t.endAt || 0; if (!e) return '';
    var st = t.startAt && t.startAt <= e ? t.startAt : 0, E = uzD(e);
    if (!st) return '<div class="ftm"><span class="d">' + E.day + '</span><span>' + E.hm + ' da tugadi</span></div>';
    var S = uzD(st);
    return '<div class="ftm"><span class="d">' + S.day + '</span><span>' + S.hm + ' – ' + E.hm + (S.key !== E.key ? ' (' + E.day + ')' : '') + '</span><span class="s">' + finDur(Math.max(1, Math.round((e - st) / 60000))) + '</span></div>';
  }
  // 🟢 o'zingizning o'rningiz
  function myLine(t, u) {
    var ps = t.players || [], k = -1;
    for (var i = 0; i < ps.length; i++) if (String(ps[i].uid) === String(u) && !ps[i].withdrawn) { k = i; break; }
    if (k < 0) return '';
    if (t.status === 'reg') return '<div class="mine">Siz ro‘yxatdasiz — boshlanishini kuting</div>';
    return '<div class="mine">Siz: ' + (k + 1) + '-o‘rin' + (ps[k].score != null ? ' · ' + ps[k].score + ' ochko' : '') + '</div>';
  }
  // ▓ to'ldirish chizig'i
  function pct(t, now) {
    var a = 0, b = 0;
    if (t.status === 'reg' && t.startAt) { a = t.created || (t.startAt - 864e5); b = t.startAt; }
    else if (t.status === 'running' && t.startAt && t.endAt) { a = t.startAt; b = t.endAt; }
    else if (t.status === 'finished') return 100;
    else return 0;
    if (b <= a) return 0;
    return Math.max(2, Math.min(100, Math.round((now - a) / (b - a) * 100)));
  }
  // ⏳ holat qatori: yorliq · sanoq · izoh (sanoq har soniyada yangilanadi)
  function sbarParts(t, now, top0) {
    if (!top0) { var ps0 = t.players || []; top0 = ps0.filter(function (p) { return p.games > 0 || p.score > 0; })[0] || ps0[0]; }
    var hum = (t.players || []).filter(function (p) { return !p.bot; }).length;
    if (t.status === 'running') {
      if (t.ending) return { lbl: 'YAKUNLANMOQDA', val: 'oxirgi o‘yinlar', when: hum + ' ishtirokchi' };
      var live = (t.boards || []).filter(function (b) { return !b.done; }).length;
      return { lbl: t.endAt ? 'TUGASHIGA' : 'O‘YNALMOQDA', val: t.endAt ? dur(t.endAt - now) : (t.round ? t.round + ' / ' + (t.rounds || '?') + '-tur' : 'o‘ynalmoqda'),
        when: hum + ' ishtirokchi' + (live ? '<br>' + live + ' o‘yin ketyapti' : '') };
    }
    if (t.status === 'finished') return { lbl: 'YAKUNLANDI', val: top0 ? '🥇 ' + esc(String(top0.name || '').replace(/^🤖\s*/, '').slice(0, 14)) : 'tugadi',
      when: t.endAt ? (dayLbl(t.endAt) || '') + f2(new Date(t.endAt).getHours()) + ':' + f2(new Date(t.endAt).getMinutes()) : '' };
    if (!t.startAt) return { lbl: 'RO‘YXAT', val: 'ochiq', when: hum + ' ishtirokchi' };
    if (t.startAt <= now) return { lbl: 'BOSHLANMOQDA', val: 'kuting…', when: hum + ' ishtirokchi' };
    return { lbl: 'BOSHLANISHIGA', val: dur(t.startAt - now),
      when: (dayLbl(t.startAt) || 'Bugun') .replace(/,\s*$/, '') + '<br>' + f2(new Date(t.startAt).getHours()) + ':' + f2(new Date(t.startAt).getMinutes()) };
  }
  // ⏳ sarlavha ostidagi holat qatori — har soniyada yangilanadi
  function sbarTxt(t, now, top0) {
    if (!top0) { var ps0 = t.players || []; top0 = ps0.filter(function (p) { return p.games > 0 || p.score > 0; })[0] || ps0[0]; }
    if (t.status === 'running') return t.ending ? 'Yakunlanmoqda…' : 'O‘ynalmoqda' + (t.round ? ' · ' + t.round + (t.rounds ? ' / ' + t.rounds : '') + '-tur' : '') + (t.endAt ? ' · tugashiga ' + dur(t.endAt - now) : '');
    if (t.status === 'finished') return 'Yakunlandi' + (top0 ? ' · 🥇 ' + String(top0.name || '').replace(/^🤖\s*/, '').slice(0, 18) : '');
    if (!t.startAt) return 'Ro‘yxat ochiq';
    if (t.startAt <= now) return 'Boshlanmoqda';
    return 'Boshlanishiga ' + dur(t.startAt - now) + ' · ' + (dayLbl(t.startAt) || 'Bugun ') + f2(new Date(t.startAt).getHours()) + ':' + f2(new Date(t.startAt).getMinutes());
  }
  setInterval(function () {   // jonli sanoq: butun ro'yxatni qayta chizmasdan
    var s = St(), T = (s && s.tournaments) || [], now = Date.now(); if (!T.length) return;
    var ls = g('tlList'); if (!ls) return;
    for (var i = 0; i < T.length; i++) {
      var t = T[i], r = ls.querySelector('[data-tid="' + String(t.id).replace(/"/g, '') + '"]'); if (!r) continue;
      var b = r.querySelector('.sbar'); if (!b) continue;
      var P = sbarParts(t, now), vl = b.querySelector('.val'), lb = b.querySelector('.lbl'), wh = b.querySelector('.when');
      if (!vl) { var v = '⏳ ' + sbarTxt(t, now); if (b.textContent !== v) b.textContent = v; continue; }
      if (vl.innerHTML !== P.val) vl.innerHTML = P.val;
      if (lb && lb.textContent !== P.lbl) lb.textContent = P.lbl;
      if (wh && wh.innerHTML !== P.when) wh.innerHTML = P.when;
      var pb = r.querySelector('.pbar i'), pv = pct(t, now) + '%'; if (pb && pb.style.width !== pv) pb.style.width = pv;
    }
  }, 1000);
  function rowOf(t, u) {
    var sp = speed(t.tc), ps = t.players || [], bots = 0, hum = 0, inn = false, now = Date.now();
    ps.forEach(function (p) { if (p.bot) bots++; else hum++; if (String(p.uid) === u && !p.withdrawn) inn = true; });
    var kind = t.mix ? '🔀 Miks · ' + t.mix.length + ' o‘yin' : t.type === 'arena' ? '' : t.type === 'swiss' ? 'Swiss' + (t.roundsWanted ? ' · ' + t.roundsWanted + ' tur' : '') : t.type === 'olympic' || t.type === 'ko' ? 'Olimpiya tizimi' : 'Turnir';
    var name = String(t.name || 'Turnir').replace(/^[^\p{L}\p{N}]+\s*/u, '').replace(/[\s\p{Extended_Pictographic}\uFE0F]+$/u, '');
    var empty = !hum && !bots && t.status !== 'finished';
    var sub = (t.tc && t.tc !== '∞' && !t.mix ? esc(tcTxt(t.tc)) + ' ' + sp[1] + ' · ' : '') + (kind ? kind + ' · ' : '') + (empty ? '<span class="y">Bo‘sh — qo‘shiling!</span>' : hum + ' o‘yinchi') + (bots ? ' · 🤖 ' + bots : '') +
      ((t.clubIds || []).length ? ' · 👥 ' + ((t.clubIds || []).length > 1 ? 'klublar jangi' : 'klub') : '') + (t.prize ? ' · <span class="p">🏆 ' + t.prize + '</span>' : '') + (inn ? ' · <span class="y">✓ siz</span>' : '');
    var w = '';
    if (t.status === 'running') w = t.ending ? '<b class="l">yakunlanmoqda</b>oxirgi o‘yinlar' : t.endAt ? '<b class="l">' + dur(t.endAt - now) + '</b>tugashiga' : '<b class="l">' + (t.round ? t.round + '-tur' : 'jonli') + '</b>' + (t.rounds ? t.rounds + ' turdan' : 'o‘ynalmoqda');
    else if (t.status === 'reg') w = t.startAt ? '<b>' + dayLbl(t.startAt) + f2(new Date(t.startAt).getHours()) + ':' + f2(new Date(t.startAt).getMinutes()) + '</b>' + (t.startAt > now ? dur(t.startAt - now) + ' qoldi' : 'boshlanmoqda') : '<b>Ro‘yxat</b>ochiq';
    else { var top = ps.filter(function (p) { return p.games > 0 || p.score > 0; })[0] || ps[0]; w = '<b>' + (top ? '🥇 ' + esc(String(top.name || '').replace(/^🤖\s*/, '').slice(0, 14)) : 'Tugadi') + '</b>' + (t.endAt ? dayLbl(t.endAt) + f2(new Date(t.endAt).getHours()) + ':' + f2(new Date(t.endAt).getMinutes()) : 'tugadi'); }
    var spk = t.mix ? 'k-mx' : t.type === 'arena' ? (sp[1] === 'Giper' ? 'k-gp' : sp[1] === 'Bullet' ? 'k-bl' : sp[1] === 'Blits' ? 'k-bz' : sp[1] === 'Tezkor' ? 'k-rp' : 'k-kl') : 'k-tr';
    var scl = t.status === 'running' ? ' s-run' : t.status === 'finished' ? ' s-fin' : '';
    var ch = '';
    if (t.tc && t.tc !== '∞' && !t.mix) ch += '<span class="c">⏱ ' + esc(tcTxt(t.tc)) + (sp[1] ? ' · ' + sp[1] : '') + '</span>';
    if (kind) ch += '<span class="c">' + kind + '</span>';
    ch += empty ? '<span class="c y">Bo‘sh — qo‘shiling!</span>' : '<span class="c">👥 ' + hum + (bots ? ' · 🤖 ' + bots : '') + '</span>';
    if ((t.clubIds || []).length) ch += '<span class="c">🛡 ' + ((t.clubIds || []).length > 1 ? 'klublar jangi' : 'klub') + '</span>';
    if (t.prize) ch += '<span class="c p">🏆 ' + t.prize + '</span>';
    if (inn) ch += '<span class="c y">✓ siz</span>';
    var dt = function (ts) { var d = new Date(ts); return f2(d.getDate()) + '.' + f2(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + f2(d.getHours()) + ':' + f2(d.getMinutes()); };
    var top0 = ps.filter(function (p) { return p.games > 0 || p.score > 0; })[0] || ps[0];
    var bcl = t.status === 'running' ? 'b-run' : t.status === 'finished' ? 'b-fin' : 'b-reg';
    var btx = t.status === 'running' ? 'O‘ynalmoqda' : t.status === 'finished' ? 'Tugagan' : 'Faol';
    var sbt = sbarTxt(t, now, top0);
    var R = function (ic, tx) { return '<div class="rw"><i>' + ic + '</i><span>' + tx + '</span></div>'; };
    // 👥 ishtirokchilar yuzi: 5 ta avatar + «+N», keyin soni
    var avRow = (function () {
      var L = ps.filter(function (p) { return !p.withdrawn && !p.bot; });
      if (!L.length) return '<div class="rw tlAv empty">Hali hech kim qo‘shilmagan — birinchi bo‘ling</div>';
      var a = L.slice(0, 5).map(function (p) {
        var cl = avCls(p.uid), ch = ini(p.name);
        return /^\d+$/.test(String(p.uid))
          ? '<i class="' + cl + '"><img src="/api/av/' + encodeURIComponent(p.uid) + '" alt="" onerror="this.parentNode.textContent=\'' + ch + '\'"></i>'
          : '<i class="' + cl + '">' + ch + '</i>';
      }).join('') + (L.length > 5 ? '<i class="mo">+' + (L.length - 5) + '</i>' : '');
      return '<div class="rw tlAv"><span class="av">' + a + '</span><span class="tx"><b>' + hum + '</b> ishtirokchi' + (bots ? ' · 🤖 ' + bots : '') + '</span></div>';
    })();
    var fmtTx = (t.pos === 'idf' ? 'IDF 780' : 'Standart') + (t.tc && t.tc !== '∞' && !t.mix ? ' · ' + esc(tcTxt(t.tc)) + (sp[1] ? ' ' + sp[1] : '') : '') + (kind ? ' · ' + kind : '');
    var feat = '';
    if (t.type === 'arena' || (t.type === 'swiss' && t.berserk)) feat += '<span class="c">' + (t.berserk === false ? 'Berserk yo‘q' : 'Berserk') + '</span>';
    feat += '<span class="c">' + (t.rated === false ? 'Reytingsiz' : 'Reytingli') + '</span>';
    if (t.status !== 'finished') feat += '<span class="c tk' + (TK.left > 0 ? ' on' : '') + '" data-tk="1">' + tkTxt() + '</span>';
    if ((t.clubIds || []).length) feat += '<span class="c">🛡 ' + ((t.clubIds || []).length > 1 ? 'klublar jangi' : 'klub') + '</span>';
    var joinOpen=t.status==='reg'||t.type==='arena'&&t.status==='running'&&!t.ending||t.canLateJoin;var cta=t.status==='finished'?'Yakuniy natijalar':inn?'Turnirga kirish':joinOpen?'Qatnashaman':'Kuzatish';if(t.canLateJoin&&!inn)feat+='<span class="c y">'+(t.round+1)+'-turdan qo‘shilish</span>';
    if(t.type==='swiss'&&t.fire)feat+='<span class="c">Olovli</span>';
    var P = sbarParts(t, now, top0);if(t.recoveryBlocked){P.lbl='Tiklash tekshiruvi';P.val='Kutilmoqda';P.when='Admin nazorati';}
    var pz = t.prize ? '<span class="pz"><b>' + fmtN(t.prize) + '</b><small>MUKOFOT</small></span>' : '<span class="bdg ' + bcl + '">' + btx + '</span>';
    if (t.status === 'finished') {   // 🏁 tugagan: sana/vaqt, g'oliblar rasm bilan, o'rningiz, tugmalar bir qatorda
      return '<div class="r fin2' + (inn ? ' me' : '') + scl + '" data-tid="' + esc(t.id) + '">' +
        '<div class="hd"><span class="i ' + spk + '">' + (t.mix ? '🔀' : t.type === 'arena' ? sp[0] : TLI.cup) + '</span>' +
        '<span class="t2"><b class="nm">' + esc(name) + '</b><small>' + fmtTx + '</small></span>' + pz + '</div>' +
        finTime(t) + podium(t) + myLine(t, u) +
        '<div class="btns fb"><button type="button" class="cta">Yakuniy natijalar</button>' +
        (St()?.me?.adm ? '<button type="button" class="shr sq" data-share="' + esc(t.id) + '" title="Ulashish">🔗</button>' : '') +
        (adminAllowed(St()) ? '<button type="button" class="shr sq" data-act="' + esc(t.id) + '" title="Olib tashlash">🗑</button>' : '') + '</div></div>';
    }
    return '<div class="r' + (inn ? ' me' : '') + scl + '" data-tid="' + esc(t.id) + '">' +
      '<div class="hd"><span class="i ' + spk + '">' + (t.mix ? '🔀' : t.type === 'arena' ? sp[0] : TLI.cup) + '</span>' +
      '<span class="t2"><b class="nm">' + esc(name) + '</b><small>' + fmtTx + '</small></span>' + pz + '</div>' +
      '<div class="sbar ' + bcl + '"><span class="lbl">' + P.lbl + '</span><span class="val">' + P.val + '</span><span class="when">' + P.when + '</span></div>' +
      '<div class="pbar ' + bcl + '"><i style="width:' + pct(t, now) + '%"></i></div>' +
      '<div class="ft">' + feat + '</div>' + (t.status === 'finished' ? podium(t) : '') + avRow + myLine(t, u) + spRow(t) +
      (t.desc ? '<div class="crl" style="white-space:normal;overflow-wrap:anywhere">'+esc(t.desc)+'</div>' : '') + (t.creatorName ? '<div class="crl">Tashkilotchi: <b>' + esc(t.creatorName) + '</b>' + (t.prize ? ' · ' + (t.places || 3) + ' o‘ringa' : '') + '</div>' : '') +
      '<div class="btns ico">' + (St()?.me?.adm ? '<button type="button" class="shr" data-share="' + esc(t.id) + '" title="Ulashish">' + TLI.link + 'Ulashish</button>' : '') + (t.status === 'reg' && t.startAt > Date.now() && !inn ? '<button type="button" class="shr bel" data-bell="' + esc(t.id) + '" data-x="' + ((function () { try { return localStorage.getItem('tBell_' + t.id) === '1'; } catch (x) { return false; } })() ? ' on" data-on="1">' + TLI.bell + '✓' : '">' + TLI.bell) + '</button>' : '') + (t.status !== 'finished' ? '<button type="button">' + TLI.eye + 'Kuzatish</button>' : '') +
      (t.status !== 'finished' ? '<button type="button" class="shr" data-spn="' + esc(t.id) + '" title="Homiy bo‘lish">' + TLI.gift + 'Homiylik</button>' : '') +
      ((adminAllowed(St()) || (t.status !== 'finished' && String(t.creatorUid) === String(u))) ? '<button type="button" class="shr" data-act="' + esc(t.id) + '" title="Amallar">' + (t.status==='finished'?'🗑 Olib tashlash':'⋯') + '</button>' : '') + '</div><div class="btns"><button type="button" class="cta"' + (!inn && joinOpen ? ' data-join="' + esc(t.id) + '"' : '') + '>' + cta + '</button></div></div>';
  }
  window.__tlRefresh=function(){sig='';render();};
  function render() {
    var bx = g('lbT'); if (!bx) return;
    if (!bx.classList.contains('tlOn')) bx.classList.add('tlOn');
    var inT = false; try { var lp = g('lbPanel'); inT = !!(lp && lp.classList.contains('lbTMode') && lp.style.display !== 'none'); } catch (e) {}
    document.body.classList.toggle('tlOnB', inT);
    if (inT && !wasInT) { category = 'all'; tab = 'live'; archiveRequest = ''; sig = ''; }   // Turnir bo'limiga kirganda — doim «Yangi»
    else if (!inT && wasInT) { var lf = g('lbTform'); if (lf && lf.style.display !== 'none') lf.style.display = 'none'; }   // bo'limdan chiqilsa ochiq qolgan forma yopiladi
    wasInT = inT;
    var hd = g('tlHead');
    if (!hd) {
      hd = document.createElement('div'); hd.id = 'tlHead';
      hd.innerHTML = '<b>🏆 Turnirlar</b><button type="button" class="add" id="tlAdd">➕ Yaratish</button>';
      bx.insertBefore(hd, bx.firstChild);
      var tb = document.createElement('div'); tb.id = 'tlTabs'; tb.innerHTML = '<button type="button" data-tb="live" class="on">Yangi</button><button type="button" data-tb="fin">Tugagan</button>'; var cats = document.createElement('div'); cats.id='tlKinds';
      var ls = document.createElement('div'); ls.id = 'tlList';
      var form = g('lbTform'); if (form && form.parentNode === bx) { bx.insertBefore(ls, form.nextSibling); bx.insertBefore(tb, ls); } else { bx.insertBefore(ls, hd.nextSibling); bx.insertBefore(tb, ls); }
      bx.insertBefore(cats, tb);
      cats.onclick = function (e) {
        var button = e.target.closest('[data-kind]');
        if (!button) return;
        var kind = button.dataset.kind;
        if (kind === 'swiss' || kind === 'arena') {   // faqat shu turdagi turnir yaratish formasi (turini almashtirib bo'lmaydi)
          if (category === 'group' || category === 'club') { category = 'all'; tab = 'live'; archiveRequest = ''; sig = ''; }
          typeFixed = true; openCreate(kind); formMode(); return;
        }
        if (categoryTabs(adminAllowed(St())).some(function (item) { return item[0] === kind; })) {
          selectCategory(kind);
        }
      };
      g('tlAdd').onclick = function () { typeFixed=false; if(category==='group'){if(groupTab==='directory'&&adminAllowed(St())&&groupAdmin)groupEdit('');else{var gb=g('tlGroupBot');if(gb)gb.click();}return;}if(category==='club'){openCreate('swiss');var cr=g('lbTclD');if(cr)cr.open=true;formMode();return;} typeFixed=true; openCreate('swiss'); formMode(); };
      tb.onclick = function (e) {
        var button = e.target.closest('[data-tb]');
        if (!button) return;
        tab = button.dataset.tb;
        if (category === 'group' || category === 'club') category = 'all';   // Guruh/Klublardan ro'yxatga qaytish
        archiveRequest = '';
        sig = '';
        render();
      };
      tb.__set = function (k) { selectCategory(k === 'club' || k === 'fin' ? k : 'live'); };
      ls.onclick = function (e) {
        var gd=e.target.closest('[data-gd-tab],[data-gd-open],[data-gd-add],[data-gd-edit],[data-gd-toggle],[data-gd-bot],[data-gd-invite]');
        if(gd){if(gd.hasAttribute('data-gd-invite')){var url=inviteUrl(St()?.me?.uid,window.TG_APP_LINK);if(!url){alert('Avval Telegram orqali tizimga kiring.');return;}var w=window.Telegram&&window.Telegram.WebApp;if(w&&w.openTelegramLink)w.openTelegramLink(url);else window.open(url,'_blank','noopener,noreferrer');return;}if(gd.hasAttribute('data-gd-bot')){var url='https://t.me/DraughtsPRObot?startgroup=true&admin=invite_users';var w=window.Telegram&&window.Telegram.WebApp;if(w&&w.openTelegramLink)w.openTelegramLink(url);else window.open(url,'_blank','noopener,noreferrer');return;}if(gd.hasAttribute('data-gd-tab')){groupTab=gd.getAttribute('data-gd-tab');sig='';render();return;}if(gd.hasAttribute('data-gd-open')){var url=gd.getAttribute('data-gd-open');if(/^https:\/\/t\.me\/(?:[A-Za-z][A-Za-z0-9_]{3,31}|\+[A-Za-z0-9_-]{8,80})$/.test(url)){var w=window.Telegram&&window.Telegram.WebApp;if(w&&w.openTelegramLink)w.openTelegramLink(url);else window.open(url,'_blank','noopener,noreferrer');}return;}if(!groupAdmin||!adminAllowed(St()))return;if(gd.hasAttribute('data-gd-add'))groupEdit('');else if(gd.hasAttribute('data-gd-edit'))groupEdit(gd.getAttribute('data-gd-edit'));else{var id=gd.getAttribute('data-gd-toggle'),x=groupItems.find(a=>a.id===id);if(x&&confirm(x.hidden?'Guruhni qayta ko‘rsatilsinmi?':'Guruh ro‘yxatdan yashirilsinmi?'))window.lbSend({type:'lbGroupsEdit',id,action:x.hidden?'restore':'hide'});}return;}
        var gl=e.target.closest('[data-group-link]');if(gl){var url=gl.getAttribute('data-group-link');if(/^https:\/\/t\.me\/c\/\d+\/\d+$/.test(url)){var w=window.Telegram&&window.Telegram.WebApp;if(w&&w.openTelegramLink)w.openTelegramLink(url);else window.open(url,'_blank');}return;}
        var ap=e.target.closest('[data-archive-page]');if(ap){requestArchive(Number(ap.dataset.archivePage));return;}
        var create=e.target.closest('[data-tcreate]');if(create){if(category==='admin'&&adminAllowed(St())){typeFixed=true;openCreate(create.getAttribute('data-tcreate'));formMode();}return;}
        var masterCard=e.target.closest('[data-master]');if(masterCard){
          var _mid=masterCard.getAttribute('data-master');
          if(e.target.closest('[data-master-hide]')){if(adminAllowed(St())&&confirm('Natija ro‘yxatdan yashirilsinmi?'))window.lbSend({type:'lbSMHide',sid:_mid});return;}
          if(e.target.closest('[data-master-leave]')){ if(window.lbMasterLeave&&confirm('Ro\u2018yxatdan chiqasizmi?'))window.lbMasterLeave(_mid); return; }
          // ➤ Guruhga yuborish — Telegram ulashish oynasi, havola turnirni ochadi
          if(e.target.closest('[data-master-share]')){ if(St()?.me?.adm && window.lbMasterShare)window.lbMasterShare(_mid); return; }
          var _watch=!!e.target.closest('[data-master-watch]');
          if(window.lbMasterOpen)window.lbMasterOpen(_mid,!!e.target.closest('[data-master-join]'),_watch);else if(window.lbNav)window.lbNav.open('s');return;}
        var spb = e.target.closest('[data-spn]'); if (spb) { e.preventDefault(); sponsor(spb.getAttribute('data-spn')); return; }
        var acb = e.target.closest('[data-act]'); if (acb) { e.preventDefault(); actions(acb.getAttribute('data-act')); return; }
        var tkc = e.target.closest('[data-tk]'); if (tkc) { e.preventDefault(); tkBuy(); return; } var bl = e.target.closest('[data-bell]'); if (bl) { var bid = bl.getAttribute('data-bell'), k = 'tBell_' + bid, on = true; try { on = localStorage.getItem(k) !== '1'; if (on) localStorage.setItem(k, '1'); else localStorage.removeItem(k); } catch (x) {} bl.classList.toggle('on', on); bl.textContent = on ? '🔔✓' : '🔔'; if (window.lbSend) window.lbSend({ type: 'lbTNotify', tid: bid, on: on }); return; } var sh = e.target.closest('[data-share]'); if (sh) { if (!St()?.me?.adm) return; var rr = sh.closest('[data-tid]'); var tid = sh.getAttribute('data-share'); var nm = ((rr && rr.querySelector('.nm')) || {}).textContent || 'Turnir'; var sb = ((rr && rr.querySelector('.sbar')) || {}).textContent || ''; var base = window.TG_APP_LINK || 'https://t.me/DraughtsPRObot/play'; var _tw = window.Telegram && window.Telegram.WebApp, _uid = _tw && _tw.initDataUnsafe && _tw.initDataUnsafe.user && _tw.initDataUnsafe.user.id; var url = base + '?startapp=lbt_' + encodeURIComponent(tid) + (_uid ? '_r' + _uid : ''); var txt = '🏆 ' + nm + '\n' + sb.replace('⏳', '').trim() + '\nShashkaPRO turniriga qo‘shiling!'; var su = 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(txt); try { var tgw = window.Telegram && window.Telegram.WebApp; if (tgw && tgw.openTelegramLink) tgw.openTelegramLink(su); else window.open(su, '_blank'); } catch (x) { window.open(su, '_blank'); } return; } var jb2 = e.target.closest('.cta[data-join]'); if (jb2) { e.preventDefault(); if (window.lbSend) window.lbSend({ type: 'lbTJoin', tid: jb2.getAttribute('data-join') }); return; } var r = e.target.closest('[data-tid]'); if (!r) return; var id = r.getAttribute('data-tid'); if (window.tvOpen) window.tvOpen(id); };
    }
    // 👥 Klublar tabi: mavjud klublar paneli (#lbClubs) shu yerga ko'chadi; boshqa tablarda yashirin
    formMode();
    var isAdmin=adminAllowed(St()); if(category==='admin'&&!isAdmin){category='all';window.__tlAdminForm=false;var af=g('lbTform');if(af)af.style.display='none';sig='';}
    var active = category;
    var catEl = g('tlKinds'), ckey = active + '|' + isAdmin;
    if (catEl.__key !== ckey) {
      var scroll = catEl.scrollLeft;
      catEl.innerHTML = categoryTabs(isAdmin).map(function (item) {
        return '<button type="button" data-kind="'+item[0]+'" class="'+(active===item[0]?'on':'')+'">'+item[1]+'</button>';
      }).join('');
      catEl.scrollLeft = scroll;
      catEl.__key = ckey;
    }
    var pairAdmin=g('tlPairAdmin');
    if(!pairAdmin){pairAdmin=document.createElement('div');pairAdmin.id='tlPairAdmin';catEl.after(pairAdmin);}
    pairAdmin.hidden=category!=='admin'||!isAdmin;
    if(window.spPairMountAdmin)window.spPairMountAdmin(pairAdmin);
    var club = category === 'club', cl = g('lbClubs'), lsE = g('tlList'), tbE = g('tlTabs');
    tbE.style.display = '';   // Yangi / Tugagan har doim ko'rinadi; Guruh/Klublarda bosilsa — ro'yxatga qaytadi
    [].forEach.call(tbE.children, function (button) { button.classList.toggle('on', (category === 'all' || category === 'admin') && button.dataset.tb === tab); });
    bx.classList.toggle('tlClub', club);
    if (club && cl && lsE && cl.previousSibling !== tbE) bx.insertBefore(cl, lsE);
    if (window.__lbCO !== club) { window.__lbCO = club; try { if (window.lbClubFix) window.lbClubFix(); } catch (e) {} }
    if (club) { lsE.innerHTML = ''; sig = ''; return; }
    var s = St(), allT = (s && s.tournaments) || [], u = me(), now = Date.now();
    try { annCheck(allT, u); } catch (e) {}
    if(category!=='group'){var gaBtn=g('tlAdd');if(gaBtn){gaBtn.style.display='';gaBtn.textContent='➕ Yaratish';}}
    if(category==='group'){
      var gaBtn=g('tlAdd');if(gaBtn){gaBtn.style.display=groupTab==='directory'&&!isAdmin?'none':'';gaBtn.textContent=groupTab==='directory'?'＋ Guruh qo‘shish':'＋ Botni qo‘shish';}
      var gu=String(s?.me?.uid||'');if(groupUid!==gu){groupUid=gu;groupItems=[];groupRevision=null;groupAdmin=false;groupPending=0;groupFetchedAt=0;}if(groupRevision===null||groupRevision!==s?.groupDirectoryRevision||Date.now()-groupFetchedAt>=5*60*1000)getGroups();
      var ga=isAdmin&&groupAdmin,cups=(s&&s.groupCups||[]).slice().sort((a,b)=>(a.status==='done')-(b.status==='done'));
      var k='group|'+groupTab+'|'+tab+'|'+ga+'|'+groupRevision+'|'+JSON.stringify(groupItems)+'|'+JSON.stringify(cups);
      if(sig!==k){lsE.innerHTML='<div style="display:flex;gap:6px;margin:8px 0"><button type="button" data-gd-tab="directory" style="flex:1;padding:10px;border-radius:10px;border:0;background:'+(groupTab==='directory'?'#eac358;color:#2e210b':'rgba(255,255,255,.08);color:inherit')+'">Guruhlar</button><button type="button" data-gd-tab="cups" style="flex:1;padding:10px;border-radius:10px;border:0;background:'+(groupTab==='cups'?'#eac358;color:#2e210b':'rgba(255,255,255,.08);color:inherit')+'">Guruh turnirlari</button></div>'+
      (groupTab==='directory'?directoryHtml(ga):'<div class="e" style="padding:8px">Telegram guruh kuboklari<br><button type="button" id="tlGroupBot">Botni guruhga qo‘shish</button></div>'+cups.map(t=>'<div class="r"><b>'+esc(t.title)+'</b><div class="crl">'+(t.status==='done'?'Tugagan':t.status==='run'?'O‘ynalmoqda':'Ro‘yxat ochiq')+' · '+esc(t.tc)+' · '+t.players+' ishtirokchi</div>'+(t.champ?'<div class="crl">🥇 '+esc(t.champ)+'</div>':'')+(t.link?'<div class="btns"><button type="button" class="cta" data-group-link="'+esc(t.link)+'">Guruhda ochish</button></div>':'')+'</div>').join('')+(!cups.length?'<div class="e">Sizga tegishli kubok hozircha yo‘q.</div>':''));
      var gb=g('tlGroupBot');if(gb)gb.onclick=function(){var url='https://t.me/DraughtsPRObot?startgroup=true';var w=window.Telegram&&window.Telegram.WebApp;if(w&&w.openTelegramLink)w.openTelegramLink(url);else window.open(url,'_blank','noopener,noreferrer');};sig=k;}return;
    }
    var T = allT.filter(function (t) { return inList(t, category); });   // Swiss va Arena birga (Admin — hammasi)
    var ar=window.__tlArchive,ak=archiveKind(category);if(tab==='fin'){if(ar&&ar.kind===ak)T=ar.items;else requestArchive(0);}var key = JSON.stringify([ar&&ar.kind,ar&&ar.page,ar&&ar.total,category, tab, u, !!s?.me?.adm, Math.floor(now / 30000), T.map(function (t) { return [t.id, t.status, t.ending, t.startAt, t.endAt, (t.players || []).length, t.round, t.name, t.prize,t.desc,t.fire,t.berserk, (t.players || []).some(function (p) { return String(p.uid) === u && !p.withdrawn; })]; })]);
    var masters=((s&&s.simuls)||[]).filter(function(x){return x.master&&(!x.test||isAdmin)&&(tab==='fin'?['finished','cancelled'].includes(x.status):x.status==='reg'||x.status==='running');});
    key+=JSON.stringify((window.spPairCards?window.spPairCards():[]).map(function(x){return [x.id,x.status,x.teams.length,x.round,x.startAt];}));
    key+=JSON.stringify(masters.map(function(x){return [x.id,x.status,x.startAt,x.players.length,x.winReward,x.drawReward,x.score,x.coverUrl,!!(x.private&&x.private.pending),(x.players||[]).some(function(p){return String(p.uid)===u;})];}));
    if (key === sig) return; sig = key;
    var h = '';
    if (tab === 'live') {
      var run = T.filter(function (t) { return t.status === 'running'; }).sort(function (a, b) { return (a.endAt || 9e15) - (b.endAt || 9e15); });
      var reg = T.filter(function (t) { return t.status === 'reg'; }).sort(function (a, b) { return (a.startAt || 9e15) - (b.startAt || 9e15); });
      if (run.length) h += '<h5>HOZIR O‘YNALMOQDA</h5>' + run.map(function (t) { return rowOf(t, u); }).join('');
      if (reg.length) h += '<h5>TEZ ORADA</h5>' + reg.map(function (t) { return rowOf(t, u); }).join('');
      var pairs = (category !== 'group' && category !== 'club' && window.spPairCards) ? window.spPairCards() : [];
      if (pairs.length) h += "<h5>JUFTLIK TURNIRI (2×2)</h5>" + pairs.map(function (x) { var me = String((window.__lb && window.__lb.S && window.__lb.S.me && window.__lb.S.me.uid) || ""), pd = function (ts) { var d = new Date(ts); return f2(d.getDate()) + "." + f2(d.getMonth() + 1) + " " + f2(d.getHours()) + ":" + f2(d.getMinutes()); }, live = x.status === "running", blk = x.status === "blocked", ad = !!(window.__lb && window.__lb.S && window.__lb.S.me && window.__lb.S.me.adm), inn = (x.teams || []).some(function (tm) { return (tm.players || []).some(function (q) { return String(q.uid) === me; }); }), lbl = live ? "Jonli · " + x.round + "/" + x.rounds + " tur" : blk ? "To‘xtatilgan" : (x.startAt > Date.now() ? "Boshlanishiga " + dur(x.startAt - Date.now()) : "Ro‘yxat ochiq"), tone = live ? "#ff8a5c" : blk ? "#ffd76a" : "#4ade80", bord = inn ? "#7dd3fc" : "#d9a441", ppl = [].concat.apply([], (x.teams || []).map(function (tm) { return tm.players || []; })).slice(0, 6), av = ppl.map(function (q) { return "<img src=\"/api/av/" + encodeURIComponent(q.uid) + "\" alt=\"\" onerror=\"this.remove()\" style=\"width:28px;height:28px;border-radius:50%;border:2px solid #1b2260;margin-left:-8px;object-fit:cover\">"; }).join(""); return "<div data-pair=\"" + esc(x.id) + "\" style=\"background:linear-gradient(180deg,#26307a,#1b2260);border:2px solid " + bord + ";border-radius:16px;padding:12px;margin:8px 0;box-shadow:inset 0 1px 0 rgba(255,255,255,.18)\"><div style=\"display:flex;align-items:center;gap:10px\"><div style=\"width:44px;height:44px;border-radius:12px;background:radial-gradient(circle at 35% 30%,#ffe9a0,#d9a441 60%,#8a5a00);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 0 #6b4300;flex:none\"><span style=\"width:26px;height:26px;color:#3a2a00\">" + TLI.cup + "</span></div><div style=\"flex:1;min-width:0\"><div style=\"font-size:15px;font-weight:500;color:#fff;letter-spacing:.3px\">" + esc(x.name).toUpperCase() + "</div><div style=\"font-size:12px;color:#c7cbef\">Juftlik · " + x.rounds + " tur · " + esc(x.tc) + (inn ? " · <span style=\"color:#7dd3fc\">✓ siz</span>" : "") + "</div></div><span style=\"font-size:11px;font-weight:500;padding:4px 10px;border-radius:999px;background:" + tone + ";color:#1b1a4f;box-shadow:0 2px 0 rgba(0,0,0,.35);white-space:nowrap\">" + (live ? "Jonli" : blk ? "To‘xtatilgan" : "Ochiq") + "</span></div><div style=\"display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding:6px 10px;border-radius:8px;background:#0f1538;font-size:12px\"><span style=\"color:#7dd3fc;font-weight:500\">" + lbl + "</span><span style=\"color:#c7cbef\">" + x.teams.length + " juftlik</span><span style=\"color:#aab3e6\">" + (x.startAt ? pd(x.startAt) : "") + "</span></div>" + (av ? "<div style=\"display:flex;margin:10px 0 0 8px\">" + av + "</div>" : "") + "<button type=\"button\" onclick=\"window.spPairOpen&&window.spPairOpen('" + esc(x.id) + "'," + ad + ")\" style=\"width:100%;margin-top:10px;padding:10px;border:0;border-radius:12px;background:linear-gradient(180deg,#5ee07f,#16a34a);color:#fff;font-weight:500;box-shadow:0 3px 0 #0f6b32\">OCHISH</button></div>"; }).join("");
      if (!run.length && !reg.length && !pairs.length) h = '<div class="e">Hozircha rejalashtirilgan turnir yo‘q.<br><button type="button" onclick="document.getElementById(\'tlAdd\').click()">➕ Turnir yaratish</button></div>';
    } else {
      var fin = T.filter(function (t) { return t.status === 'finished'; }).sort(function (a, b) { return (b.finishedAt || b.endAt || b.startAt || b.created || 0) - (a.finishedAt || a.endAt || a.startAt || a.created || 0); });
      var lastDay = '', dNow = uzD(Date.now()).key, dYes = uzD(Date.now() - 864e5).key;
      h = fin.length ? fin.map(function (t) { var ts = t.finishedAt || t.endAt || t.startAt || t.created || 0, hd = ''; if (ts) { var D = uzD(ts); if (D.key !== lastDay) { lastDay = D.key; hd = '<h5>' + (D.key === dNow ? 'BUGUN · ' : D.key === dYes ? 'KECHA · ' : '') + D.day.toUpperCase() + '</h5>'; } } return hd + rowOf(t, u); }).join('') : '<div class="e">Tugagan turnirlar hali yo‘q.</div>'; if(ar&&ar.kind===ak){h+='<div class="btns">'+(ar.page>0?'<button data-archive-page="'+(ar.page-1)+'">‹ Oldingi</button>':'')+'<span>'+(ar.total?ar.page*10+1:0)+'–'+Math.min(ar.total,(ar.page+1)*10)+' / '+ar.total+'</span>'+((ar.page+1)*10<ar.total?'<button data-archive-page="'+(ar.page+1)+'">Keyingi ›</button>':'')+'</div>';}else h+='<div class="e">Saqlangan turnirlar yuklanmoqda…</div>';
    }
    if(masters.length){var mh='<h5>♛ MASTER-KLASS</h5>'+masters.map(function(x){var js=window.lbMasterJoinState?window.lbMasterJoinState(x,u):'closed',cta=window.lbMasterAction?window.lbMasterAction(x,u):'Batafsil';return '<div class="r" data-master="'+esc(x.id)+'" style="--ac:#d6ae64;border-color:#8e7044">'+(x.coverUrl?'<img src="'+esc(x.coverUrl)+'" alt="" loading="lazy" style="width:100%;aspect-ratio:16/7;max-height:150px;object-fit:cover;object-position:center 62%;border-radius:12px;margin-bottom:8px;display:block">':'')+'<b>♛ '+esc(x.name)+(x.test?' · Yopiq sinov':'')+'</b><div>'+esc(x.hostName)+' · '+esc(x.tc)+' · '+x.players.length+'/'+x.max+'</div><small>'+ (x.status==='running'?'🔴 JONLI':x.status==='cancelled'?'Bekor qilingan':x.status==='finished'?'Natijalar':x.startAt?esc(new Date(x.startAt+18000000).toISOString().slice(0,16).replace('T',' '))+' (Toshkent)':'Ro‘yxat ochiq')+' · 🏆 '+x.winReward+' · 🤝 '+x.drawReward+'</small><div class="btns"><button type="button" class="cta"'+(js==='join'?' data-master-join="1"':'')+'>'+cta+'</button>'
      // 👁 Tomosha — har doim ochiq: ro'yxatdan o'tgan ham turnirni ochib ko'ra oladi.
      // ✕ Chiqish — faqat ro'yxat ochiqligida va o'zi yozilgan bo'lsa.
      +'<button type="button" class="cta2" data-master-watch="1">👁 Kuzatish</button>'
      +(St()?.me?.adm ? (['finished','cancelled'].includes(x.status)?'<button type="button" class="cta2 danger" data-master-hide="1">🗑 Olib tashlash</button>':'<button type="button" class="cta2" data-master-share="1">➤ Ulashish</button>') : '')
      +((x.status==='reg'&&(js==='joined'||js==='pending'))?'<button type="button" class="cta2 danger" data-master-leave="1">✕ Chiqish</button>':'')
      +'</div></div>';}).join('');h=mh+(T.some(function(q){return tab==='fin'?q.status==='finished':q.status!=='finished';})?h:'');}
    g('tlList').innerHTML = (category==='admin'?adminPanel():'')+h;
  }
  // ---- ➕ Turnir yaratish formasi: ochiladigan ro'yxatlar o'rniga bosiladigan tugmalar (select'lar joyida qoladi — eski mantiq ishlaydi)
  var LBL = { lbTk: 'Turnir turi', lbTtb: 'Boshlang‘ich vaqt', lbTti: 'Har yurishga qo‘shimcha', lbTdur: 'Davomiyligi', lbTflag: 'Bayroq', lbTr: 'Turlar soni', lbTiv: 'Turlar orasida tanaffus', lbTsin: 'Boshlanishi', lbTp: 'Pozitsiya', lbTmg: 'Ishtirok sharti', lbTrated: 'Reyting', lbTpl: 'Mukofot oladigan o‘rinlar' };
  var SHORT = { lbTmg: function (v) { return +v ? 'Kamida ' + v + ' o‘yin' : '✅ Shartsiz'; }, lbTk: function (v, t) { return v === 'swiss' ? 'Swiss' : t; } };
  var fcss = document.createElement('style'); fcss.textContent =
    '#lbTform.tlF{background:linear-gradient(180deg,#2a1f17,#1e1610)!important;border:1px solid rgba(255,255,255,.14)!important;border-radius:18px!important;padding:14px!important;box-shadow:0 8px 24px rgba(0,0,0,.35)!important}' +
    '#lbTform.tlF select.tlHid{display:none!important}#lbTform.tlF .row{flex-wrap:wrap;gap:8px}#lbTform.tlF .row>.muted.tlHid{display:none!important}' +
    '#lbTform.tlF #lbTn{height:46px;font-size:16px;border-radius:12px}#lbTform.tlF #lbTCreate{height:46px;border-radius:12px;background:#81b64c!important;color:#fff!important;font-weight:800}' +
    '.tlCh{width:100%;margin:6px 0 2px}.tlCh>small{display:block;font-size:12px;letter-spacing:.5px;color:var(--spMute,#b9ab98);font-weight:700;text-transform:uppercase;margin-bottom:6px}' +
    '.tlCh>div{display:flex;flex-wrap:wrap;gap:6px}.tlCh button{border:1px solid rgba(255,255,255,.14)!important;background:rgba(0,0,0,.3)!important;color:#e2d9cc!important;border-radius:10px!important;padding:9px 12px!important;font-size:14px!important;font-weight:600;min-height:0;box-shadow:none!important}' +
    '.tlCh button.on{background:#81b64c!important;border-color:#81b64c!important;color:#fff!important}';
  fcss.textContent += '#lbTform .tlCh>label{display:block;margin:8px 0 4px;font-weight:600}#lbTform .tlCh>select{display:block;width:100%;box-sizing:border-box}#lbTform>details{margin:10px 0;padding:10px;border:1px solid #ffffff26;border-radius:12px}#lbTform>details>summary{cursor:pointer;font-weight:700}';
  fcss.textContent += '#lbTform.tlMaster>:not(#tlFC):not(#lbTCreate):not(.tmNameRow){display:none!important}#lbTform.tlMaster #tlFC>:not(.tmType):not(#tmFields){display:none!important}#tmFields{width:100%;box-sizing:border-box}#tmFields label{display:block;margin:12px 0 5px;font-weight:600}#tmFields input:not([type=checkbox]),#tmFields select{display:block;width:100%;min-width:0;box-sizing:border-box}#tmFields .tmPair{display:grid;grid-template-columns:1fr 1fr;gap:8px}#tmFields label.tmCheck{display:flex;gap:10px;align-items:center}#tmFields small{display:block;margin:7px 0;color:#d6c29b}';
  document.head.appendChild(fcss);
  var ffcss = document.createElement('style'); ffcss.textContent =   // ➕ forma ochiq — faqat forma; Swiss/Arena tugmasidan ochilsa turi o'zgarmaydi
    '#lbT.tlFormOn>*:not(#lbTform){display:none!important}' +
    '#lbTform.tlTypeFixed .tmType>label,#lbTform.tlTypeFixed .tmType>select{display:none!important}' +
    '#lbTform .tlTypeFx{display:none;margin:2px 2px 6px;font-size:15px;color:#e2d9cc}#lbTform.tlTypeFixed .tlTypeFx{display:block}#lbTform .tlTypeFx b{color:#fff;font-weight:800}';
  document.head.appendChild(ffcss);
  function masterFields(main){
    var el=g('tmFields');if(el)return el;
    el=document.createElement('div');el.id='tmFields';el.innerHTML="<label>🖼 Master-klass rasmi (ixtiyoriy)</label><input type=\"file\" id=\"tmCoverFile\" accept=\"image/jpeg,image/png,image/webp\"><img id=\"tmCoverPreview\" alt=\"Master-klass rasmi\" hidden style=\"width:100%;max-height:220px;object-fit:contain;border-radius:12px;margin-top:8px\"><button type=\"button\" id=\"tmCoverRemove\" hidden>Rasmni olib tashlash</button><small id=\"tmCoverInfo\">JPG, PNG yoki WebP. Rasm avtomatik ixchamlanadi.</small><label>Mezbon ID (bo‘sh bo‘lsa — o‘zingiz)</label><input id=\"tmHost\" inputmode=\"numeric\" placeholder=\"O‘yinchi ID\"><label>Ishtirokchilar soni</label><select id=\"tmMax\"><option value=\"5\">5 kishi</option><option value=\"10\">10 kishi</option><option value=\"15\">15 kishi</option><option value=\"20\">20 kishi</option><option value=\"25\">25 kishi</option><option value=\"30\" selected>30 kishi</option><option value=\"40\">40 kishi</option><option value=\"50\">50 kishi</option></select><label>Ishtirokchining vaqti</label><div class=\"tmPair\"><select id=\"tmBase\"><option value=\"0\">0 daq</option><option value=\"1\">1 daq</option><option value=\"2\">2 daq</option><option value=\"3\">3 daq</option><option value=\"5\">5 daq</option><option value=\"7\">7 daq</option><option value=\"10\" selected>10 daq</option><option value=\"15\">15 daq</option><option value=\"20\">20 daq</option><option value=\"30\">30 daq</option><option value=\"60\">60 daq</option></select><select id=\"tmInc\"><option value=\"0\">0 s</option><option value=\"1\">1 s</option><option value=\"2\">2 s</option><option value=\"3\">3 s</option><option value=\"4\">4 s</option><option value=\"5\" selected>5 s</option><option value=\"7\">7 s</option><option value=\"10\">10 s</option><option value=\"15\">15 s</option><option value=\"20\">20 s</option><option value=\"30\">30 s</option></select></div><label>Mezbonning vaqti</label><div class=\"tmPair\"><input type=\"number\" id=\"tmHostBase\" min=\"0\" max=\"180\" step=\"any\" value=\"30\" aria-label=\"Mezbon daqiqa\"><input type=\"number\" id=\"tmHostInc\" min=\"0\" max=\"30\" step=\"1\" value=\"5\" aria-label=\"Mezbon har yurishga soniya\"><small>Daqiqa</small><small>Har yurishga + soniya</small></div><label>Ranglar</label><select id=\"tmColor\"><option value=\"alt\">Navbat bilan</option><option value=\"w\">Mezbon oq</option><option value=\"b\">Mezbon qora</option></select><label>Pozitsiya</label><select id=\"tmPos\"><option value=\"std\">Standart</option><option value=\"idf\">IDF 780</option></select><label>🏆 G‘alaba uchun tanga</label><input type=\"number\" id=\"tmWin\" min=\"0\" max=\"10000\" value=\"500\"><label>🤝 Durrang uchun tanga</label><input type=\"number\" id=\"tmDraw\" min=\"0\" max=\"10000\" value=\"50\"><small id=\"tmTotal\"></small><label>Reyting chegarasi (0 — shartsiz)</label><div class=\"tmPair\"><input type=\"number\" id=\"tmMin\" min=\"0\" max=\"10000\" value=\"0\" aria-label=\"Minimal reyting\"><input type=\"number\" id=\"tmMaxElo\" min=\"0\" max=\"10000\" value=\"0\" aria-label=\"Maksimal reyting\"></div><label>Boshlanish (Toshkent vaqti)</label><input id=\"tmAt\" type=\"datetime-local\"><label class=\"tmCheck\"><input id=\"tmWeek\" type=\"checkbox\"> Har hafta takrorlash</label><label class=\"tmCheck\"><input id=\"tmAnn\" type=\"checkbox\" checked> Telegram guruhlariga e’lon</label><small>Bo‘sh sana — qo‘lda boshlash. Mukofotlar tekshiruvdan so‘ng beriladi.</small><small id=\"tmErr\" role=\"alert\" style=\"color:#ff9090\"></small>";el.insertAdjacentHTML('beforeend',"<details id=\"tmTestBox\" style=\"margin-top:14px\"><summary>🧪 Botlar bilan sinov (admin)</summary><label class=\"tmCheck\"><input type=\"checkbox\" id=\"tmTest\"> Sinov rejimi</label><div id=\"tmTestOpts\" hidden><label>Sinov doskalari (1–50)</label><input type=\"number\" id=\"tmTestCount\" min=\"1\" max=\"50\" value=\"5\"><label>Botlarni tanlang</label><div id=\"tmTestBots\"></div><small>Tanlangan botlar navbat bilan takrorlanadi. Reyting, haqiqiy tangalar, arxiv va ommaviy e’lonlar o‘zgarmaydi. Vaqt, natijalar va zaxira yurishlari sinov jadvalida ko‘rinadi.</small></div></details>");main.appendChild(el);
    var file=g('tmCoverFile'),preview=g('tmCoverPreview'),remove=g('tmCoverRemove'),info=g('tmCoverInfo'),serial=0;
    el.__cover='';el.__coverBusy=false;
    var botDefs=[['bot_easy','Shogird'],['bot_mid','Jangchi'],['bot','Yo‘lbars'],['bot_pro','Arslon'],['bot_gm','Sulton'],['bot_champ','Legend'],['bot_monster','Monster'],['bot_terminator','Terminator'],['bot_admiral','Admiral'],['bot_kingkong','King Kong']];
    g('tmTestBots').innerHTML=botDefs.map(function(b,i){return '<label class="tmCheck"><input type="checkbox" class="tmTestBot" value="'+b[0]+'" '+(i===0?'checked':'')+'> '+b[1]+' BOT</label>';}).join('');
    g('tmTest').onchange=function(){g('tmTestOpts').hidden=!this.checked;};
    function clearCover(){serial++;el.__cover='';el.__coverBusy=false;file.value='';preview.removeAttribute('src');preview.hidden=true;remove.hidden=true;info.textContent='JPG, PNG yoki WebP. Rasm avtomatik ixchamlanadi.';}
    window.lbMasterClearCover=clearCover;
    remove.onclick=clearCover;
    file.onchange=function(){
      var f=file.files&&file.files[0];if(!f)return;
      var n=++serial;el.__coverBusy=true;info.textContent='Rasm tayyorlanmoqda…';
      if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>20*1024*1024){el.__coverBusy=false;file.value='';info.textContent='JPG, PNG yoki WebP (20 MB gacha) tanlang.';return;}
      var url=URL.createObjectURL(f),img=new Image();
      img.onload=function(){URL.revokeObjectURL(url);if(n!==serial)return;
        try{
          var max=960,quality=.82,out='',canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
          for(var i=0;i<12;i++){
            var scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);out=canvas.toDataURL('image/jpeg',quality);
            if(out.indexOf('data:image/jpeg;base64,')===0&&out.length<=48000)break;
            if(quality>.45)quality-=.12;else{max=Math.round(max*.72);quality=.72;}
          }
          if(out.length>48000||out.indexOf('data:image/jpeg;base64,')!==0)throw Error('Rasmni kichraytirib bo‘lmadi');
          el.__cover=out;preview.src=out;preview.hidden=false;remove.hidden=false;info.textContent='Rasm tayyor. Almashtirish uchun boshqa rasm tanlang.';
        }catch(e){info.textContent=e.message;file.value='';}
        el.__coverBusy=false;
      };
      img.onerror=function(){URL.revokeObjectURL(url);if(n!==serial)return;el.__coverBusy=false;file.value='';info.textContent='Rasm ochilmadi. Boshqa rasm tanlang.';};
      img.src=url;
    };
    var upd=function(){if(g('tmBase').value==='0'&&g('tmInc').value==='0')g('tmInc').value='1';g('tmTotal').textContent='Maksimal mukofot: '+Math.max(Number(g('tmWin').value)||0,Number(g('tmDraw').value)||0)*Number(g('tmMax').value)+' 🪙';};
    el.addEventListener('input',upd);el.addEventListener('change',upd);upd();return el;
  }
  function masterPayload(v){
    var at=v.at?Date.parse(v.at+':00+05:00'):0;
    if(v.at&&(!Number.isFinite(at)||at<=Date.now()||at>Date.now()+90*86400000))throw Error('Kelajakdagi sana va vaqtni tanlang (90 kungacha).');
    if(v.weekly&&!at)throw Error('Haftalik sians uchun sana tanlang.');
    for(var k of ['winReward','drawReward','minElo','maxElo'])if(!Number.isInteger(v[k])||v[k]<0||v[k]>10000)throw Error('Tanga va reyting: 0–10000 butun son.');
    if(v.maxElo&&v.minElo>v.maxElo)throw Error('Reyting oralig‘i noto‘g‘ri.');
    if(v.hostUid&&!/^\d+$/.test(v.hostUid))throw Error('Mezbon ID raqam bo‘lishi kerak.');
    if(v.base==='0'&&v.inc==='0')throw Error('0+0 mumkin emas.');
    var hb=Number(v.hostBase),hi=Number(v.hostInc);if(v.hostBase===''||v.hostInc===''||!Number.isFinite(hb)||hb<0||hb>180||!Number.isInteger(hb*60)||(hb>0&&hb<0.25)||!Number.isInteger(hi)||hi<0||hi>30||(!hb&&!hi))throw Error('Mezbon vaqtini to‘g‘ri kiriting.');
    return {type:'lbSCreate',master:true,name:v.name,tc:v.base+'+'+v.inc,max:v.max,hostTc:hb+'+'+hi,color:v.color,pos:v.pos,hostUid:v.hostUid,winReward:v.winReward,drawReward:v.drawReward,minElo:v.minElo,maxElo:v.maxElo,startAt:at,weekly:v.weekly,announce:v.announce};
  }
  window.lbMasterCreate=function(){
    if(!adminAllowed(St())||!window.__tlAdminForm||!g('tmFields'))return;
    var val=id=>g(id).value, num=id=>Number(val(id)),err=g('tmErr');
    var test=g('tmTest').checked;
    if(!test&&g('tmFields').__coverBusy){err.textContent='Rasm tayyorlanmoqda…';return;}
    try{var msg=masterPayload({name:val('lbTn'),base:val('tmBase'),inc:val('tmInc'),max:num('tmMax'),hostBase:val('tmHostBase'),hostInc:val('tmHostInc'),color:val('tmColor'),pos:val('tmPos'),hostUid:val('tmHost').trim(),winReward:num('tmWin'),drawReward:num('tmDraw'),minElo:num('tmMin'),maxElo:num('tmMaxElo'),at:test?'':val('tmAt'),weekly:!test&&g('tmWeek').checked,announce:!test&&g('tmAnn').checked});msg.cover=test?'':g('tmFields').__cover||'';if(test){msg.test=true;msg.testCount=num('tmTestCount');msg.botIds=Array.from(document.querySelectorAll('.tmTestBot:checked')).map(x=>x.value);if(!msg.botIds.length)throw Error('Kamida bitta bot tanlang.');if(!Number.isInteger(msg.testCount)||msg.testCount<1||msg.testCount>50)throw Error('Sinov doskalari: 1–50.');msg.max=[5,10,15,20,25,30,40,50].find(x=>x>=msg.testCount);}err.textContent='';if(window.lbSend)window.lbSend(msg);}catch(e){err.textContent=e.message;}
  };
  function enhanceForm() {
    var f = g('lbTform'); if (!f) return;
    f.classList.add('tlF');
    function section(id, title, tag) {
      var el = g(id); if (el) return el;
      el = document.createElement(tag || 'div'); el.id = id;
      if (tag === 'details') { var sm = document.createElement('summary'); sm.textContent = title; el.appendChild(sm); }
      f.appendChild(el); return el;
    }
    var main = section('tlFC',''), adv = section('tlAdvanced','⚙ Qo‘shimcha sozlamalar','details'), adm = section('tlAdmin','🛡 Admin sozlamalari','details'), rules = section('tlRules','ℹ Turnir qoidalari','details');
    function move(el, target) { if (el && el.parentNode !== target) target.appendChild(el); }
    var kind=g('lbTk'), adminForm=adminAllowed(St())&&window.__tlAdminForm===true;if(kind&&adminForm&&!kind.querySelector('option[value="master"]')){var op=document.createElement('option');op.value='master';op.textContent='♛ Master-klass (Sians)';kind.appendChild(op);}
    if(kind&&!adminForm){['master','mix','mixArena'].forEach(function(v){var old=kind.querySelector('option[value="'+v+'"]');if(old){if(kind.value===v)kind.value='swiss';old.remove();}});}
    var isMaster=!!(kind&&kind.value==='master'&&adminForm);f.classList.toggle('tlMaster',isMaster);
    var name=g('lbTn');if(name&&name.closest('.row'))name.closest('.row').classList.add('tmNameRow');
    var order = ['lbTk','lbTrated','lbTp','lbTtb','lbTti','lbTdur','lbTsin','lbTr','lbTiv','lbTflag','lbTmg','lbTpl'];
    order.forEach(function(id) {
      var sel = g(id); if (!sel) return;
      var box = sel.__tlCh;
      if (!box) {
        box = document.createElement('div'); box.className = 'tlCh';
        var label = document.createElement('label'); label.htmlFor = 'tlSelect'+id; label.textContent = LBL[id]; box.appendChild(label);
        var proxy = document.createElement('select'); proxy.id = 'tlSelect'+id; box.appendChild(proxy);
        proxy.onchange = function() { sel.value = proxy.value; sel.dispatchEvent(new Event('change',{bubbles:true})); enhanceForm(); };
        sel.__tlCh = box; sel.classList.add('tlHid');
        var mu = sel.previousElementSibling; if (mu && mu.classList.contains('muted')) mu.classList.add('tlHid');
      }
      if (id === 'lbTtb' && !sel.querySelector('option[value="0"]')) { var z = document.createElement('option'); z.value='0'; z.textContent='0 daq'; sel.insertBefore(z,sel.firstChild); }
      if (id === 'lbTti') { var zero = g('lbTtb') && g('lbTtb').value === '0'; if (zero && sel.value === '0') sel.value='1'; }
      var proxy = box.lastChild, sig = Array.from(sel.options).map(function(o){return o.value+'|'+o.textContent;}).join(';');
      if (proxy.__sig !== sig) { proxy.__sig=sig; proxy.innerHTML=''; Array.from(sel.options).forEach(function(o){var p=document.createElement('option');p.value=o.value;p.textContent=o.textContent;proxy.appendChild(p);}); }
      if(id==='lbTti' && proxy.options.length) proxy.options[0].disabled = g('lbTtb').value==='0';
      proxy.value=sel.value;
      if(id==='lbTk'){box.classList.add('tmType');var fx=box.querySelector('.tlTypeFx');if(!fx){fx=document.createElement('div');fx.className='tlTypeFx';box.insertBefore(fx,box.firstChild);}var tn={swiss:'Swiss',arena:'Arena',mix:'Miks turnir',mixArena:'Miks Arena',master:'Master-klass'}[sel.value]||((sel.options[sel.selectedIndex]||{}).textContent||'');var th='Turnir turi: <b>'+esc(tn)+'</b>';if(fx.innerHTML!==th)fx.innerHTML=th;}
      box.style.display = sel.style.display==='none' || (sel.closest('.row') && sel.closest('.row').style.display==='none') ? 'none':'';
      move(box, ['lbTflag','lbTmg','lbTpl'].includes(id)?adv:main);
    });
    var ct=g('tfSwissTime');if(!ct){ct=document.createElement('div');ct.id='tfSwissTime';ct.className='tlCh';ct.innerHTML='<div style="display:flex;gap:8px"><label style="flex:1;min-width:0">Boshlang‘ich daqiqa<input type="number" inputmode="decimal" min="0" max="180" step="any" id="tfSwissBase" value="3" style="width:100%;box-sizing:border-box"></label><label style="flex:1;min-width:0">Har yurishga soniya<input type="number" inputmode="numeric" min="0" max="60" step="1" id="tfSwissInc" value="2" style="width:100%;box-sizing:border-box"></label></div><small>0–180 daqiqa · 0–60 soniya · 0+0 mumkin emas</small>';main.appendChild(ct);}
    var isSwiss=kind&&kind.value==='swiss';ct.style.display=isSwiss?'':'none';if(isSwiss){['lbTtb','lbTti'].forEach(id=>{var s=g(id);if(s&&s.__tlCh)s.__tlCh.style.display='none';});}if(g('lbTtb')?.__tlCh)main.insertBefore(ct,g('lbTtb').__tlCh);
    var game=g('tfGame'); if(game && game.parentNode!==main) main.insertBefore(game,g('lbTp').__tlCh);
    ['tfMix','tfMixDuration','lbTtcI'].forEach(function(id){move(g(id),main);});
    var at=g('lbTat'); if(at) move(at.closest('.row'),main);
    var desc=g('tfDesc'); if(desc) { var x=g('tfX'); if(x && x.parentNode!==main) main.appendChild(x); }
    ['lbTbzr','tfFireRow','lbTclRow','lbTpzc'].forEach(function(id){move(g(id),adv);});
    ['lbTchat','lbTpz'].forEach(function(id){var el=g(id);if(el)move(el.closest('.row'),adv);});
    ['lbTbotr','tfAdm'].forEach(function(id){move(g(id),adm);});
    adm.style.display=adminForm?'':'none';
    move(g('lbTinfo'),rules);
    var bz=g('lbTbz'), tb=g('lbTtb'); if(bz&&tb){var tc=isSwiss&&window.__tfTc?window.__tfTc():tb.value+'+'+(g('lbTti')||{}).value;bz.disabled=Number(tc.split('+')[0])===0||(isSwiss&&tc==='1+1');if(bz.disabled)bz.checked=false;}
    if(adminForm){var mf=masterFields(main);mf.style.display=isMaster?'':'none';move(mf,main);}else if(g('tmFields'))g('tmFields').style.display='none';
    var btn=g('lbTCreate'); if(btn){move(btn,f);btn.style.width='100%';if(isMaster)btn.textContent=g('tmTest')&&g('tmTest').checked?'🧪 Sinovni boshlash':'♛ Master-klass yaratish';else if(!g('tfRec')||!g('tfRec').checked)btn.textContent='🏆 Turnir yaratish';}
  }
  // ⚙️ admin «Bot kuchi» tugmasi faqat Menyu sahifasida (boshqa sahifalarda tugmalar ustida suzib turmasin)
  function gear() { var bp = g('bpBtn'); if (!bp) return; var on = document.querySelector('#nvBar button.on'), m = !!(on && /Menyu|Меню|Menu/i.test(on.textContent || '')); bp.style.setProperty('display', 'none', 'important'); }   // endi Menyu → ADMIN → «Bot kuchi» kartasidan ochiladi
  setInterval(function () { try { render(); enhanceForm(); gear(); } catch (e) {} }, 1000);
  setTimeout(function () { try { render(); } catch (e) {} }, 300);
})();

;(function(){var s=document.createElement('style');s.textContent=`#tlList .r,#tlList .r.me,#tlList .r.s-run{background:transparent!important;box-shadow:none!important;border:1px solid rgba(157,176,218,.35)!important;border-radius:9px!important;padding:8px!important;margin:6px 0!important}#tlList .r:after{display:none!important}#tlList .r .t2 b.nm{font-size:15px!important;font-weight:900!important}#tlList .r .t2 small{font-size:12px!important;font-weight:700!important;color:#c2cce3!important}#tlList .r .hd .i{width:34px!important;height:34px!important;border-radius:7px!important}#tlList .r .btns{gap:5px!important;margin-top:7px!important}#tlList .r .btns button{height:36px!important;min-height:36px!important;font-size:13px!important;font-weight:800!important;border-radius:6px!important}#tlList .r .btns.ico button{height:32px!important;min-height:32px!important;font-size:11px!important}#tlList .r .sbar{margin-top:6px!important;padding:6px!important;border-radius:6px!important;background:transparent!important}#tlList .r .sbar .val{font-weight:900!important;font-size:16px!important}#tlList .r.s-fin .sbar,#tlList .r.s-fin .pbar{display:none!important}#tlList .r .pod{gap:3px!important;margin-top:6px!important}#tlList .r .pod div{background:transparent!important;padding:4px 0!important}#tlList .r .pod b{font-weight:800!important}#tlList .r .ft{margin-top:6px!important}#tlList .r .ft .c{padding:3px 5px!important;font-weight:700!important}#tlList .r .rw.tlAv{margin-top:6px!important}#tlList .r .crl{margin-top:5px!important;color:#c2cce3!important}#tlList .r .btns .cta{background:#6654d8!important;box-shadow:none!important;color:#fff!important}`;document.head.appendChild(s);})();
