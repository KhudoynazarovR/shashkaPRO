/* jamoa.js — Jamoalar: klublar va viloyatlar. Har narsa o'z to'liq sahifasida: ro'yxat → jamoa → turnir, «orqaga» doim bitta qadam.
   Sahifalar: list, club, new (jamoa yaratish), inv (taklif), cap (kapitanlikni berish), tour (jamoaviy turnir ochish), join (qaysi jamoa uchun).
   Server: clubs.js, lobby.js (lbClub*, lbClubTours, lbTOne). Havola: startapp=klub_<id> */
;(function () {
  if (window.spJamoa) return;
  var ST = [], O = null, ER = '', CT = {}, FOUND = { rows: [], end: false }, LT = 'my', CTB = 't', F = null, N = null, Q = '', seenS = '', NP = 60, askC = null;
  function S() { return (window.__lb && window.__lb.S) || {}; }
  function send(m) { if (window.__lb) window.__lb.send(m); }
  function me() { return String((S().me || {}).uid || ''); }
  function adm() { return !!(S().me && S().me.adm); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function f2(n) { return (n < 10 ? '0' : '') + n; }
  function isReg(id) { return /^reg_/.test(id || ''); }
  var COLS = ['#a87a22', '#3d5bbf', '#1e7d5e', '#9a3f63', '#7a4bb3', '#a2422b'];
  function plain(n) { return String(n || '').replace(/^[^\p{L}\p{N}]+/u, ''); }
  function abbr(n) { return plain(n).split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return Array.from(x)[0]; }).join('').toUpperCase() || '?'; }
  function logo(c, k) { return '<span class="j-lg' + (k ? ' ' + k : '') + '" style="background:' + E(c.col || '#3d5bbf') + '">' + (c.img ? '<img src="' + E(c.img) + '" alt="">' : c.hasImg ? '<img src="/api/clubav/' + encodeURIComponent(c.id) + '?v=' + (c.iv || 0) + '" alt="" onerror="this.remove()">' : '') + E(isReg(c.id) ? String(c.id).slice(4).toUpperCase() : abbr(c.name)) + '</span>'; }
  function av(u, n, on) { return '<span class="j-av" style="background:' + COLS[(Number(String(u).slice(-3)) || 0) % 6] + '">' + E(abbr(n).charAt(0)) + (/^\d+$/.test(String(u)) ? '<img src="/api/av/' + encodeURIComponent(u) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + (on ? '<i></i>' : '') + '</span>'; }
  function clubs() { var has = {}, A = (S().clubs || []).slice(); A.forEach(function (c) { has[c.id] = 1; }); FOUND.rows.forEach(function (c) { if (!has[c.id]) { has[c.id] = 1; A.push(c); } }); return A; }
  function cur() { return ST[ST.length - 1] || null; }
  function cid() { for (var i = ST.length - 1; i >= 0; i--) if (ST[i].p === 'club') return ST[i].id; return ''; }
  function club(id) { var o = S().clubOne; return o && o.id === id ? o : clubs().filter(function (c) { return c.id === id; })[0] || null; }
  function when(t) { var d = new Date(t), n = new Date(), a = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(), k = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - a) / 864e5); return (k === 0 ? 'Bugun' : k === 1 ? 'Ertaga' : k === -1 ? 'Kecha' : f2(d.getDate()) + '.' + f2(d.getMonth() + 1) + '.' + d.getFullYear()) + ', ' + f2(d.getHours()) + ':' + f2(d.getMinutes()); }
  function tcT(tc) { var p = String(tc || '').split('+'), m = Number(p[0]) || 0; return (m > 0 && m < 1 ? m * 60 + ' s' : m) + '+' + (p[1] || 0); }
  function link(id) { return (window.TG_APP_LINK || 'https://t.me/DraughtsPRObot/play').replace(/\/$/, '') + '?startapp=klub_' + id; }
  function rate(t) { var p = String(t || '3+2').split('+'), e = (+p[0]) * 60 + (+p[1]) * 40; return e < 180 ? 'Bullet' : e < 480 ? 'Blits' : 'Rapid'; }

  function css() {
    if (document.getElementById('jmCss')) return; var s = document.createElement('style'); s.id = 'jmCss';
    s.textContent = '#jmO{position:fixed;inset:0;z-index:100000;background:#101126;color:#f1f1fa;display:flex;flex-direction:column;font:15px/1.35 system-ui,Roboto,sans-serif}#jmO *{box-sizing:border-box}' +
      '#jmO button{font:inherit!important;color:#f1f1fa!important;background:#262a55!important;border:0!important;border-radius:9px!important;min-height:44px!important;padding:9px 12px!important;margin:0!important;cursor:pointer;box-shadow:none!important;text-shadow:none!important;width:auto;text-align:center}#jmO button.jg{background:#4f8a24!important;font-weight:700!important;border-bottom:3px solid #37631a!important}#jmO button.r{color:#ff9a9a!important}#jmO button:disabled{opacity:.55}#jmO button.w{width:100%}' +
      '#jmT{flex:none;display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px 8px;background:#171938;min-height:60px}#jmT b{flex:1;min-width:0;font-size:19px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#jmT .bk{width:44px;padding:0!important;font-size:20px!important}' +
      '#jmB{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 16px)}#jmF{flex:none;padding:8px 12px calc(env(safe-area-inset-bottom,0px) + 8px);background:#171938}#jmF:empty{display:none}' +
      '#jmO .j-m{color:#aeb1da;font-size:13px}#jmO .j-e{color:#ffcf6e;font-weight:700}#jmO .j-n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}#jmO .j-p{padding:10px 12px}#jmO .j-sb{padding:16px 12px 8px;font-weight:700;font-size:16px}' +
      '#jmO .j-rw{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px!important;border-bottom:1px solid #22254c!important;text-align:left;border-radius:0!important;background:none!important;font-weight:400!important}#jmO .j-rw .j-t{font-weight:600;overflow-wrap:anywhere}' +
      '#jmO .j-lg{position:relative;overflow:hidden;width:46px;height:46px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;flex:none;color:#fff}#jmO .j-lg img,#jmO .j-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit}#jmO .j-lg.b{width:84px;height:84px;font-size:25px;border-radius:14px;border:4px solid #101126}' +
      '#jmO .j-av{position:relative;width:42px;height:42px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-weight:700;flex:none}#jmO .j-av i{position:absolute;right:-3px;bottom:-3px;width:12px;height:12px;border-radius:50%;background:#6cc04a;border:2px solid #101126}' +
      '#jmO .j-cv{height:84px;background-color:#23285c;background-image:conic-gradient(#2e3573 25%,transparent 0 50%,#2e3573 0 75%,transparent 0);background-size:42px 42px}#jmO .j-id{display:flex;align-items:flex-end;gap:12px;padding:0 12px;margin-top:-40px;position:relative}#jmO .j-id .j-h{font-size:21px;font-weight:700;overflow-wrap:anywhere;line-height:1.15}' +
      '#jmO .j-st{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:12px;border:solid #2a2e5c;border-width:1px 0}#jmO .j-st div{text-align:center;padding:9px 2px}#jmO .j-st div+div{border-left:1px solid #2a2e5c}#jmO .j-st b{display:block;font-size:19px}' +
      '#jmO .j-nv{display:flex;background:#171938;position:sticky;top:0;z-index:2}#jmO .j-nv button{flex:1;min-width:0;background:none!important;border-radius:0!important;border-bottom:3px solid transparent!important;padding:10px 2px!important;color:#aeb1da!important;font-size:14px!important}#jmO .j-nv button.on{border-bottom-color:#7fb847!important;color:#fff!important;font-weight:700!important}#jmO .j-nv em{font-style:normal;background:#b33430;border-radius:9px;padding:1px 6px;font-size:12px;margin-left:4px}' +
      '#jmO .j-cd{background:#1c1f45;padding:14px 12px;border-top:3px solid #7fb847;margin-bottom:8px}#jmO .j-tg{display:inline-block;background:#2b3066;border-radius:5px;padding:3px 8px;font-size:12px;margin:0 4px 4px 0}#jmO .j-pl{width:42px;height:42px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:18px;flex:none;background:#2b3066}#jmO .j-pl.p1{background:#c9982f;color:#14110a}#jmO .j-pl.p2{background:#8f98ac;color:#14110a}#jmO .j-pl.p3{background:#a5683b;color:#14110a}' +
      '#jmO .j-br{display:block;height:5px;background:#2b3066;border-radius:3px;margin-top:4px;overflow:hidden}#jmO .j-br i{display:block;height:5px;border-radius:3px;background:#5a62b8}#jmO .j-br i.on{background:#7fb847}' +
      '#jmO .j-ms{background:#1f2350;border-radius:4px 12px 12px 12px;padding:8px 11px;max-width:84%;align-self:flex-start;overflow-wrap:anywhere}#jmO .j-ms.i{background:#35601a;border-radius:12px 4px 12px 12px;align-self:flex-end}' +
      '#jmO input,#jmO textarea,#jmO select{width:100%;min-height:44px;background:#1c1f45!important;color:#fff!important;color-scheme:dark;border:1px solid #343974!important;border-radius:9px!important;padding:10px 12px!important;margin:0!important;font:inherit!important;font-size:16px!important}#jmO textarea{min-height:76px;resize:none}#jmO input[type=checkbox]{width:22px;min-height:22px;height:22px;flex:none;padding:0!important}#jmO label{display:block;margin:12px 0 5px;font-size:14px;color:#cfd2f5}#jmO .j-ck{display:flex;align-items:center;gap:10px;margin:0;min-height:44px;color:#fff;font-size:15px}' +
      '#jmO .j-f2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px}#jmO .j-ch{display:flex;flex-wrap:wrap;gap:6px}#jmO .j-ch button.on{background:#4f8a24!important}#jmO .j-cl{width:44px!important;padding:0!important;border:3px solid transparent!important}#jmO .j-cl.on{border-color:#fff!important}#jmO .j-op{display:block;width:100%;text-align:left;margin-bottom:6px!important;border:2px solid transparent!important}#jmO .j-op.on{border-color:#7fb847!important}#jmO .j-er{color:#ff9a9a;font-size:14px;min-height:20px;padding:4px 0}#jmO .j-u{background:#1c1f45;border-radius:9px;padding:11px;font-size:13px;overflow-wrap:anywhere;margin-bottom:8px;user-select:all;-webkit-user-select:all}#jmO .j-fx{display:flex;gap:8px}#jmO .j-fx>*{flex:1}' +
      '#jmA{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.6);display:flex;align-items:flex-end}#jmA>div{width:100%;background:#1c1f45;border-radius:16px 16px 0 0;padding:18px 14px calc(env(safe-area-inset-bottom,0px) + 14px)}#jmA button{width:100%;margin-top:8px!important}';
    document.head.appendChild(s);
  }

  // ---------- sahifalar: har biri { t: sarlavha, x: o'ngdagi tugma, b: ichi, f: pastki qism }
  function row(c) { return '<button class="j-rw" data-go="club" data-id="' + E(c.id) + '">' + logo(c) + '<span class="j-n"><span class="j-t">' + E(plain(c.name) || c.name) + '</span><br><span class="j-m">' + (c.count || 0) + ' a‘zo' + (c.open === false ? ' · yopiq' : '') + (c.requested ? ' · so‘rov yuborilgan' : '') + (c.pendN ? ' · ' + c.pendN + ' ta so‘rov' : '') + '</span></span><span class="j-e">' + (c.elo || 1000) + '</span><span>›</span></button>'; }
  function byElo(a, b) { return (b.elo || 1000) - (a.elo || 1000) || (b.count || 0) - (a.count || 0); }
  function listRows() {
    var q = Q.trim().toLowerCase(), A = clubs().filter(function (c) { return c.id !== 'cbots' || adm(); });
    A = q ? A.filter(function (c) { return String(c.name).toLowerCase().indexOf(q) >= 0; }) : LT === 'my' ? A.filter(function (c) { return c.joined || c.requested; }) : A.filter(function (c) { return LT === 'vil' ? isReg(c.id) : !isReg(c.id); });
    A.sort(byElo); var h = A.map(row).join('');
    if (!h) h = '<div class="j-p j-m">' + (q ? 'Topilmadi' : LT === 'my' ? 'Hali jamoangiz yo‘q. Viloyatingizni profilda tanlang, klubga qo‘shiling yoki o‘zingiz jamoa yarating.' : 'Hali klub yo‘q') + '</div>';
    if (!q && LT === 'kl' && !FOUND.end && (S().clubs || []).length >= 60) h += '<div class="j-p"><button class="w" data-a="more">Yana ko‘rsatish</button></div>';
    if (!q && LT === 'my' && A.length) h += '<div class="j-p j-m">Bir kishi viloyatidan tashqari 5 tagacha jamoada bo‘la oladi.</div>';
    return h;
  }
  function pgList() { return { t: 'Jamoalar', x: '<button class="jg" data-go="new">Jamoa yaratish</button>', b: '<div class="j-p"><input id="jmQ" placeholder="Jamoa qidirish…" aria-label="Jamoa qidirish" value="' + E(Q) + '"></div><div class="j-nv">' + [['my', 'Mening'], ['vil', 'Viloyatlar'], ['kl', 'Klublar']].map(function (x) { return '<button data-lt="' + x[0] + '" class="' + (LT === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div><div id="jmL">' + listRows() + '</div>' }; }

  function tourRow(t, id) {
    var st = t.status === 'finished', tm = t.teams || [], mx = Math.max(1, (tm[0] || {}).score || 0), op = cur().op === t.id;
    if (!st) return '<button class="j-rw" data-t="' + E(t.id) + '"><span class="j-n"><span class="j-t">' + E(t.name) + '</span><br><span class="j-m">' + (t.status === 'running' ? 'Ketmoqda' : when(t.startAt)) + ' · ' + (t.type === 'arena' ? 'Arena' : 'Swiss') + ' ' + tcT(t.tc) + ' · ' + t.n + ' kishi</span></span><span>›</span></button>';
    return '<div class="j-rw" role="button" tabindex="0" data-op="' + E(t.id) + '" aria-expanded="' + op + '" style="align-items:flex-start;cursor:pointer"><span class="j-pl j-p' + (t.place <= 3 ? t.place : 0) + '">' + (t.place || '–') + '</span><span class="j-n"><span class="j-t">' + E(t.name) + '</span><br><span class="j-m">' + when(t.at || t.startAt).split(',')[0] + ' · ' + (t.type === 'arena' ? 'Arena' : 'Swiss') + ' ' + tcT(t.tc) + (t.pos === 'idf' ? ' · IDF 780' : t.pos === 'chk' ? ' · Checkers' : '') + '</span>' +
      (op ? tm.map(function (k) { var my = k.id === id; return '<span style="display:block;margin-top:8px"><span style="display:flex;font-size:14px"><span class="j-n"' + (my ? ' style="font-weight:700"' : '') + '>' + E(plain(k.name)) + '</span><span>' + k.score + '</span></span><span class="j-br"><i class="' + (my ? 'on' : '') + '" style="width:' + Math.round(k.score / mx * 100) + '%"></i></span></span>'; }).join('') + '<button class="w" style="margin-top:12px!important" data-t="' + E(t.id) + '">To‘liq natija</button>' : '') + '</span><span class="j-e" style="font-size:18px">' + t.score + '</span></div>';
  }
  function canTour(c) { return isReg(c.id) ? adm() : !!c.isAdmin; }
  function pgClub(c0) {
    var id = c0.id, c = club(id); if (!c) return { t: 'Jamoa', b: '<div class="j-p j-m">' + (S().clubs ? 'Jamoa topilmadi yoki yopilgan' : 'Yuklanmoqda…') + '</div>' };
    var full = !!c.members, rg = isReg(id), T = CT[id], mng = full && (c.canEdit || c.isAdmin), h = '<div class="j-cv"></div><div class="j-id">' + logo(c, 'b') + '<span class="j-n" style="padding-bottom:3px"><span class="j-h">' + E(plain(c.name)) + '</span><br><span class="j-m">' + (rg ? 'Viloyat jamoasi' : c.open === false ? 'Yopiq jamoa' : 'Ochiq jamoa') + ' · Kapitan: ' + E(c.cap && c.cap.name || 'tayinlanmagan') + '</span></span></div>';
    if (c.desc) h += '<div class="j-p j-m" style="padding-bottom:0;white-space:pre-wrap;overflow-wrap:anywhere">' + E(c.desc) + '</div>';
    h += '<div class="j-st"><div><b class="j-e">' + (c.elo || 1000) + '</b><span class="j-m">ball</span></div><div><b>' + (c.place || '–') + '</b><span class="j-m">o‘rin</span></div><div><b>' + (c.count || 0) + '</b><span class="j-m">a‘zo</span></div><div><b>' + (c.tw || 0) + '</b><span class="j-m">g‘alaba</span></div></div>';
    var nx = T && T.open && T.open[0], bt = '';
    if (canTour(c)) bt = '<button class="jg w" data-go="tour">' + (rg ? 'Viloyatlar turniri ochish' : 'Jamoaviy turnir ochish') + '</button>';
    else if (rg) bt = c.joined ? '' : '<div class="j-m">Bu jamoaga profilida shu viloyatni tanlaganlar o‘zi qo‘shiladi.</div>';
    else if (c.requested) bt = '<button class="w" disabled>So‘rov yuborildi, kapitan javobi kutilmoqda</button>';
    else if (!c.joined) bt = '<button class="jg w" data-a="join">' + (c.open === false ? 'So‘rov yuborish' : 'Jamoaga qo‘shilish') + '</button>' + (c.open === false ? '<div class="j-m" style="padding-top:6px">Kapitan qabul qilgandan keyin jamoaga kirasiz.</div>' : '');
    if (bt) h += '<div class="j-p">' + bt + '</div>';
    h += '<div class="j-nv">' + [['t', 'Turnirlar'], ['a', 'A‘zolar'], ['c', 'Chat']].concat(mng ? [['b', 'Boshqaruv']] : []).map(function (x) { return '<button data-ct="' + x[0] + '" class="' + (CTB === x[0] ? 'on' : '') + '">' + x[1] + (x[0] === 'b' && (c.pend || []).length ? '<em>' + c.pend.length + '</em>' : '') + '</button>'; }).join('') + '</div>';
    var f = '';
    if (CTB === 't') {
      if (!T) h += '<div class="j-p j-m">Yuklanmoqda…</div>';
      else {
        if (nx) { var inn = (S().tournaments || []).some(function (t) { return t.id === nx.id && (t.players || []).some(function (p) { return String(p.uid) === me() && !p.withdrawn; }); });
          h += '<div class="j-cd"><div class="j-fx" style="align-items:flex-start"><span class="j-n" style="flex:1"><span class="j-m">' + (nx.status === 'running' ? 'Hozir ketmoqda' : 'Keyingi turnir') + '</span><br><span style="font-size:19px;font-weight:700;overflow-wrap:anywhere">' + E(nx.name) + '</span></span><span style="flex:none;text-align:right"><span class="j-e">' + when(nx.startAt).split(', ')[1] + '</span><br><span class="j-m">' + when(nx.startAt).split(',')[0] + '</span></span></div><div style="margin:10px 0 6px"><span class="j-tg">' + tcT(nx.tc) + ' ' + rate(nx.tc) + '</span>' + (nx.pos === 'idf' ? '<span class="j-tg">IDF 780</span>' : nx.pos === 'chk' ? '<span class="j-tg">Checkers</span>' : '') + '<span class="j-tg">' + (nx.type === 'arena' ? 'Arena ' + nx.dur + ' daqiqa' : 'Swiss' + (nx.rounds ? ' ' + nx.rounds + ' tur' : '')) + '</span>' + (nx.prize ? '<span class="j-tg">' + nx.prize + ' tanga</span>' : '') + '</div><div class="j-m" style="margin-bottom:10px">' + nx.teams.length + ' jamoa · ' + nx.n + ' kishi yozildi</div><div class="j-fx">' + (inn ? '<button data-t="' + E(nx.id) + '">Yozilgansiz, ochish</button>' : '<button class="jg" data-tj="' + E(nx.id) + '">Qatnashish</button>') + '<button data-tls="' + E(nx.id) + '">Ulashish</button></div></div>'; }
        if (T.open.length > 1) h += '<div class="j-sb">Kutilayotgan</div>' + T.open.slice(1).map(function (t) { return tourRow(t, id); }).join('');
        h += '<div class="j-sb">Natijalar</div>' + (T.fin.map(function (t) { return tourRow(t, id); }).join('') || '<div class="j-p j-m" style="padding-top:0">Hali tugagan turnir yo‘q</div>');
        if (T.fin.length < T.total) h += '<div class="j-p"><button class="w" data-a="tmore">Yana ko‘rsatish (' + (T.total - T.fin.length) + ')</button></div>';
      }
    } else if (CTB === 'a') {
      if (!full) h += '<div class="j-p j-m">Yuklanmoqda…</div>';
      else { h += c.members.map(function (m, i) { var cp = c.cap && String(c.cap.uid) === String(m.uid); return '<div class="j-rw"><span class="j-m" style="width:20px;text-align:right">' + (i + 1) + '</span>' + av(m.uid, m.name, m.on) + '<span class="j-n" data-ju="' + E(m.uid) + '" style="cursor:pointer"><span class="j-t">' + E(m.name) + (String(m.uid) === me() ? ' (siz)' : '') + '</span><br><span class="j-m">' + [cp ? 'Kapitan' : m.admin && !rg ? 'Admin' : '', m.on ? 'onlayn' : ''].filter(Boolean).join(' · ') + '</span></span><span class="j-e">' + (m.elo || '') + '</span>' + (!rg && (c.isAdmin && !cp && String(m.uid) !== me() && (c.isMe || !m.admin)) ? '<button data-mm="' + E(m.uid) + '" aria-label="' + E(m.name) + ' uchun amallar" style="width:44px;padding:0!important">⋯</button>' : '') + '</div>'; }).join(''); if (c.members.length < c.count) h += '<div class="j-p"><button class="w" data-a="mmore">Yana ko‘rsatish (' + (c.count - c.members.length) + ')</button></div>'; }
    } else if (CTB === 'c') {
      if (!c.joined) h += '<div class="j-p j-m">Chatni faqat jamoa a‘zolari ko‘radi.</div>';
      else { h += '<div style="display:flex;flex-direction:column;gap:8px;padding:14px 12px">' + ((c.chat || []).map(function (x) { var my = String(x.uid) === me(); return '<div class="j-ms' + (my ? ' i' : '') + '">' + (my ? '' : '<span class="j-e" style="font-size:13px">' + E(x.name) + '</span><br>') + E(x.text) + '</div>'; }).join('') || '<span class="j-m">Hali xabar yo‘q. Birinchi bo‘lib yozing.</span>') + '</div>'; f = '<div class="j-fx"><input id="jmC" maxlength="300" placeholder="Xabar yozing…" aria-label="Xabar" autocomplete="off"><button class="jg" style="flex:none" data-a="say">Yuborish</button></div>'; }
    } else if (CTB === 'b' && mng) {
      if ((c.pend || []).length) h += '<div class="j-sb">Qo‘shilish so‘rovlari</div>' + c.pend.map(function (p) { return '<div class="j-rw">' + av(p.uid, p.name) + '<span class="j-n"><span class="j-t">' + E(p.name) + '</span><br><span class="j-m"><span class="j-e">' + (p.elo || '') + '</span>' + (p.reg ? ' · ' + E(p.reg) : '') + '</span></span><button data-pn="' + E(p.uid) + '">Rad</button><button class="jg" data-py="' + E(p.uid) + '">Qabul</button></div>'; }).join('') + (c.pend.length > 1 ? '<div class="j-p"><button class="w" data-a="pall">Hammasini qabul qilish</button></div>' : '');
      h += '<div class="j-sb">Jamoa</div><div class="j-p j-f2" style="gap:8px;padding-top:0"><button data-a="img">Rasm</button><button data-a="bio">Tavsif</button><button data-a="call">A‘zolarni chaqirish</button>' + (rg ? (c.isMe || adm() ? '<button data-go="cap">' + (c.isMe ? 'Kapitanlikni berish' : 'Kapitan tayinlash') + '</button>' : '') : '<button data-go="inv">Taklif havolasi</button><button data-a="opn">' + (c.open === false ? 'Ochiq qilish' : 'Yopiq qilish') + '</button>' + (c.isMe ? '<button data-go="cap">Kapitanlikni berish</button><button class="r" style="grid-column:1/-1" data-a="dis">Jamoani yopish</button>' : '')) + '</div>';
    }
    if (c.joined && !rg && CTB === 'a') h += '<div class="j-p"><button class="r w" data-a="leave">Jamoadan chiqish</button></div>';
    return { t: plain(c.name), x: '<button data-' + (rg || !full ? 'a="sh"' : 'go="inv"') + '>' + (rg ? 'Ulashish' : 'Taklif') + '</button>', b: h, f: f };
  }
  function pgInv() { var c = club(cid()) || {}; return { t: 'Jamoaga taklif', b: '<div class="j-p"><div style="font-size:18px;font-weight:700;margin-bottom:4px">' + (cur().made ? 'Jamoa tayyor. Endi a‘zolarni chaqiring' : E(plain(c.name))) + '</div><div class="j-m" style="margin-bottom:12px">' + (c.open === false ? 'Havolani bosgan odam jamoani ochadi va so‘rov yuboradi, siz qabul qilasiz.' : 'Havolani bosgan odam to‘g‘ri shu jamoaga kiradi.') + '</div><div class="j-u">' + E(link(cid())) + '</div><div class="j-fx"><button data-a="cp">Nusxa olish</button><button class="jg" data-a="sh">Telegramda yuborish</button></div>' + (cur().made ? '<button class="w" style="margin-top:10px!important" data-b="1">Jamoani ochish</button>' : '') + '</div>' }; }
  function pgCap() {
    var c = club(cid()) || {}, k = cur().k, L = (c.members || []).filter(function (m) { return String(m.uid) !== me(); }), s = L.filter(function (m) { return String(m.uid) === k; })[0];
    return { t: 'Yangi kapitan', b: L.map(function (m) { return '<button class="j-rw" data-k="' + E(m.uid) + '"' + (String(m.uid) === k ? ' style="background:#26401a!important"' : '') + '>' + av(m.uid, m.name, m.on) + '<span class="j-n"><span class="j-t">' + E(m.name) + '</span><br><span class="j-m">' + (m.admin && !isReg(c.id) ? 'Admin' : 'A‘zo') + '</span></span><span class="j-e">' + (m.elo || '') + '</span></button>'; }).join('') || '<div class="j-p j-m">Jamoada boshqa a‘zo yo‘q. Avval a‘zo chaqiring.</div>', f: s ? '<div style="margin-bottom:8px">' + E(s.name) + ' kapitan bo‘ladi' + (isReg(c.id) ? '.' : ', siz admin bo‘lib qolasiz.') + '</div><button class="jg w" data-a="cap">Kapitanlikni berish</button>' : '' };
  }
  function pgNew() {
    return { t: 'Yangi jamoa', b: '<div class="j-cv"></div><div class="j-id"><span id="jmNl">' + logo({ id: '', name: N.name, col: N.col, img: N.img }, 'b') + '</span><span class="j-n" style="padding-bottom:3px"><span class="j-h" id="jmNn">' + E(N.name || 'Jamoa nomi') + '</span><br><span class="j-m">' + (N.open ? 'Ochiq' : 'Yopiq') + ' jamoa · Kapitan siz</span></span></div><div class="j-p"><label for="jmN1">Nomi</label><input id="jmN1" maxlength="40" placeholder="Masalan, Qiziriq yulduzlari" value="' + E(N.name) + '"><label>Belgisi</label><div class="j-ch">' + COLS.map(function (c, i) { return '<button class="j-cl' + (c === N.col ? ' on' : '') + '" data-col="' + c + '" aria-label="' + (i + 1) + '-rang" style="background:' + c + '!important"></button>'; }).join('') + '<button style="flex:1 1 100%" data-a="img">' + (N.img ? 'Rasmni almashtirish' : 'Yoki rasm yuklash') + '</button></div><label for="jmN2">Tavsif, ixtiyoriy</label><textarea id="jmN2" maxlength="300" placeholder="Mashg‘ulot vaqti, qoidalar, maqsad…">' + E(N.desc) + '</textarea><label>Kim qo‘shila oladi</label><button class="j-op' + (N.open ? ' on' : '') + '" data-on="1">Ochiq<br><span class="j-m">Hamma darhol qo‘shiladi</span></button><button class="j-op' + (N.open ? '' : ' on') + '" data-on="0">Yopiq<br><span class="j-m">Kapitan so‘rovni tasdiqlaydi</span></button></div>', f: '<div class="j-er" id="jmE" aria-live="polite">' + E(ER) + '</div><button class="jg w" data-a="make">Jamoani yaratish</button>' };
  }
  function opts(L, v) { return L.map(function (x) { return '<option value="' + x[0] + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + x[1] + '</option>'; }).join(''); }
  function sel(k, l, L) { return '<div><label for="jmf' + k + '">' + l + '</label><select id="jmf' + k + '" data-f="' + k + '">' + opts(L, F[k]) + '</select></div>'; }
  function teamChips() { var q = (F.q || '').toLowerCase(), A = clubs().filter(function (c) { return !isReg(c.id) && c.id !== cid() && (c.id !== 'cbots' || adm()); }).sort(function (a, b) { return (F.T[b.id] ? 1 : 0) - (F.T[a.id] ? 1 : 0) || byElo(a, b); }).filter(function (c) { return F.T[c.id] || !q || String(c.name).toLowerCase().indexOf(q) >= 0; }).slice(0, 24); return A.map(function (c) { return '<button data-tm="' + E(c.id) + '" class="' + (F.T[c.id] ? 'on' : '') + '">' + E(plain(c.name)) + '</button>'; }).join('') || '<span class="j-m">Topilmadi</span>'; }
  function pgTour() {
    var c = club(cid()) || {}, rg = isReg(c.id), ar = F.kind === 'arena', p = Math.floor(+F.prize) || 0, g = Math.floor(p * .6), q = p - g;
    return { t: rg ? 'Viloyatlar turniri' : 'Jamoaviy turnir', b: '<div class="j-p"><label for="jmfname" style="margin-top:0">Nomi</label><input id="jmfname" data-f="name" maxlength="30" value="' + E(F.name) + '"><div class="j-f2">' + sel('kind', 'Tizim', [['arena', 'Arena'], ['swiss', 'Swiss']]) + '<div><label>Vaqt va pozitsiya</label><button class="w" data-a="tc">' + tcT(F.tc) + ' · ' + (F.pos === 'idf' ? 'IDF 780' : 'Standart') + '</button></div></div><label for="jmfat">Aniq sana va vaqt</label><input id="jmfat" type="datetime-local" data-f="at" value="' + E(F.at) + '"><div class="j-f2">' + (ar ? sel('dur', 'Davomiyligi', [20, 30, 45, 60, 80, 100, 120].map(function (x) { return [x, x + ' daqiqa']; })) : sel('rounds', 'Turlar', [3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (x) { return [x, x + ' tur']; }))) + sel('lead', 'Hisobga kiradi', [1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map(function (x) { return [x, x + ' kishi']; })) + '</div>' +
      (rg ? '<label>Jamoalar</label><div>Hamma viloyatlar</div>' : '<label for="jmfq">Raqib jamoalar (' + Object.keys(F.T).length + ' ta tanlangan)</label>' + (clubs().length > 30 ? '<input id="jmfq" placeholder="Qidirish…" value="' + E(F.q || '') + '" style="margin-bottom:8px!important">' : '') + '<div class="j-ch" id="jmTm">' + teamChips() + '</div>') +
      '<label for="jmfprize">Mukofot, tanga</label><input id="jmfprize" type="number" inputmode="numeric" min="' + (adm() ? 0 : 100) + '" data-f="prize" value="' + E(F.prize) + '"><div class="j-m" id="jmP" style="padding-top:6px">' + prizeT() + '</div><button class="w" style="margin-top:12px!important" data-a="adv" aria-expanded="' + !!F.adv + '">Qo‘shimcha sozlamalar ' + (F.adv ? '−' : '+') + '</button>' +
      (F.adv ? '<div class="j-f2" style="margin-top:6px">' + [['rated', 'Reytingli'], ['bz', 'Berserk'], ['chat', 'Chat']].concat(ar ? [] : [['fire', 'Olovli o‘yin']]).map(function (x) { return '<label class="j-ck"><input type="checkbox" data-f="' + x[0] + '"' + (F[x[0]] ? ' checked' : '') + '>' + x[1] + '</label>'; }).join('') + '</div>' + (ar ? sel('mg', 'Ishtirok sharti', [[0, 'Shartsiz'], [5, 'Kamida 5 ta reytingli o‘yin'], [10, 'Kamida 10 ta reytingli o‘yin'], [20, 'Kamida 20 ta reytingli o‘yin'], [50, 'Kamida 50 ta reytingli o‘yin']]) : sel('iv', 'Turlar orasida', [[20, '20 soniya'], [60, '1 daqiqa'], [120, '2 daqiqa'], [300, '5 daqiqa']])) + '<label for="jmfdesc">Tavsif</label><textarea id="jmfdesc" data-f="desc" maxlength="500">' + E(F.desc) + '</textarea>' : '') + '</div>',
      f: '<div class="j-er" id="jmE" aria-live="polite">' + E(ER) + '</div><button class="jg w" data-a="open">Turnir ochish</button>' };
  }
  function prizeT() { var p = Math.floor(+F.prize) || 0, g = Math.floor(p * .6), q = p - g; return p ? 'Jamoalarga ' + g + ' (' + [60, 25, 15].map(function (x) { return Math.floor(g * x / 100); }).join(' · ') + '), shaxsiy o‘rinlarga ' + q + ' (' + [50, 30, 20].map(function (x) { return Math.floor(q * x / 100); }).join(' · ') + ')' : 'Mukofotsiz'; }
  function pgJoin() {
    var t = cur(), L = (t.ids || []).map(function (id) { return club(id) || { id: id, name: '?' }; }), my = L.filter(function (c) { return c.joined; });
    return { t: my.length ? 'Jamoangizni tanlang' : 'Jamoaga qo‘shiling', b: '<div class="j-p">' + (my.length ? 'Qaysi jamoa uchun o‘ynaysiz? Turnir boshlangach almashtirib bo‘lmaydi.' : 'Bu turnirda qatnashish uchun shu jamoalardan biriga a‘zo bo‘lish kerak.') + '</div>' + (my.length ? my.map(function (c) { return '<button class="j-rw" data-jc="' + E(c.id) + '">' + logo(c) + '<span class="j-n j-t">' + E(plain(c.name)) + '</span><span>›</span></button>'; }).join('') : L.map(row).join('')) };
  }
  var PG = { list: pgList, club: pgClub, inv: pgInv, cap: pgCap, new: pgNew, tour: pgTour, join: pgJoin };

  // ---------- chizish: faqat o'zgargan qism; yozayotgan maydon buzilmaydi
  function put(el, h) { if (el.__h !== h) { el.__h = h; el.innerHTML = h; return true; } return false; }
  function draw(force) {
    var c = cur(); if (!c) return hide();
    if (!O) { css(); O = document.createElement('div'); O.id = 'jmO'; O.setAttribute('role', 'dialog'); O.setAttribute('aria-label', 'Jamoalar'); O.innerHTML = '<div id="jmT"></div><div id="jmB"></div><div id="jmF"></div><input type="file" id="jmI" accept="image/*" hidden>'; O.querySelector('#jmI').onchange = pickImg; document.body.appendChild(O); document.documentElement.classList.add('jmOn'); O.addEventListener('click', click); O.addEventListener('input', input); O.addEventListener('change', input); O.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'jmC') act('say'); else if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.op) { e.preventDefault(); e.target.click(); } }); bb(true); }
    var a = document.activeElement, B = O.querySelector('#jmB'); if (!force && a && B.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    var p = PG[c.p](c), same = c === draw.last, y = B.scrollTop, low = B.scrollHeight - y - B.clientHeight < 60; draw.last = c;
    put(O.querySelector('#jmT'), '<button class="bk" data-b="1" aria-label="Orqaga">←</button><b>' + E(p.t) + '</b>' + (p.x || ''));
    var ch = put(B, p.b); put(O.querySelector('#jmF'), p.f || '');
    if (c.p === 'club' && CTB === 'c') { if (ch && (low || c.tab !== CTB)) B.scrollTop = B.scrollHeight; } else if (!same) B.scrollTop = c.y || 0; else if (ch) B.scrollTop = y;
    c.tab = CTB;
  }
  function bb(on) { try { var W = Telegram.WebApp.BackButton; if (on) { W.show(); W.onClick(back); } else { W.offClick(back); W.hide(); } } catch (e) {} }
  function hide() { if (!O) return; O.remove(); O = null; document.documentElement.classList.remove('jmOn'); draw.last = null; seenS = ''; bb(false); send({ type: 'lbClubView', cid: '' }); }
  function go(p, x) { var c = cur(); if (c && O) c.y = O.querySelector('#jmB').scrollTop; ER = ''; ST.push(Object.assign({ p: p }, x || {})); if (p === 'club') { CTB = 't'; NP = 60; view(x.id); } draw(true); }
  function shown(id) { var e = document.getElementById(id); return !!e && e.offsetWidth > 0 && getComputedStyle(e).visibility !== 'hidden'; }
  function back() { if (O && !O.style.zIndex) { if (shown('taP')) return window.taClose && window.taClose(); if (shown('tvP')) return window.tvClose && window.tvClose(); }   // Telegramning «orqaga»si: avval ustidagi turnir yopiladi
     if (document.getElementById('jmA')) { askX(); return; } var c = ST.pop(); ER = ''; if (c && c.p === 'join' && !ST.length) return draw(true); var n = cur(); if (n && n.p === 'club') view(n.id); draw(true); }
  function view(id) { send({ type: 'lbClubView', cid: id, n: NP }); tours(id, 0); }
  function tours(id, off) { var t = CT[id]; if (t) t.at = Date.now(); send({ type: 'lbClubTours', cid: id, off: off }); }
  function ask(t, ok, fn, red) { askX(); askC = fn; var d = document.createElement('div'); d.id = 'jmA'; d.innerHTML = '<div><div style="font-size:16px">' + t + '</div><button class="' + (red ? 'r' : 'jg') + '" data-ay="1">' + ok + '</button><button data-an="1">Bekor</button></div>'; O.appendChild(d); }
  function askX() { var d = document.getElementById('jmA'); if (d) d.remove(); askC = null; }
  function err(x) { ER = x || ''; var e = document.getElementById('jmE'); if (e) e.textContent = ER; }
  function share(id) { var c = club(id) || {}, u = 'https://t.me/share/url?url=' + encodeURIComponent(link(id)) + '&text=' + encodeURIComponent('«' + plain(c.name) + '» jamoasiga qo‘shiling — ShashkaPRO'); try { Telegram.WebApp.openTelegramLink(u); } catch (e) { window.open(u, '_blank'); } }
  function pickImg() {
    var f = this.files && this.files[0]; this.value = ''; if (!f) return; var r = new FileReader(); r.onload = function () { var im = new Image(); im.onload = function () {
      var c = document.createElement('canvas'), s = Math.min(im.width, im.height), z = [192, 144, 96], d = ''; for (var i = 0; i < z.length; i++) { c.width = c.height = z[i]; c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, z[i], z[i]); d = c.toDataURL('image/jpeg', .8); if (d.length < 29000) break; }
      if (cur() && cur().p === 'new') { N.img = d; draw(true); } else send({ type: 'lbClubImg', cid: cid(), img: d }); }; im.src = r.result; }; r.readAsDataURL(f);
  }
  function defAt() { var d = new Date(Date.now() + 2 * 3600e3); d.setMinutes(0, 0, 0); return d.getFullYear() + '-' + f2(d.getMonth() + 1) + '-' + f2(d.getDate()) + 'T' + f2(d.getHours()) + ':00'; }
  function joinT(id) {   // jamoa tanlash: bir nechta jamoasi bo'lsa so'raladi, bittasi bo'lsa darhol yoziladi
    var t = (S().tournaments || []).filter(function (x) { return String(x.id) === String(id); })[0], row0 = null; if (!t) for (var k in CT) (CT[k].open || []).forEach(function (x) { if (x.id === id) row0 = x; });
    var ids = t ? (t.clubIds || []) : row0 && !row0.teams.some(function (x) { return isReg(x.id); }) ? row0.teams.map(function (x) { return x.id; }) : [], my = ids.filter(function (i) { return (club(i) || {}).joined; });
    if (ids.length && my.length !== 1) { go('join', { ids: ids, tid: id }); return false; }
    send({ type: 'lbTJoin', tid: id, cid: my[0] || '' }); return true;
  }
  function openT(id) { if (O) O.style.zIndex = ''; if (window.tvOpen) window.tvOpen(id); }
  function act(a) {
    var id = cid(), c = club(id) || {};
    if (a === 'more') send({ type: 'lbClubFind', q: '', off: clubs().length });
    else if (a === 'join') send({ type: 'lbClubJoin', cid: id });
    else if (a === 'leave') { if (c.isMe && c.count > 1) ask('Siz kapitansiz. Avval kapitanlikni boshqa a‘zoga bering.', 'Kapitan tanlash', function () { go('cap'); }); else ask(c.count > 1 ? 'Jamoadan chiqasizmi?' : 'Jamoada yolg‘izsiz. Chiqsangiz, jamoa yopiladi.', 'Chiqish', function () { send({ type: 'lbClubLeave', cid: id }); if (c.count <= 1) back(); }, 1); }
    else if (a === 'dis') ask('«' + E(plain(c.name)) + '» butunlay yopilsinmi? Buni qaytarib bo‘lmaydi.', 'Jamoani yopish', function () { send({ type: 'lbClubDisband', cid: id }); FOUND.rows = FOUND.rows.filter(function (x) { return x.id !== id; }); back(); }, 1);
    else if (a === 'opn') send({ type: 'lbClubSet', cid: id, open: c.open === false });
    else if (a === 'pall') send({ type: 'lbClubAcceptAll', cid: id });
    else if (a === 'img') O.querySelector('#jmI').click();
    else if (a === 'bio') { ask('<label for="jmBio" style="margin-top:0">Jamoa haqida</label><textarea id="jmBio" maxlength="300">' + E(c.desc || '') + '</textarea>', 'Saqlash', function () { send({ type: 'lbClubSet', cid: id, desc: document.getElementById('jmBio').value }); }); }
    else if (a === 'call') { var t = ((CT[id] || {}).open || [])[0]; if (!t) ask('Jamoangizning kutilayotgan turniri yo‘q. Avval turnir oching.', 'Tushunarli', function () {}); else ask('A‘zolar «' + E(t.name) + '» turniriga chaqirilsinmi?', 'Chaqirish', function () { send({ type: 'lbClubCall', cid: id, tid: t.id }); }); }
    else if (a === 'say') { var i = document.getElementById('jmC'), v = i && i.value.trim(); if (v) { send({ type: 'lbClubChat', cid: id, text: v }); i.value = ''; i.focus(); } }
    else if (a === 'mmore') { NP += 120; send({ type: 'lbClubView', cid: id, n: NP }); }
    else if (a === 'tmore') tours(id, (CT[id] || { fin: [] }).fin.length);
    else if (a === 'sh') share(id);
    else if (a === 'cp') { var u = link(id), ok = function () { var b = O && O.querySelector('[data-a="cp"]'); if (b) { b.textContent = 'Nusxalandi'; } }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, function () { prompt('Havola:', u); }); else prompt('Havola:', u); }
    else if (a === 'cap') { var k = cur().k; if (isReg(id)) send({ type: 'lbTCap', reg: c.reg, uid: k }); else send({ type: 'lbClubCap', cid: id, uid: k }); back(); }
    else if (a === 'make') { var n = N.name.trim(); if (n.length < 3) return err('Nom kamida 3 belgi bo‘lsin'); if (clubs().some(function (x) { return x.name.toLowerCase() === n.toLowerCase(); })) return err('Bunday nomli jamoa bor'); err(''); N.wait = 1; send({ type: 'lbClubCreate', name: n, desc: N.desc, open: N.open, img: N.img, col: N.col }); setTimeout(function () { if (N && N.wait && cur() && cur().p === 'new') err('Yaratilmadi: jamoalaringiz 5 taga yetgan yoki nom band bo‘lishi mumkin'); }, 4000); }
    else if (a === 'adv') { F.adv = !F.adv; draw(true); }
    else if (a === 'tc') { if (window.nvTcPick) window.nvTcPick(F.tc, F.pos, function (t, p) { F.tc = t; F.pos = p; draw(true); }); }
    else if (a === 'open') {
      var rg = isReg(id), ts = Object.keys(F.T), at = new Date(F.at).getTime(), p = Math.floor(+F.prize) || 0; if (!F.name.trim()) return err('Turnir nomini yozing'); if (!(at > Date.now() + 60000)) return err('Bu vaqt o‘tib ketgan, keyinroq vaqtni tanlang'); if (!rg && !ts.length) return err('Kamida bitta raqib jamoani tanlang'); if (!adm() && p < 100) return err('Mukofot kamida 100 tanga bo‘lsin');
      var d = F.tc.split('+'), ng = F.kind === 'arena' ? F.dur * 60 / ((60 * d[0] + 30 * d[1]) * 1.6 + 15) : 9; if (ng < 3) return err('Bu vaqtda har kim 3 tadan kam o‘yin o‘ynaydi. Davomiylikni uzaytiring yoki vaqtni qisqartiring.');
      err(''); F.wait = F.name.trim(); F.base = (S().tournaments || []).map(function (t) { return t.id; });
      send({ type: 'lbTCreate', kind: F.kind, name: F.name.trim(), tc: F.tc, pos: F.pos, startAt: at, duration: +F.dur, rounds: +F.rounds, interval: +F.iv, lead: +F.lead, prize: p, places: 3, rated: !!F.rated, berserk: !!F.bz, chat: !!F.chat, fire: F.kind === 'swiss' && !!F.fire, minGames: F.kind === 'arena' ? +F.mg : 0, desc: F.desc, flag: rg, clubIds: rg ? [] : [id].concat(ts), cid: rg ? '' : id });
      setTimeout(function () { if (F && F.wait && cur() && cur().p === 'tour') err((window.__jmErr && Date.now() - window.__jmErr.at < 9000 && window.__jmErr.x) || 'Turnir ochilmadi, qayta urinib ko‘ring'); }, 3500);
    }
  }
  function click(e) {
    var b = e.target.closest('button,[data-op],[data-ju]'); if (!b || !O) return; var d = b.dataset, id = cid();
    if (d.ay) { var f = askC; if (document.getElementById('jmBio')) { f && f(); return askX(); } askX(); if (f) f(); return; }
    if (d.an) return askX();
    if (d.b) return back();
    if (d.go) { if (d.go === 'new') N = { name: '', desc: '', open: true, col: COLS[1], img: '' }; if (d.go === 'tour') { var c0 = club(id) || {}, rg = isReg(id); F = { name: rg ? 'Viloyatlar kubogi' : 'Jamoalar jangi', kind: 'arena', tc: '3+2', pos: 'idf', at: defAt(), dur: 60, rounds: 7, iv: 60, lead: 5, prize: 100, rated: true, bz: true, chat: true, fire: false, mg: 0, desc: '', T: {} }; void c0; } return go(d.go, d.id ? { id: d.id } : {}); }
    if (d.lt) { LT = d.lt; return draw(true); }
    if (d.ct) { CTB = d.ct; if (CTB === 't') tours(id, 0); return draw(true); }
    if (d.t) return openT(d.t);
    if (d.tj) { if (joinT(d.tj)) { b.textContent = 'Yozilmoqda…'; setTimeout(function () { tours(id, 0); }, 700); } return; }
    if (d.jc) { send({ type: 'lbTJoin', tid: cur().tid, cid: d.jc }); var t0 = cur().tid, tv = cur().tv; back(); if (tv) openT(t0); else tours(cid(), 0); return; }
    if (d.op) { cur().op = cur().op === d.op ? '' : d.op; return draw(true); }
    if (d.py) return send({ type: 'lbClubAccept', cid: id, uid: d.py });
    if (d.pn) return send({ type: 'lbClubReject', cid: id, uid: d.pn });
    if (d.k) { cur().k = cur().k === d.k ? '' : d.k; return draw(true); }
    if (d.mm) { var c = club(id), m = (c.members || []).filter(function (x) { return String(x.uid) === d.mm; })[0]; if (!m) return; ask('<b>' + E(m.name) + '</b>' + (c.isMe ? '<button data-ad="' + E(m.uid) + '">' + (m.admin ? 'Adminlikdan olish' : 'Admin qilish') + '</button>' : ''), 'Jamoadan chiqarish', function () { send({ type: 'lbClubKick', cid: id, uid: m.uid }); }, 1); return; }
    if (d.ad) { send({ type: 'lbClubAdmin', cid: id, uid: d.ad }); return askX(); }
    if (d.ju) { if (window.spUser) window.spUser(d.ju); return; }
    if (d.col) { N.col = d.col; return draw(true); }
    if (d.on != null && N && cur().p === 'new') { N.open = d.on === '1'; return draw(true); }
    if (d.tm) { if (F.T[d.tm]) delete F.T[d.tm]; else if (Object.keys(F.T).length < 19) F.T[d.tm] = 1; err(''); return draw(true); }
    if (d.a) act(d.a);
  }
  var qT = 0;
  function input(e) {
    var t = e.target, k = t.dataset && t.dataset.f;
    if (t.id === 'jmQ') { Q = t.value; document.getElementById('jmL').innerHTML = listRows(); O.querySelector('#jmB').__h = ''; clearTimeout(qT); if (Q.trim()) qT = setTimeout(function () { send({ type: 'lbClubFind', q: Q }); }, 300); return; }
    if (t.id === 'jmN1') { N.name = t.value; err(''); document.getElementById('jmNn').textContent = N.name || 'Jamoa nomi'; document.getElementById('jmNl').innerHTML = logo({ id: '', name: N.name, col: N.col, img: N.img }, 'b'); O.querySelector('#jmB').__h = ''; return; }
    if (t.id === 'jmN2') { N.desc = t.value; O.querySelector('#jmB').__h = ''; return; }
    if (t.id === 'jmfq') { F.q = t.value; document.getElementById('jmTm').innerHTML = teamChips(); clearTimeout(qT); if (F.q.trim()) qT = setTimeout(function () { send({ type: 'lbClubFind', q: F.q }); }, 300); return; }
    if (k) { F[k] = t.type === 'checkbox' ? t.checked : t.value; O.querySelector('#jmB').__h = ''; if (k === 'prize') document.getElementById('jmP').textContent = prizeT(); if (k === 'kind' && e.type === 'change') { if (F.kind === 'swiss') F.bz = false; t.blur(); draw(true); } err(''); }
  }

  // ---------- serverdan kelganlar
  window.spJamoaMsg = function (m) {
    if (m.type === 'lbClubFound') { (m.rows || []).forEach(function (r) { FOUND.rows = FOUND.rows.filter(function (x) { return x.id !== r.id; }).concat(r); }); if (!m.q) FOUND.end = m.off + (m.rows || []).length >= m.total; var l = document.getElementById('jmL'), tm = document.getElementById('jmTm'); if (l && cur() && cur().p === 'list') l.innerHTML = listRows(); if (tm && cur() && cur().p === 'tour') tm.innerHTML = teamChips(); }
    else if (m.type === 'lbClubMade') { if (cur() && cur().p === 'new') { N = null; ST.pop(); ST.push({ p: 'club', id: m.id }); CTB = 't'; NP = 60; LT = 'my'; view(m.id); go('inv', { made: 1 }); } }
    else if (m.type === 'lbClubTours') { var o = CT[m.cid]; CT[m.cid] = { open: m.open, total: m.total, at: Date.now(), fin: m.off && o ? o.fin.filter(function (x) { return !m.fin.some(function (y) { return y.id === x.id; }); }).concat(m.fin) : m.fin }; if (O) draw(); }
  };
  setInterval(function () {   // holat yangilansa qayta chiziladi; ochiq jamoaning turnirlari 15 soniyada bir yangilanadi
    if (!O) return; var c = cur(), s = S(); if (!c || document.hidden) return;
    if (F && F.wait && c.p === 'tour') { var t = (s.tournaments || []).filter(function (x) { return x.name === F.wait && F.base.indexOf(x.id) < 0 && String(x.creatorUid) === me(); })[0]; if (t) { F.wait = ''; F = null; ST.pop(); tours(cid(), 0); draw(true); openT(t.id); return; } }
    if (c.p === 'club') { var T = CT[c.id]; if (!T || Date.now() - T.at > 15000) { if (!T) CT[c.id] = null; if (!c.ask || Date.now() - c.ask > 5000) { c.ask = Date.now(); tours(c.id, 0); } } if (!(s.clubOne && s.clubOne.id === c.id) && (!c.va || Date.now() - c.va > 4000)) { c.va = Date.now(); send({ type: 'lbClubView', cid: c.id, n: NP }); } }
    if (c.p === 'new' || c.p === 'tour' || (c.p === 'list' && Q)) return;
    draw();
  }, 500);

  window.spJamoa = {
    open: function (id) { if (!O) ST = []; if (!ST.length) ST.push({ p: 'list' }); LT = (S().clubs || []).some(function (c) { return c.joined; }) ? 'my' : 'vil'; if (id) go('club', { id: id }); else draw(true); },
    join: function (t) { var ids = t.clubIds || [], my = ids.filter(function (i) { return (club(i) || {}).joined; }); if (ids.length < 1 || my.length === 1) return send({ type: 'lbTJoin', tid: t.id, cid: my[0] || '' }); ids.forEach(function (i) { if (!club(i)) send({ type: 'lbClubFind', q: '' }); }); go('join', { ids: ids, tid: t.id, tv: 1 }); O.style.zIndex = '2147483150'; },
    // jamoalar hisobi: Swiss ichida jadval tepasida
    table: function (t) { var R = t.flag ? (t.regs || []).map(function (r) { return { n: r.r, c: r.c, k: r.n, s: r.score, top: r.top || [] }; }) : (t.clubs || []).map(function (c) { return { n: plain(c.name), c: c.col, k: c.players, s: c.score, top: c.top || [] }; }); if (R.length < 2) return ''; css(); return '<div style="margin:0 0 10px;background:#1c1f45;color:#f1f1fa;border-radius:12px;overflow:hidden;font-size:15px"><div style="padding:10px 12px;color:#aeb1da;font-size:13px">Jamoalar · hisobga eng yaxshi ' + (t.lead || 5) + ' kishi</div>' + R.map(function (r, i) { return '<div style="display:flex;align-items:center;gap:10px;padding:9px 12px;border-top:1px solid #2a2e5c"><span style="width:18px;color:#aeb1da">' + (i + 1) + '</span><span style="width:8px;align-self:stretch;border-radius:3px;background:' + E(r.c || '#5a62b8') + '"></span><span style="flex:1;min-width:0"><b>' + E(r.n) + '</b><br><span style="font-size:12px;color:#aeb1da">' + r.k + ' kishi' + (r.top.length && r.s ? ' · ' + E((r.top[0].name || '').slice(0, 14)) + ' ' + r.top.slice(0, t.lead || 5).map(function (x) { return x.score; }).filter(Boolean).join('+') : '') + '</span></span><b style="font-size:18px;color:#ffcf6e">' + r.s + '</b></div>'; }).join('') + '</div>'; },
    close: function () { ST = []; hide(); }, back: back
  };
  // havola: startapp=klub_<id>
  (function () { var sp = ''; try { sp = (Telegram.WebApp.initDataUnsafe || {}).start_param || ''; } catch (e) {} if (!sp) try { sp = new URLSearchParams(location.search).get('tgWebAppStartParam') || ''; } catch (e) {} var m = /^klub_([A-Za-z0-9_]{2,40})$/.exec(sp); if (!m) return; var n = 0, t = setInterval(function () { if (S().clubs) { clearInterval(t); window.spJamoa.open(m[1]); } else if (++n > 100) clearInterval(t); }, 200); })();
})();
