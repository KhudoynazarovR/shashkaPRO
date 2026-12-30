# ShashkaPRO — xarita

Bu fayl qidiruvni qisqartirish uchun. **Qidirishdan oldin shu yerga qara.**
Yangi ekran/modul qo'shilsa — shu ro'yxatga bir qator yoz.

## Qoidalar (o'zgarmas)

- Javob **faqat o'zbekcha (lotin)**, qisqa, takrorsiz, bitta keyingi qadam.
- Savol berilsa — so'z bilan javob. Avval ko'rinishini (rasm) ko'rsat, kod faqat so'ralganda.
- **Patch yozishdan oldin so'ra.** O'zboshimchalik bilan ketma.
- So'ralmagan emoji/bezak qo'shilmaydi.
- Quruq va'da emas — o'lchangan "oldin/keyin" raqam.
- **Chiqarish faqat «Chiqar» deyilganda.** Hook'ning "uncommitted changes" xabari ruxsat emas.
- Chiqarish tartibi: `git checkout -- tournaments.json` → o'zbekcha commit xabari + attribution → `git push -q origin main`. Shox: **main** (Render avtomatik deploy qiladi).
- Maxfiy kalitlar chat orqali o'tmaydi.
- Terminal buyruqlari berilsa — oxiriga git add/commit/push qadamini qo'sh.

## Qayerda nima bor

