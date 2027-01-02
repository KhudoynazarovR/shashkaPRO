// Render'dan ko'chgach RENDER_EXTERNAL_URL yo'q: PUBLIC_URL bo'sh bo'lsa Ugolki/Xotira/Go/Gomoku guruh kartalari chiqmay, faqat shashka doskasi qolardi
if (!process.env.PUBLIC_URL && !process.env.RENDER_EXTERNAL_URL) process.env.PUBLIC_URL = 'https://shashkapro.uz';
try { require("./qotish.js").install(); } catch (e) {}   // uzun to'xtash sababini yozadi (boshqa modullardan oldin)
try { require("./tgcoin.js"); } catch (e) {}   // 💰 Telegram xabarlarida 🪙 → 💰
try { require("./alert.js").install(); } catch (e) {}   // 🚨 xatolar adminga
require("./bot.js");
try { require("./weeklysrv").start(); } catch (e) { console.log("[weekly]", e.message); }
try { require("./premium.js"); require("./season.js"); require("./ach.js"); } catch (e) { console.log("[prem]", e.message); }   // 👑 eslatmalar va bir martalik sovg'a
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");
const { createRooms } = require("./rooms");

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "0.0.0.0";

const clients = new Map();
global.__spClients = clients;   // qulf: foydalanuvchilar qaysi nusxaga ulanganini bilish uchun
const requests = new Map();
const waiting = new Set();
const matches = new Map();

function id(prefix) {
  return prefix + "_" + crypto.randomBytes(6).toString("hex");
}

function send(ws, data) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(data));
  }
}

// Guruh o'yinlari (Mini App xonalari)
const { createLobby } = require("./lobby");
let lobbyApi = null;
const roomsApi = createRooms({ send, clients, onFinish: room => lobbyApi && lobbyApi.onRoomFinished(room) });
lobbyApi = createLobby({ send, clients, roomsApi });
global.spLobby = lobbyApi;   // xona modullari (ugolki, duo, xotira, tosh-qaychi) ilova ichida xabar yuborishi uchun
try { require('./ldmatch.js').setRooms(roomsApi); } catch (e) { console.log('[ldmatch]', e.message); }   // 🌐 Lidraughts matchi
try { require('./gcard.js').setRooms(roomsApi.rooms); require('./gcard.js').setApi(roomsApi); } catch (e) { console.log('[gcard]', e.message); }
try { require('./tvgrp.js').start(); } catch (e) { console.log('[tvgrp]', e.message); }   // 📺 guruhga jonli efir

function broadcast(data, exceptId = null) {
  let payload;
  for (const c of clients.values()) {
    if (c.id === exceptId || !c.ws || c.ws.readyState !== 1) continue;
    if (payload === undefined) payload = JSON.stringify(data);
    c.ws.send(payload);
  }
}

function playerList() {
  return [...clients.values()]
    .filter(c => !c.hidden)
    .map(c => ({
      id: c.id,
      name: c.name,
      elo: c.elo,
      busy: !!c.matchId
    }));
}

// 📴 Eski "players" ro'yxati faqat uni ishlatadigan eski sahifalarga (register yuborgan ulanishlar) ketadi.
// Hozirgi ilova (zal, xonalar) uni o'qimaydi. Ilgari har yurish, har ulanish/uzilishda BARCHA ulanishlarga
// yuborilardi: 71 ulanishda bitta yurish 283 KB, 131 da 1,1 MB keraksiz trafik edi.
function notifyPlayers() {
  let payload;
  for (const c of clients.values()) {
    if (!c.legacy || !c.ws || c.ws.readyState !== 1) continue;
    if (payload === undefined) payload = JSON.stringify({ type: "players", players: playerList() });
    c.ws.send(payload);
  }
}

function makeMatch(a, b) {
  const match = {
    id: id("match"),
    whiteId: a.id,
    blackId: b.id,
    turn: "white",
    finished: false
  };

  a.matchId = match.id;
  b.matchId = match.id;

  waiting.delete(a.id);
  waiting.delete(b.id);

  matches.set(match.id, match);

  send(a.ws, {
    type: "matchFound",
    matchId: match.id,
    color: "white",
    opponentName: b.name
  });

  send(b.ws, {
    type: "matchFound",
    matchId: match.id,
    color: "black",
    opponentName: a.name
  });

  notifyPlayers();
}

function finishMatch(match, winner) {
  if (!match || match.finished) return;

  match.finished = true;

  const white = clients.get(match.whiteId);
  const black = clients.get(match.blackId);

  if (white) white.matchId = null;
  if (black) black.matchId = null;

  send(white?.ws, {
    type: "matchFinished",
    matchId: match.id,
    winner
  });

  send(black?.ws, {
    type: "matchFinished",
    matchId: match.id,
    winner
  });

  matches.delete(match.id);
  notifyPlayers();
}

function leaveClient(c) {
  waiting.delete(c.id);

  for (const [rid, r] of requests) {
    if (r.fromId === c.id || r.toId === c.id) {
      requests.delete(rid);

      const other = clients.get(
        r.fromId === c.id ? r.toId : r.fromId
      );

      if (other) {
        send(other.ws, {
          type: "requestRemoved",
          requestId: rid
        });
      }
    }
  }

  if (c.matchId) {
    const match = matches.get(c.matchId);

    if (match && !match.finished) {
      const winner =
        match.whiteId === c.id ? "black" : "white";

      const opponent =
        match.whiteId === c.id
          ? clients.get(match.blackId)
          : clients.get(match.whiteId);

      if (opponent) {
        send(opponent.ws, {
          type: "opponentLeft",
          matchId: match.id,
          winner
        });

        opponent.matchId = null;
      }

      matches.delete(match.id);
    }
  }

  clients.delete(c.id);
  notifyPlayers();
}

