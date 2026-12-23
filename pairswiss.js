'use strict';
const {score}=require('./pairrules');
// Juftlik turniri hisobi (Swiss va Arena uchun umumiy). Xona ochish va huquqlar — pairtour.js da.
// opts.fire: ketma-ket 2 g'alabadan keyin g'alaba/durang ikki barobar. Berserk bonusi — m.bz da (har doska uchun).
function team(t){return {id:t.id,players:[...t.players],elo:Number.isFinite(t.elo)?t.elo:0};}
function validTeam(t){return typeof t.id==='string'&&!!t.id&&Array.isArray(t.players)&&t.players.length===2&&t.players.every(p=>typeof p==='string'&&p)&&t.players[0]!==t.players[1];}
function create(teams,rounds=7,opts={}){
 if(!Array.isArray(teams)||teams.length<2||teams.length>32||!Number.isInteger(rounds)||rounds<1||rounds>11)throw Error('invalid tournament');
 const s={version:1,rounds,fire:opts.fire===true,teams:[],history:[]};
 for(const t of teams)addTeam(s,t);
 return s;
}
function addTeam(s,t){
 if(!validTeam(t)||s.teams.length>=32||s.teams.some(x=>x.id===t.id||x.players.some(p=>t.players.includes(p))))throw Error('invalid team');
 s.teams.push({...team(t),joined:s.history.length+1});
}
const done=m=>m.results.every(x=>x!==null);
function standings(s){
 const rows=new Map(s.teams.map(t=>[t.id,{...t,players:[...t.players],points:0,boardPoints:0,buchholz:0,sb:0,opponents:[],byes:0,played:0,wins:0,streak:0,whites:0,sheet:[]}]));
 for(const r of s.history){
  if(r.bye){const t=rows.get(r.bye);t.byes++;t.points++;t.streak=0;t.sheet.push({p:1,bye:1});}
  for(const id of r.missed||[]){const t=rows.get(id);if(t){t.streak=0;t.sheet.push({p:0,miss:1});}}
  // Arenada ochko uchrashuv tugagan tartibda yig'iladi
  const ms=r.arena?[...r.matches].filter(m=>!m.void).sort((a,b)=>(a.at||9e15)-(b.at||9e15)):r.matches;
  for(const m of ms){
   const a=rows.get(m.a),b=rows.get(m.b),v=score(m.results);
   a.opponents.push(b.id);b.opponents.push(a.id);a.whites++;
   if(!v)continue;
   const empty=v.boardA+v.boardB===0; // hech kim kelmagan
   for(const [t,base,side,bp] of [[a,v.matchA,0,v.boardA],[b,v.matchB,1,v.boardB]]){
    let p=empty?0:base;const hot=!!s.fire&&t.streak>=2&&p>0;if(hot)p*=2;
    for(const z of m.bz||[])if(z&&z[side])p++;
    t.points+=p;t.boardPoints+=bp;t.played++;
    if(base===2&&!empty){t.streak++;t.wins++;}else t.streak=0;
    t.sheet.push({p,hot:hot?1:0,o:side?m.a:m.b,m:m.id});
   }
  }
 }
 for(const t of rows.values())t.buchholz=t.opponents.reduce((n,id)=>n+rows.get(id).points,0);
 for(const r of s.history)for(const m of r.matches){if(m.void)continue;const v=score(m.results);if(!v||v.boardA+v.boardB===0)continue;const a=rows.get(m.a),b=rows.get(m.b);if(v.matchA===2)a.sb+=b.points;else if(v.matchA===1)a.sb+=b.points/2;if(v.matchB===2)b.sb+=a.points;else if(v.matchB===1)b.sb+=a.points/2;}
 const arena=s.history.some(r=>r.arena);
 return [...rows.values()].sort((a,b)=>b.points-a.points||(arena?0:b.buchholz-a.buchholz)||b.boardPoints-a.boardPoints||b.sb-a.sb||b.elo-a.elo||a.id.localeCompare(b.id));
}
function complete(r){return !!r&&r.matches.every(done);}
// Birinchi bo'lib yozilgan tomonning 1-o'yinchisi oq bilan boshlaydi: tomonlar navbatlashadi
function sides(a,b){return a.whites>b.whites?[b,a]:[a,b];}
function match(id,a,b){[a,b]=sides(a,b);return {id,a:a.id,b:b.id,boards:[{white:a.players[0],black:b.players[0]},{white:b.players[1],black:a.players[1]}],results:[null,null]};}
// absent: shu turda juftlanmaydigan juftliklar (0 ochko)
function nextRound(s,absent=[]){
 const last=s.history.at(-1);if(last&&!complete(last))throw Error('unfinished round');if(s.history.length>=s.rounds)throw Error('finished tournament');
 const pool=standings(s).filter(t=>!absent.includes(t.id));if(pool.length<2)throw Error('not enough teams');
 let bye=null;if(pool.length%2){const low=[...pool].reverse().sort((a,b)=>a.byes-b.byes);bye=low[0].id;pool.splice(pool.findIndex(t=>t.id===bye),1);}
 // Prefer score-near opponents, never repeat if a matching can be found within the search budget.
 let budget=25000;
 function search(p){if(!p.length)return [];if(--budget<0)return null;const a=p[0];for(let i=1;i<p.length;i++){const b=p[i];if(a.opponents.includes(b.id))continue;const tail=search(p.slice(1).filter((_,j)=>j!==i-1));if(tail)return [[a,b],...tail];if(budget<0)break;}return null;}
 let pairs=search(pool);if(!pairs){pairs=[];const p=[...pool];while(p.length){const a=p.shift();p.sort((b,c)=>a.opponents.filter(x=>x===b.id).length-a.opponents.filter(x=>x===c.id).length||Math.abs(a.points-b.points)-Math.abs(a.points-c.points));pairs.push([a,p.shift()]);}}
 const number=s.history.length+1;
 const r={number,bye,missed:s.teams.filter(t=>absent.includes(t.id)).map(t=>t.id),matches:pairs.map(([a,b],i)=>match('r'+number+'m'+(i+1),a,b))};s.history.push(r);return JSON.parse(JSON.stringify(r));
}
// Arena: bitta uzun tur, uchrashuvlar bo'shagan juftliklar orasida birma-bir ochiladi
function startArena(s){s.history=[{number:1,arena:true,bye:null,missed:[],matches:[]}];}
function arenaPairs(s,freeIds,{now,waited=()=>0,rematchMs=45000}){
 const r=s.history[0],pool=standings(s).filter(t=>freeIds.includes(t.id)),used=new Set(),made=[];
 const recent=t=>t.opponents.slice(-Math.min(2,Math.max(1,s.teams.length-2)));
 for(let i=0;i<pool.length;i++){
  const a=pool[i];if(used.has(a.id))continue;
  let pick=null,back=null;
  for(let j=i+1;j<pool.length;j++){const b=pool[j];if(used.has(b.id))continue;
   if(recent(a).includes(b.id)||recent(b).includes(a.id)){if(!back&&Math.min(waited(a.id),waited(b.id))>=rematchMs)back=b;continue;}
   pick=b;break;}
  pick=pick||back;if(!pick)continue;
  used.add(a.id);used.add(pick.id);
  const m=match('a'+(r.matches.length+1),a,pick);m.from=now;r.matches.push(m);made.push(m);
 }
 return made;
}
function record(s,matchId,board,winner,info={}){
 const r=s.history.at(-1),m=r&&r.matches.find(x=>x.id===matchId);if(!m||m.void||![0,1].includes(board)||!['white','black','draw','both'].includes(winner))throw Error('invalid result');
 let x=winner==='draw'?[1,1]:winner==='both'?[0,0]:((winner==='white')===(board===0)?[2,0]:[0,2]);
 const prev=m.results[board];if(prev){if(prev[0]!==x[0]||prev[1]!==x[1])throw Error('conflicting result');return false;}
 m.results[board]=x;
 if(info.berserk)(m.bz=m.bz||[null,null])[board]=x[0]===2?[1,0]:x[1]===2?[0,1]:null;
 if(info.noshow)(m.ns=m.ns||[0,0])[board]=1;
 if(done(m))m.at=info.now||0;
 return true;
}
module.exports={create,addTeam,standings,nextRound,record,complete,done,startArena,arenaPairs};
