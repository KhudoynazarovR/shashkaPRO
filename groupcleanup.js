'use strict';
// Only IDs returned by our own Telegram send calls are registered.
// Disk checkpoint is independent of games, ratings and the players DB.
const HOUR=3600000, RESULT_MS=30*60000, CANCEL_MS=60000, LIMIT=48*HOUR;
function createQueue({now=Date.now, initial=[], persist, remove, log=()=>{}}){
  const jobs=new Map();
  const key=(chat,mid)=>String(chat)+':'+String(mid);
  const valid=(chat,mid)=>/^-\d+$/.test(String(chat))&&Number.isSafeInteger(Number(mid))&&Number(mid)>0;
  for(const j of initial){if(j&&valid(j.chat,j.mid)&&Number.isFinite(j.sent)&& (j.due===null||Number.isFinite(j.due)))jobs.set(key(j.chat,j.mid),j);}
  let dirty=false, saving=null, busy=false, blockedUntil=0;
  function changed(){dirty=true;}
  async function flush(){
    if(saving)return saving;
    if(!dirty)return true;
    saving=(async()=>{while(dirty){dirty=false;try{await persist(Array.from(jobs.values(),j=>({...j})));}catch(e){dirty=true;log('checkpoint: '+e.message);return false;}}return true;})();
    try{return await saving;}finally{saving=null;}
  }
  function track(chat,mid,{kind='search',due=null,tour=null,sent=now()}={}){
    if(!valid(chat,mid))return false;
    const k=key(chat,mid), old=jobs.get(k);
    jobs.set(k,{chat:String(chat),mid:Number(mid),sent:old?old.sent:sent,kind,due,tour,attempts:0});changed();return true;
  }
  function stage(chat,mid,kind,due){
    const j=jobs.get(key(chat,mid));if(!j)return false;
    j.kind=kind;j.due=due;j.attempts=0;changed();return true;
  }
  function finishTournament(tour,at=now()){
    for(const j of jobs.values())if(j.kind==='announcement'&&j.tour===String(tour)){j.due=at+24*HOUR;changed();}
  }
  function forget(chat,mid){if(jobs.delete(key(chat,mid)))changed();}
  async function tick(){
    if(busy)return;busy=true;
    try{
      await flush();
      if(now()<blockedUntil)return;
      let count=0;
      for(const [k,j] of jobs){
        if(now()-j.sent>=LIMIT){jobs.delete(k);changed();if(j.due!==null)log('Telegram 48h limit: '+k);continue;}
        if(j.due===null||j.due>now())continue;
        if(count++>=10)break;
        const version=j.due, kind=j.kind;let r;
        try{r=await remove(j.chat,j.mid);}catch(e){r=null;}
        if(jobs.get(k)!==j||j.due!==version||j.kind!==kind)continue;
        if(r&&(r.ok||/message to delete not found|message not found/i.test(r.description||''))){jobs.delete(k);changed();continue;}
        if(r&&r.error_code===429){blockedUntil=now()+Math.max(1000,(Number(r.parameters?.retry_after)||1)*1000);j.due=blockedUntil;changed();break;}
        if(r&&[400,403].includes(r.error_code)){jobs.delete(k);changed();log('Telegram rejected: '+k+' '+r.error_code);continue;}
        j.attempts=(j.attempts||0)+1;j.due=now()+Math.min(300000,5000*2**Math.min(j.attempts,6));changed();
      }
      await flush();
    }finally{busy=false;}
  }
  return {track,stage,forget,finishTournament,tick,flush,size:()=>jobs.size};
}
let singleton;
function start(tg){
  if(singleton)return singleton;
  const fs=require('fs'),path=require('path');
  const file=process.env.GROUP_CLEANUP_FILE||path.join(path.dirname(process.env.DB_FILE||path.join(__dirname,'data','players.json')),'group-message-cleanup.json');
  let initial=[];
  try{initial=JSON.parse(fs.readFileSync(file,'utf8'));if(!Array.isArray(initial))throw Error('invalid checkpoint');}catch(e){if(e.code!=='ENOENT')console.log('[group cleanup]',e.message);initial=[];}
  singleton=createQueue({initial,log:s=>console.log('[group cleanup]',s),remove:(chat,mid)=>tg('deleteMessage',{chat_id:chat,message_id:mid}),persist:async rows=>{await fs.promises.mkdir(path.dirname(file),{recursive:true});await fs.promises.writeFile(file+'.tmp',JSON.stringify(rows),{mode:0o600});await fs.promises.rename(file+'.tmp',file);}});
  setInterval(()=>singleton.tick().catch(e=>console.log('[group cleanup]',e.message)),5000).unref();
  singleton.tick().catch(e=>console.log('[group cleanup]',e.message));
  return singleton;
}
function get(){return singleton;}
function cardDue(card,at=Date.now()){
  // natija guruhda doimiy qoladi; faqat bekor qilingan o'yin kartasi o'chadi
  if(card.text.startsWith('🏁'))return {kind:'result',due:card.cancelled?at+CANCEL_MS:null};
  if(card.text.startsWith('🔴'))return {kind:'live',due:at+24*HOUR}; // abandoned server session fallback
  return {kind:'search',due:at+5*60000+15000};
}
module.exports={createQueue,start,get,cardDue,RESULT_MS,CANCEL_MS};
