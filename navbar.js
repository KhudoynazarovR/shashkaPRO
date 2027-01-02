(function () {
  'use strict';
  var tg = window.Telegram && Telegram.WebApp;
  var initData = (tg && tg.initDataUnsafe && tg.initData) || '';
  var $ = function (id) { return document.getElementById(id); };
  var css = document.createElement('style');
  css.textContent =
    '#lbBtn{display:none!important}' +
    'body{padding-bottom:64px}' +
    '#nvBar{position:fixed;left:0;right:0;bottom:0;height:60px;display:flex;background:#10112a;border-top:1px solid #2a2c55;z-index:99999;padding-bottom:env(safe-area-inset-bottom)}' +
    '#nvBar button{flex:1;background:none;border:0;color:#8a8db8;font-size:11px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}' +
    '#nvBar button span{font-size:22px;line-height:1}' +
    '#nvBar button.on{color:#7c83ff}' +
    '#nvBar button span.nvI{display:flex;align-items:center;justify-content:center;width:52px;height:28px;border-radius:99px;font-size:21px}' +
    '#nvBar button:not(.on) span.nvI{opacity:.8}' +
    '#nvBar button.on{color:#fff;font-weight:700}#nvBar button.on span.nvI{background:var(--spPill,#1d4ed8)}' +
    '#nvPg{position:fixed;left:0;right:0;top:0;bottom:60px;background:#12122b;color:#fff;z-index:99998;overflow:auto;padding:20px;display:none;font-family:system-ui,sans-serif}' +
    '#nvPg h2{margin:0 0 14px}#nvPg .c{background:#1b1c3d;border-radius:14px;padding:14px;margin-bottom:12px}' +
    '#nvPg .m{color:#8a8db8;font-size:13px}' +
    '#nvPg .b{background:#4f5bff;color:#fff;border:0;border-radius:10px;padding:10px 16px;font-size:15px}' +
    '#nvPg .b:disabled{opacity:.5}';
  document.head.appendChild(css);
  var bar = document.createElement('div');
  bar.id = 'nvBar';
  // [kalit, bir rangli belgi (SVG yo‘li, 24x24), nomi]
  var items = [
    ['pl', 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z', 'Bosh'],
    ['puz', 'M20.5 11H19V7a2 2 0 0 0-2-2h-4V3.5a2.5 2.5 0 0 0-5 0V5H4a2 2 0 0 0-2 2v3.8h1.5a2.7 2.7 0 0 1 0 5.4H2V20a2 2 0 0 0 2 2h3.8v-1.5a2.7 2.7 0 0 1 5.4 0V22H17a2 2 0 0 0 2-2v-4h1.5a2.5 2.5 0 0 0 0-5z', 'Masalalar'],
    ['t', 'M19 5h-2V3H7v2H5a2 2 0 0 0-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5 5 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5 5 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7a2 2 0 0 0-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2z', 'Turnir'],
    ['rk', 'M3 13h4.5v8H4a1 1 0 0 1-1-1zM9.75 4a1 1 0 0 1 1-1h2.5a1 1 0 0 1 1 1v17h-4.5zM16.5 9H20a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3.5z', 'Reyting'],
    ['mn', 'M4.3 5h15.4a1.3 1.3 0 0 1 0 2.6H4.3a1.3 1.3 0 0 1 0-2.6zm0 5.7h15.4a1.3 1.3 0 0 1 0 2.6H4.3a1.3 1.3 0 0 1 0-2.6zm0 5.7h15.4a1.3 1.3 0 0 1 0 2.6H4.3a1.3 1.3 0 0 1 0-2.6z', 'Menyu']
  ];
  var EM = window.SP_ESKI && { pl: '🏠', puz: '🧩', t: '🏆', rk: '📊', mn: '☰' };   // eski bosh sahifa: eski belgilar (eskibosh.js)
  bar.innerHTML = items.map(function (i) {
    return '<button data-k="' + i[0] + '"><span class="nvI">' + (EM ? EM[i[0]] : '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + i[1] + '"/></svg>') + '</span>' + i[2] + '</button>';
  }).join('') + '<button data-k="pf" style="display:none"><span>👤</span>Profil</button>';
  document.body.appendChild(bar);
  var pg = document.createElement('div');
  pg.id = 'nvPg';
  document.body.appendChild(pg);

  function mark(k) {
    window.nvK = k;
    [].forEach.call(bar.querySelectorAll('button'), function (b) {
      b.className = b.getAttribute('data-k') === k ? 'on' : '';
    });
  }
  function api(path, method) {
    return fetch(path, { method: method || 'GET', headers: { 'x-init-data': initData } })
      .then(function (r) { return r.json(); });
  }
  function profile() {
    var u = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || {};
    var name = ((u.first_name || '') + ' ' + (u.last_name || '')).trim() || 'Mehmon';
    var photo = u.photo_url
      ? '<img src="' + u.photo_url + '" style="width:72px;height:72px;border-radius:50%">'
      : '<div style="font-size:56px">👤</div>';
    pg.innerHTML = '<h2>Profil</h2><div class="c" style="text-align:center">' + photo +
      '<div id="nvName" style="font-size:20px;font-weight:600;margin-top:8px"></div></div>' +
      '<div class="c"><div class="m">Balans</div>' +
      '<div id="nvBal" style="font-size:28px">🪙 …</div>' +
      '<button class="b" id="nvDaily" style="margin-top:10px" disabled>🎁 Kunlik bonus</button>' +
      '<div id="nvMsg" class="m" style="margin-top:8px"></div></div>';
    $('nvName').textContent = name;
    if (!initData) {
      $('nvMsg').textContent = 'Balans uchun Telegram orqali kiring.';
      $('nvBal').textContent = '🪙 —';
      return;
    }
    function load() {
      api('/api/balance').then(function (d) {
        if (d.error) { $('nvBal').textContent = '🪙 —'; return; }
        $('nvBal').textContent = '🪙 ' + d.diamonds;
        $('nvDaily').disabled = !d.canClaimDaily;
        $('nvDaily').textContent = d.canClaimDaily ? '🎁 Kunlik bonus +' + (d.dailyAmount || 20) + (d.streak ? ' · 🔥' + d.streak : '') : '✅ Bonus olingan';
      }).catch(function () { $('nvMsg').textContent = 'Server bilan aloqa yo‘q'; });
    }
    $('nvDaily').onclick = function () {
      api('/api/daily', 'POST').then(function (d) {
        $('nvMsg').textContent = d.ok ? '+' + d.amount + ' 🪙 olindi' : 'Bugun olingan';
        load();
      });
    };
    load();
  }
  function soon(title, text) {
    pg.innerHTML = '<h2>' + title + '</h2><div class="c m">' + text + '</div>';
  }
  bar.onclick = function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var k = b.getAttribute('data-k');
    mark(k);
    if (window.aiHide) window.aiHide();
    if (window.rkClose) window.rkClose();
    if (window.mnClose) window.mnClose();
    if (k !== 'puz') { for (var zi = 0; zi < 5 && $('pzBack'); zi++) { try { $('pzBack').click(); } catch (x) { break; } } }
    if (k === 'puz') {
      pg.style.display = 'none';
      if (window.lbNav) window.lbNav.close();
      window.nvPzAt = Date.now(); if (window.spPuzzles) window.spPuzzles(); else { pg.style.display = 'block'; soon('Masalalar', 'Yuklanmoqda…'); }
      return;
    }
    if (k === 'mn') {
      pg.style.display = 'none';
      if (window.lbNav) window.lbNav.close();
      if (window.mnOpen) window.mnOpen(); else { pg.style.display = 'block'; soon('Menyu', 'Yuklanmoqda…'); }
      return;
    }
    if (k === 'rk') {
      pg.style.display = 'none';
      if (window.lbNav) window.lbNav.close();
      if (window.rkOpen) window.rkOpen(); else { pg.style.display = 'block'; soon('Reyting', 'Yuklanmoqda…'); }
      return;
    }
    if (k === 'pl' || k === 't') {
      pg.style.display = 'none';
      if (window.lbNav) window.lbNav.open(k);
      return;
    }
    if (window.lbNav) window.lbNav.close();
    pg.style.display = 'block';
    if (k === 'pf') { if (window.nvProfile) window.nvProfile(pg); else soon('Profil', 'Yuklanmoqda…'); }
    else if (k === 'rk') soon('Reyting', 'Eng ko‘p g‘alaba qozonganlar jadvali tez orada.');
    else soon('Menyu', 'Qoidalar va sozlamalar tez orada.');
  };
  // Return from an external archived-game link using the real Home navigation.
  window.spGoHome = function () {
    if (!window.lbNav || typeof window.lbNav.open !== 'function') return false;
    var b = bar.querySelector('button[data-k="pl"]');
    if (!b) return false;
    b.click();
    var panel = $('lbPanel');
    if (!panel) return false;
    panel.scrollTop = 0;
    return panel.style.display !== 'none';
  };
  setInterval(function () {
    var inRoom = !!$('lbBack');
    bar.style.display = inRoom ? 'none' : 'flex';
    if (inRoom) { pg.style.display = 'none'; if (window.rkClose) window.rkClose(); if (window.mnClose) window.mnClose(); }
  }, 800);

  // ===== O'YNASH tugmasi va sahifasi =====
  var css2 = document.createElement('style');
  css2.textContent =
    '#nvPlayBtn{position:fixed;left:16px;right:16px;bottom:calc(68px + env(safe-area-inset-bottom));height:54px;border:0;border-radius:14px;background:linear-gradient(#7fb847,#5f9a2f);box-shadow:0 5px 0 #3f6f1c;color:#fff;font:800 22px system-ui,sans-serif;z-index:99997;display:none}' +
    '#nvPlay{position:fixed;left:0;right:0;top:0;bottom:60px;background:#12122b;color:#fff;z-index:99998;overflow:auto;padding:16px;display:none;font-family:system-ui,sans-serif}' +
    '#nvPlay .hd{display:flex;align-items:center;gap:12px;font-size:22px;font-weight:800;margin-bottom:16px}' +
    '#nvPlay .hd button{background:none;border:0;color:#fff;font-size:26px}' +
    '#nvPlay .it{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;margin-bottom:12px;padding:16px;border:0;border-radius:14px;background:#1f2147;color:#fff;font-size:18px;font-weight:700;text-align:left}' +
    '#nvPlay .it span{font-size:26px}' +
    '#nvPlay .it.g{background:linear-gradient(#7fb847,#5f9a2f);box-shadow:0 4px 0 #3f6f1c}';
  document.head.appendChild(css2);
  var pb = document.createElement('button');
  pb.id = 'nvPlayBtn'; pb.textContent = EM ? '▶ O‘ynash' : 'O‘ynash';
  document.body.appendChild(pb);
  var chip = document.createElement('button');
  chip.id = 'nvTcChip'; chip.setAttribute('aria-label','Vaqt nazoratini tanlash');
  document.body.appendChild(chip);
  var cssC = document.createElement('style');
  cssC.textContent = '#nvPlayBtn{right:116px!important}#nvTcChip{position:fixed;right:16px;width:92px;bottom:calc(68px + env(safe-area-inset-bottom));height:54px;border:0;border-radius:14px;background:#1f2147;color:#fff;font:800 16px system-ui,sans-serif;box-shadow:0 5px 0 #0e0f2a;display:flex;align-items:center;justify-content:center}';
  document.head.appendChild(cssC);
  var gameOpts = { sh: ['Shashka', ['3+2']], chk: ['Checkers', ['3+2']], intl: ['100 katakli', ['1+0','1+1','3+0','3+2','5+0','5+3','10+0','10+5','15+10','30+0']], ug: ['Ugolki', ['3+2','5+3','10+0']], mm: ['Xotira', ['30','2+2','3+2','5+3']], gomoku: ['Gomoku', ['1+1','3+2','5+3']], go: ['Go 9×9', ['3+2','5+3','10+5']] };
  var is64 = function () { return game === 'sh' || game === 'chk'; };   // 64 katak: bitta zal va vaqt oynasi; Checkers — pozitsiya turi sifatida yuboriladi (nvPos = 'chk')
  var game = 'sh', miniLoading = false;
  try { var savedGame = localStorage.getItem('nvGame'); if (Object.prototype.hasOwnProperty.call(gameOpts,savedGame)) game = savedGame; } catch(e) {}
  // Self-contained vector previews: no downloads or extra requests on home.
  function dockGameIcon(g) {
    var h='<svg class="nvGameIcon" viewBox="0 0 80 80" aria-hidden="true" focusable="false">';
    if(g==='intl'){h+='<rect width="80" height="80" rx="5" fill="#684727"/>';for(var z=0;z<100;z++){var xx=z%10,yy=z/10|0,dd=(xx+yy)%2===1;h+='<rect x="'+(2+xx*7.6)+'" y="'+(2+yy*7.6)+'" width="7.6" height="7.6" fill="'+(dd?'#b48761':'#efd9b1')+'"/>';if(dd&&(yy<4||yy>=6))h+='<circle cx="'+(5.8+xx*7.6)+'" cy="'+(5.8+yy*7.6)+'" r="3.2" fill="'+(yy<4?'#242428':'#fffaf2')+'"/>';}}
    else if(g==='sh'||g==='ug'||g==='chk'){
      h+='<rect width="80" height="80" rx="5" fill="#684727"/>';
      for(var i=0;i<64;i++){
        var x=i%8,y=i>>3,dark=(x+y)%2===1;
        h+='<rect x="'+(2+x*9.5)+'" y="'+(2+y*9.5)+'" width="9.5" height="9.5" fill="'+(dark?'#b48761':'#efd9b1')+'"/>';
        if(g!=='ug' ? dark&&(y<3||y>=5) : (y<3&&x<4)||(y>=5&&x>=4)){
          var white=g==='ug'?y<3:y>=5,cx=6.75+x*9.5,cy=6.75+y*9.5;
          h+='<circle cx="'+cx+'" cy="'+cy+'" r="4" fill="'+(white?'#fffaf2':'#242428')+'" stroke="'+(white?'#aa9e8f':'#66666b')+'" stroke-width=".6"/><circle cx="'+cx+'" cy="'+cy+'" r="2.5" fill="none" stroke="'+(white?'#d7cfc3':'#535358')+'" stroke-width=".6"/>';
        }
      }
    } else if(g==='mm'){
      for(var j=0;j<4;j++)h+='<rect x="'+(6+(j%2)*36)+'" y="'+(6+(j>>1)*36)+'" width="32" height="32" rx="5" fill="'+(j===0||j===3?'#b6a4f8':'#5a55a5')+'"/><circle cx="'+(22+(j%2)*36)+'" cy="'+(22+(j>>1)*36)+'" r="7" fill="#e9e4ff"/>';
    } else {
      h+='<rect width="80" height="80" rx="5" fill="#d9ad78"/>';
      for(var k=0;k<7;k++){var a=10+k*10;h+='<path d="M10 '+a+'H70 M'+a+' 10V70" stroke="#926945" stroke-width="1"/>';}
      h+='<circle cx="30" cy="30" r="6" fill="#26262a"/><circle cx="40" cy="40" r="6" fill="#fff8ec"/><circle cx="50" cy="30" r="6" fill="#26262a"/>';
      if(g==='gomoku')h+='<circle cx="40" cy="30" r="6" fill="#26262a"/>';
    }
    return h+'</svg>';
  }
  function miniTime(g) {
    var l = gameOpts[g][1], t = ''; try { t = localStorage.getItem('mgTc_' + g); } catch(e) {}
    return l.indexOf(t) >= 0 ? t : g === 'go' ? '5+3' : g === 'intl' ? '3+2' : l[0];
  }
  function miniSheet() {
    var old = $('nvTcS'); if (old) old.remove();
    var d = document.createElement('div'); d.id = 'nvTcS';
    d.innerHTML = '<div class="hd"><button data-x="1">←</button>Vaqt · ' + gameOpts[game][0] + '</div><div class="gr">' + gameOpts[game][1].map(function(t){return '<button data-t="'+t+'"'+(t===miniTime(game)?' class="on"':'')+'>'+(t==='30'?'30 s':tcLabel(t))+'</button>';}).join('')+'</div>'+(game==='intl'?'<div class="cu"><button data-x="1" data-prac="1" style="margin-top:0">Mashq</button></div>':'');
    document.body.appendChild(d);
    d.onclick = function(e){var b=e.target.closest('[data-t],[data-x]'); if(!b)return; if(b.hasAttribute('data-prac')&&window.sp100Practice){if(window.sp100QuickState&&window.sp100QuickState())window.sp100CancelQuick();window.sp100Practice(miniTime('intl'));} var t=b.getAttribute('data-t'); if(t){
      var active = window.spMgQuickState && window.spMgQuickState();
      try{localStorage.setItem('mgTc_'+game,t);}catch(e){}
      if(game==='ug' && active && active.g==='ug' && active.tc!==t){
        window.spMgCancelQuick(); window.spMgQuick('ug',t);
      }
      if(game==='intl' && window.sp100QuickState && window.sp100QuickState() && window.sp100QuickState().tc!==t) window.sp100Quick(t);
      chipDraw();
    } d.remove();};
  }
  function selectGame(g) {
    if (!Object.prototype.hasOwnProperty.call(gameOpts,g) || g===game) return;
    var s=st()||{}; if(s.inQueue && window.lbPlay) window.lbPlay.cancel();
    if(window.spMgQuickState && window.spMgQuickState() && window.spMgCancelQuick) window.spMgCancelQuick();
    if(window.sp100QuickState && window.sp100QuickState()) window.sp100CancelQuick();
    game=g; try{localStorage.setItem('nvGame',g);}catch(e){} window.nvPos=game==='chk'?'chk':POS; chipDraw(); pbDraw();
  }
  window.nvPickGame = selectGame;
  chip.onclick = function () { if(is64()) tcSheet(); else miniSheet(); };
  function chipDraw() {
    try { window.__nvTc = TC; window.__nvPos = window.nvPos = game === 'chk' ? 'chk' : POS; var _lt = document.getElementById('lbTc'); if (_lt && TC) { if (![].some.call(_lt.options, function (o) { return o.value === TC; })) _lt.add(new Option(TC, TC)); _lt.value = TC; } var _lp = document.getElementById('lbPos'); if (_lp && POS) _lp.value = window.nvPos; } catch (e) {} var _v = is64() ? TC : miniTime(game), _m = parseInt(_v, 10); var t = '<span class="nvClockText">' + (!is64() && _v==='30' ? '30 s' : tcLabel(_v)) + '</span><small>' + (game==='sh' && POS === 'idf' ? 'IDF 780' : is64() || game==='intl' ? (_m < 3 ? 'Bullet' : _m < 10 ? 'Blits' : 'Rapid') : 'Vaqt') + ' <i aria-hidden="true">⌄</i></small>'; if (EM) t = '<span class="nvClockIcon" aria-hidden="true">⏱</span><span class="nvClockText">' + (game==='sh' ? tcLabel(TC) : miniTime(game)==='30' ? '30 s' : tcLabel(miniTime(game))) + ' <i aria-hidden="true">⌄</i></span>' + (game==='sh' && POS === 'idf' ? '<small>IDF 780</small>' : ''); if (chip._h !== t) { chip._h = t; chip.innerHTML = t; }
    var cs = getComputedStyle(pb); chip.style.zIndex = cs.zIndex;
    chip.style.display = (cs.display === 'none' || cs.visibility === 'hidden') ? 'none' : 'flex';
  }
  setInterval(chipDraw, 400); setTimeout(chipDraw, 0);
  var po = document.createElement('div');
  po.id = 'nvPlay';
  document.body.appendChild(po);
  // ----- vaqt nazorati (chess.com uslubida): tepada tanlangan vaqt, bosilsa — tanlov oynasi
  var TCG = [
    ['⚡', 'Bullet', ['0+1', '1+0', '1+1', '2+1']],
    ['🔥', 'Blits', ['3+0', '3+2', '5+0', '5+3']],
    ['⏱', 'Rapid', ['10+0', '10+5', '15+10', '30+0']]
  ];
  function tcName(tc) { var a = +String(tc).split('+')[0]; return a < 3 ? '⚡ Bullet' : a < 10 ? '🔥 Blits' : '⏱ Rapid'; }
  function tcLabel(tc) { var p = String(tc).split('+'); if (+p[0] > 0 && +p[0] < 1) return +p[0] * 60 + ' s' + (p[1] === '0' ? '' : ' + ' + p[1]); return p[1] === '0' ? p[0] + ' daq' : p[0] + ' + ' + p[1]; }
  var TC = '3+2'; try { var _s = localStorage.getItem('nvTc'); if (/^\d{1,2}\+\d{1,2}$/.test(_s || '') && _s !== '0+0') TC = _s; } catch (x) {}
  var POS = 'std'; try { var _p = localStorage.getItem('nvPos'); if (_p === 'idf') POS = 'idf'; } catch (x) {} window.nvPos = game === 'chk' ? 'chk' : POS;
  function setPos(p) { POS = p === 'idf' ? 'idf' : 'std'; window.nvPos = game === 'chk' ? 'chk' : POS; try { localStorage.setItem('nvPos', POS); } catch (x) {} try { chipDraw(); } catch (x) {} }
  function setTc(t) { TC = t; try { chipDraw(); } catch (x) {} try { localStorage.setItem('nvTc', t); } catch (x) {} drawPlay(); }
  var css3 = document.createElement('style');
  css3.textContent =
    '#nvPlay .tcb{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;box-sizing:border-box;margin-bottom:12px;padding:16px;border:0;border-radius:14px;background:#1f2147;color:#fff;font:800 20px system-ui,sans-serif}' +
    '#nvPlay .tcb i{font-style:normal;margin-left:auto;opacity:.6}#nvPlay .tcb small{font-size:13px;opacity:.6;font-weight:600}' +
    '#nvPlay .go{width:100%;padding:18px;border:0;border-radius:14px;background:linear-gradient(#7fb847,#5f9a2f);box-shadow:0 5px 0 #3f6f1c;color:#fff;font:800 24px system-ui,sans-serif;margin-bottom:8px}' +
    '#nvPlay .go.on{background:linear-gradient(#f5a524,#e07b00);box-shadow:0 5px 0 #9a5300;font-size:19px}' +
    '#nvPlay .inf{text-align:center;font-size:13px;color:#a9acd6;margin:6px 0 16px;min-height:18px}' +
    '#nvTcS{position:fixed;inset:0;z-index:2147482400;background:#12122b;color:#fff;overflow:auto;padding:16px;font-family:system-ui,sans-serif}' +
    '#nvTcS .hd{display:flex;align-items:center;gap:12px;font-size:22px;font-weight:800;margin-bottom:10px}#nvTcS .hd button{background:none;border:0;color:#fff;font-size:26px}' +
    '#nvTcS h4{margin:16px 0 8px;font-size:18px}#nvTcS .gr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}' +
    '#nvTcS .gr button{padding:14px 4px;border:2px solid transparent;border-radius:12px;background:#1f2147;color:#fff;font:700 17px system-ui,sans-serif}#nvTcS .gr button.on{border-color:#7fb847}' +
    '#nvTcS .cu{background:#1a1b3d;border-radius:14px;padding:14px;margin-top:18px}#nvTcS .cu label{display:block;text-align:center;margin:8px 0 4px;color:#cfd2f5}' +
    '#nvTcS input[type=range]{width:100%;accent-color:#7fb847}#nvTcS .cu button{width:100%;margin-top:12px;padding:14px;border:0;border-radius:12px;background:#2c2f66;color:#fff;font:700 17px system-ui,sans-serif}' +
    '#nvFrS{position:fixed;inset:0;z-index:2147482400;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;font-family:system-ui,sans-serif}' +
    '#nvFrS>div{width:100%;background:#141040;color:#fff;border-radius:20px 20px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box}' +
    '#nvFrS .it{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;margin-top:10px;padding:16px;border:0;border-radius:14px;background:#1f2147;color:#fff;font-size:17px;font-weight:700;text-align:left}#nvFrS .it span{font-size:24px}#nvFrS small{display:block;font-weight:500;opacity:.65;font-size:13px;margin-top:2px}';
  document.head.appendChild(css3);
  function st() { try { return window.lbPlay ? window.lbPlay.state() : null; } catch (x) { return null; } }
  function drawPlay() {
    var s = st() || {}, q = !!s.inQueue;
    var info = '';
    if (q) info = '⏳ ' + (s.tc || TC) + ' · raqib kutilmoqda…';
    else if (s.online) { var n = (s.seekers || {})[TC] || 0; info = '🟢 ' + s.online + ' o‘yinchi onlayn' + (n ? ' · ' + TC + ' da ' + n + ' kishi kutmoqda' : ''); }
    var html = '<div class="hd"><button id="nvPlayX">←</button>🎮 O‘ynash</div>' +
      '<button class="tcb" id="nvTcB">⏱ ' + tcLabel(TC) + ' <small>' + tcName(TC) + '</small><i>▾</i></button>' +
      '<button class="go' + (q ? ' on' : '') + '" id="nvGo">' + (q ? '⏳ Qidirilmoqda… (bekor qilish)' : '▶ O‘ynash') + '</button>' +
      '<div class="inf">' + info + '</div>' +
      '<button class="it" data-a="fr"><span>👥</span>Do‘st bilan o‘ynash</button>' +
      '<button class="it" data-a="ai"><span>🤖</span>Kompyuterga qarshi</button>' +
      '<button class="it" data-a="trn"><span>🏆</span>Turnirlar</button>' +
      '<button class="it" data-a="room"><span>🏠</span>Xona yaratish</button>' +
      (window.spVoice && window.spVoice.supported() ? '<button class="it" data-a="vb"><span>🎤</span>Ovozli bellashuv</button>' : '') +
      '<button class="it" data-a="pb"><span>⚔️</span>Masala jangi</button>' +
      '<button class="it" data-a="live"><span>📺</span>Jonli o‘yinlar</button>';
    if (html === drawPlay.last && $('nvGo')) return;
    drawPlay.last = html; po.innerHTML = html;
    $('nvPlayX').onclick = function () { po.style.display = 'none'; };
    $('nvTcB').onclick = function () { tcSheet(); };
    $('nvGo').onclick = function () {
      if (!window.lbPlay) return clickText('Raqib qidirish');
      var s2 = st() || {};
      if (s2.inQueue) window.lbPlay.cancel(); else window.lbPlay.quick(TC);
      setTimeout(drawPlay, 400);
    };
  }
  function tcSheet(ev, ext) {   // ext: { tc, pos, cb(tc, pos) } — oynani boshqa joy ham ishlatadi (Dragon ustaxonasi), «O‘ynash» tanlovi o'zgarmaydi
    var own = !ext, T0 = own ? TC : ext.tc, P0 = own ? POS : ext.pos;
    var pickTc = function (t) { T0 = t; if (own) setTc(t); else ext.cb(T0, P0); }, pickPos = function (p) { P0 = p === 'idf' ? 'idf' : 'std'; if (own) setPos(P0); else ext.cb(T0, P0); };
    var old = $('nvTcS'); if (old) old.remove();
    var d = document.createElement('div'); d.id = 'nvTcS'; if (!own) d.style.zIndex = '2147483400';
    var p = T0.split('+'), h = '<div class="hd"><button data-x="1">←</button>Vaqt' + (own && game === 'chk' ? ' · Checkers' : '') + '</div>' + (own && game === 'chk' ? '' : '<h4>♟ Pozitsiya</h4><div class="gr" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button data-p="std"' + (P0 === 'std' ? ' class="on"' : '') + '>Standart</button><button data-p="idf"' + (P0 === 'idf' ? ' class="on"' : '') + '>IDF 780</button></div>');
    var SM = own ? [] : [0.25, 0.5, 0.75], mt = function (i) { i = +i; return own ? i : i < 4 ? i / 4 : i - 3; }, mi = function (m) { m = +m; return own ? m : m < 1 ? m * 4 : m + 3; };   // 15/30/45 soniya — faqat Lidraughts matchi oynasida
    TCG.forEach(function (g, gi) {
      if (!gi && SM.length) g = [g[0], g[1], SM.map(function (m) { return m + '+0'; }).concat(g[2])];
      h += '<h4>' + g[0] + ' ' + g[1] + '</h4><div class="gr">' + g[2].map(function (t) { return '<button data-t="' + t + '"' + (t === T0 ? ' class="on"' : '') + '>' + tcLabel(t) + '</button>'; }).join('') + '</div>';
    });
    h += '<div class="cu"><h4 style="margin:0">⚙️ O‘zim tanlayman</h4>' +
      '<label>Boshlang‘ich vaqt: <b id="nvCuM">' + p[0] + '</b> <span id="nvCuU">daq</span></label><input type="range" id="nvCuA" min="0" max="60" value="' + p[0] + '">' +
      '<label>Har yurishga qo‘shimcha: <b id="nvCuS">' + p[1] + '</b> soniya</label><input type="range" id="nvCuB" min="0" max="30" value="' + p[1] + '">' +
      '<button id="nvCuOk">Tanlash</button></div>';
    d.innerHTML = h; document.body.appendChild(d);
    d.addEventListener('click', function (e) { var pb2 = e.target.closest('[data-p]'); if (!pb2) return; pickPos(pb2.getAttribute('data-p')); [].forEach.call(d.querySelectorAll('[data-p]'), function (x) { x.className = x.getAttribute('data-p') === P0 ? 'on' : ''; }); });
    var A = d.querySelector('#nvCuA'), B = d.querySelector('#nvCuB');
    A.max = mi(60); A.value = mi(p[0]);
    function syncCustomTc() { if (+A.value === 0 && +B.value === 0) B.value = '1'; B.min = +A.value === 0 ? '1' : '0'; var mv = mt(A.value), sm = mv > 0 && mv < 1; d.querySelector('#nvCuM').textContent = sm ? mv * 60 : mv; d.querySelector('#nvCuU').textContent = sm ? 'soniya' : 'daq'; d.querySelector('#nvCuS').textContent = B.value; }
    A.oninput = B.oninput = syncCustomTc; syncCustomTc();
    d.querySelector('#nvCuOk').onclick = function () { syncCustomTc(); pickTc(mt(A.value) + '+' + B.value); d.remove(); };
    d.onclick = function (e) {
      var b = e.target.closest('[data-t],[data-x]'); if (!b) return;
      if (b.getAttribute('data-t')) pickTc(b.getAttribute('data-t'));
      d.remove();
    };
  }
  window.nvTcPick = function (tc, pos, cb) { tcSheet(null, { tc: tc, pos: pos, cb: cb }); };
  function friendSheet() {
    var old = $('nvFrS'); if (old) old.remove();
    var s = st() || {};
    var d = document.createElement('div'); d.id = 'nvFrS';
    d.innerHTML = '<div><div style="display:flex;align-items:center"><b style="font-size:20px">👥 Do‘st bilan o‘ynash</b><span data-x="1" style="margin-left:auto;font-size:24px;padding:4px 8px">✕</span></div>' +
      '<div style="margin-top:6px;color:#a9acd6;font-size:14px">⏱ Vaqt: ' + tcLabel(TC) + '</div>' +
      '<button class="it" data-f="link"><span>🔗</span><div>Havola yuborish<small>Telegram’da do‘stingizga yuboring — bosishi bilan o‘yin boshlanadi</small></div></button>' +
      '<button class="it" data-f="list"><span>🟢</span><div>Onlayn do‘stlar' + (s.friendsOnline ? ' (' + s.friendsOnline + ')' : '') + '<small>Ro‘yxatdan tanlab, o‘yinga chaqiring</small></div></button>' + '<button class="it" data-f="tables"><span>▦</span><div>O‘yinchilar zali<small>Ochiq stollar · yangi stol yaratish</small></div></button></div>';
    document.body.appendChild(d);
    d.onclick = function (e) {
      var b = e.target.closest('[data-f],[data-x]');
      if (e.target === d || (b && b.getAttribute('data-x'))) return d.remove();
      if (!b) return;
      var f = b.getAttribute('data-f'); d.remove(); po.style.display = 'none';
      if (f === 'tables') { if (window.lbFreeTables) window.lbFreeTables(); }
      else if (f === 'link') { if (window.lbPlay) window.lbPlay.friend(TC); else if (window.lbFriend) window.lbFriend(); }
      else { if (window.lbNav) window.lbNav.open('pl'); setTimeout(function () { var c = $('hzCf'); if (c) c.click(); }, 300); }
    };
  }
  function voiceSheet() {
    var old = $('nvFrS'); if (old) old.remove();
    var s = st() || {}, n = (s.seekers || {})[TC + 'v'] || 0;
    var d = document.createElement('div'); d.id = 'nvFrS';
    d.innerHTML = '<div><div style="display:flex;align-items:center"><b style="font-size:20px">🎤 Ovozli bellashuv</b><span data-x="1" style="margin-left:auto;font-size:24px;padding:4px 8px">✕</span></div>' +
      '<div style="margin-top:8px;color:#cfd2f5;font-size:14px;line-height:1.45">Donalarni bosib bo‘lmaydi — har bir yurishni 🎤 tugmasini bosib <b>ovoz bilan</b> aytasiz (masalan: «c3 d4»).<br>❌ <b>Qoidaga zid yurish aytgan o‘yinchi darhol yutqazadi.</b><br>🤔 Tushunilmagan gap hisobga olinmaydi — qayta aytasiz.</div>' +
      '<div style="margin-top:6px;color:#a9acd6;font-size:14px">⏱ Vaqt: ' + tcLabel(TC) + (n ? ' · ' + n + ' kishi kutmoqda' : '') + '</div>' +
      '<button class="it" data-f="seek"><span>🔍</span><div>Raqib qidirish<small>Ovozli bellashuvni tanlagan o‘yinchi bilan</small></div></button>' +
      '<button class="it" data-f="link"><span>🔗</span><div>Do‘stga havola<small>Do‘stingiz bilan ovozli bellashuv</small></div></button>' +
      '<button class="it" data-f="help"><span>❔</span><div>Qanday aytiladi?<small>Ovozli buyruqlar ro‘yxati</small></div></button></div>';
    document.body.appendChild(d);
    d.onclick = function (e) {
      var b = e.target.closest('[data-f],[data-x]');
      if (e.target === d || (b && b.getAttribute('data-x'))) return d.remove();
      if (!b) return;
      var f = b.getAttribute('data-f'); d.remove();
      if (f === 'help') { if (window.spVoice) window.spVoice.help(); return; }
      if (!window.lbPlay) return;
      if (f === 'seek') { window.lbPlay.quick(TC, true); setTimeout(drawPlay, 400); }
      else { po.style.display = 'none'; window.lbPlay.friend(TC, true); }
    };
  }
  function clickText(label) {
    var all = document.querySelectorAll('button,div,a'), best = null;
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (e.closest('#nvPlay') || e.closest('#nvBar')) continue;
      var tx = (e.textContent || '').replace(/\s+/g, ' ').trim();
      if (tx.indexOf(label) >= 0 && tx.length < label.length + 40 && (!best || tx.length < best.n)) best = { e: e, n: tx.length };
    }
    if (best) { try { best.e.click(); } catch (x) {} }
  }
  function ldJs(src, cb) { var sc = document.createElement('script'); sc.src = src; sc.onload = cb; document.head.appendChild(sc); }
  var mb = document.createElement('button');
  mb.id = 'nvMore'; mb.setAttribute('aria-label', 'O‘yin turini tanlash'); document.body.appendChild(mb);
  // tugmalar ortidagi to‘q tasma: ro‘yxat tugmalar orasidan ko‘rinmasin (faqat «O‘ynash» ko‘rinib turganda)
  var dk = document.createElement('div'); dk.id = 'nvDock'; document.body.appendChild(dk);
  var cssQ = document.createElement('style');
  cssQ.textContent = '#nvDock{position:fixed;left:0;right:0;bottom:0;height:calc(136px + env(safe-area-inset-bottom));z-index:99996;background:linear-gradient(180deg,transparent 0,var(--spNav,#10112a) 16px);display:none}#nvPlayBtn[style*="display: block"]~#nvDock{display:block}' +
    '#nvPlayBtn{right:calc(24px + clamp(74px,21vw,84px) + clamp(68px,20vw,82px))!important;height:60px!important;border-radius:14px 0 0 14px!important;font-size:clamp(15px,4.7vw,22px)}#nvTcChip{width:clamp(68px,20vw,82px)!important;right:calc(24px + clamp(74px,21vw,84px))!important;height:60px!important;font-size:14px!important;padding:0!important;box-sizing:border-box;background:linear-gradient(#7fb847,#5f9a2f)!important;box-shadow:0 5px 0 #3f6f1c!important;border-left:1px solid rgba(255,255,255,.4)!important;border-radius:0 14px 14px 0!important;flex-direction:column;gap:1px;line-height:1.05}#nvTcChip.nvSearching{background:linear-gradient(#f5a524,#e07b00)!important;box-shadow:0 5px 0 #9a5300!important}#nvTcChip .nvClockIcon{font-size:15px}#nvTcChip .nvClockText{white-space:nowrap;font-size:13px}#nvTcChip i{font-style:normal;opacity:.85}#nvTcChip small{font-size:10px}#nvMore{position:fixed;right:16px;width:clamp(74px,21vw,84px);bottom:calc(68px + env(safe-area-inset-bottom));height:60px;border:1px solid rgba(188,185,238,.18);border-radius:14px;background:linear-gradient(145deg,#454281,#282651);color:#fff;font:800 12px system-ui,sans-serif;box-shadow:0 5px 0 #0e0f2a;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:2px;padding:2px;box-sizing:border-box}#nvMore .nvGameIcon{width:29px;height:29px;display:block;flex:none}#nvMore .nvGameName{font-size:12px;line-height:1;white-space:nowrap}#nvFrS .nvGameIcon{width:42px;height:42px;flex:none;border-radius:5px}#nvFrS .nvPickName{font-size:16px;flex:1}#nvFrS .nvPickOn{border:1px solid #818bc6;background:#353b73}#nvFrS .nvPickCheck{font-size:18px;color:#a6e379}';
  document.head.appendChild(cssQ);
  mb.onclick = function () {
    var old=$('nvFrS'); if(old) old.remove();
    var d=document.createElement('div'); d.id='nvFrS';
    d.innerHTML='<div><div style="display:flex;align-items:center"><b style="font-size:20px">O‘yin turini tanlang</b><button data-x="1" style="margin-left:auto;background:none;border:0;color:#fff;font-size:24px">✕</button></div>'+Object.keys(gameOpts).map(function(g){return '<button class="it'+(game===g?' nvPickOn':'')+'" data-g="'+g+'" aria-pressed="'+(game===g)+'">'+dockGameIcon(g)+'<span class="nvPickName">'+gameOpts[g][0]+'</span>'+(game===g?'<span class="nvPickCheck">✓</span>':'')+'</button>';}).join('')+'</div>';
    document.body.appendChild(d);
    d.onclick=function(e){var b=e.target.closest('[data-g],[data-x]');if(e.target===d || b){if(b&&b.hasAttribute('data-g'))selectGame(b.getAttribute('data-g'));d.remove();}};
  };
  // Route the free player-list button using the same game and clock as the dock.
  window.nvUgInvite = function (uid, name, report) {
    if (game !== 'ug') return false;
    if (!/^\d+$/.test(uid)) { report('Ugolki uchun Telegram o‘yinchisini tanlang'); return true; }
    var tc = miniTime('ug');
    function open() {
      if (game !== 'ug') return;
      if (window.spMgInviteUg) window.spMgInviteUg(uid, name || 'O‘yinchi', tc);
      else report('Ugolki yuklanmadi. Qayta urinib ko‘ring.');
    }
    if (window.spMgInviteUg) open();
    else {
      var script = document.createElement('script'); script.src = '/mghub.js?v=3';
      script.onload = open; script.onerror = function () { report('Ugolki yuklanmadi. Qayta urinib ko‘ring.'); };
      document.head.appendChild(script);
    }
    return true;
  };
  function miniQuick() {
    if(miniLoading)return;
    var g=game, t=miniTime(g);
    function go(){miniLoading=false;if(game===g && window.spMgQuick)window.spMgQuick(g,t);pbDraw();}
    if(window.spMgQuick)return go();
    miniLoading=true; var sc=document.createElement('script');sc.src='/mghub.js?v=3';sc.onload=go;sc.onerror=function(){miniLoading=false;};document.head.appendChild(sc);
  }
  function pbDraw() {
    var s = st() || {}, mq=game==='intl'?window.sp100QuickState&&window.sp100QuickState():window.spMgQuickState&&window.spMgQuickState(), q=is64()?!!s.inQueue:!!(mq&&mq.g===game);
    var t = EM ? (q ? '⏳ Bekor qilish' : '▶ O‘ynash') : q ? 'Bekor qilish' : 'O‘ynash';
    var label=dockGameIcon(game)+'<span class="nvGameName">'+gameOpts[game][0]+' ⌄</span>'; if(mb._label!==label){mb._label=label;mb.innerHTML=label;}
    if (pb.textContent !== t) pb.textContent = t;
    if (EM) { pb.style.background = q ? 'linear-gradient(#f5a524,#e07b00)' : ''; pb.style.boxShadow = q ? '0 5px 0 #9a5300' : ''; }
    pb.style.fontSize = q ? (EM ? '15px' : '16px') : '';
    pb.classList.toggle('nvSearching',q); chip.classList.toggle('nvSearching',q); mb.classList.toggle('nvSearching',q);   // ranglari: homepro.js
    var cs = getComputedStyle(pb);
    mb.style.zIndex = cs.zIndex;
    mb.style.display = (cs.display === 'none' || cs.visibility === 'hidden') ? 'none' : 'flex';
  }
  setInterval(pbDraw, 400);
  pb.onclick = function () {
    if(game==='intl'){if(window.sp100Quick){if(window.sp100QuickState())window.sp100CancelQuick();else window.sp100Quick(miniTime('intl'));pbDraw();}return;}
    if(!is64()){miniQuick();return;}
    if(window.spMgQuickState&&window.spMgQuickState()&&window.spMgCancelQuick)window.spMgCancelQuick();
    if (!window.lbPlay) { drawPlay(); po.style.display = 'block'; return; }
    var s = st() || {};
    if (s.inQueue) window.lbPlay.cancel(); else { window.lbPlay.quick(TC); if (window.lbPlay.bcast) window.lbPlay.bcast(TC); }
    setTimeout(pbDraw, 300);
  };
  setInterval(function () { if (po.style.display === 'block') drawPlay(); }, 1500);
  po.onclick = function (e) {
    var b = e.target.closest('.it'); if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'fr') return friendSheet();
    if (a === 'vb') return voiceSheet();
    po.style.display = 'none';
    if (a === 'room') { if (window.lbNav) window.lbNav.open('pl'); setTimeout(function () { var m = $('hzMkR'); if (m) m.click(); }, 300); }
    else if (a === 'trn') { window.nvK = 't'; if (window.lbNav) window.lbNav.open('t'); }
    else if (a === 'ai') { if (window.lbNav) { try { window.lbNav.close(); } catch (x) {} } if (window.aiShow) window.aiShow('play'); }
    else if (a === 'pb') { var go = function () { window.spBattle({}); }; if (window.spBattle) go(); else ldJs('/battleview.js?v=5', go); }
    else if (a === 'live') { if (window.mnA) window.mnA('@live'); }
  };
  window.nvK = window.nvK || 'pl'; mark('pl');
  setInterval(function () {
    var inRoom = !!$('lbBack');
    var on = !inRoom && !$('mxOv') && !$('ugOv') && !$('mgHub') && window.nvK === 'pl' && pg.style.display !== 'block';
    pb.style.display = on ? 'block' : 'none';
    if (!on) po.style.display = 'none';
  }, 400);

  // ===== nvFlat: turnir/lobbi sahifasini soddalashtirish =====
  var cf = document.createElement('style');
  cf.id = 'nvFlat';
  cf.textContent =
    '#lbPanel{background:#12122b!important}' +
    '#lbPanel::before{display:none!important}' +
    '#lbPanel .lbhb{animation:none!important;box-shadow:none!important;background:#1b1c3d!important;border:1px solid #2a2c55!important;border-radius:14px!important;padding:12px 14px!important;margin-bottom:10px}' +
    '#lbPanel .lbhb h3{font-size:17px!important;margin:6px 0 4px!important}' +
    '#lbPanel .lbhb p{display:none!important}' +
    '#lbPanel .lbhb .tg{background:#2a2c55!important;color:#aab!important;font-size:10px!important}' +
    '#lbPanel .lbhb button{background:#4f5bff!important;color:#fff!important;border-radius:10px!important;padding:8px 14px!important;font-size:14px!important;box-shadow:none!important}' +
    '#lbPanel .lbdr{display:none!important}' +
    '#lbPanel .tabs button{box-shadow:none!important}';
  document.head.appendChild(cf);

  // ===== nvFlat2: yaltirash va harakatlanuvchi effektlarni o'chirish =====
  var cf2 = document.createElement('style');
  cf2.id = 'nvFlat2';
  cf2.textContent =
    '#lbPanel *,#hzHero *{animation:none!important;transition:none!important;text-shadow:none!important}' +
    '#lbPanel *::before,#lbPanel *::after,#hzHero *::before,#hzHero *::after{display:none!important;animation:none!important;content:none!important}' +
    '#lbPanel,#hzHero{background-image:none!important}' +
    '#lbPanel [style*="gradient"],#hzHero [style*="gradient"]{background-size:auto!important}' +
    '#lbPanel .lbhb,#lbPanel .lbc,#lbPanel .lbcl,#hzHero>*{box-shadow:none!important;filter:none!important}';
  document.head.appendChild(cf2);

  var cf3 = document.createElement('style');
  cf3.id = 'nvFlat3';
  cf3.textContent =
    '#lbPanel div[onclick*="lbTPlus"]{display:none!important}' +
    '#lbPanel div:has(>div[onclick*="lbTPlus"]){display:none!important}';
  document.head.appendChild(cf3);

  // ===== nvFlat4: Turnir ko'rinishida ortiqcha kartalarni yashirish =====
  var cf4 = document.createElement('style');
  cf4.id = 'nvFlat4';
  cf4.textContent =
    'body.nvT #hzHero,body.nvT #hzMe,body.nvT #promoBar,body.nvT #hxGm,body.nvT #hxBot,body.nvT #lbPanel .lbhb,body.nvT #lbPanel .lbdr{display:none!important}';
  document.head.appendChild(cf4);
  setInterval(function () {
    document.body.classList.toggle('nvT', window.nvK === 't');
  }, 300);

  // ===== nvExit: o'yin xonasida tepada chiqish tugmasi =====
  var ex = document.createElement('button');
  ex.id = 'nvExit'; ex.textContent = 'Chiqish';
  ex.style.cssText = 'position:fixed;right:10px;top:28px;z-index:99990;padding:6px 14px;border:1px solid #3a3d7a;border-radius:12px;background:#2a2c5e;color:#fff;font-size:15px;font-weight:600;line-height:1.2;display:none';
  document.body.appendChild(ex);
  ex.onclick = function () {
    var z = $('rcZal');
    if (z) z.click();
  };
  setInterval(function () {
    var z = $('rcZal');
    ex.style.display = 'none';
  }, 400);

  // ===== nvBots: botlar kartasi (tepada) + botlar oynasi =====
  var cb = document.createElement('style');
  cb.id = 'nvBotCss';
  cb.textContent =
    '#lbPl .lbp:has(img[src*="/api/av/bot"]),#lbPl .lbp:has([data-a="ch"][data-id^="bot"]){display:none!important}' +
    '#nvBotRow{order:2;display:flex;align-items:center;gap:14px;margin:0 0 10px;padding:12px 14px;border-radius:16px;background:#1b1c3d;border:1px solid #2a2c55;color:#fff;cursor:pointer}' +
    '#nvBotRow .st{display:flex;flex:none}' +
    '#nvBotRow .st img,#nvBotRow .st i{width:46px;height:46px;border-radius:50%;object-fit:cover;border:2px solid #1b1c3d;margin-left:-14px;background:#2a2c55;display:flex;align-items:center;justify-content:center;font-style:normal}' +
    '#nvBotRow .st :first-child{margin-left:0}' +
    '#nvBotRow b{display:block;font-size:17px}#nvBotRow small{opacity:.7;font-size:13px}#nvBotRow .ar{margin-left:auto;font-size:26px;opacity:.7}' +
    '#nvBots{position:fixed;left:0;right:0;top:0;bottom:60px;z-index:99998;background:rgba(0,0,0,.55);display:none;align-items:flex-end}' +
    '#nvBots .sh{width:100%;max-height:80%;overflow:auto;background:#12122b;border-radius:20px 20px 0 0;padding:14px 16px 20px;color:#fff;font-family:system-ui,sans-serif}' +
    '#nvBots .hd{display:flex;align-items:center;font-size:20px;font-weight:800;margin-bottom:8px}#nvBots .hd button{margin-left:auto;background:none;border:0;color:#fff;font-size:24px}' +
    '#nvBots .r{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #22244a}' +
    '#nvBots .r img,#nvBots .r i{width:52px;height:52px;border-radius:50%;object-fit:cover;flex:none;background:#2a2c55;display:flex;align-items:center;justify-content:center;font-style:normal}' +
    '#nvBots .r .n{flex:1;min-width:0}#nvBots .r .n b{display:block;font-size:17px}#nvBots .r .n small{opacity:.7}' +
    '#nvBots .r .n em{color:#ff3b3b;font-style:normal}' +
    '#nvBots .r button{background:linear-gradient(#7fb847,#5f9a2f);box-shadow:0 3px 0 #3f6f1c;color:#fff;border:0;border-radius:12px;padding:10px 16px;font-size:15px;font-weight:700}';
  document.head.appendChild(cb);

  var sheet = document.createElement('div');
  sheet.id = 'nvBots';
  sheet.innerHTML = '<div class="sh"><div class="hd">🤖 Botlar bilan o‘ynash<button id="nvBotsX">✕</button></div><div id="nvBotsL"></div></div>';
  document.body.appendChild(sheet);
  sheet.onclick = function (e) { if (e.target === sheet) sheet.style.display = 'none'; };
  $('nvBotsX').onclick = function () { sheet.style.display = 'none'; };

  function botRows() {
    // to'g'ridan-to'g'ri zal holatidan: onlayn ro'yxatda botlar ko'rsatilmaydi, shuning uchun ekrandagi ro'yxatdan olib bo'lmaydi
    var d = window.lbPlay && window.lbPlay.snap ? window.lbPlay.snap() : {}, out = [], seen = {};
    (d.players || []).forEach(function (p) {
      var uid = String(p.uid || ''); if (!/^bot(_|$)/.test(uid) || seen[uid] || (p.adm && !(d.me && d.me.adm) && !window.SP_DGN)) return; seen[uid] = 1;
      out.push({ uid: uid, name: String(p.name || uid).replace(/\s+/g, ' ').trim(), info: p.elo == null ? 'Reytingsiz' : 'ELO ' + (p.elo || 1000), busy: !!p.busy });
    });
    out.sort(function (a, b) { return (parseInt((a.info.match(/\d+/) || [0])[0], 10)) - (parseInt((b.info.match(/\d+/) || [0])[0], 10)); });
    return out;
  }
  function avEl(uid) {   // o'ram (display:contents) — rasm yuklanmasa ham bosish ishlaydi
    var w = document.createElement('span'); w.style.display = 'contents';
    var im = document.createElement('img');
    im.src = '/api/av/' + encodeURIComponent(uid) + '?botav=2';
    im.onerror = function () { var i = document.createElement('i'); i.textContent = uid === 'bot_monster' ? '👹' : uid === 'bot_terminator' ? '🦾' : uid === 'bot_kingkong' ? '🦍' : uid === 'bot_dragon' ? '🐉' : '🤖'; im.replaceWith(i); };
    w.appendChild(im);
    return w;
  }
  // ===== bot bilan o'yin sozlamasi (lidraughts'dagi "Вызвать на игру" kabi)
  var BM = [0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 40, 45, 60, 90, 120, 180];
  var BI = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 45, 60];
  function mTxt(m) { return m === 0.25 ? '¼' : m === 0.5 ? '½' : m === 0.75 ? '¾' : m === 1.5 ? '1½' : String(m); }
  function botSetup(b) {
    var cfg = { t: 'inf', m: 3, i: 2, pos: 'std', c: 'white' };
    try { var sv = JSON.parse(localStorage.getItem('spBotCfg') || 'null'); if (sv) for (var k in cfg) if (sv[k] !== undefined) cfg[k] = sv[k]; } catch (e) {}
    if (BM.indexOf(cfg.m) < 0) cfg.m = 3; if (BI.indexOf(cfg.i) < 0) cfg.i = 2;
    try { var tw = window.Telegram && window.Telegram.WebApp; if (tw && tw.disableVerticalSwipes) tw.disableVerticalSwipes(); } catch (e) {}
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147482000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;overscroll-behavior:none;-webkit-tap-highlight-color:transparent';
    ov.innerHTML = '<style>#spBS *{-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}' +
      '#spBS .bsg{display:flex;border-radius:12px;overflow:hidden;margin:6px 0 4px}#spBS .bsg b{flex:1;text-align:center;padding:11px 4px;background:#26344f;cursor:pointer;font-weight:600}#spBS .bsg b.on{background:#5a9a2e;color:#fff}' +
      '#spBS .sl{display:flex;align-items:center;gap:10px;margin-top:4px}#spBS .pm{width:40px;height:40px;flex:none;border-radius:50%;background:#26344f;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;cursor:pointer}' +
      '#spBS .tr{flex:1;height:40px;position:relative;touch-action:none;cursor:pointer}#spBS .tr i{position:absolute;left:0;right:0;top:17px;height:6px;border-radius:3px;background:#3a4560}#spBS .tr u{position:absolute;left:0;top:17px;height:6px;border-radius:3px;background:#5cb85c}' +
      '#spBS .tr s{position:absolute;top:8px;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:#7bd36b;box-shadow:0 2px 6px #0008}' +
      '#spBS .lb{font-size:15px;margin-top:12px;opacity:.9}#spBS .lb b{color:#ffd86b;font-size:17px}' +
      '#spBS .go{display:block;width:100%;margin-top:16px;padding:15px;border:0;border-radius:14px;background:linear-gradient(90deg,#2e9d3a,#5cb85c);color:#fff;font-size:21px;font-weight:800;letter-spacing:1px;box-shadow:0 4px 14px #0007;cursor:pointer}</style>' +
      '<div id="spBS" style="width:100%;max-width:420px;background:#101a2e;color:#fff;border-radius:18px;padding:18px;box-sizing:border-box;font:16px system-ui,sans-serif;max-height:92vh;overflow-x:hidden;overflow-y:auto;overscroll-behavior:none;touch-action:pan-y">' +
      '<div style="display:flex;align-items:center"><b style="flex:1;font-size:19px">⚔️ Bot bilan o‘ynash</b><span data-x style="font-size:24px;padding:2px 8px;cursor:pointer">✕</span></div>' +
      '<div style="text-align:center;margin:8px 0 4px;font-weight:700;color:#c98bff">' + b.name.replace(/[<>]/g, '') + '</div>' +
      '<div class="lb">⏱ Vaqt nazorati</div><div class="bsg" data-g="t"><b data-v="inf">∞ Vaqtsiz</b><b data-v="clk">⏱ Vaqtli</b></div>' +
      '<div data-clk><div class="lb">Daqiqa: <b data-mv></b></div><div class="sl" data-s="m"><span class="pm" data-d="-1">−</span><div class="tr"><i></i><u></u><s></s></div><span class="pm" data-d="1">+</span></div>' +
      '<div class="lb">Har yurishga qo‘shimcha soniya: <b data-iv></b></div><div class="sl" data-s="i"><span class="pm" data-d="-1">−</span><div class="tr"><i></i><u></u><s></s></div><span class="pm" data-d="1">+</span></div></div>' +
      '<div class="lb">📖 Boshlang‘ich holat</div><div class="bsg" data-g="pos"><b data-v="std">📋 Standart</b><b data-v="idf">IDF 780</b></div>' +
      '<div class="lb">🎨 Rangingiz</div><div class="bsg" data-g="c"><b data-v="white">⚪ Oq</b><b data-v="random">Tasodifiy</b><b data-v="black">⚫ Qora</b></div>' +
      '<button class="go" data-go>▶ O‘YNASH</button></div>';
    document.body.appendChild(ov);
    var q = function (x) { return ov.querySelector(x); };
    var L = { m: BM, i: BI };
    function upd() {
      if (cfg.m === 0 && cfg.i === 0) cfg.i = 1;
      q('[data-mv]').textContent = mTxt(cfg.m); q('[data-iv]').textContent = cfg.i;
      q('[data-clk]').style.display = cfg.t === 'clk' ? '' : 'none';
      [].forEach.call(ov.querySelectorAll('.bsg'), function (g) { var k = g.getAttribute('data-g'); [].forEach.call(g.children, function (x) { x.className = x.getAttribute('data-v') === cfg[k] ? 'on' : ''; }); });
      ['m', 'i'].forEach(function (k) {
        var pc = L[k].indexOf(cfg[k]) / (L[k].length - 1) * 100, sl = q('[data-s="' + k + '"]');
        sl.querySelector('u').style.width = pc + '%'; sl.querySelector('s').style.left = pc + '%';
      });
    }
    ['m', 'i'].forEach(function (k) {
      var sl = q('[data-s="' + k + '"]'), tr = sl.querySelector('.tr'), drag = false;
      function at(e) {
        var r = tr.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        var v = L[k][Math.round(x * (L[k].length - 1))];
        if (v !== cfg[k]) { cfg[k] = v; upd(); }
      }
      tr.addEventListener('pointerdown', function (e) { drag = true; try { tr.setPointerCapture(e.pointerId); } catch (x) {} at(e); e.preventDefault(); });
      tr.addEventListener('pointermove', function (e) { if (drag) { at(e); e.preventDefault(); } });
      tr.addEventListener('pointerup', function () { drag = false; });
      tr.addEventListener('pointercancel', function () { drag = false; });
      [].forEach.call(sl.querySelectorAll('.pm'), function (pb) {
        pb.onclick = function () { var j = L[k].indexOf(cfg[k]) + (+pb.getAttribute('data-d')); if (j >= 0 && j < L[k].length) { cfg[k] = L[k][j]; upd(); } };
      });
    });
    [].forEach.call(ov.querySelectorAll('.bsg b'), function (x) { x.onclick = function () { cfg[x.parentNode.getAttribute('data-g')] = x.getAttribute('data-v'); upd(); }; });
    q('[data-x]').onclick = function () { ov.remove(); };
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    q('[data-go]').onclick = function () {
      try { localStorage.setItem('spBotCfg', JSON.stringify(cfg)); } catch (e) {}
      if (!window.lbPlay || !window.lbPlay.bot || !botRows().some(function (x) { return x.uid === b.uid && !x.busy; })) { alert('Bot hozir band, birozdan keyin urinib ko‘ring'); return; }
      ov.remove(); window.lbPlay.bot(b.uid, cfg.t === 'clk' ? cfg.m + '+' + cfg.i : '∞', cfg.c, cfg.pos);
    };
    upd();
  }
  window.spBotSetup = botSetup;
  function openBots() {
    var L = $('nvBotsL'); L.innerHTML = '';
    var rows = botRows();
    if (!rows.length) { L.innerHTML = '<div style="padding:18px;opacity:.7">Botlar yuklanmoqda…</div>'; clearTimeout(openBots.t); openBots.t = setTimeout(function () { if (sheet.style.display === 'flex') openBots(); }, 1000); }
    rows.forEach(function (b) {
      var r = document.createElement('div'); r.className = 'r';
      var av = avEl(b.uid); av.style.cursor = 'pointer';
      av.onclick = function (e) { if (window.spBotEdit && window.spBotEdit(b.uid)) { e.stopPropagation(); sheet.style.display = 'none'; } };   // admin: rasm/nomni o'zgartirish
      r.appendChild(av);
      var n = document.createElement('div'); n.className = 'n';
      // Nomdan «BOT» so'zi olib tashlanadi — qizil «BOT» yorlig'i baribir qo'shiladi.
      // Ilgari /\s+BOT\s*$/ ishlatilardi: «Monster BOT 👑» (BOT dan keyin emoji) va
      // «DragonBOT» (bo'shliqsiz) mos kelmay, «... BOT BOT» bo'lib chiqardi.
      // (?![A-Za-z]) — «Botir» kabi ismlar buzilmasin.
      var nb = document.createElement('b');
      var core = String(b.name).replace(/\s*BOT(?![A-Za-z])/gi, '').replace(/\s+/g, ' ').trim();
      nb.textContent = core ? core + ' ' : '';   // nomi faqat «BOT» bo'lsa — yolg'iz yorliq qoladi
      var em = document.createElement('em'); em.textContent = 'BOT'; nb.appendChild(em);
      var sm = document.createElement('small'); sm.textContent = b.info + (b.busy ? ' · band' : '');
      n.appendChild(nb); n.appendChild(sm); r.appendChild(n);
      var bt = document.createElement('button'); bt.textContent = 'O‘ynash'; bt.disabled = b.busy; if (b.busy) bt.style.opacity = '.5';
      bt.onclick = function () { sheet.style.display = 'none'; botSetup(b); };
      r.appendChild(bt); L.appendChild(r);
    });
    // 🐉 «TEZ KUNDA» qatori faqat Dragon hali ro'yxatda bo'lmasa qo'shiladi.
    // Bot ishga tushgandan keyin ham qo'shilaverib, ro'yxatda ikki marta chiqib qolgandi.
    var hasDragon = rows.some(function (x) { return /dragon/i.test(String(x.uid)) || /dragon/i.test(String(x.name)); });
    if (window.spDragonRow && !hasDragon) { try { L.appendChild(window.spDragonRow(function () { sheet.style.display = 'none'; })); } catch (e) {} }
    sheet.style.display = 'flex';
  }
  function mountHomeRows() {
    var hero = $('hzHero');
    if (!hero) { sheet.style.display = sheet.style.display === 'flex' && window.nvK !== 'pl' ? 'none' : sheet.style.display; return; }
    if (!$('nvKK')) {   // 🦍 King Kong — tez kunda (premyera e'loni)
      if (!$('nvKKcss')) { var kc = document.createElement('style'); kc.id = 'nvKKcss'; kc.textContent =
        '#nvKK{order:-1;position:relative;overflow:hidden;display:flex;align-items:center;gap:12px;margin:0 0 12px;padding:14px;border-radius:18px;color:#fff;cursor:pointer;' +
        'background:linear-gradient(120deg,#1a0d05,#5a2a0c 45%,#8a3f10 70%,#1a0d05);box-shadow:inset 0 0 0 1.5px #ffb347,0 0 22px rgba(255,140,40,.35)}' +
        '#nvKK .kf{font-size:46px;flex:none;filter:drop-shadow(0 0 10px #ff8c28);animation:nvKKp 1.6s ease-in-out infinite}' +
        '#nvKK small{display:inline-block;background:#ff8c28;color:#1a0d05;font-weight:900;font-size:11px;letter-spacing:1px;padding:2px 8px;border-radius:8px}' +
        '#nvKK b{display:block;font-size:19px;margin:4px 0 2px}#nvKK p{margin:0;font-size:13px;opacity:.85;line-height:1.3}' +
        '#nvKK:after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.18),transparent);transform:skewX(-20deg);animation:nvKKs 3.2s infinite}' +
        '#nvKK{order:1!important;margin:0 0 10px!important;padding:10px 12px!important;gap:10px!important;border:1.5px solid #ffc04d!important;border-radius:16px!important;background:linear-gradient(110deg,#4a1d8f,#b4440f 70%,#f08a1c)!important;box-shadow:0 4px 14px #0006}#nvKK .kf{font-size:32px!important}#nvKK b{font-size:16px!important;margin:3px 0 1px!important}#nvKK p{font-size:12px!important}#nvKK .go{margin-left:auto;flex:none;background:#ffc04d;color:#2a1405;font-weight:800;font-size:12px;padding:8px 11px;border-radius:12px}@keyframes nvKKp{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}@keyframes nvKKs{0%{left:-60%}60%,100%{left:130%}}';
        document.head.appendChild(kc); }
      var kk = document.createElement('div'); kk.id = 'nvKK';
      kk.innerHTML = '<span class="kf">🎁</span><div><small>AKSIYA</small><b>Do‘st taklif qiling</b><p>Do‘st +100 🪙 · guruh/kanalga admin: a‘zo 1 🪙</p></div><span class="go">Taklif ›</span>';
      kk.onclick = function () { try { var t = window.Telegram && window.Telegram.WebApp, me = (t && t.initDataUnsafe && t.initDataUnsafe.user && t.initDataUnsafe.user.id) || ''; var l = 'https://t.me/DraughtsPRObot/play?startapp=ref_' + me, u = 'https://t.me/share/url?url=' + encodeURIComponent(l) + '&text=' + encodeURIComponent('♟ Keling, shashka o‘ynaymiz! ShashkaPRO — Telegram’dagi shashka.'); if (t && t.openTelegramLink) t.openTelegramLink(u); else window.open(u, '_blank'); } catch (e) {} };
          hero.insertBefore(kk, hero.firstChild);
    }
    if (!window.__mmSP) { window.__mmSP = 1; try { var _sp = window.Telegram && Telegram.WebApp && Telegram.WebApp.initDataUnsafe && Telegram.WebApp.initDataUnsafe.start_param; if (/^mm_/i.test(_sp || '') && !window.spMemori) { var _ms = document.createElement('script'); _ms.src = '/memori.js?v=9'; document.head.appendChild(_ms); } } catch (e) {} }
    if (!$('nvBotRow')) {
    var row = document.createElement('div'); row.id = 'nvBotRow';
    row.innerHTML = '<div class="st"><img loading="lazy" src="/api/av/bot_terminator?botav=2" onerror="this.outerHTML=\'<i>🦾</i>\'"><img loading="lazy" src="/api/av/bot_monster?botav=2" onerror="this.outerHTML=\'<i>👹</i>\'"><img loading="lazy" src="/api/av/bot_champ?botav=2" onerror="this.outerHTML=\'<i>🤖</i>\'"><img loading="lazy" src="/api/av/bot_gm?botav=2" onerror="this.outerHTML=\'<i>🤖</i>\'"><img loading="lazy" src="/api/av/bot_pro?botav=2" onerror="this.outerHTML=\'<i>🤖</i>\'"></div><div><b>Botlar bilan o‘ynash</b><small>8 ta bot · Shogird dan Terminator gacha</small></div><span class="ar">›</span>';
    row.onclick = openBots;
    var ref = $('hzRow2') || $('hzDaily');
    if (ref && ref.parentNode === hero) hero.insertBefore(row, ref); else hero.appendChild(row);
    }
    if (!$('nvMemRow') && $('nvBotRow')) {   // 🃏 Memori — bosh sahifadan tez kirish
      var mr = document.createElement('div'); mr.id = 'nvMemRow';
      mr.style.cssText = 'order:2;display:flex;align-items:center;gap:14px;margin:0 0 10px;padding:12px 14px;border-radius:16px;background:linear-gradient(110deg,#0a3b6b,#0f6fb0);border:1px solid #2f8fd6;color:#fff;cursor:pointer';
      mr.innerHTML = '<span style="font-size:34px;flex:none">🧠</span><div style="flex:1"><b style="display:block;font-size:17px">Xotira</b><small style="opacity:.8;font-size:13px">Juftliklarni toping · bot yoki do‘st bilan</small></div><span style="margin-left:auto;font-size:26px;opacity:.7">›</span>';
      mr.onclick = function () { if (window.spMemori) window.spMemori(); else { var sm = document.createElement('script'); sm.src = '/memori.js?v=9'; sm.onload = function () { window.spMemori(); }; document.head.appendChild(sm); } };
      var br = $('nvBotRow'); br.parentNode.insertBefore(mr, br.nextSibling);
    }
  }
  window.spMountHomeRows = mountHomeRows;
  setInterval(mountHomeRows, 600);

  // ===== nvPzSync: masalalar oynasi bilan panel holatini moslash =====
  setInterval(function () {
    var pb = $('pzBack'), open = !!(pb && pb.offsetParent !== null);
    if (open && window.nvK !== 'puz') { window.nvK = 'puz'; mark('puz'); }
    else if (!open && window.nvK === 'puz' && Date.now() - (window.nvPzAt || 0) > 3500 && pg.style.display !== 'block') { window.nvK = 'pl'; mark('pl'); }
  }, 400);
})();

