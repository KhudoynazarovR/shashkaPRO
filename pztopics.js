'use strict';
// Topics are references to existing puzzle IDs; never clone/move a puzzle.
const seed = require('./combos_screens_20261129.json');
const DEFAULT = 'three-piece-column';
const key = p => JSON.stringify(p.board) + p.side;
const own = (obj,k) => Object.prototype.hasOwnProperty.call(obj,k);
function ensure(store) {
  const db=store.db, arr=db.puzzles || [];
  const topics=Array.isArray(db.pzTopics)?db.pzTopics:[];
  let changed=false;
  if (!topics.some(t=>t.id===DEFAULT)) {
  const by=new Map(arr.filter(p=>p.folder==='Kombinatsiyalar').map(p=>[key(p),p.id]));
  const ids=seed.map(p=>by.get(key(p)));
  if (ids.length===10 && ids.every(Boolean) && new Set(ids).size===10) { topics.unshift({id:DEFAULT,title:'Uch donali ustun kombinatsiyalari',
    description:'Kombinatsiya va ustun tushunchalarini oldingi darsdan bilasiz. Diagrammalarda uchta shashka donasi bir diagonal bo‘ylab ketma-ket joylashgan ustunlar ko‘rsatilgan. Ushbu usulni 10 ta masala yordamida mashq qiling.',
    diagrams:['a1 b2 c3','f4 g3 h2'],ids});
  changed=true; } }
  const opp=db.pzOpposition20261129V1;
  if(!topics.some(t=>t.id==='opposition')&&Array.isArray(opp)&&opp.length===10&&new Set(opp).size===10&&opp.every(id=>arr.some(p=>p.id===id))){
    topics.push({id:'opposition',title:'Oppozitsiya',description:'Oppozitsiya — oq va qora shashka donalarining bir vertikal chiziqda qarama-qarshi joylashuvi.\n\nDiagrammada oppozitsiyaga misol keltirilgan. Ushbu pozitsiyada kim birinchi yursa, o‘sha yutqazadi.',diagrams:['w:c3 b:c5'],ids:opp.slice()});changed=true;
  }
  const rog=db.pzRogatka20261129V1;
  if(!topics.some(t=>t.id==='rogatka')&&Array.isArray(rog)&&rog.length===10&&new Set(rog).size===10&&rog.every(id=>arr.some(p=>p.id===id))){
    topics.push({id:'rogatka',title:'Rogatka kombinatsiyasi',description:'Rogatka — to‘rtta shashka donasining ayri shaklini eslatuvchi maxsus joylashuvi.\n\nDiagrammalarda rogatka shaklining namunalari ko‘rsatilgan.',diagrams:['a1 b2 a3 c3','f4 h4 g3 h2'],ids:rog.slice()});changed=true;
  }
  const heel=db.pzHeel20261129V1;
  if(!topics.some(t=>t.id==='heel-strike')&&Array.isArray(heel)&&heel.length===10&&new Set(heel).size===10&&heel.every(id=>arr.some(p=>p.id===id))){
    topics.push({id:'heel-strike',title:'Tovon zarbasi',description:'Tovon zarbasi — yakuniy urishdan oldin donaning kutilmaganda orqaga urishi bilan bajariladigan kombinatsiya. Diagrammada a1–b2–c3–b4 kataklaridagi oq donalar etik shaklini hosil qiladi. c3 donasi tovon vazifasini bajaradi. Uni orqaga almashish orqali yo‘l ochiladi.\n\n6- va 10-masalalarda berilgan kombinatsion variant mashq qilinadi; barcha himoya javoblariga qarshi majburiy yutuq tasdiqlanmagan.',diagrams:['w:a1 w:b2 w:c3 w:b4 w:f2 b:e7 b:a5 b:e5 b:f4'],ids:heel.slice()});changed=true;
  }
  const ric=db.pzRicochet20261129V1;
  if(!topics.some(t=>t.id==='ricochet')&&Array.isArray(ric)&&ric.length===10&&new Set(ric).size===10&&ric.every(id=>arr.some(p=>p.id===id))){
    topics.push({id:'ricochet',title:'Rikoshet zarbasi',description:'Rikoshet zarbasi — ketma-ket urishlardan iborat kombinatsiya. Dastlabki urishdan keyin raqib donasi javoban uradi va navbatdagi hal qiluvchi urish uchun qulay katakka kelib qoladi. Diagrammada oq h4 donasi oldinga uradi; qora g7 donasi javob urishidan keyin hal qiluvchi zarba ostida qoladi.',diagrams:['w:h4 w:h2 b:h8 b:c7 b:g7 b:h6 b:g5 bk:g3'],ids:ric.slice()});changed=true;
  }
  const hook=db.pzHook20261129V1;
  if(!topics.some(t=>t.id==='hook-strike')&&Array.isArray(hook)&&hook.length===10&&new Set(hook).size===10&&hook.every(id=>arr.some(p=>p.id===id))){
    topics.push({id:'hook-strike',title:'Ilgak zarbasi',description:'Ilgak zarbasi — raqib donasi ketma-ket urish davomida yo‘nalishini o‘zgartirib, ilgakka o‘xshash yo‘l bo‘ylab harakat qiladigan kombinatsiya. Diagrammada 1. d2–c3 yurishidan so‘ng qora b4 donasi ilgaksimon urishni bajaradi.',diagrams:['w:d4 w:e3 w:d2 w:g1 b:f6 b:b4 b:f2'],ids:hook.slice()});changed=true;
  }
  const arrow=db.pzArrow20261129V1;
  if(!topics.some(t=>t.id==='arrow-strike')&&Array.isArray(arrow)&&arrow.length===10&&new Set(arrow).size===10&&arrow.every(id=>arr.some(p=>p.id===id))){
    topics.push({id:'arrow-strike',title:'O‘q zarbasi',description:'O‘q zarbasi — bir diagonal bo‘ylab joylashgan uchta raqib donasini yakuniy yurishda ketma-ket urib olish kombinatsiyasi. Diagrammalarda ushbu diagonal urishning ikki ko‘rinishi tasvirlangan.',diagrams:['w:a1 w:b2 b:c3 b:e5 b:g7','w:g1 b:f2 b:d4 b:b6'],ids:arrow.slice()});changed=true;
  }
  const ladder=db.pzLadder20261129V1;
  if(!topics.some(t=>t.id==='ladder-strike')&&Array.isArray(ladder)&&ladder.length===10&&new Set(ladder).size===10&&ladder.every(id=>arr.some(p=>p.id===id))){
    topics.push({id:'ladder-strike',title:'Zinapoya zarbasi',description:'Zinapoya zarbasi — raqib damkalarini pog‘onama-pog‘ona urib olish kombinatsiyasi. Donalarni qurbon qilish orqali raqib donalari damkaga chiqishga undaladi, so‘ng damkalar tuzoqqa tushiriladi. Diagrammada qora tomon yuradi.',diagrams:['w:h4 w:f2 w:h2 b:h6 bk:c1 bk:e1'],ids:ladder.slice()});changed=true;
  }
  const crossroads=db.pzCrossroads20261129V1;
  if(!topics.some(t=>t.id==='crossroads')&&Array.isArray(crossroads)&&crossroads.length===10&&new Set(crossroads).size===10&&crossroads.every(id=>arr.some(p=>p.id===id))){
    topics.push({id:'crossroads',title:'Chorraha',description:'Chorraha — damkaga chiqish arafasidagi dona ikki yo‘ldan birini tanlay oladigan, ammo har ikkala yo‘lda ham yangi damka tuzoqqa tushadigan vaziyat. Diagrammada qora tomon yuradi: b2 donasi a1 yoki c1 katagiga chiqishi mumkin, lekin oq tomon har ikkala holda ham uni tutadi.',diagrams:['wk:g7 w:e3 b:b2'],ids:crossroads.slice()});changed=true;
  }
  if(changed){db.pzTopics=topics;store.save();}return topics;
}
function list(store) {
  const arr=store.db.puzzles||[], exists=new Set(arr.map(p=>p.id));
  return ensure(store).map(t=>({id:t.id,title:t.title,description:t.description,diagrams:t.diagrams||[],ids:t.ids.slice(),available:t.ids.filter(id=>exists.has(id)).length}));
}
function save(store,j) {
  const title=String(j.title||'').trim(), description=String(j.description||'').trim();
  if (!title||title.length>100||description.length>1500) throw Error('Mavzu nomi yoki matni noto‘g‘ri');
  const ids=Array.isArray(j.ids)?j.ids.map(String):[];
  if (!ids.length||ids.length>100||new Set(ids).size!==ids.length) throw Error('1–100 ta takrorlanmagan masala tanlang');
  const arr=store.db.puzzles||[], exist=new Set(arr.map(p=>p.id));
  if(ids.some(id=>!exist.has(id))) throw Error('Masala topilmadi');
  const diagrams=Array.isArray(j.diagrams)?j.diagrams.map(x=>String(x).trim().toLowerCase()).filter(Boolean):[];
  if(diagrams.length>4||diagrams.some(d=>{const tokens=d.split(/\s+/),sq=tokens.map(s=>s.replace(/^[wb]k?:/,''));return sq.length>12||new Set(sq).size!==sq.length||tokens.some(s=>!(/^(?:[wb]k?:)?[a-h][1-8]$/.test(s)))||sq.some(s=>((s.charCodeAt(0)-97+8-Number(s[1]))%2!==1));})) throw Error('Diagramma uchun qora kataklar yozing: a1 b2 c3');
  const topics=ensure(store), id=j.id==null||j.id===''?'':String(j.id);
  const i=topics.findIndex(t=>t.id===id);
  if(id&&i<0) throw Error('Mavzu topilmadi');
  if(topics.some(t=>t.id!==id&&t.title.toLowerCase()===title.toLowerCase()))throw Error('Bu nomli mavzu mavjud');
  const tid=id||('topic_'+require('crypto').randomBytes(8).toString('hex'));
  const t={id:tid,title,description,diagrams,ids};
  if(i<0)topics.push(t);else topics[i]=t;
  store.db.pzTopics=topics;store.save();return list(store);
}
module.exports={ensure,list,save};
