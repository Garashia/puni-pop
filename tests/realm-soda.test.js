// Down the mountain and around its foot.
import {build} from '../docs/game/worlds/soda.js?v=5';
import {Bot,assert,common,test} from './realm/common.js';
const land=build(),P=land.slide;
common(land,{span:180});
const line=land.objects.filter(o=>o.set==='flake').map(o=>{const s=P.nearest(o.x,o.y,o.z).s,q=P.at(s);return {s,side:(o.x-q.p[0])*q.r[0]+(o.y-q.p[1])*q.r[1]+(o.z-q.p[2])*q.r[2],id:o.id};});
const ride=(b,watch)=>b.follow(P,{look:8,time:60,watch,side:s=>{const n=line.find(w=>w.s>s-1&&b.r.index.get(w.id).alive);return n&&n.s-s<30?n.side:0;}});
const targets=(b,centre)=>{
  for(const o of b.r.objects.filter(o=>o.type==='switch'&&!o.on)){
    for(const q of [[o.x*.62+centre[0]*.38,o.z*.62+centre[1]*.38],[o.x+5,o.z],[o.x-5,o.z],[o.x,o.z+5]]){b.go(q,{near:.8,time:5});if(b.shoot(o)&&o.on)break;}
    b.wait(6);
  }
  return b.r.objects.every(o=>o.type!=='switch'||o.on);
};

test('soda: spawn to goal without a warp',()=>{
  const b=new Bot(land),falls=[];b.on_hurt=o=>{if(o.cause!=='enemy')falls.push(o.cause);};b.settle();
  assert.ok(b.talk('racer',0),'racer');b.wait(4,()=>b.r.race?.count<=0);assert.ok(ride(b),'slide');b.wait(1);
  assert.equal(b.count('winrace'),1);assert.ok(b.take('race'),'race');
  b.go([-34,80],{time:20});assert.ok(b.duel('king-foe',90),'king');assert.ok(b.take('king'),'king drop');
  b.go([20,84],{time:25});b.go([54,84],{time:15});b.clear(16);assert.ok(targets(b,[66,84]),'targets');b.go([56,84]);assert.ok(b.take('igloo',12),'igloo');
  b.go([34,84],{time:12});assert.ok(b.go([34,72],{near:.6,time:12,until:()=>b.p.ride}),'lift');b.wait(30,()=>!b.p.ride);b.settle();assert.ok(b.p.y>83);
  b.go([9,-84],{near:.8,time:14});b.go([13,84.6,-84],{near:.3,time:3,jump:false,until:()=>b.p.ride});assert.equal(b.p.ride?.kind,'rail');b.wait(12,()=>!b.p.ride);assert.ok(b.take('peak'),'peak');
  b.go([2.2,84,-74],{time:15});assert.ok(ride(b),'second slide');assert.ok(b.take('flake',20),'flakes '+b.r.sets.flake.n);
  assert.ok(b.r.gems>=5,b.got().join());b.go([4,104],{time:15});assert.ok(b.go([0,120],{near:.4,time:12,until:()=>b.r.won}));assert.ok(b.r.won);
  assert.deepEqual(falls,[]);
});
test('soda: the slide is long, fast and safe',()=>{
  const b=new Bot(land);let top=0;b.go([2.2,84,-74],{time:9});const t=b.t;assert.ok(P.length>400);
  assert.ok(b.follow(P,{look:9,time:60,watch:b=>{top=Math.max(top,Math.hypot(b.p.vx,b.p.vz));}}));
  assert.ok(top>26);assert.ok(b.t-t<30);assert.equal(b.count('hurt'),0);
});
test('soda: the lost chick rides down on your head',()=>{
  const b=new Bot(land);assert.ok(b.talk('chick'));b.go([2.2,84,-74],{time:9});b.follow(P,{look:9,time:60});b.go([4,77],{time:6});b.go([-10,86],{time:9});
  assert.ok(b.talk('mother'));assert.ok(b.take('baby'));
});
test('soda: parts for the snowman, bucket on the roof included',()=>{
  const b=new Bot(land),part=b.r.objects.filter(o=>o.set==='part'),roof=part.find(o=>o.look==='bucket'),s=b.r.objects.find(o=>o.type==='spring');
  b.warp([s.x-2.4,s.y+.5,s.z-1]);b.go([s.x,s.y,s.z],{near:.5,time:3,until:()=>b.p.vy>10});b.hop([roof.x,roof.y,roof.z],{high:7});
  b.go([roof.x,roof.y,roof.z],{near:.4,time:3,until:()=>!roof.alive});assert.equal(roof.alive,false);
  for(const o of part.filter(o=>o.alive)){b.warp([o.x+2.5,o.y+1.6,o.z]);b.go([o.x,o.y,o.z],{near:.3,time:5,until:()=>!o.alive});assert.equal(o.alive,false,o.look);}
  b.warp([8,6,84]);assert.ok(b.talk('snow1'));assert.ok(b.take('snowman'));
});
test('soda: ice steps lead through the crystal gorge',()=>{
  const b=new Bot(land),g=b.gem('gorge');b.warp([-84,8,30]);b.clear(12);b.go([-90,6,12]);b.clear(12);b.go([-94,6.5,-1],{near:.8});
  for(const o of b.r.objects.filter(o=>o.skin==='ice')){
    b.wait(6,()=>Math.abs(o.x-o.home[0])<.25);const to=()=>[o.x,o.y,o.z];b.hop(to);if(b.p.surface!==o)b.hop(to);
  }
  b.hop([g.x,g.y,g.z]);assert.ok(b.take('gorge',4));
});
test('soda: a drop off the mountain side finds the hidden spring',()=>{
  const b=new Bot(land);b.warp([64,60,-34]);b.go([80,27,-14],{time:9});assert.ok(b.take('spa'));
});
