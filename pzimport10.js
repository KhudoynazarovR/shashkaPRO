'use strict';
// Opposition endgames: complete legal winning principal lines, verified via Actions.
const data=require('./opposition_20261129.json'), P=require('./pzcheck');
const key=p=>JSON.stringify(p.board)+p.side;
const FLAG='pzOpposition20261129V1', FOLDER='Oppozitsiya';
module.exports=function(store){
 if(store.db[FLAG])return {added:0};
 if(data.length!==10||new Set(data.map(key)).size!==10||data.some(p=>!P.legal(p).ok))throw Error('Invalid opposition batch');
 const arr=store.db.puzzles=store.db.puzzles||[], by=new Map();
 // Reuse an existing legal winning puzzle if present, preserving its progress and folder.
 for(const p of arr){if((p.goal||'win')==='win'&&!by.has(key(p))&&data.some(d=>key(d)===key(p))&&P.legal(p).ok)by.set(key(p),p);}
 const used=new Set(arr.map(p=>p.id)), pending=[];
 let no=arr.reduce((n,p)=>p.folder===FOLDER?Math.max(n,+p.no||0):n,0);
 for(const p of data){
  if(by.has(key(p)))continue;
  const id='opp20261129_'+p.n;
  if(used.has(id))throw Error('Opposition ID collision: '+id);
  const x={id,no:++no,title:'Oppozitsiya '+no,level:p.level,side:p.side,board:p.board,sol:p.sols[0],sols:p.sols,at:Date.now()+p.n,folder:FOLDER,goal:'win',topicOnly:true,src:'2026-11-29 · Oppozitsiya №'+p.n};
  pending.push(x);by.set(key(p),x);used.add(id);
 }
 const ids=data.map(p=>by.get(key(p)).id);
 if(pending.length){const fl=store.db.pzFolders=store.db.pzFolders||[];if(!fl.includes(FOLDER))fl.push(FOLDER);arr.push(...pending);store.db.pzVer=(store.db.pzVer||0)+1;}
 store.db[FLAG]=ids;store.save();return {added:pending.length,ids};
};
