// bot.js — /new buyrug'i va inline rejim: yangi xona havolasini yuboradi.
// Qo'shimcha kutubxona kerak emas (Node 18+). Long polling ishlatadi.
//
// Render Environment:
//   BOT_TOKEN    = BotFather bergan token (allaqachon bor)
//   BOT_USERNAME = DraughtsPRObot   (@ belgisiz)
//   APP_NAME     = play             (/newapp dagi short name)
//
// Ulash: server.js ning eng tepasiga  require("./bot.js");  qo'shing.

const crypto = require("crypto");
const pay = require("./payments.js");

const TOKEN = process.env.BOT_TOKEN;
const BOT = process.env.BOT_USERNAME || "DraughtsPRObot";
const APP = process.env.APP_NAME || "play";

if (!TOKEN) {
  console.log("[bot] BOT_TOKEN yo'q — bot ishga tushmadi");
} else {
  start();
}

function api(method, params) {
  return fetch("https://api.telegram.org/bot" + TOKEN + "/" + method, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params || {}),
    ...(method === "getUpdates" ? { signal: AbortSignal.timeout(40000) } : method === "answerCallbackQuery" ? { signal: AbortSignal.timeout(6000) } : {})
  }).then(r => r.json());
}

// Xona nomi: faqat harf va raqam, 8 belgi (rooms.js dagi ROOM_RE ga mos)
function newRoomId() {
  const abc = "abcdefghijkmnpqrstuvwxyz23456789";
  const b = crypto.randomBytes(8);
  let s = "";
  for (let i = 0; i < 8; i++) s += abc[b[i] % abc.length];
  return s;
}

function roomLink(id) {
  return "https://t.me/" + BOT + "/" + APP + "?startapp=" + id;
}

setTimeout(() => { try { require('./grp.js').setLink(roomLink); } catch (e) {} }, 0);
function playMarkup(id) {
  return { inline_keyboard: [[{ text: "🎮 O‘ynash", url: roomLink(id) }]] };
}

const TEXT = "🎮 Shashka — yangi xona tayyor!\nBirinchi kirgan oq, ikkinchisi qora, qolganlar tomoshabin.";

function kbFor(msg) {
  if (!msg.chat || msg.chat.type !== "private") return undefined;
  const L = "https://t.me/" + BOT + "/" + APP + "?startapp=go_";
  return {
    inline_keyboard: [
      [{ text: "🎮 Shashka Mini App", url: L + "main", style: "primary" }],
      [{ text: "Telegram doskasi · 5+3", callback_data: "gb:open" }],
      [{ text: "👤 Profil", callback_data: "g:p" }],
      [{ text: "🧩 Masala yechish", url: L + "puz", style: "success" }],
      [{ text: "🤖 AI bilan o‘ynash", url: L + "ai", style: "primary" }],
      [{ text: "Tosh do‘koni", url: roomLink("shop_ochish"), style: "success" }],
      ...(msg.from && !require("./notify.js").allowed(msg.from.id,"weekly") ? [[{text:"🔔 Haftalik chiroyli o‘yinga obuna",callback_data:"nf:on:weekly"}]] : [])
    ]
  };
}

async function saveBanner(msg) {
  const f = msg.animation || msg.video || msg.document;
  const tok = process.env.BOT_TOKEN;
  const info = await api("getFile", { file_id: f.file_id });
  const fp = info && info.result && info.result.file_path;
  if (!fp) return null;
  const buf = Buffer.from(await (await fetch("https://api.telegram.org/file/bot" + tok + "/" + fp)).arrayBuffer());
  const fd = new FormData();
  fd.append("chat_id", String(msg.chat.id));
  fd.append("animation", new Blob([buf]), /\.gif$/i.test(fp) ? "banner.gif" : "banner.mp4");
  const r = await (await fetch("https://api.telegram.org/bot" + tok + "/sendAnimation", { method: "POST", body: fd })).json();
  const a = r && r.result && (r.result.animation || r.result.video || r.result.document);
  if (!a) return null;
  const st = require("./store.js");
  st.db.banner = a.file_id; st.save();
  return a.file_id;
}

