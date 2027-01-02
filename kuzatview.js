/* kuzatview.js — kirish va qotish kuzatuvi (telefon tomoni, server: kuzatuv.js). <head> boshida yuklanadi.
   Sahifa har soniyada alohida oqimga (Worker) «tirikman» deydi; 8 soniya jim bo'lsa Worker oxirgi izlar bilan serverga yozadi.
   Shaxsiy ma'lumot yuborilmaydi: faqat ekran nomi, bosilgan tugma belgisi va xabar turi. */
;(function (W, D) {
  if (W.__kz) return;
  try { if (W.top !== W && W.top.__kz) { W.__kz = 1; W.spIz = function (s) { try { W.top.spIz('oyna ' + s); } catch (e) {} }; bos(); return; } } catch (e) { return; }   // o'yin oynasi: izlar asosiy sahifaga
  if (W.top !== W && !W.top.__spWrap) return;
  W.__kz = 1;
  var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), wk = null, tg = /tgWebApp/.test(location.hash) || !!W.TelegramWebviewProxy ? 1 : 0, U = location.origin + '/api/kuzatuv', tayyor = false;
  function yubor(o) {
    o.id = id; o.tg = tg; var s = JSON.stringify(o);
    try { if (navigator.sendBeacon && navigator.sendBeacon(U, s)) return; } catch (e) {}
    try { fetch(U, { method: 'POST', body: s, keepalive: true }).catch(function () {}); } catch (e) {}
  }
  var KOD = 'var b=0,o=0,h=0,I=[],e="",q=0,U,Z;function y(d){d.id=Z.id;d.tg=Z.tg;fetch(U,{method:"POST",body:JSON.stringify(d)}).catch(function(){})}' +
    'onmessage=function(m){m=m.data;var t=Date.now();if(m.U){U=m.U;Z=m;b=t}else if(m.i!==undefined){I.push(m.i);if(I.length>8)I.shift()}' +
    'else if(m.h!==undefined){h=m.h;b=t}else{e=m.e;if(q){y({x:"t",s:(t-q)/1000});q=0}b=t}};' +
    'setInterval(function(){var t=Date.now();if(t-o>3000){b=Math.max(b,t)}o=t;if(!U||h||q||t-b<8000)return;q=b;y({x:"q",e:e,iz:I.join(" > ")})},1000)';
  try { var bu = URL.createObjectURL(new Blob([KOD], { type: 'text/javascript' })); wk = new Worker(bu); wk.onerror = function () { wk = null; }; wk.postMessage({ U: U, id: id, tg: tg }); } catch (e) { wk = null; }
  function ekran() { try { var f = D.querySelector('#rcFrameOv iframe'); return f ? 'xona' : D.getElementById('spBd') ? 'tahlil' : D.body && D.body.getAttribute('data-tab') || 'bosh'; } catch (e) { return ''; } }
  function urish() { if (wk && !D.hidden) wk.postMessage({ e: ekran() }); }
  W.spIz = function (s) { if (wk) try { wk.postMessage({ i: String(s).slice(0, 40) }); } catch (e) {} };
  function yashir(v) { if (wk) wk.postMessage({ h: v }); }
  setInterval(urish, 1000); D.addEventListener('visibilitychange', function () { yashir(D.hidden ? 1 : 0); });
  W.addEventListener('pagehide', function () { yashir(1); if (!tayyor) { tayyor = true; yubor({ x: 'y' }); } }); W.addEventListener('pageshow', function () { yashir(D.hidden ? 1 : 0); });
  yubor({ x: 'b' });
  // ochilish bosqichlari: ochilmay qolsa, qayergacha yetgani va ekran yopilgani (ilova orqaga olingani) ko'rinadi
  function qadam(n) { if (!tayyor) yubor({ x: 'p', n: n }); }
  D.addEventListener('DOMContentLoaded', function () { qadam('sahifa o‘qildi'); }); W.addEventListener('load', function () { qadam('kodlar yuklandi'); });
  D.addEventListener('visibilitychange', function () { if (D.hidden) qadam('ilova orqaga olindi'); });
  var t0 = setInterval(function () {   // bosh sahifa chizilib, pastki menyu chiqqanda — «ochildi»
    if (tayyor) return clearInterval(t0);
    if (W.__spHomeLayoutReady || D.querySelector('#rcBoard .cell, #nvDuo')) { tayyor = true; clearInterval(t0); yubor({ x: 'k', ms: Math.round(performance.now()) }); }
  }, 250);
  bos();
  function bos() {
    D.addEventListener('click', function (e) {
      for (var t = e.target, n = 0; t && t !== D && n < 5; t = t.parentNode, n++) if (t.id || t.getAttribute && t.getAttribute('data-a')) return W.spIz('bosildi ' + (t.id || t.getAttribute('data-a')));
    }, true);
  }
})(window, document);