/* nvDuo: Xotira + Botlar bir qatorda */
(function () {
  var st = document.createElement('style');
  st.textContent = '#nvDuo{display:flex;gap:8px;margin:0 0 10px;align-items:stretch}' +
    '#nvDuo>div{margin:0!important;min-width:0;box-sizing:border-box;flex-direction:column!important;align-items:flex-start!important;justify-content:center;gap:4px!important;padding:10px 12px!important;min-height:0!important;height:auto!important;order:0!important}' +
    '#nvDuo #nvMemRow{flex:0 0 34%}#nvDuo #nvBotRow{flex:1}' +
    '#nvDuo #nvMemRow small,#nvDuo #nvMemRow>span:last-child,#nvDuo #nvBotRow .ar{display:none!important}' +
    '#nvDuo #nvMemRow>span:first-child{font-size:26px!important}' +
    '#nvDuo #nvMemRow b{font-size:15px!important}' +
    '#nvDuo #nvBotRow .st{display:flex!important;margin:0!important}' +
    '#nvDuo #nvBotRow .st>*:nth-child(n+4){display:none!important}' +
    '#nvDuo #nvBotRow .st img,#nvDuo #nvBotRow .st i{width:34px!important;height:34px!important;font-size:24px!important;margin:0 -6px 0 0!important}' +
    '#nvDuo #nvBotRow b{font-size:15px!important}#nvDuo #nvBotRow small{font-size:12px!important}';
  document.head.appendChild(st);
  function groupHomeRows() {
    var m = document.getElementById('nvMemRow'), b = document.getElementById('nvBotRow');
    if (!m || !b || document.getElementById('nvDuo') || m.parentNode !== b.parentNode) return;
    var w = document.createElement('div'); w.id = 'nvDuo';
    w.style.order = getComputedStyle(b).order || '1';
    b.parentNode.insertBefore(w, b);
    w.appendChild(m); w.appendChild(b);
    var s = b.querySelector('small'); if (s) { s.textContent = botCount() + ' ta bot'; s.__botN = 1; }
  }
  // 🤖 botlar soni — ro'yxatdan sanaladi (yopiq botlar hisobga olinmaydi)
  function botCount() {
    try { var p = window.lbPlay && window.lbPlay.snap && window.lbPlay.snap().players;
      if (p && p.length) { var n = p.filter(function (x) { return x.bot && !x.adm; }).length; if (n) return n; } } catch (e) {}
    return 10;
  }
  setInterval(function () {   // lobbi kechroq ulansa, sonni yangilaymiz
    try { var s = document.querySelector('#nvBotRow small'); if (s && s.__botN) { var t = botCount() + ' ta bot'; if (s.textContent !== t) s.textContent = t; } } catch (e) {}
  }, 4000);
  window.spGroupHomeRows = groupHomeRows;
  setInterval(groupHomeRows, 700);
})();

