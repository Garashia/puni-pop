// Star to star, with stick and jump only.
import {build} from '../docs/game/worlds/cosmos.js?v=5';
import {Bot,assert,common,test} from './realm/common.js';
const land=build(),{A,B,C,D,E,H,tiny}=land.planets;
const on=(b,P)=>Math.abs(P.gap(b.p.x,b.p.y,b.p.z))<.6;
common(land,{span:180});

const chips=b=>{
  for(const o of b.r.objects.filter(o=>o.set==='chip'))for(let i=0;i<3&&o.alive;i++)b.go([o.x,o.y,o.z],{near:.6,time:12,until:()=>!o.alive});
  b.settle(6);return b.r.sets.chip.n===5;
};
const sweep=b=>{
  const all=b.r.foes.filter(o=>o.sweep),far=o=>Math.hypot(o.x-b.p.x,o.y-b.p.y,o.z-b.p.z);
  for(let n=0;n<14&&all.some(o=>o.alive);n++){
    const o=all.filter(o=>o.alive).sort((p,q)=>far(p)-far(q))[0];
    for(let i=0;i<1200&&o.alive;i++){const [x,z]=b.stick([o.x,o.y,o.z]);if(far(o)<3&&b.p.surface)b.r.jump();b.tick(x,z);}
  }
  return all.every(o=>!o.alive);
};
const plates=b=>{
  const order=[0,2,4,3,5,1].map(n=>E.axes[n][0].join());
  for(const o of b.r.objects.filter(o=>o.type==='plate').sort((p,q)=>order.indexOf(p.up.join())-order.indexOf(q.up.join())))
    for(let i=0;i<4&&!o.on;i++){b.go([o.x,o.y,o.z],{near:.4,time:9,until:()=>o.on});b.settle();}
  return b.r.objects.every(o=>o.type!=='plate'||o.on);
};
const catchLuna=b=>{
  assert.ok(b.talk('luna'));
  for(let i=0;i<60*120&&!b.r.flags.caught;i++){const o=b.r.index.get('luna'),[x,z]=b.stick([o.x,o.y,o.z]);b.tick(x,z);}
  b.wait(1);return b.take('rabbit',20);
};
const board=b=>{b.go(land.rails[0].path.at(1).p,{near:.4,time:9,until:()=>b.p.ride});return b.p.ride?.o===land.rails[0];};

test('cosmos: every surface faces outward, and pulls toward itself',()=>{
  const spots=[[A,A.spot(.3,1.2,3)],[B,B.spot(1,2,3)],[B,B.spot(1,Math.PI,3)],[C,C.spot(.5,1,3)],[D,D.spot(1,1,6,3)],[D,D.spot(-1,1,6,3)],[H,H.spot(.3,1,3)],...E.axes.map((_,i)=>[E,E.spot(i,2,3,3)]),...tiny.map(t=>[t,t.spot(.2,.4,3)])];
  for(const [P,s] of spots){
    const h=land.collider.ray(...s.p,-s.up[0],-s.up[1],-s.up[2],6,{});assert.ok(h&&Math.abs(h.d-3)<.25);
    const u=P.up(...s.p);assert.ok(u[0]*s.up[0]+u[1]*s.up[1]+u[2]*s.up[2]>.999);
  }
});
test('cosmos: spawn to goal without a warp',()=>{
  const b=new Bot(land);b.settle();
  assert.ok(catchLuna(b),'luna');
  b.go(A.spot(.2,2.95).p,{time:12});b.go(A.spot(-.8,3.05).p,{time:9});assert.ok(b.ride('star-b')&&on(b,B),'to the ring');
  assert.ok(chips(b),'chips');b.go(B.spot(4.7,2.4).p,{near:1.5,time:14});assert.ok(b.take('ring',20),'ring');
  assert.ok(b.ride('star-c')&&on(b,C),'to the capsule');assert.ok(sweep(b),'sweep');assert.ok(b.take('capsule',20),'capsule');
  assert.ok(b.ride('star-e')&&on(b,E),'to the die');assert.ok(plates(b),'plates');b.settle(6);for(const [m,x,z] of [[1,0,8],[5,0,0],[0,0,-7]])b.go(E.spot(m,x,z).p,{near:2.5,time:9});assert.ok(b.take('dice',25),'dice');
  assert.ok(board(b),'comet rail');b.wait(20,()=>!b.p.ride);b.settle();assert.ok(on(b,H),'to the altar');
  assert.ok(b.ride('star-home')&&on(b,A),'back home');
  b.go(A.spot(.8,-1.3).p,{time:9});assert.ok(b.ride('star-d')&&on(b,D),'to the disc');
  b.go(D.spot(1,1,8).p,{time:4});assert.ok(b.duel('king-foe',90),'king');assert.ok(b.take('king'),'king drop');
  assert.ok(b.r.gems>=5);assert.equal(b.count('hurt'),0);
});
test('cosmos: enough drops open the ring at the pole',()=>{
  const b=new Bot(land,{drops:['rabbit','ring','capsule','dice','king'],time:1,coins:0,falls:0});
  b.warp(E.spot(0,-2,-2).p);assert.ok(board(b));b.wait(20,()=>!b.p.ride);b.settle();
  b.go([H.c[0],H.c[1]+H.R,H.c[2]],{near:.4,time:9,until:()=>b.r.won});assert.ok(b.r.won);
});
test('cosmos: jumping up is enough to cross the tiny stars',()=>{
  const b=new Bot(land);b.warp(B.spot(2.1,1.3).p);assert.ok(b.ride('star-t'));
  for(let i=1;i<tiny.length;i++){
    const P=tiny[i],Q=tiny[i-1],d=[0,1,2].map(j=>P.c[j]-Q.c[j]),l=Math.hypot(...d);
    b.go(d.map((v,j)=>Q.c[j]+v/l*Q.R),{near:.5,soft:true,time:5,jump:false});
    b.r.jump();b.wait(.3);b.settle(2);assert.ok(on(b,P),'star '+i);
  }
  assert.ok(b.take('tiny'));assert.ok(b.ride('star-c2')&&on(b,C));
});
test('cosmos: a jump toward the blue rail changes lines',()=>{
  const b=new Bot(land),[gold,blue]=land.rails;b.warp(E.spot(0,-2,-2).p);assert.ok(board(b));b.wait(20,()=>b.p.ride?.s>66);
  const q=b.r.local(...gold.path.at(b.p.ride.s).r);b.r.jump();for(let i=0;i<240&&b.p.ride?.o!==blue;i++)b.tick(q[0],q[2]);
  assert.equal(b.p.ride?.o,blue);b.wait(12,()=>!b.p.ride);assert.ok(b.gem('comet').got);b.settle();assert.ok(on(b,H));
});
test('cosmos: the underside of the disc is a place of its own',()=>{
  const b=new Bot(land);b.warp(D.spot(1,2,12).p);
  b.go([D.c[0]+18*Math.sin(2),D.c[1],D.c[2]+18*Math.cos(2)],{near:.7,time:5});b.settle();
  b.go(D.spot(-1,2,15.6).p,{near:.9,time:5});b.settle();assert.ok(b.p.U[1]<-.9);assert.ok(b.take('under',16));
});
