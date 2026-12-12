// 💬 Yordam yozishmasi (mijoz): foydalanuvchi oynasi — window.spSupport(), admin oynasi — window.spSupportAdmin()
(function () {
  if (window.spSupport) return;
  var tg = window.Telegram && window.Telegram.WebApp;
  function hdr(json) { var h = { 'x-init-data': (tg && tg.initData) || '' }; if (json) h['Content-Type'] = 'application/json'; return h; }
  function api(path, body) {
    return fetch('/api/sup/' + path, { method: body ? 'POST' : 'GET', headers: hdr(!!body), body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error) throw Error(j.error || 'Server bilan aloqa yo‘q'); return j; }); });
  }
  function el(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
  function tm(t) { var d = new Date(t), n = new Date(), p = function (x) { return (x < 10 ? '0' : '') + x; }; var hm = p(d.getHours()) + ':' + p(d.getMinutes()); return d.toDateString() === n.toDateString() ? hm : p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + hm; }
  var C = { bg: '#141040', card: '#1f1a5c', me: '#6d3df2', them: '#2a2470', line: '#ffffff1a', mut: '#ffffffa6', acc: '#8ee6ad' };
  var BTN = 'border:0;border-radius:12px;padding:10px 14px;font:inherit;font-size:14px;cursor:pointer;';

  // rasmni telefonning o'zida siqish (max 1280 px, JPEG)
  function shrink(file, cb) {
    if (!file || !/^image\//.test(file.type)) return cb(Error('Faqat rasm tanlang'));
    var rd = new FileReader();
    rd.onload = function () {
      var im = new Image();
      im.onload = function () {
        var tries = [[1280, .72], [1024, .6], [800, .5]], out = '';
        for (var i = 0; i < tries.length; i++) {
          var k = Math.min(1, tries[i][0] / Math.max(im.width, im.height)), cv = document.createElement('canvas');
          cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          out = cv.toDataURL('image/jpeg', tries[i][1]);
          if (out.length < 450000) break;
        }
        out.length < 590000 ? cb(null, out) : cb(Error('Rasm juda katta'));
      };
      im.onerror = function () { cb(Error('Rasm ochilmadi')); };
      im.src = rd.result;
    };
    rd.readAsDataURL(file);
  }
  var blobs = {};
  function imgEl(id) {
    var box = el('div', 'margin-top:6px;border-radius:10px;overflow:hidden;background:#0003;min-height:60px;max-width:220px;cursor:zoom-in');
    if (blobs[id]) put(blobs[id]); else fetch('/api/sup/img?id=' + encodeURIComponent(id), { headers: hdr() }).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { put(blobs[id] = URL.createObjectURL(b)); }).catch(function () { box.textContent = 'Rasm o‘chirilgan'; box.style.cssText += ';padding:10px;font-size:12px;opacity:.7'; });
    function put(u) { var i = el('img', 'display:block;width:100%'); i.src = u; i.alt = 'Skrinshot'; box.appendChild(i); box.onclick = function () { zoom(u); }; }
    return box;
  }
  function zoom(u) { var o = el('div', 'position:fixed;inset:0;z-index:2147483000;background:#000e;display:flex;align-items:center;justify-content:center'); var i = el('img', 'max-width:100%;max-height:100%'); i.src = u; o.appendChild(i); o.onclick = function () { o.remove(); }; document.body.appendChild(o); }
  // manzil: Telegram kirish ma'lumoti (#tgWebAppData=…) yuborilmaydi
  function page() {
    var h = (location.hash || '').replace(/^#/, '').split('&').filter(function (x) { return x && !/^tgWebApp/i.test(x); }).join('&');
    return (location.pathname + (h ? '#' + h : '')).slice(0, 60);
  }
  function ctx() {
    var c = navigator.connection || {};
    return { ua: navigator.userAgent, ver: window.__spD || '',
      page: page(), scr: screen.width + '×' + screen.height, lang: (window.spLang && window.spLang()) || navigator.language, tz: (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '', net: c.effectiveType || '' };
  }
  function sheet(id) {
    var old = document.getElementById(id); if (old) old.remove();
    var ov = el('div', 'position:fixed;inset:0;z-index:2147482600;background:#0008;display:flex;align-items:flex-end;justify-content:center'); ov.id = id;
    var box = el('div', 'width:100%;max-width:560px;height:92vh;display:flex;flex-direction:column;background:' + C.bg + ';color:#fff;border-radius:20px 20px 0 0;box-sizing:border-box;font-family:system-ui,sans-serif;padding-bottom:env(safe-area-inset-bottom)');
    ov.appendChild(box); document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    return { ov: ov, box: box };
  }
  function head(box, title, sub, onBack, onClose) {
    var h = el('div', 'display:flex;align-items:center;gap:10px;padding:14px 14px 10px;border-bottom:1px solid ' + C.line);
    var b = el('button', 'border:0;background:transparent;color:inherit;font-size:26px;line-height:1;padding:0 6px', '‹'); b.setAttribute('aria-label', 'Orqaga'); b.onclick = onBack;
    var t = el('div', 'flex:1;min-width:0'); t.appendChild(el('b', 'font-size:17px;display:block', title)); var s = el('div', 'font-size:12px;color:' + C.mut, sub || ''); t.appendChild(s);
    var x = el('button', 'border:0;background:transparent;color:inherit;font-size:20px', '✕'); x.setAttribute('aria-label', 'Yopish'); x.onclick = onClose;
    h.append(b, t, x); box.appendChild(h); return { el: h, sub: s };
  }
  // pastki yozish qatori (rasm biriktirish bilan)
  function composer(box, placeholder, onSend) {
    var wrap = el('div', 'border-top:1px solid ' + C.line + ';padding:10px 12px;display:flex;flex-direction:column;gap:8px');
    var prev = el('div', 'display:none;align-items:center;gap:10px;font-size:12px;color:' + C.mut);
    var row = el('div', 'display:flex;align-items:flex-end;gap:8px');
    var file = el('input'); file.type = 'file'; file.accept = 'image/*'; file.style.display = 'none';
    var att = el('button', BTN + 'background:' + C.them + ';color:#fff;padding:10px 12px', 'Rasm'); att.setAttribute('aria-label', 'Rasm biriktirish');
    var ta = el('textarea', 'flex:1;min-height:40px;max-height:120px;resize:none;border:1px solid ' + C.line + ';background:#0003;color:#fff;border-radius:12px;padding:10px;font:inherit;font-size:14px;box-sizing:border-box'); ta.placeholder = placeholder; ta.maxLength = 1500; ta.rows = 1;
    var go = el('button', BTN + 'background:' + C.me + ';color:#fff', 'Yuborish');
    var msg = el('div', 'font-size:12px;min-height:0;color:#ffb4b4'); msg.setAttribute('role', 'status');
    var img = '';
    ta.oninput = function () { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; msg.textContent = ''; };
    att.onclick = function () { file.click(); };
    file.onchange = function () {
      var f = file.files && file.files[0]; file.value = ''; if (!f) return;
      msg.textContent = 'Rasm tayyorlanmoqda…';
      shrink(f, function (e, d) {
        if (e) { msg.textContent = e.message; return; }
        img = d; msg.textContent = '';
        prev.textContent = ''; var th = el('img', 'width:48px;height:48px;object-fit:cover;border-radius:8px'); th.src = d;
        var rm = el('button', BTN + 'background:transparent;color:#ffb4b4;padding:4px 8px', 'Olib tashlash'); rm.onclick = function () { img = ''; prev.style.display = 'none'; };
        prev.append(th, el('span', '', Math.round(d.length * .75 / 1024) + ' KB'), rm); prev.style.display = 'flex';
      });
    };
    go.onclick = function () {
      var v = ta.value.trim();
      if (!v && !img) { msg.textContent = 'Xabar yozing yoki rasm tanlang'; return; }
      go.disabled = true; msg.style.color = C.mut; msg.textContent = 'Yuborilmoqda…';
      onSend(v, img).then(function () { ta.value = ''; ta.oninput(); img = ''; prev.style.display = 'none'; msg.textContent = ''; })
        .catch(function (e) { msg.style.color = '#ffb4b4'; msg.textContent = e.message; }).then(function () { go.disabled = false; });
    };
    row.append(att, ta, go); wrap.append(prev, row, msg, file); box.appendChild(wrap);
    return { ta: ta, wrap: wrap };
  }
  function bubble(m, mine, extra, label) {
    var w = el('div', 'display:flex;flex-direction:column;align-items:' + (mine ? 'flex-end' : 'flex-start'));
    if (label) w.appendChild(el('div', 'font-size:11px;color:' + C.mut + ';margin:0 4px 2px', label));
    var b = el('div', 'max-width:80%;background:' + (mine ? C.me : C.them) + ';padding:8px 12px;border-radius:14px;font-size:14px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere');
    if (m.x) b.appendChild(el('div', '', m.x));
    if (m.img) b.appendChild(imgEl(m.img)); else if (m.gone) b.appendChild(el('div', 'font-size:12px;opacity:.7', '[rasm muddati tugab o‘chirilgan]'));
    b.appendChild(el('div', 'font-size:11px;opacity:.7;margin-top:3px;text-align:right', tm(m.t)));
    w.appendChild(b); if (extra) w.appendChild(extra); return w;
  }

  // ===== Foydalanuvchi oynasi =====
  window.spSupport = function () {
    var S = sheet('spSupOv'), box = S.box, timer = 0, last = -1, topic = '';
    function close() { clearInterval(timer); S.ov.remove(); }
    head(box, 'Taklif va shikoyatlar', 'Javob shu yerda va Telegram botda keladi', function () { close(); if (window.mnOpen) window.mnOpen(); }, close);
    var chips = el('div', 'display:flex;gap:6px;overflow-x:auto;padding:10px 12px 4px;flex:none');
    var list = el('div', 'flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px');
    list.appendChild(el('div', 'opacity:.7;text-align:center;padding:20px', 'Yuklanmoqda…'));
    box.append(chips, list);
    composer(box, 'Xabaringizni yozing…', function (v, img) {
      return api('send', { text: v, img: img || undefined, topic: topic || undefined, ctx: ctx() }).then(function () { load(); });
    });
    var note = el('div', 'font-size:11px;color:' + C.mut + ';padding:0 12px 8px', 'Xato haqida yozsangiz, qaysi sahifada bo‘lganini ayting. Xabar bilan qurilma va ilova versiyasi ham yuboriladi.');
    box.appendChild(note);
    function drawChips(tp) {
      chips.textContent = '';
      tp.forEach(function (t) {
        var c = el('button', BTN + 'padding:6px 12px;font-size:13px;white-space:nowrap;background:' + (topic === t.k ? C.me : C.them) + ';color:#fff', t.n);
        c.onclick = function () { topic = topic === t.k ? '' : t.k; drawChips(tp); }; chips.appendChild(c);
      });
    }
    function draw(d) {
      if (!d.msgs.length && !(d.bc || []).length) { last = -1; list.textContent = ''; var e = el('div', 'margin:auto;text-align:center;color:' + C.mut + ';font-size:14px;line-height:1.6;padding:20px'); e.appendChild(el('b', 'display:block;color:#fff;font-size:16px;margin-bottom:6px', 'Dasturchiga yozing')); e.appendChild(el('span', '', 'Mavzuni tanlang, xabar yozing va kerak bo‘lsa skrinshot biriktiring.')); list.appendChild(e); return; }
      var bc = d.bc || [];
      if (d.msgs.length + bc.length * 1000 === last) return; last = d.msgs.length + bc.length * 1000;
      list.textContent = '';
      bc.forEach(function (m) { list.appendChild(bubble(m, false, null, 'Admin · hammaga')); });
      d.msgs.forEach(function (m) { list.appendChild(bubble(m, m.f === 'u')); });
      list.scrollTop = list.scrollHeight;
    }
    function load() { return api('my').then(function (d) { if (!chips.children.length) drawChips(d.topics || []); draw(d); }).catch(function (e) { list.textContent = e.message; }); }
    load(); timer = setInterval(function () { if (document.getElementById('spSupOv')) load(); else clearInterval(timer); }, 15000);
  };

  // ===== Admin: xabarlar ro'yxati =====
  window.spSupportAdmin = function () {
    var S = sheet('spSupAdmOv'), box = S.box, f = '', q = '', timer = 0;
    function close() { clearInterval(timer); S.ov.remove(); }
    head(box, 'Yordam xabarlari', 'Har bir foydalanuvchining alohida yozishmasi', function () { close(); if (window.spAppSettings) window.spAppSettings(); }, close);
    var bar = el('div', 'padding:10px 12px;display:flex;flex-direction:column;gap:8px;flex:none');
    var search = el('input', 'border:1px solid ' + C.line + ';background:#0003;color:#fff;border-radius:12px;padding:10px;font:inherit;font-size:14px'); search.placeholder = 'Ism, ID yoki matn bo‘yicha qidirish';
    var chips = el('div', 'display:flex;gap:6px;overflow-x:auto');
    var bcBtn = el('button', BTN + 'padding:10px 12px;font-size:14px;background:' + C.me + ';color:#fff', 'Hammaga yozish');
    var bcBox = el('div', 'display:none;flex-direction:column;gap:8px');
    var bcT = el('textarea', 'border:1px solid ' + C.line + ';background:#0003;color:#fff;border-radius:12px;padding:10px;font:inherit;font-size:14px;min-height:70px;resize:vertical'); bcT.maxLength = 1500; bcT.placeholder = 'Barcha foydalanuvchilarga xabar';
    var bcSend = el('button', BTN + 'padding:10px 12px;font-size:14px;background:' + C.acc + ';color:#06210f;font-weight:700', 'Yuborish');
    var bcErr = el('div', 'font-size:12px;color:#ff8a8a');
    var bcList = el('div', 'display:flex;flex-direction:column;gap:6px');
    bcBox.append(bcT, bcSend, bcErr, bcList);
    function bcDraw(l) {
      bcList.textContent = '';
      (l || []).slice().reverse().forEach(function (b) {
        var r = el('div', 'display:flex;gap:8px;align-items:flex-start;font-size:13px;background:' + C.them + ';border-radius:10px;padding:8px 10px');
        var tx = el('div', 'flex:1;white-space:pre-wrap;overflow-wrap:anywhere', b.x); tx.appendChild(el('div', 'font-size:11px;color:' + C.mut + ';margin-top:2px', tm(b.t)));
        var del = el('button', BTN + 'padding:4px 8px;font-size:12px;background:#0003;color:#fff', 'O‘chirish');
        del.onclick = function () { if (!confirm('Bu xabar hammadan o‘chirilsinmi?')) return; api('bcast', { del: b.id }).then(function (d) { bcDraw(d.list); }).catch(function (e) { bcErr.textContent = e.message; }); };
        r.append(tx, del); bcList.appendChild(r);
      });
    }
    bcBtn.onclick = function () { var on = bcBox.style.display === 'none'; bcBox.style.display = on ? 'flex' : 'none'; if (on) api('bcast').then(function (d) { bcDraw(d.list); }).catch(function () {}); };
    bcT.oninput = function () { bcErr.textContent = ''; };
    bcSend.onclick = function () {
      var v = bcT.value.trim(); if (!v) { bcErr.textContent = 'Avval xabar yozing'; return; }
      if (!confirm('Xabar barcha foydalanuvchilarga ko‘rinadi. Yuborilsinmi?')) return;
      bcSend.disabled = true;
      api('bcast', { text: v }).then(function (d) { bcT.value = ''; bcDraw(d.list); }).catch(function (e) { bcErr.textContent = e.message; }).then(function () { bcSend.disabled = false; });
    };
    bar.append(bcBtn, bcBox, search, chips);
    var list = el('div', 'flex:1;overflow-y:auto');
    box.append(bar, list);
    var st; search.oninput = function () { clearTimeout(st); st = setTimeout(function () { q = search.value.trim(); load(); }, 300); };
    var F = [['', 'Hammasi', 'all'], ['unread', 'O‘qilmagan', 'unread'], ['wait', 'Javob kutilmoqda', 'wait'], ['done', 'Hal qilindi', 'done']];
    function drawChips(cnt) {
      chips.textContent = '';
      F.forEach(function (x) {
        var c = el('button', BTN + 'padding:6px 12px;font-size:13px;white-space:nowrap;background:' + (f === x[0] ? C.me : C.them) + ';color:#fff', x[1] + ' ' + (cnt[x[2]] || 0));
        c.onclick = function () { f = x[0]; load(); }; chips.appendChild(c);
      });
    }
    function load() {
      return api('list?f=' + f + '&q=' + encodeURIComponent(q)).then(function (d) {
        drawChips(d.cnt || {}); list.textContent = '';
        if (!d.items.length) { list.appendChild(el('div', 'text-align:center;color:' + C.mut + ';padding:30px', 'Bu yerda hozircha xabar yo‘q')); return; }
        d.items.forEach(function (t) {
          var r = el('div', 'display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid ' + C.line + ';cursor:pointer;' + (t.ua ? 'background:#ffffff0d' : ''));
          var av = el('div', 'width:40px;height:40px;border-radius:50%;background:' + C.them + ';display:flex;align-items:center;justify-content:center;font-weight:600;flex:none', String(t.name || '?').slice(0, 2).toUpperCase());
          var mid = el('div', 'flex:1;min-width:0');
          var nm = el('div', 'font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', t.name); nm.appendChild(el('span', 'font-weight:400;font-size:12px;color:' + C.mut + ';margin-left:6px', 'ID ' + t.uid + (t.ban ? ' · bloklangan' : '')));
          mid.append(nm, el('div', 'font-size:13px;color:' + C.mut + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis', t.prev));
          var rt = el('div', 'text-align:right;flex:none'); rt.appendChild(el('div', 'font-size:11px;color:' + C.mut, tm(t.last)));
          if (t.ua) rt.appendChild(el('span', 'display:inline-block;margin-top:4px;background:#e5484d;color:#fff;font-size:11px;padding:1px 7px;border-radius:10px', String(t.ua)));
          else if (t.st === 'done') rt.appendChild(el('div', 'font-size:11px;color:' + C.acc + ';margin-top:4px', 'Hal qilindi'));
          else if (t.waiting) rt.appendChild(el('div', 'font-size:11px;color:#ffd27a;margin-top:4px', 'Javobsiz'));
          r.append(av, mid, rt); r.onclick = function () { openThread(t.uid, load); }; list.appendChild(r);
        });
      }).catch(function (e) { list.textContent = e.message; });
    }
    load(); timer = setInterval(function () { if (document.getElementById('spSupAdmOv')) { if (!document.getElementById('spSupThOv')) load(); } else clearInterval(timer); }, 20000);
  };

  // ===== Admin: bitta yozishma =====
  function openThread(uid, onBack) {
    var S = sheet('spSupThOv'), box = S.box, quick = [], last = -1;
    S.ov.style.zIndex = '2147482700';
    function close() { clearInterval(timer); S.ov.remove(); if (onBack) onBack(); }
    var H = head(box, 'Yuklanmoqda…', 'ID ' + uid, close, close);
    var tools = el('div', 'display:flex;gap:6px;padding:8px 12px;flex:none;flex-wrap:wrap');
    var bDone = el('button', BTN + 'padding:6px 12px;font-size:13px;background:' + C.them + ';color:#fff', 'Hal qilindi');
    var bBan = el('button', BTN + 'padding:6px 12px;font-size:13px;background:' + C.them + ';color:#fff', 'Bloklash');
    var bNote = el('button', BTN + 'padding:6px 12px;font-size:13px;background:' + C.them + ';color:#fff', 'Eslatma');
    tools.append(bDone, bBan, bNote);
    var notes = el('div', 'padding:0 12px;flex:none;display:flex;flex-direction:column;gap:6px');
    var list = el('div', 'flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px');
    var qr = el('div', 'display:flex;gap:6px;overflow-x:auto;padding:8px 12px 0;flex:none');
    box.append(tools, notes, list, qr);
    var cmp = composer(box, 'Javob yozing…', function (v, img) { return api('reply', { uid: uid, text: v, img: img || undefined }).then(function () { load(); }); });
    var cur = {};
    function set(o) { return api('set', Object.assign({ uid: uid }, o)).then(function () { load(); }).catch(function (e) { alertMsg(e.message); }); }
    function alertMsg(t) { H.sub.textContent = t; }
    bDone.onclick = function () { set({ st: cur.st === 'done' ? 'open' : 'done' }); };
    bBan.onclick = function () { set({ ban: !cur.ban }); };
    bNote.onclick = function () {
      if (notes.querySelector('textarea')) return;
      var t = el('textarea', 'border:1px solid ' + C.line + ';background:#0003;color:#fff;border-radius:10px;padding:8px;font:inherit;font-size:13px'); t.placeholder = 'Faqat admin ko‘radigan eslatma'; t.maxLength = 500;
      var s = el('button', BTN + 'padding:6px 12px;font-size:13px;background:' + C.me + ';color:#fff;align-self:flex-end', 'Saqlash');
      s.onclick = function () { if (t.value.trim()) set({ note: t.value.trim() }); };
      notes.append(t, s); t.focus();
    };
    function drawQuick() {
      qr.textContent = '';
      quick.forEach(function (x) { var c = el('button', BTN + 'padding:6px 10px;font-size:12px;white-space:nowrap;max-width:220px;overflow:hidden;text-overflow:ellipsis;background:#ffffff14;color:#fff', x); c.title = x; c.onclick = function () { cmp.ta.value = x; cmp.ta.oninput(); cmp.ta.focus(); }; qr.appendChild(c); });
      var ed = el('button', BTN + 'padding:6px 10px;font-size:12px;white-space:nowrap;background:transparent;color:' + C.acc, 'Tahrirlash');
      ed.onclick = function () {
        var v = prompt('Tayyor javoblar (har biri yangi qatorda):', quick.join('\n'));
        if (v == null) return;
        api('quick', { list: v.split('\n') }).then(function (d) { quick = d.list; drawQuick(); }).catch(function (e) { alertMsg(e.message); });
      };
      qr.appendChild(ed);
    }
    api('quick').then(function (d) { quick = d.list || []; drawQuick(); }).catch(function () {});
    function ctxLine(c) { if (!c) return null; var p = [c.page && 'Sahifa: ' + c.page, c.ver && 'Versiya: ' + c.ver, c.scr && 'Ekran: ' + c.scr, c.net && 'Internet: ' + c.net, c.lang && 'Til: ' + c.lang, c.ua && c.ua].filter(Boolean); return p.length ? el('div', 'font-size:11px;color:' + C.mut + ';max-width:80%;margin-top:3px;overflow-wrap:anywhere', p.join(' · ')) : null; }
    var TP = { xato: 'Xato', taklif: 'Taklif', tolov: 'To‘lov', shikoyat: 'Shikoyat', savol: 'Savol' };
    function load() {
      return api('thread?uid=' + encodeURIComponent(uid)).then(function (d) {
        cur = d;
        H.el.querySelector('b').textContent = d.name + (d.un ? ' @' + d.un : '');
        var u = d.user || {};
        H.sub.textContent = 'ID ' + d.uid + ' · reyting ' + u.elo + ' · ' + u.games + ' o‘yin' + (u.premium ? ' · Premium' : '') + (d.topic ? ' · ' + (TP[d.topic] || d.topic) : '');
        bDone.textContent = d.st === 'done' ? 'Qayta ochish' : 'Hal qilindi';
        bBan.textContent = d.ban ? 'Blokdan chiqarish' : 'Bloklash';
        notes.textContent = '';
        (d.notes || []).forEach(function (n) {
          var r = el('div', 'background:#ffd27a22;border:1px solid #ffd27a55;border-radius:10px;padding:6px 10px;font-size:12px;display:flex;gap:8px;align-items:flex-start');
          r.append(el('div', 'flex:1;white-space:pre-wrap', n.x + '  · ' + tm(n.t)));
          var x = el('button', 'border:0;background:transparent;color:#ffd27a;font-size:14px', '✕'); x.setAttribute('aria-label', 'Eslatmani o‘chirish'); x.onclick = function () { set({ delNote: n.t }); };
          r.appendChild(x); notes.appendChild(r);
        });
        if (d.msgs.length !== last) {
          last = d.msgs.length; list.textContent = '';
          d.msgs.forEach(function (m) { list.appendChild(bubble(m, m.f === 'a', m.f === 'u' ? ctxLine(m.ctx) : null)); });
          list.scrollTop = list.scrollHeight;
        }
      }).catch(function (e) { alertMsg(e.message); });
    }
    load(); var timer = setInterval(function () { if (document.getElementById('spSupThOv')) load(); else clearInterval(timer); }, 15000);
  }
})();
