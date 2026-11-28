'use strict';
// Tovon zarbasi: source-order positions, legal lines and verified winning evaluations.
const data=require('./heel_20261129.json'), P=require('./pzcheck');
const key=p=>JSON.stringify(p.board)+p.side;
const FLAG='pzHeel20261129V1', FOLDER='Tovon zarbasi';
module.exports=function(store){
 if(store.db[FLAG])return {added:0,updated:0};
 if(data.length!==10||new Set(data.map(key)).size!==10||data.some(p=>!P.legal(p).ok||!(p.engineEval>=300)))throw Error('Invalid Tovon zarbasi batch');
 const arr=store.db.puzzles=store.db.puzzles||[], by=new Map(), wanted=new Set(data.map(key));
 const known=new Map(require('./combos_import.json').filter(p=>wanted.has(key(p))).map(p=>[key(p),p]));
 for(const p of arr){if((p.goal||'win')==='win'&&wanted.has(key(p))&&!by.has(key(p)))by.set(key(p),p);}
 const used=new Set(arr.map(p=>p.id)), pending=[], updates=[];
 let no=arr.reduce((n,p)=>p.folder===FOLDER?Math.max(n,+p.no||0):n,0);
 for(const p of data){
  const old=by.get(key(p));
  if(old){
   const source=known.get(key(p)), oldLines=old.sols||[old.sol];
   // Repair only the exact old, unedited source. Retain ID, history and other admin changes.
   if(!old.edited && source && JSON.stringify(oldLines)===JSON.stringify(source.sols) && JSON.stringify(oldLines)!==JSON.stringify(p.sols))updates.push([old,p]);
   continue;
  }
  const id='heel20261129_'+p.n;
  if(used.has(id))throw Error('Tovon zarbasi ID collision: '+id);
  const x={id,no:++no,title:'Tovon zarbasi '+no,level:p.level,side:p.side,board:p.board,sol:p.sols[0],sols:p.sols,at:Date.now()+p.n,folder:FOLDER,goal:'win',topicOnly:true,verification:p.verification,conditional:!!p.conditional,src:'2026-11-29 · Tovon zarbasi №'+p.n};
  pending.push(x);by.set(key(p),x);used.add(id);
 }
 const ids=data.map(p=>by.get(key(p)).id);
 for(const [old,p] of updates){old.sol=p.sols[0];old.sols=p.sols;}
 if(pending.length){const fl=store.db.pzFolders=store.db.pzFolders||[];if(!fl.includes(FOLDER))fl.push(FOLDER);arr.push(...pending);}
 if(pending.length||updates.length)store.db.pzVer=(store.db.pzVer||0)+1;
 store.db[FLAG]=ids;store.save();return {added:pending.length,updated:updates.length,ids};
};
