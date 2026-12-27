// The whole road in one go, then the detours that lead off it.
import {build} from '../docs/game/worlds/dash.js?v=5';
import {Bot,assert,common,test} from './realm/common.js';
const land=build();
common(land,{span:450});

test('dash: the full road runs from start to goal at speed, without a fall',()=>{
  const b=new Bot(land),rides=new Set();let top=0;b.settle();
  assert.ok(b.follow(land.guide,{look:10,time:150,watch:b=>{top=Math.max(top,Math.hypot(b.p.vx,b.p.vz));if(b.p.ride)rides.add(b.p.ride.kind);}}));
  assert.equal(b.count('hurt'),0);assert.ok(top>30);assert.ok(b.t<land.rank.time);
  for(const k of ['loop','rail','launch'])assert.ok(rides.has(k),k);
  assert.deepEqual(b.got(),['hill','loops']);
});
test('dash: the ferris wheel carries you to its top',()=>{
  const b=new Bot(land),g=b.gem('wheel');b.warp([-20,29,-545]);b.go([-20,-556.5]);b.go([-20,30.6,-560],{near:.5,time:4});
  let c;assert.ok(b.wait(12,()=>c=b.r.objects.find(o=>o.type==='mover'&&o.y<33.6&&Math.abs(o.x+20)<3)));
  b.hop(()=>[c.x,c.y,c.z]);assert.equal(b.p.surface,c);
  b.wait(30,()=>c.y>61&&c.x>-19);b.hop([g.x,g.y,g.z]);assert.ok(b.take('wheel',3));
});
test('dash: over the bridge and up the wind to the lighthouse balcony',()=>{
  const b=new Bot(land),[p,e]=land.lightBridge,g=b.gem('light');b.warp([p[0],p[1]+1.5,p[2]]);
  b.go([e[0],e[2]],{time:6});b.go([-140.1,-463.1],{near:.5,time:8});assert.ok(b.wait(6,()=>b.p.y>34.6));
  b.go([-142,33.5,-465],{near:.8,time:3,jump:false});b.settle();b.go([-141.6,33.5,-470.4],{near:.5,time:4,jump:false,soft:true});
  b.go([g.x,g.y,g.z],{near:.3,time:5,jump:false,soft:true,until:()=>g.got});assert.ok(g.got);
});
test('dash: a spring reaches the roof garden',()=>{
  const b=new Bot(land),a=land.roof,s=b.r.objects.find(o=>o.type==='spring'),g=b.gem('roof');b.warp([a.x,a.y+1,a.z]);
  b.go([s.x,s.y,s.z],{near:.5,time:4,until:()=>b.p.vy>10});b.hop([g.x,g.y,g.z],{high:9});assert.ok(b.take('roof',4));
});
test('dash: hopping between the three harbour rails',()=>{
  const b=new Bot(land),line=()=>land.rails.indexOf(b.p.ride?.o),seen=[];b.warp([20,41,-352]);b.go([20,-359],{time:3,until:()=>b.p.ride});seen.push(line());
  for(const [s,side] of [[20,1],[55,-1]]){
    b.wait(5,()=>b.p.ride?.s>s);const q=b.r.local(...land.rails[1].path.at(s).r);b.r.jump();
    for(let i=0;i<130&&(i<20||!b.p.ride);i++)b.tick(q[0]*side,q[2]*side);seen.push(line());
  }
  assert.ok(seen.every(n=>n>=0));assert.equal(new Set(seen).size,3);
  const c=new Bot(land);c.warp([24.2,39,-340]);c.follow(land.guide,{from:400,to:460,look:9,time:6,side:4.2});c.wait(12,()=>c.gem('rail').got);assert.ok(c.gem('rail').got);
});
test('dash: running into the gangs at full speed earns the ram drop',()=>{
  const b=new Bot(land),G=land.guide,s=o=>G.nearest(o.x,o.y,o.z).s,gang=b.r.foes.filter(o=>o.type==='enemy'),at=new Map(gang.map(o=>[o,s(o)]));let rammed=0;
  b.on_stomp=()=>{if(b.p.surface&&Math.hypot(b.p.vx,b.p.vz)>land.ram)rammed++;};
  for(let lap=0;lap<3&&!b.gem('ram').alive;lap++)for(const o of gang){
    if(!o.alive||b.gem('ram').alive)continue;
    // A 45 m run-up, then straight at it.
    const q=G.at(Math.max(4,at.get(o)-45)).p;b.warp([q[0],q[1]+.6,q[2]]);b.follow(G,{from:at.get(o)-45,to:at.get(o)-8,look:9,time:8});
    b.go([o.x,o.y,o.z],{near:.2,time:2,jump:false,until:()=>!o.alive});
  }
  assert.ok(b.gem('ram').alive,'rammed '+b.r.flags.ram);assert.ok(rammed>=12,'at speed '+rammed);assert.ok(b.count('ouch')<=2);
});
