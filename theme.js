/* theme.js — 🎨 platforma mavzusi: bitta shrift, bir xil fon (yengil gradient + xira shashka katakchalari) va 3 ta tungi mavzu.
   W · Yog‘och (standart: chess.com uslubidagi to‘q yog‘och), E · Samarqand (to‘q ko‘k, xira oltin naqsh), A · Tungi ko'k, B · Grafit, C · Zumrad.
   Fon localStorage('spTheme'), kun/tun rejimi localStorage('spThMode') da. Kartalar ranglari --spCard, --spLine, --spMute … o‘zgaruvchilarida (homex.js va navbar.js ishlatadi).
   B va C uchun: sahifadagi binafsha/ko'k to'q ranglar (fon, chegara, gradient) yorug'ligi saqlangan holda mavzu rangiga almashtiriladi —
   doska kataklari, donalar, oltin va yashil urg'ular o'zgarmaydi. Eski «Fon rasmi» (spBgPicker) qo'shimcha sifatida qoladi. */
;(function () {
  if (window.__spTheme) return; window.__spTheme = 1;
  var T = {
    // Fon yorug'lashtirildi (bo'g'iq ko'rinmasin). hdr/bg/nav rasmning yangi yorug'ligiga moslandi;
    // kartalar biroz to'qroq qilindi, aks holda yorug' yog'ochda yo'qolib ketardi.
    w: { name: 'Yog‘och', icon: '', hdr: '#6b4726', bg1: '#8a5a2d', bg2: '#6d4522', nav: '#432d18', pat: 'wood', acc: '#81b64c', h: null, line: 'rgba(255,255,255,.14)',
      v: { card: 'rgba(32,22,15,.72)', cline: 'rgba(255,255,255,.16)', mute: '#d8cbbb', mute2: '#b7a895', on: 'rgba(93,138,47,.35)', onl: 'rgba(129,182,76,.7)', pill: '#5d8a2f', fade: 'rgba(109,69,34,1)', btn: '#3a2819', btnSh: '#201409' } },
    e: { name: 'Samarqand', icon: '', hdr: '#121c63', bg1: '#121c63', mid: '#0b1240', bg2: '#070a28', nav: '#0a0d33', pat: 'sam', acc: '#3fa34d', h: null, line: 'rgba(232,196,106,.28)' },
    a: { name: 'Tungi ko‘k', icon: '🌙', bg1: '#1c1854', bg2: '#110e33', nav: '#0e0c2b', chk: 'rgba(255,255,255,.035)', acc: '#3fa34d', h: null },
    b: { name: 'Grafit', icon: '⚫', bg1: '#22201d', bg2: '#161512', nav: '#121110', chk: 'rgba(255,255,255,.03)', acc: '#629924', h: 38, s: 0.07, tx: 0.05 },
    c: { name: 'Zumrad', icon: '🟢', bg1: '#123328', bg2: '#0a1c16', nav: '#08150f', chk: 'rgba(255,255,255,.035)', acc: '#3fa34d', h: 158, s: 0.45, tx: 0.25 },
    d: { name: 'Kunduzgi', icon: '☀️', hdr: '#ffffff', bg1: '#f6f7fb', bg2: '#e8ebf3', nav: '#ffffff', chk: 'rgba(40,40,120,.045)', acc: '#2f9e44', h: null, mode: 'light', line: 'rgba(30,30,90,.10)' }
  };
  // Rasmli fonlar (public/fon/fN.webp, kichigi tN.webp) va odamning o'z rasmi (own, localStorage spFonImg + spFonAvg). [nomi, o'rtacha rang r,g,b]
  // Karta, yozuv va chiziqlar rangi fonning o'rtacha rangidan hisoblanadi (fonPal); yorug' fonda — oq karta va to'q yozuv. Tanlash oynasi: fonview.js, server: fon.js
  var FN = [["Klassik",72,69,65],["Standart",44,40,39],["Tungi",22,27,53],["Movut",57,89,49],["Kumush",222,223,227],["Yog‘och",48,32,18],["Zarang",154,117,69],["Qizil daraxt",67,26,18],["Qizil charm",76,14,14],["Jigar charm",55,35,21],["Shashka",46,53,72],["Metall",55,56,60],["Karbon",33,34,39],["Oq marmar",235,232,229],["Qora marmar",38,39,40],["Kosmos",16,36,78],["Okean",18,94,138],["Osmon",80,115,157],["Bo‘ron",43,46,52],["Tog‘lar",38,54,93],["Shafaq",99,47,74],["Samarqand",19,38,77],["Feruza",16,78,88],["Qog‘oz",234,227,211],["Bahor",111,138,58],["Binafsha",53,38,104],["Pushti",184,95,134],["Oltin tun",31,23,14],["Muz",61,99,126]];
  function lin(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function lumOf(a) { return 0.2126 * lin(a[0]) + 0.7152 * lin(a[1]) + 0.0722 * lin(a[2]); }
  function fonPal(a) {
    var L = lumOf(a), lt = L > 0.45, x = hsl(a[0], a[1], a[2]), h = x[0], s = Math.min(x[1], 0.6), c = function (s1, l) { return rgb(h, s1, l).join(','); };
    var p = lt ? { card: c(Math.min(s, .35), .97), ink: c(Math.min(s, .4), .13), mute: c(Math.min(s, .25), .33), acc: c(Math.min(Math.max(s, .3), .5), .28), bar: c(Math.min(s, .3), .93), sub: c(Math.min(s, .25), .86) }
      : { card: c(s * .75, .115), ink: c(Math.min(s + .15, .55), .95), mute: c(Math.min(s + .05, .38), .74), acc: c(Math.min(s + .2, .7), .77), bar: c(s * .75, .09), sub: c(s * .6, .235) };
    p.lt = lt; p.dim = lt || L <= 0.13 ? 0 : Math.min(0.55, 1 - Math.pow(0.13 / L, 1 / 2.2)); return p;   // dim — oq sarlavha o'qilishi uchun yorug'roq fonga tushadigan parda
  }
  function mkFon(name, src, a, th) {
    var p = fonPal(a), R = function (k) { return 'rgb(' + p[k] + ')'; }, A = function (k, o) { return 'rgba(' + p[k] + ',' + o + ')'; };
    return { name: name, icon: '', pat: 'img', src: src, th: th || src, avg: a, lt: p.lt, p: p, hdr: R('bar'), bg1: R('bar'), bg2: R('bar'), nav: R('bar'), acc: '#81b64c', h: null, line: A('acc', .22),
      v: { card: A('card', .9), cline: A('acc', .28), mute: R('mute'), mute2: R('mute'), on: 'rgba(93,138,47,.35)', onl: 'rgba(129,182,76,.7)', pill: '#5d8a2f', fade: R('bar'), btn: R('sub'), btnSh: R('bar') } };
  }
  // sh — bosh sahifada kartalar shaffof: yorqin rasmga tushadigan parda (homepro.js), oq yozuv o'qilishi uchun
  var SH = { 3: .15, 6: .35, 10: .32, 16: .42, 17: .42, 18: .06, 19: .25, 20: .32, 22: .06, 24: .42, 26: .38, 28: .32 };
  FN.forEach(function (f, i) { T['f' + i] = mkFon(f[0], '/fon/f' + i + '.webp', f.slice(1), '/fon/t' + i + '.webp'); T['f' + i].p.sh = Math.max(SH[i] || 0, SH[i] ? T['f' + i].p.dim : 0); });
  var OWN_IMG = '', OWN_AVG = '';
  function loadOwn() {
    var a = null; try { OWN_IMG = localStorage.getItem('spFonImg') || OWN_IMG; a = JSON.parse(localStorage.getItem('spFonAvg') || OWN_AVG || 'null'); } catch (e) { try { a = JSON.parse(OWN_AVG || 'null'); } catch (e2) {} }
    if (/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+\/=]+$/.test(OWN_IMG) && a && a.length === 3) T.own = mkFon('O‘z rasmim', OWN_IMG, a.map(function (v) { return Math.max(0, Math.min(255, Number(v) || 0)); })); else delete T.own;
    if (T.own && !T.own.lt) T.own.p.sh = Math.max(.3, T.own.p.dim);
  }
  loadOwn();
  // 🌗 Avto: Telegram'ning mavzusi bo'yicha (kunduzgi → D, tungi → A)
  function tgLight() { try { var W = window.Telegram && Telegram.WebApp; return !!(W && W.colorScheme === 'light'); } catch (e) { return false; } }
  var themeMemory = Object.create(null);
  function ls(k, v) {
    if (v !== undefined) {
      themeMemory[k] = String(v);
      try { localStorage.setItem(k, v); } catch (e) {}
      return;
    }
    if (Object.prototype.hasOwnProperty.call(themeMemory, k)) return themeMemory[k];
    try { return localStorage.getItem(k) || ''; } catch (e) { return ''; }
  }
  var DEF = 'w';   // tanlanmagan bo'lsa (standart)
  // Fon va yorug'lik rejimi mustaqil. Eski d/auto tanlovlari rejim sifatida o'qiladi.
  function platDef() { var p = window.spPlatformTheme; return (p && T[p]) ? p : DEF; }
  function mode() {
    var v = ls('spThMode');
    if (v === 'light' || v === 'dark' || v === 'auto') return v;
    var k = ls('spThUser') === '1' ? ls('spTheme') : '';
    return k === 'd' ? 'light' : k === 'auto' ? 'auto' : (!T[k] && platDef() === 'd' ? 'light' : 'dark');
  }
  function isLight() { var kf = ls('spThUser') === '1' && T[ls('spTheme')]; if (kf && kf.lt) return true;   // yorug' rasmli fon — doim to'q yozuv
    var v = mode(); return v === 'light' || (v === 'auto' && tgLight()); }
  function cur() {
    var k = ls('spThUser') === '1' ? ls('spTheme') : '';
    if (!T[k] || k === 'd') k = platDef();
    return k === 'd' && !isLight() ? DEF : k;
  }
  function paintTheme() { var t = T[cur()]; return isLight() ? Object.assign({}, t, {mode:'light'}) : t; }
  var FONT = '"Roboto","Segoe UI",-apple-system,BlinkMacSystemFont,"SF Pro Text","Noto Sans",system-ui,Arial,sans-serif';

  // ---- asosiy CSS: shrift, fon, pastki menyu
  var st = document.createElement('style'); st.id = 'spThemeCss';
  function css(k) {
    var t = T[k];
    var v = t.v || {};
    return ':root{--spBg1:' + t.bg1 + ';--spBg2:' + t.bg2 + ';--spNav:' + t.nav + ';--spAcc:' + t.acc +
      (t.v ? ';--spCard:' + v.card + ';--spLine:' + v.cline + ';--spMute:' + v.mute + ';--spMute2:' + v.mute2 + ';--spOn:' + v.on + ';--spOnLine:' + v.onl + ';--spPill:' + v.pill + ';--spFade:' + v.fade : '') + '}' +
      (t.v ? 'html body #nvTcChip,html body #nvMore{background:' + v.btn + '!important;box-shadow:0 5px 0 ' + v.btnSh + '!important}' : '') +
      'html body #mnPanel#mnPanel,html body #rkPanel#rkPanel,html body #spPz#spPz{background:' + bgImg(t) + '!important;background-color:' + t.bg2 + '!important}' +
      'html body,html body *:not(pre):not(code):not(kbd):not(samp){font-family:' + FONT + '!important}' +
      'html body,html body #nvPg#nvPg,html body #nvPlay#nvPlay,html body #lbPanel#lbPanel,html body #taP#taP,html body #tvP#tvP{background:' + bgImg(t) + '!important;background-color:' + t.bg2 + '!important}' +
      '#nvBar{background:' + t.nav + '!important;border-top:1px solid ' + (t.line || 'rgba(255,255,255,.08)') + '!important}' +
      '#nvBar button{font-weight:600}' + (t.p ? fonCss(t) : '');
  }
  function fonCss(t) {   // rasmli fon: bosh sahifa kartalari, tugmalar va yozuvlar shu fon tusida
    var p = t.p, m = t.lt ? 'light' : 'dark', H = 'html[data-classic-mode=' + m + '][data-classic-mode]', I = 'rgb(' + p.ink + ')', S = 'rgb(' + p.sub + ')', L = 'rgba(' + p.acc + ',.28)';
    return H + '{--cp-card:rgba(' + p.card + ',.9);--cp-line:' + L + ';--cp-text:' + I + ';--cp-muted:rgb(' + p.mute + ');--spInk:' + I + ';--spAccT:rgb(' + p.acc + ')}' +
      H + ' body #lbPanel #hzHero#hzHero #hxRt#hxRt,' + H + ' body #nvTcChip#nvTcChip,' + H + ' body #nvMore#nvMore{background:' + S + '!important;border-color:' + L + '!important;color:' + I + '!important}' +
      H + ' body #lbPanel #hzHero#hzHero #hxRt#hxRt :is(b,.lab,.lab span,small),' + H + ' body #nvTcChip#nvTcChip *,' + H + ' body #nvMore#nvMore *{color:' + I + '!important;text-shadow:none!important}' +
      H + ' body #nvDock#nvDock{background:linear-gradient(rgba(' + p.bar + ',0),rgb(' + p.bar + ') 24px)!important}' +
      H + ' body #nvBar#nvBar button:not(.on){color:rgb(' + p.mute + ')!important}' + H + ' body #nvBar#nvBar button.on{color:' + I + '!important}' +
      (t.lt ? H + ' body #lbPanel #hzHero#hzHero :is(.hxH,.igH){color:' + I + '!important;text-shadow:none!important}' : '');
  }
  // fon: tepada xira shashka katakchalari (pastga qarab yo'qoladi) + yengil gradient; sahifa bilan birga suriladi
  // Samarqand: tepada xira oltin nur + butun fonda xira sakkiz qirrali yulduz naqshi
  var STAR = "data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2756%27 height=%2756%27 viewBox=%270 0 56 56%27%3E%3Cg fill=%27none%27 stroke=%27%23e8c46a%27 stroke-opacity=%27.13%27 stroke-width=%271%27%3E%3Crect x=%2717%27 y=%2717%27 width=%2722%27 height=%2722%27/%3E%3Crect x=%2717%27 y=%2717%27 width=%2722%27 height=%2722%27 transform=%27rotate(45 28 28)%27/%3E%3Cpath d=%27M0 28h12.4M43.6 28H56M28 0v12.4M28 43.6V56%27/%3E%3C/g%3E%3C/svg%3E";
  function bgImg(t) {
    // Ilgari rasm ustiga 10–28% qora tushardi — ekran bo'g'iq ko'rinardi.
    // Endi aksincha: iliq yorug'lik tushadi, yog'och stol yorug' xonada turgandek bo'ladi.
    // O'lchandi: oq matn kontrasti tepada 4.8, pastda 8.2 (me'yor 4.5).
    if (t.pat === 'img') return (t.p.dim ? 'linear-gradient(rgba(0,0,0,' + t.p.dim.toFixed(2) + '),rgba(0,0,0,' + t.p.dim.toFixed(2) + ')),' : '') + 'url("' + t.src + '") center/cover no-repeat';
    if (t.pat === 'wood') return 'linear-gradient(180deg,rgba(255,241,218,.36),rgba(255,234,205,.26) 55%,rgba(255,228,196,.20)),url("/wood.webp?v=1") center top/cover';
    if (t.pat === 'sam') return 'radial-gradient(120% 360px at 50% -40px,rgba(232,196,106,.18),rgba(232,196,106,0) 70%),url("' + STAR + '") 0 0/56px 56px,linear-gradient(180deg,' + t.bg1 + ' 0,' + t.mid + ' 55%,' + t.bg2 + ' 100%)';
    var c = t.chk;
    return 'linear-gradient(180deg,transparent 0,' + t.bg1 + ' 260px,' + t.bg2 + ' 100%),' +
      'linear-gradient(45deg,' + c + ' 25%,transparent 25%,transparent 75%,' + c + ' 75%) 0 0/44px 44px,' +
      'linear-gradient(45deg,' + c + ' 25%,transparent 25%,transparent 75%,' + c + ' 75%) 22px 22px/44px 44px,' + t.bg1;
  }
  // 📱 Telegram'ning tepadagi paneli, orqa fon va pastki panel rangi — mavzuga mos (Bot API 6.9+ / 7.10+; eski versiyada o'zgarmaydi)
  function tgColors() {
    var t = T[cur()], W = window.Telegram && Telegram.WebApp; window.__spHdr = t.hdr || t.bg1;
    if (!W || !W.isVersionAtLeast) return;
    try { if (W.isVersionAtLeast('6.9')) { W.setHeaderColor(t.hdr || t.bg1); W.setBackgroundColor(t.bg2); } } catch (e) {}
    try { if (W.setBottomBarColor && W.isVersionAtLeast('7.10')) W.setBottomBarColor(t.nav); } catch (e) {}
  }
  window.spTgColors = tgColors;
  function syncClassicMode() { if (document.documentElement) document.documentElement.setAttribute('data-classic-mode', isLight() ? 'light' : 'dark'); }
  function boot() { syncClassicMode(); if (!document.head) return setTimeout(boot, 10); st.textContent = css(cur()); if (!st.parentNode) document.head.appendChild(st); tgColors(); }
  boot();
  document.addEventListener('DOMContentLoaded', tgColors); window.addEventListener('load', function () { tgColors(); setTimeout(tgColors, 1500); });

  // ---- rang almashtirish. B, C: binafsha/ko'k → mavzu tusi (yorug'lik saqlanadi). D (kunduzgi): to'q fon → och, och matn → to'q.
  function parse(c) { var m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return null; var p = m[1].split(',').map(function (x) { return parseFloat(x); }); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
  function hsl(r, g, b) { r /= 255; g /= 255; b /= 255; var M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, h = 0, s = 0; if (M !== m) { var d = M - m; s = l > 0.5 ? d / (2 - M - m) : d / (M + m); h = M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
  function rgb(h, s, l) { function f(n) { var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); } return [f(0), f(8), f(4)]; }
  function out(y, a) { return a < 1 ? 'rgba(' + y[0] + ',' + y[1] + ',' + y[2] + ',' + a + ')' : 'rgb(' + y[0] + ',' + y[1] + ',' + y[2] + ')'; }
  function each(str, fn) { return String(str).replace(/rgba?\([^)]+\)/g, function (c) { var o = parse(c); if (!o || o.a === 0) return c; return fn(o, hsl(o.r, o.g, o.b)) || c; }); }
  function hueMap(str, t, text) {
    return each(str, function (o, x) {
      if (x[0] < 210 || x[0] > 290 || x[1] < 0.12) return null;
      if (!text && x[2] > 0.62) return null;
      return out(rgb(t.h, text ? Math.min(x[1], t.tx) : Math.min(x[1], t.s), x[2]), o.a);
    });
  }
  // kunduzgi: fon / chegara
  function lightBg(str, border) {
    return each(str, function (o, x) {
      if (o.r > 235 && o.g > 235 && o.b > 235 && o.a < 0.5) return 'rgba(30,30,90,' + Math.min(0.12, o.a * (border ? 1.4 : 0.9)).toFixed(3) + ')';   // to'q fondagi oq shaffof → och fonda xira to'q
      if (x[2] >= 0.42) return null;                               // yorqin urg'ular (yashil, oltin, qizil kartalar) o'zgarmaydi
      if (x[0] >= 10 && x[0] <= 50 && x[1] > 0.25) return null;    // jigarrang/yog'och (doska kataklari, «Masalalar» lavhasi) o'zgarmaydi
      if (o.a < 0.7 && x[2] < 0.12) return null;                   // qora parda (oyna orqasi) o'zgarmaydi
      return out(rgb(x[0], Math.min(x[1], 0.35) * 0.55, border ? 0.86 - x[2] * 0.2 : 0.985 - x[2] * 0.32), o.a < 1 ? Math.max(o.a, 0.85) : 1);
    });
  }
  // kunduzgi: matn (orqa fon och bo'lsa)
  function lightTx(str) {
    return each(str, function (o, x) {
      if (x[2] > 0.6) return out(rgb(x[0], Math.min(x[1], 0.5) * 0.7, Math.max(0.12, 0.95 - x[2] * 0.82)), o.a);   // oq/och → to'q
      if (x[1] > 0.3 && x[2] > 0.42) return out(rgb(x[0], x[1], Math.min(x[2], 0.4)), o.a);                         // oltin/yashil matn — o'qiladigan darajada to'qroq
      return null;
    });
  }
  function lum(o) { return (0.299 * o.r + 0.587 * o.g + 0.114 * o.b) / 255; }
  function bgLumOf(el) {   // elementning ko'rinadigan orqa foni yorqinligi (ota elementlar bo'yicha)
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var cs = getComputedStyle(n), bi = cs.backgroundImage;
      if (bi && bi !== 'none') { if (bi.indexOf('url(') >= 0) return T[cur()].lt && n.matches('html,body,#nvPg,#nvPlay,#lbPanel,#taP,#tvP,#mnPanel,#rkPanel,#spPz') ? 0.92 : 0.3; var o1 = parse(bi); if (o1 && o1.a > 0.5) return lum(o1); }
      var o = parse(cs.backgroundColor); if (o && o.a > 0.5) return lum(o);
    }
    return 0.95;
  }
  var PROPS = ['background-color', 'background-image', 'border-color', 'color', 'box-shadow', 'text-shadow'];
  function save(el, p) { var o = el.__spO || (el.__spO = {}); if (!(p in o)) o[p] = [el.style.getPropertyValue(p), el.style.getPropertyPriority(p)]; }
  function setP(el, p, v) { save(el, p); el.style.setProperty(p, v, 'important'); (el.__spV || (el.__spV = {}))[p] = el.style.getPropertyValue(p); }
  // ilova inline uslubni o'zgartirdi: biz yozgan (o'zgarmagan) xossalarni asl holiga qaytaramiz, ilova yozganlarini qoldiramiz
  function settle(el) { var o = el.__spO, v = el.__spV || {}; if (!o) return; for (var p in o) { if (el.style.getPropertyPriority(p) === 'important' && el.style.getPropertyValue(p) === v[p]) { if (o[p][0]) el.style.setProperty(p, o[p][0], o[p][1]); else el.style.removeProperty(p); } } el.__spO = null; el.__spV = null; }
  function restore(el) { var o = el.__spO; if (!o) return; for (var p in o) { if (o[p][0]) el.style.setProperty(p, o[p][0], o[p][1]); else el.style.removeProperty(p); } el.__spO = null; el.__spV = null; }
  var SKIP = /^(CANVAS|IMG|SVG|PATH|VIDEO|SCRIPT|STYLE|IFRAME|svg|path)$/;
  var NOTT = '.board,#board,#pzB,.cell,.sq,.pc,.taFt,[data-r][data-c],[data-nott],#spThSheet,#spBgSheet,#nvPlayBtn,.gvG' + (window.SP_ESKI ? '' : ',#hzHero,#nvTcChip,#nvMore');   // doskalar (o'yin, masala, arena) va donalar
  function paint(el, t) {
    if (!el || el.nodeType !== 1 || SKIP.test(el.tagName) || el.hasAttribute('data-spth')) return;
    if (el.closest && el.closest(NOTT)) return;   // doska kataklari, donalar va mavzu oynasi tegilmaydi
    var cs = getComputedStyle(el), ch = 0, light = t.mode === 'light';
    var bg = cs.backgroundColor, bi = cs.backgroundImage, bc = cs.borderTopColor, co = cs.color, sh = cs.boxShadow, ts = cs.textShadow;
    var hasBi = bi && bi !== 'none' && bi.indexOf('url(') < 0;
    var nbg = light ? lightBg(bg) : hueMap(bg, t), nbi = hasBi ? (light ? lightBg(bi) : hueMap(bi, t)) : bi, nbc = light ? lightBg(bc, true) : hueMap(bc, t);
    // Asosiy fon va naqshlar rejim almashtirilganda saqlanadi.
    var shell = el.matches && el.matches('html,body,#nvPg,#nvPlay,#lbPanel,#taP,#tvP,#mnPanel,#rkPanel,#spPz,#nvBar');
    if (!shell && nbg !== bg) { setP(el, 'background-color', nbg); ch = 1; }
    if (!shell && nbi !== bi) { setP(el, 'background-image', nbi); ch = 1; }
    if (nbc !== bc && parseFloat(cs.borderTopWidth) > 0) { setP(el, 'border-color', nbc); ch = 1; }
    if (light) {
      var bl = bgLumOf(el);
      if (bl > 0.6) {
        var nco = lightTx(co); if (nco !== co) { setP(el, 'color', nco); ch = 1; }
        if (ts && ts !== 'none') { setP(el, 'text-shadow', 'none'); ch = 1; }
      }
      if (sh && sh !== 'none') { var nsh = each(sh, function (o, x) { return x[2] < 0.3 ? 'rgba(30,30,90,.13)' : null; }); if (nsh !== sh) { setP(el, 'box-shadow', nsh); ch = 1; } }
    } else {
      var nco2 = hueMap(co, t, true), nsh2 = sh && sh !== 'none' ? hueMap(sh, t) : sh;
      if (nco2 !== co) { setP(el, 'color', nco2); ch = 1; }
      if (nsh2 !== sh) { setP(el, 'box-shadow', nsh2); ch = 1; }
    }
    el.setAttribute('data-spth', ch ? '1' : '0');
    el.__spS = el.getAttribute('style');
  }
  function unpaint() {
    [].forEach.call(document.querySelectorAll('[data-spth]'), function (el) { restore(el); el.removeAttribute('data-spth'); el.__spS = null; });
  }
  function active() { var t = paintTheme(); return t.h != null || t.mode === 'light'; }
  var q = [], qT = null;
  function sweep(root) {
    var t = paintTheme(); if (!active()) return;
    if (root && root.nodeType === 1) paint(root, t);
    var all = (root || document.body).getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) paint(all[i], t);
  }
  var mo = null;
  function watch() {
    if (mo) { mo.disconnect(); mo = null; }
    if (!active() || !document.body) return;
    mo = new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'attributes') {
          var el = m.target; if (!el.hasAttribute('data-spth')) continue;
          if (m.attributeName === 'style' && el.getAttribute('style') === el.__spS) continue;   // o'zimizning yozuvimiz
          if (m.attributeName === 'data-spth') continue;
          // ilova uslubni o'zgartirdi (masalan har 400ms tugmani yangilaydi) — darhol, kadr chizilishidan oldin qayta bo'yaymiz (pirpiramasin)
          if (m.attributeName === 'style') settle(el); else restore(el);
          el.removeAttribute('data-spth'); paint(el, paintTheme());
          continue;
        }
        for (var j = 0; j < m.addedNodes.length; j++) if (m.addedNodes[j].nodeType === 1) q.push(m.addedNodes[j]);
      }
      if (!qT) qT = setTimeout(function () { qT = null; var a = q.splice(0); for (var k = 0; k < a.length; k++) if (a[k].isConnected) sweep(a[k]); }, 50);
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    sweep();
  }
  // spThUser — foydalanuvchi mavzuni o'zi tanlaganining belgisi (admin fonidan ustun turadi)
  function refresh() { syncClassicMode(); if (mo) { mo.disconnect(); mo = null; } unpaint(); st.textContent = css(cur()); watch(); tgColors(); }
  function setMode(v) { if (v !== 'light' && v !== 'dark' && v !== 'auto') return; ls('spThMode', v); refresh(); }
  function set(k) {
    if (k === 'd' || k === 'auto') { setMode(k === 'd' ? 'light' : 'auto'); return; }
    if (!T[k]) return;
    var pv = T[ls('spTheme')], oldMode = pv && pv.p && pv.lt ? 'dark' : mode();   // oq rasmli fondan (Kumush…) to'q mavzuga qaytilganda kartalar oq bo'lib qolmasin
    ls('spTheme', k); ls('spThUser', '1'); ls('spThMode', T[k].p ? (T[k].lt ? 'light' : 'dark') : oldMode); refresh();
  }
  // fonview.js uchun: ro'yxat, hozirgi fon, o'z rasmi (img — data URL, avg — [r,g,b])
  window.spFon = { T: T, n: FN.length, cur: cur, set: set, css: bgImg, pal: fonPal, own: function (img, avg) { OWN_IMG = img; OWN_AVG = JSON.stringify(avg); try { localStorage.setItem('spFonImg', img); localStorage.setItem('spFonAvg', OWN_AVG); } catch (e) {} loadOwn(); return !!T.own; } };
  window.spThemeMode = mode;
  window.spThemeToggle = function () { setMode(isLight() ? 'dark' : 'light'); };

  function start() {
    if (!document.body) return setTimeout(start, 50);
    watch(); setInterval(function () { if (active()) sweep(); }, 4000);
    try { var W = window.Telegram && Telegram.WebApp; if (W && W.onEvent) W.onEvent('themeChanged', function () { tgColors(); if (mode() === 'auto') refresh(); }); } catch (e) {}
  }
  start();

  // ---- 🎨 Mavzu tanlash oynasi (Menyu → Mavzu)
  function picker() {
    if (window.spFonOpen) return window.spFonOpen();   // fonview.js: fon, doska, toshlar va o'z rasmi bitta oynada
    var old = document.getElementById('spThSheet'); if (old) { old.remove(); return; }
    var ov = document.createElement('div'); ov.id = 'spThSheet'; ov.setAttribute('data-nott', '1');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.55);display:flex;align-items:flex-end';
    var k0 = cur(), selectedMode = mode(), h = '<div style="width:100%;background:#17133f;color:#fff;border-radius:20px 20px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box">' +
      '<div style="display:flex;align-items:center;margin-bottom:12px"><b style="font-size:19px">🎨 Mavzu</b><span id="spThX" style="margin-left:auto;font-size:22px;padding:2px 8px;cursor:pointer">✕</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">';
    ['auto', 'w', 'e', 'a', 'b', 'c', 'd'].forEach(function (k) {
      var t = k === 'auto' ? { name: 'Avto', icon: '🌗', bg1: '#f6f7fb', bg2: '#110e33', acc: '#3fa34d' } : T[k];
      var selected = k === 'auto' ? selectedMode === 'auto' : k === 'd' ? selectedMode === 'light' : k === k0;
      h += '<div data-th="' + k + '" style="cursor:pointer;text-align:center">' +
        '<div style="height:96px;border-radius:14px;background:' + (k === 'auto' ? 'linear-gradient(135deg,#f6f7fb 0 50%,#1c1854 50% 100%)' : 'linear-gradient(180deg,' + t.bg1 + ',' + t.bg2 + ')') + ';border:3px solid ' + (selected ? t.acc : 'rgba(255,255,255,.15)') + ';position:relative;overflow:hidden">' +
        '<div style="position:absolute;left:10px;right:10px;top:14px;height:12px;border-radius:6px;background:rgba(255,255,255,.14)"></div>' +
        '<div style="position:absolute;left:10px;right:30px;top:34px;height:10px;border-radius:5px;background:rgba(255,255,255,.08)"></div>' +
        '<div style="position:absolute;left:10px;bottom:12px;width:46px;height:20px;border-radius:8px;background:' + t.acc + '"></div>' +
        (selected ? '<div style="position:absolute;right:8px;bottom:8px;font-size:18px">✅</div>' : '') + '</div>' +
        '<div style="margin-top:6px;font-size:13px;font-weight:600">' + (t.icon ? t.icon + ' ' : '') + t.name + (k === 'auto' ? '<br><small style="opacity:.6;font-weight:400">Telegram bo‘yicha</small>' : k === DEF ? '<br><small style="opacity:.6;font-weight:400">standart</small>' : '') + '</div></div>';
    });
    h += '</div><button id="spThBg" style="margin-top:16px;width:100%;border:0;border-radius:12px;padding:13px;background:#2d2775;color:#fff;font-size:15px;font-weight:600">🖼 Fon rasmi va boshqa fonlar</button>' +
      '</div>';
    ov.innerHTML = h; document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov || e.target.id === 'spThX') ov.remove(); };
    ov.querySelector('#spThBg').onclick = function () { ov.remove(); if (window.spBgPicker) window.spBgPicker(); };
    [].forEach.call(ov.querySelectorAll('[data-th]'), function (el) { el.onclick = function () { set(el.getAttribute('data-th')); ov.remove(); }; });
  }
  // 🛠 Admin: platforma foni — hamma uchun standart mavzu.
  // O'zi mavzu tanlagan foydalanuvchiga tegmaydi, faqat tanlamaganlar ko'radi.
  function platPicker() {
    var old = document.getElementById('spPlThSheet'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'spPlThSheet';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147482600;background:rgba(0,0,0,.55);display:flex;align-items:flex-end';
    var now = window.spPlatformTheme || '';
    var h = '<div style="width:100%;background:#17133f;color:#fff;border-radius:20px 20px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:' + FONT + '">' +
      '<div style="display:flex;align-items:center;margin-bottom:4px"><b style="font-size:19px">🛠 Platforma foni</b>' +
      '<span id="spPlX" style="margin-left:auto;font-size:24px;padding:4px 8px;cursor:pointer">✕</span></div>' +
      '<div style="font-size:13px;opacity:.75;margin-bottom:12px">Hamma uchun standart mavzu. O‘zi mavzu tanlagan o‘yinchi o‘zinikida qoladi.</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:9px">';
    Object.keys(T).filter(function (k) { return !T[k].p || k === 'f18'; }).forEach(function (k) {
      var t = T[k], on = k === now;
      h += '<div data-k="' + k + '" style="cursor:pointer;border-radius:13px;padding:9px;text-align:center;' +
        'border:2px solid ' + (on ? '#8ac24a' : 'rgba(255,255,255,.14)') + ';background:linear-gradient(160deg,' + t.bg1 + ',' + t.bg2 + ')">' +
        '<div style="height:34px;border-radius:8px;background:linear-gradient(160deg,' + t.bg1 + ',' + t.bg2 + ');box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)"></div>' +
        // yorug' mavzuda (Kunduzgi) oq yozuv o'qilmaydi — matn to'q rangga o'tadi
        '<div style="margin-top:7px;font-size:12.5px;font-weight:600;color:' + (t.mode === 'light' ? '#23201a' : '#fff') + '">' + (t.icon ? t.icon + ' ' : '') + t.name + '</div>' +
        (on ? '<div style="font-size:11px;color:#a3d86b;margin-top:2px">tanlangan</div>' : '') + '</div>';
    });
    h += '</div><button id="spPlOff" style="margin-top:14px;width:100%;border:0;border-radius:12px;padding:12px;background:#2d2775;color:#fff;font-size:14px;font-weight:600">Bekor qilish — har kim o‘zi tanlasin</button>' +
      '<div id="spPlMsg" style="font-size:12.5px;opacity:.8;margin-top:9px;min-height:16px"></div></div>';
    ov.innerHTML = h; document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov || e.target.id === 'spPlX') ov.remove(); };
    function save(k) {
      var msg = ov.querySelector('#spPlMsg'); msg.textContent = 'Saqlanmoqda…';
      var tw = window.Telegram && Telegram.WebApp;
      fetch('/api/platformtheme', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-init-data': (tw && tw.initData) || '' }, body: JSON.stringify({ theme: k }) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d.error) { msg.textContent = 'Xato: ' + d.error; return; }
          window.spPlatformTheme = k;
          msg.textContent = k ? 'Saqlandi. Yangi ochganlar shu fonni ko‘radi.' : 'Bekor qilindi.';
          refresh();
          setTimeout(function () { ov.remove(); }, 900);
        })
        .catch(function () { msg.textContent = 'Serverga ulanib bo‘lmadi.'; });
    }
    Array.prototype.forEach.call(ov.querySelectorAll('[data-k]'), function (el) { el.onclick = function () { save(el.getAttribute('data-k')); }; });
    ov.querySelector('#spPlOff').onclick = function () { save(''); };
  }
  window.spPlatformThemePicker = platPicker;
  window.spThemePicker = picker; window.spThemeSet = set;
})();
