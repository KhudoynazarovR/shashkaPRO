'use strict';
// bazapoz.js — «Tahlil» taxtasidagi partiyalar bazasi: holat bo'yicha yurishlar, natijalar va partiyalar; «Partiyalar bazasi» oynasi ham shu yerdan.
// Hisob alohida past ustuvorli jarayonda (bazaindeks.js): sayt xotirasi va o'yinlarga tegmaydi. Yiqilsa — keyingi so'rovda qayta ishga tushadi. O'chirish: BAZA_OFF=1
//   POST /api/baza/pos {board, side, src: us|sp|dv}   POST /api/baza/royxat {…, sort: new|old|w|d|l, off}   GET /api/baza/ochish?id=   GET /api/baza/list, /api/baza/game (bazaserver.js)
const path = require('path'), os = require('os'), { fork } = require('child_process');
const T = { ms: 15000, arch: 6 * 36e5, boot: 60e3 };
let ch = null, seq = 0, last = 0; const W = new Map();
const off = () => process.env.BAZA_OFF === '1';
function child() {
  if (ch) return ch; if (Date.now() - last < 5000) return null; last = Date.now();
  const arch = process.env.ARCHIVE_DIR || path.join(path.dirname(process.env.DB_FILE || path.join(__dirname, 'data', 'players.json')), 'gamearchive');
  const c = ch = fork(path.join(__dirname, 'bazaindeks.js'), [], { execArgv: ['--max-old-space-size=900'], env: { ...process.env, BAZA_ARCHIVE: arch, BAZA_DIR: process.env.BAZA_DIR || path.join(path.dirname(arch), 'baza') } });
  try { os.setPriority(c.pid, 10); } catch (e) {}
  c.on('message', m => { const w = W.get(m.id); if (w) { W.delete(m.id); clearTimeout(w.t); w.ok(m.r); } });
  c.on('error', () => {}); c.on('exit', k => { if (ch === c) ch = null; for (const [i, w] of W) { clearTimeout(w.t); w.ok({ error: 'baza yangilanmoqda' }); W.delete(i); } if (k) console.log('[baza] jarayon to‘xtadi:', k); });
  if (c.unref) { c.unref(); if (c.channel && c.channel.unref) c.channel.unref(); } return c;
}
function ask(q) {
  return new Promise(ok => {
    const c = off() ? null : child(); if (!c) return ok({ error: 'baza yangilanmoqda' }); if (W.size > 200) return ok({ error: 'busy' });
    const id0 = ++seq, t = setTimeout(() => { W.delete(id0); ok({ building: 1, rows: [], games: [], error: 'baza yig‘ilmoqda' }); }, T.ms); W.set(id0, { ok, t }); try { c.send({ ...q, id0 }); } catch (e) { clearTimeout(t); W.delete(id0); ok({ error: 'baza yangilanmoqda' }); }
  });
}
const okB = b => Array.isArray(b) && b.length === 64 && b.every(v => Number.isInteger(v) && v >= -2 && v <= 2);
function handle(req, res, url, h) {
  const p = url.pathname; if (!p.startsWith('/api/baza/')) return false;
  if (!h.auth(req)) { h.send(res, 401, { error: 'auth' }); return true; }
  if (p === '/api/baza/royxat' && req.method === 'POST') {   // shu holat uchragan partiyalar: 30 tadan, oxirigacha
    h.readBody(req, 4000, body => {
      let j = {}; try { j = JSON.parse(body) || {}; } catch (e) {}
      if (!okB(j.board) || !['us', 'sp', 'dv'].includes(j.src)) return h.send(res, 400, { error: 'bad' });
      ask({ op: 'list', src: j.src, b: j.board, s: j.side === -1 ? -1 : 1, sort: String(j.sort || 'new'), off: Number(j.off) || 0 }).then(r => h.send(res, 200, r));
    });
    return true;
  }
  if (p === '/api/baza/pos' && req.method === 'POST') {
    h.readBody(req, 4000, body => {
      let j = {}; try { j = JSON.parse(body) || {}; } catch (e) {}
      if (!okB(j.board) || !['us', 'sp', 'dv'].includes(j.src)) return h.send(res, 400, { error: 'bad' });
      const s = j.side === -1 ? -1 : 1;
      ask({ op: 'pos', src: j.src, b: j.board, s }).then(r => {
        if (r.rows) { let I = null; try { I = require('./posdb').opIdx(); } catch (e) {} r = { ...r, rows: r.rows.map(x => { const o = I && I.get(x.b.join('') + (-s)); return o ? { ...x, op: o.uz } : x; }) }; try { const o = require('./posdb').opOf((Array.isArray(j.hk) ? j.hk.slice(-60).filter(x => typeof x === 'string' && x.length < 200) : []).concat([j.board.join('') + s])); if (o) r.op = o; } catch (e) {} }
        h.send(res, 200, r);
      });
    });
    return true;
  }
  if (p === '/api/baza/ochish') { const id = url.searchParams.get('id') || ''; if (!/^d?\d{1,7}$/.test(id)) { h.send(res, 400, { error: 'id' }); return true; } ask({ op: 'game', id }).then(r => h.send(res, r.error ? 404 : 200, r)); return true; }
  if (p === '/api/baza/list' || p === '/api/baza/game') { ask({ op: 'http', url: p + url.search }).then(r => r.c ? h.send(res, r.c, r.x) : h.send(res, 503, { error: r.error })); return true; }
  return false;
}
function boot() { if (off()) return; setTimeout(child, T.boot).unref(); setInterval(() => ask({ op: 'arch' }), T.arch).unref(); }
module.exports = { handle, ask, boot, stop: () => { if (ch) ch.kill(); } };