### Mini-app ekranlari (mijoz)
| Ekran | Fayl |
|---|---|
| Bosh sahifa (profil kartasi, Mini o'yinlar / Kunlik masala / Botlar, tavsiya etilgan raqib) | `homex.js` |
| **Bosh sahifaning ko'rinishi** (tepa qism, «Kunlik masala» kartasi — darajaga qarab `public/img/bosh/m1..m24.webp`, vazifalar/liga, Botlar/Mini o'yinlar/Do'st/Chat — hammasi bitta o'zi suriladigan qatorda, Yetakchilar; qolgan bloklar va pastki yashil qator uslubi; bloklar tartibi — `order`; shaffof karta ranglari `vars()` → `--hp*`). Eski elementlar (`#pfCard`, `#hxChips`, `#nvDuo`…) yashirin holda ishlab turadi: qiymat shulardan olinadi, bosilsa shular bosiladi. Standart fon «Bo‘ron»: `fonseed.js` (bir marta) | `homepro.js` (`window.spHomePro`, `homex.js` `draw()` chaqiradi) |
| Pastki menyu, **botlar ro'yxati oynasi** (`nvBots`, `botRows`, `openBots`), bot bilan o'yin sozlamasi | `navbar.js` |
| Onlayn zal: o'yinchilar, chaqiruv, tezkor o'yin | `lobbyclient.js` (server: `lobby.js`) |
| **O'yin xonasi doskasi** (render, yurish, sudrash, premove, sozlamalar `rcm`) | `roomclient.js` |
| 100 katakli shashka oynasi (Lidraughts uslubi: donalar alohida qatlamda, bosib/sudrab yurish, raqamlar, yurishlar ro'yxati; Mashq/Scan/Onlayn; qayta yozilsa `intlquick.js` dagi `intlview.js?v=` ni oshir) | `intlquick.js` (O‘ynash qidiruvi, zaldan taklif oynasi, havola `startapp=i100_<id>`), server: `intlads.js` (zalga taklif, guruh kartasi va natija; guruhlar — `quickadgroups.js` `intl`), inline karta («@bot» ro‘yxati, 1 soat): `intlcard.js` (rasm `public/img/gc/intl.jpg`, sinov `tests/intlcard.test.js`), bosh sahifa «Jonli stollar»: `intlroom.home()` → rooms.js `roomLive.intlList`, «Mashq» — vaqt oynasida (navbar.js `miniSheet`); o‘chirish: `INTL100_OFF=1`; `intlview.js` (qoidalar: `intl100.js`, server: `intlroom.js`, sinov: `tests/intlview.browser.cjs`, eski ochiq sahifa: `tests/intlold.browser.cjs`) |
| **O‘yin oynasining umumiy qismlari** (pastki 4 tugma, kartalar uslubi, chat iboralari `CATS`, Menu — doska/fon/toshlar, natija oynasi + revansh): 64 va 100 katak ikkalasi shundan oladi | `rcui.js` (`window.SPRcUI`, roomclient.js dan oldin yuklanadi) |
| AI/mahalliy doska | `appmain.js` + `app.css` + `index.html` |
| Doska rangi/toshlar skini (`BOARDS`, Feruza, Oltin…) | `skin.js` |
| Bepul LiDraughts donalari (4 ta PNG, SVG manbalari va litsenziya) | `builtin-pieces.js`, `public/pieces/lidraughts/`; tanlash: `shop.js`, `skin.js`, `roomclient.js` |
| Tosh do'konidagi 14 ta tayyor to'plam (bir marta bazaga qo'shiladi, `store.db.shopSeeded`; yangi to'plam — `SETS` ga qator va `<slug>-w/b/wk/bk.webp`) | `shopseed.js`, `public/pieces/shop/` |
| Doska mavzulari (`data-th`: classic, edeon…) | `app.css`, `edeon` — `appmain.js` ichida |
| Profil | `profile.js` · Reytinglar | `ratings.js` (server: `economy.js` `/api/rating`; Klublar/Viloyatlar, Boyvachcha, Ko‘p o‘ynagan, Chiroyli o‘yin — `ratingx.js`; klub balli o‘ringa qarab — `clubs.js` `rate`, `rateRegions`) |
| Turnirlar ro'yxati / ko'rinishi | `tlist.js`, `tview.js`, `tarena.js` |
| Swiss turniri ichi (`#tvP`: Jadval, Juftliklar, Jonli — rasmli qatorlar, uslubi `#swCardCss`; `tview.js` emas) | `lobbyclient.js` (`renderMain`, `renderPairs`, `renderLive`) |
| Turnir kalendari («Kalendar» bo'limi: ixcham oy, bitta qatorli doimiy turnirlar, pastdan ochiladigan oyna, eslatma, ulashish `startapp=cal_<id>`; admin: guruhlarga yuborish, kunni o'tkazib yuborish, kundan turnir ochish) | `tcal.js` (server: `reccal.js` — sanalar, eslatmalar `store.db.calRem`; xabarlar `lbCal`, `lbCalWho`, `lbCalSign` (oldindan «Qatnashaman»: `store.db.calSign`, ro'yxat ochilganda `joinAll` → lobby.js `calJoin`, tanga o'shanda), `lbCalRem`, `lbRecAct skipday`) |
| Juftliklar turniri 2×2 («Juftlik» bo'limi: karta, sherik tanlash, jadval + shohsupa, natijalar, jonli doskalar, chat, admin formasi; Swiss va Arena; havola `startapp=pt_<id>`) | `pairview.js` (server: `pairtour.js` — ro'yxat, turlar, sovrin; `pairswiss.js` — juftlash va hisob: Swiss'da 2×2 uchrashuv, Arenada viloyatlar turniridek har kim mustaqil o'ynaydi va ochko juftlikka yig'iladi; «Tizim topib bersin» — `lbPairAuto`, yolg'izlar boshlanishiga 1 daqiqa qolganda birlashtiriladi; guruhga rasm — `podium.js` `sendPairs`; sinov: `tests/pairfull.test.js`; **doimiy juftlik turniri**: formada «Doimiy» → `lbPairRec` → lobby.js `recPair`/`recPairMake`, andoza `store.db.tRec` da `pair:true`, ro‘yxat 1 kun oldin ochiladi, guruhlarga e‘lon 1 soat oldin (`hour`), ro'yxati `spPairRec`; **Ugolki juftligi** (`t.game==='ug'`): `pairug.js` — `ugroom.js` xonasini rooms.js dagidek ko'rsatadi, server yangilanganda `ugLive` dan tiklanadi, sinov `tests/pairug.test.js`) |
| Masalalar: xarita, ro'yxat, tur | `pzmapview.js`, `pzhub.js`, `pztview.js`, `pztour.js` |
| Qahramon chizmalari (SVG, `heroSvg('g300')` = Qor malikasi) | `pzmapview.js` |
| Mini o'yinlar zali (rangli kartalar, jonli o'yinlar, onlayn o'yinchilar, «Reyting» oynasi, pastda «O‘ynash») | `mghub.js` (server: `mgplay.js`; guruhga e'lon va /ugolki /xotira /gomoku /go buyruqlari ham shu yerda) · Xotira: `memori.js`, `memroom.js` |
| Debyutlar / tuzoqlar | `debyut.js`, `tuzoq.js`, `idf780.js` |
| DragonBOT e'loni («TEZ KUNDA» qatori, `spDragonRow`) | `dragon.js` |
| Dragonning Lidraughts matchi: ustaxona → «Lidraughts» paneli `ldpanel.js` (kalit, raqib: 7 ta tayyor bot yoki istalgan bot nomi — ro‘yxat va vaqt shartlari `ldmatch.js` `OPP`, `RULE`; vaqt — navbar.js `nvTcPick`, o‘yinlar soni 1–200), pozitsiya tanlash `idfpick.js` (`spIdfPick`, kichik doska `spMiniBd`), bosh sahifadagi jonli karta `ldlive.js` (`#ldCard`, match yo‘q bo‘lsa ko‘rinmaydi); efir — oddiy xona `ld_<id>` (rooms.js `relay`, reytingga tegmaydi), arxivga tushadi | mag‘lubiyatdan saboq: `dragondars.js` (yutqazilgan o‘yinni match tugagach alohida jarayonda chuqur tahlil qiladi, xato yurish o‘rniga to‘g‘risini kv `dgdars` ga yozadi; holati `/api/ld/games` → `dars`; o‘chirish `DRAGON_DARS=0`; sinov `tests/dragondars.test.js`); doimiy mashq: `dragonmashq.js` (bo‘sh paytda o‘zi bilan IDF pozitsiyalarini o‘ynab, yutqazgan yo‘lini almashtiradi; kv `dgmashq`, holati `/api/ld/games` → `mashq`; o‘chirish `DRAGON_MASHQ=0`; sinov `tests/dragonmashq.test.js`); o‘yinda sinalgan IDF yo‘llari `engine/dragon2-mashq.json`; litayushi kitobi (Naumik, Parchuk; 184 IDF pozitsiyasi, dvigatel tekshirgan 3706 yurish) `engine/dragon2-letayushi.json` (`dragonpath.js` `LET`); botlarni yutgan yurishlar (bot → holat → yurish, 6694 partiyadan, dvigatel tekshirgan) `engine/dragon2-usta.json` (`dragonpath.js` `usta`, sinov `tests/dragonusta.test.js`; mashq skriptlari GitHub’dagi `dragon-mashq` shoxida: `davra.js`, `raqib.js`, natija `mashq-davra` shoxida); takrorlamaslik: `dragonpath.js` (tartib: yutgan yo‘l → tuzoq `engine/dragon2-tuzoq.json` (coletteBOT, Adder, sarmat777), `tuzoq*.js` → xavfsiz takror → teng yo‘llar `engine/dragon2-yol.json` — `tools/dragon-train/yol.js`, `yol2.js`; xotira arxivdan; sinov `tests/dragonpath.test.js`, match `yolmatch.js`); server: `ldmatch.js` (`/api/ld/*`, kv `ldtok`, `ldmatch`), Lidraughts ulanishi `lidraughts.js`; match uchun alohida dvigatel jarayoni: raqib vaqtida o‘ylash va ko‘p oqim — `dragonai.js` `ldMove`/`ldPonder`/`ldThreads` (yangilanish match o‘rtasida serverni yoqmaydi: `/health` `live` ga Lidraughts o‘yini ham kiradi, `ldmatch.js` `deploySoon` keyingi o‘yinni ushlab turadi; saytda odamlar o‘ynasa 1 oqim; o‘chirish `DRAGON_PONDER=0`, `DRAGON_OQIM=1`; sinov `tests/dragonponder.test.js`, kuch o‘lchash `tools/dragon-train/kuch.js`); sinov: `tests/ldmatch.test.js` (soxta server `tests/ldmock.cjs`) |
| Dragon ustaxonasi (admin): doska, baho tayoqchasi, to‘rt bo‘lim, muhim lahzalar, «Qayta yechish» — `board.js` (`WS`, `ws*` funksiyalari; variant `VR` hamma tahlil taxtasida); bo‘lim sahifalari `dragonworkshop.js` (dvigatel match, chuqur tahlil, debyut, xotira, vaqt) | server: `dragonadm.js`, tahlil va belgilar `dragonreview.js` (`pos`, `review`; baho oq nuqtai nazaridan); sinov: `tests/dragonreview.test.js`, `tests/workshop.browser.cjs` |
| Hammaning «Tahlil» taxtasi (`spBoard()`, `workshop` siz): bahoni haqiqiy Dragon beradi (`dgAsk` → `/api/ai/tahlil`), tik ustun `#spUB` (`uBar`), ustun foizi va ?!/?/?? belgilari `uw()` — 920 ta usta partiyasi holatining natijasiga moslangan; mashq va «Kompyuter vs Kompyuter» eski yo‘lda (`ask`) | `board.js` (server: `tahlil.js` — navbat, kesh, majburiy yurish, Dragon tayyor bo‘lmasa KestoG; o‘chirish `TAHLIL_DRAGON=0`; sinov: `tests/tahlil.test.js`) |
| Arxiv (Shashka, Ugolki, Botlar o‘yinlari, O‘yinlarim, Chiroyli) | `menu.js` `archOpen` (uslubi `archCss`, karta `.arC`, sinov: `tests/archive.browser.cjs`); server: `gamearchive.js` (`bots` — ikkala tomon `bot_`); Lidraughts’dan tushib qolgan match o‘yinlari: `ldmatch.js` `importToday`, dvigatel match: `dragonmatch.js` `gameOf` |
| King Kong admin paneli / repertuar | `kkpanel.js`, `kkrep.js` |
| Moderatsiya: shikoyat, chat va o‘yin taqiqi (1 → 7 → 30 kun), **rasm taqiqi** (o‘chirish / 1 oy / butunlay; taqiqda Telegram surati ham chiqmaydi) — tugmalar o‘yinchi kartasida `ratings.js` `spUser` «Admin» | `mod.js` (`/api/mod`; sinov: `tests/rasmtaqiq.test.js`) |
| Yordam yozishmasi (Taklif va shikoyatlar, admin: «Yordam xabarlari») | `supchat.js` (server: `support.js`, `/api/sup/*`) |
| Umumiy chat (och mavzu — `C` palitrasi `pchatui.js` boshida; suzuvchi kapsulalar: sarlavha, pin, yozish joyi; Telegram ko'rinishi: to'liq ekran, naqshli fon, guruhlangan xabarlar, o'z havolalari karta bo'lib; telefonda kesh `pcCache2` — darhol ochiladi; chapga surib javob, xabar yonida ixcham menyu, o'z xabarini tahrirlash `pcEdit` (48 soat) va o'chirish, @ yozganda ismlar ro'yxati; istalgan emoji reaksiya; rasm `/api/pchat/img` (kuniga 3 ta, diskda `data/pchat/img`); so'rovnoma `pcPoll`/`pcVote`; qidiruv `pcSearch`; guruh sahifasi `pcInfo` (tavsif/qoidalar — admin); bot e'lonlari `pchat.announce()` — lobby.js turnir boshlanishi, tvgrp.js jonli efir; unvonlar `pcTitle` (s.titles); javobga bildirishnoma; ✓✓ `pcSeen`/`pcRead`; sekin rejim `s.slow`; xabar havolasi `startapp=pc_<id>` (homex.js ochadi); yangi a'zo 24 soat havola/rasmsiz; kunduzgi/tungi `localStorage.pcTheme`; o'yin oxirida «Chatga yuborish» — roomclient.js; guruh rasmi `pcPhoto` (s.photo, admin), qadalgan rasmli xabar pinda rasm bilan; Telegram profil rasmlari `/api/pchat/tgav` (diskda `data/pchat/tgav`); barcha `/api/pchat/*` yo'llari economy.js da yo'naltiriladi; admin «Tahrirlash» sahifasi: ruxsatlar `s.perm`, sekin rejim pog'onalari, salomlashuv `s.welcome`, reaksiya rejimi `s.rxMode/rxSet`, taqiqlanganlar `pcBans/pcUnban`, statistika `pcStats`, adminlar `pcAdmins`, fon `pcBg`). Bosh ekranda o'ng ustun `#hxSide`: «Do‘st bilan o‘ynash» + chat kartasi `#hxMsg` (oxirgi xabar, onlayn — `/api/pchat/last`) | `pchatui.js` (server: `pchat.js`, WebSocket `pc*`, Postgres `pchat` jadvali), bosh ekran: `homex.js` |
| Instagram videolari (bosh sahifa qatori `#igRl` «Tavsiya etilgan raqib» dan oldin, to'liq ekran `#igRv`; izohga shaxsiy kod SP-XXXX → har video uchun 50 tanga, bitta IG akkaunt = bitta Telegram akkaunt; shashkapro.uz nomidan izohga javob: tanga berilganda va «tanga/kod» savoliga (har videoda bir marta), ruxsat yo'q bo'lsa `S.replyOff`, /ig ruxsatlarni ko'rsatadi) | `igreels.js` (server: `igsync.js` — `/igtoken`, `/ig`, `/api/ig/reels`, kv `ig` va `igcoin`) |
| Yangi Instagram video xabari: guruhlar va kanalga «Kodni olish» (`/start igcode`); admin `/igpost`, `/igpost sinov`, `/igpost yubor` | `igpost.js` (kv `igpost`, `igsync.poll()` dan chaqiriladi) |
| «Fon va doska»: bosh sahifa kartasi `#fvC` (fonlar `HF` va doskalar `HB` alohida qatorda), tanlash oynasi `#fvO` (Tayyor / Fon / Doska / Toshlar, «O‘z rasmim» tahriri `#fvE`); 29 ta rasmli fon `public/fon/fN.webp` va ranglari `theme.js` `FN`, `fonPal`, `fonCss`; teksturali doskalar `skin.js` `BOARDS` = `rcui.js` `RCM_BOARDS` (tartibi bir xil!) | `fonview.js` (server: `fon.js`, `/api/fon`, rasm diskda `data/fon`, `u.fon`; sinov: `tests/fon.test.js`) |
| «Do‘st olib keling» aksiyasi (2027-yil 14-yanvar 23:59 gacha): bosh sahifa e'loni `#akH` (3 ta karta, `homepro.js` dagi o'zi suriladigan tepa qatorda «Kunlik masala»dan keyin), oyna `#akW` (Aksiya / Reyting / Unvonlar, ism bosilsa — kimlarni olib kelgani); har odamga darhol 100 tanga, unvonlar Askar…General, umumiy chatga xabar (1 daqiqada jamlab), tugagach admin birinchi 10 kishiga Dragonni ochadi; 3D rasmlar `public/img/ak-*.webp` | `aksiyaview.js` (server: `aksiya.js`, `/api/aksiya`, `store.db.aks`, `ref.js` `join`; o‘chirish `AKSIYA_OFF=1`; sinov: `tests/aksiya.test.js`) |
| Bosh sahifadagi «Shashka PRO guruhi» qatori (`#gvR`): @Shashka_PRO ga o‘tish, qo‘shilganga 100 tanga, 30 kun ichida chiqsa qaytarib olinadi (yetmasa qarz) | `guruhview.js` (server: `guruh.js`, `/api/guruh`, Telegram `chat_member`, `store.db.grpJoin`; bot guruhda admin bo‘lishi shart; o‘chirish `GURUH_OFF=1`; sinov: `tests/guruh.test.js`) |
| Google uchun matnli sahifalar: `shashka-online.html` (uz), `shashki-online.html` (ru), `russian-checkers.html` (en), `qoidalar.html`; `/robots.txt`, `/sitemap.xml` (yangi sahifa — `seo.js` dagi `PAGES` ga); Search Console tasdig'i `google63314b7fdc302201.html` (o'chirilmasin) | `seo.js` (server.js ulaydi) |
| Tillar (uz, ru, en, tr, kk, ky, tg, zh, ja; zh va ja da kam uchraydigan matnlar hali inglizcha): lug'atlar `i18n-<til>.js`; yangi kiruvchiga til tanlash oynasi `firstLang` (`#spLangFirst`); lug'at o'zgarsa `?v=` ni `i18n.js` va `server.js` da oshir | `i18n.js` |
| Saytda kirish oynasi (`#spLogin`: Kirish / Ro‘yxatdan o‘tish, Google, Telegram, login+parol, parolni tiklash, mehmon, ism tanlash, Telegram hisobini ulash `spLinkTelegram`); bosh sahifada mehmon qatori `#hxGst` (`homex.js`) | `webauth.js` (server: `weblogin.js`; saytda ochilgan hisoblar — ID 9·10^11 dan, ulash `store.db.webLink` — `webaccounts.js`; sinov: `tests/webaccounts.test.js`) |
| Telefonda brauzerning «Desktop versiya»si: sayt telefon kengligidagi iframe ichida kattalashtiriladi (`window.top.__spWrap`; tashqi manzilga `webauth.js` `go()`; o‘chirib ko‘rish `?desk=off`) | `deskphone.js` (server.js `<head>` boshiga yozadi; sinov: `tests/deskphone.test.js`) |
| «Tizim yangilanmoqda» oynasi (server qayta ishga tushganda; `/health` tayyor bo'lsa sahifa yangilanadi) | `maint.js` (server.js `<head>` ga ulaydi), yangi ochilishda: `sw.js` |

### Server
| Vazifa | Fayl |
|---|---|
| HTTP + WebSocket, statik fayllar | `server.js` |
| Telegram skriptining o‘z nusxasi (`/tg-web-app.js`, sahifa telegram.org ni kutmaydi; har 12 soatda yangilanadi, `data/tg-web-app.js`; o‘chirish `TGJS=0`) | `tgjs.js` |
| Deploy va Dragon mashqi kutadigan jonli o‘yinlar: `/health` → `live` (`rooms.js` `liveGames`, `global.__liveGames`); aloqa uzilganda yurishni qayta yuborish: `roomclient.js` `keepMove`/`resendMove`, sinov `tests/moveresend.browser.cjs` | `rooms.js`, `roomclient.js` |
| Baza: `kv(k, v)` jadvali, `store.db`, `store.save()`, `kvGet/kvSet`, `archiveQuery` | `store.js` |
| **Avatar/rasm API** (`/api/av/<uid>`, `?botav=2` — botnikidir), do'kon, tangalar | `economy.js` |
| Zal, Shveytsar va Arena turnirlari | `lobby.js` |
| Xonalar (guruh o'yinlari) | `rooms.js` |
| Bot bilan o‘yinda botning yurishini tekshirish (ilova dvigatel aytmagan yurish yuborsa, tanga berishdan oldin dvigatelda ko‘riladi) | `botproof.js` (sinov: `tests/xatolar.test.js`) |
| Admin sharhi: o'yin doskasiga o'q/doira/izoh, faqat tomoshabinlarga (`roomNote`, `roomNoteSave` «Saqlash» lahzalari, `roomNoteAnn` chatga «E‘lon»; sudrab o‘q, variantda dona surish, yurishlar lentasi; mijoz: `roomclient.js` `spNote*`) | `roomnote.js` |
| Sharhlash oynasidagi Dragon bahosi: chapdagi ustun `#spEB`, siyohrang strelka `#spVA`, qator `#spNE` («Hammaga»/«Faqat menga», «Strelka», yurish belgisi), «Burish»; xabarlar `roomDg`, `roomDgSet`, holat `room.dg`, kesh `room._evC`; o‘yinchiga o‘yin tugagunicha yuborilmaydi (`dgFor`); mijoz: `spDgv*` | `rooms.js` (`evAt`) + `roomclient.js` |
| Match 1–10 (bitta IDF pozitsiyasi oq va qorada; `room.gamesTotal` = match × 2): hisob, muddatidan oldin tugash, kelmagan o'yinchi, tanaffus (`roomMatchPause`), admin sharhlovchi bo'lib joy bo'shatishi (`roomWatch`), tomoshabinlar chati va sharhni o'yinchilardan yashirish (`maySee`, `roomSecrets`); mijoz: `roomclient.js` `mtBar`, `spMini` (kichik jonli doska), `chHead`; sinov: `tests/roommatch.test.js`, `tests/roommatch.browser.cjs` | `roommatch.js` + `rooms.js` |
| Telegram bot: `getUpdates`, buyruqlar (`/efir`, `/doska`, `/doskastat`) | `bot.js` |
| Bitta nusxa qulfi (409 Conflict oldini oladi) | `botlock.js` |
| Guruhga jonli efir | `tvgrp.js` · Guruh doskasi: `gboard.js` · Guruh kartasi: `gcard.js` |
| Master-klass e'loni: rasm va matn `mastershare.js` (fon `public/img/mk_bg.jpg`), guruhga yuborish, tahrirdan keyin yangilash (`sm.posts`), `/yangila`, «Bot a'zolariga» (`sm.dm`, 10 ta/soniya) | `mastersend.js` |
| 100 ta unvon (faqat g'alaba bilan, `u.lv`), Reyting → Liga (`ratingx.js` `liga`), yangi unvon oynasi `leagueview.js` `levelUp`, istoriya ranglari `sharecard.js` `lv1..lv10` | `levels.js` |
| Guruh reytingi (Elo K=20, `store.db.grpElo`) | `grp.js` |

### Qoidalar va dvigatel
| Vazifa | Fayl |
|---|---|
| Rus shashkasi qoidalari (`getAllMoves`) | `russian-rules.js` · brauzerda: `rules-bridge.js`, `vrules.js` |
| IDF durang qoidalari (8.2.3–8.2.25) | `draw-rules.js` |
| Dragon dvigateli, 2-avlod (qidiruv, naqshli baho; protokol eski `engine/dragon.c` bilan bir xil, u zaxira) | `engine/dragon2.c`, og‘irliklar `engine/dragon2.w`, ustiga kichik neyron tarmoq `engine/dragon2.nn` (64 neyron; faqat naqshli baho qidiruv oynasiga yaqin bo‘lsa hisoblanadi; fayl bo‘lmasa eski baho; o‘rgatish `tools/dragon-train/barg.c` → `trainnn.c`, solishtirish `mtidf.c`, u 1+1 soatini ham taqlid qiladi: `c1500:25`; match vaqtini taqsimlash `lidraughts.js` `dgSecs`), botlar kitobi `engine/dragon2-kitob.json`, qidiruv bazasi `engine/tb5.wld` (serverda `engine/mktb5.js` yaratadi, git’da yo‘q), 4 donaga qarshi 2 damka bazasi `engine/tb6.wld` (`engine/tb6.c`, 359 MB, serverda bir marta; o‘chirish `DRAGON_TB6=0`) · ko‘prik: `dragonai.js` · o‘rgatish: `tools/dragon-train/` · sinov: `tests/dragon2.test.js` |
| **Hamma botlarning miyasi — Dragon** (`miya: 1`: hisobni Dragonning alohida jarayoni qiladi; kitob, repertuar, saboq, xotira va navbat `kestoai.js` da qoladi; Dragon tayyor bo‘lmasa yoki xato bersa KestoG; tahlil so‘rovlari KestoG’da; kuch — admin «Botlar kuchi» `botPow`; o‘chirish `BOT_MIYA=0`; sinov `tests/botmiya.test.js`) | `kestoai.js` (`miyaBin`, `spawnMiya`), `rooms.js` `srvBotKick`, `economy.js` `/api/ai/move`, `arenabb.js`, `botarena.js`, `gboard.js` |
| KingKong dvigateli | `kestoai.js` · Monster: `lidraughts.js` |

## Bilib qo'yish kerak

- `store.save()` **butun bazani** serializatsiya qiladi — yurish sayin chaqirilmaydi, o'yin qotadi. Tez-tez yoziladigan narsa uchun `store.kvSet` (checkpoint).
- Bot rasmlari `store.db.botAv[uid]` da (base64 JPEG), admin yuklaydi.
- Doskada o'ynaladigan katak: `(r + c) % 2 === 1` → CSS klassi `d`. `l` — oq xona, hech qachon belgilanmaydi.
- Telegram: guruhda ~20 xabar/daqiqa, keyin 429 `retry_after`. `editMessageText` ovoz/bildirishnoma bermaydi.
- Ovoz fayllari: `public/sounds/move.wav`, `capture.wav` (bor). Sintez: `sound.js`.
- `tournaments.json` commit qilinmaydi — har chiqarishdan oldin `git checkout --`.
- Ikkita sozlama oynasi bor: **ilova** sozlamasi `menu.js` → `window.spAppSettings` (til, ovoz, mavzu, AI), **profil** sozlamasi `profile.js` → `window.spSettings`. Ilgari ikkalasi `spSettings` deb atalgan va bir-birini bosib ketgan.
- Menyudagi tugmalar `mnA('@...')` orqali ishlaydi (`menu.js`), ishlovchilari bitta uzun qatorda — `grep` ni `-o` yoki kengroq kesish bilan ishlating, aks holda ko'rinmaydi.
- `menu.js` boshida `window.spMenuReady` qo'riqchisi — `spSettings` ga bog'lamang.
- `homex.js` da `D3 + ' #nvBotRow{background:...!important}'` turibdi: kartaga rasm qo'yish uchun `setProperty(..., 'important')` shart.
