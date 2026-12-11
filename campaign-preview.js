'use strict';
// Shadow mode only: no coins, Premium, Telegram delivery or public access.
function makePreview(store, enabled, clock) {
  const start=Date.parse('2026-12-09T09:00:00+05:00'),end=Date.parse('2026-12-16T21:00:00+05:00');
  const valid=x=>/^[1-9]\d{0,19}$/.test(String(x||''));
  const users=()=>store.users(), active=t=>t>=start&&t<end;
  const prize=n=>n===1?{coins:10000}:n===2?{coins:5000}:n===3?{coins:3000}:n<=10?{coins:1000}:n<=20?{premiumDays:30}:null;
  function capture(u,param) {
    if(!enabled()||!store.isReady()||!u||u.campaignDec26)return false;
    const now=clock(),m=/^promo_dec26_([1-9]\d{0,19})$/.exec(String(param||''));
    if(!m||!active(now)||!valid(u.id)||m[1]===String(u.id)||!users()[m[1]]||u.created!==now&&Math.abs(now-u.created)>1000)return false;
    u.campaignDec26={inviter:m[1],at:now,games:[],opponents:[],qualifiedAt:null};
    store.save();return true;
  }
  function game(room,a,b){
    if(!enabled()||!store.isReady()||!room||room.unrated||room.vsBot||room.masterTest||room.noshowBoth||room.reason==='noshow'||room.reason==='quick_noshow'||!valid(a)||!valid(b)||String(a)===String(b)||!users()[a]||!users()[b]||!room.finished||!['white','black','draw'].includes(room.winner)||Number(room.plies||0)<8||!room.id)return false;
    const now=clock();if(!active(now))return false;
    let changed=false;
    for(const [x,y] of [[String(a),String(b)],[String(b),String(a)]]){
      const r=users()[x].campaignDec26;
      if(!r||r.qualifiedAt!==null||now<r.at||r.inviter===y||r.games.includes(String(room.id))||r.opponents.includes(y))continue;
      r.games.push(String(room.id));r.opponents.push(y);if(r.games.length===3)r.qualifiedAt=now;changed=true;
    }
    if(changed)store.save();return changed;
  }
  function view(uid){
    const scores=new Map();
    let pending=0,minePending=0;
    for(const u of Object.values(users())){
      const r=u.campaignDec26;if(!r||!users()[r.inviter])continue;
      if(r.qualifiedAt===null){pending++;if(r.inviter===String(uid))minePending++;continue;}
      const s=scores.get(r.inviter)||{id:r.inviter,name:String(users()[r.inviter].name||'O‘yinchi').slice(0,20),count:0,reachedAt:0};s.count++;s.reachedAt=Math.max(s.reachedAt,r.qualifiedAt);scores.set(r.inviter,s);
    }
    const rows=[...scores.values()].sort((a,b)=>b.count-a.count||a.reachedAt-b.reachedAt||a.id.localeCompare(b.id)).map((r,i)=>({...r,rank:i+1,referralCoins:r.count*100,prize:prize(i+1)}));
    const mine=rows.find(r=>r.id===String(uid));
    const publicRow=({id,reachedAt,...r})=>({...r,me:id===String(uid)});
    return {preview:true,start,end,now:clock(),pending,participants:rows.length,top:rows.slice(0,20).map(publicRow),mine:mine?{...publicRow(mine),pending:minePending}:{rank:null,count:0,referralCoins:0,pending:minePending,prize:null},payoutsEnabled:false};
  }
  return {capture,game,view};
}
const live=()=>makePreview(require('./store'),()=>(process.env.CAMPAIGN_DEC26_PREVIEW==='1'||process.env.CAMPAIGN_DEC26_LIVE==='1'),Date.now);
module.exports={makePreview,capture:(...a)=>live().capture(...a),game:(...a)=>live().game(...a),view:(uid)=>live().view(uid)};
