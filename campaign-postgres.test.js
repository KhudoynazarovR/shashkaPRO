'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {settle}=require('./campaign-settlement-cli'),C=require('./campaign-settlement');
const url=process.env.CAMPAIGN_PG_TEST_URL||'';
if(url){const u=new URL(url);if(!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.pathname!=='/campaign_ci')throw Error('Only local campaign_ci fixture database is allowed');}
const now=C.end+1000,KEY='x:campaignDec26Settlement';
const bucketOf=id=>{let h=0;for(const ch of id)h=(h*31+ch.charCodeAt(0))>>>0;return h%16;};
function fixtures(){
 const buckets=Array.from({length:16},()=>({}));
 const add=(id,u)=>{buckets[bucketOf(id)][id]=u;};
 for(let i=1;i<=21;i++){
  add(String(i),{diamonds:500,premiumUntil:now+1000});
  add(String(i+100),{campaignDec26:{inviter:String(i),at:C.start,qualifiedAt:C.start+i,games:['a','b','c'],opponents:['800','801','802']}});
 }
 return [['meta',{v:2,ub:16,users:42}],...buckets.map((b,i)=>['u:'+i,b])];
}
async function scenario(fn){
 const {Client}=require('pg'),schema='campaign_'+crypto.randomBytes(8).toString('hex'),clients=[];
 async function connect(){const client=new Client({connectionString:url});await client.connect();clients.push(client);return client;}
 const c=await connect();
 try{
  await c.query('CREATE SCHEMA '+schema);
  const setup=async client=>{await client.query('SET search_path TO '+schema);return client;};
  await setup(c);
  await c.query('CREATE TABLE kv (k text primary key,v jsonb not null)');
  for(const [k,v] of fixtures())await c.query('INSERT INTO kv(k,v) VALUES($1,$2::jsonb)',[k,JSON.stringify(v)]);
  await fn(c,async()=>setup(await connect()));
 }finally{
  for(const client of clients){try{await client.query('ROLLBACK');}catch{}}
  try{await c.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');}finally{for(const client of clients)await client.end();}
 }
}
async function balance(c,id){const r=await c.query('SELECT v FROM kv WHERE k=$1',['u:'+bucketOf(id)]);return r.rows[0].v[id];}
async function receipt(c){return (await c.query('SELECT v FROM kv WHERE k=$1',[KEY])).rows[0]?.v;}
test('PostgreSQL: dry run, wrong digest, early payout, commit, restart and duplicate retry',{skip:!url},async()=>scenario(async(c,reconnect)=>{
 const dry=await settle(c,{now});assert.equal(dry.dryRun,true);assert.equal(dry.coins,27100);assert.equal(dry.premiumRecipients,10);assert.equal((await balance(c,'1')).diamonds,500);
 await assert.rejects(settle(c,{apply:true,expected:'wrong',now}),/digest mismatch/);
 await assert.rejects(settle(c,{apply:true,expected:dry.digest,now:C.end-1}),/not ended/);
 assert.equal(await receipt(c),undefined);assert.equal((await balance(c,'1')).diamonds,500);
 const paid=await settle(c,{apply:true,expected:dry.digest,now});assert.equal(paid.applied,true);assert.equal((await balance(c,'1')).diamonds,10600);assert.equal((await balance(c,'11')).premiumUntil,now+1000+30*86400000);assert.equal((await balance(c,'21')).diamonds,600);
 const next=await reconnect();const duplicate=await settle(next,{apply:true,expected:dry.digest,now:now+5000});assert.equal(duplicate.alreadySettled,true);assert.equal((await balance(next,'1')).diamonds,10600);assert.equal((await receipt(next)).digest,dry.digest);
}));
test('PostgreSQL: receipt write failure rolls back every reward bucket',{skip:!url},async()=>scenario(async(c)=>{
 const dry=await settle(c,{now});
 await c.query("ALTER TABLE kv ADD CONSTRAINT fixture_receipt_failure CHECK (k <> 'x:campaignDec26Settlement')");
 await assert.rejects(settle(c,{apply:true,expected:dry.digest,now}),/fixture_receipt_failure/);
 for(let i=1;i<=21;i++){const u=await balance(c,String(i));assert.equal(u.diamonds,500);assert.equal(u.premiumUntil,now+1000);assert.equal(u.campaignDec26Receipt,undefined);}
 assert.equal(await receipt(c),undefined);
 await c.query('ALTER TABLE kv DROP CONSTRAINT fixture_receipt_failure');
 assert.equal((await settle(c,{apply:true,expected:dry.digest,now})).applied,true);
}));
test('PostgreSQL: concurrent writer lock blocks settlement, retry succeeds',{skip:!url},async()=>scenario(async(c,reconnect)=>{
 const dry=await settle(c,{now});const other=await reconnect();await other.query('BEGIN');await other.query("UPDATE kv SET v=v WHERE k='u:0'");
 await assert.rejects(settle(c,{apply:true,expected:dry.digest,now}),e=>e.code==='55P03');
 await other.query('ROLLBACK');
 assert.equal((await balance(c,'1')).diamonds,500);assert.equal(await receipt(c),undefined);
 assert.equal((await settle(c,{apply:true,expected:dry.digest,now})).applied,true);
}));
test('PostgreSQL: missing or misplaced user bucket rejected without payment',{skip:!url},async()=>scenario(async(c)=>{
 const dry=await settle(c,{now});const i=bucketOf('1'),j=(i+1)%16;
 const user=await balance(c,'1');
 await c.query('UPDATE kv SET v=v-$2 WHERE k=$1',['u:'+i,'1']);
 await c.query('UPDATE kv SET v=v||$2::jsonb WHERE k=$1',['u:'+j,JSON.stringify({'1':user})]);
 await assert.rejects(settle(c,{apply:true,expected:dry.digest,now}),/misplaced/);
 assert.equal(await receipt(c),undefined);
}));

test('PostgreSQL online atomic writer: receipt failure, successful retry, conflict guard, restart',{skip:!url},async()=>scenario(async(c,reconnect)=>{
 const L=require('./campaign-live'),u=await balance(c,'1'),i=bucketOf('1');
 const original=(await c.query('SELECT v FROM kv WHERE k=$1',['u:'+i])).rows[0].v;
 const next=JSON.parse(JSON.stringify(original));next['1'].diamonds=u.diamonds+10100;
 const final={campaign:'dec26',settledAt:now,coins:10100,confirmed:1,participants:1,premiumRecipients:0};
 const writes=[['u:'+i,JSON.stringify(next)],['s:campaignDec26Final',JSON.stringify(final)]];
 await c.query("ALTER TABLE kv ADD CONSTRAINT fixture_final_failure CHECK (k <> 's:campaignDec26Final')");
 await assert.rejects(L.atomicRows(c,writes,null,final),/fixture_final_failure/);
 assert.equal((await balance(c,'1')).diamonds,500);assert.equal(await receipt(c),undefined);
 await c.query('ALTER TABLE kv DROP CONSTRAINT fixture_final_failure');
 await L.atomicRows(c,writes,null,final);
 const other=await reconnect();assert.equal((await balance(other,'1')).diamonds,10600);assert.equal((await receipt(other)).settledAt,now);
 await L.atomicRows(other,writes,null,final);assert.equal((await balance(other,'1')).diamonds,10600);
 await assert.rejects(L.atomicRows(other,writes,null,{...final,coins:999}),/receipt conflict/);
 assert.equal((await balance(other,'1')).diamonds,10600);
}));
