'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../weeklycore'),R=require('../vrules')._t;
const fixtures=[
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
    ],
    "highlight": {
      "start": 0,
      "end": 3,
      "side": "white",
      "men": 3,
      "kings": 1,
      "total": 4
    }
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
    ],
    "highlight": {
      "start": 0,
      "end": 4,
      "side": "white",
      "men": 5,
      "kings": 0,
      "total": 5
    }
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
    ],
    "highlight": {
      "start": 0,
      "end": 5,
      "side": "white",
      "men": 6,
      "kings": 0,
      "total": 6
    }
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
    ],
    "highlight": {
      "start": 0,
      "end": 6,
      "side": "white",
      "men": 7,
      "kings": 0,
      "total": 7
    }
  }
];
test('pre-capture position and actual move count',()=>{fixtures.forEach((g,i)=>{const a=C.info(g);assert.equal(a.total,i+4);assert.equal(a.moves,1);assert.deepEqual(a.board,R.startOf({opening:{board:g.o}}));});assert.equal(C.info({...fixtures[0],win:'black'}),null);});
test('Monday in Tashkent, unique votes, ranking, replacement, removal',()=>{const t=Date.parse('2026-11-30T00:00:00+05:00'),s=C.fresh();assert.equal(C.week(t),t);assert.equal(C.week(t-1),t-C.WEEK);C.publish(s,'a',t,['1','1']);assert.deepEqual(s.jobs.a.ids,['1']);C.vote(s,'b','1',true,t);C.vote(s,'b','1',true,t);C.vote(s,'b','2',true,t);C.vote(s,'c','1',true,t);assert.equal(C.stat(s,'b','1').likes,2);assert.equal(C.ranked(s,t,t+C.WEEK)[0].key,'b');C.vote(s,'b','1',false,t);assert.equal(C.stat(s,'b','1').likes,1);C.publish(s,'b',t,[]);assert.equal(s.history[0].key,'a');C.remove(s,'b',t);assert.equal(s.current,null);assert.equal(C.vote(s,'b','3',true,t),false);assert.equal(C.ranked(s,t,t+C.WEEK)[0].key,'c');C.publish(s,'b',t,[]);assert.equal(s.excluded.b,undefined);});

test('manual publication and Telegram broadcast are separate, dedupe and keep old delivery counts',()=>{const s=C.fresh();C.publish(s,'a',1,null);assert.equal(s.jobs.a,undefined);assert.equal(C.queue(s,'other',['1'],2),null);const d=C.queue(s,'a',['1','2','2'],2);assert.equal(d.added,2);assert.equal(d.pending,2);s.jobs.a.pos=1;s.jobs.a.sent=1;assert.equal(C.queue(s,'a',['1','2','3'],3).added,1);assert.equal(C.delivery(s,'a',['1','2','3']).sent,1);assert.equal(C.queue(s,'a',['1','2','3'],4).added,0);C.remove(s,'a',5);assert.equal(C.queue(s,'a',['4'],6),null);C.publish(s,'a',7,null);assert.equal(C.queue(s,'a',['1','2','3'],8).pending,2);assert.equal(s.jobs.a.cancelled,undefined);assert.equal(s.jobs.a.sent,1);});

test('verified frames preserve capture chain and before/after boards',()=>{for(const g of fixtures){const i=C.info(g);assert.equal(i.frames.length,i.plies+1);assert.deepEqual(i.frames[i.ply].b,i.board);assert.equal(i.frames[1].m.caps.length,g.highlight.total);assert.equal(i.frames[1].m.path.length,g.m.length+1);assert.equal(i.frames[1].b.flat().filter(p=>p===2||p===4).length,0);}});
test('comments: add, rate limit, link/contact filter, move range, reply, likes, report, authorization and persistence',()=>{const s=C.fresh(),k='game',t=100000,p=u=>({name:'Player '+u,avatar:null});const act=(u,a,j,time=t,admin=false)=>C.commentAction(s,k,u,admin,{action:a,...j},time,12);const a=act('1','add',{text:'Zo‘r kombinatsiya!',ply:9});assert.equal(a.ok,true);assert.equal(act('1','add',{text:'Yana'},t+1).error,'slow_down');assert.equal(act('2','add',{text:'https://example.org'}).error,'invalid_text');assert.equal(act('2','add',{text:'@username'}).error,'invalid_text');assert.equal(act('2','add',{text:'Xabar',ply:13}).error,'invalid_move');const b=act('2','add',{text:'Ajoyib!',parent:a.id},t+100);assert.equal(b.ok,true);assert.equal(C.commentList(s,k,'1',false,0,p).unread,1);assert.equal(act('1','seen',{},t+200).ok,true);assert.equal(C.commentList(s,k,'1',false,0,p).unread,0);assert.equal(act('2','edit',{id:a.id,text:'Xato'}).error,'forbidden');assert.equal(act('2','delete',{id:a.id}).error,'forbidden');assert.equal(act('1','edit',{id:a.id,text:'Ajoyib kombinatsiya'}).ok,true);assert.equal(act('2','like',{id:a.id,on:true}).ok,true);assert.equal(act('2','like',{id:a.id,on:true}).ok,true);assert.equal(act('2','report',{id:a.id}).ok,true);assert.equal(act('2','report',{id:a.id}).ok,true);const z=C.commentList(JSON.parse(JSON.stringify(s)),k,'2',false,0,p).list.find(x=>x.id===a.id);assert.equal(z.likes,1);assert.equal(z.reported,true);assert.equal(z.uid,undefined);assert.equal(z.reports,undefined);assert.equal(z.ply,9);assert.equal(C.commentList(s,k,'3',true,0,p).list.find(x=>x.id===a.id).reports,1);assert.equal(act('3','delete',{id:a.id},t+300,true).ok,true);assert.equal(C.commentList(s,k,'2',false,0,p).count,1);});

