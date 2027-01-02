/* tform.js — ➕ turnir yaratish formasiga qo'shimchalar:
   ⏱ lidraughts kabi vaqt (boshlang'ich daqiqa + har yurishga soniya, toifa avtomatik), 🏳️ bayroqli (faqat arena), 📝 tavsif,
   🛡 admin uchun: 📣 kanal va o'yinchilarga e'lon, 🔁 doimiy turnir (hafta kunlari) va doimiy turnirlar ro'yxati. */
;(function () {
  if (window.__tform) return; window.__tform = 1;
  function g(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var DN = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'], ORD = [1, 2, 3, 4, 5, 6, 0], days = [6];
  var st = document.createElement('style');
  st.textContent = '#tfX{margin-top:8px}#tfX textarea{width:100%;box-sizing:border-box;min-height:58px;border-radius:12px;border:1px solid #3a33a0;background:#16124a;color:#fff;padding:9px;font-size:14px;font-family:inherit}' +
    '#tfAdm{margin-top:10px;padding:10px;border-radius:14px;border:1px dashed #6d5cf0;background:rgba(109,92,240,.08)}#tfAdm>b{display:block;font-size:12px;letter-spacing:.5px;color:#a9a4d8;margin-bottom:6px}' +
    '#tfAdm label{display:flex;align-items:center;gap:8px;padding:5px 0;font-size:14px}.tfDays{display:flex;gap:5px;flex-wrap:wrap;margin:6px 0}.tfDays button{border:1px solid #3a33a0!important;background:#16124a!important;color:#d6d3f5!important;border-radius:10px!important;padding:8px 10px!important;font-weight:700;min-width:40px;margin:0!important}.tfDays button.on{background:#3fa34d!important;border-color:#3fa34d!important;color:#fff!important}' +
    '.tfQ{display:flex;gap:5px;flex-wrap:wrap}.tfQ button{border:0!important;background:rgba(255,255,255,.1)!important;color:#e6e3ff!important;border-radius:9px!important;padding:6px 9px!important;font-size:12.5px!important;margin:0!important}' +
    '#tfRecL .r{display:flex;align-items:center;gap:6px;padding:8px 0;border-top:1px solid rgba(255,255,255,.08);font-size:13px}#tfRecL .r:first-child{border-top:0}#tfRecL .r div{flex:1;min-width:0}#tfRecL .r small{display:block;opacity:.65}#tfRecL button{border:0!important;border-radius:9px!important;padding:6px 8px!important;background:#2a2470!important;color:#fff!important;font-size:13px!important;margin:0!important}';
  document.head.appendChild(st);
  function cat(b, i) { var e = parseFloat(b) * 60 + (parseFloat(i) || 0) * 40; return e < 180 ? '🚀 Bullet' : e < 480 ? '⚡ Blits' : '⏱ Rapid'; }
  function frac(b) { return ({ '0.25': '¼', '0.5': '½', '0.75': '¾', '1.5': '1½' })[b] || b; }
  function swissTime(tc){const m=/^(\d{1,3}(?:\.\d{1,2})?)\+(\d{1,2})$/.exec(String(tc||''));if(!m)return false;const a=+m[1],b=+m[2];return b<=60&&((a===0&&b>0)||(a>=.25&&a<=180&&Number.isInteger(a*60)));}
  window.__tfTc = function () { var custom=g('tfSwissTime'),b=g('lbTtb'),i=g('lbTti');if(custom&&g('lbTk')?.value==='swiss'){b=g('tfSwissBase');i=g('tfSwissInc');}return b&&i?b.value+'+'+i.value:(g('lbTtc')||{}).value;};
  window.__tfTimeOK=function(){return g('lbTk')?.value!=='swiss'||swissTime(window.__tfTc());};
  window.__tfx = function () {
    var o = { flag: !!(g('lbTflag') && g('lbTflag').value === '1' && g('lbTk') && g('lbTk').value === 'arena'), desc: (g('tfDesc') || {}).value || '' };
    o.game = (g('tfGame') && g('tfGame').dataset.game) || 'sh';
    if (['mm','go','gomoku'].includes(o.game)) o.berserk = false;
    if(g('lbTk')&&g('lbTk').value==='swiss'){o.fire=!!(g('tfFire')&&g('tfFire').checked);if(window.__tfTc()==='1+1')o.berserk=false;}
    if (window.__isAdmin) {
      if (g('tfRec') && g('tfRec').checked) { o.rec = true; o.recDays = days.slice(); }
    }
    if (g('lbTk') && g('lbTk').value === 'mix') o.mix = MIX.slice();
    if (g('lbTk') && g('lbTk').value === 'mixArena') {
      o.duration = Number((g('tfMixMinutes') || {}).value);
      o.game = 'sh';
    }
    return o;
  };
  // 🔀 Miks turnir (admin): har tur — boshqa o'yin. Tanlash tartibi = turlar tartibi
  var MG = [['mm', '🧠', 'Xotira', '⚡2 daq'], ['sh', '⚫', 'Shashka', '3+2'], ['ug', '🏁', 'Ugolki', '3+2'], ['go', '⚪', 'Go 9×9', '5+3'], ['gomoku', '⭕', 'Gomoku', '3+2']];   // ♟ Shaxmat, 🔄 Poddavki olib tashlangan
  var MIX = ['mm', 'sh', 'ug', 'gomoku', 'go'], wasMix = false;
  function mixUi(on) {
    var k = g('lbTk'); if (!k) return; var adminForm=!!(window.__lb&&window.__lb.S&&window.__lb.S.me&&window.__lb.S.me.adm&&window.__tlAdminForm); if(!adminForm){['mix','mixArena'].forEach(function(v){var o=k.querySelector('option[value="'+v+'"]');if(o){if(k.value===v)k.value='swiss';o.remove();}});on=false;}
    if (adminForm && !k.querySelector('option[value="mix"]')) { var op = document.createElement('option'); op.value = 'mix'; op.textContent = '🔀 Miks'; k.appendChild(op); }
    if (adminForm && !k.querySelector('option[value="mixArena"]')) {
      var option = document.createElement('option');
      option.value = 'mixArena'; option.textContent = '🔀 Miks Arena';
      k.appendChild(option);
    }
    var arena = k.value === 'mixArena', field = g('tfMixDuration');
    if (arena && !field) {
      field = document.createElement('label'); field.id = 'tfMixDuration';
      field.innerHTML = 'Davomiylik (daqiqa) <input id="tfMixMinutes" type="number" inputmode="numeric" min="1" step="1" value="40"><small>Xotira → Shashka → Ugolki → Gomoku → Go 9×9. Har biriga vaqtning beshdan biri.</small>';
      var anchorRow = k.closest('.row') || k;
      anchorRow.parentNode.insertBefore(field, anchorRow.nextSibling);
    }
    if (field) field.style.display = arena ? 'block' : 'none';
    if (arena && g('lbTinfo')) g('lbTinfo').textContent = 'O‘yin tugashi bilan bo‘sh raqib avtomatik beriladi. Har bir natija hisoblanadi.';
    var hideRow = function (id, h) { var el = g(id); if (!el) return; var r = el.closest('.row') || el; if (h) { if (r.style.display !== 'none') { r.__mxPrev = r.style.display; r.style.display = 'none'; } } else if (r.__mxPrev !== undefined) { r.style.display = r.__mxPrev; delete r.__mxPrev; } };
    var hideSel = function (id, h) { var el = g(id); if (!el) return; if (h) { if (el.style.display !== 'none') { el.__mxPrev = el.style.display; el.style.display = 'none'; } } else if (el.__mxPrev !== undefined) { el.style.display = el.__mxPrev; delete el.__mxPrev; } };
    if (on || wasMix) {
      hideRow('lbTtb', on); hideRow('lbTti', on); hideSel('lbTtcI', on); hideSel('lbTp', on); hideSel('lbTr', on);
      if (on) { var sw = g('lbSw'); if (sw && sw.style.display === 'none') sw.style.display = ''; var I = g('lbTinfo'); var tx = '🔀 Miks: shveytsar tizimi, har turda boshqa o‘yin (tanlagan tartibingizda). G‘alaba 1, durang ½. Kelmagan — 2 daqiqada mag‘lubiyat.'; if (I && I.textContent !== tx) I.textContent = tx; }
      else { var sw2 = g('lbSw'); if (sw2 && k.value !== 'swiss') sw2.style.display = 'none'; }
    }
    wasMix = on;
    var box = g('tfMix');
    if (!on) { if (box) box.style.display = 'none'; return; }
    if (!box) {
      box = document.createElement('div'); box.id = 'tfMix'; box.className = 'tlCh';
      var anchor = g('tlFC') || g('lbTinfo'); if (!anchor) return;
      anchor.parentNode.insertBefore(box, anchor.nextSibling);
      box.onclick = function (e) {
        var b = e.target.closest('button[data-g]'); if (!b) return; e.preventDefault();
        var v = b.getAttribute('data-g'), i = MIX.indexOf(v); if (i >= 0) MIX.splice(i, 1); else if (MIX.length < 9) MIX.push(v);
        box.__s = ''; mixUi(true);
      };
    }
    box.style.display = '';
    var sg = MIX.join();
    if (box.__s !== sg) {
      box.__s = sg;
      box.innerHTML = '<small>🔀 O‘yinlar (bosish tartibida = turlar tartibi)</small><div>' + MG.map(function (x) { var i = MIX.indexOf(x[0]); return '<button type="button" data-g="' + x[0] + '"' + (i >= 0 ? ' class="on"' : '') + '>' + (i >= 0 ? '<b>' + (i + 1) + '.</b> ' : '') + x[1] + ' ' + x[2] + ' <small style="opacity:.7">' + x[3] + '</small></button>'; }).join('') + '</div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:6px">' + (MIX.length ? MIX.length + ' tur: ' + MIX.map(function (v) { var x = MG.filter(function (y) { return y[0] === v; })[0]; return x[1] + ' ' + x[2]; }).join(' → ') : '⚠️ Kamida 2 ta o‘yin tanlang') + '</div>';
    }
  }
  function tick() {
    var f = g('lbTform'); if (!f) return;
    if (window.__isAdmin && !g('tfGame')) {
      var sel = g('lbTk'), anchor = sel && sel.closest('.row');
      if (anchor && anchor.parentNode) {
        var games = document.createElement('div'); games.id = 'tfGame'; games.className = 'tlCh';
        games.innerHTML = '<small>O‘YIN TURI</small><div>' + ['sh','chk','ug','mm','go','gomoku'].map(function(v) {
          var x = v === 'chk' ? ['chk', '', 'Checkers'] : MG.find(function(y){return y[0] === v;});
          return '<button type="button" data-game="'+v+'" '+(v === 'sh' ? 'class="on"' : '')+'>'+x[1]+' '+x[2]+'</button>';
        }).join('') + '</div><small style="opacity:.65">Shashka va Checkers — Arena, Swiss; qolganlari Arena sinovi; Berserk hozircha Shashkada</small>';
        games.dataset.game = 'sh';
        games.onclick = function(e) {
          var b = e.target.closest('button[data-game]'); if (!b) return;
          var tp = g('lbTp'), chk = b.dataset.game === 'chk';   // Checkers — shashka zali, pozitsiya turi 'chk' (Arena ham, Swiss ham)
          if (tp && (chk || tp.value === 'chk')) { tp.value = chk ? 'chk' : 'std'; tp.dispatchEvent(new Event('change', {bubbles:true})); }
          games.dataset.game = chk ? 'sh' : b.dataset.game;
          games.querySelectorAll('button').forEach(function(x){ x.classList.toggle('on', x === b); });
          if (!chk && b.dataset.game !== 'sh' && sel.value !== 'arena') {
            sel.value = 'arena'; sel.dispatchEvent(new Event('change', {bubbles:true}));
          }
        };
        anchor.parentNode.insertBefore(games, anchor);
      }
    }
    var gameBox = g('tfGame'), kind = g('lbTk');
    if (gameBox && gameBox.dataset.game === 'sh' && g('lbTp')) { var ck = g('lbTp').value === 'chk'; gameBox.querySelectorAll('button').forEach(function (b) { var v = b.dataset.game; if (v === 'chk' || v === 'sh') b.classList.toggle('on', (v === 'chk') === ck); }); }
    var bz = g('lbTbz');
    if(bz&&kind){var row=g('tfFireRow');if(!row){row=document.createElement('label');row.id='tfFireRow';row.innerHTML='<input type="checkbox" id="tfFire"> 🔥 Olovli o‘yin (ketma-ket 2 g‘alabadan keyin g‘alaba ×2)';var br=g('lbTbzr');if(br)br.parentNode.insertBefore(row,br.nextSibling);}row.style.display=kind.value==='swiss'?'':'none';if(window.__tfTc()==='1+1'&&kind.value==='swiss'){bz.checked=false;}}
    if (bz && gameBox) {
      var hideBz = ['mm','go','gomoku'].includes(gameBox.dataset.game);
      var bzLabel = bz.closest('label') || document.querySelector('label[for="lbTbz"]');
      if (bzLabel) bzLabel.hidden = hideBz;
      bz.hidden = hideBz;
      if (hideBz) bz.checked = false;
    }
    if (gameBox && gameBox.dataset.game !== 'sh' && kind && kind.value !== 'master' && kind.value !== 'mixArena' && kind.value !== 'arena') { kind.value = 'arena'; kind.dispatchEvent(new Event('change', {bubbles:true})); }
    try { mixUi(!!(g('lbTk') && g('lbTk').value === 'mix')); } catch (e) {}
    // vaqt natijasi va toifa
    var tb = g('lbTtb'), ti = g('lbTti'), inf = g('lbTtcI');
    if (tb && ti && inf) { var tc=window.__tfTc().split('+'),t=window.__tfTimeOK()?frac(tc[0])+'+'+tc[1]+' · '+cat(tc[0],tc[1]):'Vaqt noto‘g‘ri'; if (inf.__t !== t) { inf.__t = t; inf.textContent = '→ ' + t; } }
    // bayroq faqat arena uchun
    var fr = g('lbTflagr'), k = g('lbTk'); if (fr && k) { var on = k.value === 'arena' && !!window.__isAdmin; if (!on && g('lbTflag').value === '1') g('lbTflag').value = '0'; if ((fr.style.display !== 'none') !== on) fr.style.display = on ? '' : 'none'; }
    // bayroqli: mukofot taqsimoti matni (60% g'olib viloyat top-5, 40% individual 50/30/20)
    var pc = g('lbTpzc'), fl = g('lbTflag'), pz = g('lbTpz');
    if (pc && fl && pz && fl.value === '1' && k && k.value === 'arena') { var v = Math.floor(Number(pz.value) || 0), tp = v - Math.floor(v * 0.6); var tx = '🏳️ ' + Math.floor(v * 0.6) + ' — g‘olib viloyatning eng yaxshi 5 o‘yinchisiga (ochkosiga qarab) · 🥇 ' + Math.floor(tp * 0.5) + ' · 🥈 ' + Math.floor(tp * 0.3) + ' · 🥉 ' + Math.floor(tp * 0.2); if (pc.textContent !== tx) pc.textContent = tx; }
    if (g('tfX')) { if (window.__isAdmin && !g('tfAdm')) g('tfX').remove(); else return; }
    var x = document.createElement('div'); x.id = 'tfX';
    var h = '<div class="muted" style="font-size:12px;margin-bottom:4px">📝 Tavsif (ixtiyoriy) — turnir kartasida va e’londa chiqadi</div><textarea id="tfDesc" maxlength="500" placeholder="Turnir haqida ma’lumot, ishtirok shartlari va mukofotlar..."></textarea>';
    if (window.__isAdmin) {
      h += '<div id="tfAdm"><b>🛡 ADMIN</b>' +
        '<div class="tfQ" id="tfQ"><button type="button" data-q="kubok">🏳️ Shanba kubogi</button><button type="button" data-q="blits">⚡ Kechki blits</button><button type="button" data-q="bullet">🚀 Bullet soati</button><button type="button" data-q="mix">🔀 Shanba Miksi</button></div>' +
        '<label><input type="checkbox" id="tfRec"> 🔁 Doimiy turnir — har hafta takrorlanadi</label>' +
        '<div id="tfRecD" style="display:none"><div class="tfDays">' + ORD.map(function (d) { return '<button type="button" data-d="' + d + '">' + DN[d] + '</button>'; }).join('') + '</div>' +
        '<div class="tfQ"><button type="button" data-p="all">Har kuni</button><button type="button" data-p="work">Ish kunlari</button><button type="button" data-p="wk">Dam olish kunlari</button></div>' +
        '<div class="muted" style="font-size:12px;margin-top:6px">🕗 Soati «📅 Aniq sana va vaqt» dan olinadi. Eng yaqin turnir darhol yaratiladi va e’lon qilinadi; keyingisi — oldingisi boshlangach. Nomiga #1, #2… qo‘shiladi. Kanalga 3 soat va 15 daqiqa oldin eslatma ketadi.</div></div>' +
        '<div style="margin-top:8px;font-size:13px;font-weight:700">🔁 Doimiy turnirlar</div><div id="tfRecL" style="font-size:13px;opacity:.85">Yuklanmoqda…</div></div>';
    }
    x.innerHTML = h;
    var info = g('lbTinfo'); (info && info.parentNode ? info.parentNode : f).insertBefore(x, info || null);
    if (!window.__isAdmin) return;
    var rc = g('tfRec'), rd = g('tfRecD');
    function drawDays() { [].forEach.call(rd.querySelectorAll('[data-d]'), function (b) { b.classList.toggle('on', days.indexOf(+b.getAttribute('data-d')) >= 0); }); }
    rc.onchange = function () { rd.style.display = rc.checked ? '' : 'none'; var cb = g('lbTCreate'); if (cb) cb.textContent = rc.checked ? '🔁 Saqlash' : '➕ Ochish'; };
    rd.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-d')) { var d = +b.getAttribute('data-d'), i = days.indexOf(d); if (i >= 0) days.splice(i, 1); else days.push(d); }
      var p = b.getAttribute('data-p'); if (p) days = p === 'all' ? [0, 1, 2, 3, 4, 5, 6] : p === 'work' ? [1, 2, 3, 4, 5] : [6, 0];
      drawDays();
    };
    drawDays();
    // ⚡ tezkor andozalar
    g('tfQ').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var Q = { kubok: { n: '🏳️ Viloyatlar kubogi', k: 'arena', tb: '2', ti: '2', dur: '80', p: 'idf', fl: '1', pz: 2000 }, blits: { n: '⚡ Kechki blits', k: 'arena', tb: '3', ti: '2', dur: '60', p: 'std', fl: '0', pz: 500 }, bullet: { n: '🚀 Bullet soati', k: 'arena', tb: '1', ti: '1', dur: '30', p: 'std', fl: '0', pz: 300 }, mix: { n: '🔀 Shanba Miksi', k: 'mix', tb: '3', ti: '2', dur: '60', p: 'std', fl: '0', pz: 1500 } }[b.getAttribute('data-q')];
      if (!Q) return;
      var set = function (id, v) { var el = g(id); if (!el) return; el.value = v; try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) {} };
      set('lbTn', Q.n); set('lbTk', Q.k); set('lbTtb', Q.tb); set('lbTti', Q.ti); set('lbTdur', Q.dur); set('lbTp', Q.p); set('lbTflag', Q.fl); set('lbTpz', String(Q.pz));
      if (b.getAttribute('data-q') === 'mix') { MIX = ['mm', 'sh', 'ug', 'gomoku', 'go']; set('lbTiv', '60'); }
      if (b.getAttribute('data-q') === 'kubok') { rc.checked = true; days = [6]; rc.onchange(); drawDays(); var bz = g('lbTbz'); if (bz) bz.checked = false; }
    };
    if (window.lbSend) window.lbSend({ type: 'lbRecList' });
  }
  window.tfRec = function (L) {
    var el = g('tfRecL'); if (!el) return;
    if (!L.length) { el.innerHTML = '<span style="opacity:.6">Hali yo‘q.</span>'; return; }
    el.innerHTML = L.map(function (r) {
      var nx = r.next ? new Date(r.next) : null, hm = String(r.hh).padStart(2, '0') + ':' + String(r.mm).padStart(2, '0');
      var nxt = nx ? (nx.getDate() + '.' + String(nx.getMonth() + 1).padStart(2, '0') + ' ' + hm) : '—';
      var skipped = r.skip && nx && new Date(r.next + 5 * 3600e3).toISOString().slice(0, 10) === r.skip;
      return '<div class="r"><div><b>' + esc(r.name) + '</b><small>' + r.days.map(function (d) { return DN[d]; }).join(', ') + ' ' + hm + ' · ' + esc(r.tc) + (r.pair ? ' · Juftlik' + (r.game === 'ug' ? ', Ugolki' : '') : '') + (r.flag ? ' · 🏳️' : '') + (r.prize ? ' · 💰 ' + r.prize : '') + ' · o‘tkazildi: ' + r.n + '<br>' +
        (r.pause ? '⏸ To‘xtatilgan' : skipped ? '⏭ Keyingisi o‘tkazib yuboriladi (' + nxt + ')' : 'Keyingisi: ' + nxt) + '</small></div>' +
        '<button data-a="pause" data-i="' + r.id + '">' + (r.pause ? '▶' : '⏸') + '</button><button data-a="skip" data-i="' + r.id + '">⏭</button><button data-a="del" data-i="' + r.id + '">🗑</button></div>';
    }).join('');
    el.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'del' && !confirm('Doimiy turnir o‘chirilsinmi? (yaratilgan turnirlar qoladi)')) return;
      if (window.lbSend) window.lbSend({ type: 'lbRecAct', id: b.getAttribute('data-i'), act: a });
    };
  };
  window.__tfRefresh = tick;
  setInterval(function () { try { tick(); } catch (e) {} }, 700);
})();
