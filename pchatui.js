// 💬 Umumiy chat (mijoz): window.spPChat() — Telegram guruhdek. Server: pchat.js, WebSocket «pc...» xabarlari (lobbyclient orqali).
// Oddiy foydalanuvchi kuniga cheklangan xabar yozadi, Premium cheksiz; admin va moderatorlar o'chiradi, qadaydi, taqiqlaydi.
(function () {
  if (window.spPChat) return;
  // och mavzu (Telegramdagidek): oq pufaklar, o'z xabarlari och yashil, aksent yashil
  var CL = { bg: '#e7efd9', card: '#ffffff', me: '#3aa46a', mine: '#e3f8d2', them: '#ffffff', soft: '#f1f4ec', line: '#0000001a', mut: '#00000080', acc: '#2f8f5b', red: '#e5484d', gold: '#f5b841', tx: '#111b21', on: '#ffffff', err: '#c0392b', grad: 'linear-gradient(160deg,#c9e3a6 0%,#e8e7a0 45%,#9fd4b3 100%)', glass: 'rgba(255,255,255,.78)', pat: '#3d6b2a', patO: '.22', mineT: '#2f8f5bb3', link: '#1f6fb2' };
  var CD = { bg: '#141040', card: '#1f1a5c', me: '#6d3df2', mine: '#5b45e0', them: '#2c2672', soft: '#2a2470', line: '#ffffff1a', mut: '#ffffffa6', acc: '#8ee6ad', red: '#e5484d', gold: '#f5b841', tx: '#ffffff', on: '#ffffff', err: '#ffb4b4', grad: 'linear-gradient(160deg,#3b2fa8 0%,#221d78 45%,#163f8f 100%)', glass: 'rgba(30,24,96,.6)', pat: '#ffffff', patO: '.12', mineT: '#ffffffb3', link: '#cfe3ff' };
  function dark() { try { return localStorage.getItem('pcTheme') === 'dark'; } catch (e) { return false; } }
  var C = {}; function applyTheme() { var t = dark() ? CD : CL; for (var k in t) C[k] = t[k]; BTN = 'border:0;border-radius:12px;padding:10px 14px;font:inherit;font-size:14px;cursor:pointer;color:' + C.tx + ';'; }
  var BTN = ''; applyTheme();
  var RX = [['t', '👍'], ['f', '🔥'], ['h', '😂']];
  var RXL = { t: '👍', f: '🔥', h: '😂' }, RXDEF = ['👍', '🔥', '😂', '❤️', '👏'];
  function rxLabel(k) { return RXL[k] || k; }
  function rxKey(e) { for (var k in RXL) if (RXL[k] === e) return k; return e; }
  function oneEmoji(v) {
    v = String(v || '').trim(); if (!v || v.length > 16) return '';
    try { var g = Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(v)); if (g.length !== 1) return ''; v = g[0].segment; } catch (e) { return ''; }
    return /\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]/u.test(v) && !/[\p{L}\p{N}]/u.test(v.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '')) ? v : '';
  }
  // tez reaksiyalar: chatda eng ko'p ishlatilganlari
  function topRx() {
    var c = {}; (S.msgs || []).forEach(function (m) { for (var k in (m.r || {})) c[rxLabel(k)] = (c[rxLabel(k)] || 0) + m.r[k]; });
    var l = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).slice(0, 5);
    RXDEF.forEach(function (e) { if (l.length < 5 && l.indexOf(e) < 0) l.push(e); });
    return l;
  }
  var AVC = ['#c2410c', '#0e7490', '#7c3aed', '#be185d', '#0f766e', '#4d7c0f', '#b45309', '#1d4ed8'];
  var NC = ['#2f8f5b', '#1f6fb2', '#c2571a', '#b0386f', '#6d4fc2', '#a87a00', '#0f8394', '#c0392b'];   // ism ranglari (har odamga o'zi)
  // fon naqshi: shashka toshlari, doskachalar, toj — juda xira
  // 🎨 chat foni (admin hamma uchun tanlaydi): tayyor fonlar yoki rasm
  var BGS = {
    yashil: ['Yashil', 'linear-gradient(160deg,#c9e3a6 0%,#e8e7a0 45%,#9fd4b3 100%)', '#3d6b2a'],
    kok: ['Ko‘k', 'linear-gradient(160deg,#b8def5 0%,#cfd8fb 50%,#a9c8f0 100%)', '#2a4f7a'],
    binafsha: ['Binafsha', 'linear-gradient(160deg,#d9c8f5 0%,#f0c8e4 50%,#c3c8f5 100%)', '#5a3d8a'],
    qum: ['Qum', 'linear-gradient(160deg,#f5e6c8 0%,#f0d4a8 50%,#e8c49a 100%)', '#7a5a2a'],
    qish: ['Qish', 'linear-gradient(170deg,#e8f4ff 0%,#ffffff 50%,#d6ecfb 100%)', '#5a8ab0', 'qor'],
    doska: ['Doska', 'linear-gradient(160deg,#f3e3c0 0%,#e9cf9e 100%)', '#8a5a2a', 'doska']
  };
  function bgCss() {
    var b = (S && S.bg) || {}, p = BGS[b.p] || BGS.yashil;
    if (b.img) return 'url("/api/pchat/img?id=' + encodeURIComponent(b.img) + '") center/cover no-repeat' + (dark() ? ',linear-gradient(rgba(10,8,40,.55),rgba(10,8,40,.55))' : '');
    if (dark()) return WP() + ' repeat,' + C.grad;
    var pat = p[3] === 'qor' ? 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90"><g stroke="' + p[2] + '" stroke-opacity=".22" stroke-width="1.4" stroke-linecap="round"><path d="M20 12v16M13 16l14 8M13 24l14-8"/><path d="M66 50v12M61 53l10 6M61 59l10-6"/><path d="M34 70v8M30 72l8 4M30 76l8-4"/></g></svg>') + '")'
      : p[3] === 'doska' ? 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="24" height="24" fill="' + p[2] + '" fill-opacity=".09"/><rect x="24" y="24" width="24" height="24" fill="' + p[2] + '" fill-opacity=".09"/></svg>') + '")'
      : WP(p[2]);
    return pat + ' repeat,' + p[1];
  }
  function applyBg() { if (S && S.box) { S.box.style.background = bgCss(); } }
  function WP(col) {
    col = col || C.pat;
    var g = '<g fill="none" stroke="' + col + '" stroke-opacity="' + C.patO + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="14" cy="16" r="7"/><circle cx="14" cy="16" r="3"/><rect x="44" y="8" width="16" height="16"/><path d="M44 16h16M52 8v16"/>' +
      '<path d="M78 22l4-7 4 7 4-7 4 7v5H78z"/><path d="M8 50l6 4-6 4z"/><circle cx="40" cy="48" r="6"/><circle cx="40" cy="48" r="2" fill="' + col + '"/>' +
      '<path d="M66 44q6-8 12 0t12 0"/><path d="M96 46l3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z"/><path d="M18 80h12M24 74v12"/><rect x="48" y="74" width="12" height="12" rx="2"/>' +
      '<circle cx="84" cy="80" r="7"/><path d="M80 80h8"/><path d="M100 96l8 8M108 96l-8 8"/><path d="M12 104q8-6 16 0"/><circle cx="56" cy="104" r="3"/><path d="M70 100l10 0l-5 9z"/></g>';
    return 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="116" height="116">' + g + '</svg>') + '")';
  }
  var OWNRE = /(?:https?:\/\/)?(?:www\.)?(?:shashkapro\.uz(?![\w-]|\.\w)|t\.me\/(?:DraughtsPRObot|Draughts_uz)(?![\w-]))(?:[\/?#][^\s]*)?/gi;
  var ICO = {"search": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"M20 20l-3.5-3.5\"/></svg>", "dots": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><circle cx=\"12\" cy=\"5\" r=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/><circle cx=\"12\" cy=\"19\" r=\"2\"/></svg>", "bell": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 16V11a6 6 0 0 1 12 0v5l2 2H4z\"/><path d=\"M10 20a2 2 0 0 0 4 0\"/></svg>", "bellOff": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l2 2H8\"/><path d=\"M10 20a2 2 0 0 0 4 0M3 3l18 18\"/></svg>", "moon": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z\"/></svg>", "sun": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5\"/></svg>", "gear": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1\"/></svg>", "help": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 5h16v11H9l-5 4z\"/></svg>", "back": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M19 12H5M11 6l-6 6 6 6\"/></svg>"};
  var LOGO = '<img src="/app/icon-512.png" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block">';
  function logo() { return S && S.photo ? '<img src="/api/pchat/img?id=' + encodeURIComponent(S.photo) + '" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block">' : LOGO; }
  var CK = 'pcCache2';   // oxirgi xabarlar telefonda: chat darhol ochiladi
  var S = null, S_cb = {};   // ochiq oyna holati; javob kutayotgan sahifalar

  function el(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  function send(m) { if (window.lbSend) window.lbSend(m); }
  function p2(x) { return (x < 10 ? '0' : '') + x; }
  function tm(t) { var d = new Date(t), n = new Date(); var hm = p2(d.getHours()) + ':' + p2(d.getMinutes()); return d.toDateString() === n.toDateString() ? hm : p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + ' ' + hm; }
  function ago(t) { if (!t) return ''; var s = (Date.now() - t) / 1000; return s < 3600 ? Math.max(1, Math.round(s / 60)) + ' daqiqa oldin' : s < 86400 ? Math.round(s / 3600) + ' soat oldin' : Math.round(s / 86400) + ' kun oldin'; }
  function seen(id) { try { if (id) localStorage.setItem('pcSeen', String(id)); } catch (e) {} }
  window.pcSeenId = function () { try { return Number(localStorage.getItem('pcSeen')) || 0; } catch (e) { return 0; } };

  function avatar(uid, name, has, size) {
    var h = 0, k = String(uid || name || ''); for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0;
    var a = el('span', 'position:relative;flex:none;width:' + size + 'px;height:' + size + 'px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:' + Math.round(size * 0.42) + 'px;color:#fff;background:' + AVC[Math.abs(h) % AVC.length],
      (String(name || '?').replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || '?').toUpperCase());
    if (uid) { var im = el('img', 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover'); im.alt = ''; im.loading = 'lazy'; im.src = has ? '/api/av/' + encodeURIComponent(uid) : '/api/pchat/tgav?u=' + encodeURIComponent(uid); im.onerror = function () { im.remove(); }; a.appendChild(im); }
    return a;
  }
  function nameColor(k) { var h = 0; k = String(k || ''); for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return NC[Math.abs(h) % NC.length]; }
  function pill(t) { return el('span', 'flex:none;margin-left:auto;font-size:12px;font-weight:500;white-space:nowrap;padding:1px 8px;border-radius:10px;background:' + C.acc + '1f;color:' + C.acc, t); }
  function badge(role, pr, tl, own) {
    if (tl && (role === 'admin' || role === 'mod')) return pill(tl);
    if (own) return pill('Ega');
    if (role === 'bot') return pill('Bot');
    if (role === 'admin') return pill('Admin');
    if (role === 'mod') return pill('Moderator');
    if (pr) return el('span', 'flex:none;font-size:9px;font-weight:700;padding:0 4px;border-radius:4px;background:' + C.gold + ';color:#2a1e00', 'Premium');
    return null;
  }
  function textNode(x) {
    var d = el('div', 'white-space:pre-wrap;overflow-wrap:anywhere');
    String(x || '').split(OWNRE).forEach(function (seg, i, arr) {
      seg.split(/(@[\p{L}\p{N}_.]{2,32})/u).forEach(function (p) { d.appendChild(p.charAt(0) === '@' ? el('span', 'color:' + C.acc + ';font-weight:600', p) : document.createTextNode(p)); });
      var lk = links(x)[i]; if (lk && i < arr.length - 1) { var a = el('span', 'color:' + C.link + ';text-decoration:underline;cursor:pointer', lk); a.onclick = function (e) { e.stopPropagation(); openOwn(lk); }; d.appendChild(a); }
    });
    return d;
  }
  function links(x) { return String(x || '').match(OWNRE) || []; }
  function fullUrl(u) { return /^https?:/i.test(u) ? u : 'https://' + u; }
  function startOf(u) { try { var q = new URL(fullUrl(u)); return q.searchParams.get('startapp') || q.searchParams.get('tgWebAppStartParam') || ''; } catch (e) { return ''; } }
  // havola turi: karta sarlavhasi va tugmasi
  function kindOf(u) {
    var sp = startOf(u), q = null; try { q = new URL(fullUrl(u)); } catch (e) {}
    if (/t\.me\/Draughts_uz/i.test(u)) return ['Kanal', 'Draughts_uz', 'Ochish'];
    if (sp === 'igr') return ['Instagram', 'Instagram videolari', 'Men ham olaman'];
    if (/^lbt_/.test(sp) || (q && q.searchParams.get('t'))) return ['Turnir', 'ShashkaPRO turniri', 'Qatnashish'];
    if (/^klub_/.test(sp)) return ['Jamoa', 'ShashkaPRO jamoasi', 'Ochish'];
    if (/^lbs_/.test(sp) || (q && q.searchParams.get('s'))) return ['Master-klass', 'Seans o‘yini', 'Ochish'];
    if (/^(rp_|wg_)/.test(sp) || (q && q.searchParams.get('room')) || (sp && sp !== 'igr' && !/^(ref_|pz_|pzt_|pb_|mm_|ug_|du_|i100_|shop_|prem|pf_|lbf_)/.test(sp))) return ['Partiya', 'O‘yinni ko‘rish', 'Ko‘rish'];
    if (/^(pz_|pzt_)/.test(sp)) return ['Masala', 'Shashka masalasi', 'Yechish'];
    if (/^(pb_|mm_|ug_|du_|i100_|lbf_)/.test(sp)) return ['O‘yin taklifi', 'Do‘st bilan o‘yin', 'Qo‘shilish'];
    return ['ShashkaPRO', 'shashkapro.uz', 'Ochish'];
  }
  function openOwn(u) {
    var sp = startOf(u), h = location.hash || '';
    try {
      if (/t\.me\/Draughts_uz/i.test(u) || (/t\.me\//i.test(u) && !sp)) { var tg = window.Telegram && window.Telegram.WebApp; if (tg && tg.openTelegramLink) tg.openTelegramLink(fullUrl(u)); else window.open(fullUrl(u), '_blank'); return; }
      if (sp === 'igr' && window.spIgOpen) { close(); window.spIgOpen(); return; }
      if (sp) { location.href = '/?tgWebAppStartParam=' + encodeURIComponent(sp) + h; return; }
      var q = new URL(fullUrl(u)); location.href = q.pathname + q.search + h;
    } catch (e) {}
  }
  // ↪ Telegramga ulashish: xabar matni + chat havolasi
  function share(m) {
    var app = window.TG_APP_LINK || 'https://t.me/DraughtsPRObot/play', lk = links(m.x)[0];
    var url = lk ? fullUrl(lk) : app + '?startapp=pchat', txt = (m.role === 'bot' ? '' : m.n + ': ') + String(m.x || '').replace(OWNRE, '').trim();
    var sh = 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(txt.slice(0, 300));
    var tg = window.Telegram && window.Telegram.WebApp; if (tg && tg.openTelegramLink) tg.openTelegramLink(sh); else window.open(sh, '_blank');
  }
  function linkCard(u, mine) {
    var k = kindOf(u), c = el('div', 'display:flex;align-items:center;gap:8px;margin-top:6px;padding:6px 8px;border-radius:10px;border-left:3px solid ' + C.acc + ';background:' + (mine ? '#3aa46a1a' : '#0000000a') + ';cursor:pointer');
    c.innerHTML = '<svg aria-hidden="true" width="34" height="34" viewBox="0 0 8 8" style="flex:none;border-radius:4px"><rect width="8" height="8" fill="#e8c46a"/><path fill="#6b4420" d="M1 0h1v1H1zM3 0h1v1H3zM5 0h1v1H5zM7 0h1v1H7zM0 1h1v1H0zM2 1h1v1H2zM4 1h1v1H4zM6 1h1v1H6zM1 2h1v1H1zM3 2h1v1H3zM5 2h1v1H5zM7 2h1v1H7zM0 3h1v1H0zM2 3h1v1H2zM4 3h1v1H4zM6 3h1v1H6zM1 4h1v1H1zM3 4h1v1H3zM5 4h1v1H5zM7 4h1v1H7zM0 5h1v1H0zM2 5h1v1H2zM4 5h1v1H4zM6 5h1v1H6zM1 6h1v1H1zM3 6h1v1H3zM5 6h1v1H5zM7 6h1v1H7zM0 7h1v1H0zM2 7h1v1H2zM4 7h1v1H4zM6 7h1v1H6z"/><circle cx="1.5" cy="6.5" r=".4" fill="#fff"/><circle cx="6.5" cy="1.5" r=".4" fill="#111"/></svg>';
    var t = el('div', 'flex:1;min-width:0;display:flex;flex-direction:column'); t.appendChild(el('b', 'font-size:12px;color:' + C.acc, k[0])); t.appendChild(el('span', 'font-size:12px;color:' + C.mut + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis', k[1]));
    var b = el('button', 'flex:none;border:0;border-radius:10px;padding:6px 10px;font:inherit;font-size:12px;font-weight:700;color:' + C.on + ';cursor:pointer;background:' + C.me, k[2]);
    c.append(t, b); c.onclick = function (e) { e.stopPropagation(); openOwn(u); };
    return c;
  }

  // ===== asosiy oyna
  window.spPChat = function (opt) {
    opt = opt || {}; applyTheme();
    var old = document.getElementById('spPcOv'); if (old) old.remove();
    var ov = el('div', 'position:fixed;inset:0;z-index:2147482600;background:' + C.bg + ';display:flex;align-items:stretch;justify-content:center'); ov.id = 'spPcOv';
    var box = el('div', 'position:relative;width:100%;max-width:560px;height:100%;display:flex;flex-direction:column;overflow:hidden;background:' + WP() + ' repeat,' + C.grad + ';color:' + C.tx + ';box-sizing:border-box;font-family:system-ui,sans-serif;padding-bottom:env(safe-area-inset-bottom,0px)');
    ov.appendChild(box); document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov) close(); };
    S = { bg: (loadCache() || {}).bg || null, ov: ov, box: box, msgs: [], my: {}, me: null, reply: null, end: false, more: false, typingT: 0, lastTyping: 0, newBelow: 0, live: false, tap: null, pv: {}, img: null, prevSeen: window.pcSeenId ? window.pcSeenId() : 0, unreadDone: false };
    applyBg();

    // sarlavha
    var IB = 'flex:none;width:34px;height:34px;border:0;border-radius:50%;background:none;color:' + C.tx + ';font-size:17px;cursor:pointer;padding:0';
    var GL = 'background:' + C.glass + ';-webkit-backdrop-filter:blur(14px) saturate(1.4);backdrop-filter:blur(14px) saturate(1.4)';
    S.top = el('div', 'position:absolute;left:0;right:0;top:0;z-index:3;display:flex;flex-direction:column;gap:6px;padding:8px;pointer-events:none'); box.appendChild(S.top);
    var CAP = GL + ';border-radius:22px;box-shadow:0 1px 4px #0000001f;pointer-events:auto';
    var hd = el('div', 'display:flex;align-items:center;gap:6px;flex:none');
    var hb = el('button', 'flex:1;display:flex;flex-direction:column;align-items:flex-start;border:0;background:none;color:' + C.tx + ';padding:0;text-align:left;cursor:pointer;min-width:0');
    hb.appendChild(el('b', 'font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%', 'Umumiy chat'));
    S.sub = el('span', 'font-size:12px;color:' + C.mut + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%', ''); hb.appendChild(S.sub);
    hb.onclick = function () { openInfo(); };
    S.muteB = el('button', IB, '🔔'); S.muteB.setAttribute('aria-label', 'Ovozsiz rejim');
    S.muteB.onclick = function () { send({ type: 'pcMute', on: !(S.me && S.me.quiet) }); };
    S.admB = el('button', IB + ';display:none', '⚙'); S.admB.setAttribute('aria-label', 'Chat sozlamalari');
    S.admB.onclick = function () { openAdmin(); };
    var xb = el('button', IB, '✕'); xb.setAttribute('aria-label', 'Yopish'); xb.onclick = close;
    // admin: «Yordam xabarlari» — foydalanuvchilarning alohida yozishmalari; oddiy foydalanuvchi: «Adminga yozish»
    var supAdm = !!(window.__isAdmin || (window.hzIsAdmin && window.hzIsAdmin()) || window.pcSupAdm != null);
    var t2 = el('button', 'flex:none;border:0;border-radius:14px;padding:5px 10px;margin:0 2px;font:inherit;font-size:12px;white-space:nowrap;cursor:pointer;color:' + C.tx + ';background:' + C.soft,
      'Yordam (' + (supAdm ? window.pcSupAdm : window.pcSupN) + ')');
    S.supOpen = t2.onclick = null;
    S.supAdm = supAdm; S.supOpen = t2.onclick = function () { close(); if (window.spLoadSup) window.spLoadSup(function () { if (supAdm && window.spSupportAdmin) window.spSupportAdmin(); else window.spSupport(); }); };
    S.findB = el('button', IB + ';color:' + C.mut); S.findB.innerHTML = ICO.search; S.findB.setAttribute('aria-label', 'Qidiruv'); S.findB.onclick = function () { openSearch(); };
    var c1 = el('div', CAP + ';flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:4px 12px 4px 4px;height:44px;box-sizing:border-box');
    var c0 = el('div', CAP + ';flex:none;width:44px;height:44px;border:0;padding:0;display:flex;align-items:center;justify-content:center;color:' + C.tx + ';cursor:pointer'); c0.innerHTML = ICO.back; c0.setAttribute('role', 'button'); c0.setAttribute('aria-label', 'Orqaga'); c0.onclick = close;
    var ga = el('span', 'flex:none;width:36px;height:36px;cursor:pointer'); S.ga = ga; ga.innerHTML = logo();
    ga.onclick = function () { openInfo(); }; c1.append(ga, hb);
    var c2 = el('div', CAP + ';flex:none;display:flex;align-items:center;padding:0 4px;height:44px;box-sizing:border-box');
    var menuB = el('button', IB + ';color:' + C.mut); menuB.innerHTML = ICO.dots; menuB.setAttribute('aria-label', 'Menyu');
    var nSup = (supAdm ? window.pcSupAdm : window.pcSupN) || 0;
    if (nSup) menuB.appendChild(el('span', 'position:absolute;margin:-18px 0 0 18px;min-width:16px;height:16px;border-radius:8px;background:' + C.red + ';color:#fff;font-size:10px;line-height:16px;font-weight:700', String(nSup)));
    menuB.onclick = function () {
      var me = S.me || {};
      popMenu(menuB, [
        { t: 'Guruh ma’lumoti', f: function () { openInfo(); } },
        me.guest ? null : { t: me.quiet ? 'Bildirishnomalarni yoqish' : 'Bildirishnomalarni o‘chirish', f: function () { send({ type: 'pcMute', on: !me.quiet }); } },
        me.role ? { t: 'Chat sozlamalari', f: function () { openAdmin(); } } : null,
        { t: dark() ? 'Kunduzgi rejim' : 'Tungi rejim', f: function () { try { localStorage.setItem('pcTheme', dark() ? 'light' : 'dark'); } catch (e) {} close(); window.spPChat(); } },
        S.supOpen ? { t: (S.supAdm ? 'Yordam xabarlari' : 'Adminga yozish') + (nSup ? ' (' + nSup + ')' : ''), f: S.supOpen } : null
      ], true, null);
    };
    c2.append(S.findB, menuB);
    hd.append(c0, c1, c2); S.top.appendChild(hd);

    S.pin = el('div', 'display:none;align-items:center;gap:8px;padding:6px 8px;' + CAP + ';border-radius:18px;color:' + C.tx + ';font-size:13px;cursor:pointer;flex:none'); S.pin.setAttribute('role', 'button');
    S.pinI = 0; S.pin.onclick = function (e) { if (e.target.closest && e.target.closest('[data-pl]')) return; var p = S.pins || []; if (!p.length) return; jump(p[S.pinI % p.length].id); S.pinI++; drawPins(); };
    S.top.appendChild(S.pin);

    S.list = el('div', 'flex:1;overflow-y:auto;padding:4px 8px 10px;display:flex;flex-direction:column');
    S.list.onscroll = function () {
      if (S.list.scrollTop < 60 && !S.end && !S.more && S.msgs.length) { S.more = true; send({ type: 'pcMore', before: S.msgs[0].id }); }
      if (atBottom()) { S.newBelow = 0; drawDown(); }
    };
    box.appendChild(S.list);
    var pad = function () { if (!S || !S.top) return; var h = S.top.offsetHeight; S.list.style.paddingTop = (h + 4) + 'px'; var mk = 'linear-gradient(to bottom,transparent ' + Math.max(0, h - 36) + 'px,#000 ' + (h + 8) + 'px)'; S.list.style.webkitMaskImage = mk; S.list.style.maskImage = mk; };
    try { new ResizeObserver(pad).observe(S.top); } catch (e) {} setTimeout(pad, 0);
    S.down = el('button', 'display:none;position:absolute;right:12px;bottom:84px;width:42px;height:42px;border:0;border-radius:50%;padding:0;font-size:18px;color:' + C.tx + ';cursor:pointer;background:#fffffff0;box-shadow:0 1px 6px #0003');
    S.down.onclick = function () { S.list.scrollTop = S.list.scrollHeight; S.newBelow = 0; drawDown(); };
    box.appendChild(S.down);

    // yozish joyi
    S.rep = el('div', 'display:none;margin:0 12px;padding:6px 10px;border-radius:10px 10px 0 0;background:' + C.them + ';font-size:12px;align-items:center;gap:8px;flex:none');
    S.repT = el('span', 'flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'); var rx = el('button', 'border:0;background:none;color:' + C.tx + ';font-size:14px;cursor:pointer', '✕');
    rx.setAttribute('aria-label', 'Bekor qilish'); rx.onclick = function () { if (S.edit) setEdit(null); else setReply(null); };
    S.rep.append(S.repT, rx); box.appendChild(S.rep);
    S.wall = el('div', 'display:none;margin:0 12px 8px;padding:10px 12px;border-radius:12px;border:1px solid ' + C.gold + ';background:#fff4d6;flex-direction:column;gap:8px;flex:none');
    S.wallT = el('span', 'font-size:13px;color:#7a5200'); var pb = el('button', BTN + 'background:' + C.gold + ';color:#2a1e00;font-weight:700', 'Premium olish');
    pb.onclick = function () { close(); if (window.premOpen) window.premOpen(); };
    S.wall.append(S.wallT, pb); box.appendChild(S.wall);
    S.row = el('div', 'display:flex;gap:6px;align-items:flex-end;padding:6px 8px 2px;flex:none');
    S.inp = el('textarea', 'flex:1;resize:none;height:40px;max-height:110px;border:0;outline:none;background:transparent;color:' + C.tx + ';border-radius:20px;padding:10px 6px;font:inherit;font-size:14px;box-sizing:border-box');
    S.inp.placeholder = 'Xabar'; S.inp.maxLength = 1000;
    S.inp.oninput = function () { S.err.textContent = ''; mention(); S.inp.style.height = '40px'; S.inp.style.height = Math.min(110, S.inp.scrollHeight) + 'px'; if (Date.now() - S.lastTyping > 2500 && S.inp.value.trim()) { S.lastTyping = Date.now(); send({ type: 'pcTyping' }); } };
    S.sendB = el('button', 'flex:none;width:44px;height:44px;border:0;border-radius:50%;padding:0;font-size:17px;color:' + C.on + ';cursor:pointer;background:' + C.me, '➤'); S.sendB.setAttribute('aria-label', 'Yuborish');
    S.sendB.onclick = doSend; S.icT = setInterval(sendIcon, 200);
    S.mnt = el('div', 'display:none;flex-direction:column;max-height:200px;overflow-y:auto;margin:0 8px;background:' + C.card + ';border-radius:12px 12px 0 0;border:1px solid ' + C.line + ';flex:none');
    box.appendChild(S.mnt);
    S.file = el('input'); S.file.type = 'file'; S.file.accept = 'image/*'; S.file.style.display = 'none';
    S.file.onchange = function () { var f = S.file.files && S.file.files[0]; S.file.value = ''; if (f) pickImg(f); };
    S.attB = el('button', 'flex:none;width:40px;height:40px;border:0;border-radius:50%;padding:0;color:' + C.tx + ';cursor:pointer;background:none;display:flex;align-items:center;justify-content:center');
    S.attB.innerHTML = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5"/></svg>';
    S.attB.setAttribute('aria-label', 'Rasm yuborish'); S.attB.onclick = function () { S.file.click(); };
    S.cap = el('div', GL + ';flex:1;min-width:0;display:flex;align-items:flex-end;gap:2px;padding:2px 4px;border-radius:23px;box-shadow:0 1px 4px #0000001f');
    S.cap.append(S.attB, S.inp); S.row.append(S.cap, S.sendB, S.file); box.appendChild(S.row);
    var foot = el('div', 'display:flex;justify-content:space-between;gap:8px;padding:2px 12px 6px;font-size:12px;flex:none');
    S.left = el('span', 'color:' + C.mut); S.err = el('span', 'color:' + C.err + ';text-align:right');
    foot.append(S.left, S.err); box.appendChild(foot);

    var cc = loadCache();
    if (cc && !opt.at) { S.msgs = cc.msgs || []; S.my = cc.my || {}; S.me = cc.me || null; S.pins = cc.pins || []; S.online = cc.online; drawMe(); drawPins(); subDefault(); render(); }
    S.slowT = setTimeout(function () { if (S && !S.live) drawSub('Ulanmoqda…'); }, 2000);   // faqat uzoq kutilganda
    S.at = Number(opt.at) || 0; send(S.at ? { type: 'pcOpen', at: S.at } : { type: 'pcOpen' });
  };
  function loadCache() { try { var c = JSON.parse(localStorage.getItem(CK) || 'null'); return c && Array.isArray(c.msgs) && c.msgs.length ? c : null; } catch (e) { return null; } }
  function saveCache() {
    if (!S || !S.live || S.notTail) return; clearTimeout(S.cacheT);
    S.cacheT = setTimeout(function () {
      if (!S) return; var l = S.msgs.slice(-50), my = {}; l.forEach(function (m) { if (S.my[m.id]) my[m.id] = S.my[m.id]; });
      try { localStorage.setItem(CK, JSON.stringify({ msgs: l, my: my, me: S.me, pins: S.pins, online: S.online, bg: S.bg })); } catch (e) {}
    }, 800);
  }
  function seenSrv(id) { if (!S || (S.me && S.me.guest)) return; S.seenId = id; if (S.seenT) return; S.seenT = setTimeout(function () { if (S) { S.seenT = 0; send({ type: 'pcSeen', id: S.seenId }); } }, 1500); }
  function close() { if (!S) return; recStop(false); auStop(); clearInterval(S.icT); clearInterval(S.slowI); send({ type: 'pcClose' }); clearTimeout(S.slowT); if (S.msgs.length) seen(S.msgs[S.msgs.length - 1].id); S.ov.remove(); S = null; if (window.pcBadge) window.pcBadge(); }
  window.pcReopen = function () { if (S && document.getElementById('spPcOv')) send({ type: 'pcOpen' }); };

  function atBottom() { return S.list.scrollHeight - S.list.scrollTop - S.list.clientHeight < 80; }
  function drawDown() {
    S.down.style.display = S.newBelow ? 'block' : 'none'; S.down.textContent = '↓';
    if (S.newBelow) S.down.appendChild(el('span', 'position:absolute;top:-6px;right:-2px;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;background:' + C.me + ';font-size:11px;font-weight:700;line-height:18px', String(S.newBelow)));
  }
  function setReply(m) {
    if (m && S.edit) { S.edit = null; S.inp.value = ''; }
    S.reply = m; S.rep.style.display = m ? 'flex' : 'none';
    if (m) { S.repT.textContent = 'Javob: ' + m.n + ' — ' + String(m.x || '').slice(0, 60); S.inp.focus(); }
    else if (!S.edit) S.rep.style.display = 'none';
  }
  function setEdit(m) {
    S.reply = null; S.edit = m; S.rep.style.display = m ? 'flex' : 'none';
    if (m) { S.repT.textContent = 'Tahrirlash: ' + String(m.x || '').slice(0, 60); S.inp.value = m.x || ''; S.inp.oninput(); S.inp.focus(); }
    else { S.inp.value = ''; S.inp.style.height = '40px'; }
  }
  // ⬆ rasm va ovoz HTTP orqali yuklanadi (WebSocket 64 KB dan kattasini olmaydi), keyin xabar yuboriladi
  function sendBig(m) {
    var d = m.img || m.aud; if (!d) return send(m);
    var me0 = S, tg = window.Telegram && window.Telegram.WebApp; S.sendB.disabled = true; S.left.textContent = 'Yuborilmoqda…';
    fetch('/api/pchat/up', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-init-data': (tg && tg.initData) || '' }, body: JSON.stringify({ d: d }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j.id) throw Error(j.error || 'Yuborilmadi'); delete m.img; delete m.aud; m.up = j.id; send(m); if (S === me0) { if (m.type !== 'pcSend') S.sendB.disabled = false; drawMe(); } })
      .catch(function (e) { if (S !== me0) return; S.sendB.disabled = false; drawMe(); S.err.textContent = (e && e.message && !/fetch|JSON/i.test(e.message)) ? e.message : 'Internet uzildi, qayta yuboring'; });
  }
  // 🎤 yozib olish: mikrofon bosiladi → vaqt yuradi → yuborish yoki bekor qilish; 60 soniyada o'zi to'xtab yuboriladi
  function canRec() { return !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function sendIcon() { if (!S) return; var mic = canRec() && !S.rec && !S.edit && !S.img && !S.inp.value.trim() && !(S.me && !S.me.role && S.me.perm && S.me.perm.aud === false); if (S.mic === mic) return; S.mic = mic; S.sendB.innerHTML = mic ? '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="display:block;margin:auto"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>' : '➤'; S.sendB.setAttribute('aria-label', mic ? 'Ovozli xabar' : 'Yuborish'); }
  function recStart() {
    var me0 = S; S.err.textContent = ''; auStop();
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (st) {
      if (S !== me0 || S.rec) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
      var ty = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].filter(function (t) { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } })[0], mr = new MediaRecorder(st, Object.assign({ audioBitsPerSecond: 32000 }, ty ? { mimeType: ty } : {})), ch = [], R = S.rec = { mr: mr, t: Date.now(), ok: false };
      R.bar = el('div', 'flex:1;min-width:0;display:flex;align-items:center;gap:10px;height:44px;padding:0 6px 0 14px;border-radius:23px;box-sizing:border-box;background:' + C.them + ';color:' + C.tx); var tE = el('b', 'flex:1;font-size:15px', '0:00'), x = el('button', 'border:0;background:none;color:' + C.red + ';font:inherit;font-size:14px;font-weight:600;min-height:40px;padding:0 10px;cursor:pointer', 'Bekor qilish');
      R.bar.append(el('span', 'width:10px;height:10px;border-radius:50%;background:' + C.red), tE, x); x.onclick = function () { recStop(false); }; S.cap.style.display = 'none'; S.row.insertBefore(R.bar, S.sendB); sendIcon();
      R.iv = setInterval(function () { var s = (Date.now() - R.t) / 1000; tE.textContent = sec(s) + ' / 1:00'; if (s >= 60) recStop(true); }, 250);
      mr.ondataavailable = function (e) { if (e.data && e.data.size) ch.push(e.data); };
      mr.onstop = function () {
        st.getTracks().forEach(function (t) { t.stop(); }); if (S !== me0 || !R.ok || !ch.length) return; if (R.sec < 1) { S.err.textContent = 'Juda qisqa, biroz uzunroq gapiring'; return; }
        var fr = new FileReader(); fr.onload = function () { sendBig({ type: 'pcSend', x: '', aud: String(fr.result), sec: R.sec, rp: S.reply ? S.reply.id : undefined }); }; fr.readAsDataURL(new Blob(ch, { type: (mr.mimeType || ty || 'audio/webm').split(';')[0] }));
      };
      mr.start(1000);
    }).catch(function () { if (S === me0) S.err.textContent = 'Mikrofonga ruxsat berilmadi. Telefon sozlamalarida Telegram uchun mikrofonni yoqing.'; });
  }
  function recStop(ok) { var R = S && S.rec; if (!R) return; clearInterval(R.iv); R.ok = ok; R.sec = Math.round((Date.now() - R.t) / 1000); S.rec = null; R.bar.remove(); S.cap.style.display = 'flex'; try { R.mr.stop(); } catch (e) {} sendIcon(); }
  function doSend() {
    if (S.rec) return recStop(true);
    if (S.mic) return recStart();
    var v = S.inp.value.trim(); if (!v && !S.img) { S.err.textContent = 'Avval xabar yozing'; return; }
    S.sendB.disabled = true; hideMention();
    if (S.edit) { send({ type: 'pcEdit', id: S.edit.id, x: v }); return; }
    sendBig({ type: 'pcSend', x: v, rp: S.reply ? S.reply.id : undefined, img: S.img || undefined });
    S.pendingText = v;
  }
  // @ yozilganda: chatda yozganlar ichidan ism tanlash (server shu ism bilan bildirishnoma yuboradi)
  function hideMention() { if (S && S.mnt) S.mnt.style.display = 'none'; }
  function mention() {
    var v = S.inp.value, cur = S.inp.selectionStart == null ? v.length : S.inp.selectionStart, mm = /(^|\s)@([\p{L}\p{N}_.]{0,32})$/u.exec(v.slice(0, cur));
    if (!mm) return hideMention();
    var q = mm[2].toLowerCase(), seenN = {}, list = [];
    for (var i = S.msgs.length - 1; i >= 0 && list.length < 6; i--) {
      var x = S.msgs[i]; if (x.s || !x.u || !x.n || (S.me && x.u === S.me.uid)) continue;
      var k = String(x.n).replace(/\s+/g, ''); if (!k || seenN[k.toLowerCase()] || k.toLowerCase().indexOf(q) !== 0) continue;
      seenN[k.toLowerCase()] = 1; list.push(x);
    }
    if (!list.length) return hideMention();
    S.mnt.textContent = ''; S.mnt.style.display = 'flex';
    list.forEach(function (x) {
      var r = el('button', 'display:flex;align-items:center;gap:10px;padding:8px 12px;border:0;background:none;color:' + C.tx + ';font:inherit;font-size:14px;text-align:left;cursor:pointer');
      r.append(avatar(x.u, x.n, x.av, 28), el('span', 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis', x.n));
      r.onclick = function () {
        var nm = '@' + String(x.n).replace(/\s+/g, '') + ' ', a = v.slice(0, cur).replace(/@[\p{L}\p{N}_.]{0,32}$/u, nm);
        S.inp.value = a + v.slice(cur); hideMention(); S.inp.focus(); try { S.inp.setSelectionRange(a.length, a.length); } catch (e) {}
      };
      S.mnt.appendChild(r);
    });
  }
  function slowDown(sec) {
    S.slowEnd = Date.now() + sec * 1000; clearInterval(S.slowI);
    var me0 = S, tick = function () { if (!S || S !== me0) return clearInterval(me0.slowI); var l = Math.ceil((S.slowEnd - Date.now()) / 1000); if (l <= 0) { clearInterval(S.slowI); S.sendB.disabled = false; drawMe(); return; } S.sendB.disabled = true; S.inp.placeholder = 'Sekin rejim: ' + l + ' s'; };
    tick(); S.slowI = setInterval(tick, 500);
  }
  function drawMe() {
    var me = S.me; if (!me) return;
    if (S.attB) S.attB.style.display = !me.role && me.perm && me.perm.img === false ? 'none' : 'flex';
    S.muteB.textContent = me.quiet ? '🔕' : '🔔';
    S.admB.style.display = me.role ? 'block' : 'none';
    var over = me.left === 0;
    S.wall.style.display = over ? 'flex' : 'none'; S.row.style.display = over || me.guest || me.muted ? 'none' : 'flex';
    S.wallT.textContent = 'Bugungi ' + me.limit + ' ta xabar tugadi. Premium bilan cheksiz yozing.';
    S.left.textContent = me.guest ? 'Yozish uchun Telegram orqali kiring' : me.muted ? 'Sizga chatda yozish vaqtincha taqiqlangan' : '';
    if (!(S.slowEnd > Date.now())) S.inp.placeholder = 'Xabar';
    if (!me.guest && !me.muted && !me.role && !me.pr && !over && me.left <= 3) S.left.textContent = 'Bugun yana ' + me.left + ' ta xabar yoza olasiz';
  }
  function drawSub(text) { if (S) S.sub.textContent = text; }
  function subDefault() { if (!S) return; drawSub(S.total ? S.total + ' ta a’zo' + (S.online ? ', ' + S.online + ' onlayn' : '') : S.online ? S.online + ' kishi onlayn' : 'A’zolarni ko‘rish'); }
  function drawPins() {
    var p = S.pins || []; S.pin.style.display = p.length ? 'block' : 'none'; if (!p.length) return;
    S.pin.style.display = 'flex';
    var x = p[S.pinI % p.length]; S.pin.textContent = '';
    S.pin.appendChild(el('span', 'flex:none;width:2px;align-self:stretch;background:' + C.acc));
    var pth = el('span', 'flex:none;width:34px;height:34px;border-radius:5px;overflow:hidden'); pth.innerHTML = x.img ? '<img src="/api/pchat/img?id=' + encodeURIComponent(x.img) + '" alt="" style="width:34px;height:34px;object-fit:cover;display:block">' : '<svg aria-hidden="true" width="34" height="34" viewBox="0 0 8 8"><rect width="8" height="8" fill="#e8c46a"/><path fill="#6b4420" d="M1 0h1v1H1zM3 0h1v1H3zM5 0h1v1H5zM7 0h1v1H7zM0 1h1v1H0zM2 1h1v1H2zM4 1h1v1H4zM6 1h1v1H6zM1 2h1v1H1zM3 2h1v1H3zM5 2h1v1H5zM7 2h1v1H7zM0 3h1v1H0zM2 3h1v1H2zM4 3h1v1H4zM6 3h1v1H6zM1 4h1v1H1zM3 4h1v1H3zM5 4h1v1H5zM7 4h1v1H7zM0 5h1v1H0zM2 5h1v1H2zM4 5h1v1H4zM6 5h1v1H6z"/></svg>';
    S.pin.appendChild(pth);
    var t = el('div', 'flex:1;min-width:0;display:flex;flex-direction:column');
    t.appendChild(el('b', 'font-size:12px;color:' + C.acc, 'Qadalgan xabar' + (p.length > 1 ? ' ' + (S.pinI % p.length + 1) + '/' + p.length : '')));
    t.appendChild(el('span', 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis', x.n + ': ' + (String(x.x || '').replace(OWNRE, '').trim() || kindOf(links(x.x)[0] || '')[0])));
    S.pin.appendChild(t);
    var lk = links(x.x)[0];
    if (lk) { var b = el('button', 'flex:none;border:0;border-radius:14px;padding:6px 12px;font:inherit;font-size:12px;font-weight:700;color:' + C.on + ';cursor:pointer;background:' + C.me, kindOf(lk)[2]); b.dataset.pl = 1; b.onclick = function () { openOwn(lk); }; S.pin.appendChild(b); }
  }
  function jump(id) { var n = S.list.querySelector('[data-id="' + id + '"]'); if (n) { n.scrollIntoView({ block: 'center' }); n.style.transition = 'background .6s'; n.style.background = '#ffffff1a'; setTimeout(function () { n.style.background = ''; }, 900); } }

  // ketma-ket bir odamning xabarlari (5 daqiqa ichida) — guruh: ism birinchisida, avatar oxirgisida
  function same(a, b) { return !!(a && b && !a.s && !b.s && a.u && a.u === b.u && Math.abs(b.t - a.t) < 5 * 60e3 && new Date(a.t).toDateString() === new Date(b.t).toDateString()); }
  function dayLabel(t) { var d = new Date(t), n = new Date(), y = new Date(Date.now() - 864e5); return d.toDateString() === n.toDateString() ? 'Bugun' : d.toDateString() === y.toDateString() ? 'Kecha' : p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '.' + d.getFullYear(); }
  function react(m, k) { if (!(S.me && S.me.guest)) send({ type: 'pcReact', id: m.id, k: k }); }
  // 🏆 turnir e'loni: bitta ixcham qator, ketma-ket kelganlari bitta kartaga yig'iladi
  function isAnn(m) { return !!(m && m.role === 'bot' && !m.del && (/^(t|pt|tv):/.test(m.a || '') || (!m.a && /startapp=(lbt_|pt_)/.test(m.x || '')))); }
  function annRow(m, prev, next, hid) {
    var f = !isAnn(prev), l = !isAnn(next), r = el('div', 'display:flex;align-items:center;gap:8px;align-self:stretch;margin:' + (f ? 8 : 0) + 'px 2px 0;padding:6px 8px 6px 10px;background:' + C.them + ';border-radius:' + (f ? '14px 14px ' : '0 0 ') + (l ? '14px 14px' : '0 0') + ';' + (l ? 'box-shadow:0 1px 1px #0000001a' : 'border-bottom:1px solid ' + C.line)); r.dataset.id = m.id; r.dataset.ann = 1;
    var lk = links(m.x)[0], x = String(m.x || '').replace(OWNRE, '').trim().replace(/^🏆\s*/, '').replace(/\s*(boshlandi)!.*$/, ''), id = (/lbt_([A-Za-z0-9]+)/.exec(m.x || '') || [])[1];
    var tt = id && window.__lb && window.__lb.S && (window.__lb.S.tournaments || []).filter(function (q) { return String(q.id) === id; })[0], over = m.w !== undefined || (tt ? tt.status === 'finished' : !!id && Date.now() - m.t > 3 * 3600e3), w = m.w || (tt && tt.status === 'finished' && ((tt.players || [])[0] || {}).name) || '';
    var t = el('div', 'flex:1;min-width:0'); t.appendChild(el('div', 'font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:' + C.tx, x));
    t.appendChild(el('div', 'font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:' + C.mut, tm(m.t).slice(-5) + ' · ' + (over ? (w ? 'G‘olib: ' + w : m.w === '' ? 'Bekor qilindi yoki o‘yinsiz tugadi' : 'Tugagan') : /^tv:/.test(m.a || '') ? 'Jonli efir' : 'Boshlandi'))); r.appendChild(t);
    if (lk) { var b = el('button', 'flex:none;border:0;border-radius:10px;padding:8px 12px;min-height:36px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;color:' + (over ? C.tx : C.on) + ';background:' + (over ? C.soft : C.me), over ? 'Natija' : /^tv:/.test(m.a || '') ? 'Ko‘rish' : 'Qatnashish'); b.onclick = function () { openOwn(lk); }; r.appendChild(b); }
    if (!hid) return r;
    var wr = el('div', 'display:flex;flex-direction:column;align-self:stretch'), mb = el('button', 'align-self:center;margin:8px 0 0;border:0;border-radius:12px;padding:6px 14px;min-height:32px;font:inherit;font-size:12px;cursor:pointer;color:#fff;background:rgba(0,0,0,.25)', 'Yana ' + hid + ' ta e’lon'); mb.onclick = function () { S.annAll = true; render('stay'); }; wr.append(mb, r); return wr;
  }
  // 🎤 ovozli xabar: bitta umumiy ijrochi, chat qayta chizilsa ham ovoz uzilmaydi
  var AU = null;
  function auUi() { if (!S || !AU) return; var n = S.list.querySelector('[data-au="' + AU.id + '"]'); if (!n) return; var d = AU.a.duration > 0 && isFinite(AU.a.duration) ? AU.a.duration : AU.s, c = AU.a.currentTime || 0; n.querySelector('button').textContent = AU.a.paused ? '▶' : '❚❚'; n.querySelector('i').style.width = Math.min(100, c / d * 100) + '%'; n.querySelector('span').textContent = sec(AU.a.paused && !c ? AU.s : c); }
  function sec(x) { x = Math.round(x); return Math.floor(x / 60) + ':' + p2(x % 60); }
  function auStop() { if (AU) { var a = AU; try { a.a.pause(); a.a.currentTime = 0; } catch (e) {} auUi(); AU = null; } }
  function auEl(m) {
    var r = el('div', 'display:flex;align-items:center;gap:10px;min-width:200px;padding:4px 0'); r.dataset.au = m.au.id;
    var b = el('button', 'flex:none;width:42px;height:42px;border:0;border-radius:50%;padding:0;font-size:15px;cursor:pointer;color:' + C.on + ';background:' + C.me, '▶'); b.setAttribute('aria-label', 'Ovozli xabarni eshitish');
    var g = el('div', 'flex:1;min-width:0'), bar = el('div', 'height:5px;border-radius:3px;background:#00000022;overflow:hidden;margin-bottom:5px'); bar.appendChild(el('i', 'display:block;height:5px;width:0;background:' + C.acc)); g.append(bar, el('span', 'font-size:12px;color:' + C.mut, sec(m.au.s)));
    b.onclick = function (e) {
      e.stopPropagation(); if (AU && AU.id === m.au.id) { if (AU.a.paused) AU.a.play(); else AU.a.pause(); return; } auStop();
      var a = new Audio('/api/pchat/aud?id=' + encodeURIComponent(m.au.id)); AU = { id: m.au.id, a: a, s: m.au.s }; a.ontimeupdate = a.onplay = a.onpause = auUi; a.onended = auStop; a.onerror = function () { if (S) S.err.textContent = 'Ovozni ochib bo‘lmadi'; auStop(); }; var p = a.play(); if (p && p.catch) p.catch(function () {});
    };
    r.append(b, g); if (AU && AU.id === m.au.id) setTimeout(auUi, 0); return r;
  }
  function bubble(m, prev, next) {
    if (m.s) {
      var sw = el('div', 'align-self:center;margin:6px 0;display:flex;flex-direction:column;align-items:center;gap:6px'); sw.dataset.id = m.id;
      sw.appendChild(el('div', 'font-size:11px;color:#ffffffcc;background:rgba(0,0,0,.2);padding:3px 10px;border-radius:10px', m.x));
      if (m.ju && S.me && !S.me.guest && !S.me.muted && m.ju !== S.me.uid && Date.now() - m.t < 864e5) {
        var hi = el('button', 'border:0;border-radius:14px;padding:6px 14px;font:inherit;font-size:12px;font-weight:700;color:' + C.on + ';cursor:pointer;background:' + C.me, 'Salom ayting 👋');
        hi.onclick = function () { hi.disabled = true; send({ type: 'pcSend', x: '@' + String(m.jn || '').replace(/\s+/g, '') + ' 👋' }); };
        sw.appendChild(hi);
      }
      return sw;
    }
    var mine = S.me && m.u && m.u === S.me.uid, first = !same(prev, m), last = !same(m, next);
    var w = el('div', 'display:flex;gap:6px;align-items:flex-end;border-radius:12px;margin-top:' + (first ? 8 : 2) + 'px;' + (mine ? 'justify-content:flex-end' : '')); w.dataset.id = m.id;
    if (!mine) {
      if (last && m.role === 'bot') { var ba = el('span', 'flex:none;width:34px;height:34px'); ba.innerHTML = LOGO; w.appendChild(ba); }
      else if (last) { var av = avatar(m.u, m.n, m.av, 34); av.style.cursor = 'pointer'; av.onclick = function () { if (m.u) openProfile(m.u); }; w.appendChild(av); }
      else w.appendChild(el('span', 'flex:none;width:34px'));
    }
    var r = '16px', tail = last ? '4px' : r;
    var b = el('div', 'box-shadow:0 1px 1px #0000001a;background:' + (mine ? C.mine : C.them) + ';padding:5px 9px 5px;border-radius:' + r + ' ' + r + ' ' + (mine ? tail + ' ' + r : r + ' ' + tail) + ';font-size:15.5px;line-height:1.35;cursor:pointer;min-width:0;max-width:78%;box-sizing:border-box;user-select:none;-webkit-user-select:none');
    if (!mine && first) {
      var h = el('div', 'display:flex;align-items:center;gap:6px;margin-bottom:1px;min-width:0');
      var nm = el('span', 'font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;color:' + nameColor(m.u || m.n), m.n); nm.onclick = function (e) { e.stopPropagation(); if (m.u) openProfile(m.u); };
      h.appendChild(nm); var bd = badge(m.role, m.pr, m.tl, m.own); if (bd) h.appendChild(bd); if (m.tl && m.pr) h.insertBefore(badge('', true), bd); b.appendChild(h);
    }
    var tmE = el('span', 'float:right;margin:5px 0 -3px 10px;font-size:11px;font-weight:400;color:' + (mine ? C.mineT : C.mut), (m.ed && !m.del ? 'tahrirlangan ' : '') + tm(m.t).slice(-5) + (mine && !m.del ? (m.id <= (S.rd || 0) ? ' ✓✓' : ' ✓') : ''));
    if (m.del) { var dl = el('div', 'font-style:italic;color:' + C.mut, 'Xabar o‘chirildi'); dl.appendChild(tmE); b.appendChild(dl); }
    else {
      if (m.rp) { var qc = nameColor(m.rp.n), q = el('div', 'font-size:13.5px;border-left:3px solid ' + qc + ';border-radius:6px;padding:4px 8px;margin:3px 0 5px;background:' + qc + '1a;color:' + C.tx + ';cursor:pointer;overflow:hidden;max-height:46px'); q.appendChild(el('b', 'display:block;font-size:13px;font-weight:500;color:' + qc, m.rp.n)); q.appendChild(document.createTextNode(m.rp.x)); q.onclick = function (e) { e.stopPropagation(); jump(m.rp.id); }; b.appendChild(q); }
      if (m.img) { var im = el('img', 'display:block;max-width:100%;max-height:320px;border-radius:12px;margin:2px 0 4px;cursor:zoom-in;background:#0003'); im.alt = 'Rasm'; im.loading = 'lazy'; im.src = '/api/pchat/img?id=' + encodeURIComponent(m.img); im.onclick = function (e) { e.stopPropagation(); imgView(im.src); }; b.appendChild(im); b.style.maxWidth = '78%'; }
      if (m.au) b.appendChild(auEl(m));
      var tx = textNode(m.au ? '' : m.role === 'bot' ? String(m.x || '').replace(OWNRE, '').trim() : m.x); tx.appendChild(tmE); if (m.poll) tx.style.fontWeight = '700'; b.appendChild(tx);
      if (m.poll) b.appendChild(pollEl(m, mine));
      var lk = links(m.x)[0]; if (lk && m.role !== 'bot') b.appendChild(linkCard(lk, mine));
      var rk = Object.keys(m.r || {}).filter(function (k) { return m.r[k] > 0; }).sort(function (a, b) { return m.r[b] - m.r[a]; });
      if (rk.length) {
        var rr = el('div', 'display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;clear:both');
        rk.forEach(function (k) {
          var on = S.my[m.id] === k, rb = el('button', 'border:0;border-radius:10px;padding:1px 7px;font-size:12px;cursor:pointer;color:' + C.tx + ';background:' + (on ? '#3aa46a40' : '#0000000f'), rxLabel(k) + ' ' + m.r[k]);
          rb.onclick = function (e) { e.stopPropagation(); react(m, k); }; rr.appendChild(rb);
        });
        b.appendChild(rr);
      }
    }
    // bir marta bosish — menyu, ikki marta — 👍
    b.onclick = function () {
      if (m.del || Date.now() - (S.noTap || 0) < 400) return;
      if (S.tap && S.tap.id === m.id) { clearTimeout(S.tap.t); S.tap = null; var me1 = S.me || {}; if (me1.role || (me1.rxMode !== 'off' && !(me1.perm && me1.perm.rx === false) && (me1.rxMode !== 'some' || (me1.rxSet || []).indexOf('t') >= 0))) react(m, 't'); return; }
      if (S.tap) clearTimeout(S.tap.t);
      S.tap = { id: m.id, t: setTimeout(function () { S.tap = null; if (S) actions(m, b); }, 260) };
    };
    w.appendChild(b);
    if (!m.del && !mine && (m.role === 'bot' || m.img || links(m.x).length)) {
      var fw = el('button', 'flex:none;align-self:center;width:30px;height:30px;border:0;border-radius:50%;padding:0;font-size:15px;color:#fff;cursor:pointer;background:rgba(0,0,0,.2)', '↪'); fw.setAttribute('aria-label', 'Ulashish');
      fw.onclick = function (e) { e.stopPropagation(); share(m); }; w.appendChild(fw);
    }
    if (!m.del && !(S.me && S.me.guest)) swipe(w, b, m);
    var blk = m.role === 'bot' && links(m.x)[0];
    if (blk) {
      var wrap = el('div', 'display:flex;flex-direction:column'); wrap.dataset.id = m.id; delete w.dataset.id; wrap.appendChild(w);
      var k = kindOf(blk), kb = el('button', 'margin:4px 0 0 40px;max-width:calc(78% - 40px);height:38px;border:0;border-radius:12px;font:inherit;font-size:14px;font-weight:700;color:#fff;cursor:pointer;background:rgba(58,164,106,.9)', k[0] === 'Partiya' ? 'Tomosha qilish' : k[2]);
      kb.onclick = function () { openOwn(blk); }; wrap.appendChild(kb);
      return wrap;
    }
    return w;
  }
  // 🖼 rasm: telefonda kichraytiriladi (≤1280 px, ~450 KB gacha), keyin xabar bilan yuboriladi
  function pickImg(f) { shrink(f, setImg); }
  function shrink(f, done) {
    if (!/^image\//.test(f.type)) { S.err.textContent = 'Faqat rasm yuborish mumkin'; return; }
    var rd = new FileReader(); rd.onload = function () {
      var im = new Image(); im.onload = function () {
        var tries = [[1280, 0.82], [1024, 0.75], [800, 0.7], [640, 0.6]], out = '';
        for (var i = 0; i < tries.length; i++) {
          var k = Math.min(1, tries[i][0] / Math.max(im.width, im.height)), cv = document.createElement('canvas');
          cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          out = cv.toDataURL('image/jpeg', tries[i][1]); if (out.length < 590000) break;
        }
        if (out.length >= 600000) { S.err.textContent = 'Rasm juda katta'; return; }
        done(out);
      };
      im.onerror = function () { S.err.textContent = 'Rasmni ochib bo‘lmadi'; }; im.src = rd.result;
    }; rd.readAsDataURL(f);
  }
  function setImg(d) {
    if (!S) return; S.img = d || null;
    if (!S.imgBar) { S.imgBar = el('div', 'display:none;align-items:center;gap:8px;margin:0 8px;padding:6px 10px;border-radius:10px 10px 0 0;background:' + C.them + ';font-size:12px;flex:none'); S.box.insertBefore(S.imgBar, S.row); }
    S.imgBar.textContent = ''; S.imgBar.style.display = d ? 'flex' : 'none'; if (!d) return;
    var th = el('img', 'width:44px;height:44px;object-fit:cover;border-radius:6px'); th.src = d; th.alt = '';
    var x = el('button', 'margin-left:auto;border:0;background:none;color:' + C.tx + ';font-size:14px;cursor:pointer', '✕'); x.setAttribute('aria-label', 'Rasmni olib tashlash'); x.onclick = function () { setImg(null); };
    S.imgBar.append(th, el('span', '', 'Rasm tanlandi — izoh yozishingiz mumkin'), x); S.inp.focus();
  }
  function imgView(src) {
    var o = el('div', 'position:absolute;inset:0;z-index:7;background:#000e;display:flex;align-items:center;justify-content:center;cursor:zoom-out');
    var im = el('img', 'max-width:100%;max-height:100%;object-fit:contain'); im.src = src; im.alt = ''; o.appendChild(im); o.onclick = function () { o.remove(); }; S.box.appendChild(o);
  }
  function pollEl(m, mine) {
    var tot = m.poll.o.reduce(function (a, x) { return a + x.n; }, 0), my = S.pv[m.id], w = el('div', 'display:flex;flex-direction:column;gap:6px;margin-top:6px;min-width:220px');
    w.appendChild(el('div', 'font-size:11px;color:' + C.mut, 'So‘rovnoma · ' + tot + ' ovoz'));
    m.poll.o.forEach(function (x, i) {
      var pc = tot ? Math.round(x.n * 100 / tot) : 0, b = el('button', 'position:relative;overflow:hidden;border:1px solid ' + (my === i ? C.acc : C.line) + ';border-radius:10px;padding:7px 10px;background:#00000008;color:' + C.tx + ';font:inherit;font-size:13px;text-align:left;cursor:pointer;display:flex;gap:8px');
      b.appendChild(el('span', 'position:absolute;left:0;top:0;bottom:0;width:' + pc + '%;background:' + (my === i ? '#3aa46a33' : '#0000000f')));
      b.appendChild(el('span', 'position:relative;flex:1;min-width:0;overflow-wrap:anywhere', (my === i ? '✓ ' : '') + x.t));
      b.appendChild(el('span', 'position:relative;flex:none;font-weight:700', pc + '%'));
      b.onclick = function (e) { e.stopPropagation(); send({ type: 'pcVote', id: m.id, i: i }); };
      w.appendChild(b);
    });
    return w;
  }
  // ↩ chapga surish — javob berish (Telegramdagidek)
  function swipe(w, b, m) {
    var x0 = 0, y0 = 0, dx = 0, on = false, ic = null;
    w.addEventListener('touchstart', function (e) { var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = 0; on = false; }, { passive: true });
    w.addEventListener('touchmove', function (e) {
      var t = e.touches[0], ddx = t.clientX - x0, ddy = t.clientY - y0;
      if (!on) { if (ddx < -12 && Math.abs(ddx) > Math.abs(ddy) * 1.5) on = true; else return; }
      dx = Math.max(-80, Math.min(0, ddx)); b.style.transform = 'translateX(' + dx + 'px)';
      if (!ic) { ic = el('span', 'position:absolute;right:6px;align-self:center;width:30px;height:30px;border-radius:50%;background:rgba(36,30,96,.95);display:flex;align-items:center;justify-content:center;font-size:15px', '↩'); w.style.position = 'relative'; w.appendChild(ic); }
      ic.style.opacity = Math.min(1, -dx / 60);
    }, { passive: true });
    w.addEventListener('touchend', function () {
      if (!on) return; b.style.transition = 'transform .15s'; b.style.transform = '';
      setTimeout(function () { b.style.transition = ''; }, 160); if (ic) { ic.remove(); ic = null; }
      if (dx <= -55) { if (S.tap) { clearTimeout(S.tap.t); S.tap = null; } S.noTap = Date.now(); setReply(m); }
      on = false;
    });
  }
  function render(keep) {
    var h0 = S.list.scrollHeight, t0 = S.list.scrollTop, bottom = atBottom();
    S.list.textContent = '';
    if (!S.msgs.length && S.live) S.list.appendChild(el('div', 'margin:auto;text-align:center;color:' + C.mut + ';font-size:14px;padding:20px', 'Hozircha xabar yo‘q. Birinchi bo‘lib yozing!'));
    var lastDay = '';
    var vis = S.msgs.filter(function (m) { return !m.del; }), cut = {};
    if (!S.annAll) for (var i0 = 0; i0 < vis.length; i0++) if (isAnn(vis[i0])) { var z = i0; while (isAnn(vis[z + 1])) z++; for (var q0 = i0; q0 <= z - 3; q0++) cut[vis[q0].id] = 1; if (z - 2 > i0) vis[z - 2].__hid = z - 2 - i0; i0 = z; }   // ketma-ket 3 tadan ko'pi yig'iladi
    vis = vis.filter(function (m) { return !cut[m.id]; });
    vis.forEach(function (m, i) {
      var dk = new Date(m.t).toDateString();
      if (dk !== lastDay) { lastDay = dk; var sep = el('div', 'align-self:center;margin:10px 0 2px;font-size:12px;color:#ffffffd9;background:rgba(0,0,0,.2);padding:2px 10px;border-radius:10px', dayLabel(m.t)); S.list.appendChild(sep); }
      if (!S.unreadDone && S.prevSeen && m.id > S.prevSeen && !m.s && !(S.me && m.u === S.me.uid) && !S.unreadEl) {
        S.unreadEl = el('div', 'align-self:stretch;text-align:center;margin:10px -8px 4px;padding:3px 0;font-size:12px;color:' + C.tx + ';background:rgba(255,255,255,.75)', 'Yangi xabarlar');
      }
      if (S.unreadEl && S.unreadEl.__id === undefined && m.id > S.prevSeen && !m.s && !(S.me && m.u === S.me.uid)) S.unreadEl.__id = m.id;
      if (S.unreadEl && S.unreadEl.__id === m.id) S.list.appendChild(S.unreadEl);
      S.list.appendChild(isAnn(m) ? annRow(m, vis[i - 1], vis[i + 1], S.annAll ? 0 : m.__hid) : bubble(m, vis[i - 1], vis[i + 1])); delete m.__hid;
    });
    if (keep === 'unread' && S.unreadEl && S.unreadEl.parentNode) { S.unreadEl.scrollIntoView({ block: 'start' }); S.list.scrollTop -= S.top ? S.top.offsetHeight : 0; }
    else if (keep === 'top') S.list.scrollTop = S.list.scrollHeight - h0 + t0;
    else if (keep === 'stay' && !bottom) S.list.scrollTop = t0;
    else S.list.scrollTop = S.list.scrollHeight;
    saveCache();
  }
  function replaceMsg(m) { for (var i = 0; i < S.msgs.length; i++) if (S.msgs[i].id === m.id) { S.msgs[i] = m; return true; } return false; }

  // ===== xabar menyusi
  function sheetMenu(title, items, topEl) {
    var o = el('div', 'position:absolute;inset:0;z-index:5;background:#0009;display:flex;align-items:flex-end'); o.dataset.sheet = 1;
    var bx = el('div', 'width:100%;background:' + C.card + ';border-radius:18px 18px 0 0;padding:10px 12px calc(12px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:6px;box-sizing:border-box');
    if (topEl) bx.appendChild(topEl);
    if (title) bx.appendChild(el('div', 'font-size:12px;color:' + C.mut + ';padding:2px 4px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', title));
    items.forEach(function (it) { if (!it) return; var b = el('button', BTN + 'text-align:left;background:' + C.soft + ';color:' + (it.red ? C.err : C.tx), it.t); b.onclick = function () { o.remove(); it.f(); }; bx.appendChild(b); });
    var c = el('button', BTN + 'text-align:left;background:none;color:' + C.mut, 'Bekor qilish'); c.onclick = function () { o.remove(); }; bx.appendChild(c);
    o.appendChild(bx); o.onclick = function (e) { if (e.target === o) o.remove(); }; S.box.appendChild(o); return o;
  }
  // xabar menyusi: Telegramdagidek xabar yonida ixcham — tepada reaksiyalar
  function popMenu(anchor, items, mine, rxRow) {
    var o = el('div', 'position:absolute;inset:0;z-index:5;background:#0000004d'); o.dataset.sheet = 1;
    var mb = el('div', 'position:absolute;width:230px;display:flex;flex-direction:column;gap:6px');
    if (rxRow) mb.appendChild(rxRow);
    var bx = el('div', 'background:' + C.card + ';border-radius:14px;overflow:hidden;box-shadow:0 6px 24px #0008;display:flex;flex-direction:column');
    items.forEach(function (it) { if (!it) return; var b = el('button', 'border:0;background:none;padding:11px 14px;font:inherit;font-size:14px;text-align:left;cursor:pointer;border-bottom:1px solid ' + C.line + ';color:' + (it.red ? C.err : C.tx), it.t); b.onclick = function () { o.remove(); it.f(); }; bx.appendChild(b); });
    if (bx.lastChild) bx.lastChild.style.borderBottom = '0';
    mb.appendChild(bx); o.appendChild(mb); o.onclick = function (e) { if (e.target === o) o.remove(); }; S.box.appendChild(o);
    var br = S.box.getBoundingClientRect(), r = anchor.getBoundingClientRect(), h = mb.offsetHeight;
    var top = r.bottom - br.top + 6; if (top + h > br.height - 8) top = r.top - br.top - h - 6; if (top < 8) top = Math.max(8, (br.height - h) / 2);
    mb.style.top = top + 'px';
    if (mine) mb.style.right = '10px'; else mb.style.left = Math.min(Math.max(10, r.left - br.left), br.width - 240) + 'px';
    return o;
  }
  // «+»: klaviaturadagi istalgan emoji — bitta emoji kiritilishi bilan reaksiya bo'ladi
  function pickEmoji(m) {
    var o = el('div', 'position:absolute;inset:0;z-index:6;background:#0007;display:flex;align-items:flex-start;justify-content:center;padding-top:30%'); o.dataset.sheet = 1;
    var bx = el('div', 'width:min(320px,90%);background:' + C.card + ';border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 6px 24px #0008');
    bx.appendChild(el('div', 'font-size:13px;color:' + C.mut, 'Klaviaturadan bitta emoji tanlang'));
    var inp = el('input', 'border:1px solid ' + C.line + ';background:#0000000d;color:' + C.tx + ';border-radius:12px;padding:10px;font:inherit;font-size:26px;text-align:center'); inp.setAttribute('aria-label', 'Emoji');
    var er = el('div', 'font-size:12px;color:' + C.err + ';min-height:15px');
    inp.oninput = function () { var e = oneEmoji(inp.value); if (e) { o.remove(); react(m, rxKey(e)); } else if (inp.value.trim()) { er.textContent = 'Faqat bitta emoji'; inp.value = ''; } };
    var c = el('button', BTN + 'background:none;color:' + C.mut, 'Bekor qilish'); c.onclick = function () { o.remove(); };
    bx.append(inp, er, c); o.appendChild(bx); o.onclick = function (e) { if (e.target === o) o.remove(); }; S.box.appendChild(o); inp.focus();
  }
  function actions(m, anchor) {
    var me = S.me || {}, mine = m.u && m.u === me.uid, staff = !!me.role, rxRow = null;
    var rxMode = me.role ? 'all' : (me.rxMode || 'all'); if (!me.role && me.perm && me.perm.rx === false) rxMode = 'off';
    if (!me.guest && rxMode !== 'off') {
      rxRow = el('div', 'display:flex;gap:4px;align-self:' + (mine ? 'flex-end' : 'flex-start') + ';background:' + C.card + ';border-radius:22px;padding:4px;box-shadow:0 6px 24px #0008');
      (rxMode === 'some' ? (me.rxSet || []).map(rxLabel) : topRx()).forEach(function (e) { var k = rxKey(e), on = S.my[m.id] === k, rb = el('button', 'border:0;border-radius:18px;width:38px;height:36px;font-size:20px;cursor:pointer;background:' + (on ? C.me : 'none'), e); rb.onclick = function () { var o = rxRow.closest('[data-sheet]'); if (o) o.remove(); react(m, k); }; rxRow.appendChild(rb); });
      var plus = el('button', 'border:0;border-radius:18px;width:38px;height:36px;font-size:20px;cursor:pointer;color:' + C.tx + ';background:#0000000f', '+'); plus.setAttribute('aria-label', 'Boshqa emoji');
      plus.onclick = function () { var o = rxRow.closest('[data-sheet]'); if (o) o.remove(); pickEmoji(m); }; if (rxMode === 'all') rxRow.appendChild(plus);
    }
    var canEdit = mine && !m.au && !me.guest && !me.muted && Date.now() - m.t < 48 * 3600e3;
    popMenu(anchor || S.list, [
      me.guest || me.muted ? null : { t: 'Javob berish', f: function () { setReply(m); } },
      canEdit ? { t: 'Tahrirlash', f: function () { setEdit(m); } } : null,
      { t: 'Nusxalash', f: function () { try { navigator.clipboard.writeText(m.x || ''); } catch (e) {} } },
      { t: 'Havolani nusxalash', f: function () { var l = (window.TG_APP_LINK || 'https://t.me/DraughtsPRObot/play') + '?startapp=pc_' + m.id; try { navigator.clipboard.writeText(l); window.pcOnMsg({ type: 'pcOk', text: 'Havola nusxalandi' }); } catch (e) { prompt('Havola', l); } } },
      !mine && m.u && !me.guest ? { t: 'Shikoyat qilish', f: function () { send({ type: 'pcReport', id: m.id }); } } : null,
      staff ? { t: 'Tepaga qadash', f: function () { send({ type: 'pcPin', id: m.id, on: true }); } } : null,
      staff && (S.pins || []).some(function (p) { return p.id === m.id; }) ? { t: 'Qadashni olib tashlash', f: function () { send({ type: 'pcPin', id: m.id, on: false }); } } : null,
      mine || staff ? { t: 'O‘chirish', red: 1, f: function () { if (confirm(mine ? 'Xabaringiz o‘chirilsinmi?' : 'Xabar hamma uchun o‘chirilsinmi?')) send({ type: 'pcDel', id: m.id }); } } : null,
      staff && !mine && m.u && m.role !== 'admin' ? { t: 'Yozishni taqiqlash (1 → 7 → 30 kun)', red: 1, f: function () { if (confirm(m.n + ' chatda yozishdan taqiqlansinmi?')) send({ type: 'pcBan', u: m.u }); } } : null
    ], mine, rxRow);
  }

  // ===== a'zolar ro'yxati
  function panel(title) {
    var p = el('div', 'position:absolute;inset:0;z-index:4;background:' + C.bg + ';display:flex;flex-direction:column');
    var h = el('div', 'display:flex;align-items:center;gap:8px;padding:12px;flex:none');
    var bk = el('div', 'flex:none;width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;color:' + C.tx + ';background:' + C.soft); bk.innerHTML = ICO.back; bk.setAttribute('role', 'button'); bk.setAttribute('aria-label', 'Orqaga'); bk.onclick = function () { p.remove(); };
    var tt = el('div', 'display:flex;flex-direction:column'); tt.appendChild(el('b', 'font-size:16px', title)); var sub = el('span', 'font-size:12px;color:' + C.mut); tt.appendChild(sub);
    h.append(bk, tt); p.appendChild(h); S.box.appendChild(p);
    return { p: p, sub: sub };
  }
  function openMembers() {
    var P = panel('A’zolar'); S.mem = { q: '', off: 0, P: P };
    var q = el('input', 'margin:0 12px 8px;border:1px solid ' + C.line + ';background:#0000000d;color:' + C.tx + ';border-radius:12px;padding:10px;font:inherit;font-size:14px;flex:none'); q.placeholder = 'Ism bo‘yicha qidirish';
    var st; q.oninput = function () { clearTimeout(st); st = setTimeout(function () { S.mem.q = q.value.trim(); S.mem.off = 0; send({ type: 'pcMembers', q: S.mem.q, off: 0 }); }, 300); };
    S.mem.list = el('div', 'flex:1;overflow-y:auto;padding:0 12px 12px');
    P.p.append(q, S.mem.list);
    send({ type: 'pcMembers', q: '', off: 0 });
  }
  var ROLEN = { own: 'Egasi', admin: 'Admin', mod: 'Moderator' }, ROLEC = { own: '#6d3df2', admin: '#2563eb', mod: '#2f8f5b' }, ROLED = { own: '#b79cff', admin: '#8fb8ff', mod: '#8ee6ad' };
  function memberRow(x) {
    var r = el('button', 'width:100%;display:flex;align-items:center;gap:10px;padding:9px 0;border:0;border-bottom:1px solid ' + C.line + ';background:none;color:' + C.tx + ';text-align:left;cursor:pointer;font:inherit');
    var a = el('span', 'position:relative;flex:none'); a.appendChild(avatar(x.u, x.n, x.av, 40));
    if (x.on) a.appendChild(el('span', 'position:absolute;right:-1px;bottom:-1px;width:11px;height:11px;border-radius:6px;background:#22c55e;border:2px solid ' + C.bg));
    var mid = el('span', 'flex:1;min-width:0;display:flex;flex-direction:column');
    var nm = el('span', 'font-size:14px;display:flex;gap:6px;align-items:center;white-space:nowrap;overflow:hidden'); nm.appendChild(el('span', 'overflow:hidden;text-overflow:ellipsis', x.n)); if (x.pr) nm.appendChild(badge('', true));
    mid.append(nm, el('span', 'font-size:12px;color:' + (x.on ? C.acc : C.mut), (x.on ? 'onlayn' : ago(x.ls)) + ' · ELO ' + x.elo));
    r.append(a, mid);
    if (x.r) r.appendChild(el('span', 'flex:none;font-size:12px;font-weight:600;white-space:nowrap;color:' + ((dark() ? ROLED : ROLEC)[x.r] || C.acc), x.tl || ROLEN[x.r]));
    r.onclick = function () { profileSheet(x); };
    return r;
  }
  function drawMembers(d) {
    var M = S.mem; if (!M) return;
    if (!M.off) M.list.textContent = '';
    var lm = M.list.querySelector('[data-more]'); if (lm) lm.remove();
    M.P.sub.textContent = d.total + ' a’zo · ' + d.online + ' onlayn';
    [['Egasi va adminlar', d.admins], ['Moderatorlar', d.mods], [M.off ? '' : 'A’zolar', d.members]].forEach(function (s) {
      if (!s[1] || !s[1].length) return;
      if (s[0]) M.list.appendChild(el('div', 'font-size:12px;color:' + C.acc + ';margin:12px 0 4px', s[0]));
      s[1].forEach(function (x) { M.list.appendChild(memberRow(x)); });
    });
    if (!M.list.children.length) M.list.appendChild(el('div', 'text-align:center;color:' + C.mut + ';padding:24px;font-size:13px', 'Bunday a’zo topilmadi'));
    if (d.more) { var mb = el('button', BTN + 'width:100%;margin-top:8px;background:' + C.them, 'Yana ko‘rsatish'); mb.dataset.more = 1; mb.onclick = function () { M.off += 50; send({ type: 'pcMembers', q: M.q, off: M.off }); }; M.list.appendChild(mb); }
  }
  function openProfile(uid) { profileSheet({ u: uid, n: '', loading: 1 }); }
  function profileSheet(x) {
    var me = S.me || {};
    var o = sheetMenu('', []); var bx = o.firstChild; bx.textContent = '';
    var top = el('div', 'display:flex;gap:12px;align-items:center'); var info = el('div', 'display:flex;flex-direction:column;gap:3px;min-width:0');
    var nmE = el('b', 'font-size:17px', x.n || '…'), stE = el('span', 'font-size:13px;color:' + C.mut, x.loading ? '' : 'ELO ' + x.elo + (x.on ? ' · onlayn' : x.ls ? ' · ' + ago(x.ls) : ''));
    info.append(nmE, stE); top.append(avatar(x.u, x.n || '?', x.av, 56), info); bx.appendChild(top);
    if (x.loading) var tg = window.Telegram && window.Telegram.WebApp; fetch('/api/user/' + encodeURIComponent(x.u), { headers: { 'x-init-data': (tg && tg.initData) || '' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return; var u = d; x.n = u.name; nmE.textContent = u.name || '?'; stE.textContent = 'ELO ' + Math.round(u.elo || 0) + (u.games != null ? ' · ' + u.games + ' o‘yin' : '');
    }).catch(function () {});
    var g = el('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px');
    if (x.u !== me.uid && !me.guest) { var inv = el('button', BTN + 'background:#22c55e;color:#052e16;font-weight:700', 'O‘yinga taklif'); inv.onclick = function () { o.remove(); close(); if (window.lbChallengeUid) window.lbChallengeUid(x.u); }; g.appendChild(inv); }
    var pf = el('button', BTN + 'background:' + C.them, 'Profilni ochish'); pf.onclick = function () { o.remove(); close(); if (window.spUser) window.spUser(x.u); }; g.appendChild(pf);
    bx.appendChild(g);
    if (me.role === 'admin' && x.u !== me.uid) {
      var mo = el('button', BTN + 'background:' + C.them, 'Moderator qilish / olib tashlash');
      mo.onclick = function () { o.remove(); sheetMenu(x.n, [{ t: 'Moderator qilish', f: function () { var t = prompt('Unvon (ixtiyoriy, 16 belgigacha): masalan «Bosh hakam»', ''); send({ type: 'pcModSet', u: x.u, on: true, tl: t == null ? undefined : t }); } }, { t: 'Unvon berish yoki o‘zgartirish', f: function () { var t = prompt('Unvon (16 belgigacha). Bo‘sh qoldirsangiz olib tashlanadi', ''); if (t != null) send({ type: 'pcTitle', u: x.u, tl: t }); } }, { t: 'Moderatorlikdan olish', red: 1, f: function () { send({ type: 'pcModSet', u: x.u, on: false }); } }]); };
      bx.appendChild(mo);
    }
    if (me.role && x.u !== me.uid) { var bn = el('button', BTN + 'background:' + C.them + ';color:' + C.err + '', 'Yozishni taqiqlash (1 → 7 → 30 kun)'); bn.onclick = function () { o.remove(); if (confirm('Chatda yozishdan taqiqlansinmi?')) send({ type: 'pcBan', u: x.u }); }; bx.appendChild(bn); }
    var c = el('button', BTN + 'background:none;color:' + C.mut, 'Yopish'); c.onclick = function () { o.remove(); }; bx.appendChild(c);
  }

  // ===== guruh sahifasi (sarlavha bosilganda): tavsif, qoidalar, a'zolar, qadalganlar, ulashilgan partiyalar
  function openInfo() {
    var P = panel('Umumiy chat'); S.info = { P: P, body: el('div', 'flex:1;overflow-y:auto;padding:0 12px 16px;display:flex;flex-direction:column;gap:10px') };
    P.p.appendChild(S.info.body); P.sub.textContent = (S.online || 0) + ' onlayn';
    send({ type: 'pcInfo' });
  }
  function infoBtn(t, f) { var b = el('button', BTN + 'text-align:left;background:' + C.soft, t); b.onclick = f; return b; }
  function actBtn(ico, t, f) {
    var b = el('button', 'flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;border:0;border-radius:12px;padding:8px 2px;background:' + C.soft + ';color:' + C.acc + ';font:inherit;font-size:12px;cursor:pointer');
    b.innerHTML = ICO[ico]; b.appendChild(el('span', 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%', t)); b.onclick = f; return b;
  }
  // Telegramdagidek: sarlavha bosilganda guruh sahifasi — tepada tugmalar, pastda a'zolar ro'yxatining o'zi
  function drawInfo(d) {
    var I = S.info; if (!I || !I.P.p.parentNode) return; var b = I.body; b.textContent = ''; var me = S.me || {};
    I.P.sub.textContent = d.total + ' a’zo · ' + d.online + ' onlayn';
    var top = el('div', 'display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px 0 2px');
    top.innerHTML = '<span style="display:block;width:76px;height:76px">' + logo() + '</span>';
    top.appendChild(el('b', 'font-size:18px', 'Umumiy chat'));
    top.appendChild(el('span', 'font-size:13px;color:' + C.mut, d.total + ' a’zo, ' + d.online + ' onlayn')); b.appendChild(top);
    var row = el('div', 'display:flex;gap:6px;flex:none');
    if (!me.guest) { var mb = actBtn(me.quiet ? 'bellOff' : 'bell', me.quiet ? 'Ovozsiz' : 'Ovoz', function () { me.quiet = !me.quiet; send({ type: 'pcMute', on: !!me.quiet }); mb.firstChild.outerHTML = ICO[me.quiet ? 'bellOff' : 'bell']; mb.lastChild.textContent = me.quiet ? 'Ovozsiz' : 'Ovoz'; }); row.appendChild(mb); }
    row.appendChild(actBtn('search', 'Qidiruv', function () { openSearch(); }));
    row.appendChild(actBtn(dark() ? 'sun' : 'moon', dark() ? 'Kunduzgi' : 'Tungi', function () { try { localStorage.setItem('pcTheme', dark() ? 'light' : 'dark'); } catch (e) {} close(); window.spPChat(); }));
    if (me.role) row.appendChild(actBtn('gear', 'Boshqarish', function () { openAdmin(); }));
    else if (S.supOpen) row.appendChild(actBtn('help', 'Adminga yozish', S.supOpen));
    b.appendChild(row);
    if (d.desc) b.appendChild(el('div', 'font-size:14px;line-height:1.45;white-space:pre-wrap;background:' + C.them + ';border-radius:12px;padding:10px 12px;flex:none', d.desc));
    if (d.rules) { b.appendChild(el('div', 'font-size:12px;color:' + C.acc, 'Qoidalar')); b.appendChild(el('div', 'font-size:13px;line-height:1.45;white-space:pre-wrap;background:' + C.them + ';border-radius:12px;padding:10px 12px;flex:none', d.rules)); }
    var pins = S.pins || [];
    if (pins.length) { b.appendChild(el('div', 'font-size:12px;color:' + C.acc, 'Qadalgan xabarlar')); pins.forEach(function (p) { b.appendChild(infoBtn(p.n + ': ' + p.x, function () { I.P.p.remove(); jump(p.id); })); }); }
    // bo'limlar: A'zolar (ochiq) | Turnir va partiyalar
    var shared = (d.shared || []).filter(function (m) { return links(m.x)[0]; });
    var tabs = el('div', 'display:flex;flex:none;border-bottom:1px solid ' + C.line + ';margin-top:2px'), pane = el('div', 'display:flex;flex-direction:column;gap:8px;flex:none');
    var mk = function (t, k) { var e = el('button', 'flex:1;border:0;background:none;font:inherit;font-size:14px;padding:9px 0;cursor:pointer;border-bottom:2px solid transparent;color:' + C.mut, t); e.dataset.k = k; e.onclick = function () { I.tab = k; show(); }; tabs.appendChild(e); };
    mk('A’zolar', 'm'); if (shared.length) mk('Turnir va partiyalar', 's');
    var show = function () {
      var k = I.tab === 's' && shared.length ? 's' : 'm';
      [].forEach.call(tabs.children, function (e) { var on = e.dataset.k === k; e.style.color = on ? C.acc : C.mut; e.style.borderBottomColor = on ? C.acc : 'transparent'; e.style.fontWeight = on ? '600' : '400'; });
      pane.textContent = '';
      if (k === 's') { shared.forEach(function (m) { var c = linkCard(links(m.x)[0], false); c.insertBefore(el('span', 'font-size:11px;color:' + C.mut + ';flex:none', tm(m.t)), c.lastChild); pane.appendChild(c); }); return; }
      var q = el('input', 'border:1px solid ' + C.line + ';background:#0000000d;color:' + C.tx + ';border-radius:12px;padding:10px;font:inherit;font-size:14px'); q.placeholder = 'Ism bo‘yicha qidirish';
      var lst = el('div', ''); pane.append(q, lst);
      S.mem = { q: '', off: 0, P: I.P, list: lst };
      var st; q.oninput = function () { clearTimeout(st); st = setTimeout(function () { S.mem.q = q.value.trim(); S.mem.off = 0; send({ type: 'pcMembers', q: S.mem.q, off: 0 }); }, 300); };
      send({ type: 'pcMembers', q: '', off: 0 });
    };
    b.append(tabs, pane); show();
  }
  function openSearch() {
    var P = panel('Qidiruv'); S.find = { P: P };
    var q = el('input', 'margin:0 12px 8px;border:1px solid ' + C.line + ';background:#0000000d;color:' + C.tx + ';border-radius:12px;padding:10px;font:inherit;font-size:14px;flex:none'); q.placeholder = 'Xabarlardan qidirish'; q.type = 'search';
    S.find.list = el('div', 'flex:1;overflow-y:auto;padding:0 12px 12px;display:flex;flex-direction:column;gap:6px');
    var st; q.oninput = function () { clearTimeout(st); var v = q.value.trim(); if (v.length < 2) { S.find.list.textContent = ''; P.sub.textContent = ''; return; } st = setTimeout(function () { send({ type: 'pcSearch', q: v }); }, 300); };
    P.p.append(q, S.find.list); setTimeout(function () { q.focus(); }, 50);
  }
  function drawFound(d) {
    var F = S.find; if (!F || !F.P.p.parentNode) return; F.list.textContent = '';
    F.P.sub.textContent = (d.list || []).length ? d.list.length + ' ta topildi' : '';
    if (!(d.list || []).length) { F.list.appendChild(el('div', 'text-align:center;color:' + C.mut + ';padding:24px;font-size:13px', 'Hech narsa topilmadi')); return; }
    d.list.forEach(function (m) {
      var r = el('button', 'display:flex;flex-direction:column;gap:2px;padding:9px 10px;border:0;border-radius:12px;background:' + C.them + ';color:' + C.tx + ';font:inherit;text-align:left;cursor:pointer');
      var h = el('div', 'display:flex;gap:6px;font-size:12px'); h.append(el('b', 'color:' + nameColor(m.u || m.n), m.n), el('span', 'margin-left:auto;color:' + C.mut, dayLabel(m.t) + ' ' + tm(m.t).slice(-5)));
      r.append(h, el('div', 'font-size:13px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical', m.x || (m.img ? 'Rasm' : '')));
      r.onclick = function () { if (S.list.querySelector('[data-id="' + m.id + '"]')) { F.P.p.remove(); if (S.info) S.info.P.p.remove(); jump(m.id); } };
      F.list.appendChild(r);
    });
  }

  // ===== admin / moderator: Telegramdagi «Tahrirlash» sahifasidek
  function card(parent) { var c = el('div', 'background:' + C.card + ';border-radius:16px;overflow:hidden;margin-bottom:12px;flex:none'); parent.appendChild(c); return c; }
  function arow(c, t, v, f) {
    var r = el('div', 'display:flex;align-items:center;gap:12px;padding:13px 16px;border-bottom:1px solid ' + C.line + ';cursor:pointer;font-size:15px;color:' + C.tx);
    r.appendChild(el('span', 'flex:1;min-width:0', t)); var ve = el('span', 'color:' + C.mut + ';font-size:14px;white-space:nowrap', v || ''); r.appendChild(ve);
    if (f) { r.setAttribute('role', 'button'); r.onclick = f; } c.appendChild(r); return ve;
  }
  function swEl(on, f) {
    var s = el('span', 'position:relative;flex:none;width:46px;height:26px;border-radius:13px;cursor:pointer;transition:background .15s;background:' + (on ? C.me : '#c8ccd2'));
    var k = el('span', 'position:absolute;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .15s;left:' + (on ? 23 : 3) + 'px'); s.appendChild(k);
    s.setAttribute('role', 'switch'); s.setAttribute('aria-checked', on ? 'true' : 'false');
    s.onclick = function () { on = !on; s.style.background = on ? C.me : '#c8ccd2'; k.style.left = (on ? 23 : 3) + 'px'; s.setAttribute('aria-checked', on ? 'true' : 'false'); f(on); };
    return s;
  }
  function sub(title) { var P = panel(title), b = el('div', 'flex:1;overflow-y:auto;padding:0 10px 16px;display:flex;flex-direction:column'); P.p.appendChild(b); return { P: P, b: b }; }
  function hint(b, t) { b.appendChild(el('div', 'font-size:13px;color:' + C.mut + ';padding:0 8px 12px;line-height:1.45', t)); }
  var SLOWS = [[0, 'O‘chiq'], [5, '5s'], [10, '10s'], [30, '30s'], [60, '1d'], [300, '5d'], [900, '15d'], [3600, '1 soat']];
  function slowLabel(v) { for (var i = 0; i < SLOWS.length; i++) if (SLOWS[i][0] === v) return SLOWS[i][1]; return v + 's'; }
  function cfg(patch) { send(Object.assign({ type: 'pcCfg' }, patch)); }
  S_cb = {};
  function openAdmin() {
    var me = S.me || {}, adm = me.role === 'admin', X = sub('Tahrirlash'); X.P.sub.textContent = adm ? 'Admin' : 'Moderator';
    S_cb.pcCfg = function (c) { S.cfg = c; if (S.cfgView) S.cfgView(); };
    var draw = function () {
      var c = S.cfg || {}, b = X.b; b.textContent = '';
      if (adm) {
        var c1 = card(b);
        arow(c1, 'Guruh rasmi, tavsif va qoidalar', '', openAbout);
        arow(c1, 'Chat foni', (BGS[(S.bg || {}).p] || BGS.yashil)[0] + ((S.bg || {}).img ? ' (rasm)' : ''), openBgPick);
        arow(c1, 'Reaksiyalar', { all: 'Hammasi', some: 'Tanlanganlar', off: 'O‘chiq' }[c.rxMode] || '', openRx);
        arow(c1, 'Salomlashuv xabari', c.welcome && c.welcome.on ? 'Yoqiq' : 'O‘chiq', openWelcome);
        arow(c1, 'Ruxsatlar va sekin rejim', c.perm ? (['txt', 'img', 'aud', 'link', 'rx'].filter(function (k) { return c.perm[k]; }).length + '/5 · ' + slowLabel(c.slow)) : '', openPerm);
        arow(c1, 'Kunlik limit va taqiqlangan so‘zlar', c.limit != null ? c.limit + ' ta' : '', openLimits);
      }
      var c2 = card(b);
      arow(c2, 'So‘rovnoma yaratish', '', openPoll);
      if (adm) arow(c2, 'Adminlar', '', openAdmins);
      arow(c2, 'A’zolar', S.total ? String(S.total) : '', function () { openMembers(); });
      arow(c2, 'Chiqarib yuborilganlar', '', openBans);
      if (adm) arow(c2, 'Statistika', '', openStats);
      arow(c2, 'Oxirgi amallar', '', openLog);
      if (S.supOpen && S.supAdm) arow(c2, 'Yordam xabarlari', '', S.supOpen);
    };
    S.cfgView = draw; draw(); if (adm) send({ type: 'pcCfgGet' });
  }
  function openPerm() {
    var X = sub('Ruxsatlar'), c = S.cfg || {}, p = Object.assign({ txt: true, img: true, aud: true, link: true, rx: true }, c.perm);
    var k1 = card(X.b); k1.appendChild(el('div', 'font-size:14px;font-weight:500;color:' + C.acc + ';padding:14px 16px 4px', 'Oddiy a’zolar nimalar qila oladi?'));
    [['txt', 'Matnli xabar yuborish'], ['img', 'Rasm yuborish'], ['aud', 'Ovozli xabar yuborish'], ['link', 'Havola yuborish'], ['rx', 'Reaksiya bosish']].forEach(function (x) {
      var r = el('div', 'display:flex;align-items:center;gap:12px;padding:13px 16px;border-bottom:1px solid ' + C.line + ';font-size:15px;color:' + C.tx);
      r.append(el('span', 'flex:1', x[1]), swEl(p[x[0]], function (on) { p[x[0]] = on; var o = {}; o[x[0]] = on; cfg({ perm: o }); })); k1.appendChild(r);
    });
    var k2 = card(X.b); k2.appendChild(el('div', 'font-size:14px;font-weight:500;color:' + C.acc + ';padding:14px 16px 4px', 'Sekin rejim'));
    var cur = Math.max(0, SLOWS.findIndex(function (s) { return s[0] === c.slow; }));
    var lb = el('div', 'display:flex;justify-content:space-between;font-size:12px;padding:6px 16px 0;color:' + C.mut);
    var rg = el('input', 'width:calc(100% - 32px);margin:8px 16px 16px;accent-color:' + C.me); rg.type = 'range'; rg.min = 0; rg.max = SLOWS.length - 1; rg.step = 1; rg.value = cur;
    var drawLb = function () { lb.textContent = ''; SLOWS.forEach(function (s, i) { lb.appendChild(el('span', +rg.value === i ? 'color:' + C.acc + ';font-weight:500' : '', s[1])); }); };
    rg.oninput = drawLb; rg.onchange = function () { cfg({ slow: SLOWS[+rg.value][0] }); };
    drawLb(); k2.append(lb, rg);
    hint(X.b, 'Har bir a’zo keyingi xabarini yuborishdan oldin qancha kutishini tanlang. Admin va moderatorlarga ta’sir qilmaydi.');
  }
  function openWelcome() {
    var X = sub('Salomlashuv xabari'), w = Object.assign({ on: false, x: '' }, (S.cfg || {}).welcome);
    var k = card(X.b), r = el('div', 'display:flex;align-items:center;gap:12px;padding:13px 16px;font-size:15px;color:' + C.tx);
    r.append(el('span', 'flex:1', 'Yangi a’zoga xabar yuborish'), swEl(w.on, function (on) { w.on = on; })); k.appendChild(r);
    var t = el('textarea', 'width:100%;box-sizing:border-box;border:0;outline:none;resize:none;min-height:100px;padding:12px 16px;font:inherit;font-size:15px;background:' + C.card + ';color:' + C.tx); t.value = w.x; t.maxLength = 600; card(X.b).appendChild(t);
    hint(X.b, '{ism} o‘rniga yangi a’zoning ismi qo‘yiladi. Xabar bot nomidan chatga chiqadi.');
    var sv = el('button', BTN + 'color:' + C.on + ';background:' + C.me + ';font-weight:700;flex:none', 'Saqlash'); sv.onclick = function () { cfg({ welcome: { on: w.on, x: t.value } }); X.P.p.remove(); }; X.b.appendChild(sv);
  }
  function openRx() {
    var X = sub('Reaksiyalar'), c = S.cfg || {}, mode = c.rxMode || 'all', set = (c.rxSet || []).slice();
    var draw = function () {
      X.b.textContent = ''; var k = card(X.b);
      [['all', 'Hammasi — istalgan emoji'], ['some', 'Faqat tanlanganlar'], ['off', 'O‘chiq']].forEach(function (x) {
        var r = el('div', 'display:flex;align-items:center;gap:12px;padding:13px 16px;border-bottom:1px solid ' + C.line + ';cursor:pointer;font-size:15px;color:' + C.tx);
        r.append(el('span', 'flex:1', x[1]), el('span', 'flex:none;width:20px;height:20px;border-radius:50%;box-sizing:border-box;border:' + (mode === x[0] ? '6px solid ' + C.me : '2px solid #c8ccd2')));
        r.onclick = function () { mode = x[0]; cfg({ rxMode: mode }); draw(); }; k.appendChild(r);
      });
      if (mode === 'some') {
        var k2 = card(X.b); k2.appendChild(el('div', 'font-size:14px;font-weight:500;color:' + C.acc + ';padding:14px 16px 4px', 'Ruxsat etilgan reaksiyalar (bosilsa olib tashlanadi)'));
        var w = el('div', 'display:flex;flex-wrap:wrap;gap:8px;padding:8px 16px 14px');
        set.forEach(function (e, i) { var b = el('button', 'border:0;border-radius:18px;padding:6px 12px;font-size:22px;cursor:pointer;background:' + C.soft, rxLabel(e)); b.onclick = function () { if (set.length < 2) return; set.splice(i, 1); cfg({ rxSet: set }); draw(); }; w.appendChild(b); });
        if (set.length < 10) { var add = el('button', 'border:0;border-radius:18px;padding:6px 14px;font-size:20px;cursor:pointer;color:' + C.tx + ';background:' + C.soft, '+'); add.onclick = function () { var v = oneEmoji(prompt('Bitta emoji kiriting') || ''); if (v && set.indexOf(rxKey(v)) < 0) { set.push(rxKey(v)); cfg({ rxSet: set }); draw(); } }; w.appendChild(add); }
        k2.appendChild(w);
      }
    };
    draw();
  }
  function openLimits() {
    var X = sub('Limit va so‘zlar'), c = S.cfg || {}, fi = 'border:0;outline:none;width:100%;box-sizing:border-box;padding:12px 16px;font:inherit;font-size:15px;background:' + C.card + ';color:' + C.tx;
    hint(X.b, 'Oddiy foydalanuvchi uchun kunlik xabar soni (Premium cheksiz):');
    var lim = el('input', fi); lim.type = 'number'; lim.min = 0; lim.max = 1000; lim.value = c.limit != null ? c.limit : ''; card(X.b).appendChild(lim);
    hint(X.b, 'Qo‘shimcha taqiqlangan so‘zlar (har qatorga bittadan):');
    var wd = el('textarea', fi + ';min-height:110px;resize:none'); wd.value = (c.words || []).join('\n'); card(X.b).appendChild(wd);
    var sv = el('button', BTN + 'color:' + C.on + ';background:' + C.me + ';font-weight:700;flex:none', 'Saqlash'); sv.onclick = function () { cfg({ limit: Number(lim.value), words: wd.value.split('\n') }); X.P.p.remove(); }; X.b.appendChild(sv);
  }
  function openAbout() {
    var X = sub('Guruh ma’lumoti'), fi = 'border:0;outline:none;width:100%;box-sizing:border-box;padding:12px 16px;font:inherit;font-size:15px;resize:none;background:' + C.card + ';color:' + C.tx;
    var k = card(X.b), top = el('div', 'display:flex;align-items:center;gap:14px;padding:14px 16px');
    var av = el('span', 'flex:none;width:64px;height:64px'); av.innerHTML = logo();
    var gp = el('input'); gp.type = 'file'; gp.accept = 'image/*'; gp.style.display = 'none';
    gp.onchange = function () { var f = gp.files && gp.files[0]; gp.value = ''; if (f) shrink(f, function (d) { sendBig({ type: 'pcPhoto', img: d }); }); };
    var col = el('div', 'display:flex;flex-direction:column;gap:6px'); var a1 = el('span', 'color:#1f6fb2;cursor:pointer;font-size:15px', 'Yangi rasm belgilash'); a1.onclick = function () { gp.click(); };
    var a2 = el('span', 'color:' + C.mut + ';cursor:pointer;font-size:13px', 'Logotipga qaytarish'); a2.onclick = function () { if (confirm('Logotip qaytarilsinmi?')) send({ type: 'pcPhoto', img: '' }); };
    col.append(a1, a2); top.append(av, col, gp); k.appendChild(top);
    var ds = el('textarea', fi + ';min-height:80px'); ds.placeholder = 'Tavsif'; ds.maxLength = 600; card(X.b).appendChild(ds);
    var rl = el('textarea', fi + ';min-height:100px'); rl.placeholder = 'Qoidalar'; rl.maxLength = 1500; card(X.b).appendChild(rl);
    var sv = el('button', BTN + 'color:' + C.on + ';background:' + C.me + ';font-weight:700;flex:none', 'Saqlash'); sv.onclick = function () { send({ type: 'pcAbout', desc: ds.value, rules: rl.value }); X.P.p.remove(); }; X.b.appendChild(sv);
    S.aboutUi = { ds: ds, rl: rl }; send({ type: 'pcInfo' });
  }
  function openBgPick() {
    var X = sub('Chat foni'), bw = el('div', 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:12px');
    Object.keys(BGS).forEach(function (k) {
      var cur = (S.bg || {}).p === k || (!S.bg && k === 'yashil'), t = el('div', 'height:72px;border-radius:12px;cursor:pointer;display:flex;align-items:flex-end;justify-content:center;padding-bottom:4px;font-size:12px;font-weight:500;color:#111b21;border:' + (cur ? '3px solid ' + C.me : '1px solid ' + C.line) + ';background:' + BGS[k][1]);
      t.textContent = BGS[k][0]; t.setAttribute('role', 'button'); t.onclick = function () { send({ type: 'pcBg', p: k }); X.P.p.remove(); }; bw.appendChild(t);
    });
    var bf = el('input'); bf.type = 'file'; bf.accept = 'image/*'; bf.style.display = 'none';
    bf.onchange = function () { var f = bf.files && bf.files[0]; bf.value = ''; if (f) shrink(f, function (d) { sendBig({ type: 'pcBg', img: d }); X.P.p.remove(); }); };
    var k2 = card(X.b); X.b.insertBefore(bw, k2); arow(k2, 'O‘z rasmingizni fon qilish', '', function () { bf.click(); }); X.b.appendChild(bf);
    hint(X.b, 'Fon hamma a’zolarda darhol almashadi. Tungi rejimda xiralashtiriladi.');
  }
  function openPoll() {
    var X = sub('So‘rovnoma'), fi = 'border:0;outline:none;width:100%;box-sizing:border-box;padding:12px 16px;font:inherit;font-size:15px;resize:none;background:' + C.card + ';color:' + C.tx;
    var pq = el('input', fi); pq.placeholder = 'Savol: Kim yutadi?'; pq.maxLength = 200; card(X.b).appendChild(pq);
    var po = el('textarea', fi + ';min-height:100px'); po.placeholder = 'Javoblar — har qatorga bittadan (2–6 ta)'; card(X.b).appendChild(po);
    var er = el('div', 'font-size:13px;color:' + C.err + ';padding:0 8px 8px;min-height:16px'); X.b.appendChild(er);
    var sv = el('button', BTN + 'color:' + C.on + ';background:' + C.me + ';font-weight:700;flex:none', 'Yuborish');
    sv.onclick = function () { var o = po.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); if (!pq.value.trim() || o.length < 2) { er.textContent = 'Savol va kamida 2 ta javob yozing'; return; } send({ type: 'pcPoll', q: pq.value, o: o }); X.P.p.remove(); };
    X.b.appendChild(sv);
  }
  function listRow(k, x, right) {
    var r = el('div', 'display:flex;align-items:center;gap:12px;padding:10px 16px;border-bottom:1px solid ' + C.line + ';font-size:15px;color:' + C.tx);
    var t = el('div', 'flex:1;min-width:0;display:flex;flex-direction:column'); t.appendChild(el('span', 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis', x.n)); if (x.s) t.appendChild(el('span', 'font-size:13px;color:' + C.mut, x.s));
    r.append(avatar(x.u, x.n, x.av, 38), t); if (right) r.appendChild(right); k.appendChild(r); return r;
  }
  function openBans() {
    var X = sub('Chiqarib yuborilganlar'); X.b.appendChild(el('div', 'color:' + C.mut + ';padding:12px', 'Yuklanmoqda…'));
    S_cb.pcBans = function (m) {
      X.b.textContent = ''; var k = card(X.b);
      if (!(m.list || []).length) { k.appendChild(el('div', 'padding:14px 16px;color:' + C.mut, 'Hech kim taqiqlanmagan')); return; }
      m.list.forEach(function (x) {
        var b = el('button', 'flex:none;border:0;border-radius:14px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;color:' + C.acc + ';background:' + C.acc + '1f', 'Taqiqni yechish');
        var r = listRow(k, { u: x.u, n: x.n, s: new Date(x.until).toLocaleDateString() + ' gacha' + (x.why ? ' · ' + x.why : '') }, b);
        b.onclick = function () { send({ type: 'pcUnban', u: x.u }); r.remove(); };
      });
    };
    send({ type: 'pcBans' });
  }
  function openAdmins() {
    var X = sub('Adminlar');
    S_cb.pcAdmins = function (m) {
      X.b.textContent = ''; var k = card(X.b);
      (m.list || []).forEach(function (x) {
        var r = listRow(k, { u: x.u, n: x.n, av: x.av, s: x.on ? 'onlayn' : ago(x.ls) }, pill(x.tl || (x.own ? 'Ega' : isAdmU(x) ? 'Admin' : 'Moderator')));
        r.style.cursor = 'pointer'; r.onclick = function () { var t = prompt('Unvon (16 belgigacha). Bo‘sh qoldirsangiz olib tashlanadi', x.tl || ''); if (t != null) { send({ type: 'pcTitle', u: x.u, tl: t }); setTimeout(function () { send({ type: 'pcAdmins' }); }, 400); } };
      });
      hint(X.b, 'Unvon berish uchun ismni bosing. Moderator qilish — a’zo profilidan.');
    };
    send({ type: 'pcAdmins' });
  }
  function isAdmU(x) { return x.adm; }
  function openStats() {
    var X = sub('Statistika'); X.b.appendChild(el('div', 'color:' + C.mut + ';padding:12px', 'Yuklanmoqda…'));
    S_cb.pcStats = function (m) {
      X.b.textContent = ''; var k = card(X.b), mx = Math.max.apply(null, m.days.map(function (d) { return d.n; }).concat([1]));
      k.appendChild(el('div', 'font-size:14px;font-weight:500;color:' + C.acc + ';padding:14px 16px 4px', 'Kunlik xabarlar (7 kun) · jami ' + m.days.reduce(function (a, d) { return a + d.n; }, 0)));
      var bars = el('div', 'display:flex;align-items:flex-end;gap:6px;height:120px;padding:10px 16px 4px'), lbs = el('div', 'display:flex;gap:6px;padding:0 16px 12px');
      m.days.forEach(function (d) { var c = el('div', 'flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;font-size:11px;color:' + C.mut); c.appendChild(el('span', '', String(d.n))); c.appendChild(el('div', 'width:100%;border-radius:4px 4px 0 0;background:' + C.me + ';height:' + Math.round(d.n * 90 / mx) + '%')); bars.appendChild(c); lbs.appendChild(el('span', 'flex:1;text-align:center;font-size:11px;color:' + C.mut, d.d.slice(8) + '.' + d.d.slice(5, 7))); });
      k.append(bars, lbs);
      var k2 = card(X.b); k2.appendChild(el('div', 'font-size:14px;font-weight:500;color:' + C.acc + ';padding:14px 16px 4px', 'Eng faol a’zolar'));
      (m.top || []).forEach(function (x) { listRow(k2, { u: x.u, n: x.n }, el('span', 'color:' + C.mut + ';font-size:14px', x.c + ' xabar')); });
      var k3 = card(X.b); arow(k3, 'Yangi a’zolar (7 kun)', '+' + m.joined); arow(k3, 'Jami a’zolar', String(m.total));
    };
    send({ type: 'pcStats' });
  }
  function openLog() {
    var X = sub('Oxirgi amallar'); S.logEl = el('div', 'display:flex;flex-direction:column;gap:6px'); X.b.appendChild(S.logEl); send({ type: 'pcLog' });
  }
  var ACT = { unban: 'taqiqni yechdi', del: 'xabarni o‘chirdi', pin: 'xabarni qadadi', unpin: 'qadashni oldi', ban1: '1 kunga taqiqladi', ban7: '7 kunga taqiqladi', ban30: '30 kunga taqiqladi', 'mod+': 'moderator qildi', 'mod-': 'moderatorlikdan oldi' };

  // ===== serverdan kelgan xabarlar
  window.pcOnMsg = function (m) {
    if (!S) return;
    switch (m.type) {
      case 'pcInit':
        S.live = true; clearTimeout(S.slowT); S.msgs = m.msgs || []; S.my = m.my || {}; S.me = m.me; S.pins = m.pins || []; S.online = m.online; S.end = S.msgs.length < 50;
        S.pv = m.pv || {}; S.rd = m.rd || 0; if (m.total) S.total = m.total; if (m.bg !== undefined) { S.bg = m.bg; applyBg(); } if (m.photo != null) { S.photo = m.photo; if (S.ga) S.ga.innerHTML = logo(); } S.notTail = m.tail === false; S.unreadEl = null; drawMe(); drawPins(); subDefault();
        if (m.at) { S.unreadDone = true; render(); jump(m.at); } else { render(S.unreadDone ? undefined : 'unread'); S.unreadDone = true; } if (m.last) seen(m.last); try { localStorage.setItem('pcQuiet', m.me && m.me.quiet ? '1' : ''); } catch (e) {} break;
      case 'pcMore':
        S.more = false; S.end = !!m.end; S.msgs = (m.msgs || []).concat(S.msgs); for (var k in m.my) S.my[k] = m.my[k]; for (var k2 in (m.pv || {})) S.pv[k2] = m.pv[k2]; render('top'); break;
      case 'pcMsg':
        if (!replaceMsg(m.m)) { var b = atBottom(); S.msgs.push(m.m); render('stay'); if (!b && !(S.me && m.m.u === S.me.uid)) { S.newBelow++; drawDown(); } else S.list.scrollTop = S.list.scrollHeight; }
        seen(m.m.id); if (!document.hidden && atBottom()) seenSrv(m.m.id); break;
      case 'pcSent':
        S.sendB.disabled = false; S.inp.value = ''; setImg(null); S.inp.style.height = '40px'; setReply(null); S.me = m.me; drawMe(); if (m.me && m.me.slow) slowDown(m.me.slow); S.list.scrollTop = S.list.scrollHeight; break;
      case 'pcBg': S.bg = m.bg || null; applyBg(); saveCache(); break;
      case 'pcPhoto': S.photo = m.photo || ''; if (S.ga) S.ga.innerHTML = logo(); break;
      case 'pcRead': if ((m.rd || 0) !== (S.rd || 0)) { S.rd = m.rd; render('stay'); } break;
      case 'pcVoted': if (m.i < 0) delete S.pv[m.id]; else S.pv[m.id] = m.i; render('stay'); break;
      case 'pcFound': drawFound(m); break;
      case 'pcInfo': if (S.aboutUi && !S.aboutUi.done) { S.aboutUi.ds.value = m.desc || ''; S.aboutUi.rl.value = m.rules || ''; S.aboutUi.done = 1; } drawInfo(m); break;
      case 'pcEdited':
        S.sendB.disabled = false; setEdit(null); break;
      case 'pcErr':
        S.sendB.disabled = false; S.err.textContent = m.error || 'Xato'; if (m.me) { S.me = m.me; drawMe(); } break;
      case 'pcOk': S.err.style.color = C.acc; S.err.textContent = m.text; setTimeout(function () { if (S) { S.err.textContent = ''; S.err.style.color = C.err; } }, 3500); break;
      case 'pcMe': S.me = m.me; drawMe(); try { localStorage.setItem('pcQuiet', m.me.quiet ? '1' : ''); } catch (e) {} break;
      case 'pcRx': S.msgs.forEach(function (x) { if (x.id === m.id) x.r = m.r; }); render('stay'); break;
      case 'pcMyRx': S.my[m.id] = m.k; render('stay'); break;
      case 'pcDel': S.msgs.forEach(function (x) { if (x.id === m.id) { x.del = 1; x.x = ''; } }); render('stay'); break;
      case 'pcPins': S.pins = m.pins || []; S.pinI = 0; drawPins(); saveCache(); break;
      case 'pcTyping':
        drawSub(m.n + ' yozmoqda…'); clearTimeout(S.typingT); S.typingT = setTimeout(subDefault, 3000); break;
      case 'pcMembers': drawMembers(m); break;
      case 'pcCfg': if (S_cb.pcCfg) S_cb.pcCfg(m); if (S.me) S.me.limit = m.limit; break;
      case 'pcBans': case 'pcStats': case 'pcAdmins': if (S_cb[m.type]) S_cb[m.type](m); break;
      case 'pcMe2': if (S.me) { S.me.perm = m.perm; S.me.rxMode = m.rxMode; S.me.rxSet = m.rxSet; drawMe(); } break;
      case 'pcLog':
        if (!S.logEl) break; S.logEl.textContent = '';
        if (!(m.log || []).length) S.logEl.appendChild(el('div', 'font-size:13px;color:' + C.mut, 'Hozircha amal yo‘q'));
        (m.log || []).forEach(function (l) { var r = el('div', 'font-size:13px;background:' + C.them + ';border-radius:10px;padding:8px 10px'); r.appendChild(el('div', '', l.byN + ' ' + (ACT[l.a] || l.a) + (l.uN ? ' · ' + l.uN : ''))); r.appendChild(el('div', 'font-size:11px;color:' + C.mut, tm(l.t) + (l.x ? ' · ' + l.x : ''))); S.logEl.appendChild(r); });
        break;
    }
  };
})();
