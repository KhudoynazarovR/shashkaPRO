'use strict';
// Topics are references to existing puzzle IDs; never clone/move a puzzle.
const seed = require('./combos_screens_20261129.json');
const DEFAULT = 'three-piece-column';
const key = p => JSON.stringify(p.board) + p.side;
const own = (obj,k) => Object.prototype.hasOwnProperty.call(obj,k);
function ensure(store) {
  const db=store.db, arr=db.puzzles || [];
  const topics=Array.isArray(db.pzTopics)?db.pzTopics:[];
  if (topics.some(t=>t.id===DEFAULT)) return topics;
  const by=new Map(arr.filter(p=>p.folder==='Kombinatsiyalar').map(p=>[key(p),p.id]));
  const ids=seed.map(p=>by.get(key(p)));
  if (ids.length!==10 || ids.some(id=>!id) || new Set(ids).size!==10) return topics;
  topics.unshift({id:DEFAULT,title:'Uch donali ustun kombinatsiyalari',
    description:'Kombinatsiya va ustun tushunchalarini oldingi darsdan bilasiz. Diagrammalarda uchta shashka donasi bir diagonal bo‘ylab ketma-ket joylashgan ustunlar ko‘rsatilgan. Ushbu usulni 10 ta masala yordamida mashq qiling.',
    diagrams:['a1 b2 c3','f4 g3 h2'],ids});
  db.pzTopics=topics;store.save();return topics;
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
  if(diagrams.length>4||diagrams.some(d=>{const sq=d.split(/\s+/);return sq.length>12||new Set(sq).size!==sq.length||sq.some(s=>!(/^[a-h][1-8]$/.test(s))||((s.charCodeAt(0)-97+8-Number(s[1]))%2!==1));})) throw Error('Diagramma uchun qora kataklar yozing: a1 b2 c3');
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