test('admin-selected preparation is separate from capture ply and persists',()=>{const s=C.fresh(),k='a',i=C.info(fixtures[0]);const before=i.frames[0].b;assert.equal(C.setPreparation(s,k,i,1),false);assert.equal(C.setPreparation(s,k,i,0),true);const selected=C.preparation(JSON.parse(JSON.stringify(s)),k,i);assert.equal(selected.startPly,0);assert.equal(selected.ply,i.ply);assert.equal(selected.preparationSelected,true);assert.deepEqual(selected.board,before);});

test('weekly artwork uses exact capture board and all archived diagonal jumps',()=>{
 const Art=require('../weeklyart');
 for(const g of fixtures){const i=C.info(g),t=Art.captureTrace(g,i);assert.equal(t.exact,true);assert.equal(t.steps.length,i.total);assert.deepEqual(t.board,i.frames[i.ply].b);const v=Art.svg(g,i,null);assert.equal((v.match(/data-jump="/g)||[]).length,i.total);assert.equal((v.match(/width="80" height="80"/g)||[]).length,64);assert.equal(v.includes('Urishdan oldingi pozitsiya'),true);}
});
test('black orientation, promotion and five jumps from screenshot fixture',()=>{
 const Art=require('../weeklyart'),b=Array.from({length:8},()=>Array(8).fill(0)),rc=s=>[8-Number(s[1]),'abcdefgh'.indexOf(s[0])];
 for(const [v,ss] of [[1,'g1 c1 a1 f2 d2 b2 a3 f4 f6'],[3,'b4'],[2,'h6 g7 h8 d8 b8']])for(const x of ss.split(' ')){const [r,c]=rc(x);b[r][c]=v;}
 const route='g7 e5 g3 e1 c3 a5'.split(' ').map(rc),caps='f6 f4 f2 d2 b4'.split(' ').map(rc);
 const o=b.flatMap((r,i)=>r.filter((_,j)=>(i+j)%2)).map(v=>'.wbWB'[v]).join('');
 const g={w:'IBROHIM',b:'Ramazon',win:'black',f:'black',o,m:caps.map((c,j)=>[...route[j],...route[j+1],[c]]),highlight:{start:0,end:4,side:'black',men:4,kings:1,total:5}};
 const i=C.info(g),t=Art.captureTrace(g,i);assert.equal(t.exact,true);assert.deepEqual(t.steps.map(x=>Art.label(x.to)),['e5','g3','e1','c3','a5']);assert.equal(t.steps[2].promoted,true);assert.deepEqual(Art.center(rc('g7'),true),[148,548]);assert.deepEqual(Art.center(rc('g7'),false),[548,148]);
 const v=Art.svg(g,{...i,board:Array.from({length:8},()=>Array(8).fill(0)),preparationSelected:true},null);assert.equal(v.includes('data-promotion="e1"'),true);assert.equal(v.includes('g7 : e5 : g3 : e1 : c3 : a5'),true);assert.equal(v.includes('Kombinatsiya boshlanishi'),false);
 assert.equal((v.match(/data-jump="/g)||[]).length,5);
});
test('combined capture moves: never draw an unverified route',()=>{
 const Art=require('../weeklyart'),g=fixtures[0],i=C.info(g),m=g.m;
 const a={...g,m:[[m[0][0],m[0][1],m.at(-1)[2],m.at(-1)[3],m.flatMap(x=>x[4])]],highlight:{...g.highlight,end:0}};
 const z=C.info(a);assert.equal(!!z,true);const t=Art.captureTrace(a,z);assert.equal(!!t,true);if(t.exact)assert.equal(t.steps.length,z.total);else assert.equal(Art.effects(t,false),'');
 const bad=Art.captureTrace({...g,m:[]},i);assert.equal(bad,null);
});

test('weekly notices use general defaults and preserve opt-outs',()=>{assert.equal(C.weeklyAllowed({}),true);assert.equal(C.weeklyAllowed({nf:{}}),true);assert.equal(C.weeklyAllowed({ntfOn:true}),true);assert.equal(C.weeklyAllowed({nf:{weekly:true}}),true);assert.equal(C.weeklyAllowed({nf:{weekly:false}}),false);assert.equal(C.weeklyAllowed({ntfOff:true,nf:{weekly:true}}),false);assert.equal(C.weeklyAllowed({ntfOn:false,nf:{weekly:true}}),false);assert.equal(C.weeklyAllowed(null),false);});

test('weekly chat destinations are explicitly enabled, isolated and deduplicated',()=>{const s=C.fresh();C.publish(s,'x',1,['10001']);s.destinations['-10001']={enabled:true,type:'channel'};s.destinations['-10002']={enabled:true,type:'group'};s.destinations['-10003']={enabled:false};assert.deepEqual(C.chatIds(s),['-10001','-10002']);assert.equal(C.chatQueue(s,'x',['-10001','-10001','-10003','10001'],2).added,1);assert.equal(C.chatQueue(s,'x',['-10001','-10002'],3).added,1);assert.equal(C.chatDelivery(s,'x').pending,2);assert.equal(C.delivery(s,'x',['10001']).pending,1);delete s.destinations['-10001'];assert.equal(C.chatDelivery(s,'x').eligible,1);C.remove(s,'x',4);assert.equal(s.chatJobs.x.cancelled,true);assert.equal(C.chatQueue(s,'x',['-10002'],5),null);});

test('existing tournament destinations discovered, deduplicated, manual by default and opt-out preserved',()=>{
 const D=require('../weeklydest'),s=C.fresh();
 const ids=D.candidates({groups:[-1001,-1002],grpRew:{'-1003':{}},chan:{ch:'@OtherChannel'}},{T_CHANNEL:'@MainChannel',T_GROUPS:'-1002,-1004,123'},{});assert.deepEqual(ids,['@MainChannel','@OtherChannel','-1001','-1002','-1004','-1003']);
 D.merge(s,{found:[{id:'-1001',title:'Group',type:'group'}],denied:[]});assert.equal(s.destinations['-1001'].automatic,false);assert.deepEqual(C.chatIds(s),['-1001']);
 s.destinations['-1001'].enabled=false;D.merge(s,{found:[{id:'-1001',title:'Group',type:'group'}],denied:[]});assert.deepEqual(C.chatIds(s),[]);
 s.destinations['-1002']={enabled:true,automatic:true};D.merge(s,{found:[],denied:['-1002']});assert.deepEqual(C.chatIds(s),[]);
 assert.equal(D.canPost('channel',{status:'administrator',can_post_messages:false}),false);assert.equal(D.canPost('channel',{status:'administrator',can_post_messages:true}),true);
});

test('weekly reel replays verified archive and keeps image/video queues independent',()=>{
 const W=require('../weeklyreel');
 for(const g of fixtures){const i=C.info(g),v=W.info(g,i,'x');assert.equal(!!v,true);assert.equal(v.mv.length,i.plies);assert.deepEqual(v.b,i.frames[0].b);assert.equal(v.flip,g.win==='black');assert.equal(v.mv.filter(m=>m.highlight).length,1);assert.equal(v.mv.find(m=>m.highlight).caps.length,i.total);}
 const s=C.fresh();C.publish(s,'x',1);s.destinations['-1001']={enabled:true};assert.equal(C.chatQueue(s,'x',['-1001'],2).added,1);assert.equal(C.chatQueue(s,'x',['-1001'],3,'reel').added,1);assert.equal(C.chatQueue(s,'x',['-1001'],4,'reel').added,0);C.remove(s,'x',5);assert.equal(s.reelJobs.x.cancelled,true);
});

test('weekly music settings are bounded, deterministic and isolated from photo queue',()=>{
 const M=require('../weeklymusic');
 assert.deepEqual(M.settings({track:'bad',volume:300,effects:false,effectVolume:-1},['m0']),{track:'none',volume:100,effects:false,effectVolume:0});
 assert.equal(M.resolve({track:'random'},['m0','m1'],'game').track,M.resolve({track:'random'},['m0','m1'],'game').track);
 assert.equal(M.resolve({track:'random'},[],'game').track,'none');
 const a=M.mixArgs('v.mp4','out.mp4',12,'song.m4a','fx.wav',35);assert.equal(a.includes('-stream_loop'),true);assert.equal(a.includes('-t'),true);assert.equal(a.join(' ').includes('amix=inputs=2'),true);
 assert.equal(M.mixArgs('v','o',10,null,null,0).includes('-an'),true);
 const s=C.fresh();assert.deepEqual(s.musicSettings,{});assert.deepEqual(s.reelPreviewJobs,{});
});

test('music input accepts only supported audio container signatures',()=>{const M=require('../weeklymusic');assert.equal(M.audioFormat(Buffer.from('RIFF0000WAVE')), 'wav');assert.equal(M.audioFormat(Buffer.from('0000ftypM4A ')), 'mov');assert.equal(M.audioFormat(Buffer.from('ID3000000000')), 'mp3');assert.equal(M.audioFormat(Buffer.from('file:///etc/passwd')),null);});
