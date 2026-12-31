// reklamaview.js — admin: Menyu → «Aksiya va reklama» (spReklama). Do'st aksiyasi (tanga, shart, muddat) va obunachilarga xabar (rasm, matn, sovg'a tangasi). Server: reklama.js
(function () {
  'use strict';
  var D = null, tab = 0, busy = '', err = '', msg = '', nid = '', T = 0, K = 'spReklama';
  var A = null, X = { oz: '', gift: 1, coin: 1000, kun: 3, inv: 1, joy: 'oyna' }, img = '';
  try { var q = JSON.parse(localStorage.getItem(K) || 'null'); if (q) for (var k in X) if (q[k] !== undefined) X[k] = q[k]; } catch (e) {}
  // tayyor xabarlar: matn, rasm va tugma bir bosishda qo'yiladi
  var TY = { dokon: { t: 'Tosh do‘koni', oz: 'Shashka toshlaringizni o‘zgartiring!\n\nTosh do‘konida tangaga yangi toshlar xarid qiling yoki 4 ta rasm yuklab, 600 tangaga o‘z toshingizni yarating. Toshingizni kimdir sotib olsa, narxining yarmi sizga tushadi.', gift: 0, inv: 0, joy: 'dokon' },
    'yangi-yil': { t: 'Yangi yil', oz: 'Yangi yil muborak, aziz shashkachi!\n\nYangi yilda har bir o‘yiningiz chiroyli g‘alaba bilan tugasin.', gift: 1, coin: 1000, kun: 3, inv: 1, joy: 'oyna' } };
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function fm(n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+$)/g, ' '); }
  function init() { try { return Telegram.WebApp.initData || ''; } catch (e) { return ''; } }
  function keep() { try { localStorage.setItem(K, JSON.stringify(X)); } catch (e) {} }
  function api(p, b) { return fetch('/api/reklama' + p, { method: b ? 'POST' : 'GET', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'x-init-data': init() }, body: b ? JSON.stringify(b) : undefined }).then(function (r) { return r.json().then(function (j) { if (!r.ok || j.error) throw Error(j.error || 'Server xatosi'); return j; }); }); }
  function day(t) { return new Date(t + 5 * 36e5).toISOString().slice(0, 10); }
  function dm(t) { var d = new Date(t + 5 * 36e5), z = function (n) { return ('0' + n).slice(-2); }; return z(d.getUTCDate()) + '.' + z(d.getUTCMonth() + 1) + ', ' + z(d.getUTCHours()) + ':' + z(d.getUTCMinutes()); }
  var CSS = '#rkP{position:fixed;inset:0;z-index:2147482040;background:#12163a;color:#fff;font:15px/1.4 Inter,Roboto,system-ui,sans-serif;display:flex;flex-direction:column;text-align:left}#rkP *{box-sizing:border-box}' +
    '#rkP header{flex:none;background:#1a1f4d;padding-top:calc(var(--tg-safe-area-inset-top,env(safe-area-inset-top,0px)) + var(--tg-content-safe-area-inset-top,0px))}#rkP .tp{display:flex;align-items:center;height:48px;font-size:17px;font-weight:700}#rkP .tp button{width:48px;height:48px;border:0;background:none;color:#fff;font-size:28px}' +
    '#rkP .tb{display:flex}#rkP .tb button{flex:1;height:42px;border:0;border-bottom:3px solid transparent;background:none;color:#b9bdec;font:600 15px inherit;font-family:inherit}#rkP .tb .on{color:#fff;border-color:#8b7bff}' +
    '#rkP main{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding-bottom:calc(24px + env(safe-area-inset-bottom,0px))}#rkP section{padding:14px;border-bottom:1px solid #2a3070}#rkP h3{margin:0 0 4px;font-size:16px}#rkP .mu{color:#b9bdec;font-size:13.5px}' +
    '#rkP .f{display:flex;align-items:center;gap:10px;margin-top:12px}#rkP .f>span{flex:1;min-width:0}#rkP .f small{display:block;color:#b9bdec;font-size:13px}#rkP input[type=number],#rkP input[type=date]{width:136px;height:42px;border:0;border-radius:9px;background:#fff;color:#111;font:600 16px system-ui,sans-serif;padding:0 10px;text-align:right}' +
    '#rkP textarea{display:block;width:100%;height:132px;margin-top:10px;border:0;border-radius:9px;background:#fff;color:#111;font:16px/1.4 system-ui,sans-serif;padding:10px;resize:vertical}#rkP .sw{flex:none;width:50px;height:30px;border:0;border-radius:15px;background:#3b4180;padding:3px}#rkP .sw i{display:block;width:24px;height:24px;border-radius:50%;background:#fff}#rkP .sw.on{background:#2fa866}#rkP .sw.on i{margin-left:20px}' +
    '#rkP .bt{display:block;width:100%;height:48px;margin-top:14px;border:0;border-radius:10px;background:#6d5be8;color:#fff;font:700 16px system-ui,sans-serif}#rkP .bt.g{background:#2a3070}#rkP .bt.y{background:#2fa866}#rkP .bt.s{background:#a93240}#rkP .bt:disabled{opacity:.5}#rkP .sg{display:flex;gap:6px;margin-top:8px}#rkP .sg button{flex:1;min-width:0;min-height:44px;border:0;border-radius:9px;background:#2a3070;color:#fff;font:600 13.5px/1.25 system-ui,sans-serif;padding:5px}#rkP .sg .on{background:#6d5be8}' +
    '#rkP .er{color:#ffb3b3;margin-top:10px}#rkP .ok{color:#7be3a6;margin-top:10px}#rkP .im{display:block;width:100%;max-height:260px;object-fit:contain;border-radius:10px;margin-top:10px;background:#0c0f2b}#rkP .pr{height:8px;border-radius:4px;background:#2a3070;margin:10px 0 6px;overflow:hidden}#rkP .pr i{display:block;height:100%;background:#2fa866}#rkP .st{display:flex;margin-top:10px}#rkP .st div{flex:1;color:#b9bdec;font-size:13px}#rkP .st b{display:block;color:#fff;font-size:19px}#rkP .tr{padding:10px 14px;border-bottom:1px solid #2a3070}@media(min-width:700px){#rkP main>div,#rkP .tp,#rkP .tb{width:640px;margin:0 auto}}';
  function sw(k, v, t) { return '<button class="sw' + (v ? ' on' : '') + '" data-s="' + k + '" role="switch" aria-checked="' + !!v + '" aria-label="' + t + '"><i></i></button>'; }
  function num(k, v, a, b, t) { return '<input type="number" inputmode="numeric" data-n="' + k + '" min="' + a + '" max="' + b + '" value="' + esc(v) + '" aria-label="' + t + '">'; }
  function note() { return (err ? '<div class="er">' + esc(err) + '</div>' : '') + (msg ? '<div class="ok">' + esc(msg) + '</div>' : ''); }
  function shartTx() { var h = Math.min(100, A.coin || 0), r = (A.coin || 0) - h; return A.shart ? (r > 0 ? fm(h) + ' tanga darhol, ' + fm(r) + ' tanga do‘st odam bilan birinchi o‘yinini o‘ynaganda. Soxta akkauntlardan himoya.' : 'Miqdor 100 dan oshsa, ortig‘i birinchi o‘yindan keyin beriladi.') : 'Do‘st kirishi bilan hammasi beriladi. Soxta akkaunt ochish oson bo‘ladi.'; }
  function V0() {
    var a = D.aks;
    return '<section><h3>Do‘st olib keling</h3><div class="mu">' + (a.on ? 'Hozir ketyapti: har odam uchun ' + fm(a.coin) + ' tanga, ' + esc(a.kun) + ' 23:59 gacha' : 'Hozir aksiya yo‘q') + '</div><div class="mu">Jami olib kelingan: ' + fm(a.odam) + ' odam</div></section>' +
      '<section><div class="f" style="margin-top:0"><span>Har bir do‘st uchun<small>tanga, 1–' + D.max + '</small></span>' + num('acoin', A.coin, 1, D.max, 'Har bir do‘st uchun tanga') + '</div><div class="f"><span>Tugash kuni<small>shu kun 23:59 gacha</small></span><input type="date" data-n="akun" min="' + day(D.now) + '" max="' + day(D.now + 90 * 864e5) + '" value="' + esc(A.kun) + '" aria-label="Tugash kuni"></div>' +
      '<div style="margin-top:14px">Tanga qachon beriladi</div><div class="sg"><button data-h="1" class="' + (A.shart ? 'on' : '') + '">O‘ynagandan keyin</button><button data-h="0" class="' + (A.shart ? '' : 'on') + '">Hammasi darhol</button></div><div class="mu" id="rkSh" style="margin-top:7px">' + shartTx() + '</div>' +
      note() + '<button class="bt" data-a="aks"' + (busy ? ' disabled' : '') + '>' + (a.on ? 'O‘zgarishni saqlash' : 'Aksiyani boshlash') + '</button>' + (a.on ? '<button class="bt g" data-a="aksoff"' + (busy ? ' disabled' : '') + '>Aksiyani tugatish</button>' : '') + '</section>';
  }
  function hol(g) {
    var b = g.ok + g.off + g.bad;
    return '<section><h3>' + (g.done ? (g.stop ? 'Yuborish to‘xtatilgan' : 'Oxirgi xabar yuborildi') : 'Yuborilmoqda: ' + fm(b) + ' / ' + fm(g.jami)) + '</h3><div class="mu">' + esc(g.bosh) + ' · ' + dm(g.at) + '</div>' + (g.done ? '' : '<div class="pr"><i style="width:' + Math.round(b * 100 / Math.max(1, g.jami)) + '%"></i></div>') +
      '<div class="st"><div><b>' + fm(g.ok) + '</b>yetib bordi</div><div><b>' + fm(g.bad) + '</b>yetmadi</div>' + (g.coin ? '<div><b>' + fm(g.n) + '</b>sovg‘ani oldi</div>' : '<div><b>' + fm(g.off) + '</b>o‘chirib qo‘ygan</div>') + '</div>' + (g.coin ? '<div class="mu" style="margin-top:6px">Tarqalgan tanga: ' + fm(g.n * g.coin) + '</div>' : '') + (g.done ? '' : note() + '<button class="bt s" data-a="stop"' + (busy || g.stop ? ' disabled' : '') + '>' + (g.stop ? 'To‘xtatilyapti' : 'To‘xtatish') + '</button>') + '</section>';
  }
  function V1() {
    var g = D.g; if (g && !g.done) return hol(g);
    var a = D.aks, sec = '<section><h3>Xabar</h3><div class="mu">' + fm(D.n) + ' obunachiga botdan boradi</div><div style="margin-top:12px">Tayyor xabarlar</div><div class="sg">' + Object.keys(TY).map(function (k) { return '<button data-y="' + k + '">' + TY[k].t + '</button>'; }).join('') + '</div>' + (img ? '<img class="im" src="data:image/jpeg;base64,' + img + '" alt="Tanlangan rasm">' : '') + '<div class="sg"><button data-a="img">' + (img ? 'Rasmni almashtirish' : 'Rasm qo‘shish') + '</button>' + (img ? '<button data-a="noimg">Rasmni olib tashlash</button>' : '') + '</div><input type="file" id="rkF" accept="image/*" hidden>' +
      '<textarea data-n="oz" maxlength="600" placeholder="Xabar matni" aria-label="Xabar matni">' + esc(X.oz) + '</textarea><div class="mu" id="rkL">' + X.oz.length + ' / 600</div>' +
      '<div class="f"><span>Tanga sovg‘a qilish<small>«Olish» tugmasi, har kimga bir marta</small></span>' + sw('gift', X.gift, 'Tanga sovg‘a qilish') + '</div>' + (X.gift ? '<div class="f"><span>Necha tanga<small id="rkJ">' + jami() + '</small></span>' + num('coin', X.coin, 1, D.max, 'Necha tanga') + '</div><div class="f"><span>Necha kun olish mumkin<small>yuborilgan kun ham kiradi</small></span>' + num('kun', X.kun, 1, 30, 'Necha kun') + '</div>' : '') +
      '<div class="f"><span>Do‘st taklif qilish tugmasi<small>' + (a.on ? 'Har do‘st uchun ' + fm(a.coin) + ' tanga, har kimning o‘z havolasi' : 'Avval «Do‘st aksiyasi» bo‘limida aksiyani boshlang') + '</small></span>' + sw('inv', X.inv && a.on, 'Do‘st taklif qilish tugmasi') + '</div>' +
      '<div style="margin-top:14px">Xabar tugmasi nimani ochadi</div><div class="sg">' + [['oyna', 'O‘yin'], ['dokon', 'Tosh do‘koni'], ['masala', 'Masalalar']].map(function (j) { return '<button data-j="' + j[0] + '" class="' + (X.joy === j[0] ? 'on' : '') + '">' + j[1] + '</button>'; }).join('') + '</div>' +
      note() + '<button class="bt" data-a="nam"' + (busy ? ' disabled' : '') + '>' + (busy === 'nam' ? 'Yuborilmoqda' : 'Namunani o‘zimga yuborish') + '</button>' + (nid ? '<button class="bt y" data-a="go"' + (busy ? ' disabled' : '') + '>' + fm(D.n) + ' kishiga yuborish</button>' : '') + '</section>';
    return sec + (g ? hol(g) : '') + (D.tarix.length ? '<div class="tr"><b>Oldingi xabarlar</b></div>' + D.tarix.map(function (x) { return '<div class="tr">' + esc(x.bosh) + '<div class="mu">' + dm(x.at) + ' · yetib bordi ' + fm(x.ok) + (x.coin ? ' · ' + fm(x.coin) + ' tangadan ' + fm(x.n) + ' kishi oldi' : '') + '</div></div>'; }).join('') : '');
  }
  function jami() { return 'hamma olsa, jami ' + fm(D.n * (X.coin || 0)); }
  function draw() {
    var p = $('rkP'); if (!p) return; [].forEach.call(p.querySelectorAll('.tb button'), function (b, i) { b.className = i === tab ? 'on' : ''; });
    var m = p.querySelector('main'), y = m.scrollTop; m.firstChild.innerHTML = D ? [V0, V1][tab]() : '<section class="mu">' + (err ? esc(err) : 'Yuklanmoqda') + '</section>'; m.scrollTop = y;
  }
  function take(j) { D = j; if (!A) A = { coin: j.aks.on ? j.aks.coin : 500, shart: j.aks.on && j.aks.coin > 100 ? j.aks.shart : true, kun: day(j.aks.on ? j.aks.end - 1 : j.now + 14 * 864e5) }; }
  function run(k, p, b, ok) { if (busy) return; busy = k; err = msg = ''; draw(); api(p, b).then(function (j) { take(j); if (ok) ok(j); }).catch(function (e) { err = e.message; }).then(function () { busy = ''; draw(); }); }
  function load() { api('').then(function (j) { var was = D && D.g && !D.g.done; take(j); if (load.k && !(tab === 1 && (was || D.g && !D.g.done))) return; load.k = 1; draw(); })   // yozayotganda oyna qayta chizilmasin
    .catch(function (e) { if (!D) { err = e.message; draw(); } }); }
  function esk() { if (nid) { nid = ''; msg = ''; var b = $('rkP').querySelector('[data-a=go]'), o = $('rkP').querySelector('.ok'); if (b) b.remove(); if (o) o.remove(); } }
  function pick(f) {
    if (!f) return; var u = URL.createObjectURL(f), i = new Image();
    i.onload = function () { var s = Math.min(1, 1280 / Math.max(i.width, i.height)), c = document.createElement('canvas'), g; c.width = Math.round(i.width * s); c.height = Math.round(i.height * s); g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); img = c.toDataURL('image/jpeg', .88).split(',')[1]; nid = ''; err = msg = ''; draw(); };
    i.onerror = function () { URL.revokeObjectURL(u); err = 'Bu rasm ochilmadi'; draw(); }; i.src = u;
  }
  function tayyor(k) {
    var y = TY[k]; if (X.oz.trim() && X.oz !== y.oz && !confirm('Yozgan matningiz o‘rniga tayyor matn qo‘yilsinmi?')) return;
    for (var q in y) if (q !== 't') X[q] = y[q]; keep(); nid = ''; err = msg = ''; draw();
    fetch('/img/reklama/' + k + '.jpg').then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(pick).catch(function () { err = 'Rasm yuklanmadi, o‘zingiz tanlang'; draw(); });
  }
  function act(a) {
    if (a === 'aks') { if (confirm('Har bir do‘st uchun ' + fm(A.coin) + ' tanga, ' + A.kun.split('-').reverse().join('.') + ' 23:59 gacha. ' + (D.aks.on ? 'Saqlansinmi?' : 'Boshlansinmi?'))) run('aks', '/aksiya', { on: 1, coin: +A.coin, shart: A.shart ? 1 : 0, kun: A.kun }, function (j) { msg = 'Aksiya ketyapti: ' + fm(j.aks.coin) + ' tanga, ' + j.aks.kun + ' 23:59 gacha'; nid = ''; }); }
    else if (a === 'aksoff') { if (confirm('Aksiya hozir tugatilsinmi?')) run('aks', '/aksiya', { on: 0 }, function () { msg = 'Aksiya tugatildi'; nid = ''; A = null; take(D); }); }
    else if (a === 'img') $('rkF').click();
    else if (a === 'noimg') { img = ''; nid = ''; msg = ''; draw(); }
    else if (a === 'nam') run('nam', '/namuna', { oz: X.oz, coin: X.gift ? +X.coin : 0, kun: +X.kun, inv: X.inv && D.aks.on ? 1 : 0, joy: X.joy, img: img || undefined }, function (j) { nid = j.id; msg = 'Namuna botga yuborildi. Botda ko‘ring, to‘g‘ri bo‘lsa pastdagi tugmani bosing.'; });
    else if (a === 'go') { if (confirm(fm(D.n) + ' kishiga yuborilsinmi?' + (X.gift ? ' Hamma olsa, jami ' + fm(D.n * X.coin) + ' tanga tarqaladi.' : '') + ' Yuborilgan xabarni qaytarib bo‘lmaydi.')) run('go', '/yubor', { id: nid }, function () { nid = ''; img = ''; X.oz = ''; keep(); }); }
    else if (a === 'stop') { if (confirm('Yuborish to‘xtatilsinmi? Yetib borganlari joyida qoladi.')) run('stop', '/toxta', {}); }
  }
  function close() { var p = $('rkP'); if (p) p.remove(); clearInterval(T); try { Telegram.WebApp.BackButton.offClick(close); Telegram.WebApp.BackButton.hide(); } catch (e) {} }
  window.spReklama = function () {
    if ($('rkP')) return; var p = document.createElement('div'); p.id = 'rkP'; p.setAttribute('data-nott', '1'); A = null; D = null; err = msg = nid = ''; load.k = 0;
    p.innerHTML = '<style>' + CSS + '</style><header><div class="tp"><button data-x="1" aria-label="Orqaga">‹</button>Aksiya va reklama</div><div class="tb"><button data-t="0">Do‘st aksiyasi</button><button data-t="1">Obunachilarga xabar</button></div></header><main><div></div></main>';
    p.onclick = function (e) {
      var q = function (n) { var o = e.target.closest('[' + n + ']'); return o && !o.disabled ? o.getAttribute(n) : null; }, v;
      if (q('data-x')) return close(); if ((v = q('data-t')) !== null) { tab = +v; err = msg = ''; return draw(); }
      if ((v = q('data-h')) !== null) { A.shart = v === '1'; msg = ''; return draw(); }
      if ((v = q('data-y')) && !busy) return tayyor(v);
      if ((v = q('data-j'))) { X.joy = v; keep(); nid = ''; msg = ''; return draw(); }
      if ((v = q('data-s'))) { if (v === 'inv' && !D.aks.on) return; X[v] = X[v] ? 0 : 1; keep(); nid = ''; msg = ''; return draw(); } if ((v = q('data-a')) && !busy) act(v);
    };
    p.oninput = function (e) {
      var k = e.target.getAttribute('data-n'), v = e.target.value; if (!k) return;
      if (k === 'acoin') { A.coin = +v; $('rkSh').textContent = shartTx(); return; } if (k === 'akun') { A.kun = v; return; }
      X[k] = k === 'oz' ? v : +v; keep(); esk(); if (k === 'oz') $('rkL').textContent = v.length + ' / 600'; if (k === 'coin') $('rkJ').textContent = jami();
    };
    p.onchange = function (e) { if (e.target.id === 'rkF') pick(e.target.files[0]); };
    document.body.appendChild(p); draw(); load(); T = setInterval(function () { if (!document.hidden && !busy) load(); }, 3000);
    try { Telegram.WebApp.BackButton.show(); Telegram.WebApp.BackButton.onClick(close); } catch (e) {}
  };
})();
