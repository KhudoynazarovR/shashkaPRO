'use strict';
const {randomUUID}=require('node:crypto');
// Isolated registration rules; server must supply authenticated uid and eligible users.
function createRegistration({now=Date.now, ttl=300000, maxPairs=32, eligible=()=>false, blocked=()=>true}={}) {
  const invites=new Map(), teams=new Map(), members=new Map();
  let open=true;
  const uid=x=>{if(typeof x!=='string'||!x.trim())throw Error('invalid uid');return x;};
  const active=i=>i&&i.status==='pending'&&i.expiresAt>now();
  const check=(a,b)=>{if(!open||a===b||!eligible(a)||!eligible(b)||blocked(a,b)||blocked(b,a)||members.has(a)||members.has(b)||teams.size>=maxPairs)throw Error('unavailable');};
  function expire(){for(const [id,i] of invites)if(!active(i))invites.delete(id);}
  function invite(from,to){from=uid(from);to=uid(to);expire();check(from,to);if([...invites.values()].some(i=>i.from===from))throw Error('pending invite');if([...invites.values()].filter(i=>i.to===to).length>=5)throw Error('recipient busy');const i={id:randomUUID(),from,to,status:'pending',expiresAt:now()+ttl};invites.set(i.id,i);return {...i};}
  function respond(actor,id,accept){actor=uid(actor);expire();const i=invites.get(id);if(!active(i)||i.to!==actor||typeof accept!=='boolean')throw Error('invalid response');if(!accept){invites.delete(id);return null;}check(i.from,i.to);const t={id:randomUUID(),players:[i.from,i.to]};teams.set(t.id,t);for(const p of t.players)members.set(p,t.id);for(const [k,v] of invites)if(t.players.includes(v.from)||t.players.includes(v.to))invites.delete(k);return {id:t.id,players:[...t.players]};}
  function cancel(actor,id){actor=uid(actor);expire();const i=invites.get(id);if(!active(i)||i.from!==actor)throw Error('invalid cancellation');invites.delete(id);}
  function pending(actor){actor=uid(actor);expire();return [...invites.values()].filter(i=>i.from===actor||i.to===actor).map(i=>({...i}));}
  function list(){return [...teams.values()].map(t=>({id:t.id,players:[...t.players]}));}
  function close(){open=false;invites.clear();}
  return {invite,respond,cancel,pending,list,close};
}
// Results must be from the same team's perspective; null means unfinished.
function score(boards){if(!Array.isArray(boards)||boards.length!==2||boards.some(x=>x!==null&&(!Array.isArray(x)||x.length!==2||![[2,0],[1,1],[0,2],[0,0]].some(v=>v[0]===x[0]&&v[1]===x[1]))))throw Error('invalid board result');if(boards.includes(null))return null;const a=boards[0][0]+boards[1][0],b=boards[0][1]+boards[1][1];return {boardA:a,boardB:b,matchA:a>b?2:a<b?0:1,matchB:b>a?2:b<a?0:1};}
module.exports={createRegistration,score};
