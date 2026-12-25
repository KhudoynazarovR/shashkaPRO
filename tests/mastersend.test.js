'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
process.env.DB_FILE=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'ms-')),'players.json');delete process.env.DATABASE_URL;
process.env.ADMIN_IDS='900';process.env.TG_APP_LINK='https://t.me/test/play';process.env.PUBLIC_URL='https://example.com';
const ms=require('../mastershare.js'),S=require('../mastersend.js');S.PACE.group=0;S.PACE.dm=0;
test.after(()=>setImmediate(()=>process.exit(process.exitCode||0)));
const mk=o=>Object.assign({id:'m0123456789abcdef',master:true,status:'reg',name:'2# Master Klass 50 doska',hostUid:'900',hostName:'๑ °Rαмαzση°๑♛',tc:'10+5',hostTc:'30+15',startAt:Date.parse('2026-12-25T20:00:00+05:00'),max:50,winReward:1000,drawReward:50},o);
function setup(sm,reply,users={}){const calls=[];let n=100;S.bind({tg:async(m,p)=>{calls.push([m,p]);return reply&&reply(m,p)||{ok:true,result:{message_id:++n,photo:m==='sendPhoto'?[{file_id:'F'}]:undefined}};},simuls:()=>[sm],save:()=>{},users:()=>users,isAdmin:id=>String(id)==='900'});return calls;}

test('matn: sarlavha, mezbon ismi va vaqt',()=>{
 const c=ms.caption(mk());
 assert(c.startsWith('👑 2# Master Klass 50 doska'));assert(c.includes('Grossmeyster Xudoynazarov Ramazon bilan'));assert(ms.caption(mk(),Date.parse('2026-12-24T20:00:00+05:00')).includes('📅 25-dekabr, soat 20:00'));assert(!/Durrang/.test(c));assert(c.length<1024);
 assert.equal(ms.info(mk({hostTitle:'Ali Valiyev'})).host,'Ali Valiyev');assert.equal(ms.info(mk({hostUid:'5',hostName:'๑ Aziz♛'})).host,'Aziz');
 assert.notEqual(ms.version(mk()),ms.version(mk({name:'Yangi'})));
});
test('matn tasdiqlangan ko‘rinishda',()=>{
 assert.equal(ms.caption(mk({name:'MASTER-KLASS: BIR VAQTDA 50 DOSKA'}),Date.parse('2026-12-25T13:00:00+05:00')),`👑 MASTER-KLASS: BIR VAQTDA 50 DOSKA

Grossmeyster Xudoynazarov Ramazon bilan o‘ynang!

📅 Bugun, 25-dekabr, soat 20:00 (Toshkent vaqti)
👥 Joylar: 50

🏆 Yutsangiz: 1000 tanga
🤝 Durang: 50 tanga

⏱ Sizga 10 daqiqa, har yurishga +5 soniya
Grossmeysterga 30 daqiqa, har yurishga +15 soniya

Dvigatel va tashqi yordam taqiqlanadi. Mukofot natijalar tekshirilgach beriladi.

👇 Joyingizni band qiling`);
});
test('admin yozgan matn aynan o‘zi chiqadi, bo‘sh bo‘lsa avtomatik',async()=>{
 const sm=mk({adText:'O‘zim yozdim\n\nIkkinchi qator'}),calls=setup(sm);
 await S.group(sm,['-1']);assert.equal(calls[0][1].caption,'O‘zim yozdim\n\nIkkinchi qator');
 assert.equal(ms.caption(mk({adText:'  '})),ms.autoCaption(mk()));
});
test('guruh e‘loni saqlanadi va tahrirdan keyin yangilanadi',async()=>{
 const sm=mk(),calls=setup(sm);
 await S.group(sm,['-1','-2','-2','x']);
 assert.deepEqual(sm.posts,[{c:-1,m:101,p:1},{c:-2,m:102,p:1}]);
 sm.name='Yangi sarlavha';calls.length=0;await S.refresh(sm);
 assert.deepEqual(calls.map(c=>c[0]),['editMessageMedia','editMessageMedia']);assert(calls[0][1].media.caption.includes('Yangi sarlavha'));assert.equal(calls[0][1].message_id,101);
});
test('o‘chirilgan e‘lon ro‘yxatdan chiqadi',async()=>{
 const sm=mk({posts:[{c:-1,m:5,p:1}]});setup(sm,()=>({ok:false,error_code:400,description:'Bad Request: message to edit not found'}));
 await S.refresh(sm);assert.deepEqual(sm.posts,[]);
});
test('/yangila: faqat admin, faqat master-klass e‘loniga javob',async()=>{
 const sm=mk(),calls=setup(sm),old={message_id:77,from:{is_bot:true},photo:[{}],reply_markup:{inline_keyboard:[[{url:'https://t.me/test/play?startapp=lbs_'+sm.id}]]}},chat={id:-5};
 assert.equal(await S.cmd({from:{id:1},chat,message_id:78,reply_to_message:old}),false);assert.equal(calls.length,0);
 assert.equal(await S.cmd({from:{id:900},chat,message_id:78,reply_to_message:old}),true);
 assert.deepEqual(calls.map(c=>c[0]),['editMessageMedia','deleteMessage']);assert.deepEqual(sm.posts,[{c:-5,m:77,p:1}]);
 calls.length=0;await S.cmd({from:{id:900},chat,message_id:79});assert.equal(calls[0][0],'sendMessage');assert.equal(calls[0][1].chat_id,900);
});
test('bot a‘zolariga: bir marta, o‘chirganlar va sayt hisoblarisiz',async()=>{
 const sm=mk(),calls=setup(sm,null,{'10':{},'11':{banned:true},'12':{ntfOff:true},'13':{nf:{arena:false}},'14':{},'900000000005':{},bot_gm:{}});
 assert.equal(S.start(sm,'900'),'');assert.notEqual(S.start(sm,'900'),'');
 while(!sm.dm.done)await new Promise(r=>setTimeout(r,5));await new Promise(r=>setTimeout(r,5));
 const sent=calls.filter(c=>c[0]==='sendPhoto');assert.deepEqual(sent.map(c=>c[1].chat_id),[10,14]);assert.equal(sent[1][1].photo,'F');assert.equal(sent[0][1]._cat,undefined);
 assert.equal(sm.dm.ok,2);assert.match(S.start(sm,'900'),/yuborilgan/);
});
test('rasm yasaladi: tayyor fon va yuklangan rasm to‘liq',async t=>{
 let sharp;try{sharp=require('sharp');}catch(e){return t.skip('sharp yo‘q');}
 let m=await sharp(await ms.jpeg(mk())).metadata();assert.deepEqual([m.width,m.height],[1200,675]);
 const src=await sharp({create:{width:400,height:300,channels:3,background:'#f00'}}).jpeg().toBuffer();
 m=await sharp(await ms.jpeg(mk({cover:'data:image/jpeg;base64,'+src.toString('base64')}))).metadata();assert.deepEqual([m.width,m.height],[1200,972]);
});
test('faqat admin yuboradi, fayl tashqariga berilmaydi',()=>{
 const l=fs.readFileSync(path.join(__dirname,'..','lobby.js'),'utf8'),i=l.indexOf("}else if(m.type==='lbSMAnnounceAll'){");
 assert(l.slice(i,i+130).includes('!c.lb.tg||!economy.isAdmin(uid)'));assert(fs.readFileSync(path.join(__dirname,'..','server.js'),'utf8').includes('"mastersend.js"'));
});
