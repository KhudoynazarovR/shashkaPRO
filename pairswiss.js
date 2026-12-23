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
 if(isSolo(s))return soloStandings(s).rows;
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
// Arena (viloyatlar turniridek): har bir o'yinchi mustaqil o'ynaydi, ochkosi juftligiga qo'shiladi.
// Bitta uzun tur; har uchrashuv — bitta doska (a — oqlar juftligi, b — qoralar juftligi)
function startArena(s){s.history=[{number:1,arena:true,solo:true,bye:null,missed:[],matches:[]}];}
const isSolo=s=>!!s.history[0]?.solo;
function soloStandings(s){
 const rows=new Map(),pl=new Map();
 for(const t of s.teams){
  rows.set(t.id,{...t,players:[...t.players],points:0,boardPoints:0,buchholz:0,sb:0,opponents:[],byes:0,played:0,wins:0,streak:0,whites:0,sheet:[],solo:{}});
  for(const u of t.players)rows.get(t.id).solo[u]=pl.set(u,{uid:u,team:t.id,points:0,played:0,wins:0,streak:0,opponents:[],color:0}).get(u);
 }
 const ms=s.history[0].matches.filter(m=>!m.void).sort((a,b)=>(a.at||9e15)-(b.at||9e15));
 for(const m of ms){
  const w=pl.get(m.boards[0].white),k=pl.get(m.boards[0].black),r=m.results[0];
  w.opponents.push(k.uid);k.opponents.push(w.uid);w.color++;k.color--;
  if(!r)continue;
  for(const [p,x,side] of [[w,r[0],0],[k,r[1],1]]){
   const t=rows.get(p.team),hot=!!s.fire&&p.streak>=2&&x>0&&!m.sh;
   let v=m.sh?0:x*(hot?2:1);if(m.bz?.[0]?.[side])v++;
   p.points+=v;p.played++;t.points+=v;t.boardPoints+=x;t.played++;
   if(x===2){p.streak++;p.wins++;t.wins++;}else p.streak=0;
   t.sheet.push({p:v,hot:hot?1:0,m:m.id});
  }
 }
 return {pl,rows:[...rows.values()].sort((a,b)=>b.points-a.points||b.wins-a.wins||b.elo-a.elo||a.id.localeCompare(b.id))};
}
// Bo'sh o'yinchilarni juftlash: ochkosi yaqin, boshqa juftlikdan, oxirgi raqiblari bilan qayta emas (uzoq kutsa — mumkin)
function arenaPairs(s,freeUids,{now,waited=()=>0,rematchMs=25000}){
 const r=s.history[0],{pl}=soloStandings(s),out=[],elo=u=>s.teams.find(t=>t.id===pl.get(u).team).elo;
 let pool=[...new Set(freeUids)].filter(u=>pl.has(u)).map(u=>pl.get(u)).sort((a,b)=>b.points-a.points||elo(b.uid)-elo(a.uid)||a.uid.localeCompare(b.uid));
 const recent=p=>p.opponents.slice(-Math.min(2,Math.max(1,s.teams.length*2-3)));
 const ok=(a,b)=>a.team!==b.team&&(!(recent(a).includes(b.uid)||recent(b).includes(a.uid))||Math.min(waited(a.uid),waited(b.uid))>=rematchMs);
 const rest=[];
 while(pool.length){const a=pool.shift(),i=pool.findIndex(b=>ok(a,b));if(i<0)rest.push(a);else out.push([a,pool.splice(i,1)[0]]);}
 // Ortib qolgan ikki kishi (masalan, sheriklar) tuzilgan juftlikni almashtirib joylanadi
 for(let i=0;i<rest.length;i++)for(let j=i+1;j<rest.length;j++){
  const x=rest[i],y=rest[j],k=out.findIndex(([p,q])=>(ok(x,p)&&ok(y,q))||(ok(x,q)&&ok(y,p)));if(k<0)continue;
  const [p,q]=out[k];out.splice(k,1,...(ok(x,p)&&ok(y,q)?[[x,p],[y,q]]:[[x,q],[y,p]]));rest.splice(j,1);rest.splice(i,1);i--;break;
 }
 return out.map(([a,b])=>{
  const [w,k]=a.color>b.color?[b,a]:a.color<b.color?[a,b]:r.matches.length%2?[b,a]:[a,b];
  const m={id:'a'+(r.matches.length+1),a:w.team,b:k.team,boards:[{white:w.uid,black:k.uid}],results:[null],from:now};r.matches.push(m);return m;
 });
}
function record(s,matchId,board,winner,info={}){
 const r=s.history.at(-1),m=r&&r.matches.find(x=>x.id===matchId);if(!m||m.void||!Number.isInteger(board)||board<0||board>=m.results.length||!['white','black','draw','both'].includes(winner))throw Error('invalid result');
 let x=winner==='draw'?[1,1]:winner==='both'?[0,0]:((winner==='white')===(board===0)?[2,0]:[0,2]);
 const prev=m.results[board];if(prev){if(prev[0]!==x[0]||prev[1]!==x[1])throw Error('conflicting result');return false;}
 m.results[board]=x;
 if(info.berserk)(m.bz=m.bz||[null,null])[board]=x[0]===2?[1,0]:x[1]===2?[0,1]:null;
 if(info.noshow)(m.ns=m.ns||[0,0])[board]=1;
 if(info.short)m.sh=1; // arenada tez durang: ochko yo'q
 if(done(m))m.at=info.now||0;
 return true;
}
module.exports={create,addTeam,standings,nextRound,record,complete,done,startArena,arenaPairs,isSolo};
