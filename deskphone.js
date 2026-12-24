/* deskphone.js — telefonda brauzerning «Desktop versiya»si yoqilganda sayt mayda bo'lib qolmasin.
   Bunda brauzer sahifani 980px keng ochib, hammasini kichraytiradi. Biz saytni telefon kengligidagi
   iframe ichida ochib, ekranga to'liq kattalashtiramiz: vw, media so'rovlar va doska koordinatalari o'zicha to'g'ri ishlaydi.
   Kompyuter, planshet va oddiy telefon rejimiga tegmaydi. O'chirib ko'rish: ?desk=off. server.js <head> boshiga yozadi. */
(function (W, D) {
  function base() {   // telefonning haqiqiy kengligi (px); 0 — kerak emas
    var s = W.screen, w = W.innerWidth, short = Math.min(s.width, s.height), long = Math.max(s.width, s.height);
    // «Desktop versiya»da brauzer o'zini kompyuter deb tanitadi. Shu tekshiruvsiz oddiy telefon ham tushib qoladi:
    // <meta viewport> hali o'qilmagan paytda u yerda ham innerWidth = 980.
    if (/Android|iPhone|iPod|Mobile|Telegram/i.test(navigator.userAgent)) return 0;
    if (!(navigator.maxTouchPoints > 0) || !W.matchMedia || !matchMedia('(pointer:coarse)').matches) return 0;
    if (short < 600) return w / s.width > 1.4 ? s.width : 0;
    return s.height > s.width && long / short > 1.7 && w >= 970 && w <= 990 ? 412 : 0;   // ekran o'lchami ham 980 deb berilsa
  }
  try {
    if (W.top !== W || /[?&](emb|pad)=1|[?&]desk=off/.test(location.search) || !base()) return;
  } catch (e) { return; }
  W.__spWrap = 1;
  W.stop();
  D.documentElement.innerHTML = '<head><meta charset="utf-8"><title>ShashkaPRO</title><meta name="theme-color" content="#1b1150"></head><body style="margin:0;overflow:hidden;background:#140a33"></body>';
  var f = D.createElement('iframe'), last = base();
  f.id = 'spDesk'; f.title = 'ShashkaPRO';
  f.allow = 'autoplay; microphone; clipboard-read; clipboard-write; fullscreen; web-share; screen-wake-lock';
  f.allowFullscreen = true;
  function fit() {
    last = base() || last;
    var k = W.innerWidth / last;
    f.style.cssText = 'position:fixed;left:0;top:0;border:0;transform-origin:0 0;width:' + last + 'px;height:' + W.innerHeight / k + 'px;transform:scale(' + k + ')';
  }
  f.onload = function () { try { D.title = f.contentDocument.title || D.title; } catch (e) {} };
  fit(); W.addEventListener('resize', fit);
  f.src = location.href;
  D.body.appendChild(f);
})(window, document);
