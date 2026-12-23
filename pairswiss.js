'use strict';
const {score}=require('./pairrules');
// Serializable, isolated tournament engine. Room creation and auth belong to lobby.
function create(teams,rounds=7){
 if(!Array.isArray(teams)||teams.length<2||teams.length>32||!Number.isInteger(rounds)||rounds<1||rounds>11)throw Error('invalid tournament');
 const ids=new Set(),uids=new Set();
 const entries=teams.map(t=>{if(typeof t.id!=='string'||!t.id||ids.has(t.id)||!Array.isArray(t.players)||t.players.length!==2||t.players.some(p=>typeof p!=='string'||!p)||t.players[0]===t.players[1]||t.players.some(p=>uids.has(p)))throw Error('invalid team');ids.add(t.id);t.players.forEach(p=>uids.add(p));return {id:t.id,players:[...t.players],elo:Number.isFinite(t.elo)?t.elo:0};});
 return {version:1,rounds,teams:entries,history:[]};
}
function standings(s){
 const rows=new Map(s.teams.map(t=>[t.id,{...t,players:[...t.players],points:0,boardPoints:0,buchholz:0,sb:0,opponents:[],byes:0}]));
 for(const r of s.history){if(r.bye){const t=rows.get(r.bye);t.byes++;t.points++;}for(const m of r.matches){const a=rows.get(m.a),b=rows.get(m.b),v=score(m.results);a.opponents.push(b.id);b.opponents.push(a.id);if(!v)continue;a.points+=v.matchA;b.points+=v.matchB;a.boardPoints+=v.boardA;b.boardPoints+=v.boardB;}}
 for(const t of rows.values())t.buchholz=t.opponents.reduce((n,id)=>n+rows.get(id).points,0);
 // Sonneborn-Berger: beaten opponents' points in full, drawn ones at half; decides ties before Elo and id.
 for(const r of s.history)for(const m of r.matches){const v=score(m.results);if(!v)continue;const a=rows.get(m.a),b=rows.get(m.b);if(v.matchA===2)a.sb+=b.points;else if(v.matchA===1)a.sb+=b.points/2;if(v.matchB===2)b.sb+=a.points;else if(v.matchB===1)b.sb+=a.points/2;}
 return [...rows.values()].sort((a,b)=>b.points-a.points||b.buchholz-a.buchholz||b.boardPoints-a.boardPoints||b.sb-a.sb||b.elo-a.elo||a.id.localeCompare(b.id));
}
function complete(r){return !!r&&r.matches.every(m=>m.results.every(x=>x!==null));}
function nextRound(s){
 const last=s.history.at(-1);if(last&&!complete(last))throw Error('unfinished round');if(s.history.length>=s.rounds)throw Error('finished tournament');
 const pool=standings(s);let bye=null;if(pool.length%2){const low=[...pool].reverse().sort((a,b)=>a.byes-b.byes);bye=low[0].id;pool.splice(pool.findIndex(t=>t.id===bye),1);}
 // Prefer score-near opponents, never repeat if a matching can be found within the search budget.
 let budget=25000;
 function search(p){if(!p.length)return [];if(--budget<0)return null;const a=p[0];for(let i=1;i<p.length;i++){const b=p[i];if(a.opponents.includes(b.id))continue;const tail=search(p.slice(1).filter((_,j)=>j!==i-1));if(tail)return [[a,b],...tail];if(budget<0)break;}return null;}
 let pairs=search(pool);if(!pairs){pairs=[];const p=[...pool];while(p.length){const a=p.shift();p.sort((b,c)=>a.opponents.filter(x=>x===b.id).length-a.opponents.filter(x=>x===c.id).length||Math.abs(a.points-b.points)-Math.abs(a.points-c.points));pairs.push([a,p.shift()]);}}
 const number=s.history.length+1;
 const r={number,bye,matches:pairs.map(([a,b],i)=>({id:'r'+number+'m'+(i+1),a:a.id,b:b.id,boards:[{white:a.players[0],black:b.players[0]},{white:b.players[1],black:a.players[1]}],results:[null,null]}))};s.history.push(r);return JSON.parse(JSON.stringify(r));
}
function record(s,matchId,board,winner){
 const r=s.history.at(-1),m=r&&r.matches.find(x=>x.id===matchId);if(!m||![0,1].includes(board)||!['white','black','draw','both'].includes(winner))throw Error('invalid result');
 let x=winner==='draw'?[1,1]:winner==='both'?[0,0]:((winner==='white')===(board===0)?[2,0]:[0,2]);
 const prev=m.results[board];if(prev){if(prev[0]!==x[0]||prev[1]!==x[1])throw Error('conflicting result');return false;}
 m.results[board]=x;return true;
}
module.exports={create,standings,nextRound,record,complete};
