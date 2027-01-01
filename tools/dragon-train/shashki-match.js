'use strict';
// shashki-match.js <dastur> <boshlanish> <jami boshlanish> <natija.jsonl> — Dragon va grok-rs/draughts (rus shashkasi, MIT) 0+1 tezligida, IDF boshlanishlari, har biri ikki rangda.
// Juft boshlanishlar: Dragon xotirasiz (faqat dvigatel), toqlari: matchdagidek xotira bilan. TARMOQ — raqib tarmog'i, BAZA — endshpil jadvali papkasi, SEK — bir yurishga soniya
process.env.DRAGON_MASHQ = '0'; process.env.DRAGON_DARS = '0';
const { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs'), KR = require('../../kkrules.js'), Mq = require('../../dragonmashq.js')._t, DP = require('../../dragonpath.js'), A = require('../../dragonai.js'), IDF = require('../../idf780.js');
const [, , BIN, W, N, OUT] = process.argv, SEC = Number(process.env.SEK || 0.65), END = Date.now() + Number(process.env.MINUTES || 110) * 60e3;
const nm = i => 'abcdefgh'[i & 7] + (8 - (i >> 3)), sq = q => (8 - +q[1]) * 8 + q.charCodeAt(0) - 97;
const fen = (b, s) => { const L = [[], []]; b.forEach((v, i) => { if (v) L[v > 0 ? 0 : 1].push((Math.abs(v) === 2 ? 'K' : '') + nm(i)); }); return (s > 0 ? 'W' : 'B') + ':W' + L[0] + ':B' + L[1]; };
const txt = m => m.caps.length ? [m.from, ...m.path].map(nm).join(':') : nm(m.from) + '-' + nm(m.to);
const tbv = (b, s) => { try { const v = require('../../tbprobe').value(b, s); return v == null ? null : v === 0 || v === 255 ? 0 : v < 128 ? s : -s; } catch (e) { return null; } };
class Raqib {
  constructor() {
    this.b = ''; this.w = []; this.err = ''; this.p = spawn(path.resolve(BIN), [], { stdio: ['pipe', 'pipe', 'inherit'] }); this.p.stdin.on('error', () => {});
    this.p.stdout.on('data', d => { this.b += d; let i; while ((i = this.b.indexOf('\n')) >= 0) { const l = this.b.slice(0, i).trim(); this.b = this.b.slice(i + 1); if (/error/.test(l)) this.err = l; const x = / score (cp|win) (-?\d+)/.exec(l); if (x) this.sc = [x[1], +x[2]]; const d1 = /^info depth (\d+)/.exec(l); if (d1) this.d = +d1[1]; if (this.w.length && l.startsWith(this.w[0][0])) this.w.shift()[1](l); } });
    this.p.on('close', () => { console.log('raqib yopildi', this.err); process.exit(1); });
  }
  say(s) { this.p.stdin.write(s + '\n'); } wait(k) { return new Promise(r => this.w.push([k, r])); }
  async init() { if (process.env.TARMOQ) this.say('setoption name Champion value ' + process.env.TARMOQ); this.say('setoption name Hash value 64'); if (process.env.BAZA) this.say('setoption name Tables value ' + process.env.BAZA); this.say('isready'); await this.wait('readyok'); if (this.err) throw Error(this.err); }
  async ask(f, H, b, s) { this.sc = null; this.d = 0; this.say('position fen ' + f + (H.length ? ' moves ' + H.join(' ') : '')); this.say('go movetime ' + Math.round(SEC * 1000)); const r = (await this.wait('bestmove')).split(' ')[1];
    if (this.err) throw Error(this.err + ' | ' + f + ' ' + H.join(' ')); const q = r.split(/[-:]/).map(sq), L = KR.moves(b, s).filter(m => m.from === q[0] && m.to === q[q.length - 1] && (m.caps.length > 0) === r.includes(':')); const m = L.find(m => txt(m) === r) || L[0]; if (!m) throw Error('noma’lum yurish ' + r + ' | ' + fen(b, s)); return { m, v: this.sc }; }
}
async function game(D, R, b, s, me, mem) {
  const f = fen(b, s), H = [], seen = {}; let q = 0, dd = 0, dn = 0, rd = 0, rn = 0; D.fresh(); R.say('ucinewgame'); R.err = ''; const out = (r, why) => ({ r, why, n: H.length, rd: rn ? +(rd / rn).toFixed(1) : 0, h: H.join(' ') });
  for (let p = 0; p < 300; p++) {
    const M = KR.moves(b, s); if (!M.length) return out(-s * me, 'yurish yoʻq'); if (b.filter(Boolean).length <= 5) { const v = tbv(b, s); if (v != null) return out(v * me || 0, 'baza'); }
    const k = b.join() + s; if ((seen[k] = (seen[k] || 0) + 1) >= 3) return out(0, 'takror'); if (q >= 30) return out(0, '15 yurish');
    let m = M[0];
    if (M.length > 1) { if (s === me) { const x = mem && DP.choose(b, s, '#mashq'); m = x || (await D.ask(b, s, SEC)).m; } else { const x = await R.ask(f, H, b, s); m = x.m; rd += R.d; rn++; } }
    H.push(txt(m)); q = m.caps.length || Math.abs(b[m.from]) === 1 ? 0 : q + 1; b = m.board; s = -s;
  }
  return out(0, 'uzun');
}
const iv = setInterval(async () => {
  if (!A.bin()) return; clearInterval(iv); const R = new Raqib(); await R.init(); let D = new Mq.Eng(A.bin());
  for (let i = +W; i < N && Date.now() < END; i += Number(process.env.QADAM || 1)) { const p = IDF[(i * 311) % IDF.length], b = Mq.boardOf(p), s = p.side === 'b' ? -1 : 1, mem = i % 2;
    for (const me of [1, -1]) try { const g = await game(D, R, b, s, me, mem); fs.appendFileSync(OUT, JSON.stringify({ id: p.id, me: me > 0 ? 'w' : 'b', mem, ...g }) + '\n'); } catch (e) { fs.appendFileSync(OUT, JSON.stringify({ id: p.id, xato: e.message }) + '\n'); D.kill(); D = new Mq.Eng(A.bin()); } }
  R.p.removeAllListeners('close'); process.exit();
}, 300);
