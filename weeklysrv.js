'use strict';
const C=require('./weeklycore'),D=require('./weeklydest'),M=require('./weeklymusic'),A=require('./gamearchive'),S=require('./store'),fs=require('fs'),path=require('path');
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
// 📊 Reyting oynasi: hamma vaqtdagi eng ko'p ovoz olgan o'yinlar
function topGames(u,n=30){return run(async()=>{const L=Object.entries(state.votes).filter(([k,v])=>valid(k)&&!state.excluded[k]&&Object.keys(v).length).sort((a,b)=>Object.keys(b[1]).length-Object.keys(a[1]).length||a[0].localeCompare(b[0])),out=[];for(const [k] of L.slice(0,n*2)){if(out.length>=n)break;const g=await get(k,u);if(g)out.push({id:k,w:text(g.w),b:text(g.b),win:g.win,r:g.likes,men:g.info.men,kings:g.info.kings,board:g.info.board.flat().join('')});}return out;});}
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
function queueReelBatch(C,n,k,ids,now,audio,resend,pumping){
 const old=n.reelJobs[k];
 if(pumping||(old&&!old.cancelled&&old.pos<old.ids.length))return {error:'audio_busy'};
 const approved=new Set(C.chatIds(n)),targets=[...new Set(ids)].filter(id=>approved.has(id)),known=new Set(old?.ids||[]);
 const d=C.chatQueue(n,k,targets,now,'reel');
 if(!d)return null;
 const j=n.reelJobs[k],again=resend?targets.filter(id=>known.has(id)):[];
 if(again.length){j.ids.push(...again);delete j.cancelled;}
 const added=d.added+again.length;
 if(added){j.audio=audio;delete j.fileId;delete j.renderError;delete j.retryAt;}
 return {...C.delivery({...n,jobs:n.reelJobs},k,targets),added};
}
async function broadcastChats(k,ids,mode='photo',resend=false){if(!valid(k)||!['photo','reel'].includes(mode)||!Array.isArray(ids)||ids.length>1000)return null;const report=await discoverChats(true),verified=new Set(report.found.map(x=>x.id));return run(async()=>{if(!await get(k,''))return null;if(mode==='reel'){const g=await A.find(k),i=C.preparation(state,k,C.info(g));if(!require('./weeklyreel').info(g,i,k))return null;}const n=clone(state),targets=ids.map(String).filter(x=>verified.has(x)),now=Date.now(),d=mode==='reel'?queueReelBatch(C,n,k,targets,now,audioChoice(n,k),resend===true,busy):C.chatQueue(n,k,targets,now,mode);if(!d||d.error)return d;await save(n);return d;});}
function audioChoice(s,k){return M.resolve(s.musicSettings[k],M.tracks(s).map(x=>x.id),k);}
function musicView(s,k){const list=M.tracks(s);return {tracks:list,settings:M.settings(s.musicSettings[k],list.map(x=>x.id)),locked:s.reelJobs[k]?.audio||null,preview:s.reelPreviewJobs[k]?{pending:s.reelPreviewJobs[k].ids.length>s.reelPreviewJobs[k].pos,sent:s.reelPreviewJobs[k].sent,error:s.reelPreviewJobs[k].renderError||null,failed:s.reelPreviewJobs[k].failed}:null};}
async function addMusic(name,bytes){const b=await M.normalize(bytes);return run(async()=>{const n=clone(state);if(Object.keys(n.musicTracks).length>=M.LIMIT)throw Error('audio_limit');const id=M.newId();await M.put(id,b);n.musicTracks[id]={name:M.title(name),at:Date.now()};await save(n);return {ok:true,id};});}
async function musicChange(k,j){return run(async()=>{const n=clone(state),ids=M.tracks(n).map(x=>x.id);if(j.action==='settings'){if(!valid(k)||!await get(k,''))return null;n.musicSettings[k]=M.settings(j.settings,ids);}
 else if(j.action==='favorite'&&ids.includes(j.id))n.musicFavorites[j.id]=!!j.on;
 else if(j.action==='rename'&&M.idOk(j.id)&&ids.includes(j.id))n.musicTracks[j.id].name=M.title(j.name);
 else if(j.action==='delete'&&M.idOk(j.id)&&ids.includes(j.id)){n.musicTracks[j.id].deleted=true;delete n.musicFavorites[j.id];for(const v of Object.values(n.musicSettings))if(v.track===j.id)v.track='none';}
 else return null;await save(n);return musicView(n,k);});}