const BLOCKED = new Set([
  "seo.js", "sovga.js", "reklama.js", "aksiya.js", "botproof.js", "tgjs.js", "kuzatuv.js", "ldmatch.js", "dragonpath.js", "dragondars.js", "dragonmashq.js", "dragonreview.js", "roommatch.js", "roommatch.test.js", "ratingx.js", "levels.js", "mastersend.js", "mastershare.js", "intlroom.js", "intlads.js", "intlcard.js", "intlcard.test.js", "intlads.test.js", "intlratings.js", "scan100.js", "intl100.test.js", "intlroom.test.js", "pairrules.js", "pairswiss.js", "pairtour.js", "pairug.js", "pairtour.test.js", "pairrules.test.js", "pairswiss.test.js", "igsync.js", "igpost.js", "pchat.js", "pchat.test.js", "support.js", "support.test.js", "quests.js", "leagues.js", "weblogin.js", "webaccounts.js", "guests.js", "guest-session.test.js", "social.js", "elon.js", "eco.js", "vrules.js", "kanal.js", "tgcoin.js", "reelgen.js", "memguard.js", "chatrate.js", "mgplay.js", "server.js", "rooms.js", "mod.js", "ref.js", "premium.js", "gift.js", "region.js", "ach.js", "season.js", "cheat.js", "endgame.js", "corr.js", "gif.js", "alert.js", "notify.js", "kkbook.js", "dragonadm.js", "dragonfix.js", "dragonlearn.js", "dragonbook.js", "dragonmatch.js", "dragonai.js", "kkadm.js", "cpustat.js", "perfcontrol.js", "dbserialize.js", "dbserialize.test.js", "dbserialize-bench.js", "db-real-compare.js", "read-save.test.js", "transport-regression.test.js", "perfcontrol.test.js", "home-startup.test.js", "kkfix.js", "kkrep.js", "posdb.js", "gamearchive.js", "weeklycore.js", "weeklysrv.js", "dragonsrv.js", "daraxtsrv.js", "sarguzashtsrv.js", "pzext.js", "pzchk.js", "pzbooks.js", "pzcheck.js", "wager.js", "economy.js", "store.js", "payments.js", "etudes.js", "pzrush.js", "pzbattle.js", "pztour.js", "draw-rules.js", "lobby.js", "users.json", "package.json", "package-lock.json", "campaign-preview.js", "campaign-preview.test.js", "campaign-ui.test.js", "campaign-settlement.js", "campaign-settlement-cli.js", "campaign-settlement.test.js", "campaign-postgres.test.js", "campaign-live.js", "campaign-live.test.js"
]);

