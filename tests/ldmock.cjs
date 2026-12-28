'use strict';
// Soxta Lidraughts: Bot API ning match uchun kerakli qismi. Raqib tasodifiy yuradi.
const http = require('node:http'), R = require('../kkrules.js');
const two = n => String(n).padStart(2, '0'), loc = i => (i >> 3) * 4 + ((i & 7) >> 1) + 1, sqA = s => (8 - s[1]) * 8 + s.charCodeAt(0) - 97, un = n => { const r = (n - 1) >> 2; return r * 8 + 2 * ((n - 1) % 4) + (r % 2 ? 0 : 1); };
module.exports = function mock(o) {
  const S = { log: [], games: {}, ev: null, chal: [], n: 0, maxPlies: o.maxPlies || 40, delay: o.delay || 15, online: true, decline: false, ignore: false };
  const start = () => Array.from({ length: 64 }, (_, i) => ((i >> 3) + (i & 7)) % 2 ? (i < 24 ? -1 : i >= 40 ? 1 : 0) : 0);
  const emit = x => S.ev && S.ev.write(JSON.stringify(x) + '\n');
  const state = g => ({ type: 'gameState', moves: g.moves.join(' '), wtime: 3000, btime: 3000, winc: g.inc, binc: g.inc, status: g.status, winner: g.winner });
  const push = g => { if (S.jim > 0 && g.s === g.me && g.plies > 5) { S.jim--; S.log2 = (S.log2 || 0) + 1; return; } return g.st && g.st.write(JSON.stringify(state(g)) + '\n'); };
  function end(g, status, winner) { g.status = status; g.winner = winner; g.end = Date.now(); if (!S.silent) push(g); if (g.st) g.st.end(); if (g.micro) setTimeout(() => open({ ...g.o, micro: false, color: g.me > 0 ? 'black' : 'white' }), 300); }
  function check(g) { if (!R.moves(g.b, g.s).length) return end(g, 'mate', g.s > 0 ? 'black' : 'white'), true; if (++g.plies >= S.maxPlies) return end(g, 'draw'), true; return false; }
  function foe(g) {
    if (g.status !== 'started' || g.s === g.me || S.mute) return; const L = R.moves(g.b, g.s), m = L[Math.floor(Math.random() * L.length)], P = [m.from, ...m.path];
    g.num.push(loc(P[0]) + (m.caps.length ? 'x' : '-') + loc(P[P.length - 1]));
    if (m.caps.length > 1) { g.moves.push(P.map(x => two(loc(x))).join('')); for (let i = 1; i < P.length - 1; i++) g.moves.push(P.slice(i).map(x => two(loc(x))).join('')); } else g.moves.push(two(loc(P[0])) + two(loc(P[1])));
    g.b = m.board; g.s = -g.s; if (!check(g)) push(g);
  }
  function open(c) {
    const id = 'game' + String(++S.n).padStart(4, '0'), g = S.games[id] = { id, o: c, me: c.color === 'black' ? -1 : 1, micro: c.micro, moves: [], num: [], plies: 0, status: 'started', inc: c.inc * 1000, limit: c.limit * 1000, b: start(), s: 1, fen: 'startpos', part: null };
    if (c.fen) { const [s, a, d] = c.fen.split(':'); g.b = Array(64).fill(0); for (const x of [a, d]) for (const q of x.slice(1).split(',')) g.b[sqA(q)] = x[0] === 'W' ? 1 : -1; g.s = s === 'W' ? 1 : -1; const n = v => g.b.map((p, i) => p === v ? loc(i) : 0).filter(Boolean).join(); g.fen = s + ':W' + n(1) + ':B' + n(-1); }
    emit({ type: 'gameStart', game: { id } });
  }
  const srv = http.createServer((q, r) => { let t = ''; q.on('data', d => t += d); q.on('end', () => {
    const u = new URL(q.url, 'http://x'), p = u.pathname, f = Object.fromEntries(new URLSearchParams(t)), js = (s, j) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(j)); }; let m;
    if (q.headers.authorization !== 'Bearer lip_togrikalit123') return js(401, { error: 'x' });
    if (p === '/api/account') return js(200, { id: 'shashkapro_monster', username: 'ShashkaPro_MONSTER', title: 'BOT' });
    if ((m = /^\/api\/user\/([^/]+)$/.exec(p))) return m[1] === 'yoqbot' ? js(404, { error: 'x' }) : js(200, { id: m[1].toLowerCase(), username: m[1] === 'yangi-bot' ? 'Yangi-Bot' : m[1], title: ['odam', 'begona'].includes(m[1]) ? undefined : 'BOT' });
    if (p === '/api/users/status') return js(200, u.searchParams.get('ids').split(',').map(id => ({ id: id.toLowerCase(), name: id, online: S.online })));
    if (p === '/api/account/playing') return js(200, { nowPlaying: Object.values(S.games).filter(g => g.status === 'started').map(g => ({ gameId: g.id })) });
    if (p === '/api/stream/event') { r.writeHead(200); r.write('\n'); S.ev = r; return; }
    if ((m = /^\/api\/challenge\/([^/]+)$/.exec(p))) { const c = { who: m[1], fen: f.fen, micro: f.microMatch === 'true', color: f.color, rated: f.rated, limit: +f['clock.limit'], inc: +f['clock.increment'], variant: f.variant }; S.chal.push(c); js(200, { challenge: { id: 'ch' + S.chal.length } }); if (S.decline) setTimeout(() => emit({ type: 'challengeDeclined', challenge: {} }), 50); else if (!S.ignore) setTimeout(() => open(c), 100); return; }
    if ((m = /^\/api\/game\/(\w+)$/.exec(p))) { const g = S.games[m[1]]; if (!g) return js(404, {}); const pl = x => ({ userId: x ? 'shashkapro_monster' : g.o.who.toLowerCase(), rating: x ? 1948 : 2032 }); return js(200, { id: g.id, initialFen: g.fen === 'startpos' ? undefined : g.fen + ':H0:F1', variant: 'russian', createdAt: g.end - 5000, lastMoveAt: g.end, status: g.status, winner: g.winner, clock: { initial: g.limit / 1000, increment: g.inc / 1000 }, players: { white: pl(g.me > 0), black: pl(g.me < 0) }, moves: g.num.join(' ') }); }
    if (/^\/api\/games\/user\//.test(p)) { S.since = +u.searchParams.get('since'); r.writeHead(200); return r.end(Object.values(S.games).filter(g => g.end >= S.since).map(g => JSON.stringify({ id: g.id })).join('\n')); }
    if ((m = /^\/api\/bot\/game\/(\w+)\/abort$/.exec(p))) { S.aborts = (S.aborts || 0) + 1; if (S.noAbort) return js(400, { error: 'x' }); js(200, { ok: true }); S.mute = false; end(S.games[m[1]], 'aborted'); return; }
    if (/cancel$/.test(p) || /chat$/.test(p)) return js(200, { ok: true });
    if ((m = /^\/api\/bot\/game\/stream\/(\w+)$/.exec(p))) { const g = S.games[m[1]]; r.writeHead(200); g.st = r; const me = { id: 'shashkapro_monster', name: 'ShashkaPro_MONSTER', title: 'BOT', rating: 1948 }, op = { id: g.o.who.toLowerCase(), name: g.o.who, title: 'BOT', rating: 2032 };
      r.write(JSON.stringify({ type: 'gameFull', id: g.id, white: g.me > 0 ? me : op, black: g.me > 0 ? op : me, initialFen: g.fen, clock: { initial: g.limit, increment: g.inc }, variant: { key: 'russian' }, state: state(g) }) + '\n'); setTimeout(() => foe(g), 60); return; }
    if ((m = /^\/api\/bot\/game\/(\w+)\/move\/(\d{4})$/.exec(p))) { S.urin = (S.urin || 0) + 1; if (S.osil > 0 && S.games[m[1]].plies > 3) { S.osil--; return; }   // so'rov javobsiz qoladi
      const g = S.games[m[1]], a = un(+m[2].slice(0, 2)), b = un(+m[2].slice(2)); if (g.status !== 'started' || g.s !== g.me) return js(400, { error: 'navbat' });
      const P = (g.part || [a]).concat(b), L = R.moves(g.b, g.s).filter(x => [x.from, ...x.path].slice(0, P.length).join() === P.join()); if (!L.length) { S.log.push('qonunsiz ' + m[2]); return js(400, { error: 'qonunsiz' }); }
      if (S.yutil > 0 && g.plies > 9) S.yutil--; else js(200, { ok: true }); g.moves.push(m[2]); const full = L.find(x => x.path.length === P.length - 1); if (!full) { g.part = P; push(g); return; } g.part = null; g.num.push(loc(P[0]) + (full.caps.length ? 'x' : '-') + loc(P[P.length - 1])); g.b = full.board; g.s = -g.s; if (!check(g)) { push(g); setTimeout(() => foe(g), S.delay); } return; }
    js(404, {}); }); });
  S.listen = () => new Promise(res => srv.listen(0, '127.0.0.1', () => res(srv.address().port))); S.close = () => srv.close(); return S;
};
