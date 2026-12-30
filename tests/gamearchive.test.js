'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { createArchive, highlight } = require('../gamearchive');
const fixtures = [
  {
    "id": "chain4",
    "at": 1700000000004,
    "w": "White",
    "b": "Black",
    "wu": "u1",
    "bu": "u2",
    "win": "white",
    "o": "..............b.b...W.b.B.......",
    "m": [
      [
        5,
        0,
        2,
        3,
        [
          [
            4,
            1
          ]
        ]
      ],
      [
        2,
        3,
        4,
        5,
        [
          [
            3,
            4
          ]
        ]
      ],
      [
        4,
        5,
        7,
        2,
        [
          [
            5,
            4
          ]
        ]
      ],
      [
        7,
        2,
        5,
        0,
        [
          [
            6,
            1
          ]
        ]
      ]
    ]
  },
  {
    "id": "chain5",
    "at": 1700000000005,
    "w": "White",
    "b": "Black",
    "wu": "u1",
    "bu": "u2",
    "win": "white",
    "o": "......b.b.....b.b.......b...W...",
    "m": [
      [
        7,
        0,
        4,
        3,
        [
          [
            6,
            1
          ]
        ]
      ],
      [
        4,
        3,
        2,
        5,
        [
          [
            3,
            4
          ]
        ]
      ],
      [
        2,
        5,
        0,
        3,
        [
          [
            1,
            4
          ]
        ]
      ],
      [
        0,
        3,
        3,
        0,
        [
          [
            2,
            1
          ]
        ]
      ],
      [
        3,
        0,
        5,
        2,
        [
          [
            4,
            1
          ]
        ]
      ]
    ]
  },
  {
    "id": "chain6",
    "at": 1700000000006,
    "w": "White",
    "b": "Black",
    "wu": "u1",
    "bu": "u2",
    "win": "white",
    "o": ".W.....bbb........b..b..b.......",
    "m": [
      [
        0,
        3,
        3,
        0,
        [
          [
            2,
            1
          ]
        ]
      ],
      [
        3,
        0,
        6,
        3,
        [
          [
            5,
            2
          ]
        ]
      ],
      [
        6,
        3,
        2,
        7,
        [
          [
            4,
            5
          ]
        ]
      ],
      [
        2,
        7,
        0,
        5,
        [
          [
            1,
            6
          ]
        ]
      ],
      [
        0,
        5,
        5,
        0,
        [
          [
            2,
            3
          ]
        ]
      ],
      [
        5,
        0,
        7,
        2,
        [
          [
            6,
            1
          ]
        ]
      ]
    ]
  },
  {
    "id": "chain7",
    "at": 1700000000007,
    "w": "White",
    "b": "Black",
    "wu": "u1",
    "bu": "u2",
    "win": "white",
    "o": ".....bbb......bb..W..b....b.....",
    "m": [
      [
        4,
        5,
        2,
        7,
        [
          [
            3,
            6
          ]
        ]
      ],
      [
        2,
        7,
        0,
        5,
        [
          [
            1,
            6
          ]
        ]
      ],
      [
        0,
        5,
        2,
        3,
        [
          [
            1,
            4
          ]
        ]
      ],
      [
        2,
        3,
        5,
        6,
        [
          [
            3,
            4
          ]
        ]
      ],
      [
        5,
        6,
        7,
        4,
        [
          [
            6,
            5
          ]
        ]
      ],
      [
        7,
        4,
        3,
        0,
        [
          [
            5,
            2
          ]
        ]
      ],
      [
        3,
        0,
        0,
        3,
        [
          [
            1,
            2
          ]
        ]
      ]
    ]
  }
];
const normal = { id:'normal', at:1700000000000, w:'W', b:'B', wu:'u1', bu:'u2', win:'white', m:[[5,0,4,1,[]]] };
test('legal split and combined captures 3+king, 5, 6, 7; unfinished capture not highlighted', () => {
  assert.equal(highlight(normal),null);
  for (const [i,g] of fixtures.entries()) {
    const count=i+4; assert.equal(highlight(g).total,count); assert.equal(highlight(g).kings,i===0?1:0);
    const a=g.m[0], z=g.m.at(-1);
    assert.equal(highlight({...g,m:[[a[0],a[1],z[2],z[3],g.m.flatMap(x=>x[4])]]}).total,count);
    assert.equal(highlight({...g,m:g.m.slice(0,-1)}),null);
  }
});
test('actual disk: legacy dedupe, 80 games, pagination, filters, restart, no retention cap', async () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sp-archive-'));
  try {
    const old={...normal,id:'old',at:normal.at-1};
    const store={users:()=>({u1:{arch:[old]},u2:{arch:[old]}}),isReady:()=>true};
    let a=createArchive(store,dir,{background:false});
    await a.sync();
    for(let i=0;i<75;i++)a.record({...normal,id:'g'+i,at:normal.at+i});
    for(const g of fixtures)a.record(g); a.record(fixtures[3]);
    let all=[],next=null; do {const d=await a.list('all','other',next);all.push(...d.list);next=d.next;}while(next);
    assert.equal(all.length,80);assert.equal(new Set(all.map(g=>g.id)).size,80);assert.ok(!('wu' in all[0]));
    assert.equal((await a.list('beautiful','other')).list.length,4);
    assert.equal((await a.list('mine','other')).list.length,0);
    a=createArchive({users:()=>({}),isReady:()=>true},dir,{background:false});
    assert.equal((await a.list('beautiful','other')).list.length,4);
    await assert.rejects(a.list('all','other','invalid'));
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('separate process restart preserves files and queued database writes', async () => {
  const cp=require('child_process'), root=path.join(__dirname,'..');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sp-journal-'));
  try {
    const write="const {createArchive}=require('./gamearchive');const a=createArchive({users:()=>({}),isReady:()=>true,archiveQuery:async()=>{throw Error('offline')}},process.argv[1],{background:false,log:false});a.record(JSON.parse(process.argv[2]));a.sync().catch(()=>{});";
    cp.execFileSync(process.execPath,['-e',write,dir,JSON.stringify(fixtures[3])],{cwd:root});
    assert.equal(fs.readdirSync(dir).filter(x=>x.endsWith('.json')).length,1);
    let rows=new Map(),mark=false;
    const db=async(s,p=[])=>{
      if(s.startsWith('CREATE'))return {rows:[]};
      if(s.startsWith('SELECT k'))return {rows:mark?[{k:'legacy-v1'}]:[]};
      if(s.startsWith('INSERT INTO game_archive_meta')){mark=true;return {rows:[]};}
      if(s.startsWith('INSERT INTO game_archive ')){for(const r of JSON.parse(p[0]))if(!rows.has(r.game_key))rows.set(r.game_key,r);return {rows:[]};}
      if(s.startsWith('SELECT game_key'))return {rows:[...rows.values()]};
      throw Error(s);
    };
    const a=createArchive({users:()=>({}),isReady:()=>true,archiveQuery:db},dir,{background:false});
    await a.sync();assert.equal(rows.size,1);
    assert.equal(fs.readdirSync(dir).filter(x=>x.endsWith('.json')).length,0);
    assert.equal((await a.list('beautiful','other')).list[0].highlight.total,7);
    a.record(fixtures[3]);await a.sync();assert.equal(rows.size,1);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('failed disk journal must not report durable success while database is unavailable',async()=>{
  const parent=fs.mkdtempSync(path.join(os.tmpdir(),'sp-archive-fail-'));
  try{
    const blocked=path.join(parent,'not-a-directory');fs.writeFileSync(blocked,'blocked');
    const a=createArchive({users:()=>({}),isReady:()=>true,archiveQuery:async()=>{throw Error('offline')}},blocked,{background:false,log:false});
    assert.equal(a.record(normal),false);assert.equal(a.record(normal),false);await assert.rejects(a.sync());
  }finally{fs.rmSync(parent,{recursive:true,force:true});}
});

test('replay and partial archive survive PostgreSQL failure; old cached links recover',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sp-archive-read-fallback-'));
  try{
    const old={...normal,id:'old-cache',at:normal.at-1};
    const {entryOf}=require('../gamearchive');
    const store={users:()=>({u1:{arch:[old]},u2:{arch:[old]}}),isReady:()=>true,archiveQuery:async()=>{throw Error('offline')}};
    const a=createArchive(store,dir,{background:false,log:false});
    assert.equal(a.record(normal),true);
    assert.equal((await a.find(entryOf(normal).key)).id,normal.id);
    assert.equal((await a.find(entryOf(old).key)).id,old.id);
    const page=await a.list('all','other');assert.equal(page.partial,true);
    assert.equal(page.list.length,2);assert.ok(page.list.every(g=>!('wu' in g)));
    assert.equal((await a.list('mine','other')).list.length,0);
    await assert.rejects(a.find('a'.repeat(64)));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('archive retries malformed Unicode in legacy journal without losing games or valid emoji', async () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sp-archive-unicode-'));
  try {
    const broken={...normal,id:'bad-name',w:'A\u0000B\ud800C\udc00D😀'};
    const offline={users:()=>({}),isReady:()=>true,archiveQuery:async()=>{throw Error('offline')}};
    const a=createArchive(offline,dir,{background:false,log:false});
    assert.equal(a.record(broken),true);assert.equal(a.record(normal),true);
    await assert.rejects(a.sync());
    assert.equal(fs.readdirSync(dir).filter(x=>x.endsWith('.json')).length,2);
    const rows=[];
    const db=async(sql,p=[])=>{
      if(sql.startsWith('SELECT k'))return {rows:[]};
      if(sql.startsWith('INSERT INTO game_archive ')){
        const batch=JSON.parse(p[0]);
        for(const r of batch){
          assert(!/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]|\u0000/.test(r.game.w));
          rows.push(r);
        }
      }
      return {rows:[]};
    };
    const b=createArchive({...offline,archiveQuery:db},dir,{background:false});
    await b.sync();
    assert.equal(rows.length,2);
    assert.equal(rows.find(r=>r.game.id==='bad-name').game.w,'ABCD😀');
    assert.equal(fs.readdirSync(dir).filter(x=>x.endsWith('.json')).length,0);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('100 katak alohida bo‘limda, jami sonlar bo‘limlar bo‘yicha', async () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sp-i100-'));
  try {
    const a=createArchive({users:()=>({}),isReady:()=>true},dir,{background:false}),now=Date.UTC(2026,11,30,12);
    const g={...normal,at:now-1000},h={kind:'i100',id:'i100-x',w:'A',b:'B',wu:'7',bu:'8',win:'draw',why:'agreed',tc:'5+3',m:[[[31,26],[]],[[20,25],[]]]};
    a.record({...g,id:'n1'});a.record({...g,id:'n2',at:now-864e5});a.record({...g,id:'b1',wu:'bot_a',bu:'bot_b'});a.record({...h,at:now-5});
    const ids=async(s,u='7')=>(await a.list(s,u)).list.map(x=>x.id);
    assert.deepEqual(await ids('i100'),['i100-x']);assert.deepEqual(await ids('all'),['b1','n1','n2']);assert.deepEqual(await ids('bots'),['b1']);assert.deepEqual(await ids('mine'),[]);assert.deepEqual(await ids('mine-games'),['i100-x']);
    assert.deepEqual(await a.counts(now),{sh:[2,1],bots:[1,1],ug:[0,0],i100:[1,1]});
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
