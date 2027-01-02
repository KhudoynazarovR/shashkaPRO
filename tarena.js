/* tarena.js — ⚔️ Arena turniri sahifasi (lidraughts uslubida): jadval + ochko ketma-ketligi + 🔥, sahifalash,
   Qatnashish/Pauza, ma'lumot va shartlar, yetakchi o'yin (jonli doska), TOP o'yinlar, chat, qoidalar.
   Faqat type==='arena' turnirlar uchun window.tvOpen ni egallaydi; qolgan turnirlar eski oynada ochiladi. */
;(function () {
  if (window.__tArena) return; window.__tArena = 1;
  var PER = 10;
  function g(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]; }); }
  function L() { return window.__lb || null; }
  function St() { try { return window.__lb ? window.__lb.S : null; } catch (e) { return null; } }
  function findT(id) { var s = St(); if (!s || !s.tournaments) return null; for (var i = 0; i < s.tournaments.length; i++) if (String(s.tournaments[i].id) === String(id)) return s.tournaments[i]; return null; }
  function me() { var s = St(); return s && s.me ? String(s.me.uid) : ''; }
  function send(m) { var l = L(); if (l && l.send) l.send(m); }
  function fmt(ms) { ms = Math.max(0, ms); var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function clk(ms) { if (ms == null) return ''; ms = Math.max(0, ms); var s = Math.ceil(ms / 1000), m = Math.floor(s / 60), x = s % 60; return m + ':' + (x < 10 ? '0' : '') + x; }
  // 🏳️ viloyat belgisi (SRX…) yoki chet el bayrog'i
  function bdg(k, c, t) { return /^[A-Z]+$/.test(String(k)) ? '<span title="' + esc(t || '') + '" style="display:inline-block;min-width:30px;padding:1px 4px;margin-right:5px;border-radius:5px;background:' + c + ';color:#fff;font-size:10.5px;font-weight:900;letter-spacing:.3px;text-align:center;vertical-align:1px">' + esc(k) + '</span>' : '<span title="' + esc(t || '') + '" style="margin-right:4px">' + esc(k) + '</span>'; }
  function nm(s) { return esc(String(s || '').replace(/^🤖\s*/, '')); }
  function avT(p) {
    var id = String(p && p.uid != null ? p.uid : ''), ch = String((p && p.name) || '?').replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?';
    if (/^\d+$/.test(id)) return '<span class="taAv"><img src="/api/av/' + encodeURIComponent(id) + '" alt="" onerror="this.outerHTML=\'<i>' + esc(ch) + '</i>\'"></span>';
    return '<span class="taAv"><i>' + esc(ch) + '</i></span>';
  }
  function tcInfo(tc) {
    var a = String(tc || '3+2').split('+'), b = Number(a[0]) || 0, inc = Number(a[1]) || 0, est = b * 60 + inc * 40;
    var sp = est < 30 ? ['⚡', 'Giper'] : est < 180 ? ['🚀', 'Bullet'] : est < 480 ? ['🔥', 'Blits'] : ['⏱', 'Rapid'];
    return { icon: sp[0], name: sp[1], txt: (b > 0 && b < 1 ? Math.round(b * 60) + ' s' : b) + ' + ' + inc };
  }
  // ✋ jadval faqat mazmuni o'zgarganda qayta chiziladi: aks holda boshqa o'yindagi har yurishda qatorlar almashib, barmoq bosgan raqam yo'qolib qoladi
  function setHtml(el, h) { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } }
  // ochko ketma-ketligi: '0'..'9' oddiy, 'A'..'I' (=1..9) va 'o' (=0) — olovdagi o'yin
  function sheetHtml(s, uid) {
    s = String(s || ''); var out = '', n = s.length, u = esc(String(uid == null ? '' : uid));
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i), fire = false, v = ch;
      if (ch === 'o') { fire = true; v = '0'; } else if (ch >= 'A' && ch <= 'I') { fire = true; v = String(ch.charCodeAt(0) - 64); }
      out += '<i class="' + (fire ? 'f' : v === '0' ? 'z' : v === '1' ? 'd' : 'w') + '" data-a="sg" data-u="' + u + '" data-k="' + (n - 1 - i) + '">' + v + '</i>';
    }
    return out;
  }

  var css = '' +
    '#taP{position:fixed;inset:0;z-index:2147483050;display:none;flex-direction:column;background:var(--spBg2,#1b130d);color:#f2ede6;font-family:-apple-system,system-ui,Roboto,"Segoe UI","Noto Sans",Arial,sans-serif;font-variant-numeric:tabular-nums}' +
    '#taP.on{display:flex}' +
    'body.taOn #lbPanel{visibility:hidden!important}' +
    'body.taOn #lbToasts{z-index:2147483100!important}' +   // «yangi o'yin — 3 soniyada o'tasiz» xabari arena ustida ko'rinsin
    '#taP .taTop{display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 10px;background:rgba(18,13,9,.84);border-bottom:1px solid rgba(255,255,255,.09)}' +
    '#taP .taBk{border:0;background:rgba(255,255,255,.09);color:#fff;border-radius:12px;width:40px;height:40px;font-size:18px;flex:none}' +
    '#taP .taTt{flex:1;min-width:0}#taP .taTt b{display:block;font-size:18px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#taP .taTt small{display:block;font-size:12px;color:var(--spMute,#b9ab98);margin-top:2px}' +
    '#taP .taCd{font-size:20px;font-weight:800;color:#fff;flex:none}#taP .taCd:not(:empty){background:#5d8a2f;border-radius:10px;padding:5px 10px;box-shadow:inset 0 -2px 0 rgba(0,0,0,.25)}' +
    '#taP .taSc{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;padding:0 0 calc(env(safe-area-inset-bottom,0px) + 18px)}' +
    '#taP .taBar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:8px 8px;background:rgba(18,13,9,.84);border-bottom:1px solid rgba(255,255,255,.09);position:sticky;top:0;z-index:2}' +
    '#taP .taBar button.n{border:0;background:transparent;color:#d6ccbd;font-size:17px;padding:6px 7px;border-radius:8px;flex:none}#taP .taBar button.n:disabled{opacity:.3}' +
    '#taP .taPg{font-size:14px;color:#d6ccbd;min-width:0;flex:1;text-align:center;white-space:nowrap}' +
    '#taP .taJ{margin-left:auto;flex:none;white-space:nowrap;border:0;border-radius:10px;padding:9px 12px;font-weight:800;font-size:14px;letter-spacing:.3px;color:#fff;background:#81b64c;box-shadow:0 3px 0 #5a8a2e}' +
    '#taP .taJ.p{background:#3a2e24;box-shadow:0 3px 0 #1f1812}#taP .taJ.s{background:#d97706;box-shadow:0 3px 0 #92400e}#taP .taJ.d{background:#c93b3b;box-shadow:0 3px 0 #7f1d1d}' +
    '#taP #taMenu{flex-direction:column;gap:8px;padding:10px 12px;background:rgba(18,13,9,.84);border-bottom:1px solid rgba(255,255,255,.09)}' +
    '#taP #taJw.taJwIn{display:flex;gap:6px;margin-left:auto;flex:none;align-items:center}#taP #taJw .taJ{margin-left:0;flex:none;padding:7px 11px;font-size:13px;white-space:nowrap;text-align:center}' +
    '#taP #taMenu[style*="flex"]{display:flex!important}#taP #taMenu .taJ{margin-left:0;width:100%;text-align:left}' +
    '#taP #taRows{margin:10px 10px 0;border-radius:14px;overflow:hidden;background:var(--spCard,rgba(30,22,16,.8));border:1px solid var(--spLine,rgba(255,255,255,.08))}#taP .taTh{display:grid;grid-template-columns:30px minmax(0,1fr) 56px;gap:6px;padding:8px 10px;font-size:11px;letter-spacing:1px;font-weight:800;color:var(--spMute2,#a89886);text-transform:uppercase;background:rgba(0,0,0,.2);border-bottom:1px solid rgba(255,255,255,.08)}#taP .taTh span:first-child{text-align:center}#taP .taTh span:last-child{text-align:right}#taP .taRow{display:grid;grid-template-columns:30px 40px minmax(0,1fr) 56px;align-items:center;gap:8px;padding:11px 10px;border-bottom:1px solid rgba(255,255,255,.06)}#taP .taRow:last-child{border-bottom:0}#taP .taRk.m1,#taP .taRk.m2,#taP .taRk.m3{width:24px;height:24px;line-height:24px;border-radius:50%;color:#2b1d0e;font-weight:900;margin:0 auto}#taP .taRk.m1{background:linear-gradient(145deg,#fde68a,#d4a017)}#taP .taRk.m2{background:linear-gradient(145deg,#f1f5f9,#94a3b8)}#taP .taRk.m3{background:linear-gradient(145deg,#f3c39a,#b06a35)}#taP .taRow.np{opacity:.55}#taP .taNm small .np{margin-left:4px}#taP .taRow.pz .taNm b,#taP .taRow.pz .taAv{opacity:.7}#taP .taNm small .pzL{margin-left:6px;color:#e9c46a}#taP .taWt{margin:10px 10px 0;padding:10px 12px;border-radius:12px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08);font-size:13.5px;line-height:1.45;color:#e2d9cc}#taP .taWt b{color:#fff}' +
    '#taP .taRow:nth-child(even){background:rgba(255,255,255,.025)}#taP .taRow.me{background:rgba(129,182,76,.14);box-shadow:inset 3px 0 0 #81b64c}' +
    '#taP .taRk{font-size:14px;color:var(--spMute,#b9ab98);text-align:center}#taP .taRk.ps{color:#9c8f80;font-weight:800;letter-spacing:-1px}' +
    '#taP .taAv{width:40px;height:40px;border-radius:50%;overflow:hidden;flex:none;display:inline-flex;align-items:center;justify-content:center;background:#4a3b2e;color:#fff;font-weight:800;font-size:16px;margin:0}#taP .taAv img{width:100%;height:100%;object-fit:cover;display:block}#taP .taAv i{font-style:normal}' +
    '#taP .taNm{min-width:0}#taP .taNm b{display:block;font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#taP .taNm small{font-size:12px;color:var(--spMute,#b9ab98)}#taP .taNm small .u{color:#6cc04a}#taP .taNm small .dn{color:#e5534b}#taP .taNm small .pl{color:#5fb3ff;margin-left:4px}' +
    '#taP .taSh{display:flex;flex-wrap:wrap;gap:0 11px;margin-top:5px;font-size:16px;line-height:26px;font-weight:700}' +
    '#taP .taSh i{font-style:normal;cursor:pointer;-webkit-tap-highlight-color:transparent}#taP .taSh i:active{opacity:.5}#taP .taSh i.w{color:#9fd36f}#taP .taSh i.d{color:#e2d9cc}#taP .taSh i.z{color:#7d6f60}#taP .taSh i.f{color:#ff9b2f;font-weight:800}' +
    '#taP .taPt{text-align:right;font-weight:800;font-size:16px;white-space:nowrap}.taFireSlot{display:inline-block;width:16px;margin-left:2px;text-align:center;font-size:12px}#taP .taPt.f{color:#ff9b2f}' +
    '#taP .taEm{padding:22px 14px;text-align:center;color:var(--spMute,#b9ab98)}' +
    '#taP .taCard{margin:12px 10px 0;background:rgba(18,13,9,.84);border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:12px 14px}' +
    '#taP .taCard h4{margin:0 0 8px;font-size:13px;letter-spacing:.6px;color:var(--spMute,#b9ab98);font-weight:700;text-transform:uppercase}' +
    '#taP .taInf{display:flex;gap:12px;align-items:center}#taP .taInf .ic{font-size:30px}#taP .taInf div{font-size:15px;line-height:1.45}' +
    '#taP .taLn{display:block;margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.09);font-size:14px;line-height:1.5}' +
    '#taP .taLn.bad{color:#f87171}#taP .taLn.ok{color:#86efac}' +
    '#taP .taTp3{display:grid;gap:8px;align-items:end;margin:10px 10px 0}#taP .taTc{min-width:0;text-align:center;padding:14px 6px 12px;border-radius:16px;background:var(--spCard,rgba(30,22,16,.8));border:1px solid var(--spLine,rgba(255,255,255,.08))}#taP .taTc.taT1{border-color:#8a7330;padding:18px 6px 16px}#taP .taTph{position:relative;width:62px;height:62px;margin:0 auto 8px}#taP .taTc.taT1 .taTph{width:76px;height:76px}#taP .taTim{display:flex;width:100%;height:100%;border-radius:50%;overflow:hidden;box-sizing:border-box;border:3px solid var(--mc);align-items:center;justify-content:center;background:#4a3b2e;font-weight:800;font-size:22px}#taP .taTim img{width:100%;height:100%;object-fit:cover;display:block}#taP .taTim i{font-style:normal}#taP .taTmd{position:absolute;right:-3px;bottom:-1px;width:22px;height:22px;border-radius:50%;background:var(--mc);color:#2b1d0e;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2px solid #111}#taP .taTc b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#taP .taTc em{display:block;font-style:normal;font-size:26px;font-weight:800;margin-top:4px}#taP .taTc.taT1 em{font-size:30px;color:#ffc94a}#taP .taTc small{display:block;font-size:11.5px;color:var(--spMute,#b9ab98)}#taP .taTc small.tm{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#taP .taTcn{font-size:12px;color:#ffc94a;font-weight:700;margin-top:2px}' +
    '#taP .taPod{display:flex;align-items:flex-end;justify-content:center;gap:8px;margin:14px 10px 4px}' +
    '#taP .taPod div{flex:1;max-width:120px;text-align:center;border-radius:12px 12px 4px 4px;padding:10px 6px;background:rgba(30,22,16,.85)}' +
    '#taP .taPod div b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#taP .taPod div em{font-style:normal;font-size:26px;display:block}#taP .taPod div small{color:#f5b72b;font-weight:800}' +
    '#taP .taPod .p1{padding-top:22px;background:linear-gradient(180deg,#8a6a12,rgba(30,22,16,.85))}' +
    // 🖼 shohsupadagi profil rasmi: dumaloq surat, pastki burchakda medal
    '#taP .taPav{position:relative;display:block;width:56px;height:56px;margin:0 auto 7px;border-radius:50%;background:#3b3fa8;overflow:visible}' +
    '#taP .taPav i{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:800;font-size:22px;color:#fff;border-radius:50%;overflow:hidden}' +
    '#taP .taPav img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%;z-index:1}' +
    '#taP .taPav em{position:absolute;right:-4px;bottom:-4px;z-index:2;font-size:20px;display:block;line-height:1;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}' +
    '#taP .taPod .p1 .taPav{width:66px;height:66px;box-shadow:0 0 0 3px rgba(255,215,106,.55)}' +
    '#taP #taFeatC{margin:10px 0 0;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none}#taP #taFeatC h4{padding:0 8px}#taP .taFt{display:grid;grid-template-columns:repeat(8,1fr);width:100%;max-width:560px;aspect-ratio:1;margin:0 auto;border:0;border-radius:0;box-shadow:none;box-sizing:border-box}' +
    '#taP .taFt i{aspect-ratio:1;display:flex;align-items:center;justify-content:center}#taP .taFt i.l{background:#f3bb86}#taP .taFt i.d{background:#7b2f13}' +
    '#taP .taFt u{display:block;width:80%;height:80%;border-radius:50%;box-shadow:inset 0 -3px 0 rgba(0,0,0,.35),0 1px 2px #0008;position:relative}' +
    '#taP .taFt u.w{background:#efefeb}#taP .taFt u.b{background:#232327}#taP .taFt u.k::after{content:"K";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:70%;color:#f5b72b}' +
    '#taP .taFp{display:flex;justify-content:space-between;align-items:center;font-size:14px;max-width:560px;margin:0 auto;padding:3px 6px;box-sizing:border-box}' +
    '#taP .taFp b{font-weight:600}#taP .taFp small{color:var(--spMute,#b9ab98)}#taP .taFp .c{background:rgba(0,0,0,.35);border-radius:6px;padding:2px 8px;font-weight:700}' +
    '#taP .taW{display:block;width:100%;max-width:360px;margin:10px auto 0;border:0;border-radius:10px;padding:10px;background:rgba(255,255,255,.1);color:#fff;font-weight:700;font-size:14px}' +
    '#taP .taTg{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.09)}' +
    '#taP .taTg:last-child{border-bottom:0}#taP .taTg div{font-size:14px;line-height:1.5;min-width:0}#taP .taTg div span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#taP .taTg small{color:var(--spMute,#b9ab98)}#taP .taTg .rk{position:static;opacity:1;display:inline-block;background:rgba(255,255,255,.09);border-radius:5px;padding:0 5px;font-size:12px;margin-right:4px;color:#d6ccbd}' +
    '#taP .taTg button{border:0;border-radius:9px;background:rgba(255,255,255,.1);color:#fff;padding:8px 10px;font-size:13px}' +
    '#taP .cHd{display:flex;align-items:center;justify-content:space-between}#taP .cSw{position:relative;display:inline-block;width:44px;height:24px;margin:0;flex:none}#taP .cSw input{opacity:0;width:0;height:0;position:absolute}#taP .cSw i{position:absolute;inset:0;background:rgba(255,255,255,.14);border-radius:999px;transition:.2s}#taP .cSw i:before{content:"";position:absolute;width:18px;height:18px;left:3px;top:3px;background:#fff;border-radius:50%;transition:.2s}#taP .cSw input:checked+i{background:#81b64c}#taP .cSw input:checked+i:before{transform:translateX(20px)}#taP .cFt{margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,.09);color:#9c8f80;font-size:12px}#taP .cX{float:right;border:0;border-radius:8px;background:rgba(255,255,255,.09);color:#d6ccbd;font-size:12px;padding:4px 9px;font-weight:700}#taP .cm{display:flex;gap:8px;margin:0 0 10px;align-items:flex-start}#taP .cm .taAv{margin:0;width:30px;height:30px;font-size:14px}#taP .cb{min-width:0;flex:1}#taP .cb>b{font-size:13px;color:#e9c46a}#taP .cm.me .cb>b{color:#f5b72b}#taP .cq{border-left:3px solid #81b64c;padding:2px 8px;margin:3px 0;font-size:12px;color:#cdbfae;background:rgba(255,255,255,.06);border-radius:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#taP .ct{font-size:14px;line-height:1.4;word-break:break-word;color:#f2f2f7}#taP .cA{display:flex;gap:4px;flex-wrap:wrap;margin-top:4px}#taP .cA button{border:0;background:transparent;color:#b9ab98;font-size:12px;padding:3px 6px;border-radius:6px}#taP .cA button.on{color:#f5b72b;font-weight:700}#taP .cA button[data-act=del],#taP .cA button[data-act=blk]{color:#f08a80}#taP .cRp{display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.06);border-radius:8px;padding:6px 10px;font-size:12px;color:#d6ccbd;margin:6px 0}#taP .cRp span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#taP .cRp button{border:0;background:transparent;color:#d6ccbd;font-size:16px}#taP .ce{color:var(--spMute,#b9ab98);margin:0}#taP .taCard.cols .taCh,#taP .taCard.cols .taCi,#taP .taCard.cols #taRp{display:none}#taP .taCard.cols #taChX{}#taP .taCh{max-height:340px;overflow-y:auto;font-size:14px;line-height:1.45}#taP .taCh p{margin:0 0 5px}#taP .taCh p b{color:#e9c46a;margin-right:5px}#taP .taCh p.me b{color:#f5b72b}' +
    '#taP .taCi{display:flex;gap:6px;margin-top:8px}#taP .taCi input{flex:1;min-width:0;border:1px solid rgba(255,255,255,.09);background:rgba(0,0,0,.3);color:#fff;border-radius:10px;padding:10px;font-size:15px}' +
    '#taP .taCi button{border:0;border-radius:10px;background:#81b64c;color:#fff;padding:0 14px;font-size:16px}' +
    '#taP .taRl{font-size:14px;line-height:1.55;color:#e2d9cc}#taP .taRl p{margin:0 0 7px}#taP details summary{cursor:pointer;font-weight:700;color:#d6ccbd;list-style:none}';
  // 📐 to'liq kenglik: mavzuning naqshli foni ichki qismga chiqmaydi, jadval chetma-chet; rasm to'rtburchak, o'rin chapda
  css += '#taP .taSc{background:#15110d}#taP .taTop,#taP .taBar{background:#1a1510}' +
    '#taP #taRows{margin:0;border-radius:0;border:0;border-top:1px solid rgba(255,255,255,.06);background:transparent}' +
    '#taP .taRow{grid-template-columns:22px 44px minmax(0,1fr);gap:10px;align-items:start;padding:13px 14px 13px 8px;border-bottom:1px solid rgba(255,255,255,.06)}' +
    '#taP .taRow:nth-child(even){background:transparent}#taP .taRow.me{background:var(--at-me);box-shadow:inset 3px 0 0 var(--at-accent)}' +
    '#taP .taRow .taRk{font-size:15px;font-weight:600;color:#cfc4b5;line-height:44px;width:auto;height:auto;border-radius:0;background:none;margin:0}' +
    '#taP .taRow .taRk.m1{color:#f2c94c}#taP .taRow .taRk.m2{color:#cfd6e0}#taP .taRow .taRk.m3{color:#e3a06a}' +
    '#taP .taRow .taAv{width:44px;height:44px;border-radius:3px;font-size:18px}' +
    '#taP .taRow .taNm .taNl{display:flex;align-items:baseline;gap:8px}#taP .taRow .taNm .taNl b{flex:1;min-width:0}' +
    '#taP .taRow .taNm .taNl em{font-style:normal;font-size:19px;font-weight:700;color:#fff;flex:none}#taP .taRow .taNm .taNl em.f{color:#ffa042}' +
    '#taP .taRow .taNm small{display:block;margin-top:1px}' +
    '#taP .taSh{gap:0 10px;margin-top:6px;font-size:15px;line-height:24px;font-weight:600}#taP .taSh i.w{color:#9fd36f}#taP .taSh i.f{color:#ffa042;font-weight:600}#taP .taSh i.z{color:#6b5f52}' +
    '#taP .taWt{margin:0;border-radius:0;border:0;border-top:1px solid rgba(129,182,76,.25);border-bottom:1px solid rgba(129,182,76,.25);background:rgba(129,182,76,.12);color:#d4efb9;display:flex;align-items:center;justify-content:center;gap:10px;padding:11px 14px;font-size:15px;font-weight:600;text-align:center}' +
    '#taP .taWt b{color:#e9f7dc}#taP .taSp{position:relative;width:20px;height:20px;flex:none;animation:taSpin 1s steps(8) infinite}' +
    '#taP .taSp i{position:absolute;left:8px;top:0;width:4px;height:4px;border-radius:50%;background:#9fd36f;transform-origin:2px 10px}' +
    '@keyframes taSpin{to{transform:rotate(360deg)}}';
  // 👤 o'yinchi oynasi (Chess.com uslubida): o'rin, ochko, turnirdagi kuchi, G/D/M chizig'i va o'yinlar ro'yxati
  css += '#taPS{position:fixed;inset:0;z-index:2147483200;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;font-family:Roboto,-apple-system,system-ui,sans-serif;font-variant-numeric:tabular-nums}' +
    '#taPS .qPs{width:100%;max-width:520px;max-height:90vh;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#262421;color:#fff;border-radius:16px 16px 0 0;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 14px)}' +
    '#taPS .qHd{display:flex;align-items:center;gap:14px;padding:6px 16px 18px}#taPS .qMu{color:#a29e97}' +
    '#taPS .qPav{width:68px;height:68px;border-radius:4px;overflow:hidden;flex:none;background:#dedad4;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;color:#6a655e}#taPS .qPav img,#taPS .qAv img{width:100%;height:100%;object-fit:cover;display:block}' +
    '#taPS .qX{width:36px;height:36px;border-radius:8px;background:#312e2b;border:0;color:#a29e97;font-size:18px;align-self:flex-start;flex:none}' +
    '#taPS .qTls{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:0 16px}' +
    '#taPS .qTl{background:#312e2b;border-radius:10px;padding:12px 6px 11px;text-align:center;box-shadow:0 3px 0 #1c1a17}#taPS .qTl b{display:block;font-size:22px;font-weight:700;line-height:26px}#taPS .qTl small{display:block;font-size:12px;color:#a29e97;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#taPS .qBar{display:flex;gap:3px;height:8px;margin:18px 16px 0}#taPS .qBar span{border-radius:2px}#taPS .qBar span:first-child{border-radius:4px 2px 2px 4px}#taPS .qBar span:last-child{border-radius:2px 4px 4px 2px}' +
    '#taPS .qBl{display:flex;gap:14px;margin:8px 16px 0;font-size:13px;line-height:16px}' +
    '#taPS .qSh{display:flex;align-items:center;justify-content:space-between;padding:24px 16px 6px}#taPS .qSh b{font-size:18px;font-weight:700}#taPS .qSh i{font-style:normal;background:#3a3733;border-radius:11px;padding:1px 9px;font-size:13px;line-height:20px;color:#d5d2cc;margin-left:8px}' +
    '#taPS .qRw{display:grid;grid-template-columns:44px minmax(0,1fr) 56px;column-gap:12px;align-items:center;padding:12px 16px}#taPS .qRw+.qRw{border-top:1px solid #34312d}' +
    '#taPS .qAv{position:relative;width:44px;height:44px;border-radius:3px;background:#dedad4;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700;color:#6a655e}#taPS .qAv img{border-radius:3px}' +
    '#taPS .qPc{position:absolute;right:-4px;bottom:-4px;width:14px;height:14px;border-radius:3px;box-sizing:border-box;border:2px solid #262421}#taPS .qPc.w{background:#f4f2ee}#taPS .qPc.b{background:#1d1d20;box-shadow:inset 0 0 0 1px #8a857e}' +
    '#taPS .qNm{font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:20px}#taPS .qNm span{color:#a29e97;font-weight:400}' +
    '#taPS .qSb{font-size:13px;color:#a29e97;margin-top:3px;line-height:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#taPS .qGo{height:44px;border:0;border-radius:8px;display:flex;align-items:center;justify-content:center;gap:2px;color:#fff;font-size:19px;font-weight:700;padding:0}#taPS .qGo:active{transform:translateY(2px)}' +
    '#taPS .qGo.f{background:#e8892a;box-shadow:0 4px 0 #a85d10}#taPS .qGo.w{background:#81b64c;box-shadow:0 4px 0 #5d8a2f}#taPS .qGo.d{background:#706c66;box-shadow:0 4px 0 #4a4743}#taPS .qGo.l{background:#4a4743;box-shadow:0 4px 0 #2e2c29;color:#e2dfd9}' +
    '#taPS .qGo[disabled]{opacity:.55}#taPS .qMore{display:block;width:calc(100% - 32px);margin:16px 16px 4px;height:50px;border:0;border-radius:9px;background:#3a3733;box-shadow:0 4px 0 #1c1a17;font-size:16px;font-weight:700;color:#e2dfd9}' +
    '#taPS .qEm{padding:20px 16px;text-align:center;color:#a29e97;font-size:14px}';
  var PS = { uid: '', all: false, data: null };
  var FLAME = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10.94c2.33-3.31.17-7.82-1-8.94 0 3.4-2.24 5.3-3.67 6.7C5.9 10.12 5 12.33 5 14.3 5 18 8.13 21 12 21s7-3 7-6.7c0-1.71-1.23-4.4-2.33-5.59-2.09 3.35-3.26 3.35-4.67 2.24"/></svg>';
  function psAv(uid, name, cls) {
    var id = String(uid || ''), ch = String(name || '?').replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?';
    return '<span class="' + cls + '">' + (/^\d+$/.test(id) ? '<img src="/api/av/' + encodeURIComponent(id) + '" alt="" onerror="this.outerHTML=\'' + esc(ch) + '\'">' : esc(ch));
  }
  function psClose() { var o = document.getElementById('taPS'); if (o) o.remove(); PS.uid = ''; PS.data = null; }
  function psOpen(uid, rank) {
    PS.uid = String(uid); PS.rank = rank; PS.all = false; PS.data = null;
    send({ type: 'lbTPlayer', tid: String(cur), uid: PS.uid });
    psDraw();
  }
  function psDraw() {
    var t = findT(cur); if (!t || !PS.uid) return;
    var p = (t.players || []).filter(function (x) { return String(x.uid) === PS.uid; })[0]; if (!p) { psClose(); return; }
    var o = document.getElementById('taPS');
    if (!o) {
      o = document.createElement('div'); o.id = 'taPS'; o.setAttribute('data-arena-theme',P&&P.getAttribute('data-arena-theme')||arenaThemeRead()); document.body.appendChild(o);
      o.addEventListener('click', function (e) {
        if (e.target === o || e.target.closest('.qX')) { psClose(); return; }
        var b = e.target.closest('[data-ai]'); if (b && window.__taSg) { window.__taSg(PS.uid, b.getAttribute('data-ai')); return; }
        if (e.target.closest('.qMore')) { PS.all = true; psDraw(); }
      });
    }
    var D = PS.data, d = Number(p.d) || 0, fin = t.status === 'finished';
    var W = D ? D.wins : (p.wins || 0), Dr = D ? D.draws : 0, L = D ? D.losses : 0, N = W + Dr + L;
    var h = '<div class="qPs"><div style="display:flex;justify-content:center;padding:10px 0 4px"><span style="width:36px;height:4px;border-radius:2px;background:#4a4641"></span></div>' +
      '<div class="qHd">' + psAv(p.uid, p.name, 'qPav') + '</span><div style="flex:1;min-width:0"><div style="font-size:20px;font-weight:700;line-height:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + nm(p.name) + '</div>' +
      '<div style="margin-top:6px;font-size:14px;line-height:18px"><b>' + (p.elo || '') + '</b>' + (d ? ' <b style="color:' + (d > 0 ? '#81b64c' : '#e8453c') + '">' + (d > 0 ? '+' : '−') + Math.abs(d) + '</b>' : '') + (!fin && p.busy ? '<span class="qMu"> · o‘ynamoqda</span>' : !fin && p.withdrawn ? '<span class="qMu"> · pauzada</span>' : '') + '</div></div><button class="qX" aria-label="Yopish">✕</button></div>' +
      '<div class="qTls"><div class="qTl"><b>' + (PS.rank || '–') + '<span class="qMu" style="font-size:14px;font-weight:400"> / ' + (t.players || []).length + '</span></b><small>O‘rin</small></div>' +
      '<div class="qTl"><b style="color:#ffae55">' + (p.score || 0) + '</b><small>Ochko</small></div><div class="qTl"><b>' + (p.perf || '–') + '</b><small>Turnirdagi kuchi</small></div></div>';
    if (N) h += '<div class="qBar">' + (W ? '<span style="flex:' + W + ';background:#81b64c"></span>' : '') + (Dr ? '<span style="flex:' + Dr + ';background:#8f8b84"></span>' : '') + (L ? '<span style="flex:' + L + ';background:#e8453c"></span>' : '') + '</div>' +
      '<div class="qBl"><span><b style="color:#81b64c">' + W + '</b> <span class="qMu">g‘alaba</span></span><span><b>' + Dr + '</b> <span class="qMu">durang</span></span><span><b style="color:#e8453c">' + L + '</b> <span class="qMu">mag‘lubiyat</span></span>' +
      (D ? '<span class="qMu" style="margin-left:auto">olovda ' + D.games.filter(function (g) { return g.f; }).length + '</span>' : '') + '</div>';
    h += '<div class="qSh"><div style="display:flex;align-items:center"><b>Arena o‘yinlari</b><i>' + (p.games || 0) + '</i></div><span class="qMu" style="font-size:14px;width:56px;text-align:center">Ochko</span></div>';
    if (!D) h += '<div class="qEm">Yuklanmoqda…</div>';
    else if (D.error) h += '<div class="qEm">' + esc(D.error) + '</div>';
    else if (!D.games.length) h += '<div class="qEm">Hali o‘yin yo‘q</div>';
    else {
      var RES = { w: ['G‘alaba', '#81b64c'], d: ['Durang', '#b8b3ab'], l: ['Mag‘lubiyat', '#e8453c'] };
      var list = PS.all ? D.games : D.games.slice(0, 10);
      h += list.map(function (g) {
        var rs = RES[g.r] || RES.d, k = g.r === 'l' ? 'l' : g.f ? 'f' : g.r === 'w' ? 'w' : 'd', tm = g.at ? new Date(g.at) : null;
        var sub = '<span style="color:' + rs[1] + ';font-weight:700">' + rs[0] + '</span>' + (g.pl ? ' · ' + Math.ceil(g.pl / 2) + ' yurish' : '') + (tm ? ' · ' + (tm.getHours() < 10 ? '0' : '') + tm.getHours() + ':' + (tm.getMinutes() < 10 ? '0' : '') + tm.getMinutes() : '');
        return '<div class="qRw">' + psAv(g.oid, g.on, 'qAv') + (g.c ? '<span class="qPc ' + g.c + '"></span>' : '') + '</span>' +
          '<div style="min-width:0"><div class="qNm">' + (g.on ? nm(g.on) : '<span>Raqib noma’lum</span>') + (g.oe ? ' <span>' + g.oe + '</span>' : '') + '</div><div class="qSb">' + sub + '</div></div>' +
          '<button class="qGo ' + k + '"' + (g.g ? ' data-ai="' + g.ai + '"' : ' disabled') + '>' + (g.f && g.r !== 'l' ? FLAME : '') + g.v + '</button></div>';
      }).join('');
      if (!PS.all && D.games.length > 10) h += '<button class="qMore">Barcha ' + D.games.length + ' o‘yinni ko‘rsatish</button>';
    }
    h += '</div>';
    var sc = o.firstChild ? o.firstChild.scrollTop : 0; o.innerHTML = h; if (o.firstChild) o.firstChild.scrollTop = sc;
  }
  window.addEventListener('lbTPlayer', function (e) { var m = e.detail || {}; if (!PS.uid || String(m.uid) !== PS.uid || String(m.tid) !== String(cur)) return; PS.data = { wins: m.wins || 0, draws: m.draws || 0, losses: m.losses || 0, games: m.games || [], error: m.error }; psDraw(); });
  // Arena-only theme; independent of board and application background settings.
  css += "#taP[data-arena-theme=light],#taPS[data-arena-theme=light]{--at-bg:#f2f1f4;--at-card:#fff;--at-alt:#f7f6f9;--at-ink:#292532;--at-muted:#655e70;--at-line:#dedbe3;--at-soft:#ece7f5;--at-me:#e9e0f8;--at-accent:#7042b8;--at-win:#437927;--at-loss:#b63840;--at-fire:#a45308;--at-draw:#67616e;--at-wait:#e6efdd;--at-wait-ink:#355c24;color-scheme:light}\n#taP[data-arena-theme=dark],#taPS[data-arena-theme=dark]{--at-bg:#30263e;--at-card:#3b304b;--at-alt:#443651;--at-ink:#f4effa;--at-muted:#c7bbd4;--at-line:#554764;--at-soft:#514260;--at-me:#594477;--at-accent:#bc9af8;--at-win:#a6da7d;--at-loss:#ff979b;--at-fire:#ffb56b;--at-draw:#c5b8d0;--at-wait:#3e503b;--at-wait-ink:#d8efc9;color-scheme:dark}\n#taP[data-arena-theme]{--spMute:var(--at-muted);--spMute2:var(--at-muted);--spCard:var(--at-card);--spLine:var(--at-line);background:var(--at-bg);color:var(--at-ink)}\n#taP[data-arena-theme] .taSc{background:var(--at-bg)}\n#taP[data-arena-theme] .taTop,#taP[data-arena-theme] .taBar,#taP[data-arena-theme] #taMenu{background:var(--at-card);border-color:var(--at-line)}\n#taP[data-arena-theme] .taTop{gap:7px;padding-left:8px;padding-right:8px}\n#taP[data-arena-theme] .taTt b{color:var(--at-ink);font-size:16px}\n#taP[data-arena-theme] .taBk,#taP #taTheme{background:var(--at-soft);color:var(--at-ink);border:0;border-radius:9px;width:34px;height:36px;flex:none;font-size:18px}\n#taP[data-arena-theme] .taBar button.n,#taP[data-arena-theme] .taPg{color:var(--at-muted)}\n#taP[data-arena-theme] .taJ{background:#7042b8;box-shadow:0 2px 0 #53318e;color:#fff}\n#taP[data-arena-theme] .taJ.p{background:var(--at-soft);color:var(--at-ink);box-shadow:none}\n#taP[data-arena-theme] .taJ.s{background:#a85e0e;box-shadow:0 2px 0 #80470b}\n#taP[data-arena-theme] .taJ.d{background:#b63840;box-shadow:0 2px 0 #852831}\n#taP[data-arena-theme] .taCd:not(:empty){background:#548036;color:#fff}\n#taP[data-arena-theme] #taRows{background:var(--at-card);border-color:var(--at-line)}\n#taP[data-arena-theme] .taRow{grid-template-columns:22px 36px minmax(0,1fr);gap:8px;padding:8px 10px;align-items:start;border-color:var(--at-line)}\n#taP[data-arena-theme] .taRow:nth-child(even){background:var(--at-alt)}\n#taP[data-arena-theme] .taRow.me{background:var(--at-me);box-shadow:inset 3px 0 0 #8754cd}\n#taP[data-arena-theme] .taRow .taAv{width:36px;height:36px;border-radius:6px;background:#665080}\n#taP[data-arena-theme] .taRow .taRk{color:var(--at-muted);line-height:36px;font-size:13px}\n#taP[data-arena-theme] .taRow .taRk.m1{color:#ad770e}#taP[data-arena-theme] .taRow .taRk.m2{color:var(--at-muted)}#taP[data-arena-theme] .taRow .taRk.m3{color:#a96334}\n#taP[data-arena-theme] .taRow .taNm .taNl em{color:var(--at-ink);font-size:19px}\n#taP[data-arena-theme] .taRow .taNm .taNl em.f,#taP[data-arena-theme] .taSh i.f,#taP[data-arena-theme] .taPt.f{color:var(--at-fire)}\n#taP[data-arena-theme] .taNm small .u,#taP[data-arena-theme] .taSh i.w{color:var(--at-win)}\n#taP[data-arena-theme] .taNm small .dn{color:var(--at-loss)}\n#taP[data-arena-theme] .taNm small .pl,#taP[data-arena-theme] .taNm small .pzL{color:var(--at-accent)}\n#taP[data-arena-theme] .taSh{margin-top:2px;line-height:20px;font-size:13px;gap:0 9px}\n#taP[data-arena-theme] .taSh i.d,#taP[data-arena-theme] .taSh i.z{color:var(--at-draw)}\n#taP[data-arena-theme] .taCard,#taP[data-arena-theme] .taTc{background:var(--at-card);border-color:var(--at-line)}\n#taP[data-arena-theme] .taLn,#taP[data-arena-theme] .taTg,#taP[data-arena-theme] .cFt{border-color:var(--at-line)}\n#taP[data-arena-theme] .taLn.bad{color:var(--at-loss)}#taP[data-arena-theme] .taLn.ok{color:var(--at-win)}\n#taP[data-arena-theme] .taRl,#taP[data-arena-theme] details summary,#taP[data-arena-theme] .ct{color:var(--at-ink)}\n#taP[data-arena-theme] .taWt{background:var(--at-wait);color:var(--at-wait-ink);border-color:var(--at-line);padding:8px 12px;font-size:13px;gap:6px;display:block;line-height:1.4}\n#taP[data-arena-theme] .taWt b{color:var(--at-wait-ink)}#taP[data-arena-theme] .taSp{display:inline-block;vertical-align:middle;margin-right:6px}#taP[data-arena-theme] .taSp i{background:var(--at-win)}\n#taP[data-arena-theme] #taChatToggle,#taP[data-arena-theme] .taTg button,#taP[data-arena-theme] .taW,#taP[data-arena-theme] .taFp .c,#taP[data-arena-theme] .taTg .rk{background:var(--at-soft)!important;color:var(--at-ink)}\n#taP[data-arena-theme] .taCi input{background:var(--at-alt);border-color:var(--at-line);color:var(--at-ink)}\n#taP[data-arena-theme] .taCi button{background:#7042b8}\n#taP[data-arena-theme] .cb>b,#taP[data-arena-theme] .cm.me .cb>b{color:var(--at-accent)}\n#taP[data-arena-theme] .cq,#taP[data-arena-theme] .cRp{background:var(--at-soft);color:var(--at-muted)}\n#taP[data-arena-theme] .cA button,#taP[data-arena-theme] .cRp button,#taP[data-arena-theme] .cFt{color:var(--at-muted)}\n#taP[data-arena-theme] .cA button.on{color:var(--at-accent)}\n#taP[data-arena-theme] .cA button[data-act=del],#taP[data-arena-theme] .cA button[data-act=blk]{color:var(--at-loss)}\n#taP[data-arena-theme] .cSw i{background:var(--at-soft)}#taP[data-arena-theme] .cSw input:checked+i{background:#548036}\n#taP[data-arena-theme] .taTc.taT1 em,#taP[data-arena-theme] .taTcn{color:var(--at-fire)}\n#taP[data-arena-theme] #taFeatC{background:transparent}\n#taPS[data-arena-theme] .qPs{background:var(--at-card);color:var(--at-ink)}\n#taPS[data-arena-theme] .qX,#taPS[data-arena-theme] .qTl,#taPS[data-arena-theme] .qMore,#taPS[data-arena-theme] .qSh i{background:var(--at-soft);color:var(--at-ink);box-shadow:none}\n#taPS[data-arena-theme] .qMu,#taPS[data-arena-theme] .qSb,#taPS[data-arena-theme] .qNm span,#taPS[data-arena-theme] .qTl small,#taPS[data-arena-theme] .qEm{color:var(--at-muted)}\n#taPS[data-arena-theme] .qRw+.qRw{border-color:var(--at-line)}\n";
  // Arena compact high-contrast UI, isolated from the board and other pages.
  css += "\n#taP[data-arena-theme=light],#taPS[data-arena-theme=light]{--at-bg:#F5F6F9;--at-card:#FFFFFF;--at-alt:#F7F8FB;--at-ink:#15151E;--at-muted:#454957;--at-line:#DFE2EA;--at-soft:#F0EBFA;--at-me:#EDE3FF;--at-accent:#3b3fc4;--at-win:#126B36;--at-loss:#AC2939;--at-fire:#945600;--at-draw:#545867;--at-wait:#FFF2D5;--at-wait-ink:#754700}\n#taP[data-arena-theme=dark],#taPS[data-arena-theme=dark]{--at-bg:#141720;--at-card:#1A1E29;--at-alt:#202532;--at-ink:#FFFFFF;--at-muted:#C9CEDA;--at-line:#363D4F;--at-soft:#293144;--at-me:#372456;--at-accent:#D3B7FF;--at-win:#75E5A0;--at-loss:#FFA3AA;--at-fire:#FFD077;--at-draw:#C4CBDA;--at-wait:#392D1A;--at-wait-ink:#FFDA84}\n#taP[data-arena-theme]{font-family:Inter,-apple-system,system-ui,Roboto,\"Segoe UI\",Arial,sans-serif;font-weight:600}\n#taP[data-arena-theme] .taTop{padding-top:calc(env(safe-area-inset-top,0px) + 7px);padding-bottom:7px;gap:6px}\n#taP[data-arena-theme] .taTt b{font-size:15px;font-weight:800}\n#taP[data-arena-theme] .taTt small,#taP[data-arena-theme] .taPg{font-size:12px;font-weight:700;color:var(--at-muted)}\n#taP[data-arena-theme] .taCd{font-size:20px;font-weight:800}\n#taP[data-arena-theme] .taCd:not(:empty){background:#15803D;box-shadow:none}\n#taP[data-arena-theme] .taBar{padding:5px 8px;gap:3px}\n#taP[data-arena-theme] .taBar button.n{padding:5px 5px;min-height:32px}\n#taP[data-arena-theme] #taJw .taJ{font-size:12px;font-weight:800;padding:8px 10px;min-height:34px}\n#taP[data-arena-theme] .taJ:not(.p):not(.s):not(.d){background:#7138C5;box-shadow:0 2px 0 #51238F}\n#taP[data-arena-theme] .taRow{grid-template-columns:20px 32px minmax(0,1fr);gap:7px;padding:5px 9px;align-items:center}\n#taP[data-arena-theme] .taRow .taAv{width:32px;height:32px;background:#6542A3}\n#taP[data-arena-theme] .taRow .taRk{font-size:13px;font-weight:800;line-height:32px}\n#taP[data-arena-theme=dark] .taRow .taRk.m1{color:#FFD15B}\n#taP[data-arena-theme=dark] .taRow .taRk.m3{color:#F4BA8F}\n#taP[data-arena-theme] .taRow .taNm b{font-size:14px;font-weight:800;line-height:1.25;color:var(--at-ink)}\n#taP[data-arena-theme] .taRow .taNm small{font-size:12px;font-weight:700;line-height:1.25;color:var(--at-muted)}\n#taP[data-arena-theme] .taRow .taNm .taNl em{font-size:20px;font-weight:800;line-height:1.15}\n#taP[data-arena-theme] .taRow.pz .taNm b,#taP[data-arena-theme] .taRow.pz .taAv,#taP[data-arena-theme] .taRow.np{opacity:1}\n#taP[data-arena-theme] .taSh{font-size:12px;line-height:20px;font-weight:800;gap:0 8px;margin-top:1px}\n#taP[data-arena-theme] .taSh i{font-weight:800;min-width:12px;text-align:center}\n#taP[data-arena-theme] .taWt{font-size:12px;font-weight:700;padding:6px 9px}\n#taP[data-arena-theme] #taChatTop{padding:3px 9px!important;background:var(--at-card);border-bottom:1px solid var(--at-line)}\n#taP[data-arena-theme] #taChatToggle{font-size:12px!important;font-weight:800!important;padding:6px 10px!important;min-height:32px}\n#taP[data-arena-theme] #taInfo{margin:6px 8px 0;padding:7px 9px;border-radius:8px;font-size:12px;font-weight:700;line-height:1.35;overflow-wrap:anywhere}\n#taP[data-arena-theme] #taInfo .taInf{display:block}\n#taP[data-arena-theme] #taInfo .taInf div{font-size:12px;line-height:1.35;font-weight:700}\n#taP[data-arena-theme] #taInfo .taInf b{font-size:13px;font-weight:800}\n#taP[data-arena-theme] #taInfo .taLn{margin-top:3px;padding-top:3px;font-size:12px;line-height:1.35;font-weight:700}\n#taP[data-arena-theme] #taInfo .taDesc summary{font-size:12px;font-weight:800}\n#taP[data-arena-theme] #taInfo .taDesc summary::after,#taP[data-arena-theme] #taInfo+.taCard summary::after{content:\"⌄\";float:right}\n#taP[data-arena-theme] #taInfo .taDesc[open] summary::after,#taP[data-arena-theme] #taInfo+.taCard details[open] summary::after{content:\"⌃\"}\n#taP[data-arena-theme] #taInfo .taDesc div{margin-top:3px;white-space:pre-wrap;overflow-wrap:anywhere}\n#taP[data-arena-theme] #taInfo+.taCard{margin:4px 8px 0;padding:6px 9px;border-radius:8px;font-size:12px}\n#taP[data-arena-theme] #taInfo+.taCard summary{font-weight:800}\n#taP[data-arena-theme] #taInfo+.taCard .taRl{font-size:12px;line-height:1.4}\n#taP[data-arena-theme] #taFeatC{margin-top:6px}\n#taP[data-arena-theme] #taFeatC h4,#taP[data-arena-theme] #taTopC h4{font-size:12px;font-weight:800;letter-spacing:0;color:var(--at-ink);margin-bottom:4px}\n#taP[data-arena-theme] .taFp{font-size:12px;font-weight:700}\n#taP[data-arena-theme] .taFp b{font-weight:800}\n@media(max-width:360px){#taP[data-arena-theme] .taBar{padding-left:5px;padding-right:5px;gap:2px}#taP[data-arena-theme] .taBar button.n{padding-left:3px;padding-right:3px}#taP[data-arena-theme] #taJw .taJ{padding-left:7px;padding-right:7px}#taP[data-arena-theme] .taRow{gap:5px;padding-left:6px;padding-right:6px}}\n";
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var P = null, cur = null, page = -1, timer = null, sigMain = '', sigChat = '', sigFeat = '', joinWait = null, pauseGuardUntil = 0;
  window.__taJoinFail = function () { if (joinWait) { joinWait = null; sigMain = ''; try { render(); } catch (e) {} } };
  var RULES = '<p>⏱ Arena belgilangan vaqt davom etadi. O‘yiningiz tugashi bilan sizga darhol yangi raqib topiladi — o‘rni yaqin o‘yinchilar bir-biriga tushadi.</p>' +
    '<p>🏅 G‘alaba — <b>2</b>, durang — <b>1</b>, mag‘lubiyat — <b>0</b> ochko.</p>' +
    '<p>🔥 Ketma-ket 2 g‘alabadan keyin olov yonadi: keyingi o‘yinlarda ochko ikki barobar (g‘alaba 4, durang 2). Durang yoki mag‘lubiyat olovni o‘chiradi.</p>' +
    '<p>⚡ Berserk: o‘yin boshida soatingizning yarmini bersangiz, g‘alaba uchun +1 ochko (kamida 7 yurishdan keyin).</p>' +
    '<p>🤝 10 yurishdan oldingi durangga ochko berilmaydi.</p>' +
    '<p>⚖️ Ochko teng bo‘lsa, turnirdagi samaradorligi (raqiblar reytingi va natijalar) yuqori o‘yinchi oldinda.</p>' +
    '<p>⏸ Pauza bossangiz juftlanmaysiz, ochkolaringiz saqlanadi. «Qatnashish» bilan qaytasiz. 30 soniyada o‘yinga kirmasangiz — mag‘lubiyat va pauza.</p>' +
    '<p>🏁 Vaqt tugaganda ketayotgan o‘yinlar oxirigacha o‘ynaladi va hisoblanadi.</p>';

  // viloyatlar va klublar jadvali (.taSr): kunduzi qora/oq, tunda oq/qora — o'qilishi oson bo'lsin
  var scCss = document.createElement('style'); scCss.textContent = '#taP[data-arena-theme=light]{--sc-i:#000;--sc-k:#23262f;--sc-c:#8a3d00;--sc-p:#0b3aa8;--sc-l:#c4c8d4}#taP[data-arena-theme=dark]{--sc-i:#fff;--sc-k:#eef0f6;--sc-c:#ffd65c;--sc-p:#c3d4ff;--sc-l:#4a5165}' +
    '#taP[data-arena-theme] .taScC h4{color:var(--sc-i)!important;font-weight:700}#taP[data-arena-theme=dark] .taScC{background:#10131b!important}#taP[data-arena-theme] .taSr{background:none!important}#taP .taSr{padding:8px 0;border-bottom:1px solid var(--sc-l);color:var(--sc-i)}#taP .taSr:last-child{border-bottom:0}#taP .taSr .a{display:flex;align-items:center;gap:8px}#taP .taSr .n{width:24px;flex:none;text-align:center;font-size:16px;font-weight:800}#taP .taSr .r{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:16.5px;font-weight:800}' +
    '#taP .taSr .k{flex:none;font-size:13.5px;font-weight:700;color:var(--sc-k)!important;opacity:1}#taP .taSr .o{min-width:42px;text-align:right;font-size:21px;font-weight:900;line-height:1.1;color:var(--sc-c)!important}#taP .taSr .z{display:flex;gap:8px;margin:3px 0 0 32px;font-size:14.5px;font-weight:600;line-height:1.35;color:var(--sc-i)!important}#taP .taSr .z>span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}#taP .taSr .z b{font-weight:800;color:inherit}#taP .taSr .p{flex:none;font-weight:800;color:var(--sc-p)!important}#taP .taSr .z .g{color:var(--sc-c)!important}';
  document.head.appendChild(scCss);
  var ARENA_THEME_KEY='sp_arena_theme_v1';
  function arenaThemeRead(){try{return localStorage.getItem(ARENA_THEME_KEY)==='dark'?'dark':'light';}catch(e){return 'light';}}
  function arenaThemeApply(mode,save){
    mode=mode==='dark'?'dark':'light';
    if(P)P.setAttribute('data-arena-theme',mode);
    var pop=g('taPS');if(pop)pop.setAttribute('data-arena-theme',mode);
    var btn=g('taTheme');if(btn){btn.textContent=mode==='dark'?'☀':'☾';btn.setAttribute('aria-label',mode==='dark'?'Kunduzgi rejim':'Tungi rejim');btn.title=btn.getAttribute('aria-label');}
    if(save)try{localStorage.setItem(ARENA_THEME_KEY,mode);}catch(e){}
    return mode;
  }
  function build() {
    if (P) return;
    P = document.createElement('div'); P.id = 'taP';
    P.innerHTML = '<div class="taTop"><button class="taBk" id="taBk">←</button><div class="taTt"><b id="taNm"></b><small id="taSub"></small></div><div class="taCd" id="taCd"></div><button id="taTheme" type="button" aria-label="Turnir rang rejimi">☾</button></div>' +
      '<div class="taSc" id="taSc"><div id="taPod"></div><div id="taClubs"></div>' +
      '<div class="taBar"><button class="n" data-a="me" title="Meni top">🔍</button><button class="n" data-a="first">⏮</button><button class="n" data-a="prev">◀</button><span class="taPg" id="taPg"></span><button class="n" data-a="next">▶</button><button class="n" data-a="last">⏭</button><span id="taJw" class="taJwIn"></span></div><div id="taMenu" style="display:none"></div>' +
      '<div id="taWt"></div><div id="taChatTop" style="padding:6px 10px;text-align:right"><button id="taChatToggle" type="button" aria-expanded="false" style="border:0;border-radius:8px;padding:8px 12px;background:var(--at-soft);color:var(--at-ink);font:600 13px system-ui">💬 Turnir chati</button></div><div id="taRows"></div>' +
      '<div class="taCard" id="taInfo"></div>' +
      '<div class="taCard"><details><summary>ℹ️ Arena qoidalari</summary><div class="taRl" id="taRules" style="margin-top:10px">' + RULES + '</div></details></div>' +
      '<div class="taCard" id="taFeatC" style="display:none"><h4>📺 Yetakchi o‘yin</h4><div id="taFeat"></div></div>' +
      '<div class="taCard" id="taTopC" style="display:none"><h4>⭐ TOP o‘yinlar</h4><div id="taTop"></div></div>' +
      '<div class="taCard" id="taChC"><h4 class="cHd">💬 Chat <span id="taChN"></span><label class="cSw" title="Chatni yoqish/o‘chirish"><input type="checkbox" id="taChX" checked><i></i></label></h4><div class="taCh" id="taCh"></div><div id="taRp" class="cRp" style="display:none"></div><div class="taCi"><input id="taTx" maxlength="200" placeholder="Xabar yozing…"><button id="taSd">➤</button></div><div class="cFt">Chatda odob saqlang!</div></div>' +
      '</div>';
    document.body.appendChild(P);
    arenaThemeApply(arenaThemeRead(),false);g('taTheme').onclick=function(){arenaThemeApply(P.getAttribute('data-arena-theme')==='dark'?'light':'dark',true);};
    g('taChatTop').insertAdjacentElement('afterend',g('taChC'));
    var chatCard=g('taChC'),chatToggle=g('taChatToggle');
    chatCard.hidden=true;chatCard.style.margin='0 10px 6px';
    chatToggle.onclick=function(){
      chatCard.hidden=!chatCard.hidden;chatToggle.setAttribute('aria-expanded',String(!chatCard.hidden));
      chatToggle.textContent=chatCard.hidden?'💬 Turnir chati':'✕ Chatni yopish';
      if(!chatCard.hidden){g('taChX').checked=true;chatCard.classList.remove('cols');g('taCh').scrollTop=g('taCh').scrollHeight;}
    };
    var chatStyle=document.createElement('style');chatStyle.textContent='#taP #taChC[hidden],#taP #taChatTop[hidden]{display:none!important}';document.head.appendChild(chatStyle);
    g('taBk').onclick = close;
    g('taSd').onclick = chat;
    g('taChX').onchange = function () { g('taChC').classList.toggle('cols', !this.checked); };
    g('taCh').onclick = function (e) {
      var b = e.target.closest ? e.target.closest('button[data-act]') : null; if (!b || !cur) return;
      var a = b.getAttribute('data-act'), mid = b.getAttribute('data-mid'), uid = b.getAttribute('data-uid');
      if (a === 'reply') { var mm = ((window.__taLastT || {}).chat || []).find(function (x) { return x.id === mid; }); if (mm) { chReply = { id: mm.id, name: mm.name, text: mm.text }; renderReply(); g('taTx').focus(); } }
      else if (a === 'like') send({ type: 'lbTChatLike', tid: cur, mid: mid, k: 'l' });
      else if (a === 'rep') send({ type: 'lbTChatReport', tid: cur, mid: mid, reason: 'insult' });
      else if (a === 'del') send({ type: 'lbTChatDel', tid: cur, mid: mid });
      else if (a === 'blk') send({ type: 'lbTChatBlock', tid: cur, uid: uid });
    };
    g('taRp').onclick = function (e) { if (e.target.tagName === 'BUTTON') { chReply = null; renderReply(); } };
    g('taTx').onkeydown = function (e) { if (e.key === 'Enter') chat(); };
    // ✋ natija raqami: barmoq qo'yilgan raqam eslab qolinadi va ko'tarilganda ochiladi — oraliqda jadval yangilansa ham
    var sgDown = null, sgAt = 0;
    function sgOpen(su, sk) {
      sk = Number(sk); if (!su || !(sk >= 0) || !cur) return;
      var now = Date.now(); if (now - sgAt < 700) return; sgAt = now;   // pointerup va click ikki marta yubormasin
      window.__tvArchiveRequest = { tid: String(cur), uid: String(su), ai: sk, arena: true };
      send({ type: 'lbTGame', tid: String(cur), uid: String(su), ai: sk });
    }
    window.__taSg = sgOpen;
    P.addEventListener('pointerdown', function (e) {
      var d = e.target.closest && e.target.closest('[data-a="sg"]');
      sgDown = d ? { u: d.getAttribute('data-u'), k: d.getAttribute('data-k'), x: e.clientX, y: e.clientY } : null;
    }, true);
    P.addEventListener('pointerup', function (e) {
      var s = sgDown; sgDown = null;
      if (s && Math.abs(e.clientX - s.x) < 12 && Math.abs(e.clientY - s.y) < 12) sgOpen(s.u, s.k);   // surilsa — bu aylantirish, ochilmaydi
    }, true);
    P.addEventListener('click', function (e) {
      var pr = !e.target.closest('[data-a]') && e.target.closest('.taRow[data-pu]');
      if (pr && cur) { psOpen(pr.getAttribute('data-pu'), Number(pr.getAttribute('data-rk')) || 0); return; }
      var b = e.target.closest('[data-a]'); if (!b || !cur) return;
      var a = b.getAttribute('data-a'), t = findT(cur); if (!t) return;
      if (a === 'sg') { sgOpen(b.getAttribute('data-u'), b.getAttribute('data-k')); return; }   // natijadagi raqam: o'sha o'yin arxivdan ochiladi
      if (a === 'menu') { var mm = g('taMenu'); mm.style.display = mm.style.display === 'flex' ? 'none' : 'flex'; return; }
      var n = Math.max(1, Math.ceil((t.players || []).length / PER));
      if (a === 'first') page = 0; else if (a === 'prev') page = Math.max(0, page - 1); else if (a === 'next') page = Math.min(n - 1, page + 1); else if (a === 'last') page = n - 1;
      else if (a === 'me') { var i = myIdx(t); if (i >= 0) page = Math.floor(i / PER); }
      else if (a === 'join') {
        // ⏳ ikki marta bosish: javob kelguncha tugma qulf (aks holda o'sha joyda paydo bo'lgan PAUZA bosilib ketardi)
        if (joinWait && Date.now() - joinWait.at < 6000) return;
        hallEpoch=null;hallSentAt=0;hallPaused=false;
        joinWait = { tid: cur, at: Date.now() };
        setTimeout(function () { if (joinWait && Date.now() - joinWait.at >= 6000) { joinWait = null; sigMain = ''; render(); } }, 6100);
        if (t.flag) {   // 🏳️ bayroqli: viloyat tanlanmagan bo'lsa — avval tanlash
          var tg0 = window.Telegram && Telegram.WebApp, idt = (tg0 && tg0.initData) || '', tid0 = cur;
          fetch('/api/region', { headers: { 'x-init-data': idt } }).then(function (r) { return r.json(); }).then(function (v) {
            // viloyat so'rovi o'tmasa (masalan, Telegram tasdig'i eskirgan) — qo'shilishni to'smaymiz, server o'zi tekshiradi
            if (!v || v.error || v.my) return send({ type: 'lbTJoin', tid: tid0 });
            joinWait = null; sigMain = ''; render();
            var go = function () { window.regOpen(true); };
            if (window.regOpen) go(); else { var sc = document.createElement('script'); sc.src = '/regionpanel.js?v=' + Date.now(); sc.onload = go; document.head.appendChild(sc); }
            alert('🏳️ Bu bayroqli turnir — avval viloyatingizni tanlang, keyin «Qatnashish»ni yana bosing.');
          }).catch(function () { send({ type: 'lbTJoin', tid: tid0 }); });
        } else send({ type: 'lbTJoin', tid: cur });
      }
      else if(a==='pause'){
        // The join button becomes Pause at the same position. Ignore the trailing double-tap.
        if(joinWait || Date.now()<pauseGuardUntil)return;
        hallPaused=true;var l0=L();if(l0&&l0.arenaHall)l0.arenaHall(cur,false,hallEpoch);
        hallEnabled=false;hallEpoch=null;hallSentAt=0;
        send({type:'lbTLeave',tid:cur});
      }
      else if (a === 'invite' && St()?.me?.adm) { send({ type: 'lbTInvite', tid: cur }); }
      else if (a === 'ann' && St()?.me?.adm) { send({ type: 'lbTAnnList', tid: cur }); }
      else if (a === 'cancel') { if (confirm('Turnir o‘chirilsinmi? E’lon kanal va guruhlardan ham o‘chiriladi.')) send({ type: 'lbTCancel', tid: cur }); }
      else if (a === 'leave') { if (confirm('Arenadan chiqasizmi?')) send({ type: 'lbTLeave', tid: cur }); }
      else if (a === 'start') { send({ type: 'lbTStart', tid: cur }); }
      else if (a === 'bbw') { pinR = b.getAttribute('data-room'); sigMain = ''; render(); askPeek(); var fc = g('taFeatC'); if (fc) fc.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      else if (a === 'watch') { var r = b.getAttribute('data-room'), l = L(); close(); if (l && l.go) l.go(r); return; }
      sigMain = ''; render();
    });
  }
  // 📣 admin: e'lon joyini tanlash oynasi (guruh/kanal, belgilanganlar yuboriladi)
  function annEsc(v) { return String(v).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }
  window.__taShowAnn = function (m) {
    if (!St()?.me?.adm) return;
    var old = document.getElementById('taAnnOv'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'taAnnOv';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:2147483000;display:flex;align-items:flex-end;justify-content:center';
    var rows = (m.list || []).map(function (x) {
      return '<label style="display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid #0001"><input type="checkbox" data-id="' + annEsc(x.id) + '"' + (x.sent ? ' disabled' : '') + '><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + annEsc(x.title) + '</span>' + (x.sent ? '<small>yuborilgan</small>' : '') + '</label>';
    }).join('') || '<div>Guruhlar topilmadi. Bot guruhda admin bo‘lsin.</div>';
    ov.innerHTML = '<div style="background:rgba(18,13,9,.92);color:#f2f2f7;width:100%;max-width:460px;border-radius:16px 16px 0 0;padding:16px 16px calc(96px + env(safe-area-inset-bottom,0px));box-sizing:border-box;max-height:80vh;display:flex;flex-direction:column;gap:10px"><b style="font-size:16px">E’lonni qayerga yuborish?</b><div style="flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;color:#f2f2f7">' + rows + '</div><div style="display:flex;gap:8px;flex:none"><button id="taAnnGo" class="taJ s" style="flex:1;min-height:44px">Yuborish</button><button id="taAnnNo" class="taJ" style="flex:1;min-height:44px">Yopish</button></div></div>';
    ov.querySelectorAll('label').forEach(function (l) { l.style.color = '#f2f2f7'; l.style.borderBottom = '1px solid rgba(255,255,255,.12)'; });
    ov.querySelectorAll('small').forEach(function (s) { s.style.color = '#9fd8ad'; });
    document.body.appendChild(ov);
    ov.onclick = function (ev) { if (ev.target === ov || ev.target.id === 'taAnnNo') ov.remove(); };
    document.getElementById('taAnnGo').onclick = function () {
      if (!St()?.me?.adm) { ov.remove(); return; }
      var ids = [].slice.call(ov.querySelectorAll('input[data-id]:checked')).map(function (i) { return i.getAttribute('data-id'); });
      if (!ids.length) return;
      send({ type: 'lbTAnnSend', tid: m.tid, ids: ids }); ov.remove();
    };
  };
  if (!window.__taAnnL) { window.__taAnnL = 1; window.addEventListener('lbTAnnList', function (e) { if (window.__taShowAnn) window.__taShowAnn(e.detail); }); }
  var chReply = null;
  function renderReply() { var r = g('taRp'); if (!r) return; if (!chReply) { r.style.display = 'none'; r.innerHTML = ''; return; } r.style.display = 'flex'; r.innerHTML = '<span>Javob: ' + nm(chReply.name) + ' — ' + esc(chReply.text) + '</span><button>×</button>'; }
  function chat() { var v = g('taTx').value.trim(); if (!v || !cur) return; var o = { type: 'lbTChat', tid: cur, text: v }; if (chReply) o.re = chReply.id; send(o); g('taTx').value = ''; chReply = null; renderReply(); }
  function plist(t) { var ps = t.players || []; if (t.status !== 'finished') return ps; return ps.filter(function (p) { return p.games > 0; }).concat(ps.filter(function (p) { return !(p.games > 0); })); }   // tugaganda: o‘ynaganlar oldin, o‘ynamaganlar o‘rinsiz
  function myIdx(t) { var u = me(), ps = plist(t); for (var i = 0; i < ps.length; i++) if (String(ps[i].uid) === u) return i; return -1; }

  var hallEpoch=null,hallSentAt=0,hallEnabled=false,hallPaused=false;
  function syncArenaHall(t,force) {
    var l=L(),u=me();
    if(!l||!l.arenaHall||!t||t.mixArena||(t.game&&t.game!=='sh'))return;
    var p=(t.players||[]).find(function(x){return String(x.uid)===u;});
    if(p&&!p.withdrawn&&!p.busy&&hallEpoch===null)hallEpoch=Number(p.hallEpoch)||0;
    var enabled=!!(P&&P.classList.contains('on')&&!document.hidden&&!document.getElementById('rcFrameOv')&&
      !hallPaused&&p&&!p.withdrawn&&!p.busy&&hallEpoch===(Number(p.hallEpoch)||0)&&!t.ending&&(t.status==='reg'||t.status==='running'));
    var now=Date.now();
    if(force||enabled!==hallEnabled||(enabled&&now-hallSentAt>=2500)){
      if(l.arenaHall(t.id,enabled,hallEpoch)){hallEnabled=enabled;hallSentAt=now;}
    }
  }
  document.addEventListener('visibilitychange',function(){if(cur)syncArenaHall(findT(cur),true);});
  function render() {
    if (!P || !cur) return;
    var t = findT(cur), now = Date.now();
    if (!t) { g('taSub').textContent = 'Turnir topilmadi yoki bekor qilingan'; return; }
    syncArenaHall(t,false);
    g('taNm').textContent = '🏆 ' + t.name;
    var cd = '', sub = '';
    if (t.status === 'reg') { cd = t.startAt ? fmt(t.startAt - now) : ''; sub = t.startAt ? 'Boshlanishiga' : 'Ro‘yxat ochiq'; }
    else if (t.status === 'running') { if (t.ending) { sub = '⌛ Yakunlanmoqda — natija 1 daqiqagacha e‘lon qilinadi'; } else { cd = fmt(t.endAt - now); sub = 'Tugashiga'; } }
    else sub = '🏁 Arena tugadi';
    if (t.mixArena && t.status === 'running') {
      var names = ['Xotira', 'Shashka', 'Ugolki', 'Gomoku', 'Go 9×9'];
      var phase = Math.min(4, Math.max(0, Math.floor(5 * (now - t.startAt) / (t.endAt - t.startAt))));
      sub = t.ending ? 'Oxirgi partiyalar tugashi kutilmoqda' : names[phase] + ' · Tugashiga';
    }
    g('taCd').textContent = cd; g('taSub').textContent = sub + ' · ' + (t.players || []).length + ' o‘yinchi';
    var sig = JSON.stringify([t.status, t.ending, t.players, t.boards, page, me(), t.minGames, t.prize, t.clubs, t.regs, t.awards, t.pay, !!(t.endAt && t.endAt - now < 60000)]);
    if (sig !== sigMain) { sigMain = sig; renderMain(t); }
    var cs = JSON.stringify(t.chat || []); if (cs !== sigChat) { sigChat = cs; renderChat(t); }
  }

  function renderMain(t) {
    var ps = plist(t), fin = t.status === 'finished', u = me(), mi = myIdx(t), mp = mi >= 0 ? ps[mi] : null, n = Math.max(1, Math.ceil(ps.length / PER));
    if (page < 0) page = mi >= 0 ? Math.floor(mi / PER) : 0;
    if (page > n - 1) page = n - 1;
    // 🪙 har bir o'yinchi yutgan tanga: jamoa ulushi + shaxsiy mukofot
    var coinOf = {};
    if (fin && t.pay) {
      ((t.pay.mem) || []).forEach(function (x) { coinOf[String(x.uid)] = (coinOf[String(x.uid)] || 0) + (x.amt || 0); });
      ((t.pay.top) || []).forEach(function (x) { coinOf[String(x.uid)] = (coinOf[String(x.uid)] || 0) + (x.amt || 0); });
      ((t.awards) || []).forEach(function (x) { if (!(t.pay.top || []).length) coinOf[String(x.uid)] = (coinOf[String(x.uid)] || 0) + (x.amt || 0); });
    }
    var fmtC = function (n) { return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
    // podium
    var pod = '';
    if (t.status === 'finished') {
      var top = ps.filter(function (p) { return p.games > 0; }).slice(0, 3);
      if (top.length) {
        var mc=['#f2c94c','#cfd6e0','#e3a06a'];pod=page===0?'<div class="taTp3" style="grid-template-columns:repeat('+top.length+',minmax(0,1fr))">'+(top.length===3?[1,0,2]:top.map((p,i)=>i)).map(i=>{var p=top[i],cn=coinOf[String(p.uid)]||0,id=String(p.uid),ch=String(p.name||'?').replace(/[^\p{L}\p{N}]/gu,'').charAt(0).toUpperCase()||'?',av=/^\d+$/.test(id)?'<img src="/api/av/'+encodeURIComponent(id)+'" alt="" onerror="this.outerHTML=\'<i>'+esc(ch)+'</i>\'">':'<i>'+esc(ch)+'</i>';return '<div class="taTc'+(i===0?' taT1':'')+'" style="--mc:'+mc[i]+'"><div class="taTph"><span class="taTim">'+av+'</span><span class="taTmd">'+(i+1)+'</span></div><b>'+nm(p.name)+'</b>'+(p.rn?'<small class="tm">'+esc(p.rn)+'</small>':'')+'<em>'+p.score+'</em><small>'+p.games+' o‘yin</small>'+(cn?'<div class="taTcn">🪙 '+fmtC(cn)+'</div>':'')+'</div>';}).join('')+'</div>':'';
      }
    }
    setHtml(g('taPod'), pod);
    // 🪙 tanga taqsimoti — turnir tugagach podiumdan keyin birinchi bo'lib chiqadi
    var payCard = '';
    if (fin && t.pay && t.prize > 0) {
      var pz = t.pay, md4 = ['🥇', '🥈', '🥉'];
      var memBy = {};
      (pz.mem || []).forEach(function (x) { var k = x.reg || ''; (memBy[k] = memBy[k] || []).push(x); });
      var gRows = (pz.grp || []).map(function (x, i) {
        var mm = (memBy[x.r] || []).map(function (y) { return esc(String(y.name || '').slice(0, 16)) + ' <b>' + fmtC(y.amt) + '</b>'; }).join(' · ');
        return '<div style="padding:7px 0;border-bottom:1px solid rgba(255,255,255,.09);font-size:14px">' +
          '<div style="display:flex;align-items:center;gap:8px"><span style="width:24px;text-align:center">' + (md4[i] || (i + 1)) + '</span>' +
          (x.k ? bdg(x.k, '') : '') + '<span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(x.r || x.name || '') + '</span>' +
          '<b style="min-width:64px;text-align:right;color:#f5b72b;font-size:15px">' + fmtC(x.amt) + '</b></div>' +
          (mm ? '<div style="margin:3px 0 0 32px;font-size:12.5px;color:var(--spMute,#b9ab98);line-height:1.5">' + mm + '</div>' : '') + '</div>';
      }).join('');
      var tRow = (pz.top || []).length ? '<div style="padding-top:9px;font-size:12.5px;color:var(--spMute,#b9ab98);line-height:1.5">⭐ Eng yaxshi o‘yinchilar: ' +
        pz.top.map(function (x, i) { return (md4[i] || (i + 1) + '.') + ' ' + esc(String(x.name || '').slice(0, 16)) + ' <b style="color:#f5b72b">' + fmtC(x.amt) + '</b>'; }).join(' · ') + '</div>' : '';
      if (gRows || tRow) payCard = '<div class="taCard" style="margin-top:10px"><h4>🪙 Tanga taqsimoti · jamg‘arma ' + fmtC(t.prize) + '</h4>' + gRows + tRow + '</div>';
    }
    // 👥 klublar jangi (lichess Team Battle kabi): har klubning eng yaxshi 5 o'yinchisi ochkolari yig'indisi
    var cl = t.clubs || [], ch = '';
    if (cl.length) {
      var md2 = fin ? ['🥇', '🥈', '🥉'] : [];   // medal faqat turnir tugaganda
      var fmtN3 = function (n) { return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
      ch = '<div class="taCard taScC" style="margin-top:10px"><h4>👥 Jamoalar jangi · eng yaxshi ' + (t.lead || 5) + ' o‘yinchi</h4>' + cl.map(function (c, i) {
        var bk = (c.top || []).slice(0, t.lead || 5).filter(function (x) { return (x.score || x.s || 0) > 0; }).map(function (x) { return x.score || x.s; }).join('+');
        var cc = ((t.pay || {}).grp || []).filter(function (x) { return (x.name || x.r) === c.name; })[0];
        var ln = bk + (cc ? ' <b class="g">· 🪙 ' + fmtN3(cc.amt) + '</b>' : ''), pw = c.rsum ? '<span class="p">⚔ ' + fmtN3(c.rsum) + '</span>' : '';
        return '<div class="taSr"><div class="a"><span class="n">' + (md2[i] || (i + 1)) + '</span><b class="r">' + nm(c.name) + '</b><small class="k">' + (c.players || 0) + ' kishi</small><b class="o">' + (c.score || 0) + '</b></div>' +
          (ln || pw ? '<div class="z"><span>' + ln + '</span>' + pw + '</div>' : '') + '</div>';
      }).join('') + '</div>';
    }
    if (t.flag && (t.regs || []).length) {   // 🏳️ viloyatlar hisobi: eng yaxshi 5 o'yinchi
      var R = t.regs, md3 = fin ? ['🥇', '🥈', '🥉'] : [];   // medal faqat turnir tugaganda
      ch = '<div class="taCard taScC" style="margin-top:10px"><h4>🗺 Viloyatlar hisobi · eng yaxshi ' + (t.lead || 5) + ' o‘yinchi</h4>' + R.slice(0, 14).map(function (r, i) {
        var fmtN2 = function (n) { return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
        // eng kuchli a'zo — ismi va reytingi; kapitan bo'lsa 👑 bilan
        var bst = r.best, isCap = !!(bst && r.cap && String(r.cap.uid) === String(bst.uid));
        var brk = (r.top || []).slice(0, t.lead || 5).filter(function (x) { return (x.score || 0) > 0; }).map(function (x) { return x.score; }).join('+');
        var rCoin = ((t.pay || {}).grp || []).filter(function (x) { return x.r === r.r; })[0];
        var lead = brk +
          (bst ? (brk ? ' · ' : '') + (isCap ? '👑 ' : '') + esc(String(bst.name || '').slice(0, 12)) + (bst.elo ? ' <b>' + bst.elo + '</b>' : '')
               : (r.cap ? (brk ? ' · ' : '') + '👑 ' + esc(String(r.cap.name || '').slice(0, 12)) : '')) +
          (rCoin ? ' <b class="g">· 🪙 ' + fmtN2(rCoin.amt) + '</b>' : ''), pow = r.rsum && !rCoin ? '<span class="p">⚔ ' + fmtN2(r.rsum) + '</span>' : '';
        return '<div class="taReg taSr" data-reg="' + esc(r.r) + '"><div class="a"><span class="n">' + (md3[i] || (i + 1)) + '</span>' + bdg(r.k, r.c) +
          '<span class="r">' + esc(r.r) + '</span><small class="k">' + r.n + ' kishi</small><b class="o">' + r.score + '</b></div>' +
          (lead || pow ? '<div class="z"><span>' + lead + '</span>' + pow + '</div>' : '') + '</div>';
      }).join('') + '</div>' + ch;
    }
    setHtml(g('taClubs'), payCard + ch);   // 🪙 taqsimot eng tepada
    // 🗺 viloyat qatorini bosish: a'zolar ro'yxati va kapitan
    Array.prototype.forEach.call(P.querySelectorAll('.taReg'), function (el) {
      el.style.cursor = 'pointer';
      el.onclick = function () {
        var key = el.getAttribute('data-reg'), R2 = (t.regs || []).filter(function (x) { return x.r === key; })[0];
        if (!R2) return;
        var adm = !!(t.adm || window.__isAdmin), cap = R2.cap;
        var isCap = cap && String(cap.uid) === String((window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initDataUnsafe && window.Telegram.WebApp.initDataUnsafe.user || {}).id || '');
        var ov = document.createElement('div');
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.6);display:flex;align-items:flex-end';
        var coinOf = {}; ((t.pay || {}).mem || []).forEach(function (x) { coinOf[String(x.uid)] = x.amt; });
        var gSum = ((t.pay || {}).grp || []).filter(function (x) { return x.r === key; })[0];
        var rows = (R2.top || []).map(function (x, j) {
          var cn = coinOf[String(x.uid)] || 0, off = j >= (t.lead || 5);   // 6-o'rindan keyingilar jamoa hisobiga kirmaydi
          var ini = esc(String(x.name || '?').charAt(0).toUpperCase());
          var avh = '<span style="width:30px;height:30px;flex:none;border-radius:50%;background:#3b3fa8;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;overflow:hidden;position:relative">' + ini +
            (x.av ? '<img src="/api/av/' + encodeURIComponent(x.uid) + '" onerror="this.remove()" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">' : '') + '</span>';
          return '<div style="display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid rgba(255,255,255,.08)' + (off ? ';opacity:.75' : '') + '">' +
            '<span style="width:22px;font-weight:700">' + (j + 1) + '</span>' + avh +
            '<b style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x.name || '') + '</b>' +
            '<small style="font-size:14px;font-weight:700;color:#fff">' + (x.elo || '') + '</small><b style="min-width:38px;text-align:right;font-size:18px;font-weight:900;color:#ffd65c">' + (x.score || 0) + '</b>' +
            (fin ? '<b style="min-width:58px;text-align:right;color:' + (cn ? '#f5b72b' : 'rgba(255,255,255,.35)') + '">' + (cn ? '🪙 ' + cn : '—') + '</b>' : '') +
            ((adm || isCap) ? '<button data-cap="' + esc(x.uid) + '" style="border:0;border-radius:10px;padding:7px 10px;background:#3a2f66;color:#fff;font-size:12px">👑</button>' : '') + '</div>';
        }).join('');
        var gLine = gSum ? '<div style="font-size:13.5px;color:#e3e8ff;margin-bottom:10px">🪙 Viloyat ulushi: <b style="color:#f5b72b">' + fmtC(gSum.amt) + '</b> tanga · eng yaxshi 5 o‘yinchiga ochkosiga qarab bo‘lindi</div>' : '';
        ov.innerHTML = '<div style="width:100%;max-height:86vh;overflow:auto;background:#141833;color:#fff;border-radius:20px 20px 0 0;padding:14px 14px calc(env(safe-area-inset-bottom,0px) + 14px);box-sizing:border-box">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px"><b style="font-size:17px">🗺 ' + esc(key) + '</b>' +
          '<button data-x="1" style="border:0;background:#262b5a;color:#fff;border-radius:10px;width:36px;height:36px">✕</button></div>' +
          '<div style="font-size:13.5px;color:#e3e8ff;margin-bottom:' + (gLine ? '4' : '10') + 'px">Kapitan: <b style="color:#ffd76a">' + (cap ? esc(cap.name) : 'tayinlanmagan') + '</b> · ' + (R2.n || 0) + ' o‘yinchi</div>' + gLine +
          (rows || '<div style="opacity:.7;padding:10px 0">Hozircha o‘yinchi yo‘q</div>') +
          ((adm && cap) ? '<button data-cap="" style="width:100%;margin-top:10px;border:0;border-radius:12px;padding:12px;background:#4a1b1b;color:#ffd9d9;font-weight:700">Kapitanni olib tashlash</button>' : '') + '</div>';
        document.body.appendChild(ov);
        ov.onclick = function (e) {
          if (e.target === ov || e.target.closest('[data-x]')) { ov.remove(); return; }
          var b2 = e.target.closest('[data-cap]'); if (!b2) return;
          var uid2 = b2.getAttribute('data-cap');
          if (window.lbSend) window.lbSend({ type: 'lbTCap', reg: key, uid: uid2 });
          ov.remove();
        };
      };
    });
    // sahifalash va tugma
    g('taPg').textContent = ps.length ? (page * PER + 1) + '-' + Math.min(ps.length, page * PER + PER) + ' / ' + ps.length : '0';
    var bs = P.querySelectorAll('.taBar button.n');
    bs[1].disabled = bs[2].disabled = page <= 0; bs[3].disabled = bs[4].disabled = page >= n - 1; bs[0].disabled = mi < 0;
    for (var bi = 0; bi < bs.length; bi++) bs[bi].style.display = n > 1 ? '' : 'none';
    var adm = '', jb = '';
    if (t.status !== 'finished' && !t.ending) {
      if (t.status === 'reg' && !t.startAt && String(t.creatorUid) === u) adm += '<button class="taJ s" data-a="start">▶ BOSHLASH</button>';
      if (t.status === 'reg' && St()?.me?.adm) adm += '<button class="taJ p" data-a="invite">📣 CHAQIRISH</button>';
      if (t.status === 'reg' && St()?.me?.adm) adm += '<button class="taJ p" data-a="ann">GURUHGA YUBORISH</button>';
      if (t.status === 'reg' && (String(t.creatorUid) === u || window.__isAdmin)) adm += '<button class="taJ d" data-a="cancel">TURNIRNI O‘CHIRISH</button>';
      if (joinWait && String(joinWait.tid) === String(t.id) && mp && !mp.withdrawn) { joinWait = null; pauseGuardUntil = Date.now()+650; }   // server qabul qildi
      if (joinWait && String(joinWait.tid) === String(t.id) && (!mp || mp.withdrawn)) jb += '<button class="taJ" disabled>⏳ QO‘SHILMOQDA…</button>';
      else if (!mp || mp.withdrawn) jb += '<button class="taJ" data-a="join">▶ QATNASHISH</button>';
      else jb += t.status === 'running' ? '<button class="taJ p" data-a="pause">⏸ PAUZA</button>' : '<button class="taJ p" data-a="leave"><svg viewBox="0 0 24 24" width="18" height="18" style="vertical-align:-3px;margin-right:6px" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>TARK ETISH</button>';
    }
    adm = '';   // ⋯ Amallar endi turnir kartasida (tlist) — ichkarida takrorlanmaydi
    var own = (t.boards || []).find(function(b) { return !b.done && u && (String(b.white) === u || String(b.black) === u); });
    if (own && !t.flag) jb = '<button class="taJ" data-a="watch" data-room="' + esc(own.roomId) + '">▶ O‘YINIM</button>' + jb;
    setHtml(g('taJw'), jb);
    setHtml(g('taMenu'), adm);
    // jadval
    var rows = ps.slice(page * PER, page * PER + PER).map(function (p, k) {
      var i = page * PER + k, pl = p.games > 0, d = pl ? Number(p.d) || 0 : 0;   // reyting o‘zgarishi — faqat arenada o‘ynaganda
      var dh = d > 0 ? ' <span class="u">↗' + d + '</span>' : d < 0 ? ' <span class="dn">↘' + (-d) + '</span>' : '';
      var npl = fin && !pl, pz = !fin && p.withdrawn, rk = npl ? '–' : (i + 1), md = fin && !npl && i < 3 && p.score > 0 ? ' m' + (i + 1) : '';   // 🥇 rang faqat turnir tugaganda
      return '<div class="taRow' + (String(p.uid) === u ? ' me' : '') + (npl ? ' np' : '') + (pz ? ' pz' : '') + '" data-pu="' + esc(String(p.uid)) + '" data-rk="' + (npl ? 0 : i + 1) + '">' +
        '<div class="taRk' + md + '">' + rk + '</div>' + avT(p) +
        '<div class="taNm"><div class="taNl"><b>' + (p.rg ? bdg(p.rg, p.rc, p.rn) : '') + nm(p.name) + (p.bh ? ' <img src="/img/bhunt_s.png" title="Botlar ovchisi ×' + p.bh + '" style="width:18px;height:20px;vertical-align:-3px">' : '') + '</b><em' + (!fin && p.fire ? ' class="f"' : '') + '>' + p.score + '</em></div><small>' + (p.elo || '') + dh + (p.busy ? '<span class="pl">⚔ o‘ynamoqda</span>' : '') + (npl ? '<span class="np">· o‘ynamadi</span>' : '') + (pz ? '<span class="pzL">⏸ pauzada</span>' : '') + (pl ? ' · ' + p.games + ' o‘yin' : '') + '</small>' + (p.sheet ? '<div class="taSh">' + sheetHtml(p.sheet, p.uid) + '</div>' : '') + '</div>' +
        '</div>';
    }).join('');
    setHtml(g('taRows'), rows ? rows : '<div class="taEm">Hali hech kim qo‘shilmadi. Birinchi bo‘ling!</div>');
    // ⏳ kutayotgan o‘yinchiga holat: raqib bormi (arena faqat ilovada turgan va pauzada bo‘lmaganlarni juftlaydi)
    var wt = '', SPIN = '<span class="taSp">' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (k) { return '<i style="transform:rotate(' + k * 45 + 'deg);opacity:' + (1 - k * 0.12).toFixed(2) + '"></i>'; }).join('') + '</span>';
    if (t.status === 'running' && mp && mp.withdrawn && !t.ending) wt = '⏸ <b>Pauzadasiz.</b> Ochkolaringiz saqlanadi. Davom etish uchun «Qatnashish»ni bosing.';
    else if (t.status === 'running' && mp && !mp.withdrawn && !mp.busy) {
      var free = ps.filter(function (p) { return String(p.uid) !== u && !p.withdrawn && !p.busy && p.on && p.ready!==false; }).length;
      if (t.mixArena && t.ending) wt = 'Oxirgi partiyalar tugashi kutilmoqda';
      else if (!t.mixArena && (t.ending || (t.endAt && t.endAt - Date.now() < 60000))) wt = '⌛ <b>Oxirgi daqiqa</b> — yangi o‘yinlar boshlanmaydi.';
      else if (!t.mixArena && (!t.game || t.game === 'sh') && mp.ready === false) wt = SPIN + 'Turnir zaliga ulanilmoqda…';
      else if (!free) wt = SPIN + 'Raqib kutilmoqda' + ' — shu sahifada qoling.';
      else wt = SPIN + 'Zaldasiz. Raqib qidirilmoqda — tayyor turing!';
    }
    setHtml(g('taWt'), wt ? '<div class="taWt">' + wt + '</div>' : '');
    // ma'lumot
    var tc = tcInfo(t.tc), inf = '<div class="taInf"><div><b>' + tc.icon + ' ' + tc.txt.replace(/\s+/g, '') + ' · ' + tc.name + ' · Arena · ' + (t.durationMin || 0) + ' daq</b><br>' + (t.rated === false ? 'Reytingsiz' : 'Reytingli') + (t.pos === 'idf' ? ' · IDF pozitsiyalar' : '') + (t.berserk ? ' · ⚡ Berserk' : '') + (t.flag ? ' · 🏳️ Bayroqli' : '') + '</div></div>' + (t.desc ? '<details class="taLn taDesc"><summary>Turnir tavsifi</summary><div>' + esc(t.desc) + '</div></details>' : '');
    if (window.spTLink) inf += window.spTLink.html(t.id);
    if (t.prize > 0) {
      var aw = (t.awards || []).filter(function (x) { return x.amt > 0; }), mdl = ['🥇', '🥈', '🥉'];
      var hasPay = fin && payCard;
      if (!fin) inf += '<div class="taLn">🏆 <b>' + t.prize + '</b> tanga · ' + (t.places || 3) + ' o‘rin</div>';
      else if (hasPay) inf += '';   // 🪙 taqsimot tepadagi kartada ko'rsatilgan
      else if (aw.length) inf += '<div class="taLn">🏆 Mukofotlar: ' + aw.map(function (x) { return (mdl[x.place - 1] || x.place + '.') + ' ' + nm(x.name) + ' — <b>' + x.amt + '</b>'; }).join(' · ') + ' tanga</div>';
      else inf += '<div class="taLn">🏆 Mukofot berilmadi: arenada birorta ham o‘yin o‘ynalmadi' + (t.flag ? '' : ', jamg‘arma tashkilotchiga qaytarildi') + '.</div>';
    }
    if (t.minGames > 0) {
      var s = St(), mg = s && s.me && s.me.games != null ? Number(s.me.games) : null, ok = mp ? true : mg == null ? null : mg >= t.minGames;
      inf += '<div class="taLn' + (ok === false ? ' bad' : ok ? ' ok' : '') + '">' + (ok === false ? '✖' : '✔') + ' Ishtirok sharti: kamida ' + t.minGames + ' ta reytingli o‘yin' + (mg != null && !mp ? ' (sizda ' + mg + ')' : '') + '</div>';
    }
    if (t.creatorName) inf += '<div class="taLn">👤 Tashkilotchi: ' + nm(t.creatorName) + '</div>';
    g('taRules').innerHTML = t.mixArena ? 'Vaqt beshta teng bo‘lakka bo‘linadi. Partiyadan keyin navbat avtomatik. Boshqa raqib bo‘shamasa, 15 soniyadan keyin avvalgi raqib bilan juftlanishingiz mumkin. Pauza ochkolarni saqlaydi. Har bir g‘alaba 2, durang 1 ochko. Vaqt tugaganda boshlangan partiyalar oxirigacha o‘ynaladi.' : RULES;
    setHtml(g('taInfo'), t.mixArena ? (window.spTLink ? window.spTLink.html(t.id) : '') + '<b>Miks Arena · ' + t.durationMin + ' daqiqa</b><div>Xotira → Shashka → Ugolki → Gomoku → Go 9×9</div>' + (t.desc ? '<div>' + esc(t.desc) + '</div>' : '') : inf);
    // TOP o'yinlar (eng yuqori o'rinlar bo'yicha)
    var rk = {}; ps.forEach(function (p, i) { rk[String(p.uid)] = i + 1; });
    var live = (t.boards || []).filter(function (b) { return !b.done; }).map(function (b) { return { b: b, r: Math.min(rk[String(b.white)] || 999, rk[String(b.black)] || 999) }; }).sort(function (a, b) { return (a.b.bb ? 1 : 0) - (b.b.bb ? 1 : 0) || a.r - b.r; });
    var pinB = pinR ? live.filter(function (x) { return x.b.roomId === pinR; })[0] : null; if (!pinB) pinR = '';
    feat = own || (pinB ? pinB.b : live.length ? live[0].b : null);
    g('taFeatC').style.display = feat ? '' : 'none';
    g('taTopC').style.display = live.length > 1 ? '' : 'none';
    g('taTop').innerHTML = live.filter(function(x) { return !feat || x.b.roomId !== feat.roomId; }).slice(0, 8).map(function (x) {
      var b = x.b;
      return '<div class="taTg"><div><span><i class="rk">#' + (rk[String(b.white)] || '–') + '</i>⚪ ' + nm(b.whiteName) + ' <small>' + (b.whiteElo || '') + '</small></span><span><i class="rk">#' + (rk[String(b.black)] || '–') + '</i>⚫ ' + nm(b.blackName) + ' <small>' + (b.blackElo || '') + '</small></span></div>' + (b.bb ? '<button data-a="bbw" data-room="' + esc(b.roomId) + '">👁 Ko‘rish</button>' : '<button data-a="watch" data-room="' + esc(b.roomId) + '">👁 Tomosha</button>') + '</div>';
    }).join('');
    featRk = rk; renderFeat();
  }

  function renderChat(t) {
    window.__taLastT = t;
    var cc0 = g('taChC'); if (cc0) cc0.style.display = t.chatOff ? 'none' : ''; g('taChatTop').hidden=!!t.chatOff;
    var c = t.chat || [], u = me(), box = g('taCh'), isCr = String(t.creatorUid) === u || !!window.__isAdmin;
    g('taChN').textContent = c.length ? '(' + c.length + ')' : '';
    var bottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = c.length ? c.map(function (m) {
      var mine = String(m.uid) === u, ups = (m.ups || []), liked = ups.indexOf(u) >= 0;
      var quote = m.re ? '<div class="cq">' + nm(m.re.name) + ': ' + esc(m.re.text) + '</div>' : '';
      var acts = '<div class="cA"><button data-act="reply" data-mid="' + esc(m.id) + '">Javob</button>' +
        '<button data-act="like" data-mid="' + esc(m.id) + '"' + (liked ? ' class="on"' : '') + '>Yoqdi' + (ups.length ? ' ' + ups.length : '') + '</button>' +
        (mine ? '' : '<button data-act="rep" data-mid="' + esc(m.id) + '">Shikoyat</button>') +
        ((mine || isCr) ? '<button data-act="del" data-mid="' + esc(m.id) + '">O‘chirish</button>' : '') +
        (isCr && !mine ? '<button data-act="blk" data-uid="' + esc(m.uid) + '">Bloklash</button>' : '') + '</div>';
      return '<div class="cm' + (mine ? ' me' : '') + '">' + avT({ uid: m.uid, name: m.name }) +
        '<div class="cb"><b>' + (mine ? 'Siz' : nm(m.name)) + '</b>' + quote + '<div class="ct">' + esc(m.text) + '</div>' + acts + '</div></div>';
    }).join('') : '<p class="ce">Hali xabar yo‘q.</p>';
    if (bottom) box.scrollTop = box.scrollHeight;
  }

  // ---- yetakchi o'yin: roomPeek orqali jonli doska
  var feat = null, featRk = {}, ws = null, peek = null, peekAt = 0;
  function conn() {
    if (ws) return;
    try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host); } catch (e) { ws = null; return; }
    ws.onopen = askPeek;
    ws.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (!m || m.type !== 'roomPeek') return; peek = (m.games || [])[0] || null; peekAt = Date.now(); sigFeat = ''; renderFeat(); };
    ws.onclose = function () { ws = null; };
  }
  function askPeek() { if (!feat || !cur || feat.g && feat.g !== 'sh') return; if (!ws) return conn(); if (ws.readyState === 1) try { ws.send(JSON.stringify({ type: 'roomPeek', ids: [feat.roomId] })); } catch (e) {} }
  function boardOf(x) {
    if (typeof window.initialBoard !== 'function' || typeof window.applyStep !== 'function') return null;
    var b = window.initialBoard(); if (x.opening && x.opening.id === 'chk') b.chk = 1;
    if (x.opening && x.opening.board) { var k = 0; for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { if ((r + c) % 2 !== 1) { b[r][c] = 0; continue; } var ch = x.opening.board.charAt(k++); b[r][c] = ch === 'w' ? 1 : ch === 'b' ? 2 : ch === 'W' ? 3 : ch === 'B' ? 4 : 0; } }
    try { for (var i = 0; i < (x.moves || []).length; i++) b = window.applyStep(b, x.moves[i]); } catch (e) {}
    return b;
  }
  function ownBoard(b) { var u = me(); return !!(b && u && (String(b.white) === u || String(b.black) === u)); }
  function renderFeat() {
    if (!feat) { g('taFeat').innerHTML = ''; return; }
    if (feat.g && feat.g !== 'sh') {
      if (sigFeat !== feat.roomId) {
        sigFeat = feat.roomId;
        var label = ({mm:'Xotira', ug:'Ugolki', gomoku:'Gomoku', go:'Go 9×9'})[feat.g] || feat.g;
        g('taFeat').innerHTML = '<b>' + esc(label) + '</b><div>' + nm(feat.whiteName) + ' · ' + nm(feat.blackName) + '</div><button class="taW" data-a="watch" data-room="' + esc(feat.roomId) + '">' + (ownBoard(feat) ? 'O‘yinga kirish' : 'Tomosha qilish') + '</button>';
      }
      return;
    }
    var pk = peek && peek.id === feat.roomId ? peek : null;
    var sig = feat.roomId + ':' + (pk ? (pk.moves || []).length + ':' + JSON.stringify(pk.clock) : '-');
    if (sig === sigFeat) return; sigFeat = sig;
    var b = pk ? boardOf(pk) : null, cells = '', GS = skin();
    if(!pk && g('taFeat').dataset.room===String(feat.roomId))return;
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var v = b ? b[r][c] : 0, pc = '';
      if (v) { var w = v === 1 || v === 3, k = v > 2, u = window.spEqId ? '/api/shop/img?id=' + encodeURIComponent(window.spEqId) + '&k=' + (w ? 'w' : 'b') + (k ? 'k' : '') : '';
        pc = '<i class="piece pc ' + (w ? 'w' : 'b') + (k ? ' k' : '') + '"' + (u ? ' style="background-image:url(&quot;' + u + '&quot;)!important;background-size:contain!important;background-color:transparent!important;border:0!important;box-shadow:none!important"' : '') + '></i>'; }
      cells += '<div class="sq ' + ((r + c) % 2 ? 'd' : 'l') + '" style="' + (GS.rc ? 'background:' + ((r + c) % 2 ? GS.rc[1] : GS.rc[0]) + ';' : '') + 'position:relative;display:flex;align-items:center;justify-content:center;aspect-ratio:1">' + pc + '</div>';
    }
    var ck = pk && pk.clock ? pk.clock : {};
    function line(col) {
      var uid = col === 'w' ? feat.white : feat.black, n = col === 'w' ? feat.whiteName : feat.blackName, e = col === 'w' ? feat.whiteElo : feat.blackElo, t = col === 'w' ? ck.white : ck.black;
      return '<div class="taFp"><span><small>#' + (featRk[String(uid)] || '–') + '</small> <b>' + nm(n) + '</b> <small>' + (e || '') + '</small></span><span class="c">' + clk(t) + '</span></div>';
    }
    var host=g('taFeat'),oldBoard=g('taFtB');
    if(host.dataset.room===String(feat.roomId)&&oldBoard&&oldBoard.children.length===64&&host.querySelectorAll('.taFp').length===2){
      var next=document.createElement('div');next.innerHTML=cells;
      for(var i=0;i<64;i++){var cell=oldBoard.children[i],other=next.children[i];if(cell&&other&&cell.innerHTML!==other.innerHTML)cell.innerHTML=other.innerHTML;}
      var labels=host.querySelectorAll('.taFp');labels[0].outerHTML=line('b');labels[1].outerHTML=line('w');
      return;
    }
    host.dataset.room=String(feat.roomId);
    g('taFeat').innerHTML = line('b') + '<div class="taFt" id="taFtB" data-th="' + GS.th + '" data-ps="' + GS.ps + '" style="--pz:' + GS.pz + '%;--km:\'' + GS.km + '\'">' + cells + '</div>' + line('w') + (feat.bb ? '<div style="text-align:center;color:var(--spMute,#b9ab98);font-size:13px;margin-top:8px">🤖 Botlar o‘yini — jonli</div>' : '<button class="taW" data-a="watch" data-room="' + esc(feat.roomId) + '">' + (ownBoard(feat) ? '▶ O‘yinga kirish' : '👁 Tomosha qilish') + '</button>');
  }

  function open(id) {
    if(cur)close();
    build(); cur = String(id); pauseGuardUntil=0; hallEpoch=null;hallEnabled=false;hallPaused=false;hallSentAt=0; window.__tvCur = cur; page = -1; sigMain = ''; sigChat = ''; sigFeat = ''; peek = null;
    g('taChC').hidden=true;g('taChatToggle').textContent='💬 Turnir chati';g('taChatToggle').setAttribute('aria-expanded','false');
    GSK = null; document.body.classList.add('taOn'); P.classList.add('on'); g('taSc').scrollTop = 0; render();
    if (timer) clearInterval(timer);
    var k = 0; timer = setInterval(function () { render(); if (++k % 3 === 0) askPeek(); }, 1000);
    setTimeout(askPeek, 300);
  }
  var pinR = '';
  // 🎨 o'yinchining doska va donalari (do'kon / sozlamalar) — o'yin xonasidagidek
  var RCB = [["#EFD9B1", "#B58863"], ["#DEE3E6", "#8CA2AD"], ["#FFFFDD", "#86A666"], ["#DDDDDD", "#A0A0A0"], ["#F1D5CC", "#B5685D"], ["#E3DAEE", "#8B72B5"], ["#D5F0EC", "#4A9A93"], ["#9AA5B8", "#3E4A5E"], ["#F7E7B4", "linear-gradient(135deg,#C9A227,#8A6508)"], ["linear-gradient(135deg,#FAFAFA,#E3E3E0 55%,#F5F5F3)", "linear-gradient(135deg,#4B5563,#1F2937)"], ["#D9F2E3", "linear-gradient(135deg,#0F766E,#064E3B)"], ["#1E1B4B", "linear-gradient(135deg,#7C3AED,#DB2777)"]];
  var GSK = null;
  function skin() {
    if (GSK) return GSK;
    var o = { th: 'edeon', ps: 'img', pz: '90', km: '\u265B', rc: null };
    try { var x = JSON.parse(localStorage.getItem('sp_s2') || '{}'); if (x.th) o.th = x.th; if (x.ps) o.ps = x.ps; if (x.pz) o.pz = x.pz; if (x.km) o.km = x.km; } catch (e) {}
    try { var m = JSON.parse(localStorage.getItem('rc_menu_v1') || '{}'); if (m.board >= 0 && RCB[m.board]) o.rc = RCB[m.board]; } catch (e) {}
    try {
      if (!document.getElementById('taFtTh')) {
        var css = '';
        for (var i = 0; i < document.styleSheets.length; i++) { var Rl; try { Rl = document.styleSheets[i].cssRules; } catch (e) { continue; } for (var j = 0; j < Rl.length; j++) { var t = Rl[j].cssText || ''; if (t.indexOf('#board[') === 0) css += t.replace(/#board\[/g, '#taFtB[') + '\n'; } }
        var st = document.createElement('style'); st.id = 'taFtTh'; st.textContent = css + '#taFtB .sq{border:0!important}#taFtB .pc{pointer-events:none}'; document.head.appendChild(st);
      }
    } catch (e) {}
    GSK = o; return o;
  }
  // 🎮 o'yinga tushganda (xona ochilsa) arena sahifasi yopiladi — aks holda o'yin orqada qoladi
  setInterval(function () { if (P && P.classList.contains('on') && (document.getElementById('lbBack') || document.getElementById('rcFrameOv'))) close(); }, 300);   // o'yin xonasi ochildi (o'zida yoki oyna ichida)
  function close() {
    var l=L();if(cur&&l&&l.arenaHall)l.arenaHall(cur,false,hallEpoch);
    hallEpoch=null;hallEnabled=false;hallPaused=false;hallSentAt=0;
    pinR = ''; psClose();
    document.body.classList.remove('taOn'); if (P) P.classList.remove('on'); cur = null; window.__tvCur = null;
    if (timer) { clearInterval(timer); timer = null; }
    try { if (ws) ws.close(); } catch (e) {} ws = null;
  }
  window.taOpen = open; window.taClose = close;
  window.taPeek = function (x) { peek = x; sigFeat = ''; renderFeat(); };   // sinov/tashqi ma'lumot uchun

  // window.tvOpen ni egallash: arena — yangi sahifa, qolganlari — eski oyna
  function hook() {
    if (!window.tvOpen || window.tvOpen.__ta) return false;
    var orig = window.tvOpen;
    var f = function (id) {
      var t = findT(id);
      if (t && t.type === 'arena') { try { if (window.tvClose) window.tvClose(); } catch (e) {} return open(id); }
      return orig.apply(this, arguments);
    };
    f.__ta = 1; window.tvOpen = f; return true;
  }
  var hk = setInterval(function () { hook(); }, 400);
  setTimeout(function () { clearInterval(hk); setInterval(hook, 3000); }, 20000);
})();

/* No results fanfare or confetti. */