// Yangi server fayli ro'yxatga yozilmay qolsa ham saytdan o'qilmaydi: brauzerda ishlamaydigan (require/module.exports, window/document yo'q) fayllar yopiladi
for (const f of fs.readdirSync(__dirname)) {
  if (!/\.js$/.test(f) || BLOCKED.has(f)) continue;
  try { const s = fs.readFileSync(path.join(__dirname, f), "utf8"); if (/\brequire\(\s*["'](\.\/|node:|fs|path|crypto|https?|pg|ws|child_process|os|zlib)/.test(s) || (/^\s*module\.exports/m.test(s) && !/\b(window|document|self|globalThis)\b/.test(s))) BLOCKED.add(f); } catch (e) {}
}

const VER = String(process.env.RENDER_GIT_COMMIT || Date.now()).slice(0, 8);
const _zlib = require("zlib"), _cr = require("crypto");
const _gzc = new Map();
const _perf = require("./perfcontrol"), _compress = _perf.createCompressor(_gzc);
const _htmlCache = new Map();
const TXT = new Set([".html", ".js", ".css", ".svg", ".webmanifest"]);
// ⚡ fayl mazmuni xeshi: index.html dagi skriptlar ?h=<xesh> bilan beriladi va telefonda 1 yil saqlanadi
// (mazmun o'zgarsa xesh ham o'zgaradi — eski nusxa qolib ketmaydi). Takroriy kirishda bu fayllarga so'rov ketmaydi.
const _fh = new Map();
function fileHash(rel) {
  rel = String(rel || "").replace(/^\/+/, "");
  if (!/^[A-Za-z0-9_\-\/.]+$/.test(rel) || rel.includes("..")) return null;
  for (const f of [path.join(__dirname, rel), path.join(__dirname, "public", rel)]) {
    let st; try { st = fs.statSync(f); } catch (e) { continue; }
    if (!st.isFile()) continue;
    const k = st.size + "-" + st.mtimeMs, o = _fh.get(f);
    if (o && o.k === k) return o.h;
    const h = _cr.createHash("md5").update(fs.readFileSync(f)).digest("hex").slice(0, 10);
    _fh.set(f, { k, h }); return h;
  }
  return null;
}
// Keyin yuklanadigan skriptlarning mazmun xeshi: yangilanishda faqat o'zgargan fayl qayta yuklanadi (ilgari hammasi qayta kelardi).
// Ro'yxat — sahifadagi skriptlar ichida "/nom.js" deb tilga olingan, tashqariga ochiq fayllar.
let _lazyN = null;
function lazyHashes() {
  if (!_lazyN) {
    const seen = new Set(), q = ["index.html", "lobbyclient.js", "homex.js", "navbar.js", "menu.js", "roomclient.js", "rcui.js", "profile.js", "ratings.js", "fonview.js", "videoview.js", "igreels.js"];
    while (q.length) { const f = q.pop(); if (seen.has(f) || BLOCKED.has(f)) continue; let s; try { s = fs.readFileSync(path.join(__dirname, f), "utf8"); } catch (e) { continue; } seen.add(f); for (const m of s.matchAll(/["'`]\/?([A-Za-z0-9_-]+\.js)(?=[?"'`])/g)) q.push(m[1]); }
    for (const l of ["ru", "en", "tr", "kk", "ky", "tg", "zh", "ja"]) seen.add("i18n-" + l + ".js");
    seen.delete("index.html"); _lazyN = [...seen].sort();
  }
  const o = {}; for (const f of _lazyN) { const h = fileHash(f); if (h) o[f] = h; } return o;
}
function sendSmart(req, res, headers, tag, getBuf) {
  const etag = 'W/"' + tag + '"';
  headers["ETag"] = etag; headers["Vary"] = "Accept-Encoding";
  if (String(req.headers["if-none-match"] || "").indexOf('"' + tag + '"') >= 0) {
    res.writeHead(304, { "ETag": etag, "Cache-Control": headers["Cache-Control"], "Vary": "Accept-Encoding" });
    return res.end();
  }
  const kind = _perf.encoding(req.headers["accept-encoding"]);
  const send = (buf, enc) => {
    if (res.destroyed || res.writableEnded) return;
    if (enc) headers["Content-Encoding"] = enc;
    headers["Content-Length"] = buf.length;
    res.writeHead(200, headers); res.end(buf);
  };
  if (kind) {
    const hit = _gzc.get(kind + ":" + tag);
    if (hit) return send(hit, kind);
    const b = getBuf();
    if (b.length <= 1024) return send(b);
    return void _compress(tag, kind, b).then(z => send(z, kind), () => send(b));
  }
  return send(getBuf());
}
function serveFile(req, res) {
  let requested = new URL(req.url, "http://localhost").pathname;

  if (requested === "/") requested = "/index.html";

  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".wav": "audio/wav", ".mp3": "audio/mpeg",
    ".webp": "image/webp",
    ".woff": "font/woff",
    ".svg": "image/svg+xml",
    ".webmanifest": "application/manifest+json; charset=utf-8"
  };

  const ext = path.extname(requested);
  const base = path.basename(requested);

  // xavfsizlik: faqat ruxsat etilgan turdagi fayllar, server fayllari yopiq
  if (!types[ext] || BLOCKED.has(base)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not found");
  }

  const candidates = [
    path.join(__dirname, requested),
    path.join(__dirname, "public", requested)
  ];

  const file = candidates.find(p => fs.existsSync(p));

  if (!file) {
    res.writeHead(404, {
      "Content-Type": "text/plain; charset=utf-8"
    });
    return res.end("Not found");
  }

  // index.html ga guruh (xona) rejimi skriptini avtomatik ulaymiz
  if (base === "index.html") {
    try { require("./kuzatuv.js").sahifa(req); } catch (e) {}
    const flags = [/[?&]pad=1/.test(req.url || ""), /[?&]emb=1/.test(req.url || ""), /[?&]room=/.test(req.url || "")];
    let theme = ""; try { theme = (require("./store").db || {}).platformTheme || ""; } catch (e) {}
    const cacheKey = JSON.stringify([file, ...flags, theme]), old = _htmlCache.get(cacheKey), now = Date.now();
    const headers = { "Content-Type": types[".html"], "Cache-Control": "no-cache" };
    if (old && old.until > now) return sendSmart(req, res, headers, old.tag, () => old.buf);
    let html = fs.readFileSync(file, "utf8");
    // Telegramdan tashqarida kirish (sayt / Play Market ilovasi) — boshqa skriptlardan oldin
    if (!html.includes("webauth.js")) html = html.replace('<script src="https://telegram.org/js/telegram-web-app.js"></script>', '<script src="https://telegram.org/js/telegram-web-app.js"></script><script src="/webauth.js?h=' + fileHash("/webauth.js") + '"></script><script src="/i18n.js?v=34"></script><link rel="manifest" href="/app/manifest.webmanifest"><meta name="theme-color" content="#1b1150"><link rel="apple-touch-icon" href="/app/apple-180.png">');
    if (!html.includes("aiview.js")) {
      html = html.replace("</body>", '<script src="/aiview.js?v=' + VER + '" defer></script>\n</body>');
    }
    if (!html.includes("sound.js")) {
      html = html.replace("</body>", '<script src="/sound.js" defer></script>\n</body>');
    }
    // ⚡ keyin yuklanadigan skriptlar (homex.js, dragon.js, tarena.js …) ham telefonda saqlanadi: manziliga &d=<deploy> qo'shiladi,
    // server uni o'zgarmas deb beradi — takroriy ochilishda bu fayllar uchun serverga so'rov ketmaydi. /api/botadmin bir marta so'raladi.
    if (!html.includes("__spD")) html = html.replace("<head>", '<head><script>(function(){var D=window.__spD="' + VER + '",H=window.__spH=/*spH*/{};function fx(u){try{var a=new URL(u,location.href);if(a.origin!==location.origin||!/\\.js$/.test(a.pathname)||a.searchParams.has("h")||a.searchParams.has("d"))return u;var hh=H[a.pathname.slice(1)];if(hh)a.searchParams.set("h",hh);else a.searchParams.set("d",D);return a.pathname+a.search}catch(e){return u}}try{var P=HTMLScriptElement.prototype,ds=Object.getOwnPropertyDescriptor(P,"src");if(ds&&ds.set)Object.defineProperty(P,"src",{get:ds.get,set:function(v){ds.set.call(this,fx(v))},configurable:true,enumerable:ds.enumerable});var sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){if(this.tagName==="SCRIPT"&&String(n).toLowerCase()==="src")v=fx(v);return sa.call(this,n,v)}}catch(e){}try{var F=window.fetch,C={};if(F)window.fetch=function(u,o){if(u==="/api/botadmin"&&!(o&&o.method&&o.method!=="GET")){var p=C[u]||(C[u]=F.call(window,u,o));return p.then(function(r){return r.clone()})}return F.apply(this,arguments)}}catch(e){}})();</script>');
    // ⚡ bosh sahifa ma'lumotlari bitta /api/boot so'rovi bilan, sahifa boshidayoq (Telegram ma'lumoti URL dagi #tgWebAppData dan).
    // Modullar odatdagidek fetch("/api/...") qiladi — birinchi so'rov tayyor javobdan beriladi, keyingilari serverga ketadi.
    if (!html.includes("__spBoot")) html = html.replace("<head>", '<head><script>/*__spBoot*/(function(){try{if(/[?&](emb|pad)=1/.test(location.search))return;var d=new URLSearchParams(location.hash.slice(1)).get("tgWebAppData")||"";if(!d&&!window.TelegramWebviewProxy&&!window.TelegramWebview){try{var a=JSON.parse(localStorage.getItem("spAuth")||"null");if(a&&a.initData&&(a.guest||Date.now()-a.at<23*3600e3))d=a.initData}catch(e){}}if(!d||!window.fetch||!window.Response)return;var L=' + JSON.stringify(BOOT_API) + ';var F=window.fetch,t0=Date.now(),B=null,W=[];function fl(){var w=W;W=[];w.forEach(function(f){f()})}F.call(window,"/api/boot",{headers:{"x-init-data":d}}).then(function(r){return r.ok?r.json():{}}).then(function(j){B=j||{};fl()},function(){B={};fl()});setTimeout(function(){if(!B){B={};fl()}},750);function tk(u){var e=B&&B[u];if(!e)return null;return new Response(JSON.stringify(e.j),{status:e.s||200,headers:{"Content-Type":"application/json"}})}window.fetch=function(u,o){if(typeof u==="string"&&L.indexOf(u)>=0&&!(o&&o.method&&o.method!=="GET")&&Date.now()-t0<2000&&(!(o&&o.signal)||(u==="/api/home"&&o.spBootHome&&!o.signal.aborted))&&new Headers(o&&o.headers||{}).get("x-init-data")===d){var g=arguments;if(B){var r=tk(u);if(r)return Promise.resolve(r)}else return new Promise(function(ok){W.push(function(){var r=tk(u);ok(r||F.apply(window,g))})})}return F.apply(this,arguments)}}catch(e){}})();</script>');
    // 🛠 «Tizim yangilanmoqda» oynasi — <head> ning eng boshida, fetch/WebSocket boshqa skriptlardan oldin kuzatiladi
    if (!html.includes("maint.js")) html = html.replace("<head>", '<head><script src="/maint.js?h=' + fileHash("/maint.js") + '"></script>');
    if (process.env.KUZATUV !== "0" && !html.includes("kuzatview.js")) html = html.replace("<head>", '<head><script src="/kuzatview.js?h=' + fileHash("/kuzatview.js") + '"></script>');   // kirish va qotish kuzatuvi (/kirish)
    // «Eski bosh sahifa»ni tanlaganlar: belgi hamma skriptdan oldin qo'yiladi (eskibosh.js)
    if (!html.includes("SP_ESKI")) html = html.replace("<head>", '<head><script>try{window.SP_ESKI=localStorage.getItem("spEskiBosh")==="1"}catch(e){}</script>');
    if (!html.includes("theme.js")) html = html.replace("</head>", '<script src="/theme.js"></script>\n</head>');   // 🎨 mavzu: shrift va fon — sahifa chizilishidan oldin
    if (!html.includes("rules-bridge.js")) {
      html = html.replace("</body>", '<script src="/rules-bridge.js" defer></script>\n</body>');
    }
    // 🔗 guruhdagi havola orqali xonaga kirilganda: bosh ekran/boshqa doska ko'rinib o'tmasin — darhol "ulanmoqda" pardasi
    if (!html.includes("rcBoot")) html = html.replace(/<body([^>]*)>/i, '<body$1><script>(function(){try{var s=new URLSearchParams(location.search).get("tgWebAppStartParam")||"";if(!s){var h=new URLSearchParams(location.hash.slice(1)).get("tgWebAppData");if(h)s=new URLSearchParams(h).get("start_param")||"";}if(!new URLSearchParams(location.search).get("room")&&!/^[A-Za-z0-9-]{6,32}$/.test(s))return;var d=document.createElement("div");d.id="rcBoot";d.style.cssText="position:fixed;inset:0;z-index:2147483646;background:#0b1026;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font:600 18px system-ui,sans-serif;gap:14px";d.innerHTML="<div style=\\"font-size:54px;animation:rcB 1s ease-in-out infinite alternate\\">♟</div><div>O‘yinga ulanmoqda…</div><style>@keyframes rcB{to{transform:translateY(-10px) scale(1.1)}}</style>";(document.body||document.documentElement).appendChild(d);setTimeout(function(){if(d.parentNode){d.parentNode.removeChild(d)}},5000);}catch(e){}})();</script>');
    // 🖼 bosh sahifa ochilishda sakramasin: oxirgi ko'rinish darhol, haqiqiysi tayyor bo'lgach almashadi (homesnap.js ichki skript)
    if (!html.includes("spSnapOv")) { try { const _hs = fs.readFileSync(path.join(__dirname, "homesnap.js"), "utf8"); html = html.replace(/<body([^>]*)>/i, m0 => m0 + "<script>" + _hs + "</script>"); } catch (e) {} }
    if (!html.includes("roomclient.js")) {
      html = html.replace("</body>", '<script src="/rcui.js" defer></script>\n<script src="/roomclient.js?v=' + String(process.env.RENDER_GIT_COMMIT || Date.now()).slice(0, 8) + '" defer></script>\n</body>');
    }
    if (!html.includes("profile.js")) {
      html = html.replace("</body>", '<script src="/profile.js?v=' + VER + '" defer></script>\n</body>');
    }
    if (!html.includes("SP100_ONLINE")) html = html.replace("</body>", "<script>window.SP100_ONLINE="+(process.env.INTL100_OFF!=="1")+";window.SP100_SCAN="+(process.env.INTL100_SCAN==="1"&&!!process.env.SCAN100_BIN)+";</script></body>");
    if (!html.includes("navbar.js")) {
      html = html.replace("</body>", '<script src="/navbar.js?v=' + String(process.env.RENDER_GIT_COMMIT || Date.now()).slice(0, 8) + '" defer></script>\n</body>');
    }
    if (!html.includes("intlquick.js")) html = html.replace("</body>", '<script src="/intlquick.js?v=' + VER + '" defer></script>\n</body>');
    if (!html.includes("voice.js")) html = html.replace("</body>", '<script src="/voice.js?v=4" defer></script>\n</body>');
    if (!html.includes("ratings.js")) {
      html = html.replace("</body>", '<script src="/ratings.js?v=' + VER + '" defer></script>\n</body>');
    }
    if (!html.includes("perf.js")) html = html.replace("</body>", '<script src="/perf.js?v=' + VER + '" defer></script>\n</body>');
    if (!html.includes("/menu.js")) {
      html = html.replace("</body>", '<script src="/menu.js?v=' + VER + '" defer></script>\n</body>');
    }
    if (!html.includes("/weeklyview.js")) html = html.replace("</body>", '<script src="/weeklyview.js?v=' + VER + '" defer></script>\n</body>');
    if (!html.includes("dailyq.js")) {
      html = html.replace("</body>", '<script src="/sharecard.js?v=' + String(process.env.RENDER_GIT_COMMIT || Date.now()).slice(0, 8) + '" defer></script>\n<script src="/dailyq.js?v=' + String(process.env.RENDER_GIT_COMMIT || Date.now()).slice(0, 8) + '" defer></script>\n<script src="/leagueview.js?v=' + String(process.env.RENDER_GIT_COMMIT || Date.now()).slice(0, 8) + '" defer></script>\n</body>');
    }
    if (!html.includes("/arenaview.js")) html = html.replace("</body>", '<script src="/arenaview.js" defer></script>\n</body>');
    if (!html.includes("lobbyclient.js")) {
      html = html.replace("</body>", '<script src="/lobbyclient.js?v=' + String(process.env.RENDER_GIT_COMMIT || Date.now()).slice(0, 8) + '" defer></script>\n</body>');
    }
    if (process.env.PAIR_TOURNAMENTS!=="0" && !html.includes("/pairview.js")) html = html.replace("</body>", '<script src="/pairview.js?v=jamoa1" defer></script>\n</body>');
    if (!html.includes("/eskibosh.js")) html = html.replace("</body>", '<script src="/eskibosh.js" defer></script>\n</body>');   // «Eski bosh sahifa» / «Yangi bosh sahifa» tugmasi
    if (!html.includes("/homepro.js")) html = html.replace("</body>", '<script src="/homepro.js" defer></script>\n</body>');   // bosh sahifaning ko'rinishi (homex.js dan oldin)
    if (!html.includes("/homex.js")) html = html.replace("</body>", '<script src="/homex.js" defer></script>\n</body>');
    if (!html.includes("/ldlive.js")) html = html.replace("</body>", '<script src="/ldlive.js" defer></script>\n</body>');   // 🌐 Lidraughts matchi: bosh sahifadagi jonli karta
    if (!html.includes("/fonview.js")) html = html.replace("</body>", '<script src="/fonview.js?v=2" defer></script>\n</body>');   // «Fon va doska» kartasi va tanlash oynasi
    if (!html.includes("/videoview.js")) html = html.replace("</body>", '<script src="/videoview.js" defer></script>\n</body>');   // «Video yaratish»: spVideo(g), sahifasi public/video/video.html
    if (!html.includes("/aksiyaview.js")) html = html.replace("</body>", '<script src="/aksiyaview.js" defer></script>\n</body>');   // «Do‘st olib keling» aksiyasi: bosh sahifa e'loni va oynasi
    if (!html.includes("/guruhview.js")) html = html.replace("</body>", '<script src="/guruhview.js" defer></script>\n</body>');   // Telegram guruhi qatori (bosh sahifa)
    if (!html.includes("/igreels.js")) html = html.replace("</body>", '<script src="/igreels.js" defer></script>\n</body>');   // 🎬 Instagram videolari (bosh sahifa)
    if (typeof req !== "undefined" && /[?&]pad=1/.test(req.url || "")) html = html.replace(/<script src="\/(navbar|menu|lobbyclient|rcui|roomclient|profile|ratings|dailyq|sharecard|voice|arenaview|homepro|homex|pairview)\.js[^"]*"><\/script>\n?/g, "");
    html = html.replace(/(lobbyclient|roomclient|sound)\.js(\?v=[0-9a-zA-Z]+)?/g, "$1.js?v=" + VER);
    // ⚡ mahalliy skript/uslublar: ?h=<mazmun xeshi> (uzoq keshlanadi)
    html = html.replace(/(src|href)="\/([A-Za-z0-9_\-\/]+\.(?:js|css))(\?[^"]*)?"/g, (m0, a, f) => { const h = fileHash(f); return h ? a + '="/' + f + "?h=" + h + '"' : m0; });
    // Prioritize critical home scripts while the external Telegram SDK loads.
    if (!flags[0] && !flags[1] && !flags[2]) {
      const pre = ["appmain.js", "arenaview.js", "lobbyclient.js", "homex.js"].map(f => {
        const h = fileHash(f);
        return h ? '<link rel="preload" as="script" href="/' + f + '?h=' + h + '">' : '';
      }).join("");
      html = html.replace("<head>", '<head><link rel="preconnect" href="https://telegram.org">' + pre);
    }
    // 🎨 Admin tanlagan platforma foni sahifa bilan birga yuboriladi — qo'shimcha so'rov
    // ham, mavzu almashganda ko'z ilg'aydigan sakrash ham bo'lmaydi.
    try {
      const _pth = theme;
      if (_pth) html = html.replace('<script src="/theme.js', '<script>window.spPlatformTheme=' + JSON.stringify(_pth) + '</script><script src="/theme.js');
    } catch (e) {}
    // ⏳ Birinchi ekranga kerak bo'lmagan skriptlar sahifa ochilgandan keyin yuklanadi.
    // Ilgari hammasi defer bilan birga kelardi: 29 ta skript, DCL 3,1 s. Bular faqat
    // o'yin xonasi, menyu, turnir, profil va reyting ochilganda kerak — bosh ekran
    // chizilgach, orqa fonda tartib bilan yuklanadi (async=false tartibni saqlaydi).
    // ?pad=1 da bu skriptlar baribir olib tashlangan — u yerga tegmaydi.
    if (!/[?&]pad=1/.test(req.url || "")) {
      const LAZY = /\/(pairview|videoview|campaign-ui|rcui|roomclient|menu|profile|ratings|weeklyview|sharecard|dailyq|leagueview|tlist|tarena|tform|dragon|daraxt)\.js/;
      const lazy = [];
      html = html.replace(/<script src="(\/[^"]+\.js[^"]*)"[^>]*>\s*<\/script>\s*/g, (m0, src) => {
        if (!LAZY.test(src)) return m0;
        // The room renderer must not wait for images and unrelated scripts in a game iframe.
        if (/\/(rcui|roomclient)\.js/.test(src) && /[?&]room=/.test(req.url || "")) return m0;
        lazy.push(src); return "";
      });
      if (lazy.length) html = html.replace("</body>", '<script>(function(){var L=' + JSON.stringify(lazy) +
        ';function go(){for(var i=0;i<L.length;i++){var e=document.createElement("script");e.src=L[i];e.async=false;document.body.appendChild(e)}}' +
        'if(document.readyState==="complete")setTimeout(go,0);else addEventListener("load",function(){setTimeout(go,0)})})();</script>\n</body>');
    }
    // 🪟 o'yin xonasi zal ichidagi oynada (emb=1): Telegram obyekti asosiy sahifadan olinadi (qayta yuklanmaydi, tebranish va h.k. ishlaydi)
    if (/[?&]emb=1/.test(req.url || "")) html = html.replace('<script src="https://telegram.org/js/telegram-web-app.js"></script>', '<script>try{if(window.parent!==window&&window.parent.Telegram&&window.parent.Telegram.WebApp){window.Telegram=window.parent.Telegram;window.__spEmb=1}}catch(e){}</script>');
    // 📱 telefonda «Desktop versiya»: eng birinchi skript bo'lishi shart (qolganlari yuklanmasidan oldin sahifani almashtiradi)
    if (!html.includes("__spWrap = 1")) { try { const _dp = fs.readFileSync(path.join(__dirname, "deskphone.js"), "utf8"); html = html.replace("<head>", () => "<head><script>" + _dp + "</script>"); } catch (e) {} }
    html = html.replace("/*spH*/{}", () => JSON.stringify(lazyHashes()));   // oxirida: yuqoridagi html.includes("menu.js") tekshiruvlari adashmasin
    html = require("./tgjs.js").swap(html);   // ⚡ Telegram skripti o'z serverimizdan
    const page = { buf: Buffer.from(html), tag: "h-" + _cr.createHash("md5").update(html).digest("hex"), until: now + 5000 };
    if (_htmlCache.size >= 8 && !_htmlCache.has(cacheKey)) _htmlCache.delete(_htmlCache.keys().next().value);
    _htmlCache.set(cacheKey, page);
    return sendSmart(req, res, headers, page.tag, () => page.buf);
  }

  if (TXT.has(ext)) { const _st = fs.statSync(file), _hq = new URL(req.url, "http://localhost").searchParams.get("h"); return sendSmart(req, res, { "Content-Type": types[ext], "Cache-Control": ((_hq && _hq === fileHash(requested)) || new URL(req.url, "http://localhost").searchParams.get("d") === VER) ? "public, max-age=31536000, immutable" : "no-cache" }, ext.slice(1) + "-" + _cr.createHash("md5").update(file).digest("hex").slice(0, 12) + "-" + _st.size + "-" + _st.mtimeMs, () => fs.readFileSync(file)); }
  { const _sp = new URL(req.url, "http://localhost").searchParams;   // ⚡ versiyali rasm/ovoz (?v=…) — 30 kun, versiyasizi — 1 kun + ETag (takroriy kirishda qayta yuklanmaydi)
    const _st2 = fs.statSync(file), _tag2 = 'W/"' + ext.slice(1) + '-' + _st2.size + '-' + Math.floor(_st2.mtimeMs) + '"';
    const _cc2 = (_sp.get("v") || _sp.get("d") === VER) ? "public, max-age=2592000, immutable" : "public, max-age=86400";
    if (String(req.headers["if-none-match"] || "").indexOf(_tag2) >= 0) { res.writeHead(304, { "ETag": _tag2, "Cache-Control": _cc2 }); return res.end(); }
    res.writeHead(200, { "Content-Type": types[ext], "ETag": _tag2, "Cache-Control": _cc2, "Content-Length": _st2.size }); }
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer((req, res) => {
  try { handleReq(req, res); } catch (e) {   // 🚨 bitta so'rovdagi xato butun serverni yiqitmasin
    try { require("./alert.js").report(e, req.method + " " + String(req.url || "").split("?")[0].slice(0, 60)); } catch (er) {}
    try { if (!res.headersSent) { res.writeHead(500, { "Content-Type": "application/json" }); } res.end('{"error":"server"}'); } catch (er) {}
  }
});
// ⚡ /api/boot — bosh sahifa ochilganda kerak bo'ladigan GET so'rovlar bitta so'rovda.
// Telefon serverga 15 marta emas, bir marta boradi (har borish ~0.3 s). Har bir so'rov odatdagi yo'l bilan
// (handleReq) bajariladi — javoblar o'zgarmaydi. Sekin javob 1.5 s dan oshsa kiritilmaydi, mijoz uni o'zi so'raydi.
const BOOT_API = ["/api/uicfg", "/api/botadmin", "/api/layout", "/api/home", "/api/leaders", "/api/balance"];
function bootReq(req, res) {
  let me = null; try { me = require("./guests").verify(req.headers["x-init-data"]) || require("./auth").verifyInitData(req.headers["x-init-data"] || "", process.env.BOT_TOKEN); } catch (e) {}
  if (!me) { res.writeHead(401, { "Content-Type": "application/json" }); return res.end('{"error":"auth"}'); }
  const list = BOOT_API, out = {};
  let left = list.length, done = false;
  const fin = () => {
    if (done) return; done = true; clearTimeout(tm);
    const b = Buffer.from(JSON.stringify(out)), h = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
    const kind = _perf.encoding(req.headers["accept-encoding"]);
    h["Vary"] = "Accept-Encoding";
    if (kind && b.length > 1024) {
      const send = (e, z) => {
        if (res.destroyed || res.writableEnded) return;
        if (!e && z) h["Content-Encoding"] = kind;
        const body = !e && z ? z : b;
        h["Content-Length"] = body.length; res.writeHead(200, h); res.end(body);
      };
      if (kind === "br") _zlib.brotliCompress(b, { params: { [_zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }, send);
      else _zlib.gzip(b, { level: 6 }, send);
      return;
    }
    h["Content-Length"] = b.length; res.writeHead(200, h); res.end(b);
  };
  const tm = setTimeout(fin, 1500);
  for (const pth of list) {
    const hd = Object.assign({}, req.headers); delete hd["accept-encoding"]; delete hd["if-none-match"]; delete hd["if-modified-since"];
    const fr = Object.create(req); fr.url = pth; fr.method = "GET"; fr.headers = hd;
    const ch = [], hdrs = {}; let st = 200, ended = false;
    const one = ok => {
      if (ended) return; ended = true;
      if (ok && st === 200) { try { out[pth] = { s: st, j: JSON.parse(Buffer.concat(ch).toString("utf8")) }; } catch (e) {} }
      if (--left <= 0) fin();
    };
    const fs_ = {
      statusCode: 200, headersSent: false, writableEnded: false, finished: false,
      setHeader(k, v) { hdrs[String(k).toLowerCase()] = v; }, getHeader(k) { return hdrs[String(k).toLowerCase()]; }, removeHeader(k) { delete hdrs[String(k).toLowerCase()]; },
      hasHeader(k) { return String(k).toLowerCase() in hdrs; },
      writeHead(s, a, b) { st = s; this.statusCode = s; const o = typeof a === "object" && a ? a : b; if (o) for (const k in o) hdrs[k.toLowerCase()] = o[k]; this.headersSent = true; return this; },
      write(c) { if (c) ch.push(Buffer.isBuffer(c) ? c : Buffer.from(String(c))); return true; },
      end(c) { if (c && typeof c !== "function") this.write(c); if (!this.headersSent) st = this.statusCode; this.writableEnded = this.finished = true; one(true); return this; },
      on() { return this; }, once() { return this; }, emit() { return false; }, flushHeaders() {}, cork() {}, uncork() {}
    };
    try { handleReq(fr, fs_); } catch (e) { one(false); }
  }
}
function handleReq(req, res) {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/api/master-share.jpg" && (req.method === "GET" || req.method === "HEAD")) {
    const st=require('./store'),id=url.searchParams.get('id')||'';
    if(!st.isReady()){res.writeHead(503,{'Cache-Control':'no-store'});return res.end();}
    const sm=/^m[0-9a-f]{16}$/.test(id)&&(st.db.masterSimuls||[]).find(x=>x.master&&!x.test&&x.id===id&&x.status!=='cancelled');
    if(!sm){res.writeHead(404,{'Cache-Control':'no-store'});return res.end();}
    const ms=require('./mastershare'),ver=ms.version(sm),key=id+':'+ver;
    const cache=handleReq.masterShareCache||(handleReq.masterShareCache=new Map());
    let job=cache.get(key);
    if(!job){job=ms.jpeg(sm);cache.set(key,job);while(cache.size>24)cache.delete(cache.keys().next().value);}
    job.then(buf=>{res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':buf.length,'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:buf);}).catch(e=>{cache.delete(key);console.log('[master-share]',e.message);res.writeHead(503,{'Cache-Control':'no-store'});res.end();});
    return;
  }
  if (url.pathname === "/api/master-cover" && req.method === "GET") {
    const id=url.searchParams.get('id')||'';
    const st=require('./store');
    if(!st.isReady()){res.writeHead(503,{'Cache-Control':'no-store'});return res.end();}
    const sm=/^m[0-9a-f]{16}$/.test(id)&&(st.db.masterSimuls||[]).find(x=>x.master&&x.id===id&&x.status!=='cancelled');
    if(!sm||typeof sm.cover!=='string'||!sm.cover.startsWith('data:image/jpeg;base64,')){res.writeHead(404,{'Cache-Control':'no-store'});return res.end();}
    const b=Buffer.from(sm.cover.slice(23),'base64');
    res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':b.length,'X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=86400'});return res.end(b);
  }
  if (url.pathname === "/api/boot" && req.method === "GET") return bootReq(req, res);

  if (require("./payments.js").handle(req, res, url)) return;

  if (require("./economy.js").handle(req, res, url)) return;

  // 📱 Google Play ilovasi (TWA): sayt va ilova bir-biriga tegishli ekanini tasdiqlash — brauzer satri ko'rinmaydi.
  // Render → Environment: ANDROID_PACKAGE=uz.shashkapro.app, ANDROID_SHA256=AA:BB:...(bir nechta bo'lsa vergul bilan)
  if (url.pathname === "/.well-known/assetlinks.json") {
    const pkg = String(process.env.ANDROID_PACKAGE || "").trim();
    const fps = String(process.env.ANDROID_SHA256 || "").split(",").map(s => s.trim().toUpperCase()).filter(s => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
    if (!pkg || !fps.length) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=3600" });
    return res.end(JSON.stringify([{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: pkg, sha256_cert_fingerprints: fps } }]));
  }

  if (url.pathname === "/robots.txt" || url.pathname === "/sitemap.xml") { if (require("./seo.js").handle(req, res, url)) return; }   // 🔎 Google uchun

  if (require("./kuzatuv.js").serve(req, res, url)) return;   // kirish va qotish kuzatuvi
  if (require("./tgjs.js").serve(req, res, url, sendSmart)) return;

  if (url.pathname === "/health") {
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8"
    });

    // live — hozir ketayotgan o'yinlar soni; deploy skripti shu 0 bo'lguncha qayta ishga tushirmaydi
    let live = matches.size;
    for (const m of ["./ugroom.js", "./memroom.js"]) {
      try { for (const r of require(m).rooms.values()) if (r.status === "play") live++; } catch (e) {}
    }
    for(const r of require("./intlroom.js").rooms.values())if(!r.result)live++;
    try { live += roomsApi.liveGames(); } catch (e) {}   // zal, turnir va do'stlar o'yinlari: deploy ularni ham kutadi
    try { live += require("./lidraughts.js").playing(); } catch (e) {}   // Dragonning Lidraughts o'yini: server o'rtasida qayta yonsa soat ketadi (keyingi o'yinni ldmatch.js ushlab turadi)
    return res.end(JSON.stringify({
      ok: true,
      live,
      players: clients.size,
      matches: matches.size,
      waiting: waiting.size,
      dragon: dragonVer(),
      rooms: roomsApi.rooms.size
    }));
  }

  // Bot uchun: tugagan guruh o'yinlari natijalari (RESULTS_SECRET kerak)
  if (url.pathname === "/api/results") {
    const secret = process.env.RESULTS_SECRET;
    if (!secret || url.searchParams.get("secret") !== secret) {
      res.writeHead(403, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: false }));
    }
    const out = roomsApi.results.splice(0, roomsApi.results.length);
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ ok: true, results: out }));
  }

  if (url.pathname === "/preview.jpg") {
    return fs.readFile(path.join(__dirname, "preview.jpg"), (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=86400"
      });
      res.end(data);
    });
  }

  serveFile(req, res);
}

