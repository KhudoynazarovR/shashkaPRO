'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const builtinPieces = require('../builtin-pieces');
const item = builtinPieces.list([])[0];
const source = fs.readFileSync(path.join(__dirname, '..', 'economy.js'), 'utf8');
const start = source.indexOf("    if (p.split('?')[0] === '/api/shop/img'");
const end = source.indexOf("  if (p === '/api/seen'", start);
assert(start > 0 && end > start);

function harness() {
  const custom = {id:'paid', name:'Existing set', price:150, imgs:item.imgs};
  const defaultSet = {id:'default', name:'Existing default', price:0, def:true, imgs:item.imgs};
  const user = {id:'1', diamonds:50, owned:[]};
  const store = {db:{shop:[custom,defaultSet]}, users:()=>({'1':user}), getOrCreate:()=>user, save(){this.saves++;}, saves:0};
  const env = {ADMIN_IDS:''};
  let signedIn = true;
  const handle = vm.runInNewContext('(function(req,res,url){const p=url.pathname;'+source.slice(start,end)+'})', {
    store, builtinPieces, process:{env}, Buffer, URL, SHOP_MAKE:100,
    verifyInitData:()=>signedIn?{id:'1'}:null,
    readBody:(req,limit,cb)=>cb(JSON.stringify(req.body || {})),
    send:(res,code,data)=>{res.status=code;res.data=data;}, shopTg(){}, add(){return true;}, note(){}
  });
  function call(url,body) {
    const req={url,headers:{},method:body?'POST':'GET',body};
    const res={writeHead(status,headers){this.status=status;this.headers=headers;},end(bytes){this.bytes=bytes;}};
    assert.equal(handle(req,res,new URL(url,'https://test.local')),true);
    return res;
  }
  return {call,user,store,env,auth(v){signedIn=v;}};
}

test('Bundled catalog adds one free set without modifying paid sets or their default', () => {
  const h=harness(), r=h.call('/api/shop');
  assert.equal(r.status,200);
  assert.equal(r.data.list.length,3);
  assert.equal(r.data.list[0].id,item.id);
  assert.equal(r.data.list[0].free,true);
  assert.equal(r.data.list[0].builtin,true);
  assert.equal(r.data.def,'default');
  assert.equal(h.store.db.shop.length,2);
  assert.equal(h.store.saves,0);
  assert.equal('imgs' in r.data.list[0],false);
  h.call('/api/shop');
  assert.equal(h.store.db.shop.length,2);
});

test('All four public images are distinct transparent 420px PNGs; invalid keys fail', () => {
  const h=harness(); h.auth(false);
  const images=[];
  for(const key of ['w','b','wk','bk']) {
    const r=h.call('/api/shop/img?id='+item.id+'&k='+key);
    assert.equal(r.status,200);
    assert.equal(r.headers['Content-Type'],'image/png');
    assert.equal(r.bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(r.bytes.readUInt32BE(16),420);
    assert.equal(r.bytes.readUInt32BE(20),420);
    assert.equal(r.bytes[25],6); // RGBA
    images.push(r.bytes.toString('base64'));
  }
  assert.equal(new Set(images).size,4);
  assert.equal(h.call('/api/shop/img?id='+item.id+'&k=constructor').status,404);
  assert.equal(h.call('/api/shop/img?id=missing&k=w').status,404);
  assert.equal(h.call('/api/shop/img?id=paid&k=w').status,200);
});

test('Ordinary user equips free set, reloads and resets without spending or buying', () => {
  const h=harness();
  assert.equal(h.call('/api/shop/equip',{id:item.id}).status,200);
  assert.equal(h.call('/api/shop').data.equipped,item.id);
  assert.equal(h.user.diamonds,50);
  assert.deepEqual(h.user.owned,[]);
  assert.equal(h.call('/api/shop/equip',{id:'-'}).status,200);
  assert.equal(h.user.equipped,'-');
  assert.equal(h.call('/api/shop/equip',{id:'default'}).status,200);
});

test('Adding the free set preserves authentication and paid-item ownership checks', () => {
  const h=harness();
  assert.equal(h.call('/api/shop/equip',{id:'paid'}).status,403);
  assert.equal(h.call('/api/shop/equip',{id:'missing'}).status,404);
  h.user.owned.push('paid');
  assert.equal(h.call('/api/shop/equip',{id:'paid'}).status,200);
  h.auth(false);
  assert.equal(h.call('/api/shop').status,401);
  assert.equal(h.call('/api/shop/equip',{id:item.id}).status,401);
});

test('Bundled set cannot be deleted or replace the existing default accidentally', () => {
  const h=harness();h.env.ADMIN_IDS='1';
  assert.equal(h.call('/api/shop/del',{id:item.id}).status,400);
  assert.equal(h.call('/api/shop/default',{id:item.id}).status,400);
  assert.equal(h.call('/api/shop').data.def,'default');
  assert.equal(h.call('/api/shop/del',{id:'paid'}).status,200);
  assert.equal(h.store.db.shop.length,1);
  assert.equal(h.call('/api/shop').data.list[0].id,item.id);
});