/* nvMini: Mini o'yinlar markazi (Xotira, Gomoku, 100 katakli, Tahlil 100) */
(function () {
  function fr(url) {
    if (/[?&]pad=1/.test(url)) { location.href = url; return; }
    var o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#161512';
    o.innerHTML = '<iframe src="' + url + '" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe><button style="position:absolute;top:8px;right:8px;z-index:2;width:40px;height:40px;border:0;border-radius:50%;background:#000a;color:#fff;font-size:20px">✕</button>';
    o.querySelector('button').onclick = function () { o.remove(); };
    document.body.appendChild(o);
  }
  function mem() {
    if (window.spMemori) window.spMemori();
    else { var sm = document.createElement('script'); sm.src = '/memori.js?v=9'; sm.onload = function () { window.spMemori(); }; document.head.appendChild(sm); }
  }
  // 🎮 yangi Mini o'yinlar markazi (mghub.js): Xotira, Ugolki, Gomoku, Go — reyting, shohsupa, raqib qidirish, chaqiruv, qoidalar
  function hub() {
    if (window.spMgHub) return window.spMgHub();
    var s = document.createElement('script'); s.src = '/mghub.js?v=3'; s.onload = function () { if (window.spMgHub) window.spMgHub(); }; document.head.appendChild(s);
  }
  function miniHomeRow() {
    var m = document.getElementById('nvMemRow');
    if (!m || m.dataset.mini) return;
    m.dataset.mini = '1';
    m.innerHTML = '<span style="font-size:26px;flex:none">🎮</span><div><b style="display:block;font-size:15px">Mini o‘yinlar</b><div style="opacity:.8;font-size:12px">Xotira · Ugolki · Gomoku · Go</div></div>';
    m.style.background = 'linear-gradient(110deg,#4c1d95,#7c3aed)';
    m.style.borderColor = '#a78bfa';
    m.onclick = hub;
  }
  window.spMiniHomeRow = miniHomeRow;
  setInterval(miniHomeRow, 700);
})();

