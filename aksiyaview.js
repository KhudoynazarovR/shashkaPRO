// aksiyaview.js — «Do‘st olib keling» aksiyasi: bosh sahifa tepasidagi e'lon (#akH) va oyna (#akW: Aksiya / Reyting / Unvonlar, ism bosilsa — kimlarni olib kelgani).
// Server: aksiya.js, GET /api/aksiya. Tanga 3D: public/img/ak-coin.webp (25 kadr, 232px). E'lon ko'rinmay tursa harakat to'xtaydi.
(function () {
  if (window.spAks) return;
  var D = null, at = 0, busy = false, off = 0, tab = 0, who = null, old = null, vis = true, drawn = '', F = 25, spin = null, spinOk = false, raf = 0, IO = null;
  function $(i) { return document.getElementById(i); }
  function idata() { try { return (window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || ''; } catch (e) { return ''; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fm(n) { return window.SP_LANG && window.SP_LANG !== 'uz' ? String(n || 0) : String(n || 0).replace(/\B(?=(\d{3})+$)/g, ' '); }
  function app() { return window.TG_APP_LINK || 'https://t.me/DraughtsPRObot/play'; }
  function bot() { var m = /t\.me\/([^/?]+)/.exec(app()); return m ? m[1] : 'DraughtsPRObot'; }
  function tgOpen(u) { var W = window.Telegram && Telegram.WebApp; try { if (W && W.openTelegramLink) return W.openTelegramLink(u); } catch (e) {} window.open(u, '_blank'); }
  function share() { if (D) tgOpen('https://t.me/share/url?url=' + encodeURIComponent(app() + '?startapp=ref_' + D.me.id) + '&text=' + encodeURIComponent('Shashka PRO: kel, birga o‘ynaymiz! Kirganingga 500 tanga sovg‘a')); }
  function group() { tgOpen('https://t.me/' + bot() + '?startgroup=ref&admin=pin_messages+delete_messages'); }
  var st = document.createElement('style');
  st.textContent = (
    '#akH{margin:0 0 10px;color:#fff;font-family:Inter,Roboto,system-ui,sans-serif;width:100%;min-width:0;box-sizing:border-box;text-align:left}#akH *,#akW *{box-sizing:border-box}#akH button,#akW button{font-family:inherit;cursor:pointer;text-shadow:none}' +
    '.akT{height:32px;overflow:hidden;display:flex;align-items:center;margin:0 0 8px;border-radius:11px;background:rgba(48,8,40,.72);border:1px solid rgba(255,170,210,.2);-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 7%,#000 93%,transparent);mask-image:linear-gradient(90deg,transparent 0,#000 7%,#000 93%,transparent)}.akTr{display:flex;white-space:nowrap;animation:akr linear infinite}@keyframes akr{to{transform:translateX(-50%)}}.akTr span{display:flex;align-items:center;gap:7px;padding:0 13px;font-size:13px;color:#e8d3e0;cursor:pointer}.akTr b{color:#fff;font-weight:700}' +
    '.akB{height:126px;position:relative;overflow:hidden;border-radius:18px;isolation:isolate;cursor:pointer;background:linear-gradient(135deg,#e2418f 0,#ab1f75 46%,#45104f 100%);box-shadow:0 10px 26px rgba(150,20,90,.4),inset 0 0 0 1px rgba(255,190,220,.34),inset 0 1px 0 rgba(255,255,255,.45)}.akPt{position:absolute;inset:0;width:100%;height:100%}' +
    '.akBl{position:absolute;border-radius:50%;filter:blur(26px);z-index:-1;will-change:transform}.akB1{width:210px;height:150px;left:-50px;top:-60px;background:#ff8cc0;opacity:.75;animation:akg 11s ease-in-out infinite alternate}.akB2{width:190px;height:170px;right:-40px;bottom:-70px;background:#a02be0;opacity:.5;animation:akg 14s ease-in-out infinite alternate-reverse}.akB3{width:150px;height:110px;left:42%;top:52%;background:#ff4f7d;opacity:.5;animation:akg 9s ease-in-out infinite alternate}@keyframes akg{to{transform:translate(36px,22px) scale(1.18)}}' +
    '.akRy{position:absolute;right:-72px;top:-84px;width:320px;height:320px;z-index:-1;opacity:.75;filter:blur(3px);background:repeating-conic-gradient(rgba(255,226,190,0) 0deg,rgba(255,226,190,.34) 9deg,rgba(255,226,190,0) 18deg,rgba(255,226,190,0) 30deg);-webkit-mask-image:radial-gradient(circle,#000 16%,transparent 66%);mask-image:radial-gradient(circle,#000 16%,transparent 66%);animation:akw 40s linear infinite;will-change:transform}@keyframes akw{to{transform:rotate(360deg)}}' +
    '.akGl{position:absolute;right:14px;top:-10px;width:124px;height:124px;border-radius:50%;z-index:-1;background:radial-gradient(circle,rgba(255,205,130,.7),rgba(255,120,170,.25) 48%,transparent 70%);animation:akp 3.6s ease-in-out infinite}@keyframes akp{50%{transform:scale(1.13);opacity:.75}}' +
    '.akC{position:absolute;right:27px;top:12px;width:92px;height:92px;filter:drop-shadow(0 9px 9px rgba(45,0,42,.6));animation:akf 4s ease-in-out infinite}@keyframes akf{50%{transform:translateY(-5px)}}.akD{position:absolute;filter:drop-shadow(0 9px 8px rgba(45,0,42,.6));animation:ak4 5s ease-in-out infinite}.akD1{width:48px;height:48px;right:96px;top:62px}.akD2{width:48px;height:48px;right:5px;top:68px;animation-duration:4.4s}@keyframes ak4{0%,100%{transform:rotate(-3deg)}50%{transform:translateY(-5px) rotate(4deg)}}' +
    '.akSh{position:absolute;top:-20%;bottom:-20%;width:70px;left:0;transform:translateX(-130px) rotate(18deg);background:linear-gradient(90deg,transparent,rgba(255,255,255,.17),transparent);animation:aks 7s ease-in infinite;z-index:3;pointer-events:none}@keyframes aks{0%,55%{transform:translateX(-130px) rotate(18deg)}100%{transform:translateX(620px) rotate(18deg)}}' +
    '.akX{position:absolute;left:14px;right:14px;top:12px;bottom:12px;display:flex;flex-direction:column;align-items:flex-start;z-index:2}.akX>b{display:block;font-size:21px;font-weight:800;line-height:1.15;letter-spacing:-.2px;white-space:nowrap;background:linear-gradient(#fff 30%,#ffc9e1);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 7px rgba(80,0,60,.45))}' +
    '.akP{display:flex;align-items:center;gap:6px;margin:5px 0 0;white-space:nowrap;font-size:13px;color:#ffe9f3}.akP strong{background:linear-gradient(#ffefb0,#ffc02e);color:#5c1a00;border-radius:7px;padding:2px 7px;font-size:13px;font-weight:800;box-shadow:0 3px 9px rgba(60,0,45,.4),inset 0 1px 0 #fff9}.akR{margin-top:auto;display:flex;width:100%;align-items:center;gap:10px}' +
    '#akH .akBt{height:38px;padding:0 14px;border:0!important;border-radius:11px;font-size:14px;font-weight:800;white-space:nowrap;background:linear-gradient(#fff,#ffe3f0)!important;color:#9a1562!important;box-shadow:0 6px 16px rgba(70,0,55,.45),inset 0 -2px 0 rgba(200,40,120,.18)!important}.akCd{line-height:1.15;color:#fff;text-shadow:0 1px 4px rgba(60,0,45,.6)}.akCd b{display:block;font-size:13px;font-weight:700}.akCd i{font-style:normal;font-size:12px;color:#ffd9ea;font-variant-numeric:tabular-nums}' +
    '.akL{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.akL>div{min-width:0;padding:6px 11px 7px;border-radius:12px;background:linear-gradient(120deg,rgba(84,14,66,.94),rgba(38,10,46,.94));border:1px solid rgba(255,170,210,.24);cursor:pointer}.akL b{display:block;font-size:13px;font-weight:700;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.akL small{display:block;font-size:12px;line-height:1.3;color:#ffd76a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.akO{border-radius:18px;background:linear-gradient(120deg,rgba(84,14,66,.94),rgba(38,10,46,.94));border:1px solid rgba(255,170,210,.24);cursor:pointer}' +
    '.akO{overflow:hidden}.akOh{display:flex;font-size:14px;padding:11px 13px 0}.akOh b{font-weight:700}.akOh a{margin-left:auto;font-size:13px;font-weight:600;color:#ffc2de}.akOr{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;padding:12px 13px 13px 17px}.akOr>div{display:flex;align-items:center;gap:10px;min-width:0}.akOr span{min-width:0}.akOr span b{display:block;font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.akOr small{font-size:11.5px;color:#f0c3da;white-space:nowrap}.akOr .akA{box-shadow:0 0 0 2px #2c0a35,0 0 0 4px #ffcf4d}.akOr>div:nth-child(2) .akA{box-shadow:0 0 0 2px #2c0a35,0 0 0 4px #cfd6e4}.akOr>div:nth-child(3) .akA{box-shadow:0 0 0 2px #2c0a35,0 0 0 4px #d68a55}.akO0{padding:9px 13px 12px;font-size:13px;color:#f0c3da}.akDr{padding:8px 13px 9px;background:linear-gradient(90deg,rgba(255,111,176,.26),rgba(255,111,176,.08));border-top:1px solid rgba(255,170,210,.24)}.akDr b{display:block;font-size:14.5px;line-height:1.25;font-weight:700}.akDr small{display:block;font-size:12.5px;color:#f3cadf;margin-top:2px}' +
    '.akA{border-radius:50%;display:grid;place-items:center;flex:none;font-style:normal;font-weight:700;color:#fff;overflow:hidden}.akA img{width:100%;height:100%;object-fit:cover;display:block}.akStop *{animation-play-state:paused!important}' +
    '#akW{position:fixed;inset:0;z-index:2147482050;background:#1d0719;color:#fff;font-family:Inter,Roboto,system-ui,sans-serif;display:flex;flex-direction:column;text-align:left}.akWh{flex:none;background:#150411;padding-top:calc(var(--tg-content-safe-area-inset-top,0px) + env(safe-area-inset-top,0px))}.akWc{max-width:560px;width:100%;margin:0 auto}.akTp{height:50px;display:flex;align-items:center;font-size:18px;font-weight:700}#akW .akTp button{width:48px;height:50px;border:0;background:none!important;color:#fff!important;font-size:29px;line-height:1;padding:0 0 4px}.akTb{display:flex}#akW .akTb button{flex:1;height:44px;border:0;border-bottom:3px solid transparent;border-radius:0;background:none!important;color:#cfa3ba!important;font-size:14.5px;font-weight:600}#akW .akTb .akOn{color:#fff!important;border-bottom-color:#ff5fa8}.akBd{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}' +
    '.akHe{height:140px;position:relative;overflow:hidden;background:radial-gradient(120% 140% at 10% 0,#f45fa0 0,#d02f7c 45%,#86196a 100%)}.akHe div{position:absolute;left:14px;right:14px;bottom:12px}.akHe b{display:block;font-size:23px;font-weight:800;line-height:1.15}.akHe span{font-size:13.5px;color:#ffe9f3}.akMe{background:#3a1031;padding:12px 14px;display:flex;gap:12px;align-items:center}.akMt{flex:1;min-width:0}.akMt b{font-size:17px;line-height:1.25;display:block}.akMt small{display:block;font-size:13px;line-height:1.4;color:#ecc4d9;margin-top:2px}.akPr{height:8px;border-radius:4px;background:#1d0719;margin-top:8px;overflow:hidden}.akPr i{display:block;height:100%;background:#ff5fa8}' +
    '.akS{display:flex;gap:10px;padding:14px 14px 0}.akS div{flex:1;min-width:0;background:#3a1031;border-radius:10px;padding:10px 6px;text-align:center;font-size:12.5px;line-height:1.35;color:#ecc4d9}.akS b{display:flex;gap:4px;justify-content:center;align-items:center;font-size:17px;color:#ffd76a;margin-bottom:3px}.akS img{width:18px;height:18px}#akW h3{font-size:16px;margin:18px 14px 9px;color:#fff;font-weight:700}.akRw{display:flex;align-items:center;gap:12px;padding:8px 14px;border-top:1px solid #ffffff12;min-height:52px}.akRn{flex:1;min-width:0}.akRn b{display:block;font-size:15px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.akRn small{display:block;font-size:12.5px;color:#ecc4d9}.akRp{width:26px;flex:none;text-align:center;font-weight:700;color:#cfa3ba;font-size:15px}.akRw>strong{font-size:15px;font-weight:700;white-space:nowrap}.akRo{background:#64194f}.akTx{padding:0 14px;font-size:14px;line-height:1.45;color:#ecc4d9}.akTx strong{color:#ffd76a}.akNt{font-size:12.5px;color:#cfa3ba;padding:11px 14px 4px;line-height:1.45}#akW .akYb{display:block;width:calc(100% - 24px);margin:10px 12px 18px;height:46px;border:0;border-radius:10px;background:linear-gradient(#ffefb0,#ffc02e)!important;color:#5c1a00!important;font-size:16px;font-weight:700}' +
    '.akPd{display:flex;justify-content:center;align-items:flex-end;gap:10px;padding:14px 12px 0;background:linear-gradient(#3a1031,#1d0719)}.akPd>div{flex:1;min-width:0;text-align:center;display:flex;flex-direction:column;align-items:center;cursor:pointer}.akPd>div>b{font-size:15px;margin-top:6px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.akPd small{font-size:12.5px;color:#ecc4d9;min-height:16px}.akK{width:100%;margin-top:8px;border-radius:8px 8px 0 0;background:#8a2368;padding-top:7px;font-weight:700}.akK em{display:block;font-style:normal;font-size:13px;color:#ffd76a;margin-top:2px}.akFt{flex:none;background:#150411;padding:10px 12px calc(12px + env(safe-area-inset-bottom,0px))}#akW .akFt button{display:block;width:100%;height:50px;border:0;border-radius:10px;background:linear-gradient(#e8458f,#b92472)!important;color:#fff!important;font-size:17px;font-weight:700}' +
    '@media(max-width:350px){.akX>b{font-size:18px}.akC{width:76px;height:76px;right:22px}.akD1{right:78px;width:40px;height:40px}.akD2{width:40px;height:40px}#akH .akBt{padding:0 10px;font-size:13px}}@media(prefers-reduced-motion:reduce){#akH *{animation:none!important}}');
  document.head.appendChild(st);

  // ---------- pogonlar
  function star(x, y, r) { var p = ''; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .42 : r; p += (x + q * Math.cos(a)).toFixed(1) + ',' + (y + q * Math.sin(a)).toFixed(1) + ' '; } return '<polygon points="' + p + '" fill="#ffd257"/>'; }
  function chv(n) { var s = ''; for (var i = 0; i < n; i++) s += '<path d="M6 ' + (33 - i * 7) + 'l10-6 10 6" fill="none" stroke="#ffd257" stroke-width="3"/>'; return s; }
  function bar(n) { var s = ''; for (var i = 0; i < n; i++) s += '<path d="M' + (n === 1 ? 16 : 12 + i * 8) + ' 6v36" stroke="#d8433b" stroke-width="2.4"/>'; return s; }
  var BD = [chv(1), chv(3), bar(1) + star(11, 34, 4.6) + star(21, 34, 4.6), bar(1) + star(11, 34, 4.6) + star(21, 34, 4.6) + star(16, 24, 4.6) + star(16, 14, 4.6), bar(2) + star(16, 24, 7), bar(2) + star(9, 34, 6) + star(23, 34, 6) + star(16, 17, 6), star(16, 13, 8) + star(16, 31, 8)];
  function badge(i, h) { return i < 0 || !BD[i] ? '' : '<svg viewBox="0 0 32 48" style="height:' + h + 'px;width:' + Math.round(h * 2 / 3) + 'px;flex:none;display:block" aria-hidden="true"><path d="M3 10L16 2l13 8v35H3z" fill="' + (i > 5 ? '#274a2c' : '#24406b') + '" stroke="#ffd257" stroke-width="1.6"/>' + BD[i] + '</svg>'; }
  var CL = ['#6d4bd8', '#c2603a', '#2f8f83', '#3a6fc2', '#a33f6b', '#7a8a2e', '#b5852a', '#4b6b8a'];
  function av(p, s) { return '<i class="akA" style="width:' + s + 'px;height:' + s + 'px;font-size:' + Math.round(s * .44) + 'px;background:' + CL[Number(String(p.id).slice(-3)) % CL.length] + '">' + (p.av ? '<img src="/api/av/' + encodeURIComponent(p.id) + '" alt="">' : esc(Array.from(p.nm)[0] || '?').toUpperCase()) + '</i>'; }
  function rk(r) { return r < 0 ? '' : D.ranks[r][0]; }
  function nm(p) { return '<b data-noi18n="1">' + esc(p.nm) + '</b>'; }

  // ---------- harakat: zarralar va aylanuvchi tanga (30 kadr/soniya; ko'rinmasa to'xtaydi)
  var FX = [], still = false; try { still = matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) {}
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function part(w, h, y) { var k = Math.random(), b = { x: rnd(0, w), y: y == null ? h + 10 : y, p: rnd(0, 6) }; if (k < .16) { b.t = 0; b.r = rnd(9, 20); b.v = rnd(5, 11); b.a = rnd(.08, .17); b.s = rnd(.3, .7); } else if (k < .8) { b.t = 1; b.r = rnd(.9, 2.3); b.v = rnd(9, 24); b.a = rnd(.45, .95); b.s = rnd(.8, 2); } else { b.t = 2; b.r = rnd(3.5, 6.5); b.v = rnd(7, 15); b.a = rnd(.6, 1); b.s = rnd(1.2, 2.4); } return b; }
  function addFx(c) { var w = c.clientWidth, h = c.clientHeight, R = Math.min(2, window.devicePixelRatio || 1); if (!w) return; c.width = w * R; c.height = h * R; var g = c.getContext('2d'); g.setTransform(R, 0, 0, R, 0, 0); var P = []; for (var i = 0, n = Math.min(110, Math.round(w * h / 1000)); i < n; i++) P.push(part(w, h, rnd(0, h))); FX.push({ c: c, g: g, w: w, h: h, P: P }); go(); }
  function drawFx(f, d) {
    var g = f.g; g.clearRect(0, 0, f.w, f.h);
    for (var i = 0; i < f.P.length; i++) {
      var q = f.P[i]; q.y -= q.v * d; q.p += q.s * d; if (q.y < -22) { f.P[i] = part(f.w, f.h); continue; }
      var x = q.x + Math.sin(q.p) * 6, e = Math.min(1, Math.max(0, q.y / 26 + .15)), tw = .55 + .45 * Math.sin(q.p * 2.2), r = q.r;
      if (q.t === 0) { var z = g.createRadialGradient(x, q.y, 0, x, q.y, r); z.addColorStop(0, 'rgba(255,215,235,' + q.a + ')'); z.addColorStop(1, 'rgba(255,190,225,0)'); g.fillStyle = z; g.beginPath(); g.arc(x, q.y, r, 0, 7); g.fill(); }
      else if (q.t === 1) { g.fillStyle = 'rgba(255,236,245,' + q.a * e * tw + ')'; g.beginPath(); g.arc(x, q.y, r, 0, 7); g.fill(); }
      else { r *= .5 + .5 * tw; g.fillStyle = 'rgba(255,232,160,' + q.a * e * tw + ')'; g.beginPath(); g.moveTo(x, q.y - r); g.quadraticCurveTo(x, q.y, x + r, q.y); g.quadraticCurveTo(x, q.y, x, q.y + r); g.quadraticCurveTo(x, q.y, x - r, q.y); g.quadraticCurveTo(x, q.y, x, q.y - r); g.fill(); }
    }
  }
  function drawCoin(t) { var c = document.querySelector('#akH .akC'); if (!c || !spinOk) return; var g = c.getContext('2d'), p = (Math.sin(t / 1500) * .5 + .5) * (F - 1), i = Math.min(F - 2, p | 0); g.clearRect(0, 0, 232, 232); g.globalAlpha = 1; g.drawImage(spin, i * 232, 0, 232, 232, 0, 0, 232, 232); g.globalAlpha = p - i; g.drawImage(spin, (i + 1) * 232, 0, 232, 232, 0, 0, 232, 232); }
  function live(f) { return f.c.isConnected && (f.c.closest('#akW') ? true : homeOn()); }
  function homeOn() { return vis && !$('akW') && !$('rcFrameOv') && !$('mxOv') && $('akH') && $('akH').offsetParent; }
  var lt = 0;
  function frame(t) { raf = 0; FX = FX.filter(function (f) { return f.c.isConnected; }); if (document.hidden) return; var any = false; if (t - lt >= 30) { var d = Math.min(.06, (t - lt) / 1000); lt = t; FX.forEach(function (f) { if (live(f)) { any = true; drawFx(f, d); } }); if (homeOn()) { any = true; drawCoin(t); } } else any = true; if (any && !still) raf = requestAnimationFrame(frame); }
  function go() { if (!raf) raf = requestAnimationFrame(frame); }
  function loadCoin() { if (spin) return; spin = new Image(); spin.onload = function () { spinOk = true; go(); }; spin.src = '/img/ak-coin.webp'; }

  // ---------- bosh sahifa
  function cd() { if (!D) return; var s = Math.max(0, Math.floor((D.end - Date.now() - off) / 1000)), c = document.querySelector('#akH .akCd'), z = function (n) { return ('0' + n).slice(-2); }; if (c) { var d = Math.floor(s / 86400), t = z(Math.floor(s / 3600) % 24) + ':' + z(Math.floor(s / 60) % 60) + ':' + z(s % 60); if (c.__d !== d) { c.__d = d; c.firstChild.textContent = d ? d + ' kun' : ''; } c.lastChild.textContent = t; } if (!s && D.on) { D.on = false; at = 0; } }
  function homeHtml() {
    var T = D.top, h = '';
    if (T.length && D.on) { var one = T.slice(0, 12).map(function (p) { return '<span>' + badge(p.r, 20) + nm(p) + (p.r < 0 ? '<i style="font-style:normal">' + p.n + ' ta odam</i>' : '<i style="font-style:normal">' + rk(p.r) + '</i>') + '</span>'; }).join(''), k = Math.max(1, Math.ceil(5 / Math.min(12, T.length))), all = ''; while (k--) all += one; h += '<div class="akT" data-g="1"><div class="akTr" style="animation-duration:' + Math.max(16, Math.min(12, T.length) * 4) + 's">' + all + all + '</div></div>'; }
    if (D.on) h += '<div class="akB" data-g="0"><i class="akBl akB1"></i><i class="akBl akB2"></i><i class="akBl akB3"></i><i class="akRy"></i><i class="akGl"></i><canvas class="akPt"></canvas><img class="akD akD1" src="/img/ak-oq.webp" alt=""><canvas class="akC" width="232" height="232"></canvas><img class="akD akD2" src="/img/ak-qora.webp" alt=""><i class="akSh"></i><div class="akX"><b>Do‘st olib keling</b><div class="akP"><span>Har bir odam uchun</span><strong>100 tanga</strong></div><div class="akR"><button class="akBt" data-g="s">Do‘st qo‘shish</button><div class="akCd"><b></b><i></i></div></div></div></div>' +
      '<div class="akL"><div data-g="g"><b>Botni admin qiling</b><small>2000 tangagacha</small></div><div data-g="1"><b>Reyting</b><small>10 kishiga Dragon</small></div></div>';
    else h += '<div class="akO" data-g="1"><div class="akOh"><b>' + (D.on ? 'Eng ko‘p odam qo‘shganlar' : 'Aksiya tugadi. G‘oliblar') + '</b><a>Reyting</a></div>' + (T.length ? '<div class="akOr">' + T.slice(0, 3).map(function (p) { return '<div>' + av(p, 38) + '<span>' + nm(p) + '<small>' + p.n + ' ta</small></span></div>'; }).join('') + '</div>' : '<div class="akO0">Hali hech kim yo‘q. Birinchi bo‘ling!</div>') + '<div class="akDr"><b>Birinchi 10 kishiga Dragon bot ochiladi</b><small>Eng kuchli botimiz bilan o‘ynaysiz</small></div></div>';
    return h;
  }
  function draw() {
    var hero = $('hzHero'), r = $('akH');
    if (!D || !D.show || (!D.on && !D.top.length) || window.SP_GUEST) { if (r) r.remove(); return; }
    if (!hero || !hero.parentNode) return;
    if (!r) { r = document.createElement('div'); r.id = 'akH'; r.setAttribute('data-nott', '1'); r.onclick = click; drawn = ''; if (IO) IO.disconnect(); }
    if (r.nextSibling !== hero || r.parentNode !== hero.parentNode) { hero.parentNode.insertBefore(r, hero); if (window.IntersectionObserver) { if (IO) IO.disconnect(); IO = new IntersectionObserver(function (e) { vis = e[e.length - 1].isIntersecting; r.classList.toggle('akStop', !vis); if (vis) go(); }); IO.observe(r); } }
    var sh = hero.offsetParent ? '' : 'none'; if (r.style.display !== sh) r.style.display = sh;
    var k = JSON.stringify([D.on, D.top.slice(0, 12)]);
    if (k !== drawn && !sh) { drawn = k; r.innerHTML = homeHtml(); var c = r.querySelector('.akPt'); if (c) addFx(c); loadCoin(); }
    cd(); if (homeOn()) go();
  }
  function click(e) { var t = e.target.closest && e.target.closest('[data-g]'), g = t && t.getAttribute('data-g'); if (g === 's') { e.stopPropagation(); return share(); } if (g === 'g') return group(); if (g) open(+g); }

  // ---------- oyna
  function meBox() { var m = D.me, nx = null; D.ranks.some(function (r) { if (m.n < r[1]) { nx = r; return true; } }); var fr = m.r < 0 ? 0 : D.ranks[m.r][1]; return '<div class="akMe">' + av(m, 46) + '<div class="akMt"><b>Siz ' + fm(m.n) + ' ta odam olib keldingiz</b><small>' + (nx ? nx[0] + ' unvonigacha yana ' + fm(nx[1] - m.n) + ' ta' : 'Siz eng yuqori unvondasiz') + '</small>' + (nx ? '<div class="akPr"><i style="width:' + Math.round((m.n - fr) * 100 / (nx[1] - fr)) + '%"></i></div>' : '') + '</div></div>'; }
  var CN = '<img src="/img/ak-tanga.webp" alt="">';
  function row(n, a, b) { return '<div class="akRw"><span class="akRp">' + n + '</span><div class="akRn"><b>' + a + '</b><small>' + b + '</small></div></div>'; }
  var V = [function () {
    return '<div class="akHe"><canvas class="akPt"></canvas><div><b>Har bir odam uchun 100 tanga</b><span>' + (D.on ? '14-yanvar 23:59 gacha' : 'Aksiya tugadi') + '</span></div></div>' + meBox() + '<div class="akS"><div data-g="me"><b>' + fm(D.me.n) + '</b>olib kelgan odamingiz</div><div><b>' + CN + fm(D.me.coins) + '</b>olgan tangangiz</div><div data-g="1"><b>' + (D.me.place ? D.me.place + '-o‘rin' : '—') + '</b>reytingda</div></div>' +
      '<h3>Qanday ishlaydi</h3>' + row(1, 'Havolani yuboring', 'Do‘stingizga yoki guruhga') + row(2, 'Do‘stingiz ilovaga kiradi', 'Oldin kirmagan yangi odam bo‘lishi kerak') + row(3, 'Sizga 100 tanga tushadi', 'Do‘stingiz kirishi bilan, darhol') + '<div class="akNt">Do‘stingizning o‘ziga ham 500 tanga beriladi.</div>' +
      '<h3>Dragon bot ochiladi</h3><div class="akMe"><div class="akMt"><b>Birinchi 10 kishiga</b><small>Dragon hali hech kimga ochilmagan. Eng ko‘p odam olib kelgan 10 kishi u bilan birinchi bo‘lib o‘ynaydi. G‘oliblar ro‘yxati aksiya tugagach tekshiriladi.</small></div></div>' +
      '<h3>Guruhingiz bormi?</h3><div class="akTx"><span>Botni guruhingizga admin qiling. Guruhda nechta a’zo bo‘lsa, shuncha tanga olasiz,</span> <strong>2000 tangagacha</strong></div><div class="akS"><div><b>' + CN + '150</b>150 a’zoli guruh</div><div><b>' + CN + '900</b>900 a’zoli guruh</div><div><b>' + CN + '2000</b>2000 va undan ko‘p</div></div><div class="akNt">Har bir guruh uchun bir marta beriladi. Bot adminlikdan olinsa, tanga qaytarib olinadi.</div><button class="akYb" data-g="g">Botni guruhga qo‘shish</button>';
  }, function () {
    var T = D.top, h = ''; if (!T.length) return '<div class="akNt" style="padding-top:40px;text-align:center;font-size:15px">Hali hech kim yo‘q. Birinchi bo‘ling!</div>';
    var o = T.length > 2 ? [1, 0, 2] : T.length > 1 ? [1, 0] : [0];
    h += '<div class="akPd">' + o.map(function (i) { var p = T[i]; return '<div data-w="' + p.id + '">' + av(p, i ? 54 : 68) + nm(p) + '<small>' + rk(p.r) + '</small><div class="akK" style="height:' + [80, 62, 52][i] + 'px">' + (i + 1) + '<em>' + fm(p.n) + ' ta odam</em></div></div>'; }).join('') + '</div>';
    var mine = false; T.slice(0, 3).forEach(function (p) { if (p.id === D.me.id) mine = true; });
    T.slice(3).forEach(function (p, i) { var me = p.id === D.me.id; if (me) mine = true; h += line(p, i + 4, me); });
    if (!mine && D.me.n) h += line(D.me, D.me.place, true);
    if (D.adm && !D.on) h += '<button class="akYb" data-g="d"' + (D.opened ? ' disabled style="opacity:.6"' : '') + '>' + (D.opened ? 'Dragon ochilgan' : 'Dragonni birinchi 10 kishiga ochish') + '</button>';
    return h + '<div class="akNt">Birinchi 10 kishiga Dragon bot ochiladi. Ism bosilsa, kimlarni olib kelgani ko‘rinadi.</div>';
  }, function () {
    return meBox() + D.ranks.map(function (r, i) { return '<div class="akRw' + (i === D.me.r ? ' akRo' : '') + '">' + badge(i, 42) + '<div class="akRn"><b>' + r[0] + '</b></div><strong>' + fm(r[1]) + ' ta odam</strong></div>'; }).join('') + '<div class="akNt">Unvon profilingizda va reytingda ismingiz yonida ko‘rinadi. Aksiya tugagach ham saqlanadi.</div>';
  }];
  function line(p, n, me) { return '<div class="akRw' + (me ? ' akRo' : '') + '" data-w="' + p.id + '" style="cursor:pointer"><span class="akRp">' + n + '</span>' + av(p, 34) + '<div class="akRn">' + (me ? '<b>Siz</b>' : nm(p)) + (p.r >= 0 ? '<small>' + rk(p.r) + '</small>' : '') + '</div><strong>' + fm(p.n) + '</strong></div>'; }
  function whoHtml() { if (!who.nm) return '<div class="akNt" style="padding-top:40px;text-align:center">Yuklanmoqda…</div>'; return '<div class="akMe">' + av(who, 46) + '<div class="akMt">' + nm(who) + '<small>' + fm(who.n) + ' ta odam olib kelgan</small></div></div>' + who.list.map(function (p, i) { var d = new Date(p.t); return '<div class="akRw"><span class="akRp">' + (who.list.length - i) + '</span>' + av(p, 34) + '<div class="akRn">' + nm(p) + '<small>' + ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ', ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + '</small></div></div>'; }).join('') + (who.list.length ? '' : '<div class="akNt" style="padding-top:30px;text-align:center">Hali hech kim yo‘q</div>'); }
  function paint(top) {
    var w = $('akW'); if (!w || !D) return; w.querySelector('.akTi').textContent = who ? 'Kimlarni olib keldi' : 'Do‘st olib keling'; w.querySelector('.akTb').style.display = who ? 'none' : '';
    [].forEach.call(w.querySelectorAll('.akTb button'), function (b, i) { b.className = i === tab ? 'akOn' : ''; }); w.querySelector('.akFt').style.display = D.on ? '' : 'none';
    var b = w.querySelector('.akBd'), y = b.scrollTop; b.firstChild.innerHTML = who ? whoHtml() : V[tab](); b.scrollTop = top ? 0 : y; var c = b.querySelector('.akPt'); if (c) addFx(c);
  }
  function openWho(id) { who = { id: id, list: [] }; paint(1); api('?who=' + encodeURIComponent(id)).then(function (d) { if (who && who.id === id && d && d.list) { d.av = (D.top.concat(D.me).filter(function (p) { return p.id === id; })[0] || {}).av; d.id = id; who = d; if (!d.nm) d.nm = 'O‘yinchi'; paint(1); } }); }
  function back() { if (who) { who = null; return paint(1); } close(); }
  function close() { var w = $('akW'); if (w) w.remove(); who = null; try { Telegram.WebApp.BackButton.offClick(back); Telegram.WebApp.BackButton.hide(); } catch (e) {} go(); }
  function open(t) {
    if (!D) return load(function () { if (D) open(t); }); tab = t || 0; who = null;
    if (!$('akW')) {
      var w = document.createElement('div'); w.id = 'akW'; w.setAttribute('data-nott', '1'); w.innerHTML = '<div class="akWh"><div class="akWc"><div class="akTp"><button data-x="1" aria-label="Orqaga">‹</button><span class="akTi"></span></div><div class="akTb"><button data-t="0">Aksiya</button><button data-t="1">Reyting</button><button data-t="2">Unvonlar</button></div></div></div><div class="akBd"><div class="akWc"></div></div><div class="akFt"><div class="akWc"><button data-s="1">Do‘stga havola yuborish</button></div></div>';
      w.onclick = function (e) {
        var q = function (a) { var n = e.target.closest('[' + a + ']'); return n && n.getAttribute(a); }, v;
        if (q('data-x')) return back(); if (q('data-s')) return share(); if ((v = q('data-t'))) { tab = +v; who = null; return paint(1); } if ((v = q('data-w'))) return openWho(v);
        v = q('data-g'); if (v === 'g') return group(); if (v === 'me') return openWho(D.me.id); if (v === '1') { tab = 1; return paint(1); }
        if (v === 'd' && !D.opened && confirm('Dragon birinchi 10 kishiga ochilsinmi? Avval ro‘yxatni tekshiring.')) api('/dragon', 1).then(function (d) { if (d && d.top) { D = d; paint(); } });
      };
      document.body.appendChild(w); try { Telegram.WebApp.BackButton.show(); Telegram.WebApp.BackButton.onClick(back); } catch (e) {}
    }
    paint(1); load(function () { if ($('akW') && !who) paint(); });
  }
  function api(q, post) { return fetch('/api/aksiya' + (q || ''), { method: post ? 'POST' : 'GET', headers: { 'x-init-data': idata() } }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function load(cb) {
    if (busy || !idata() || window.SP_GUEST) return; busy = true; at = Date.now();
    api().then(function (d) {
      busy = false; if (!d || !d.top) return; D = d; off = d.now - Date.now(); if (d.dragon) window.SP_DGN = 1;
      if (d.on) { if (!old) { old = window.refGo || 1; window.refGo = function () { open(0); }; } } else if (old && old !== 1) { window.refGo = old; old = null; }
      draw(); if (cb) cb();
    });
  }
  window.spAks = { open: open, share: share, badge: badge, rank: function () { return D && D.me.r >= 0 ? { r: D.me.r, name: rk(D.me.r), n: D.me.n } : null; } };
  setInterval(function () {
    if (document.hidden) return; var h = $('hzHero');
    if (h && h.offsetParent && !$('rcFrameOv') && !$('mxOv') && Date.now() - at > (D ? 60000 : 8000)) load();
    draw();
  }, 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) go(); });
})();
