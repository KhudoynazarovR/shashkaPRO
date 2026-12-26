// Daraxtni orqaga hisoblash: node yol2.js xom.json chiqish.json — yurish bahosi = undan keyingi holatlarning eng yomoni; eng yaxshisidan 0.10 dan ko'p past qolganlar olib tashlanadi
const R=require('../../kkrules.js'),fs=require('fs'),[,,A,B]=process.argv,T=JSON.parse(fs.readFileSync(A)),MG=10,V=new Map();
const key=(b,s)=>b.map(v=>v+2).join('')+(s>0?'w':'b'),mk=m=>m.from+'-'+m.path.join('-');let cut=0,drop=0;
function node(b,s,d){   // navbat Dragonda; null — daraxtda yo'q
  const k=key(b,s);if(V.has(k))return V.get(k);const L=R.moves(b,s);if(L.length===1&&d<60){V.set(k,null);const v=reply(L[0].board,-s,d+1);V.set(k,v);return v}
  const n=T[k];if(!n)return null;V.set(k,Math.max(...n.map(x=>x[1])));for(const x of n){const m=L.find(m=>mk(m)===x[0]),v=reply(m.board,-s,d+1);if(v!=null&&v<x[1]){x[1]=v;cut++}}const v=Math.max(...n.map(x=>x[1]));V.set(k,v);return v}
function reply(b,s,d){let w=null;for(const m of R.moves(b,s)){const v=node(m.board,-s,d);if(v!=null&&(w==null||v<w))w=v}return w}
const st=Array.from({length:64},(_,i)=>((i>>3)+(i&7))%2?(i<24?-1:i>=40?1:0):0);console.log('oq',node(st,1,0),'qora',reply(st,1,0));
const O={};for(const k in T){if(!V.has(k))continue;const top=Math.max(...T[k].map(x=>x[1])),q=T[k].filter(x=>x[1]>=top-MG);drop+=T[k].length-q.length;O[k]=q}
fs.writeFileSync(B,JSON.stringify(O));const v=Object.values(O);console.log('holat',v.length,'tanlovli',v.filter(x=>x.length>1).length,'baho pasaydi',cut,'olib tashlandi',drop,'KB',fs.statSync(B).size>>10);
