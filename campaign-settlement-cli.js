'use strict';
// Maintenance-only CLI. Never run alongside any ShashkaPRO database writer.
const crypto=require('node:crypto'), C=require('./campaign-settlement');
const KEY='x:campaignDec26Settlement';
const bucketOf=id=>{let h=0;for(const ch of id)h=(h*31+ch.charCodeAt(0))>>>0;return h%16;};
const hash=rows=>crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex');
async function settle(client,{apply=false,expected='',now=Date.now()}={}){
 await client.query('BEGIN');
 try{
  if(apply)await client.query("LOCK TABLE kv IN EXCLUSIVE MODE NOWAIT");
  else await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const result=await client.query("select k,v from kv where k='meta' or k='players' or k=$1 or k like 'u:%'",[KEY]);
  const map=new Map(result.rows.map(r=>[r.k,r.v]));
  if(map.has(KEY)){await client.query('ROLLBACK');return {alreadySettled:true,...map.get(KEY)};}
  const meta=map.get('meta');if(!meta||meta.v!==2||meta.ub!==16||!Number.isSafeInteger(meta.users))throw Error('expected v2 database with 16 buckets');
  const users=Object.create(null), buckets=[];
  for(let i=0;i<16;i++){const k='u:'+i,b=map.get(k);if(!b||typeof b!=='object'||Array.isArray(b))throw Error('missing bucket '+i);buckets.push(b);for(const [id,u] of Object.entries(b)){if(Object.hasOwn(users,id)||bucketOf(id)!==i||!u||typeof u!=='object'||Array.isArray(u))throw Error('duplicate, misplaced or malformed account');users[id]=u;}}
  const n=Object.keys(users).length,old=map.get('players');if(n<meta.users||n<Object.keys(old?.users||{}).length)throw Error('incomplete account snapshot');
  const rows=C.plan(users),digest=hash(rows),summary=C.summary(rows),report={campaign:'dec26',digest,...summary};
  if(!apply){await client.query('ROLLBACK');return {...report,dryRun:true,ended:now>=C.end};}
  if(now<C.end||!rows.length||expected!==digest)throw Error('not ended, empty plan, or approval digest mismatch');
  C.apply(users,rows,now);
  const affected=new Set(rows.map(r=>bucketOf(r.id)));
  for(const i of affected){const r=await client.query('update kv set v=$2::jsonb where k=$1',['u:'+i,JSON.stringify(buckets[i])]);if(r.rowCount!==1)throw Error('bucket update failed');}
  const receipt={...report,settledAt:now};await client.query('insert into kv(k,v) values($1,$2::jsonb)',[KEY,JSON.stringify(receipt)]);
  await client.query('COMMIT');return {...receipt,applied:true};
 }catch(e){try{await client.query('ROLLBACK')}catch{}throw e;}
}
async function main(){
 const apply=process.argv.includes('--apply'), expected=process.argv.find(x=>x.startsWith('--digest='))?.slice(9)||'';
 if(!process.env.CAMPAIGN_TEST_DATABASE_URL)throw Error('CAMPAIGN_TEST_DATABASE_URL required; never point to live database');
 if(apply&&process.env.CAMPAIGN_OFFLINE_TEST_ACK!=='isolated-db-writers-stopped')throw Error('isolated offline database acknowledgement required');
 const {Client}=require('pg'),client=new Client({connectionString:process.env.CAMPAIGN_TEST_DATABASE_URL,connectionTimeoutMillis:10000});
 await client.connect();try{console.log(JSON.stringify(await settle(client,{apply,expected}),null,2));}finally{await client.end();}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={settle,hash};
