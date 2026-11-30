'use strict';
const C=require('./weeklycore'),D=require('./weeklydest'),A=require('./gamearchive'),S=require('./store'),fs=require('fs'),path=require('path');
const db=S.archiveQuery,file=path.join(path.dirname(process.env.DB_FILE||path.join(__dirname,'data','players.json')),'weekly-feature.json');
let state=null,chain=Promise.resolve(),busy=false;
const clone=o=>JSON.parse(JSON.stringify(o)),valid=k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k);
async function load(){if(state)return;if(db){await db('CREATE TABLE IF NOT EXISTS weekly_feature (k text PRIMARY KEY,v jsonb NOT NULL)');const r=await db("SELECT v FROM weekly_feature WHERE k='state'");state=Object.assign(C.fresh(),r.rows[0]?.v);}else{try{state=Object.assign(C.fresh(),JSON.parse(fs.readFileSync(file,'utf8')));}catch(e){if(e.code!=='ENOENT')throw e;state=C.fresh();}}}
function run(fn){const p=chain.then(async()=>{await load();return fn();});chain=p.catch(()=>{});return p;}
async function save(s){if(db)await db("INSERT INTO weekly_feature(k,v) VALUES('state',$1::jsonb) ON CONFLICT(k) DO UPDATE SET v=excluded.v",[JSON.stringify(s)]);else{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(s),{mode:0o600});fs.renameSync(file+'.tmp',file);}state=s;}
const allowed=C.weeklyAllowed;
const registered=()=>Object.keys(S.users()).filter(k=>/^[1-9]\d{3,19}$/.test(k));
const recipients=()=>registered().filter(k=>allowed(S.users()[k]));
function subscription(uid){const u=S.users()[uid];return {subscribed:!!(u&&!(u.nf&&u.nf.weekly===false)),declined:!!(u&&u.nf&&u.nf.weekly===false),enabled:!!allowed(u),allEnabled:!(u&&(u.ntfOff||u.ntfOn===false))};}
function link(k){return 'https://t.me/'+String(process.env.BOT_USERNAME||'DraughtsPRObot').replace(/^@/,'')+'/'+(process.env.APP_NAME||'play')+'?startapp=wg_'+k;}
function text(s){return Array.from(String(s||'').replace(/[\u0000-\u001f]/g,' ')).slice(0,60).join('');}
const winner=g=>g.win==='white'?g.w:g.b;
function profile(id){const usr=S.users()[id]||{},av=S.avOf(usr);return {name:text(usr.name)||'O‘yinchi',avatar:typeof av==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(av)?av:null};}
async function get(k,u,full=false){if(!valid(k))return null;const g=await A.find(k),i=C.preparation(state,k,C.info(g));if(!i)return null;const id=g.win==='white'?g.wu:g.bu,av=S.avOf(S.users()[id]);const {wu,bu,...publicG}=g;const {frames,...summary}=i;return {...publicG,key:k,info:full?i:summary,players:full?{white:profile(wu),black:profile(bu)}:undefined,comments:(state.comments[k]||[]).filter(x=>!x.deleted).length,winner:winner(g),avatar:typeof av==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(av)?av:null,link:link(k),...C.stat(state,k,u)};}
async function tick(now=Date.now()){return run(async()=>{const w=C.week(now);if(!state.initialized||state.lastWeek===w||!S.isReady())return;const n=clone(state);n.lastWeek=w;for(const x of C.ranked(n,w-C.WEEK,w)){const g=await A.find(x.key);if(!C.info(g)||g.at>=w)continue;C.publish(n,x.key,now,recipients());C.chatQueue(n,x.key,C.chatIds(n).filter(id=>n.destinations[id].automatic!==false),now);break;}await save(n);});}
async function view(uid,admin){await tick();return run(async()=>({admin,subscription:subscription(uid),featured:state.current?await get(state.current.key,uid):null,week:state.current?.week,nextWeek:C.week(Date.now())+C.WEEK}));}
function listStats(list,uid,admin){return run(()=>{for(const g of list)if(g.highlight&&g.win===g.highlight.side)g.weekly=C.stat(state,g.key,uid);return {list,admin};});}
function vote(k,u,on){return run(async()=>{const g=await get(k,u);if(!g||g.excluded||typeof on!=='boolean')return null;const n=clone(state);C.vote(n,k,u,on,Date.now());await save(n);return C.stat(state,k,u);});}
function admin(k,u,action){return run(async()=>{if(!await get(k,u))return null;const n=clone(state);if(action==='publish')C.publish(n,k,Date.now(),null);else if(action==='remove')C.remove(n,k,Date.now());else if(action==='restore')delete n.excluded[k];else return null;await save(n);return {ok:true,...C.stat(state,k,u)};});}
function setPrep(k,p){return run(async()=>{if(!valid(k))return null;const g=await A.find(k),i=C.info(g),n=clone(state);if(!C.setPreparation(n,k,i,p))return null;await save(n);const a=C.preparation(state,k,i);return {ok:true,startPly:a.startPly,startMove:a.startMove,board:a.board,preparationSelected:true};});}
const chatAdmin=m=>m&&['administrator','creator'].includes(m.status);
async function telegram(method,params){const r=await fetch('https://api.telegram.org/bot'+process.env.BOT_TOKEN+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(params),signal:AbortSignal.timeout(10000)});return r.json();}
async function destinationPermission(id,uid,api=telegram){
 const c=await api('getChat',{chat_id:id});if(!c.ok||!['group','supergroup','channel'].includes(c.result?.type))return null;
 const chat=c.result;if(!/^-[1-9]\d{0,18}$/.test(String(chat.id)))return null;
 const a=await api('getChatMember',{chat_id:chat.id,user_id:uid});if(!a.ok||!chatAdmin(a.result))return null;
 const me=await api('getMe',{});if(!me.ok)return null;
 const b=await api('getChatMember',{chat_id:chat.id,user_id:me.result.id});
 if(!b.ok||!chatAdmin(b.result)||(chat.type==='channel'&&b.result.status!=='creator'&&b.result.can_post_messages!==true))return null;
 return {id:String(chat.id),title:text(chat.title||chat.username||String(chat.id)),type:chat.type};
}
async function chatCommand(msg,on,arg,api=telegram){
 const answer=async t=>{await api('sendMessage',{chat_id:msg.chat.id,text:t});return true;};
 if(!msg.from||msg.from.is_bot||msg.sender_chat)return answer('Buyruqni shaxsiy hisobingizdan yuboring.');
 const target=msg.chat.type==='private'?String(arg||'').trim():String(msg.chat.id);
 if(!/^(-[1-9]\d{0,18}|@[A-Za-z0-9_]{5,32})$/.test(target))return answer('Guruhda /weeklyon yozing. Kanal uchun botga shaxsiy chatda /weeklyon @kanal yoki /weeklyon -100… yozing. O‘chirish: /weeklyoff.');
 try{
  let dest;
  if(on)dest=await destinationPermission(target,msg.from.id,api);
  else{const c=await api('getChat',{chat_id:target});if(c.ok&&['group','supergroup','channel'].includes(c.result?.type)){const a=await api('getChatMember',{chat_id:c.result.id,user_id:msg.from.id});if(a.ok&&chatAdmin(a.result))dest={id:String(c.result.id)};}}
  if(!dest)return answer('Ruxsat yo‘q. Siz chat administratori bo‘lishingiz, bot esa post yubora oladigan administrator bo‘lishi kerak.');
  await run(async()=>{const n=clone(state);if(on)n.destinations[dest.id]={...dest,enabled:true,automatic:true,available:true};else n.destinations[dest.id]={...n.destinations[dest.id],id:dest.id,enabled:false,automatic:false};await save(n);});
  return answer(on?'Haftalik chiroyli o‘yin xabarlari yoqildi. O‘chirish: /weeklyoff.':'Haftalik chiroyli o‘yin xabarlari o‘chirildi.');
 }catch(e){return answer('Sozlama saqlanmadi. Qayta urinib ko‘ring.');}
}
function chatGone(m){discoverCache=null;const id=String(m.chat?.id||''),b=m.new_chat_member,ch=m.chat;if(!D.chatId(id)||!['group','supergroup','channel'].includes(ch.type))return Promise.resolve();return run(async()=>{const n=clone(state),old=n.destinations[id];if(D.canPost(ch.type,b)){D.merge(n,{found:[{id,title:text(ch.title||ch.username||id),type:ch.type}],denied:[]});}else{if(!old)return;n.destinations[id]={...old,available:false};}await save(n);});}
let discoverTask=null,discoverCache=null;
async function discoverChats(force=false,api=telegram){
 if(!force&&discoverCache&&Date.now()-discoverCache.at<30000)return discoverCache;
 if(discoverTask)return discoverTask;
 discoverTask=(async()=>{
  const ids=await run(()=>D.candidates(S.db||{},process.env,state.destinations));
  if(!process.env.BOT_TOKEN&&api===telegram)return {found:[],unknown:ids.length,at:Date.now()};
  const report=await D.inspect(ids,api);
  await run(async()=>{const n=clone(state);D.merge(n,report);await save(n);});
  return discoverCache={...report,at:Date.now()};
 })().finally(()=>{discoverTask=null;});
 return discoverTask;
}
async function broadcastChats(k,ids){if(!valid(k)||!Array.isArray(ids)||ids.length>1000)return null;const report=await discoverChats(true),verified=new Set(report.found.map(x=>x.id));return run(async()=>{if(!await get(k,''))return null;const n=clone(state),d=C.chatQueue(n,k,ids.map(String).filter(x=>verified.has(x)),Date.now());if(!d)return null;await save(n);return d;});}
async function broadcastStatus(k,u){let report;try{report=await discoverChats();}catch(e){report={found:[],unknown:1};}const verified=new Set(report.found.map(x=>x.id));return run(async()=>{if(!valid(k)||!await get(k,''))return null;const g=await A.find(k),i=C.preparation(state,k,C.info(g));return {...C.delivery(state,k,recipients()),registered:registered().length,chats:C.delivery({...state,jobs:state.chatJobs},k,C.chatIds(state).filter(id=>verified.has(id))),chatCheckUnknown:report.unknown,destinations:C.chatIds(state).filter(id=>verified.has(id)).map(id=>({id,title:state.destinations[id].title,type:state.destinations[id].type,automatic:state.destinations[id].automatic!==false,queued:!!state.chatJobs[k]?.ids.includes(id)})),subscription:subscription(u),caption:caption(g,i),captionHtml:caption(g,i,true)};});}
function broadcast(k){return run(async()=>{if(!valid(k)||!await get(k,''))return null;const n=clone(state),d=C.queue(n,k,recipients(),Date.now());if(!d)return null;await save(n);return d;});}
function commentGet(k,u,adm,offset){return run(async()=>{if(!await get(k,u))return null;return C.commentList(state,k,u,adm,offset,profile);});}
function commentPost(k,u,adm,j){return run(async()=>{const g=await get(k,u);if(!g)return {error:'not_found'};const n=clone(state),r=C.commentAction(n,k,u,adm,j,Date.now(),g.info.plies);if(r.ok)await save(n);return r;});}
function voters(k,u,offset){return run(async()=>{if(!await get(k,u))return null;const v=Object.entries(state.votes[k]||{}).sort((a,b)=>b[1]-a[1]);offset=Math.max(0,Math.floor(+offset||0));return {count:v.length,list:v.slice(offset,offset+30).map(([id])=>profile(id)),next:offset+30<v.length?offset+30:null};});}
const {svg}=require('./weeklyart');
async function png(g,i){const sharp=require('sharp');let a=null;try{const u=S.users()[g.win==='white'?g.wu:g.bu],m=/^data:image\/jpeg;base64,(.+)$/.exec((u&&S.avOf(u))||'');if(m)a='data:image/png;base64,'+(await sharp(Buffer.from(m[1],'base64')).resize(120,120,{fit:'cover'}).png().toBuffer()).toString('base64');}catch(e){}return sharp(Buffer.from(svg(g,i,a))).png().toBuffer();}
function caption(g,i,html=false){
 const esc=v=>String(v==null?'':v).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 const bold=v=>html?'<b>'+esc(v)+'</b>':v, safe=v=>html?esc(v):v;
 const title=bold('🏆 HAFTANING ENG CHIROYLI O‘YINI');
 const w='⚪ '+safe(text(g.w))+(g.we?' · '+safe(String(g.we)):''),bl='⚫ '+safe(text(g.b))+(g.be?' · '+safe(String(g.be)):'');
 const stats=bold('Natija:')+' '+(g.win==='white'?'1–0':'0–1')+' | '+safe(text(g.tc||'—'))+' | '+i.moves+' yurish';
 const capture=i.comboMove+'-yurishda '+(i.side==='white'?'oq':'qora')+' donalar bir yurishda '+i.men+' ta dona'+(i.kings?' va '+i.kings+' ta damkani':'ni')+' urdi.';
 const block=bold('Ajoyib kombinatsiya!')+'\n'+capture+'\n\nPartiyani tomosha qiling, kombinatsiyani o‘rganing va mahoratingizni oshiring!';
 const position='Rasm: urishdan oldingi pozitsiya. To‘liq kombinatsiyani doskada tomosha qiling.';
 return title+'\n\n'+w+'\n'+bl+'\n'+stats+'\n\n'+(html?'<blockquote>'+block+'</blockquote>':block)+'\n'+(html?'<i>'+position+'</i>':position)+'\n\n❤️ Ovoz bering va fikringizni izohlarda qoldiring.\n\n'+bold('ShashkaPRO')+' — '+(html?'<i>mahorat sari birga!</i>':'mahorat sari birga!');
}
function markup(k,n,shared=false){const l=link(k);return {inline_keyboard:[[{text:'▶ O‘yinni tomosha qilish',url:l}],[{text:'❤️ '+n,callback_data:'wg:'+Buffer.from(k,'hex').toString('base64url')},{text:'↗ Ulashish',url:'https://t.me/share/url?url='+encodeURIComponent(l)}],...(shared?[]:[[{text:'🔕 Xabarlarni o‘chirish',callback_data:'nf:off:weekly'}]])]};}
async function photoSend(uid,k,g,i,photo,likes){const f=new FormData();f.append('chat_id',uid);f.append('photo',new Blob([photo],{type:'image/png'}),'weekly.png');f.append('caption',caption(g,i,true));f.append('parse_mode','HTML');f.append('reply_markup',JSON.stringify(markup(k,likes,String(uid).startsWith('-'))));return (await fetch('https://api.telegram.org/bot'+process.env.BOT_TOKEN+'/sendPhoto',{method:'POST',body:f,signal:AbortSignal.timeout(20000)})).json();}
const testAt=new Map();
async function preview(k,u){const now=Date.now();if(!process.env.BOT_TOKEN)return {error:'bot_unavailable'};if(testAt.has(u)&&now-testAt.get(u)<15000)return {error:'slow_down'};const plan=await run(async()=>{const g=valid(k)&&await A.find(k),i=C.preparation(state,k,C.info(g));return i?{g,i,likes:C.stat(state,k,u).likes}:null;});if(!plan)return {error:'not_found'};if(testAt.has(u)&&Date.now()-testAt.get(u)<15000)return {error:'slow_down'};testAt.set(u,Date.now());try{const photo=await png(plan.g,plan.i),r=await photoSend(u,k,plan.g,plan.i,photo,plan.likes);return r&&r.ok?{ok:true}:{error:r?.error_code===403||r?.error_code===400?'bot_chat_unavailable':r?.error_code===429?'slow_down':'send_failed'};}catch(e){console.error('[weekly preview]',e.message);return {error:'send_failed'};}}
async function pump(){if(busy||!process.env.BOT_TOKEN||!S.isReady())return;busy=true;try{await tick();const plan=await run(async()=>{const k=state.current?.key,ready=j=>j&&!j.cancelled&&j.pos<j.ids.length&&(j.retryAt||0)<=Date.now();const bucket=ready(state.chatJobs[k])?'chatJobs':ready(state.jobs[k])?'jobs':null;if(!bucket)return null;const g=await A.find(k),i=C.preparation(state,k,C.info(g));return i?{k,g,i,bucket}:null;});if(!plan)return;const photo=await png(plan.g,plan.i);
 for(let n=0;n<10;n++){const claim=await run(async()=>{const j=state[plan.bucket][plan.k];if(!j||j.cancelled||state.current?.key!==plan.k||j.pos>=j.ids.length)return null;const s=clone(state),q=s[plan.bucket][plan.k],u=q.ids[q.pos++],ok=plan.bucket==='chatJobs'?!!s.destinations[u]?.enabled&&s.destinations[u].available!==false:allowed(S.users()[u]);if(!ok)q.skipped=(q.skipped||0)+1;await save(s);return {u,ok};});if(!claim)break;if(!claim.ok)continue;
 let r;try{r=await photoSend(claim.u,plan.k,plan.g,plan.i,photo,C.stat(state,plan.k,claim.u).likes);}catch(e){}
 await run(async()=>{const s=clone(state),j=s[plan.bucket][plan.k];if(r?.ok)j.sent++;else if(r?.error_code===429){j.pos--;j.retryAt=Date.now()+Math.max(20,+r.parameters?.retry_after||20)*1000;}else {j.failed++;if(plan.bucket==='chatJobs'&&r?.error_code===403&&s.destinations[claim.u])s.destinations[claim.u].available=false;}await save(s);});if(r?.error_code===429)break;await new Promise(r=>setTimeout(r,350));}
 }catch(e){console.error('[weekly]',e.message);}finally{busy=false;}}