/* nvCompact: Mini oyinlar + Botlar ixcham bir qator */
(function () {
  var st = document.createElement('style');
  st.textContent = '#nvDuo{display:flex!important;flex-direction:row!important;gap:8px!important;align-items:stretch!important;margin:0 0 8px!important}' +
    '#nvDuo #nvMemRow{flex:0 0 36%!important;min-width:0!important;margin:0!important;padding:8px 10px!important;gap:6px!important;flex-direction:column!important;align-items:flex-start!important;justify-content:center!important}' +
    '#nvDuo #nvMemRow>span:first-child{font-size:22px!important}' +
    '#nvDuo #nvMemRow b{font-size:14px!important}' +
    '#nvDuo #nvMemRow div div{display:none!important}' +
    '#nvDuo #nvBotRow{flex:1!important;min-width:0!important;margin:0!important;padding:8px 10px!important;gap:6px!important;flex-direction:column!important;align-items:flex-start!important;justify-content:center!important}' +
    '#nvDuo #nvBotRow .st img{width:22px!important;height:22px!important}' +
    '#nvDuo #nvBotRow .st i{font-size:18px!important}' +
    '#nvDuo #nvBotRow b{font-size:14px!important}' +
    '#nvDuo #nvBotRow small{font-size:11px!important}';
  document.head.appendChild(st);
})();