async function onMessage(msg) {
  if (msg.chat && msg.chat.type === "private" && msg.from) {
    const _adm = (process.env.ADMIN_IDS || "").split(",").map(x => x.trim()).filter(Boolean).includes(String(msg.from.id));
    if(_adm&&/^\/reelmusic(?:@\w+)?(?:\s|$)/i.test(msg.caption||'')){try{const r=await require('./weeklysrv').musicFromTelegram(msg,api);await api('sendMessage',{chat_id:msg.chat.id,text:r.ok?'✅ Musiqa Reels kutubxonasiga saqlandi.':'Audio fayl 4 MB dan oshmasin (MP3, M4A, WAV).'});}catch(e){await api('sendMessage',{chat_id:msg.chat.id,text:'Musiqa saqlanmadi: '+String(e.message).slice(0,100)});}return;}
    if (_adm&&/^\/reelmusic(?:@\w+)?$/i.test(msg.text||'')){await api('sendMessage',{chat_id:msg.chat.id,text:'MP3, M4A yoki WAV faylni 4 MB gacha /reelmusic Musiqa nomi izohi bilan yuboring. Faqat foydalanish huquqingiz bor audiolarni yuklang.'});return;}
    if (!_adm && /^\/banner/i.test(msg.caption || "")) { await api("sendMessage", { chat_id: msg.chat.id, text: "⛔ Admin emassiz. Sizning ID: " + msg.from.id + "\nADMIN_IDS: " + (process.env.ADMIN_IDS || "(bo‘sh)") }); return; }
    if (_adm && (msg.animation || msg.video || msg.document) && /^\/banner/i.test(msg.caption || "")) {
      let fid = null;
      try { fid = await saveBanner(msg); } catch (e) { console.log("banner xato:", e.message); }
      await api("sendMessage", { chat_id: msg.chat.id, text: fid ? "✅ Banner saqlandi. /start yozib ko‘ring.\n\nDoimiy bo‘lishi uchun Render → Environment ga BANNER_FILE_ID qiymatini qo‘ying:\n" + fid : "⚠️ Banner saqlanmadi. Fayl MP4 yoki GIF bo‘lsin (20 MB gacha)." });
      return;
    }
    // 💬 admin taklif/shikoyat xabariga «Reply» qilsa — javob foydalanuvchiga boradi
    const _rp = msg.reply_to_message;
    if (_adm && _rp && msg.text && /^💬 Taklif\/shikoyat/.test(_rp.text || "")) {
      const _m = (_rp.text || "").match(/#(\d{3,})/);
      if (_m) {
        let ok = false;
        try { const r = await api("sendMessage", { chat_id: _m[1], text: "📩 Dasturchidan javob:\n\n" + msg.text.slice(0, 3500) + "\n\n💬 Yana yozish: Menyu → Taklif va shikoyatlar" }); ok = !!(r && r.ok !== false); } catch (e) {}
        if (ok) try { require("./support.js").recordAdminReply(_m[1], msg.text.slice(0, 1500)); } catch (e) {}   // yozishmaga ham yoziladi
        await api("sendMessage", { chat_id: msg.chat.id, text: ok ? "✅ Javob yuborildi" : "⚠️ Yuborilmadi (foydalanuvchi botni bloklagan bo‘lishi mumkin)", reply_to_message_id: msg.message_id });
        return;
      }
    }
    if (_adm && /^\/backup\b/i.test(msg.text || "")) {
      const ok = await require("./store.js").tgBackup(msg.chat.id).catch(e => { console.log("backup xato:", e.message); return false; });
      if (!ok) await api("sendMessage", { chat_id: msg.chat.id, text: "⚠️ Zaxira yuborilmadi." });
      return;
    }
    if (_adm && !msg.document && /^\/restore\b/i.test(msg.text || "")) {
      const st = require("./store.js"), day = (msg.text.split(/\s+/)[1] || "").trim();
      try {
        if (!day) { const l = await st.backups(); await api("sendMessage", { chat_id: msg.chat.id, text: "Bazadagi zaxiralar:\n" + (l.join("\n") || "(yo‘q)") + "\n\nTiklash: /restore 2026-10-28\nYoki .json.gz faylni «/restore» izohi bilan yuboring." }); return; }
        await api("sendMessage", { chat_id: msg.chat.id, text: "⏳ " + day + " zaxirasidan tiklanmoqda. Server 1–2 daqiqada qayta ishga tushadi." });
        await st.restoreDay(day);
      } catch (e) { await api("sendMessage", { chat_id: msg.chat.id, text: "❌ " + e.message }); }
      return;
    }
    if (_adm && msg.document && /^\/restore\b/i.test(msg.caption || "")) {
      try {
        const info = await api("getFile", { file_id: msg.document.file_id });
        const fp = info && info.result && info.result.file_path;
        if (!fp) throw new Error("fayl 20 MB dan katta yoki yuklab bo‘lmadi");
        let buf = Buffer.from(await (await fetch("https://api.telegram.org/file/bot" + process.env.BOT_TOKEN + "/" + fp)).arrayBuffer());
        if (buf[0] === 0x1f && buf[1] === 0x8b) buf = require("zlib").gunzipSync(buf);
        const obj = JSON.parse(buf.toString("utf8"));
        const n = Object.keys((obj && obj.users) || {}).length;
        await api("sendMessage", { chat_id: msg.chat.id, text: "⏳ Tiklanmoqda: " + n + " foydalanuvchi, " + ((obj.puzzles || []).length) + " masala. Server 1–2 daqiqada qayta ishga tushadi." });
        await require("./store.js").restore(obj);
      } catch (e) {
        await api("sendMessage", { chat_id: msg.chat.id, text: "❌ Tiklanmadi: " + e.message });
      }
      return;
    }
    if (_adm && /^\/bannerdel/i.test(msg.text || "")) {
      const st = require("./store.js"); delete st.db.banner; st.save();
      await api("sendMessage", { chat_id: msg.chat.id, text: "🗑 Banner o‘chirildi (BANNER_FILE_ID bo‘lsa, uni ham Renderdan o‘chiring)." });
      return;
    }
  }
  const text = (msg.text || "").trim();
  if (msg.chat && msg.chat.type === 'private' && /^\/sovga/i.test(msg.text || msg.caption || '')) { if (await require('./sovga.js').cmd(msg)) return; }   // bayram sovg'asi (admin)
  if(msg.chat&&msg.chat.type==='private'&&msg.from&&require('./campaign-live').enabled()){
    const admin=(process.env.ADMIN_IDS||'').split(',').map(x=>x.trim()).filter(Boolean).includes(String(msg.from.id));
    if(admin&&msg.photo&&/^\/aksiyabanner(?:@\w+)?(?:\s|$)/i.test(msg.caption||'')){
      const st=require('./store');if(!st.isReady()){await api('sendMessage',{chat_id:msg.chat.id,text:'Baza tayyor emas.'});return;}
      st.db.campaignDec26Banner=msg.photo[msg.photo.length-1].file_id;st.save();
      await api('sendMessage',{chat_id:msg.chat.id,text:'Banner saqlandi. /aksiyasinov — faqat o‘zingizga sinov xabari.'});return;
    }
    if(admin&&/^\/aksiyaelon(?:@\w+)?$/i.test(text)){
      const C=require('./campaign-live'),st=require('./store');
      const photo=st.db.campaignDec26Banner||process.env.CAMPAIGN_DEC26_BANNER_FILE_ID;
      C.broadcast({store:st,api,admin:String(msg.from.id),bot:BOT,app:APP,photo}).then(r=>api('sendMessage',{chat_id:msg.chat.id,text:'Aksiya e’loni: yuborildi '+r.sent+', o‘tkazildi '+r.skipped+', yetmadi '+r.failed})).catch(e=>api('sendMessage',{chat_id:msg.chat.id,text:'Aksiya e’loni: '+e.message})).catch(()=>{});
      return;
    }
    const postCmd=/^\/aksiyapost(?:@\w+)?(?:\s+([\s\S]*))?$/i.exec(text);
    if(postCmd){
      if(!admin){await api('sendMessage',{chat_id:msg.chat.id,text:'Faqat admin uchun.'});return;}
      const C=require('./campaign-live'),st=require('./store');
      if(!st.isReady()){await api('sendMessage',{chat_id:msg.chat.id,text:'Baza tayyor emas.'});return;}
      const body=(postCmd[1]||'').trim();
      try{
        if(!body){const current=await C.getPost(st);await api('sendMessage',{chat_id:msg.chat.id,text:'Postni o‘zgartirish uchun /aksiyapost va yangi matnni bitta xabarda yuboring. **qalin** shakli ishlaydi. 800 belgigacha. /aksiyapost reset — standart matn.\n\nHozirgi matn:\n'+current});return;}
        await C.savePost(st,body==='reset'?null:body);
        await api('sendMessage',{chat_id:msg.chat.id,text:'✅ Post saqlandi. /aksiyasinov orqali ko‘ring.'});
      }catch(e){await api('sendMessage',{chat_id:msg.chat.id,text:'Post saqlanmadi: '+e.message});}
      return;
    }
    if(admin&&/^\/aksiyasinov(?:@\w+)?$/i.test(text)){
      const C=require('./campaign-live'),st=require('./store');if(!st.isReady()){await api('sendMessage',{chat_id:msg.chat.id,text:'Baza tayyor emas.'});return;}
      try{
        const post=await C.getPost(st),photo=st.db.campaignDec26Banner||process.env.CAMPAIGN_DEC26_BANNER_FILE_ID;
        const m=C.message(String(msg.from.id),BOT,APP,photo,true,post);
        const r=await api(m.method,m.body);
        if(!r||!r.ok)await api('sendMessage',{chat_id:msg.chat.id,text:'Namuna yuborilmadi: '+String(r?.description||'Telegram xatosi').slice(0,200)});
      }catch(e){await api('sendMessage',{chat_id:msg.chat.id,text:'Namuna yuborilmadi: '+e.message});}
      return;
    }
  }
  // Telegramdan tashqarida (sayt / Play Market ilovasi) kirishni tasdiqlash
  const _lg = /^\/start(?:@\w+)?\s+login_([A-Za-z0-9]{10,40})$/.exec(text);
  if (_lg && msg.chat && msg.chat.type === "private" && msg.from) {
    const P = require("./weblogin.js").botStart(_lg[1], msg.from);
    if (!P) { await api("sendMessage", { chat_id: msg.chat.id, text: "⌛ Kirish havolasi eskirgan. Ilovada «Telegram orqali kirish» tugmasini qaytadan bosing." }); return; }
    await api("sendMessage", { chat_id: msg.chat.id, text: "🔐 ShashkaPRO ilovasiga yoki saytiga kirish so‘raldi.\n\nBu siz bo‘lsangiz — «✅ Ha, kiraman» ni bosing.\n⚠️ Agar bu havolani sizga boshqa odam yuborgan bo‘lsa, BOSMANG — u sizning hisobingizga kirib oladi.", reply_markup: { inline_keyboard: [[{ text: "✅ Ha, kiraman", callback_data: "lg:" + _lg[1], style: "success" }], [{ text: "❌ Yo‘q, bu men emas", callback_data: "lgno:" + _lg[1] }]] } });
    return;
  }
  if (/^\/start(?:@\w+)?\s+top50$/i.test(text) && msg.chat && msg.chat.type === "private" && msg.from) {
    await require("./grp.js").cmdTop(msg); return;
  }
  if (/^\/start(?:@\w+)?\s+igcode$/i.test(text) && msg.chat && msg.chat.type === "private" && msg.from) { await require("./igpost.js").sendCode(msg.chat.id, msg.from); return; }   // 🎬 guruhdagi «Kodni olish»
  const _sh = /^\/start(?:@\w+)?\s+sh_([A-Za-z0-9_]{2,40})$/.exec(text);   // 📤 kanal postidagi «Do'stga yuborish»
  if (_sh && msg.chat && msg.chat.type === "private" && msg.from) { await require("./kanal.js").shareStart(msg.chat.id, msg.from, _sh[1]); return; }
  const _go = { "🎮 Shashka Mini App": ["Shashka Mini App", "main"], "🧩 Masala yechish": ["Masalalar", "puz"], "🤖 AI bilan o‘ynash": ["AI bilan o‘yin", "ai"] }[text];
  if (_go) {
    try { await api("deleteMessage", { chat_id: msg.chat.id, message_id: msg.message_id }); } catch (e) {}
    try { const rm2 = await api("sendMessage", { chat_id: msg.chat.id, text: "⏳", reply_markup: { remove_keyboard: true } }); if (rm2 && rm2.result) await api("deleteMessage", { chat_id: msg.chat.id, message_id: rm2.result.message_id }); } catch (e) {}
    await api("sendMessage", { chat_id: msg.chat.id, text: "Shashka o‘ynash uchun 👇", reply_markup: kbFor(msg) });
    return;
  }
  if (!text.startsWith("/")) return;
  // /new yoki /new@DraughtsPRObot
  const cmd = text.split(/\s+/)[0].split("@");
  if (cmd[1] && cmd[1].toLowerCase() !== BOT.toLowerCase()) return; // boshqa botga
  const name = cmd[0].toLowerCase();

  if (name === "/paysupport") {   // 💳 Telegram talabi: to'lov bo'yicha yordam
    const t = text.split(/\s+/).slice(1).join(" ").trim();
    if (!t) { await api("sendMessage", { chat_id: msg.chat.id, text: "💳 To‘lov bo‘yicha yordam\n\nMuammoni bitta xabarda shunday yozing:\n/paysupport nima sotib oldingiz, qachon va nima bo‘ldi\n\nAdminlar ko‘rib chiqib javob berishadi. Noto‘g‘ri yechilgan Stars qaytariladi." }); return; }
    for (const a of (process.env.ADMIN_IDS || "").split(",").map(s => s.trim()).filter(Boolean)) {
      const u = require("./store.js").users()[String(msg.from.id)] || {};
      await api("sendMessage", { chat_id: a, text: "💳 /paysupport — " + (msg.from.first_name || "") + " (" + msg.from.id + ")\n" + t.slice(0, 900) + "\n\nOxirgi to‘lovlar:\n" + ((u.payLog || []).slice(-5).map(x => x.k + " " + x.s + "⭐ " + new Date(x.t).toISOString().slice(0, 10) + (x.ref ? " (qaytarilgan)" : "") + "\n" + x.c).join("\n") || "yo‘q") + "\n\nQaytarish: /refund " + msg.from.id + " <charge_id>" });
    }
    await api("sendMessage", { chat_id: msg.chat.id, text: "✅ Xabaringiz adminlarga yuborildi. Tez orada javob beriladi." });
    return;
  }
  if(name==='/weeklyon'||name==='/weeklyoff'){await require('./weeklysrv').chatCommand(msg,name==='/weeklyon',text.split(/\s+/).slice(1).join(' '),api);return;}
  if (name === "/kanal") { if (await require("./kanal.js").cmd(msg, text)) return; }   // 📣 kanal masalalari (admin)
  if (name === "/reel") { if (await require("./reelgen.js").cmd(msg, text)) return; }   // 🎬 Instagram Reels videosi (admin)
  if (name === "/igpost") { if (await require("./igpost.js").cmd(msg, text)) return; }   // 🎬 video xabarlari: holat / sinov / yubor
  if (name === "/igtoken" || name === "/ig") { if (await require("./igsync.js").cmd(msg, text, name)) return; }   // 📸 Instagram API: kalit va holat (admin, shaxsiy chat)
  if (name === "/kesh") { if (await require("./memguard.js").cmd(msg, text)) return; }   // 🧹 xotira va keshlar (admin)
  if (name === "/kirish") { if (await require("./kuzatuv.js").cmd(msg, text)) return; }   // kirish va qotish kuzatuvi (admin)
  if (name === "/yangila") { if (await require("./mastersend.js").cmd(msg)) return; }   // ♛ guruhdagi eski master-klass e'lonini yangilash (admin, javob qilib)
  if (name === "/elon") { if (await require("./elon.js").cmd(msg, text)) return; }   // 📣 admin e'loni
  if (name === "/xatolar") {   // faqat admin: oxirgi server xatolari
    if (!(process.env.ADMIN_IDS || "").split(",").map(s => s.trim()).includes(String(msg.from.id))) return;
    await api("sendMessage", { chat_id: msg.chat.id, text: require("./alert.js").list(), parse_mode: "HTML" });
    return;
  }
  if (name === "/refund") {   // faqat admin: /refund <uid> <charge_id>
    if (!(process.env.ADMIN_IDS || "").split(",").map(s => s.trim()).includes(String(msg.from.id))) return;
    const a = text.split(/\s+/);
    if (!a[1] || !a[2]) { await api("sendMessage", { chat_id: msg.chat.id, text: "Foydalanish: /refund <uid> <charge_id>" }); return; }
    await api("sendMessage", { chat_id: msg.chat.id, text: await require("./premium.js").refund(a[1], a[2]) });
    return;
  }
  if (name === "/profil") { await require("./grp.js").cmdProfile(msg); return; }
  if (name === "/top" || name === "/reyting") { await require("./grp.js").cmdTop(msg); return; }
  if (name === "/kubok") { await require("./grp.js").cmdTour(msg, text.split(/\s+/).slice(1).join(" ")); return; }
  if (name === "/efir") { await require("./tvgrp.js").cmd(msg); return; }   // 📺 jonli efir (admin)
  if (name === "/shashkapro") {
    if (!msg.chat || !['group','supergroup'].includes(msg.chat.type)) return;
    if (typeof global.__spGroupCommand === 'function') {
      const error = await global.__spGroupCommand(msg);
      if(error) console.log('[shashkapro command]',error);
    }
    return;
  }
  if (["/ugolki", "/xotira", "/gomoku", "/go"].includes(name)) {   // 🎮 mini o'yin: shu guruh + belgilangan guruhlar + ilovadagi zal
    if (!msg.chat || !['group','supergroup'].includes(msg.chat.type)) return;
    try { const e = await require('./mgplay.js').groupCommand(msg, { "/ugolki": "ug", "/xotira": "mm", "/gomoku": "gomoku", "/go": "go" }[name], text.split(/\s+/).slice(1).join(" ")); if (e) { const r = await api("sendMessage", { chat_id: msg.chat.id, text: e, disable_notification: true }); if (r && r.result) setTimeout(() => api("deleteMessage", { chat_id: msg.chat.id, message_id: r.result.message_id }).catch(() => {}), 8000); } } catch (e) { console.log('[mg buyruq]', e.message); }
    return;
  }
  if (name === "/raqib") { await require("./gboard.js").cmdSeek(msg); return; }
  if (name === "/stop") { await require("./gboard.js").cmdStop(msg); return; }
  if (name === "/doska") { await require("./gboard.js").cmd(msg); return; }   // 🎲 tugmali doska
  if (name === "/doskastat") { await api("sendMessage", { chat_id: msg.chat.id, text: require("./gboard.js").stat() }); return; }   // 📈 o'lchov
  if (name === "/new" || name === "/shashka") {   // 🎞 GIF karta; xonadagi o'yin reytingga yoziladi (chatrate.js)
    const CR = require("./chatrate.js"), id = CR.newId();
    await CR.sendCard(msg.chat.id, TEXT + "\nNatija reytingga yoziladi.", playMarkup(id));
  } else if (name === "/start" || name === "/help") {
    if (msg.chat.type === "private") {
      const _bn = process.env.BANNER_FILE_ID || require("./store.js").db.banner;
      if (_bn) {
        try {
          const _rm = await api("sendMessage", { chat_id: msg.chat.id, text: "⏳", reply_markup: { remove_keyboard: true } });
          if (_rm && _rm.result) await api("deleteMessage", { chat_id: msg.chat.id, message_id: _rm.result.message_id });
        } catch (e) {}
        try {
          const _ra = await api("sendAnimation", { chat_id: msg.chat.id, animation: _bn, caption: "Shashka o‘ynash uchun 👇", reply_markup: kbFor(msg) });
          if (_ra && _ra.ok !== false) return;
        } catch (e) {}
      }
    }
    if (msg.chat.type === "private") {
      try {
        const rm = await api("sendMessage", { chat_id: msg.chat.id, text: "⏳", reply_markup: { remove_keyboard: true } });
        if (rm && rm.result) await api("deleteMessage", { chat_id: msg.chat.id, message_id: rm.result.message_id });
      } catch (e) {}
    }
    {
      const _sm = { chat_id: msg.chat.id, text: msg.chat.type === "private" ? "Shashka o‘ynash uchun 👇" : "Shashka o‘ynash uchun /new yozing — yangi xona havolasi yuboriladi.\nGuruhda ham ishlaydi. Yoki istalgan chatda @" + BOT + " deb yozing.", reply_markup: kbFor(msg) };
      let _rs = null;
      if (msg.chat.type === "private") { try { _rs = await api("sendMessage", Object.assign({ message_effect_id: "5046509860389126442" }, _sm)); } catch (e) {} }
      if (!_rs || _rs.ok === false) await api("sendMessage", _sm);
    }
  }
}

async function onInline(q) {
  const controls = require('./telegraminlinegames');
  { const kr = require('./kanal.js').inlineResults(q); if (kr) { await api('answerInlineQuery', { inline_query_id: q.id, cache_time: 0, is_personal: true, results: kr }); return; } }   // 📤 kanal masalasini do'stga yuborish
  const id = require("./chatrate.js").newId(), G = require("./gcard.js"), from = String((q.from && (q.from.first_name || q.from.username)) || "").slice(0, 30);   // imzoli nom: o'yin reytingga yoziladi
  const o = G.parseOpt(q.query), tcC = (o.tc || "").replace("+", "p").replace(".", "d");
  const results = [];
  const ph = G.url(id, from, 0);
  const side = o.col === "b" ? "⚪ oq" : o.col === "r" ? "tasodifiy rang" : "⚫ qora", mine = o.col === "b" ? "⚫ qora" : o.col === "r" ? "tasodifiy" : "⚪ oq";
  // 🎮 Shashka kartasi: bir bosishda yuboriladi (article + katta rasm, xuddi Xotira kabi); doska — boshlang‘ich rasm
  const shImg = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '') + '/api/gstart.jpg?u=' + encodeURIComponent(String(q.from.id));
  if (controls.allowed('mini') && shImg.startsWith('http')) results.push({
    type: 'article', id: 's_' + id + '_' + (tcC || '0') + '_' + o.col, thumbnail_url: shImg, thumbnail_width: 1000, thumbnail_height: 700,
    title: '🎮 Shashka o‘ynash' + (o.tc ? ' · ' + o.tc : ''), description: 'Siz: ' + mine + ' · birinchi kirgan raqib bo‘ladi. Masalan: 3+2 qora',
    input_message_content: { message_text: '🎮 <b>Shashka o‘ynash</b>' + (o.tc ? ' · ⏱ ' + o.tc : '') + '\n🎯 <b>' + from.replace(/[<>&]/g, '') + '</b> raqib qidiryapti — bosing va o‘ynang! 👇\nNatija reytingga yoziladi.', parse_mode: 'HTML', link_preview_options: { url: shImg, prefer_large_media: true, show_above_text: true } },
    reply_markup: { inline_keyboard: [[{ text: '▶ O‘yinga kirish', url: roomLink(id) }]] }
  });
  const c100 = require('./intlcard.js').inline(q);   // 100 katakli: Shashkadan keyingi qator, «100» yozilsa — birinchi
  if (c100) { if (c100.first) results.unshift(c100.result); else results.push(c100.result); }
  // Telegram ichida tugmali doska — mavjud Mini App kartasi bilan yonma-yon.
  const gbImg = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '') + '/api/gstart.jpg?style=telegram&v=1';
  const gb = require('./gboard.js').inlineResult(id, o, gbImg);
  if (controls.allowed('board')) { if (/doska|telegram|goplay|доска/i.test(String(q.query || ''))) results.unshift(gb); else results.push(gb); }
  // 🧠 Xotira kartasi
  const mq = String(q.query || ""), msz = /6\s*[x×х]\s*6/i.test(mq) ? "6x6" : "4x6", mtcF = /\b([235])\s*\+\s*([23])\b/.exec(mq), mtc = mtcF && /^(2\+2|3\+2|5\+3)$/.test(mtcF[1] + '+' + mtcF[2]) ? mtcF[1] + '+' + mtcF[2] : /\b30\s*s/i.test(mq) ? 30 : /\b20\s*s/i.test(mq) ? 20 : /\b10\s*s/i.test(mq) ? 10 : /2\s*(m|daq)|blitz|⚡/i.test(mq) ? -120 : 30;   // ⏱ odatiy — 30 s; stolga birinchi kirgan o'zgartira oladi
  const mcode = (() => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", bb = crypto.randomBytes(6); let s = ""; for (let i = 0; i < 6; i++) s += a[bb[i] % a.length]; return s; })();
  const mrom = /romant|sevgi|yurak|gul|роман/i.test(mq);
  if (controls.allowed('memory')) try { require('./memroom.js').remember(mcode, { uid: String(q.from.id), name: from.slice(0, 20) || 'O‘yinchi', size: msz, tc: mtc, theme: mrom ? 'romantic' : 'animals', link: roomLink('mm_' + mcode) }); } catch (e) {}   // «tanlandi» xabari kelmasa ham karta ishlasin
  const mph = G.mmUrl(mcode, 0, from, mrom), mres = mph && {
    // rasmli havola (article): Telegram oldindan ko'rsatmasdan, bir bosishda yuboradi; rasm xabar ustida katta ko'rinadi
    type: "article", id: "m_" + mcode + "_" + msz + "_" + String(mtc).replace("+", "p") + (mrom ? "_r" : ""), thumbnail_url: mph, thumbnail_width: 1000, thumbnail_height: 700,
    input_message_content: { message_text: G.MM_CAP, link_preview_options: { url: mph, prefer_large_media: true, show_above_text: true } },
    title: (mrom ? "🌹 Xotira · Romantik · " : "🧠 Xotira o‘ynash · ") + msz.replace("x", "×"), description: "Juftliklarni topish o‘yini · birinchi kirgan raqib bo‘ladi. Masalan: xotira romantik 6x6 2+2",
    reply_markup: { inline_keyboard: [[{ text: "▶ O‘yinga kirish", url: roomLink("mm_" + mcode) }]] }
  };
  if (controls.allowed('memory') && mres) { if (/xotira|memori|памят|romant/i.test(mq)) results.unshift(mres); else results.push(mres); }
  // 🏁♟⚪⭕🔄 boshqa 2 kishilik o'yinlar kartasi: guruhda birinchi bosgan — raqib
  try {
    const UGL = [['ug', /ugolk|уголк|burchak/i, 'Ugolki', '12 dona · burchakdan burchakka'], ['go', /\bgo\b|го\b/i, 'Go 9×9', 'Hudud uchun kurash'], ['gomoku', /gomoku|гомоку|5\s*talik/i, 'Gomoku', '5 tasini qatorga tering']];   // ♟ Shaxmat, 🔄 Poddavki va ✊ Tosh-qaychi-qog'oz olib tashlangan
    const tm = /(\d{1,2})\s*\+\s*(\d{1,2})/.exec(mq), base = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
    if (base) for (const [g, re, nm, ds] of UGL) {
      if (!controls.allowed(g)) continue;
      const mod = require(g === 'ug' ? './ugroom.js' : './duoroom.js'), ic = { ug: '🏁', chess: '♟', go: '⚪', gomoku: '⭕', pod: '🔄' }[g];
      const tc0 = tm && ['1+1', '3+2', '5+3', '10+5', '10+0'].includes(tm[1] + '+' + tm[2]) ? tm[1] + '+' + tm[2] : /vaqtsiz|∞/i.test(mq) ? '0' : g === 'go' ? '5+3' : '3+2';
      const code = (() => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", bb = crypto.randomBytes(6); let x = ""; for (let i = 0; i < 6; i++) x += a[bb[i] % a.length]; return x; })();
      const link = roomLink(g === 'ug' ? 'ug_' + code : 'du_' + g + '_' + code), img = base + '/img/gc/' + g + '.jpg';
      mod.remember(code, { uid: String(q.from.id), name: from.slice(0, 20) || 'O‘yinchi', g: g === 'ug' ? undefined : g, tc: tc0, link, img });
      const r0 = { type: 'article', id: 'u_' + g + '_' + code, thumbnail_url: img, thumbnail_width: 1000, thumbnail_height: 700, title: ic + ' ' + nm + ' o‘ynash · ' + (tc0 === '0' ? '∞' : tc0), description: ds + ' · birinchi kirgan raqib bo‘ladi. Masalan: ' + nm.split(' ')[0].toLowerCase() + ' 5+3',
        input_message_content: { message_text: ic + ' ' + nm + ' · ⏱ ' + (tc0 === '0' ? '∞' : tc0) + '\n🎯 <b>' + from.replace(/[<>&]/g, '') + '</b> raqib qidiryapti — bosing va o‘ynang! 👇', parse_mode: 'HTML', link_preview_options: { url: img, prefer_large_media: true, show_above_text: true } },
        reply_markup: { inline_keyboard: [[{ text: '▶ O‘yinga kirish', url: link }]] } };
      if (re.test(mq)) results.unshift(r0); else results.push(r0);
    }
  } catch (e) { console.log('[inline o‘yinlar]', e.message); }
  if (!results.length && controls.allowed('mini') && !shImg.startsWith('http')) results.push({ type: "article", id: id, title: "🎮 Shashka o‘ynash", description: "Yangi xona ochish va havolani yuborish", input_message_content: { message_text: TEXT }, reply_markup: playMarkup(id) });   // zaxira: rasm manzili yo'q bo'lsa
  await api("answerInlineQuery", { inline_query_id: q.id, cache_time: 0, is_personal: true, results });
}

async function start() {
  try { await api("deleteWebhook"); } catch (e) {}
  try {
    await api("setMyCommands", {
      commands: [{ command: "shashkapro", description: "🎮 Mini-ilovada yangi o‘yin (3+2)" }, { command: "new", description: "Yangi shashka xonasi" }, { command: "doska", description: "Telegram ichida shashka o‘ynash (5+3)" }, { command: "kubok", description: "🏆 Guruh kubogi (masalan: /kubok 3+2 20:00)" }, { command: "raqib", description: "🔍 Raqib qidirish" }, { command: "ugolki", description: "🏁 Ugolki: raqib qidirish (masalan: /ugolki 5+3)" }, { command: "xotira", description: "🧠 Xotira: raqib qidirish" }, { command: "gomoku", description: "⭕ Gomoku: raqib qidirish" }, { command: "go", description: "⚪ Go 9×9: raqib qidirish" }, { command: "stop", description: "🛑 Qidiruvni to‘xtatish" }, { command: "profil", description: "👤 Telegram shashka profili" }, { command: "top", description: "📊 Umumiy TOP 50" }]
    });
  } catch (e) {}
  console.log("[bot] ishga tushdi: @" + BOT);
  try { require("./kanal.js").start(); } catch (e) { console.log("[kanal] start:", e.message); }
  try { require("./quiz.js").start(); } catch (e) { console.log("[quiz] start:", e.message); }
  try { require("./reelgen.js").start(); } catch (e) { console.log("[reel] start:", e.message); }
  try { require("./guruh.js").start(); } catch (e) { console.log("[guruh] start:", e.message); }
  try { require("./igsync.js").start(); } catch (e) { console.log("[ig] start:", e.message); }   // 📸 har 5 daqiqada Reels izohlari

  function onMyChat(m) {
    try {
      const ch = m.chat || {};
      require('./weeklysrv').chatGone(m).catch(e=>console.log('[weekly chat]',e.message));
      if (ch.type === 'channel') { if (((m.new_chat_member || {}).status) === 'administrator') require('./ref.js').onGroupAdmin(m).catch(e => console.log('[ref] kanal:', e.message)); else require('./ref.js').onGroupGone(m).catch(e => console.log('[ref] kanal chiq:', e.message)); return; }
      if (ch.type !== 'group' && ch.type !== 'supergroup') return;
      const st = (m.new_chat_member || {}).status;
      const adm = st === 'administrator' || st === 'creator';
      const s = require('./store');
      s.db.groups = s.db.groups || [];
      const id = String(ch.id), i = s.db.groups.findIndex(x => String(x) === id);
      if (adm) require('./ref.js').onGroupAdmin(m).catch(e => console.log('[ref] guruh:', e.message));
      else require('./ref.js').onGroupGone(m).catch(e => console.log('[ref] guruh chiq:', e.message));
      if (adm && i < 0) { s.db.groups.push(ch.id); console.log('[bot] guruh qo‘shildi:', ch.title, id); s.save(); }
      else if (!adm && i >= 0) { s.db.groups.splice(i, 1); console.log('[bot] guruh o‘chirildi:', ch.title, id); s.save(); }
    } catch (e) { console.log('[bot] my_chat_member xato:', e.message); }
  }
  async function onCallback(q) {
    if (String(q.data||'').startsWith('spq:')) {
      let answer = '';
      try { answer = typeof global.__spGroupCallback === 'function' ? await global.__spGroupCallback(q) : 'Xizmat hozircha tayyor emas'; }
      catch(e) { console.log('[shashkapro callback]',e.message); answer='Amal bajarilmadi'; }
      try { await api('answerCallbackQuery',{callback_query_id:q.id,text:answer||undefined,show_alert:q.data==='spq:new'&&!!answer}); } catch(e) { console.log('[shashkapro answer]',e.message); }
      return;
    }
    if (q.data === "gb:open" && q.message && q.message.chat) {
      await api("answerCallbackQuery", { callback_query_id: q.id });
      await require("./gboard.js").cmd({ chat: q.message.chat, from: q.from });
      return;
    }
    try { if (q.data && q.data.startsWith('wg:') && await require('./weeklysrv').onCallback(q)) return; } catch(e) { console.log('[weekly]',e.message); }
    try { if (q.data && q.data.indexOf('nf:') === 0 && await require('./notify.js').onCallback(q)) return; } catch (e) { console.log('[nf]', e.message); }
    try { if (q.data && q.data.indexOf('pzr:') === 0 && await require('./pzchk.js').onCallback(q)) return; } catch (e) { console.log('[pzchk]', e.message); }
    try { if (q.data && q.data.indexOf('kn:') === 0 && await require('./kanal.js').onCallback(q)) return; } catch (e) { console.log('[kanal]', e.message); }
    try { if (q.data && q.data.indexOf('mg:') === 0 && await require('./memguard.js').onCallback(q)) return; } catch (e) { console.log('[xotira]', e.message); }
    try { if (q.data && /^mg[ADX]:/.test(q.data) && await require('./mgplay.js').onCallback(q)) return; } catch (e) { console.log('[mg]', e.message); }   // ⚔ mini o'yinga taklif: Qabul / Rad
    try { if (q.data && q.data.indexOf('ig:') === 0 && await require('./social.js').onCallback(q)) return; } catch (e) { console.log('[ig]', e.message); }
    try { if (q.data && q.data.indexOf('sv:') === 0 && await require('./sovga.js').onCallback(q)) return; } catch (e) { console.log('[sovga]', e.message); }
    try { if (q.data && q.data.indexOf('el:') === 0 && await require('./elon.js').onCallback(q)) return; } catch (e) { console.log('[elon]', e.message); }
    try { if (q.data && q.data.indexOf('md:') === 0 && await require('./mod.js').onCallback(q)) return; } catch (e) { console.log('[mod]', e.message); }
    try { if (q.data && q.data.indexOf('g:') === 0 && await require('./grp.js').onCallback(q)) return; } catch (e) { console.log('[grp]', e.message); }
    if (q.data && (q.data.indexOf('lg:') === 0 || q.data.indexOf('lgno:') === 0)) {
      const yes = q.data.indexOf('lg:') === 0, code = q.data.slice(yes ? 3 : 5);
      const ok = yes && require('./weblogin.js').botConfirm(code, q.from);
      try { await api("answerCallbackQuery", { callback_query_id: q.id, text: yes ? (ok ? '✅ Kirdingiz!' : '⌛ Havola eskirgan') : 'Bekor qilindi' }); } catch (e) {}
      try { if (q.message) await api("editMessageText", { chat_id: q.message.chat.id, message_id: q.message.message_id, text: yes ? (ok ? '✅ Kirish tasdiqlandi. Ilovaga qayting — o‘yin ochiladi.' : '⌛ Havola eskirgan. Ilovada qaytadan urinib ko‘ring.') : '❌ Kirish rad etildi.' }); } catch (e) {}
      return;
    }
    if (q.data !== 'top10') return;
    let txt = '🏆 TOP 10';
    try {
      const st = require('./store');
      const ids = new Set((st.db.puzzles || []).map(x => x.id));
      const rows = Object.values(st.users()).map(v => ({ name: Array.from(String(v.name || 'Foydalanuvchi')).slice(0, 12).join(''), n: (v.solved || []).filter(i => ids.has(i)).length })).filter(x => x.n > 0).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 10);
      if (!rows.length) txt += '\nHozircha hech kim yechmagan';
      for (let i = 0; i < rows.length; i++) {
        const line = '\n' + (i + 1) + '. ' + rows[i].name + ' — ' + rows[i].n;
        if (Array.from(txt + line).length > 200) break;
        txt += line;
      }
    } catch (e) { txt = 'TOP hozircha mavjud emas'; }
    try { await api("answerCallbackQuery", { callback_query_id: q.id, text: txt, show_alert: true }); } catch (e) {}
  }
  let offset = 0;
  const LP = global.__botLoop = { polls: 0, gapMax: 0, gapSum: 0, hMax: 0, hSum: 0, hN: 0, batchMax: 0, last: Date.now(), errors: 0, conflicts: 0, timeouts: 0, consecutive: 0, lastError: "", callbackN: 0, callbackSum: 0, callbackMax: 0 };
  const LOCK = require('./botlock.js'); LOCK.start();
  for (;;) {
    try {
      // 🔒 bir xil token bilan ikkita nusxa so'rasa Telegram 409 beradi va yangilanishlar
      // ikkiga bo'linadi — shuning uchun faqat qulf egasi so'raydi
      // qulf halqani hech qachon to'sib qo'ymasin: claim() o'z vaqt chegarasi bilan ishlaydi
      if (!LOCK.held()) { LP.idle = (LP.idle || 0) + 1; await new Promise(res => setTimeout(res, 1500)); try { await LOCK.claim(); } catch (_) {} LP.last = Date.now(); continue; }
      const _g = Date.now() - LP.last; LP.polls++; LP.gapSum += _g; if (_g > LP.gapMax) LP.gapMax = _g;
      const r = await api("getUpdates", {
        offset: offset,
        timeout: 30,
        allowed_updates: ["message", "inline_query", "chosen_inline_result", "pre_checkout_query", "callback_query", "my_chat_member", "chat_member", "poll_answer", "poll"]
      });
      if (!r.ok) { const e = new Error(r.description || "getUpdates xato"); e.code = r.error_code; e.retry = r.parameters && r.parameters.retry_after; throw e; }
      LP.consecutive = 0; LP.last = Date.now(); if (r.result.length > LP.batchMax) LP.batchMax = r.result.length;
      for (const u of r.result) {
        offset = u.update_id + 1;
        const _h = Date.now();
        try {
          if (u.pre_checkout_query) await pay.onPreCheckout(u.pre_checkout_query);
          else if (u.message && u.message.successful_payment) await pay.onPayment(u.message);
          // ⚡ oddiy xabar va inline so'rov ham kutilmaydi: halqa bo'shab turadi,
          // aks holda guruhdagi bitta sekin xabar ortidan tugma bosishlari navbatda qoladi
          else if (u.message) Promise.resolve().then(() => onMessage(u.message)).catch(e => console.log("[bot] msg xato:", e.message));
          else if (u.inline_query) Promise.resolve().then(() => onInline(u.inline_query)).catch(e => console.log("[bot] inline xato:", e.message));
          else if (u.chosen_inline_result) { try { const cr = u.chosen_inline_result, pr = String(cr.result_id || '').split('_'); const ctl=require('./telegraminlinegames'), key=ctl.resultKey(cr.result_id); if(key&&!ctl.allowed(key))continue; if (pr[0] === 'm' && pr[1]) { const MRm = require('./memroom.js'), nm0 = (cr.from && (cr.from.first_name || cr.from.username)) || ''; if (!MRm.rooms.has(pr[1])) { const r = MRm.createInline(cr.from.id, nm0, pr[2], MRm.normTc(String(pr[3] || '').replace('p', '+')), pr[4] === 'r' ? 'romantic' : 'animals'); MRm.rooms.delete(r.code); r.code = pr[1]; MRm.rooms.set(pr[1], r); } require('./gcard.js').mmChosen(pr[1], cr.inline_message_id, nm0, roomLink('mm_' + pr[1])); MRm.remember(pr[1], { uid: String(cr.from.id), name: String(nm0).slice(0, 20), size: pr[2], tc: MRm.normTc(String(pr[3] || '').replace('p', '+')), theme: pr[4] === 'r' ? 'romantic' : 'animals', imid: cr.inline_message_id, from: nm0, link: roomLink('mm_' + pr[1]) }); } if (pr[0] === 'u' && pr[1] === 'intl') require('./intlcard.js').chosen(pr[2], cr.inline_message_id); else if (pr[0] === 'u' && pr[1] && pr[2]) { try { require(pr[1] === 'ug' ? './ugroom.js' : pr[1] === 'rp' ? './rpsroom.js' : './duoroom.js').remember(pr[2], { imid: cr.inline_message_id }); } catch (e) {} } if (pr[0] === 'g' && pr[1]) { const tc = pr[2] && pr[2] !== '0' ? pr[2].replace('p', '+').replace('d', '.') : ''; require('./gcard.js').chosen(pr[1], cr.inline_message_id, (cr.from && (cr.from.first_name || cr.from.username)) || '', roomLink(pr[1]), cr.from && cr.from.id, tc, pr[3] || 'w'); } } catch (e) { console.log('[gcard]', e.message); } }
          // ⚡ tugma bosish kutilmaydi: halqa darhol keyingi yangilanishga o'tadi
          else if (u.callback_query) { const received = Date.now(); Promise.resolve().then(() => onCallback(u.callback_query)).catch(e => console.log("[bot] cb xato:", e.message)).finally(() => { const elapsed = Date.now() - received; LP.callbackN++; LP.callbackSum += elapsed; LP.callbackMax = Math.max(LP.callbackMax, elapsed); }); }
          else if (u.my_chat_member) onMyChat(u.my_chat_member);
          else if (u.chat_member) require("./guruh.js").onMember(u.chat_member);   // guruhga qo‘shilgan / chiqqan
          else if (u.poll) require('./kanal.js').onPoll(u.poll);
          else if (u.poll_answer) { if(!require('./kanal.js').onPollAnswer(u.poll_answer)) require('./quiz.js').onAnswer(u.poll_answer); }   // 🧠 viktorina javobi
        } catch (e) {
          console.log("[bot] xato:", e.message);
        }
        const _d = Date.now() - _h; LP.hSum += _d; LP.hN++; if (_d > LP.hMax) LP.hMax = _d;
      }
    } catch (e) {
      LP.errors++; LP.consecutive++; if (e.code === 409) LP.conflicts++; if (e.name === "TimeoutError" || e.name === "AbortError") LP.timeouts++;
      LP.lastError = String(e.code || e.name || "error"); LP.last = Date.now();
      console.log("[bot] polling xato:", e.message);
      if (e.code === 409) { try { await LOCK.claim(); } catch (_) {} }   // 🔒 qulfni qayta tekshiramiz
      const delay = e.code === 429 ? Math.max(1000, (Number(e.retry) || 3) * 1000) : e.code === 409 ? 5000 : Math.min(5000, 500 * Math.pow(2, Math.min(4, LP.consecutive - 1)));
      await new Promise(res => setTimeout(res, delay));
    }
  }
}
