const test=require('node:test');
const assert=require('node:assert/strict');
const {api,rooms}=require('../server');
test('two desks share awards, private bids, settlement and final scores',()=>{
 const a=api('create',{name:'Alice',length:3}), b=api('join',{code:a.code,name:'Bob'});
 assert.throws(()=>api('start',b));api('start',a);const r=rooms.get(a.code);
 for(let round=1;round<=3;round++){
  const quote=r.board[0].outside-1;
  api('bid',{...a,round,load:0,price:quote});
  const other=api('state',b);assert.equal(other.bid,null);assert.ok(!JSON.stringify(other).includes('outside'));
  api('bid',{...b,round,load:0,price:quote+1});
  assert.equal(api('state',a).players[0].award,true);
  assert.throws(()=>api('cover',{...b,round,truck:1}));
  api('cover',{...a,round,truck:1,counter:true});
  assert.throws(()=>api('cover',{...a,round,truck:1}));
  assert.equal(r.players[0].loads,round);
  if(round<3)api('next',{...a,round});
 }
 assert.equal(r.phase,'finished');assert.equal(r.players[1].profit,0);
});
test('missed turns resolve and stale submissions are rejected',()=>{
 const a=api('create',{name:'One'});api('start',a);const r=rooms.get(a.code);
 r.deadline=0;assert.equal(api('state',a).phase,'recap');r.deadline=0;
 assert.equal(api('state',a).round,2);assert.throws(()=>api('bid',{...a,round:1,load:0,price:1}));
 api('bid',{...a,round:2,load:0,price:r.board[0].outside});r.deadline=0;
 assert.equal(api('state',a).phase,'recap');assert.equal(r.players[0].loads,1);
});