/* nvMiniNav: pastki menyu bosilsa Mini o'yinlar oynasi yopiladi */
document.addEventListener('click', function (e) {
  var t = e.target;
  if (t && t.closest && t.closest('#nvBar')) { var h = document.getElementById('nvMiniHub'); if (h) h.remove(); }
}, true);

/* nvStol: Stollar — bosh sahifada Botlar kartasidan keyin */
(function () {
  var st = document.createElement('style');
  st.textContent = '#nvDuo #nvMemRow{flex:0 0 27%!important}#nvDuo #nvBotRow{flex:1 1 0!important}' +
    '#nvStolRow{flex:1 1 0;min-width:0;margin:0!important;padding:8px 10px!important;border-radius:16px;background:linear-gradient(135deg,#b45309,#ea580c);border:1px solid #fbbf24;color:#fff;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:4px;box-sizing:border-box}' +
    '#nvStolRow .i{font-size:22px;line-height:1}#nvStolRow b{font-size:17px}#nvStolRow small{font-size:11px;opacity:.9}';
  document.head.appendChild(st);
  setInterval(function () {
    var d = document.getElementById('nvDuo'), b = document.getElementById('nvBotRow'); if (!d || !b) return;
    var r = document.getElementById('nvStolRow');
    if (!r) {
      r = document.createElement('div'); r.id = 'nvStolRow';
      r.innerHTML = '<b>Stollar</b><small id="nvStolN">tanga tikib</small>';
      r.onclick = function () { if (window.lbTables) window.lbTables(); };
      b.parentNode.insertBefore(r, b.nextSibling);
    } else if (r.previousSibling !== b) b.parentNode.insertBefore(r, b.nextSibling);
    var n = window.lbTblCount ? window.lbTblCount() : 0, el = document.getElementById('nvStolN');
    if (el) { var t = n ? '🟢 ' + n + ' ta ochiq' : 'tanga tikib'; if (el.textContent !== t) el.textContent = t; }
  }, 800);
})();

