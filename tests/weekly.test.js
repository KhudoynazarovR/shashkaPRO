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