const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });   // 🛡 bitta xabar 64 KB dan katta bo'lmaydi
const _mg = require('./memguard.js');
_mg.reg('gzip', _gzc);
// 💓 har 30 s da ping: javob bermagan (uzilib qolgan) ulanish yopiladi va xotiradan chiqadi
setInterval(() => { const now = Date.now(); wss.clients.forEach(ws => {
  if (ws.lastPong && now - ws.lastPong > 35000) { try { ws.terminate(); } catch (e) {} return; }   // 35 s javob yo'q — uzilgan
  ws._pingAt = now; try { ws.ping(); } catch (e) {}
}); }, 5000).unref();   // 💓 har 5 s: ham tiriklik, ham kechikishni (ping) o'lchash
const WS_RATE = Number(process.env.WS_RATE || 40);   // 🛡 bitta ulanishdan soniyasiga eng ko'pi shuncha xabar

wss.on("connection", (ws, req) => {
  ws.isAlive = true; ws.lastPong = Date.now();
  ws.on("pong", () => {   // ⏱ tarmoq kechikishi: borib-kelish vaqtining yarmi (soatdan ayirish uchun)
    ws.isAlive = true; ws.lastPong = Date.now();
    if (ws._pingAt) {
      const rtt = Date.now() - ws._pingAt;
      if (rtt >= 0 && rtt < 5000) { ws.rtt = ws.rtt ? Math.round(ws.rtt * 0.7 + rtt * 0.3) : rtt; c.lagMs = Math.min(700, Math.round(ws.rtt / 2)); c.rttMs = ws.rtt; }
    }
  });
  const _rl = { t: Date.now(), n: 0, bad: 0 };
  const c = {
    id: id("player"),
    ws,
    name: "ShashkaPRO Player",
    elo: 1000,
    matchId: null
  };

  clients.set(c.id, c);

  // to'liq ro'yxat faqat register yuborgan eski sahifaga (pastda) — har yangi ulanishga butun ro'yxat yuborilmaydi
  send(ws, {
    type: "registered",
    id: c.id,
    players: [],
    requests: []
  });

  notifyPlayers();

  ws.on("message", raw => {
    ws.isAlive = true;
    { const now = Date.now(); if (now - _rl.t >= 1000) { if (_rl.n > WS_RATE) _rl.bad++; else if (_rl.bad) _rl.bad--; _rl.t = now; _rl.n = 0; }
      if (++_rl.n > WS_RATE && _rl.bad >= 5) { console.log('[ws] juda ko‘p xabar — ulanish uzildi:', (c.lb && c.lb.uid) || c.id, (req && req.headers && (req.headers['x-forwarded-for'] || '')) || ''); try { ws.terminate(); } catch (e) {} return; } }   // xabar tashlab yuborilmaydi (yurish yo'qolmasin) — faqat 5 s davom etgan oqimda uziladi
    let m;

    try {
      m = JSON.parse(raw.toString());
    } catch {
      return send(ws, {
        type: "error",
        message: "Noto‘g‘ri JSON"
      });
    }

    // 🃏 Memori: do'st bilan (mm...)
    if (require("./memroom.js").handle(c, m, clients)) return;
    if (require("./xochroom.js").handle(c, m, clients)) return;
    if (require("./ugroom.js").handle(c, m)) return;
    if (require("./duoroom.js").handle(c, m)) return;
    if (require("./rpsroom.js").handle(c, m)) return;
    if (typeof m.type === "string" && /^i100[A-Z]/.test(m.type) && require("./intlroom.js").handle(c,m)) return;
    if (require("./mgplay.js").handle(c, m)) return;   // 🎮 mini o'yinlar markazi: navbat, chaqiruv, reyting

    // 💬 Umumiy chat (pc...) xabarlari
    if (require("./pchat.js").handle(c, m, clients, send)) return;

    // Zal va turnir (lb...) xabarlari
    if (lobbyApi.handle(c, m)) return;

    // Guruh xonalari (room...) xabarlari
    if (roomsApi.handle(c, m)) {
      // Read-only spectator requests do not change player presence.
      if (m.type !== "roomLive" && m.type !== "roomPeek") notifyPlayers();
      return;
    }

    if (m.type === "register") {
      c.legacy = true;   // eski onlayn sahifa — "players" ro'yxatini shu ulanish oladi
      c.name =
        String(m.name || "ShashkaPRO Player")
          .trim()
          .slice(0, 20) ||
        "ShashkaPRO Player";

      send(ws, {
        type: "registered",
        id: c.id,
        players: playerList(),
        requests: [...requests.values()]
          .filter(r => r.toId === c.id)
          .map(r => ({
            id: r.id,
            fromId: r.fromId,
            fromName: r.fromName
          }))
      });

      notifyPlayers();
      return;
    }

    if (m.type === "gameRequest") {
      const to = clients.get(m.toId);

      if (!to || to.id === c.id) {
        return send(ws, {
          type: "error",
          message: "O‘yinchi topilmadi"
        });
      }

      if (c.matchId || to.matchId) {
        return send(ws, {
          type: "error",
          message: "O‘yinchi band"
        });
      }

      const r = {
        id: id("req"),
        fromId: c.id,
        fromName: c.name,
        toId: to.id
      };

      requests.set(r.id, r);

      send(to.ws, {
        type: "requestReceived",
        request: r
      });

      return;
    }

    if (m.type === "respondRequest") {
      const r = requests.get(m.requestId);

      if (!r || r.toId !== c.id) return;

      requests.delete(r.id);

      const from = clients.get(r.fromId);

      if (!from) return;

      send(from.ws, {
        type: "requestRemoved",
        requestId: r.id
      });

      if (
        m.accept &&
        !c.matchId &&
        !from.matchId
      ) {
        makeMatch(from, c);
      }

      return;
    }

    if (m.type === "randomMatch") {
      if (c.matchId) {
        return send(ws, {
          type: "error",
          message: "Siz allaqachon o‘yindasiz"
        });
      }

      waiting.add(c.id);

      const candidate = [...waiting]
        .map(x => clients.get(x))
        .find(
          x =>
            x &&
            x.id !== c.id &&
            !x.matchId
        );

      if (candidate) {
        makeMatch(candidate, c);
      } else {
        send(ws, {
          type: "waiting",
          message: "Raqib kutilmoqda..."
        });

        notifyPlayers();
      }

      return;
    }

    if (m.type === "move") {
      const match = matches.get(m.matchId);

      if (!match || match.finished) {
        return send(ws, {
          type: "error",
          message: "O‘yin topilmadi"
        });
      }

      const side =
        match.whiteId === c.id
          ? "white"
          : match.blackId === c.id
            ? "black"
            : null;

      if (!side) {
        return send(ws, {
          type: "error",
          message: "Bu o‘yinda siz yo‘qsiz"
        });
      }

      if (side !== match.turn) {
        return send(ws, {
          type: "error",
          message: "Hozir navbat sizniki emas"
        });
      }

      match.turn =
        match.turn === "white"
          ? "black"
          : "white";

      const white = clients.get(match.whiteId);
      const black = clients.get(match.blackId);

      const msg = {
        type: "move",
        matchId: match.id,
        move: m.move,
        turn: match.turn
      };

      send(white?.ws, msg);
      send(black?.ws, msg);

      return;
    }

    if (m.type === "finishMatch") {
      const match = matches.get(m.matchId);

      if (!match) return;

      if (
        match.whiteId !== c.id &&
        match.blackId !== c.id
      ) return;

      let winner = m.winner;

      if (
        winner !== "white" &&
        winner !== "black"
      ) {
        winner =
          match.whiteId === c.id
            ? "black"
            : "white";
      }

      finishMatch(match, winner);
      return;
    }

    if (m.type === "leaveMatch") {
      const match = matches.get(m.matchId);

      if (!match) return;

      if (
        match.whiteId !== c.id &&
        match.blackId !== c.id
      ) return;

      const winner =
        match.whiteId === c.id
          ? "black"
          : "white";

      finishMatch(match, winner);
      return;
    }
  });

  ws.on("close", () => {
    try { require("./memroom.js").onClose(c); } catch (e) {}
    try { require("./xochroom.js").onClose(c); } catch (e) {}
    try { require("./ugroom.js").onClose(c); } catch (e) {}
    try { require("./duoroom.js").onClose(c); } catch (e) {}
    try { require("./rpsroom.js").onClose(c); } catch (e) {}
    try { require("./intlroom.js").onClose(c); } catch (e) {}
    try { require("./mgplay.js").onClose(c); } catch (e) {}
    leaveClient(c);
    roomsApi.onClose(c);
    lobbyApi.onClose(c);
  });

  ws.on("error", () => {});
});

