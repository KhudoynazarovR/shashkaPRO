/* gchat.js — 💬 mini o'yinlar chati (Ugolki, Shaxmat, Go, Gomoku, Poddavki, Tosh-qaychi-qog'oz).
   O'ng pastda 💬 tugmasi (o'qilmaganlar soni bilan) → pastdan oyna: xabarlar, tezkor iboralar va yozish joyi.
   O'yin sahifasidan tashqarida turadi (sahifa qayta chizilsa ham yozilgan matn yo'qolmaydi).
   API: GCHAT.init(sendFn) · GCHAT.set(list, myName) · GCHAT.show(true|false) */
(function (root) {
  var sendFn = null, delFn = null, adm = false, list = [], seen = 0, open = false, me = '', shown = false, btn, box, ls, inp, bd;
  var QUICK = ['👋 Salom!', '👍 Zo‘r!', '🍀 Omad!', '🤝 Yaxshi o‘yin!', '😅 Voy!', '🔥', '⏳ Tezroq!', '🔁 Yana?'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function css() {
    var st = document.createElement('style');
    st.textContent = '#gcB{position:fixed;right:14px;bottom:calc(16px + env(safe-area-inset-bottom,0px));width:52px;height:52px;border-radius:50%;border:0;background:#3fa34d;color:#fff;font-size:24px;box-shadow:0 6px 16px rgba(0,0,0,.45);z-index:60;display:none}' +
      '#gcB i{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:10px;background:#e11d48;font-style:normal;font-size:12px;font-weight:800;display:none;align-items:center;justify-content:center;padding:0 5px}' +
      '#gcX{position:fixed;inset:0;z-index:70;display:none;background:rgba(10,6,3,.45);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}#gcX .p{position:absolute;top:0;bottom:0;left:0;width:min(82vw,380px);box-sizing:border-box;background:#262421;border-right:1px solid rgba(255,255,255,.1);box-shadow:10px 0 30px rgba(0,0,0,.5);color:#f3ebe0;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px calc(env(safe-area-inset-bottom,0px) + 10px);display:flex;flex-direction:column;gap:8px}' +
      '#gcX .h{display:flex;align-items:center;justify-content:space-between}#gcX .h b{display:flex;align-items:center;gap:8px;font:800 20px system-ui,sans-serif}#gcX .h b svg{width:24px;height:24px}#gcX .h button{width:36px;height:36px;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:#fff;font-size:17px}' +
      '#gcL{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:6px;background:rgba(0,0,0,.28);border-radius:12px;padding:8px 10px}#gcL .m{max-width:82%;padding:7px 10px;border-radius:12px;background:rgba(255,255,255,.08);font-size:14px;line-height:1.35;word-wrap:break-word;align-self:flex-start}#gcL .m.me{align-self:flex-end;background:#4f7a2c}#gcL .m b{display:block;font-size:11.5px;opacity:.7;margin-bottom:1px}#gcL .e{opacity:.6;text-align:center;font-size:13px;margin:auto}' +
      '#gcQ{display:flex;flex-wrap:wrap;gap:6px;padding:2px 0;scrollbar-width:none}#gcQ button{flex:none;border:1px solid rgba(255,255,255,.12);border-radius:99px;padding:8px 12px;background:rgba(255,255,255,.1);color:#fff;font:600 14px system-ui,sans-serif}' +
      '#gcF{display:flex;gap:6px;align-items:center}#gcF input{flex:1;min-width:0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(0,0,0,.3);color:#fff;font-size:16px;outline:none}#gcF button{flex:none;border:0;border-radius:10px;padding:10px 14px;background:#81b64c;color:#fff;font-size:16px}';
    document.head.appendChild(st);
  }
  function build() {
    css();
    btn = document.createElement('button'); btn.id = 'gcB'; btn.innerHTML = '💬<i></i>'; document.body.appendChild(btn);
    box = document.createElement('div'); box.id = 'gcX';
    box.innerHTML = '<div class="p"><div class="h"><b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/></svg>Chat</b><button type="button" id="gcC">✕</button></div><div id="gcL"></div><div id="gcQ">' + QUICK.map(function (q) { return '<button type="button">' + esc(q) + '</button>'; }).join('') + '</div><form id="gcF"><input id="gcI" maxlength="120" placeholder="Xabar yozing…" autocomplete="off"><button>➤</button></form></div>';
    document.body.appendChild(box);
    ls = box.querySelector('#gcL'); inp = box.querySelector('#gcI'); bd = btn.querySelector('i');
    btn.onclick = function () { setOpen(true); };
    ls.onclick = function (e) { var d = e.target.closest && e.target.closest('[data-del]'); if (d && delFn) delFn(Number(d.getAttribute('data-del'))); };
    box.querySelector('#gcC').onclick = function () { setOpen(false); };
    box.onclick = function (e) { if (e.target === box) setOpen(false); };
    box.querySelector('#gcQ').onclick = function (e) { var b = e.target.closest('button'); if (b) say(b.textContent); };
    box.querySelector('#gcF').onsubmit = function (e) { e.preventDefault(); say(inp.value); inp.value = ''; };
  }
  function say(t) { t = String(t || '').trim(); if (!t || !sendFn) return; sendFn(t.slice(0, 120)); }
  function setOpen(v) { open = v; box.style.display = v ? 'block' : 'none'; if (v) { seen = lastId(); draw(); setTimeout(function () { ls.scrollTop = ls.scrollHeight; }, 30); } badge(); }
  function lastId() { return list.length ? list[list.length - 1].i || 0 : 0; }
  function badge() { var n = list.filter(function (m) { return (m.i || 0) > seen && m.name !== me; }).length; bd.textContent = n > 9 ? '9+' : n; bd.style.display = n && !open ? 'flex' : 'none'; if (root.GCHAT && root.GCHAT.onBadge) try { root.GCHAT.onBadge(open ? 0 : n); } catch (e) {} }
  function draw() {
    ls.innerHTML = list.length ? list.map(function (m) { var mine = m.name === me; return '<div class="m' + (mine ? ' me' : '') + '">' + (mine ? '' : '<b>' + esc(m.name) + '</b>') + esc(m.text) + (adm && delFn && m.i ? ' <u data-del="' + m.i + '" style="text-decoration:none;cursor:pointer;opacity:.7">🗑</u>' : '') + '</div>'; }).join('') : '<div class="e">Hali xabar yo‘q — salom bering 👋</div>';
    ls.scrollTop = ls.scrollHeight;
  }
  root.GCHAT = {
    init: function (fn, del) { if (!btn) build(); sendFn = fn; delFn = del || null; },
    open: function () { if (btn) setOpen(true); },   // o'z tugmasi bo'lgan sahifalar uchun (masalan, Xotira pastki paneli); onBadge(n) — o'qilmaganlar soni
    show: function (v) { if (!btn) return; shown = !!v; btn.style.display = v ? 'block' : 'none'; document.body.style.paddingBottom = v ? 'calc(80px + env(safe-area-inset-bottom,0px))' : ''; if (!v) setOpen(false); },
    set: function (arr, myName, isAdm) {
      if (!btn) return; arr = arr || []; me = myName || me; adm = !!isAdm;
      var prev = lastId(); list = arr;
      var fresh = lastId() > prev && arr[arr.length - 1].name !== me;
      if (open) { seen = lastId(); draw(); }
      badge();
      if (fresh && !open && shown) { try { window.GSND && GSND.play('tick'); } catch (e) {} }
    }
  };
})(this);