async function onCallback(q){if(!/^wg:[A-Za-z0-9_-]{43}$/.test(q.data||''))return false;const k=Buffer.from(q.data.slice(3),'base64url').toString('hex'),u=String(q.from.id),tg=require('./gcard').tg;try{const v=await run(async()=>{const g=await get(k,u);if(!g||g.excluded)return null;const s=clone(state);C.vote(s,k,u,!g.liked,Date.now());await save(s);return C.stat(state,k,u);});await tg('answerCallbackQuery',{callback_query_id:q.id,text:v?(v.liked?'Ovoz qabul qilindi':'Ovoz bekor qilindi'):'Tanlovda emas'});if(v&&q.message)await tg('editMessageReplyMarkup',{chat_id:q.message.chat.id,message_id:q.message.message_id,reply_markup:markup(k,v.likes,q.message.chat.type!=='private')});}catch(e){await tg('answerCallbackQuery',{callback_query_id:q.id,text:'Qayta urinib ko‘ring'});}return true;}
function start(){const f=()=>{tick().catch(e=>console.error('[weekly]',e.message));pump();};setInterval(f,20000).unref();setTimeout(f,4000).unref();}
function handle(req,res,url,h){if(!url.pathname.startsWith('/api/weekly'))return false;const t=h.verifyInitData(req.headers['x-init-data']||'',process.env.BOT_TOKEN);if(!t){h.send(res,401,{error:'auth'});return true;}const u=String(t.id),adm=h.isAdmin(u),p=url.pathname,k=url.searchParams.get('key')||'';const out=pr=>pr.then(d=>h.send(res,d?200:404,d||{error:'not_found'})).catch(e=>{console.error('[weekly]',e.message);h.send(res,503,{error:'weekly_unavailable'});});
 if(req.method==='GET'){if(p==='/api/weekly')out(view(u,adm));else if(p==='/api/weekly/game')out(run(()=>get(k,u,true)));else if(p==='/api/weekly/comments')out(commentGet(k,u,adm,url.searchParams.get('offset')));else if(p==='/api/weekly/voters')out(voters(k,u,url.searchParams.get('offset')));else if(p==='/api/weekly/broadcast'){if(!adm)h.send(res,403,{error:'admin'});else out(broadcastStatus(k,u));}else h.send(res,404,{error:'not_found'});return true;}
 if(req.method==='POST'&&p==='/api/weekly/preparation'){if(!adm){h.send(res,403,{error:'admin'});return true;}h.readBody(req,2048,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}out(setPrep(j.key,j.ply));});return true;}
 if(req.method==='POST'&&p==='/api/weekly/comments'){h.readBody(req,4096,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}commentPost(j.key,u,adm,j).then(d=>h.send(res,d.ok?200:d.error==='forbidden'?403:400,d)).catch(e=>h.send(res,503,{error:'weekly_unavailable'}));});return true;}
 if(req.method==='POST'&&p==='/api/weekly/preview'){if(!adm){h.send(res,403,{error:'admin'});return true;}h.readBody(req,2048,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}preview(j.key,u).then(d=>h.send(res,d.ok?200:d.error==='slow_down'?429:400,d)).catch(e=>h.send(res,503,{error:'send_failed'}));});return true;}
 if(req.method==='POST'&&p==='/api/weekly/broadcast-chats'){if(!adm){h.send(res,403,{error:'admin'});return true;}h.readBody(req,64000,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}out(broadcastChats(j.key,j.ids));});return true;}
 if(req.method==='POST'&&p==='/api/weekly/broadcast'){if(!adm){h.send(res,403,{error:'admin'});return true;}h.readBody(req,2048,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}out(broadcast(j.key));});return true;}
 if(req.method==='POST'&&(p==='/api/weekly/vote'||p==='/api/weekly/admin')){if(p.endsWith('/admin')&&!adm){h.send(res,403,{error:'admin'});return true;}h.readBody(req,2048,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}out(p.endsWith('/admin')?admin(j.key,u,j.action):vote(j.key,u,j.on));});return true;}
 h.send(res,405,{error:'method'});return true;}
module.exports={handle,listStats,start,onCallback,svg,caption,chatCommand,chatGone,destinationPermission,markup,discoverChats};