async function queueReelPreview(k,u){return run(async()=>{if(!valid(k)||state.current?.key!==k||state.excluded[k])return null;const g=await A.find(k),i=C.preparation(state,k,C.info(g));if(!require('./weeklyreel').info(g,i,k))return null;const old=state.reelPreviewJobs[k];if(old&&(!old.cancelled&&old.pos<old.ids.length||Date.now()-old.created<30000))return {error:'audio_busy'};const n=clone(state);n.reelPreviewJobs[k]={ids:[u],pos:0,sent:0,failed:0,skipped:0,created:Date.now(),audio:audioChoice(n,k)};await save(n);return {ok:true};});}
async function musicFromTelegram(msg,api){const a=msg.audio||msg.document;if(!a||!a.file_id||!a.file_size||a.file_size>M.MAX)return {error:'audio_invalid'};const f=await api('getFile',{file_id:a.file_id});if(!f?.ok||!f.result?.file_path||!/^[A-Za-z0-9_./-]+$/.test(f.result.file_path)||f.result.file_path.includes('..'))return {error:'audio_invalid'};const r=await fetch('https://api.telegram.org/file/bot'+process.env.BOT_TOKEN+'/'+f.result.file_path,{signal:AbortSignal.timeout(15000)});if(!r.ok)return {error:'audio_invalid'};const reader=r.body.getReader(),chunks=[];let size=0;try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>M.MAX){await reader.cancel();return {error:'audio_invalid'};}chunks.push(Buffer.from(x.value));}}finally{reader.releaseLock();}return addMusic(String(msg.caption||'').replace(/^\/reelmusic(?:@\w+)?\s*/i,'')||a.title||a.file_name||'Telegram audio',Buffer.concat(chunks));}
async function broadcastStatus(k,u){let report;try{report=await discoverChats();}catch(e){report={found:[],unknown:1};}const verified=new Set(report.found.map(x=>x.id));return run(async()=>{if(!valid(k)||!await get(k,''))return null;const g=await A.find(k),i=C.preparation(state,k,C.info(g));return {...C.delivery(state,k,recipients()),registered:registered().length,chats:C.delivery({...state,jobs:state.chatJobs},k,C.chatIds(state).filter(id=>verified.has(id))),reels:C.delivery({...state,jobs:state.reelJobs},k,C.chatIds(state).filter(id=>verified.has(id))),reelError:state.reelJobs[k]?.renderError||null,music:musicView(state,k),chatCheckUnknown:report.unknown,destinations:C.chatIds(state).filter(id=>verified.has(id)).map(id=>({id,title:state.destinations[id].title,type:state.destinations[id].type,automatic:state.destinations[id].automatic!==false,queued:!!state.chatJobs[k]?.ids.includes(id),reelQueued:!!state.reelJobs[k]?.ids.includes(id)})),subscription:subscription(u),caption:caption(g,i),captionHtml:caption(g,i,true)};});}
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
const jFile=j=>j?.fileId||null;
async function reelSend(uid,k,g,i,video,likes,fileId){const cap=caption(g,i,true).replace('Rasm: urishdan oldingi pozitsiya. To‘liq kombinatsiyani doskada tomosha qiling.','Video: haqiqiy partiya yurishlari.');if(fileId)return telegram('sendVideo',{chat_id:uid,video:fileId,supports_streaming:true,caption:cap,parse_mode:'HTML',reply_markup:markup(k,likes,true)});const f=new FormData();f.append('chat_id',uid);f.append('video',new Blob([fs.readFileSync(video.file)],{type:'video/mp4'}),'ShashkaPRO-weekly.mp4');f.append('supports_streaming','true');f.append('width','720');f.append('height','1280');f.append('duration',String(Math.round(video.dur)));f.append('caption',cap);f.append('parse_mode','HTML');f.append('reply_markup',JSON.stringify(markup(k,likes,true)));if(video.cover)f.append('thumbnail',new Blob([video.cover],{type:'image/jpeg'}),'cover.jpg');return (await fetch('https://api.telegram.org/bot'+process.env.BOT_TOKEN+'/sendVideo',{method:'POST',body:f,signal:AbortSignal.timeout(90000)})).json();}
async function pump(){let dir=null;if(busy||!process.env.BOT_TOKEN||!S.isReady())return;busy=true;try{await tick();const plan=await run(async()=>{const k=state.current?.key,ready=j=>j&&!j.cancelled&&j.pos<j.ids.length&&(j.retryAt||0)<=Date.now();const bucket=ready(state.reelPreviewJobs[k])?'reelPreviewJobs':ready(state.chatJobs[k])?'chatJobs':ready(state.reelJobs[k])?'reelJobs':ready(state.jobs[k])?'jobs':null;if(!bucket)return null;const g=await A.find(k),i=C.preparation(state,k,C.info(g));return i?{k,g,i,bucket,fileId:jFile(state[bucket][k]),audio:state[bucket][k]?.audio||{track:'none',volume:35,effects:true,effectVolume:80}}:null;});if(!plan)return;let photo=null,video=null,fileId=plan.fileId;const isReel=plan.bucket==='reelJobs'||plan.bucket==='reelPreviewJobs';if(isReel){if(!fileId){const I=require('./weeklyreel').info(plan.g,plan.i,plan.k);dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'weekly-reel-'));try{if(!I)throw Error('Yurishlar aniq emas yoki video juda uzun');I.audio={...plan.audio,musicPath:await M.materialize(plan.audio.track,dir)};video=await require('./reelgen').makeWeekly(I,path.join(dir,'weekly.mp4'));if(!video)return;}catch(e){await run(async()=>{const s=clone(state),j=s[plan.bucket][plan.k];j.renderError=text(e.message);j.retryAt=Date.now()+120000;await save(s);});return;}}}else photo=await png(plan.g,plan.i);
 for(let n=0;n<10;n++){const claim=await run(async()=>{const j=state[plan.bucket][plan.k];if(!j||j.cancelled||state.current?.key!==plan.k||j.pos>=j.ids.length)return null;const s=clone(state),q=s[plan.bucket][plan.k],u=q.ids[q.pos++],ok=plan.bucket==='reelPreviewJobs'?true:plan.bucket!=='jobs'?!!s.destinations[u]?.enabled&&s.destinations[u].available!==false:allowed(S.users()[u]);if(!ok)q.skipped=(q.skipped||0)+1;await save(s);return {u,ok};});if(!claim)break;if(!claim.ok)continue;
 let r;try{r=isReel?await reelSend(claim.u,plan.k,plan.g,plan.i,video,C.stat(state,plan.k,claim.u).likes,fileId):await photoSend(claim.u,plan.k,plan.g,plan.i,photo,C.stat(state,plan.k,claim.u).likes);if(r?.ok&&isReel&&r.result?.video?.file_id)fileId=r.result.video.file_id;}catch(e){}
 await run(async()=>{const s=clone(state),j=s[plan.bucket][plan.k];if(r?.ok){j.sent++;if(isReel){if(fileId)j.fileId=fileId;delete j.renderError;}}else if(r?.error_code===429){j.pos--;j.retryAt=Date.now()+Math.max(20,+r.parameters?.retry_after||20)*1000;}else {j.failed++;if(plan.bucket!=='jobs'&&plan.bucket!=='reelPreviewJobs'&&r?.error_code===403&&s.destinations[claim.u])s.destinations[claim.u].available=false;}await save(s);});if(r?.error_code===429)break;await new Promise(r=>setTimeout(r,350));}
 }catch(e){console.error('[weekly]',e.message);}finally{if(dir)try{fs.rmSync(dir,{recursive:true,force:true});}catch(e){}busy=false;}}