/* nvLayout2: Stollar yashirin, kartalar to'liq kenglikda, banner to'liq kenglikda */
(function () {
  var st = document.createElement('style');
  st.textContent =
    '#nvStolRow{display:none!important}' +
    '#nvDuo{width:100%!important;box-sizing:border-box!important}' +
    '#nvDuo #nvMemRow{flex:1 1 0!important}#nvDuo #nvBotRow{flex:1 1 0!important}' +
    '#nvKK{width:100%!important;box-sizing:border-box!important}';
  document.head.appendChild(st);
})();

/* nvPromoSmall: ixcham aksiya banneri */
(function () {
  var st = document.createElement('style');
  st.textContent =
    '#nvKK{padding:7px 10px!important;gap:8px!important;margin:0 0 8px!important;border-radius:14px!important}' +
    '#nvKK small{display:none!important}' +
    '#nvKK .kf{font-size:26px!important;animation:none!important}' +
    '#nvKK b{font-size:14px!important;margin:0!important}' +
    '#nvKK p{font-size:11px!important;line-height:1.25!important}' +
    '#nvKK .go{padding:6px 10px!important;font-size:12px!important}';
  document.head.appendChild(st);
})();

/* nvTabNum: raqamlar bir xil kenglikda (taymer tebranmasin) */
(function () {
  var st = document.createElement('style');
  st.textContent = '*{font-variant-numeric:tabular-nums}';
  document.head.appendChild(st);
})();
