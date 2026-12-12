// 💬 Umumiy chat (mijoz): window.spPChat() — Telegram guruhdek. Server: pchat.js, WebSocket «pc...» xabarlari (lobbyclient orqali).
// Oddiy foydalanuvchi kuniga cheklangan xabar yozadi, Premium cheksiz; admin va moderatorlar o'chiradi, qadaydi, taqiqlaydi.
(function () {
  if (window.spPChat) return;
  var C = { bg: '#141040', card: '#1f1a5c', me: '#6d3df2', them: '#2a2470', line: '#ffffff1a', mut: '#ffffffa6', acc: '#8ee6ad', red: '#e5484d', gold: '#f5b841' };
  var BTN = 'border:0;border-radius:12px;padding:10px 14px;font:inherit;font-size:14px;cursor:pointer;color:#fff;';
  var RX = [['t', '👍'], ['f', '🔥'], ['h', '😂']];
  var AVC = ['#c2410c', '#0e7490', '#7c3aed', '#be185d', '#0f766e', '#4d7c0f', '#b45309', '#1d4ed8'];
  var S = null;   // ochiq oyna holati

  function el(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  function send(m) { if (window.lbSend) window.lbSend(m); }
  function p2(x) { return (x < 10 ? '0' : '') + x; }
  function tm(t) { var d = new Date(t), n = new Date(); var hm = p2(d.getHours()) + ':' + p2(d.getMinutes()); return d.toDateString() === n.toDateString() ? hm : p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + ' ' + hm; }
  function ago(t) { if (!t) return ''; var s = (Date.now() - t) / 1000; return s < 3600 ? Math.max(1, Math.round(s / 60)) + ' daqiqa oldin' : s < 86400 ? Math.round(s / 3600) + ' soat oldin' : Math.round(s / 86400) + ' kun oldin'; }
  function seen(id) { try { if (id) localStorage.setItem('pcSeen', String(id)); } catch (e) {} }
  window.pcSeenId = function () { try { return Number(localStorage.getItem('pcSeen')) || 0; } catch (e) { return 0; } };

  function avatar(uid, name, has, size) {
    var h = 0, k = String(uid || name || ''); for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0;
    var a = el('span', 'position:relative;flex:none;width:' + size + 'px;height:' + size + 'px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:' + Math.round(size * 0.42) + 'px;background:' + AVC[Math.abs(h) % AVC.length],
      (String(name || '?').replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || '?').toUpperCase());
    if (has && uid) { var im = el('img', 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover'); im.alt = ''; im.src = '/api/av/' + encodeURIComponent(uid); im.onerror = function () { im.remove(); }; a.appendChild(im); }
    return a;
  }
  function badge(role, pr) {
    if (role === 'admin') return el('span', 'font-size:10px;font-weight:700;padding:1px 6px;border-radius:5px;background:' + C.red + ';color:#fff', 'Admin');
    if (role === 'mod') return el('span', 'font-size:10px;font-weight:700;padding:1px 6px;border-radius:5px;background:#3b82f6;color:#fff', 'Moderator');
    if (pr) return el('span', 'font-size:10px;font-weight:700;padding:1px 6px;border-radius:5px;background:' + C.gold + ';color:#2a1e00', 'Premium');
    return null;
  }
  function textNode(x) {
    var d = el('div', 'white-space:pre-wrap;overflow-wrap:anywhere');
    String(x || '').split(/(@[\p{L}\p{N}_.]{2,32})/u).forEach(function (p) { d.appendChild(p.charAt(0) === '@' ? el('span', 'color:' + C.acc + ';font-weight:600', p) : document.createTextNode(p)); });
    return d;
  }

  // ===== asosiy oyna
  window.spPChat = function () {
    var old = document.getElementById('spPcOv'); if (old) old.remove();
    var ov = el('div', 'position:fixed;inset:0;z-index:2147482600;background:#0008;display:flex;align-items:flex-end;justify-content:center'); ov.id = 'spPcOv';
    var box = el('div', 'position:relative;width:100%;max-width:560px;height:92vh;display:flex;flex-direction:column;overflow:hidden;background:' + C.bg + ';color:#fff;border-radius:20px 20px 0 0;box-sizing:border-box;font-family:system-ui,sans-serif;padding-bottom:env(safe-area-inset-bottom,0px)');
    ov.appendChild(box); document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov) close(); };
    S = { ov: ov, box: box, msgs: [], my: {}, me: null, reply: null, end: false, more: false, typingT: 0, lastTyping: 0, newBelow: 0 };

    // sarlavha
    var hd = el('div', 'display:flex;align-items:center;gap:8px;padding:12px 12px 8px;flex:none');
    var hb = el('button', 'flex:1;display:flex;flex-direction:column;align-items:flex-start;border:0;background:none;color:#fff;padding:0;text-align:left;cursor:pointer;min-width:0');
    hb.appendChild(el('b', 'font-size:17px', 'Umumiy chat'));
    S.sub = el('span', 'font-size:12px;color:' + C.mut + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%', 'Yuklanmoqda…'); hb.appendChild(S.sub);
    hb.onclick = function () { openMembers(); };
    S.muteB = el('button', BTN + 'padding:8px 10px;background:' + C.them, '🔔'); S.muteB.setAttribute('aria-label', 'Ovozsiz rejim');
    S.muteB.onclick = function () { send({ type: 'pcMute', on: !(S.me && S.me.quiet) }); };
    S.admB = el('button', BTN + 'padding:8px 10px;background:' + C.them + ';display:none', '⚙'); S.admB.setAttribute('aria-label', 'Chat sozlamalari');
    S.admB.onclick = function () { openAdmin(); };
    var xb = el('button', BTN + 'padding:8px 12px;background:' + C.them, '✕'); xb.setAttribute('aria-label', 'Yopish'); xb.onclick = close;
    hd.append(hb, S.muteB, S.admB, xb); box.appendChild(hd);

    // tablar
    var tabs = el('div', 'display:flex;gap:6px;padding:0 12px 8px;flex:none');
    tabs.appendChild(el('button', BTN + 'padding:7px 14px;font-size:13px;background:' + C.me, 'Umumiy chat'));
    // admin: «Yordam xabarlari» — foydalanuvchilarning alohida yozishmalari; oddiy foydalanuvchi: «Adminga yozish»
    var supAdm = !!(window.__isAdmin || (window.hzIsAdmin && window.hzIsAdmin()) || window.pcSupAdm != null);
    var t2 = el('button', BTN + 'padding:7px 14px;font-size:13px;background:' + C.them,
      supAdm ? 'Yordam xabarlari' + (window.pcSupAdm ? ' (' + window.pcSupAdm + ')' : '') : 'Adminga yozish' + (window.pcSupN ? ' (' + window.pcSupN + ')' : ''));
    t2.onclick = function () { close(); if (window.spLoadSup) window.spLoadSup(function () { if (supAdm && window.spSupportAdmin) window.spSupportAdmin(); else window.spSupport(); }); };
    tabs.appendChild(t2); box.appendChild(tabs);

    S.pin = el('button', 'display:none;margin:0 12px 6px;border:0;border-radius:10px;padding:7px 10px;background:' + C.them + ';color:#fff;font:inherit;font-size:12px;text-align:left;cursor:pointer;flex:none');
    S.pinI = 0; S.pin.onclick = function () { var p = S.pins || []; if (!p.length) return; jump(p[S.pinI % p.length].id); S.pinI++; drawPins(); };
    box.appendChild(S.pin);

    S.list = el('div', 'flex:1;overflow-y:auto;padding:8px 12px;display:flex;flex-direction:column;gap:10px');
    S.list.onscroll = function () {
      if (S.list.scrollTop < 60 && !S.end && !S.more && S.msgs.length) { S.more = true; send({ type: 'pcMore', before: S.msgs[0].id }); }
      if (atBottom()) { S.newBelow = 0; drawDown(); }
    };
    box.appendChild(S.list);
    S.down = el('button', BTN + 'display:none;position:absolute;right:16px;bottom:150px;padding:8px 12px;font-size:13px;background:' + C.me + ';box-shadow:0 4px 12px #0006');
    S.down.onclick = function () { S.list.scrollTop = S.list.scrollHeight; S.newBelow = 0; drawDown(); };
    box.appendChild(S.down);

    // yozish joyi
    S.rep = el('div', 'display:none;margin:0 12px;padding:6px 10px;border-radius:10px 10px 0 0;background:' + C.them + ';font-size:12px;align-items:center;gap:8px;flex:none');
    S.repT = el('span', 'flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'); var rx = el('button', 'border:0;background:none;color:#fff;font-size:14px;cursor:pointer', '✕');
    rx.setAttribute('aria-label', 'Javobni bekor qilish'); rx.onclick = function () { setReply(null); };
    S.rep.append(S.repT, rx); box.appendChild(S.rep);
    S.wall = el('div', 'display:none;margin:0 12px 8px;padding:10px 12px;border-radius:12px;border:1px solid ' + C.gold + ';background:#3a2f12;flex-direction:column;gap:8px;flex:none');
    S.wallT = el('span', 'font-size:13px;color:#ffe3a3'); var pb = el('button', BTN + 'background:' + C.gold + ';color:#2a1e00;font-weight:700', 'Premium olish');
    pb.onclick = function () { close(); if (window.premOpen) window.premOpen(); };
    S.wall.append(S.wallT, pb); box.appendChild(S.wall);
    S.row = el('div', 'display:flex;gap:8px;padding:8px 12px 4px;border-top:1px solid ' + C.line + ';flex:none');
    S.inp = el('textarea', 'flex:1;resize:none;height:40px;max-height:110px;border:1px solid ' + C.line + ';background:#0003;color:#fff;border-radius:12px;padding:9px 10px;font:inherit;font-size:14px;box-sizing:border-box');
    S.inp.placeholder = 'Xabar yozing'; S.inp.maxLength = 1000;
    S.inp.oninput = function () { S.err.textContent = ''; S.inp.style.height = '40px'; S.inp.style.height = Math.min(110, S.inp.scrollHeight) + 'px'; if (Date.now() - S.lastTyping > 2500 && S.inp.value.trim()) { S.lastTyping = Date.now(); send({ type: 'pcTyping' }); } };
    S.sendB = el('button', BTN + 'background:' + C.me + ';flex:none', 'Yuborish');
    S.sendB.onclick = doSend;
    S.row.append(S.inp, S.sendB); box.appendChild(S.row);
    var foot = el('div', 'display:flex;justify-content:space-between;gap:8px;padding:0 12px 8px;font-size:12px;flex:none');
    S.left = el('span', 'color:' + C.mut); S.err = el('span', 'color:#ffb4b4;text-align:right');
    foot.append(S.left, S.err); box.appendChild(foot);

    send({ type: 'pcOpen' });
  };
  function close() { if (!S) return; send({ type: 'pcClose' }); if (S.msgs.length) seen(S.msgs[S.msgs.length - 1].id); S.ov.remove(); S = null; if (window.pcBadge) window.pcBadge(); }
  window.pcReopen = function () { if (S && document.getElementById('spPcOv')) send({ type: 'pcOpen' }); };

  function atBottom() { return S.list.scrollHeight - S.list.scrollTop - S.list.clientHeight < 80; }
  function drawDown() { S.down.style.display = S.newBelow ? 'block' : 'none'; S.down.textContent = '↓ ' + S.newBelow + ' yangi xabar'; }
  function setReply(m) {
    S.reply = m; S.rep.style.display = m ? 'flex' : 'none';
    if (m) { S.repT.textContent = 'Javob: ' + m.n + ' — ' + String(m.x || '').slice(0, 60); S.inp.focus(); }
  }
  function doSend() {
    var v = S.inp.value.trim(); if (!v) { S.err.textContent = 'Avval xabar yozing'; return; }
    S.sendB.disabled = true;
    send({ type: 'pcSend', x: v, rp: S.reply ? S.reply.id : undefined });
    S.pendingText = v;
  }
  function drawMe() {
    var me = S.me; if (!me) return;
    S.muteB.textContent = me.quiet ? '🔕' : '🔔';
    S.admB.style.display = me.role ? 'block' : 'none';
    var over = me.left === 0;
    S.wall.style.display = over ? 'flex' : 'none'; S.row.style.display = over || me.guest || me.muted ? 'none' : 'flex';
    S.wallT.textContent = 'Bugungi ' + me.limit + ' ta xabar tugadi. Premium bilan cheksiz yozing.';
    S.left.textContent = me.guest ? 'Yozish uchun Telegram orqali kiring' : me.muted ? 'Sizga chatda yozish vaqtincha taqiqlangan' :
      me.role === 'admin' ? 'Admin: cheklovsiz' : me.role === 'mod' ? 'Moderator: cheklovsiz' : me.pr ? 'Premium: cheksiz' : over ? '' : 'Bugun ' + me.left + ' ta xabar qoldi';
  }
  function drawSub(text) { if (S) S.sub.textContent = text; }
  function subDefault() { if (!S) return; drawSub(S.online ? S.online + ' kishi onlayn · a’zolarni ko‘rish' : 'A’zolarni ko‘rish'); }
  function drawPins() {
    var p = S.pins || []; S.pin.style.display = p.length ? 'block' : 'none'; if (!p.length) return;
    var x = p[S.pinI % p.length]; S.pin.textContent = '📌 ' + (p.length > 1 ? (S.pinI % p.length + 1) + '/' + p.length + ' · ' : '') + x.n + ': ' + x.x;
  }
  function jump(id) { var n = S.list.querySelector('[data-id="' + id + '"]'); if (n) { n.scrollIntoView({ block: 'center' }); n.style.transition = 'background .6s'; n.style.background = '#ffffff1a'; setTimeout(function () { n.style.background = ''; }, 900); } }

  function bubble(m) {
    if (m.s) { var sw = el('div', 'align-self:center;font-size:11px;color:' + C.mut + ';background:#ffffff12;padding:3px 10px;border-radius:10px', m.x); sw.dataset.id = m.id; return sw; }
    var mine = S.me && m.u && m.u === S.me.uid;
    var w = el('div', 'display:flex;gap:8px;align-items:flex-start;border-radius:12px;' + (mine ? 'flex-direction:row-reverse' : '')); w.dataset.id = m.id;
    var av = avatar(m.u, m.n, m.av, 34); av.style.cursor = 'pointer'; av.onclick = function () { if (m.u) openProfile(m.u); }; w.appendChild(av);
    var col = el('div', 'display:flex;flex-direction:column;gap:4px;max-width:78%;min-width:0;align-items:' + (mine ? 'flex-end' : 'flex-start'));
    var b = el('div', 'background:' + (mine ? C.me : C.them) + ';padding:7px 11px;border-radius:14px;font-size:14px;line-height:1.4;cursor:pointer;min-width:0');
    if (!mine) {
      var h = el('div', 'display:flex;align-items:center;gap:6px;margin-bottom:2px');
      var nm = el('span', 'font-size:12px;font-weight:700;color:' + C.acc, m.n); nm.onclick = function (e) { e.stopPropagation(); if (m.u) openProfile(m.u); };
      h.appendChild(nm); var bd = badge(m.role, m.pr); if (bd) h.appendChild(bd); b.appendChild(h);
    }
    if (m.del) { b.appendChild(el('div', 'font-style:italic;color:' + C.mut, 'Xabar o‘chirildi')); }
    else {
      if (m.rp) { var q = el('div', 'font-size:12px;border-left:2px solid ' + C.acc + ';padding-left:7px;margin-bottom:4px;color:#ffffffbf;cursor:pointer'); q.appendChild(el('b', 'display:block;font-size:11px', m.rp.n)); q.appendChild(document.createTextNode(m.rp.x)); q.onclick = function (e) { e.stopPropagation(); jump(m.rp.id); }; b.appendChild(q); }
      b.appendChild(textNode(m.x));
    }
    b.appendChild(el('div', 'font-size:11px;color:' + C.mut + ';text-align:right;margin-top:2px', tm(m.t)));
    b.onclick = function () { if (!m.del) actions(m); };
    col.appendChild(b);
    if (!m.del) {
      var rr = el('div', 'display:flex;gap:4px;flex-wrap:wrap');
      RX.forEach(function (r) {
        var n = (m.r || {})[r[0]] || 0, on = S.my[m.id] === r[0];
        var rb = el('button', 'border:0;border-radius:10px;padding:2px 8px;font-size:12px;cursor:pointer;color:#fff;background:' + (on ? C.me : '#ffffff14'), r[1] + (n ? ' ' + n : ''));
        rb.onclick = function () { send({ type: 'pcReact', id: m.id, k: r[0] }); };
        rr.appendChild(rb);
      });
      col.appendChild(rr);
    }
    w.appendChild(col);
    return w;
  }
  function render(keep) {
    var h0 = S.list.scrollHeight, t0 = S.list.scrollTop, bottom = atBottom();
    S.list.textContent = '';
    if (!S.msgs.length) S.list.appendChild(el('div', 'margin:auto;text-align:center;color:' + C.mut + ';font-size:14px;padding:20px', 'Hozircha xabar yo‘q. Birinchi bo‘lib yozing!'));
    S.msgs.forEach(function (m) { S.list.appendChild(bubble(m)); });
    if (keep === 'top') S.list.scrollTop = S.list.scrollHeight - h0 + t0;
    else if (keep === 'stay' && !bottom) S.list.scrollTop = t0;
    else S.list.scrollTop = S.list.scrollHeight;
  }
  function replaceMsg(m) { for (var i = 0; i < S.msgs.length; i++) if (S.msgs[i].id === m.id) { S.msgs[i] = m; return true; } return false; }

  // ===== xabar menyusi
  function sheetMenu(title, items) {
    var o = el('div', 'position:absolute;inset:0;z-index:5;background:#0009;display:flex;align-items:flex-end');
    var bx = el('div', 'width:100%;background:' + C.card + ';border-radius:18px 18px 0 0;padding:10px 12px calc(12px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:6px;box-sizing:border-box');
    if (title) bx.appendChild(el('div', 'font-size:12px;color:' + C.mut + ';padding:2px 4px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', title));
    items.forEach(function (it) { if (!it) return; var b = el('button', BTN + 'text-align:left;background:' + C.them + ';color:' + (it.red ? '#ffb4b4' : '#fff'), it.t); b.onclick = function () { o.remove(); it.f(); }; bx.appendChild(b); });
    var c = el('button', BTN + 'text-align:left;background:none;color:' + C.mut, 'Bekor qilish'); c.onclick = function () { o.remove(); }; bx.appendChild(c);
    o.appendChild(bx); o.onclick = function (e) { if (e.target === o) o.remove(); }; S.box.appendChild(o); return o;
  }
  function actions(m) {
    var me = S.me || {}, mine = m.u && m.u === me.uid, staff = !!me.role;
    sheetMenu(m.n + ': ' + String(m.x || '').slice(0, 80), [
      me.guest ? null : { t: 'Javob berish', f: function () { setReply(m); } },
      { t: 'Matnni nusxalash', f: function () { try { navigator.clipboard.writeText(m.x || ''); } catch (e) {} } },
      !mine && m.u && !me.guest ? { t: 'Shikoyat qilish', f: function () { send({ type: 'pcReport', id: m.id }); } } : null,
      staff ? { t: 'Tepaga qadash', f: function () { send({ type: 'pcPin', id: m.id, on: true }); } } : null,
      staff && (S.pins || []).some(function (p) { return p.id === m.id; }) ? { t: 'Qadashni olib tashlash', f: function () { send({ type: 'pcPin', id: m.id, on: false }); } } : null,
      staff ? { t: 'Xabarni o‘chirish', red: 1, f: function () { if (confirm('Xabar hamma uchun o‘chirilsinmi?')) send({ type: 'pcDel', id: m.id }); } } : null,
      staff && !mine && m.u && m.role !== 'admin' ? { t: 'Yozishni taqiqlash (1 → 7 → 30 kun)', red: 1, f: function () { if (confirm(m.n + ' chatda yozishdan taqiqlansinmi?')) send({ type: 'pcBan', u: m.u }); } } : null
    ]);
  }

  // ===== a'zolar ro'yxati
  function panel(title) {
    var p = el('div', 'position:absolute;inset:0;z-index:4;background:' + C.bg + ';display:flex;flex-direction:column');
    var h = el('div', 'display:flex;align-items:center;gap:8px;padding:12px;flex:none');
    var bk = el('button', BTN + 'padding:8px 12px;background:' + C.them, '←'); bk.setAttribute('aria-label', 'Orqaga'); bk.onclick = function () { p.remove(); };
    var tt = el('div', 'display:flex;flex-direction:column'); tt.appendChild(el('b', 'font-size:16px', title)); var sub = el('span', 'font-size:12px;color:' + C.mut); tt.appendChild(sub);
    h.append(bk, tt); p.appendChild(h); S.box.appendChild(p);
    return { p: p, sub: sub };
  }
  function openMembers() {
    var P = panel('A’zolar'); S.mem = { q: '', off: 0, P: P };
    var q = el('input', 'margin:0 12px 8px;border:1px solid ' + C.line + ';background:#0003;color:#fff;border-radius:12px;padding:10px;font:inherit;font-size:14px;flex:none'); q.placeholder = 'Ism bo‘yicha qidirish';
    var st; q.oninput = function () { clearTimeout(st); st = setTimeout(function () { S.mem.q = q.value.trim(); S.mem.off = 0; send({ type: 'pcMembers', q: S.mem.q, off: 0 }); }, 300); };
    S.mem.list = el('div', 'flex:1;overflow-y:auto;padding:0 12px 12px');
    P.p.append(q, S.mem.list);
    send({ type: 'pcMembers', q: '', off: 0 });
  }
  function memberRow(x) {
    var r = el('button', 'width:100%;display:flex;align-items:center;gap:10px;padding:9px 0;border:0;border-bottom:1px solid ' + C.line + ';background:none;color:#fff;text-align:left;cursor:pointer;font:inherit');
    var a = el('span', 'position:relative;flex:none'); a.appendChild(avatar(x.u, x.n, x.av, 40));
    if (x.on) a.appendChild(el('span', 'position:absolute;right:-1px;bottom:-1px;width:11px;height:11px;border-radius:6px;background:#22c55e;border:2px solid ' + C.bg));
    var mid = el('span', 'flex:1;min-width:0;display:flex;flex-direction:column');
    var nm = el('span', 'font-size:14px;display:flex;gap:6px;align-items:center;white-space:nowrap;overflow:hidden'); nm.appendChild(el('span', 'overflow:hidden;text-overflow:ellipsis', x.n)); if (x.pr) nm.appendChild(badge('', true));
    mid.append(nm, el('span', 'font-size:12px;color:' + (x.on ? C.acc : C.mut), x.on ? 'onlayn' : ago(x.ls)));
    r.append(a, mid, el('span', 'font-size:12px;color:' + C.mut, 'ELO ' + x.elo));
    r.onclick = function () { profileSheet(x); };
    return r;
  }
  function drawMembers(d) {
    var M = S.mem; if (!M) return;
    if (!M.off) M.list.textContent = '';
    var lm = M.list.querySelector('[data-more]'); if (lm) lm.remove();
    M.P.sub.textContent = d.total + ' a’zo · ' + d.online + ' onlayn';
    [['Adminlar', d.admins], ['Moderatorlar', d.mods], [M.off ? '' : 'A’zolar', d.members]].forEach(function (s) {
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
      mo.onclick = function () { o.remove(); sheetMenu(x.n, [{ t: 'Moderator qilish', f: function () { send({ type: 'pcModSet', u: x.u, on: true }); } }, { t: 'Moderatorlikdan olish', red: 1, f: function () { send({ type: 'pcModSet', u: x.u, on: false }); } }]); };
      bx.appendChild(mo);
    }
    if (me.role && x.u !== me.uid) { var bn = el('button', BTN + 'background:' + C.them + ';color:#ffb4b4', 'Yozishni taqiqlash (1 → 7 → 30 kun)'); bn.onclick = function () { o.remove(); if (confirm('Chatda yozishdan taqiqlansinmi?')) send({ type: 'pcBan', u: x.u }); }; bx.appendChild(bn); }
    var c = el('button', BTN + 'background:none;color:' + C.mut, 'Yopish'); c.onclick = function () { o.remove(); }; bx.appendChild(c);
  }

  // ===== admin / moderator: sozlamalar va jurnal
  function openAdmin() {
    var P = panel('Chat boshqaruvi'), me = S.me || {}; P.sub.textContent = me.role === 'admin' ? 'Admin' : 'Moderator';
    var body = el('div', 'flex:1;overflow-y:auto;padding:0 12px 12px;display:flex;flex-direction:column;gap:10px'); P.p.appendChild(body);
    if (me.role === 'admin') {
      body.appendChild(el('div', 'font-size:13px;color:' + C.mut, 'Oddiy foydalanuvchi uchun kunlik xabar soni (Premium cheksiz):'));
      var lim = el('input', 'border:1px solid ' + C.line + ';background:#0003;color:#fff;border-radius:12px;padding:10px;font:inherit;font-size:14px'); lim.type = 'number'; lim.min = 0; lim.max = 1000;
      body.appendChild(lim);
      body.appendChild(el('div', 'font-size:13px;color:' + C.mut, 'Qo‘shimcha taqiqlangan so‘zlar (har qatorga bittadan):'));
      var wd = el('textarea', 'min-height:90px;border:1px solid ' + C.line + ';background:#0003;color:#fff;border-radius:12px;padding:10px;font:inherit;font-size:14px'); body.appendChild(wd);
      var sv = el('button', BTN + 'background:' + C.acc + ';color:#06210f;font-weight:700', 'Saqlash'); body.appendChild(sv);
      S.cfgUi = { lim: lim, wd: wd };
      sv.onclick = function () { send({ type: 'pcCfg', limit: Number(lim.value), words: wd.value.split('\n') }); };
      send({ type: 'pcCfgGet' });
    }
    body.appendChild(el('div', 'font-size:13px;color:' + C.acc + ';margin-top:6px', 'Moderatsiya jurnali'));
    S.logEl = el('div', 'display:flex;flex-direction:column;gap:6px'); body.appendChild(S.logEl);
    send({ type: 'pcLog' });
  }
  var ACT = { del: 'xabarni o‘chirdi', pin: 'xabarni qadadi', unpin: 'qadashni oldi', ban1: '1 kunga taqiqladi', ban7: '7 kunga taqiqladi', ban30: '30 kunga taqiqladi', 'mod+': 'moderator qildi', 'mod-': 'moderatorlikdan oldi' };

  // ===== serverdan kelgan xabarlar
  window.pcOnMsg = function (m) {
    if (!S) return;
    switch (m.type) {
      case 'pcInit':
        S.msgs = m.msgs || []; S.my = m.my || {}; S.me = m.me; S.pins = m.pins || []; S.online = m.online; S.end = S.msgs.length < 50;
        drawMe(); drawPins(); subDefault(); render(); if (m.last) seen(m.last); try { localStorage.setItem('pcQuiet', m.me && m.me.quiet ? '1' : ''); } catch (e) {} break;
      case 'pcMore':
        S.more = false; S.end = !!m.end; S.msgs = (m.msgs || []).concat(S.msgs); for (var k in m.my) S.my[k] = m.my[k]; render('top'); break;
      case 'pcMsg':
        if (!replaceMsg(m.m)) { var b = atBottom(); S.msgs.push(m.m); render('stay'); if (!b && !(S.me && m.m.u === S.me.uid)) { S.newBelow++; drawDown(); } else S.list.scrollTop = S.list.scrollHeight; }
        seen(m.m.id); break;
      case 'pcSent':
        S.sendB.disabled = false; S.inp.value = ''; S.inp.style.height = '40px'; setReply(null); S.me = m.me; drawMe(); S.list.scrollTop = S.list.scrollHeight; break;
      case 'pcErr':
        S.sendB.disabled = false; S.err.textContent = m.error || 'Xato'; if (m.me) { S.me = m.me; drawMe(); } break;
      case 'pcOk': S.err.style.color = C.acc; S.err.textContent = m.text; setTimeout(function () { if (S) { S.err.textContent = ''; S.err.style.color = '#ffb4b4'; } }, 3500); break;
      case 'pcMe': S.me = m.me; drawMe(); try { localStorage.setItem('pcQuiet', m.me.quiet ? '1' : ''); } catch (e) {} break;
      case 'pcRx': S.msgs.forEach(function (x) { if (x.id === m.id) x.r = m.r; }); render('stay'); break;
      case 'pcMyRx': S.my[m.id] = m.k; render('stay'); break;
      case 'pcDel': S.msgs.forEach(function (x) { if (x.id === m.id) { x.del = 1; x.x = ''; } }); render('stay'); break;
      case 'pcPins': S.pins = m.pins || []; S.pinI = 0; drawPins(); break;
      case 'pcTyping':
        drawSub(m.n + ' yozmoqda…'); clearTimeout(S.typingT); S.typingT = setTimeout(subDefault, 3000); break;
      case 'pcMembers': drawMembers(m); break;
      case 'pcCfg': if (S.cfgUi) { S.cfgUi.lim.value = m.limit; S.cfgUi.wd.value = (m.words || []).join('\n'); } if (S.me) { S.me.limit = m.limit; } break;
      case 'pcLog':
        if (!S.logEl) break; S.logEl.textContent = '';
        if (!(m.log || []).length) S.logEl.appendChild(el('div', 'font-size:13px;color:' + C.mut, 'Hozircha amal yo‘q'));
        (m.log || []).forEach(function (l) { var r = el('div', 'font-size:13px;background:' + C.them + ';border-radius:10px;padding:8px 10px'); r.appendChild(el('div', '', l.byN + ' ' + (ACT[l.a] || l.a) + (l.uN ? ' · ' + l.uN : ''))); r.appendChild(el('div', 'font-size:11px;color:' + C.mut, tm(l.t) + (l.x ? ' · ' + l.x : ''))); S.logEl.appendChild(r); });
        break;
    }
  };
})();