async function onCallback(q){if(!/^wg:[A-Za-z0-9_-]{43}$/.test(q.data||''))return false;const k=Buffer.from(q.data.slice(3),'base64url').toString('hex'),u=String(q.from.id),tg=require('./gcard').tg;try{const v=await run(async()=>{const g=await get(k,u);if(!g||g.excluded)return null;const s=clone(state);C.vote(s,k,u,!g.liked,Date.now());await save(s);return C.stat(state,k,u);});await tg('answerCallbackQuery',{callback_query_id:q.id,text:v?(v.liked?'Ovoz qabul qilindi':'Ovoz bekor qilindi'):'Tanlovda emas'});if(v&&q.message)await tg('editMessageReplyMarkup',{chat_id:q.message.chat.id,message_id:q.message.message_id,reply_markup:markup(k,v.likes,q.message.chat.type!=='private')});}catch(e){await tg('answerCallbackQuery',{callback_query_id:q.id,text:'Qayta urinib ko‘ring'});}return true;}
function start(){const f=()=>{tick().catch(e=>console.error('[weekly]',e.message));pump();};setInterval(f,20000).unref();setTimeout(f,4000).unref();}

 // Independent analysis video jobs: no changes to weekly publication or ratings.
 const analysisJobs=new Map();
 const analysisCoord=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isInteger(v)&&v>=0&&v<8)&&(p[0]+p[1])%2===1;
 const analysisName=(v,d)=>Array.from(String(v||d).replace(/[\p{Cc}\p{Cf}]/gu,'').trim()).slice(0,32).join('')||d;
 function analysisInfo(j){
   const b=j.b,moves=j.moves;
   if(!Array.isArray(b)||b.length!==8||!b.every((r,i)=>Array.isArray(r)&&r.length===8&&r.every((v,k)=>Number.isInteger(v)&&v>=0&&v<=4&&(!v||(i+k)%2===1)))||![1,-1].includes(j.side)||!Array.isArray(moves)||!moves.length||moves.length>80)throw Error('invalid_moves');
   const pieces=b.flat();if(pieces.filter(v=>v===1||v===3).length>12||pieces.filter(v=>v===2||v===4).length>12)throw Error('invalid_board');
   const R=require('./vrules')._t,coord=p=>({r:p[0],c:p[1]});let st={b:b.map(r=>r.slice()),dead:[],forced:null,turn:j.side===1?'white':'black'},mv=[],men=0,kings=0;
   for(let i=0;i<moves.length;i++){
     const m=moves[i],p=m?.path,c=m?.caps;
     if(!Array.isArray(p)||p.length<2||p.length>13||!p.every(analysisCoord)||!Array.isArray(c)||!c.every(analysisCoord)||(c.length?c.length!==p.length-1:p.length!==2))throw Error('invalid_moves');
     const col=st.turn;
     for(let n=1;n<p.length;n++){
       const q=c[n-1];if(q){const v=st.b[q[0]][q[1]];if(v>2)kings++;else men++;}
       const r=R.step(st,col,{from:coord(p[n-1]),to:coord(p[n]),captures:q?[coord(q)]:[]},null);
       if(r.error||r.keep!==(n<p.length-1))throw Error('invalid_moves');st=r.st;
     }
     mv.push({white:col==='white',me:true,path:p,caps:c,note:p.map(a=>'abcdefgh'[a[1]]+(8-a[0])).join(c.length?':':'-'),number:Math.floor((i+(j.side===-1?1:0))/2)+1,highlight:c.length>1});
   }
   const result='*',colors=({wood:['#efd9b1','#b58863'],green:['#eeeed2','#769656'],blue:['#dee3e6','#8ca2ad'],classic:['#f3bb86','#7b2f13']})[j.theme]||['#efd9b1','#b58863'];
   return {id:'analysis',analysis:true,weekly:true,side:j.side===1?'w':'b',flip:j.flip===true,lvl:2,goal:'w',b,mv,wm:mv.length,winner:analysisName(j.white,'Oq'),opponent:analysisName(j.black,'Qora'),title:analysisName(j.title,'Shashka tahlili'),result,tc:'—',total:men+kings,men,kings,speed:({slow:1.4,normal:1,fast:.7})[j.speed]||1,arrows:j.arrows!==false,colors};
 }
 function cleanupAnalysis(){for(const [k,j] of analysisJobs){if(j.status!=='running'&&!j.sending&&Date.now()-j.updated>15*60*1000){if(j.dir)try{fs.rmSync(j.dir,{recursive:true,force:true});}catch(e){}analysisJobs.delete(k);}}}
 setInterval(cleanupAnalysis,60000).unref();
 async function startAnalysis(j,u){
   cleanupAnalysis();if([...analysisJobs.values()].some(x=>x.status==='running')||analysisJobs.size>=3)return {error:'busy'};
   let I;try{I=analysisInfo(j);}catch(e){return {error:'invalid_moves'};}
   const id=require('crypto').randomBytes(16).toString('hex'),job={id,u,status:'running',updated:Date.now(),dir:null,video:null,title:I.title,sending:false};analysisJobs.set(id,job);
   (async()=>{try{
     const tracks=await run(()=>M.tracks(state)),audio=M.resolve(j.audio,tracks.map(x=>x.id),id);
     job.dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'analysis-reel-'));I.id=id;I.audio={...audio,musicPath:await M.materialize(audio.track,job.dir)};
     const v=await require('./reelgen').makeWeekly(I,path.join(job.dir,'analysis.mp4'));if(!v)throw Error('busy');job.video=v;job.status='ready';
   }catch(e){console.error('[analysis-reel]',e.message);job.status='error';job.error=e.message==='busy'?'busy':'render_failed';if(job.dir)try{fs.rmSync(job.dir,{recursive:true,force:true});}catch(e){}job.dir=null;}finally{job.updated=Date.now();}})();
   return {ok:true,id,status:job.status};
 }
 async function analysisSend(job,target,u){
   if(job.sending)return {error:'busy'};job.sending=true;
   try{let chat=u;if(target&&target!=='self'){if(!/^-[1-9]\d{0,18}$/.test(target)||!await destinationPermission(target,u))return {error:'forbidden'};chat=target;}
     const f=new FormData();f.append('chat_id',chat);f.append('video',new Blob([fs.readFileSync(job.video.file)],{type:'video/mp4'}),'ShashkaPRO-tahlil.mp4');f.append('caption',job.title+' · ShashkaPRO');f.append('supports_streaming','true');f.append('width','720');f.append('height','1280');
     const r=await fetch('https://api.telegram.org/bot'+process.env.BOT_TOKEN+'/sendVideo',{method:'POST',body:f,signal:AbortSignal.timeout(90000)});const d=await r.json();return d.ok?{ok:true}:{error:'send_failed'};
   }finally{job.sending=false;job.updated=Date.now();}
 }
 function handleAnalysis(req,res,url,h,u,adm){
   const p=url.pathname,send=(code,data)=>h.send(res,code,data);if(!adm){send(403,{error:'admin'});return true;}
   if(req.method==='GET'&&p==='/api/weekly/analysis-reel-options'){run(()=>({tracks:M.tracks(state)})).then(d=>send(200,d)).catch(()=>send(503,{error:'unavailable'}));return true;}
   if(req.method==='GET'&&p==='/api/weekly/analysis-reel-destinations'){discoverChats().then(async r=>{const found=[];for(const x of r.found){try{const v=await destinationPermission(x.id,u);if(v)found.push(v);}catch(e){}}return found;}).then(destinations=>send(200,{destinations})).catch(()=>send(503,{error:'unavailable'}));return true;}
   if(req.method==='POST'&&p==='/api/weekly/analysis-reel'){h.readBody(req,64000,b=>{let j;try{j=JSON.parse(b);}catch(e){return send(400,{error:'bad'});}if(!j||typeof j!=='object')return send(400,{error:'bad'});startAnalysis(j,u).then(d=>send(d.ok?200:d.error==='busy'?409:400,d)).catch(()=>send(503,{error:'unavailable'}));});return true;}
   cleanupAnalysis();const id=url.searchParams.get('id'),job=analysisJobs.get(id);if(!job||job.u!==u){send(404,{error:'not_found'});return true;}
   if(req.method==='GET'&&p==='/api/weekly/analysis-reel'){send(200,{status:job.status,error:job.error});return true;}
   if(job.status!=='ready'){send(409,{error:'not_ready'});return true;}
   if(req.method==='GET'&&p==='/api/weekly/analysis-reel-video'){try{const size=fs.statSync(job.video.file).size;job.updated=Date.now();res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':size,'Content-Disposition':'attachment; filename="ShashkaPRO-tahlil.mp4"','Cache-Control':'no-store'});const stream=fs.createReadStream(job.video.file);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);}catch(e){send(404,{error:'not_found'});}return true;}
   if(req.method==='POST'&&p==='/api/weekly/analysis-reel-send'){h.readBody(req,1024,b=>{let j;try{j=JSON.parse(b);}catch(e){return send(400,{error:'bad'});}analysisSend(job,j?.target,u).then(d=>send(d.ok?200:d.error==='forbidden'?403:409,d)).catch(()=>send(503,{error:'send_failed'}));});return true;}
   send(405,{error:'method'});return true;
 }

function handle(req,res,url,h){if(!url.pathname.startsWith('/api/weekly'))return false;const t=h.verifyInitData(req.headers['x-init-data']||'',process.env.BOT_TOKEN);if(!t){h.send(res,401,{error:'auth'});return true;}const u=String(t.id),adm=h.isAdmin(u),p=url.pathname,k=url.searchParams.get('key')||'';const out=pr=>pr.then(d=>h.send(res,d?200:404,d||{error:'not_found'})).catch(e=>{console.error('[weekly]',e.message);h.send(res,503,{error:'weekly_unavailable'});});
 if(p.startsWith('/api/weekly/analysis-reel'))return handleAnalysis(req,res,url,h,u,adm);
 if(p.startsWith('/api/weekly/music')||p==='/api/weekly/reel-preview'){
 if(!adm){h.send(res,403,{error:'admin'});return true;}
 if(req.method==='GET'&&p==='/api/weekly/music-audio'){const id=url.searchParams.get('id');run(()=>M.tracks(state).some(x=>x.id===id)).then(async ok=>{if(!ok)return h.send(res,404,{error:'not_found'});const b=await M.read(id);res.writeHead(200,{'Content-Type':'audio/mp4','Content-Length':b.length,'Cache-Control':'no-store'});res.end(b);}).catch(()=>h.send(res,404,{error:'audio_missing'}));return true;}
 if(req.method==='POST'){h.readBody(req,p==='/api/weekly/music-upload'?Math.ceil(M.MAX/3)*4+4096:4096,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}Promise.resolve().then(()=>p==='/api/weekly/music-upload'?addMusic(j.name,M.decode(j.data)):p==='/api/weekly/reel-preview'?queueReelPreview(j.key,u):p==='/api/weekly/music'?musicChange(j.key,j):null).then(d=>h.send(res,d&&!d.error?200:d?.error==='audio_busy'?409:400,d||{error:'not_found'})).catch(e=>h.send(res,400,{error:/^audio_/.test(e.message)?e.message:'audio_invalid'}));});return true;}
 h.send(res,405,{error:'method'});return true;}
 if(req.method==='GET'){if(p==='/api/weekly')out(view(u,adm));else if(p==='/api/weekly/game')out(run(()=>get(k,u,true)));else if(p==='/api/weekly/comments')out(commentGet(k,u,adm,url.searchParams.get('offset')));else if(p==='/api/weekly/voters')out(voters(k,u,url.searchParams.get('offset')));else if(p==='/api/weekly/broadcast'){if(!adm)h.send(res,403,{error:'admin'});else out(broadcastStatus(k,u));}else h.send(res,404,{error:'not_found'});return true;}
 if(req.method==='POST'&&p==='/api/weekly/preparation'){if(!adm){h.send(res,403,{error:'admin'});return true;}h.readBody(req,2048,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}out(setPrep(j.key,j.ply));});return true;}
 if(req.method==='POST'&&p==='/api/weekly/comments'){h.readBody(req,4096,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}commentPost(j.key,u,adm,j).then(d=>h.send(res,d.ok?200:d.error==='forbidden'?403:400,d)).catch(e=>h.send(res,503,{error:'weekly_unavailable'}));});return true;}
 if(req.method==='POST'&&p==='/api/weekly/preview'){if(!adm){h.send(res,403,{error:'admin'});return true;}h.readBody(req,2048,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}preview(j.key,u).then(d=>h.send(res,d.ok?200:d.error==='slow_down'?429:400,d)).catch(e=>h.send(res,503,{error:'send_failed'}));});return true;}
 if(req.method==='POST'&&p==='/api/weekly/broadcast-chats'){if(!adm){h.send(res,403,{error:'admin'});return true;}h.readBody(req,64000,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}broadcastChats(j.key,j.ids,j.mode||'photo',j.resend===true).then(d=>h.send(res,d&&!d.error?200:d?.error==='audio_busy'?409:404,d||{error:'not_found'})).catch(e=>{console.error('[weekly]',e.message);h.send(res,503,{error:'weekly_unavailable'});});});return true;}
 if(req.method==='POST'&&p==='/api/weekly/broadcast'){if(!adm){h.send(res,403,{error:'admin'});return true;}h.readBody(req,2048,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}out(broadcast(j.key));});return true;}
 if(req.method==='POST'&&(p==='/api/weekly/vote'||p==='/api/weekly/admin')){if(p.endsWith('/admin')&&!adm){h.send(res,403,{error:'admin'});return true;}h.readBody(req,2048,b=>{let j;try{j=JSON.parse(b);}catch(e){return h.send(res,400,{error:'bad'});}out(p.endsWith('/admin')?admin(j.key,u,j.action):vote(j.key,u,j.on));});return true;}
 h.send(res,405,{error:'method'});return true;}
module.exports={topGames,handle,listStats,start,onCallback,svg,caption,chatCommand,chatGone,destinationPermission,markup,discoverChats,musicFromTelegram};
