'use strict';
function settlementCore(){
 const start=Date.parse('2026-12-09T09:00:00+05:00'),end=Date.parse('2026-12-16T21:00:00+05:00'),day=86400000;
 const valid=id=>/^[1-9]\d{0,19}$/.test(String(id));
 const award=i=>i===1?10000:i===2?5000:i===3?3000:i<=10?1000:0;
 function plan(users){
  const scores=new Map();
  for(const [id,u] of Object.entries(users)){
   const r=u.campaignDec26;if(!r||!valid(id)||!valid(r.inviter)||id===r.inviter||!Object.hasOwn(users,r.inviter)||!Number.isSafeInteger(r.at)||r.at<start||r.at>=end||!Number.isSafeInteger(r.qualifiedAt)||r.qualifiedAt<r.at||r.qualifiedAt>=end||!Array.isArray(r.games)||r.games.length!==3||new Set(r.games).size!==3||!Array.isArray(r.opponents)||r.opponents.length!==3||new Set(r.opponents).size!==3||r.opponents.some(x=>!valid(x)||x===id||x===r.inviter))continue;
   const s=scores.get(r.inviter)||{id:r.inviter,count:0,reached:0};s.count++;s.reached=Math.max(s.reached,r.qualifiedAt);scores.set(r.inviter,s);
  }
  return [...scores.values()].sort((a,b)=>b.count-a.count||a.reached-b.reached||a.id.localeCompare(b.id)).map((s,i)=>({id:s.id,rank:i+1,count:s.count,coins:s.count*100+award(i+1),premiumDays:i>=10&&i<20?30:0}));
 }
 function summary(rows){return {participants:rows.length,confirmed:rows.reduce((a,r)=>a+r.count,0),coins:rows.reduce((a,r)=>a+r.coins,0),premiumRecipients:rows.filter(r=>r.premiumDays).length,premiumDays:rows.reduce((a,r)=>a+r.premiumDays,0)}}
 function apply(users,rows,now){
  if(!Number.isSafeInteger(now)||now<end)throw Error('campaign has not ended');
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('duplicate settlement recipient');
  // Validate all before mutating any user.
  for(const r of rows){const u=users[r.id];if(!u||u.campaignDec26Receipt||!Number.isSafeInteger(u.diamonds??0)||u.diamonds<0||!Number.isSafeInteger((u.diamonds??0)+r.coins)||!Number.isSafeInteger(u.premiumUntil??0)||!Number.isSafeInteger(Math.max(now,u.premiumUntil||0)+r.premiumDays*day))throw Error('invalid or already rewarded account');}
  for(const r of rows){const u=users[r.id];u.diamonds=(u.diamonds??0)+r.coins;if(r.premiumDays)u.premiumUntil=Math.max(now,u.premiumUntil||0)+r.premiumDays*day;u.campaignDec26Receipt={rank:r.rank,count:r.count,coins:r.coins,premiumDays:r.premiumDays,at:now};u.log=Array.isArray(u.log)?u.log.slice(-29):[];u.log.push({t:now,d:r.coins,why:'campaign-dec26'});if(r.premiumDays){u.premLog=Array.isArray(u.premLog)?u.premLog.slice(-19):[];u.premLog.push({t:now,days:r.premiumDays,why:'campaign-dec26'});}}
 }
 return {start,end,plan,summary,apply};
}
module.exports=settlementCore();
