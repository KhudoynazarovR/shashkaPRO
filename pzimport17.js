'use strict';
const data=require('./crossroads_20261129.json'), P=require('./pzcheck');
const key=p=>JSON.stringify(p.board)+p.side;
const FLAG='pzCrossroads20261129V1',FOLDER='Chorraha';
module.exports=function(store){
 if(store.db[FLAG])return {added:0};
 if(data.length!==10||new Set(data.map(key)).size!==10||data.some(p=>!P.legal(p).ok||!(p.engineEval>=300)||!(p.kingsCaptured>=1)))throw Error('Invalid crossroads batch');
 const arr=store.db.puzzles=store.db.puzzles||[], pending=[],used=new Set(arr.map(p=>p.id)),ids=[];
 let no=arr.reduce((n,p)=>p.folder===FOLDER?Math.max(n,+p.no||0):n,0);
 for(const p of data){
  // Only reuse a verified identical line; never replace an existing puzzle or its history.
  const old=arr.find(q=>key(q)===key(p)&&(q.goal||'win')==='win'&&JSON.stringify(q.sols||[q.sol])===JSON.stringify(p.sols)&&P.legal(q).ok);
  if(old){ids.push(old.id);continue;}
  const id='crossroads20261129_'+p.n;if(used.has(id))throw Error('Crossroads ID collision: '+id);
  pending.push({id,no:++no,title:FOLDER+' '+no,level:p.level,side:p.side,board:p.board,sol:p.sols[0],sols:p.sols,at:Date.now()+p.n,folder:FOLDER,goal:'win',topicOnly:true,verification:p.verification,src:'2026-11-29 · Chorraha №'+p.n});
  ids.push(id);used.add(id);
 }
 if(pending.length){const fl=store.db.pzFolders=store.db.pzFolders||[];if(!fl.includes(FOLDER))fl.push(FOLDER);arr.push(...pending);store.db.pzVer=(store.db.pzVer||0)+1;}
 store.db[FLAG]=ids;store.save();return {added:pending.length,ids};
};
