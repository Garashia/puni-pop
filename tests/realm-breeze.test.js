// The open kingdom: any drop first, all of them reachable.
import {build} from '../docs/game/worlds/breeze.js?v=5';
import {Bot,assert,common,flat,test} from './realm/common.js';
const land=build();
common(land,{npcs:10,span:190});
// Up the spiral trail, hopping over the rolling barrels.
const climb=b=>b.follow(land.trail,{time:90,watch:b=>{for(const o of b.r.rollers)if(flat(o,b.p)<8.5&&b.p.surface)b.r.jump();}});
const stones=b=>{
  b.go([-50,2,38],{near:.6,jump:false});b.go([-64,2,34],{near:1.5});
  for(const o of b.r.objects.filter(o=>o.type==='mover'&&o.skin==='stone')){b.hop(()=>[o.x,o.y,o.z]);b.wait(.2);}
  const g=b.gem('lake');b.hop([g.x,g.y,g.z]);return b.take('lake',4);
};
const caps=b=>{
  const g=b.gem('shroom');
  for(const [x,z] of [[-63,-43],[-69,-48],[-77,-52],[-85,-47],[-87.5,-38],[-78,-31]]){
    const n=b.count('spring');if(b.p.surface)b.r.jump();
    for(let i=0;i<500&&b.count('spring')===n&&!g.got;i++){const [a,c]=b.stick([x,b.p.y,z],true);b.tick(a,c);if(b.p.surface&&i>20)b.r.jump();}
  }
  b.go([g.x,g.y,g.z],{near:.3,time:3,until:()=>g.got});return g.got;
};
const ruin=b=>{
  b.clear(20);
  for(const o of b.r.objects.filter(o=>o.type==='switch')){for(const q of [[74,-40],[70,-46],[80,-46],[74,-50],[76,-33]]){b.go(q,{near:.8,time:5});if(b.shoot(o)&&o.on)break;}b.wait(6);}
  b.go([74,-46]);return b.take('ruin');
};

test('breeze: spawn to goal without a warp',()=>{
  const b=new Bot(land),falls=[];b.on_hurt=o=>{if(o.cause!=='enemy')falls.push(o.cause);};b.settle();
  assert.ok(b.talk('rabbit',0),'rabbit');b.wait(4,()=>b.r.race?.count<=0);assert.ok(climb(b),'climb');b.wait(1);
  assert.equal(b.count('winrace'),1);assert.ok(b.take('race'),'race');
  assert.ok(b.duel('king-foe',120),'king');assert.ok(b.take('king'),'king drop');
  for(const q of [[0,30],[-20,50],[-33,39]])b.go(q,{time:25,near:2});assert.ok(stones(b),'lake');
  for(const q of [[-33,39],[-45,5],[-55,-30],[-60,-38]])b.go(q,{time:25,near:2});assert.ok(caps(b),'mushrooms');
  for(const q of [[-40,-50],[0,-62],[40,-50],[74,-28]])b.go(q,{time:30,near:3});assert.ok(ruin(b),'ruin');
  assert.ok(b.r.gems>=5);
  for(const q of [[60,0],[45,45],[10,80],[-14,92]])b.go(q,{time:30,near:3});
  b.go([-30,92],{near:.4,time:15,until:()=>b.r.won});assert.ok(b.r.won,'goal');assert.deepEqual(falls,[]);
});
test('breeze: cannon, sky isles, cloud and the long rail home',()=>{
  const b=new Bot(land);b.warp([40,6,88]);b.go([52,88],{near:.8,time:6,until:()=>b.p.ride});b.wait(8,()=>!b.p.ride);b.settle();assert.ok(b.p.y>40);
  b.go([73,47,99.8],{near:.8,time:5,jump:false});b.hop([79,48.2,96]);
  const m=b.r.objects.find(o=>o.type==='mover'&&o.skin==='cloud');b.go([83.6,48.2,91.4],{near:.4,soft:true,time:4,jump:false});
  b.wait(9,()=>Math.hypot(m.x-b.p.x,m.z-b.p.z)<8&&m.y<50);b.hop(()=>[m.x,m.y,m.z]);assert.equal(b.p.surface,m);
  for(let i=0;i<1100&&Math.hypot(m.x-105,m.z-63)>10.6;i++){const [x,z]=b.stick([m.x+1.2,m.y,m.z-1.4],true);b.tick(x,z);}
  b.hop([103,53,65]);b.go([104.8,53,58.9],{near:.5,time:4,jump:false});for(const q of [[104.6,54,54.4],[108.6,55,50.8],[109,56,46]])b.hop(q);
  assert.ok(b.take('sky',6));assert.equal(b.count('hurt'),0);b.settle();
  b.go([103.6,56.4,35],{near:.3,time:6,until:()=>b.p.ride});assert.equal(b.p.ride?.kind,'rail');b.wait(20,()=>!b.p.ride);b.settle();assert.ok(b.p.y<20);
});
test('breeze: three lost kids go home',()=>{
  const b=new Bot(land);
  for(const [w,id] of [[[80,20,26],'kidA'],[[-74,20,8],'kidB'],[[-88,20,-33],'kidC']]){b.warp(w);assert.ok(b.talk(id),id);}
  b.warp([-8,8,60]);assert.ok(b.talk('mama'));assert.ok(b.take('kids'));
});
test('breeze: berries for the baker, one of them on a roof',()=>{
  const b=new Bot(land),all=b.r.objects.filter(o=>o.type==='piece'),s=b.r.objects.find(o=>o.type==='spring'&&o.power===18.5),roof=all.find(o=>o.y>9&&o.z>50&&o.z<80);
  b.warp([s.x+2.4,s.y+.5,s.z+1]);b.go([s.x,s.y,s.z],{near:.5,time:3,until:()=>b.p.vy>10});b.hop([roof.x,roof.y,roof.z]);
  b.go([roof.x,roof.y,roof.z],{near:.4,time:3,until:()=>!roof.alive});assert.equal(roof.alive,false);
  for(const o of all.filter(o=>o.alive)){b.warp([o.x,o.y+1.2,o.z]);b.wait(.2);assert.equal(o.alive,false,[o.x,o.y,o.z].join());}
  b.wait(2);b.warp([0,6,60]);assert.ok(b.talk('baker'));assert.ok(b.take('berry'));
});