// 🐉 Dragon dvigateli server yonganda oldindan yig'iladi — birinchi o'yinchi kutmasin. /health: 2 — yangi, 1 — zaxira, 0 — tayyor emas
function dragonVer() { const m = require.cache[path.join(__dirname, "dragonai.js")]; try { return m && m.exports.isReady() ? m.exports.version() : 0; } catch (e) { return 0; } }
if (process.env.DRAGON_WARM !== "0") setTimeout(() => { try { require("./dragonai.js"); } catch (e) { console.log("[Dragon]", e.message); } }, 8000).unref();
{ const go = n => { const st = require("./store"); if (!st.isReady() && n) return void setTimeout(go, 3000, n - 1).unref(); require("./pzbooks.js").warm().catch(e => console.log("[pz] tayyorlash:", e.message)); }; setTimeout(go, 12000, 40).unref(); }   // masalalar ro'yxati oldindan tayyorlanadi
if (process.env.TGJS !== "0") require("./tgjs.js").start();   // ⚡ Telegram skriptining o'z nusxasi
server.listen(PORT, HOST, () => {
  try { require('./videosrv.js'); } catch (e) {}   // tugallanmagan videolar davom etadi
  try { require('./sovga.js'); } catch (e) {}   // tugallanmagan sovg'a yuborish davom etadi
  try { require('./bazapoz.js').boot(); } catch (e) { console.log('[baza]', e.message); }   // partiyalar bazasi: alohida jarayon
  console.log("");
  console.log("================================");
  console.log("   ShashkaPRO Online Server");
  console.log("================================");
  console.log("Server: http://" + HOST + ":" + PORT);
  console.log("WebSocket: ws://" + HOST + ":" + PORT);
  console.log("================================");
});

try { _mg.setRefs({ wss, rooms: { count: () => roomsApi.rooms.size } }); _mg.start(); } catch (e) { console.log('[xotira]', e.message); }
setInterval(() => {
  const m = process.memoryUsage();
  var _t = 0, _e = 0; try { var _f = require('fs'); _f.readdirSync('/proc').forEach(function (d) { if (!/^\d+$/.test(d)) return; try { var r = +_f.readFileSync('/proc/' + d + '/statm', 'utf8').split(' ')[1] * 4096; _t += r; if (/bridge|Kesto/i.test(_f.readFileSync('/proc/' + d + '/cmdline', 'utf8'))) _e += r; } catch (e) {} }); } catch (e) {}
  console.log('RAM: rss=' + ((m.rss / 1048576) | 0) + 'MB heap=' + ((m.heapUsed / 1048576) | 0) + 'MB ext=' + ((m.external / 1048576) | 0) + 'MB ab=' + ((m.arrayBuffers / 1048576) | 0) + 'MB jami=' + ((_t / 1048576) | 0) + 'MB dvigatel=' + ((_e / 1048576) | 0) + 'MB ' + (function () { try { return _mg.line(_mg.snap()); } catch (e) { return ''; } })());
}, 60000);
