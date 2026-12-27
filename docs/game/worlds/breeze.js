// 01 そよかぜ王国. One open island about 260 m across. The mountain is
// visible from everywhere and every road leads back to the village.
import {Kit,Path,TAU,clamp,lerp,smooth,fbm,noise,blend,rgb,add,unit} from '../realm/kit.js?v=5';
import {bigMushroom,pillar,wall,fountain,stall,pier,bunting,skyIsle} from '../realm/pieces.js?v=5';

const V=[0,44],M=[0,-46],LAKE=[-66,36],MILL=[76,42],RUIN=[74,-44],WOOD=[-74,-40],TOP=62;
const edge=a=>127+7*Math.sin(2*a+1)+5*Math.sin(3*a+.4)+4*Math.sin(5*a+2);
const trailAt=t=>{const a=t*TAU*2.2,r=t<.93?54-38*t/.93:16-7.5*smooth(.93,1,t);return [M[0]+r*Math.sin(a),5+(TOP-5)*Math.min(1,t/.955),M[1]+r*Math.cos(a)];};
const road=(...p)=>new Path(p,{step:1});

export function build(){
  const k=new Kit({id:'breeze',name:'そよかぜ王国',en:'BREEZE KINGDOM',theme:'meadow',need:5,seed:11,abyss:-34});
  const trail=k.trail=road(...Array.from({length:61},(_,i)=>trailAt(i/60)));
  const roads=[
    [road([0,3,112],[0,3.2,96],[1,3.6,82],[0,4,66],[0,4,58]),2.6],
    [road([0,4,30],[0,4,20],[0,5,8]),2.8],
    [road([14,4,44],[30,4.4,45],[46,6,50],[60,9,56],[72,12.6,54],[78,15,44]),2.3],
    [road([-14,4,44],[-26,3.4,43],[-38,2.4,40]),2.3],
    [road([0,5,9],[-22,5.4,8],[-42,7,-2],[-54,10,-16],[-62,12.4,-30],[-74,12.6,-40]),2.3],
    [road([0,5,9],[24,5.6,8],[44,6.6,-6],[56,8.4,-22],[66,9.4,-34]),2.3],
    [road([2,3.6,84],[16,3.8,86],[34,4.6,88],[52,6,88]),1.9],
    [road([-1,3.4,92],[-14,3.6,92],[-24,3.9,92]),1.9],
    [trail,3.3]
  ];
  // Nearest road sample, evaluated once per terrain vertex.
  const cache=new Map();
  const lane=(x,z)=>{
    const id=Math.round(x*50)*100003+Math.round(z*50);
    let v=cache.get(id);if(v)return v;
    let best=Infinity,y=0,w=2;
    for(const [p,half] of roads){
      if(p===trail&&Math.hypot(x-M[0],z-M[1])>66)continue;
      for(let i=0;i<p.n;i++){const q=p.p[i],d=Math.hypot(q[0]-x,q[2]-z)-half;if(d<best){best=d;y=q[1];w=half;}}
    }
    // On the spiral, blend neighbouring turns by picking the closest only.
    v={d:best,y,w};cache.set(id,v);return v;
  };
  const height=(x,z)=>{
    let h=1.6+fbm(x*.022+5,z*.022)*5.4;
    const flat=(c,r0,r1,y)=>{h=lerp(y,h,smooth(r0,r1,Math.hypot(x-c[0],z-c[1])));};
    flat([0,100],16,34,3);
    const hill=1-smooth(4,44,Math.hypot(x-MILL[0],z-MILL[1]));h=lerp(h,15,hill);
    flat(MILL,7,12,15);
    const wood=Math.hypot(x-WOOD[0],(z-WOOD[1])*1.05)+3*noise(x*.12,z*.12);h=lerp(12.5,h,smooth(31,37,wood));
    const ruin=Math.max(Math.abs(x-RUIN[0]),Math.abs(z-RUIN[1]))+2*noise(x*.2,z*.2);h=lerp(9.4,h,smooth(21,27,ruin));
    const lake=Math.hypot(x-LAKE[0],(z-LAKE[1])*1.12)+2.6*noise(x*.09+4,z*.09);
    h=lerp(-3.8,h,smooth(19,34,lake));
    h=Math.max(h,lerp(3.4,-6,smooth(4.5,11,Math.hypot(x-LAKE[0],z-LAKE[1]))));
    const m=Math.hypot(x-M[0],z-M[1]);
    if(m<62){
      const cone=TOP*clamp((54-m)/42,0,1)+4+5*(fbm(x*.09,z*.09)-.5)*smooth(54,40,m);
      h=lerp(Math.max(h,cone),h,smooth(52,60,m));
      h=lerp(TOP,h,smooth(11.5,13,m));
    }
    flat(V,29,40,4);
    const l=lane(x,z),peak=smooth(11.5,14,m);
    h=lerp(l.y,h,Math.max(smooth(.2,m<60?3.8:7,l.d),1-peak));
    return h;
  };
  k.terrain({size:142,step:1.7,edge,height,depth:66,
    path:(x,z)=>{
      const l=lane(x,z),plaza=Math.hypot(x-V[0],z-V[1]);
      let w=.5-l.d*.25;w=Math.max(w,.5+(17-plaza)*.25);
      if(Math.hypot(x-M[0],z-M[1])<10.5)w=0;
      return clamp(w,0,1);
    },
    color:(x,z,y)=>{
      let c=blend('#86e04c','#63cc4e',fbm(x*.03,z*.03));
      const m=Math.hypot(x-M[0],z-M[1]);
      c=blend(c,'#a8e85a',smooth(20,55,y)*.8*(m<60?1:0));
      c=blend(c,'#4fb861',(1-smooth(24,36,Math.hypot(x-WOOD[0],z-WOOD[1])))*.85);
      const lake=Math.hypot(x-LAKE[0],z-LAKE[1]);
      if(lake<40)c=blend('#ffe2a0',c,smooth(1.5,2.5,y));
      return c;
    }});
  k.water({y:1.25,x:LAKE[0],z:LAKE[1],r:33,inside:(x,z)=>Math.hypot(x-LAKE[0],z-LAKE[1])<34});
  k.settle();

  // ---- 村 --------------------------------------------------------------
  const gy=4;
  k.f.lathe([[13.4,-.5],[13.4,.1],[13,.16],[9.5,.16]],{x:V[0],y:gy,z:V[1],color:'#f0dfc0',look:'stone',segs:44,wrap:56});
  k.f.lathe([[9.5,.16],[9.2,.16],[9.2,.16]],{x:V[0],y:gy,z:V[1],color:'#ff9d6b',segs:44});
  k.f.lathe([[9.5,.16],[5,.16]],{x:V[0],y:gy,z:V[1],color:'#fff0d0',look:'stone',segs:44,wrap:30});
  k.f.lathe([[5,.16],[0,.16]],{x:V[0],y:gy,z:V[1],color:'#ffd08c',look:'stone',segs:30,wrap:16});
  fountain(k,0,44,{y:gy+.1});
  k.put('pool',0,gy+.17,44,{w:12,d:12,power:60,hidden:false,ghost:true});
  const ring=(a,r)=>[V[0]+r*Math.sin(a),V[1]+r*Math.cos(a)];
  const homes=[[.46,'#ff5b57'],[1.08,'#46a8f0'],[2.04,'#ffb02e'],[2.68,'#8d7bf0'],[-.46,'#46c98a'],[-1.08,'#ff7fae'],[-2.04,'#ff8a3d'],[-2.68,'#3fc0d8']];
  homes.forEach(([a,cap],i)=>{
    const [x,z]=ring(a,23.5);
    if(i===1)k.house(x,z,a+Math.PI,{roof:'#4f9df0',w:7,d:6});
    else if(i===6)k.house(x,z,a+Math.PI,{roof:'#ff8440',wall:'#ffeccb',w:6.6,d:6});
    else k.capHouse(x,z,a+Math.PI,{cap,scale:i%3===0?1.1:1});
    for(const s of [-1,1]){const [px,pz]=ring(a+s*.13,18.2);k.prop('planter',px,pz,{yaw:a});}
  });
  const [cx,cz]=ring(1.57,33);
  k.tower(ring(.77,33)[0],ring(.77,33)[1],.77+Math.PI,{r:2.5,h:12,roof:'#ff6f61'});
  stall(k,...ring(-.13,12.2),-.13+Math.PI,{color:'#ff6b6b'});
  stall(k,...ring(2.3,12.2),2.3+Math.PI,{color:'#34b5ee',goods:['#ffe45c','#ff9a3a','#ff6fa0']});
  stall(k,...ring(-2.2,12.2),-2.2+Math.PI,{color:'#7ac943',goods:['#fff2d8','#e6a35a','#d06b3a']});
  for(const a of [.26,-.3,1.35,1.8,-1.35,-1.8,2.88,-2.88])k.prop('lamp',...ring(a,15.6),{yaw:a});
  for(const [a,b] of [[.26,1.35],[1.8,2.88],[-.3,-1.35],[-1.8,-2.88]]){const p=ring(a,15.6),q=ring(b,15.6);bunting(k,[p[0],gy+3.55,p[1]],[q[0],gy+3.55,q[1]]);}
  k.arch(0,66.5,0,{w:7.4,h:5.6,color:'#fff0d2',trim:'#ff7a59',extra:(f,h)=>f.ghost(f=>{f.box(0,h-1.9,.72,4.3,1.35,.22,{color:'#c9713f',look:'plank'});for(let i=0;i<3;i++)f.ball((i-1)*1.15,h-1.2,.9,.36,{ry:.42,rz:.1,color:['#ffd83d','#4bd3ff','#ff7fa0'][i]});})});
  k.arch(0,20,0,{w:7.4,h:5.2,color:'#e8dcf8',trim:'#7f77e8'});

  // ---- はじまりの草原 ---------------------------------------------------
  k.spawn={x:0,y:k.ground(0,108)+.02,z:108,yaw:0};
  k.prop('bigtree',26,106,{yaw:.4,scale:1.15});
  k.fence([[-7,104],[-8,97]],{});k.fence([[7,104],[8,97],[12,92.6]],{});
  // 虹の祭壇
  const A=[-30,92],ay=k.ground(...A)+1.8;
  k.f.lathe([[7.2,-3],[7.2,-1.15],[6.9,-1.1]],{x:A[0],y:ay,z:A[1],color:'#e4d3f5',look:'stone',segs:36,wrap:30});
  k.f.lathe([[6.9,-1.1],[5.4,-1.1],[5.4,-.1],[5.2,0],[0,0]],{x:A[0],y:ay,z:A[1],color:'#fbf3ff',look:'stone',segs:36,wrap:26});
  k.stairs(A[0]+8.2,ay-1.85,A[1],Math.PI/2,{w:4.2,rise:1.85,run:3.3,color:'#fff2dc'});
  for(let i=0;i<6;i++){const a=i*TAU/6+.52;if(Math.abs(Math.sin(a)-1)<.15)continue;k.f.at({x:A[0]+6.1*Math.sin(a),y:ay-1.1,z:A[1]+6.1*Math.cos(a)},f=>{f.lathe([[.5,0],[.38,.3],[.32,3.1],[.55,3.4],[.55,3.7],[0,3.7]],{color:'#fffaf0',segs:12});f.ghost(f=>f.ball(0,4.15,0,.45,{color:['#ff6d7c','#ffb13b','#ffe75a','#6fe07c','#55cdf6','#a98bff'][i],look:'glow'}));});}
  k.put('goal',A[0],ay,A[1],{});

  // ---- 風車の丘 ---------------------------------------------------------
  const wy=k.ground(80,38);
  k.f.at({x:80,y:wy-.3,z:36,yaw:-1.1},f=>{
    f.lathe([[4.6,0],[4.6,.9],[4.3,1],[4,1],[2.9,11],[3.3,11.2],[3.3,11.6]],{color:'#fff3da',segs:24});
    f.lathe([[4.62,.35],[4.62,.95]],{color:'#c98f66',look:'stone',segs:24});
    for(const h of [4,7.4])f.lathe([[4-h*.11+.42,h],[4-h*.11+.42,h+.35],[4-h*.11,h+.4]],{color:'#ff8c62',segs:24});
    f.lathe([[3.7,11.4],[3.5,12.2],[2.1,14],[0,15.2]],{color:'#ff5f55',look:'tile',segs:24});
    f.ghost(f=>{f.box(0,.8,4,1.9,2.6,.5,{color:'#a65d38',look:'plank'});f.ball(0,3.4,4,.95,{rz:.25,color:'#a65d38'});for(const [h,a] of [[5.6,0],[5.4,2.2],[5.4,-2.2],[9,.8]])f.at({y:h,x:Math.sin(a)*(3.5-h*.02),z:Math.cos(a)*(3.5-h*.02),yaw:a},f=>{f.ball(0,0,0,.62,{rz:.2,color:'#fffaf0'});f.ball(0,0,.08,.46,{rz:.17,color:'#ffe58c',look:'glow'});});f.rod([0,11.6,2.6],[0,11.6,4.7],.34,{color:'#9c5a3c'});});
  });
  k.decor.push({kind:'sails',x:80+4.6*Math.sin(-1.1),y:wy+11.3,z:36+4.6*Math.cos(-1.1),yaw:-1.1,size:7.6});
  // 花畑の帯。色ごとの列が丘の斜面をまわる
  const petals=['#ff6f91','#ffd43b','#ffffff','#b58cff','#ff9d4a'];
  for(let row=0;row<5;row++)for(let i=0;i<26;i++){
    const a=2.05+i*.055,r=17+row*2.5,x=MILL[0]+r*Math.sin(a+Math.PI*.5),z=MILL[1]+r*Math.cos(a+Math.PI*.5);
    if(k.has(x,z)&&lane(x,z).d>1.6)k.prop('flower',x,z,{color:petals[row],scale:1.35,sink:.03});
  }
  k.capHouse(62,38,1.4,{cap:'#ffb02e',scale:.92});
  for(const [x,z] of [[66.5,33],[68.4,31.6],[67.2,30.6]])k.prop('hay',x,z,{});
  k.fence([[56,42],[55,35],[60,30.5],[70,28]],{});

  // ---- しずく湖 ---------------------------------------------------------
  pier(k,-37.5,38,-Math.PI/2,14,{y:2.05});
  const iy=k.ground(...LAKE);
  const col=pillar(k,LAKE[0],LAKE[1],9.5,{r:1.7,y:iy,color:'#f7ecd6'});
  for(let i=0;i<5;i++){const a=.9+i*1.12,h=iy+1.9+i*1.55;k.put('mover',LAKE[0]+5*Math.sin(a),h,LAKE[1]+5*Math.cos(a),{w:2.5,h:.55,d:2.5,dy:.35,period:3+i*.2,phase:i*.2,skin:'stone'});}
  for(const [x,z,r] of [[-50,34,1.7],[-54,41,1.4],[-58,28,1.6],[-60,46,1.5],[-75,24,1.6],[-80,42,1.8]])k.put('mover',x,1.42,z,{w:r*1.7,h:.22,d:r*1.7,dy:.08,period:2.6,phase:x*.1%1,skin:'lily',r});
  k.capHouse(-40,52,-2.2,{cap:'#3fc0d8',scale:.9});
  k.decor.push({kind:'fall',x:-68,z:-1.5,top:12.4,bottom:1.1,yaw:0,w:7});

  // ---- きのこの森 -------------------------------------------------------
  const W=WOOD;let high=0;
  const caps=[[-63,-43,.7,2.3,'#ffd45e',16],[-69,-48,3,3,'#ff5a57',17.5],[-77,-52,6.2,3,'#ffa331',18],[-85,-47,9.6,3,'#a77bff',18.5],[-87.5,-38,13.2,3.1,'#ff6fa5',20]];
  for(const [x,z,h,r,cap,power] of caps)bigMushroom(k,x,z,h,r,{cap,power});
  high=bigMushroom(k,-78,-31,17.5,5.4,{cap:'#ff4b4b',power:0});
  for(const [x,z,h,r,c] of [[-57,-53,2.2,1.6,'#ffcf45'],[-62,-57,3.6,2,'#6fd08c'],[-92,-52,4,2.2,'#ff7b5a'],[-95,-40,3,1.9,'#ffd45e'],[-88,-26,3.8,2.1,'#b489ff'],[-58,-24,2.4,1.7,'#ff6d6d']])if(k.has(x,z))bigMushroom(k,x,z,h,r,{cap:c,power:16});

  // ---- 古代遺跡 ---------------------------------------------------------
  const [rx,rz]=RUIN,ry=k.ground(rx,rz)+.12;
  k.f.box(rx,ry-1.6,rz,31,1.6,31,{color:'#e6d7bb',look:'stone',bevel:.2});
  for(const [x,z,h,b] of [[-11,11,7,0],[-11,3.6,5.2,1],[-11,-4,7,0],[11,11,7,0],[11,3.6,3.4,1],[11,-4,7,0]])pillar(k,rx+x,rz+z,h,{y:ry,broken:!!b,r:.95});
  wall(k,rx-15,rz,Math.PI/2,29,3,{y:ry,broken:true});wall(k,rx+15,rz,Math.PI/2,29,3,{y:ry,broken:true});
  wall(k,rx-10,rz-15,0,10,3.6,{y:ry,broken:true});wall(k,rx+10,rz-15,0,10,3.6,{y:ry,broken:true});
  for(const s of [-1,1])k.f.box(rx+s*11,ry+6.9,rz+3.6,2.2,.7,17,{color:'#f3e8d3',look:'stone'});
  // 宝の間
  k.f.at({x:rx,y:ry,z:rz-9.5},f=>{
    f.box(-4.1,0,0,1,5,9,{color:'#dcccae',look:'stone'});f.box(4.1,0,0,1,5,9,{color:'#dcccae',look:'stone'});f.box(0,0,-4.1,9.2,5,1,{color:'#dcccae',look:'stone'});
    f.box(0,4.9,0,10.6,.9,10.4,{color:'#f6ecd8',look:'stone',bevel:.16});f.box(0,5.7,0,7.4,.8,7.4,{color:'#f6ecd8',look:'stone',bevel:.16});f.box(0,6.4,0,4.4,.8,4.4,{color:'#ffdf8a',look:'stone',bevel:.16});
    f.box(-2.9,0,4.1,1.6,5,.95,{color:'#e9dcc2',look:'stone'});f.box(2.9,0,4.1,1.6,5,.95,{color:'#e9dcc2',look:'stone'});
    f.lathe([[1.5,0],[1.3,.5],[1.05,.6],[0,.6]],{z:-1.2,color:'#fff4dc',segs:18});
  });
  k.put('gate',rx,ry+4.6,rz-5.35,{w:4.2,h:4.6,d:.5,channel:'ruin'});
  for(const [x,y,z] of [[-7.4,0,7],[7.4,0,7],[-14.2,0,-10],[11,7.62,-4]])k.put('switch',rx+x,ry+y,rz+z,{channel:'ruin'});
  k.put('spring',rx+6.6,ry,rz+.2,{power:19});

  // ---- ぽよん山 ---------------------------------------------------------
  const on=(s,side)=>{const q=trail.at(s);return add(q.p,q.r,side);};
  for(let i=0;i<13;i++){const p=on(20+i*32,2.75);k.prop(i%3?'lamp':'pine',p[0],p[2],{yaw:0,from:p[1]+6,scale:i%3?1:.8});}
  for(const [s,side] of [[86,0],[178,-.8],[262,.6],[330,0]]){const p=on(s,side);k.on('enemy',p[0],p[2],{from:p[1]+4,r:2,see:7});}
  k.put('roller',...on(trail.length,0),{path:trail,from:398,to:150,speed:9,every:7.5,size:1,count:3});
  const cp=on(210,-2);k.on('checkpoint',cp[0],cp[2],{from:cp[1]+4,yaw:0});
  // 登山道の近道。風の柱が上の段まで運ぶ
  const w1=on(118,-1.6),w2=on(118+0,0);
  k.on('wind',w1[0],w1[2],{from:w1[1]+4,w:3.2,h:19,power:12.5});
  k.f.lathe([[12.1,-.6],[12.1,.05],[11.8,.12],[0,.12]],{x:M[0],y:TOP,z:M[1],color:'#ffdf9e',look:'stone',segs:44,wrap:40});
  k.f.lathe([[6.2,.14],[5.4,.15]],{x:M[0],y:TOP,z:M[1],color:'#ff8f6b',segs:44});
  for(let i=0;i<8;i++){const a=i*TAU/8+.2,x=M[0]+11.4*Math.sin(a),z=M[1]+11.4*Math.cos(a);if(trail.p.some(p=>Math.hypot(p[0]-x,p[2]-z)<3.4&&p[1]>TOP-4))continue;k.f.at({x,y:TOP,z},f=>{f.box(0,0,0,1.1,1.5,1.1,{color:'#f7ead2',look:'stone'});f.ghost(f=>f.ball(0,1.9,0,.5,{color:i%2?'#ff7b5c':'#ffd046'}));});}
  const king=k.put('king',M[0],TOP+.13,M[1]-4,{id:'king-foe',name:'キングぷんぷん',size:2.3,hp:3,max:3,state:'sleep',arena:9.6,wait:0,face:[0,0,1],
    intro:['ふがーっ！ だれだ、おれさまの昼寝をじゃまするのは！','どすん！ と着地したときの輪っかを、よけられるものなら よけてみな！'],
    fallen:r=>{r.flags.king=true;r.show('king');}});

  // ---- 空の道 -----------------------------------------------------------
  const isles=[[66,47,104,7.5],[81,48.2,95,5],[105,53,63,5],[109,56,40,8.5]];
  isles.forEach(([x,y,z,r],i)=>skyIsle(k,x,y,z,r,{seed:i*3.1}));
  k.put('mover',88.4,49.2,86.4,{w:4.4,h:.7,d:4.4,dx:10.4,dy:3.4,dz:-15.2,period:8,skin:'cloud'});
  k.put('crumble',104.6,54,54.4,{w:3,h:.6,d:3,skin:'cloud'});k.put('crumble',108.6,55,50.8,{w:3,h:.6,d:3,skin:'cloud'});
  k.f.at({x:52,y:k.ground(52,88)-.4,z:88},f=>f.lathe([[4.6,0],[4.6,.75],[4.3,.85],[0,.85]],{color:'#ecdcc2',look:'stone',segs:28,wrap:22}));
  const cannon={p:[52,k.ground(52,88),88],up:[0,1,0]};
  k.launch(cannon,{p:[66,47,104]},{kind:'cannon',id:'cannon',lift:22,speed:30,windup:1,r:1.4});
  k.rail([[103.6,56.45,35],[96,56.7,38],[84,52,47],[70,42,60],[48,31,64],[28,21,54],[20,15.5,38],[6,12,30],[-8,10,34],[-13,7.2,45],[-9.5,5.4,54]],{color:'#ff8fc0',min:12,posts:false,oneway:true});

  // ---- しずく -----------------------------------------------------------
  const gem=(id,name,hint,x,y,z,o={})=>k.put('gem',x,y,z,{id,name,hint,...o});
  gem('king','ぽよん山の王さま','山のてっぺんでキングぷんぷんをたおそう。目をまわしたすきに、ふむか撃つ！',M[0],TOP+.2,M[1],{hidden:true});
  gem('race','ピョン太と山のぼり競走','山のふもとにいるウサギのピョン太に勝とう',M[0]+7,TOP+.2,M[1]+6,{hidden:true});
  gem('lake','しずく湖のまんなか','湖の島にうかぶ石をのぼって、柱の上へ',LAKE[0],col,LAKE[1]);
  gem('shroom','森でいちばん高いきのこ','きのこのカサは よくはねる。順番にのりつごう',-78,high-.1,-31);
  gem('ruin','遺跡の宝の間','４つの赤い的を ぜんぶ撃つと扉がひらく',rx,ry+.6,rz-10.7);
  gem('sky','雲の上の大砲たび','東の大砲で空の島へ。動く雲をわたって いちばん奥まで',112.5,56,36);
  gem('kids','まいごのぷにっこ','広場のママのために、３人のぷにっこをさがそう',-6.6,gy+.2,52.5,{hidden:true});
  gem('berry','赤いベリーを８つ','王国じゅうの赤いベリーを集めて、パイ屋さんへ',7.5,gy+.2,52.5,{hidden:true});
  gem('coins','星コイン100まい','コースの中で星コインを100まい集める',0,gy+.2,35.4,{hidden:true});
  k.coinGoal=100;
  k.sets.berry={label:'赤いベリー',done:r=>{r.flags.berries=true;r.note('ベリーが そろった！ パイ屋のミルクへ');}};
  const berry=(x,z,o={})=>k.on('piece',x,z,{set:'berry',look:'berry',...o});
  berry(31,113);k.put('piece',ring(-.46,23.5)[0],gy+5.6,ring(-.46,23.5)[1],{set:'berry',look:'berry'});
  k.put('piece',-50.2,2.1,38,{set:'berry',look:'berry'});berry(70.6,24);
  k.put('piece',-85,k.ground(-85,-47)+.1,-47,{set:'berry',look:'berry'});k.put('piece',rx-11,ry+7.6,rz+3.6,{set:'berry',look:'berry'});
  {const p=on(150,2.2),q=on(300,2.2);berry(p[0],p[2],{from:p[1]+4});berry(q[0],q[2],{from:q[1]+4});}

  // ---- 住人と看板 -------------------------------------------------------
  const npc=(id,name,x,z,face,look,talk,o={})=>k.on('npc',x,z,{id,name,yaw:face,look,talk,...o});
  const sign=(x,z,yaw,...talk)=>k.on('sign',x,z,{yaw,talk});
  npc('elder','ポヨじい',3.6,100,-.5,{body:'#b7a4f5',hat:'straw',beard:true},r=>r.gems>=5
    ?['おお、しずくが５つも！ 西の「虹の祭壇」の金のリングが ひらいておるぞ。','まだまだ集めてもよいし、リングをくぐってもよい。王国は にげんからの。']
    :r.flags.elder?['しずくは ぜんぶで９つ。５つ集めれば、西の祭壇のリングがひらくぞい。','右上の Ⅱ をおして「しずくリスト」を見れば、手がかりがわかる。']
    :(r.flags.elder=true,['おお、ぷるんとした若者よ。そよかぜ王国へようこそ！',
      '道をまっすぐ行けば「ぷに村」。その奥にそびえるのが「ぽよん山」じゃ。',
      '王国には「金のしずく」が９つある。５つ集めて、西の祭壇の金のリングをくぐっておくれ。',
      'どこから行ってもよいぞ。こまっている者には、話しかけてみるのじゃ。']));
  const found=r=>['kidA','kidB','kidC'].filter(i=>r.flags[i]).length;
  npc('mama','ママぷに',-6.5,55.5,2.3,{body:'#ff9dc0',hat:'ribbon',big:1.15},r=>{
    if(r.flags.kidsDone||r.index.get('kids').got)return ['３人とも、もう おひるねしてるわ。ほんとうにありがとう！'];
    const n=found(r);
    if(n===3){r.flags.kidsDone=true;return {pages:['まあ、３人とも！ よかった……！','これはお礼よ。たからもののしずく、うけとってちょうだい。'],then:()=>r.show('kids')};}
    r.flags.mama=true;
    return n?['ありがとう！ あと '+(3-n)+' 人よ。あの子たち、すぐ かくれるの。']
      :['うちのぷにっこが３人、あそびに行ったきり もどらないの……。','風車のそば、湖の滝のほう、それから きのこの森が すきだったはず。','見かけたら 声をかけてあげて！'];
  });
  const kid=(id,name,x,z,color,line)=>npc(id,name,x,z,0,{body:color,small:true,hat:'sprout'},r=>({pages:[line,'ママが よんでる？ はーい、かえる！'],
    then:()=>{const o=r.index.get(id);r.flags[id]=true;o.alive=false;r.emit('burst',o);r.note('まいごのぷにっこ '+found(r)+' / 3');}}));
  kid('kidA','ぷにっこ ルル',85.5,29,'#ffd75e','わあ、見つかっちゃった！ 風車のうらは すずしいんだよ。');
  kid('kidB','ぷにっこ ロロ',-79,6.5,'#7ee8c4','滝のおと、ずーっと きいていられるの。');
  kid('kidC','ぷにっこ ララ',-92,-33,'#c6a2ff','きのこの かげで かくれんぼ してたんだ！');
  npc('rabbit','ピョン太',5.4,12.5,.1,{kind:'rabbit',body:'#fff3e4',scarf:'#ff5a5a'},r=>{
    if(r.index.get('race').got||r.flags.race)return ['まいった！ おまえ、ほんとうに はやいな！','山の風の柱をつかうと、もっと はやいらしいぜ。'];
    return ['おれはピョン太。王国いちの はしりやだ！',{t:'ぽよん山の てっぺんまで 競走するか？',ask:['する！','またこんど'],pick:i=>{
      if(i)return ['なんだ、つまんないの。いつでも まってるぜ。'];
      r.afterTalk=()=>r.startRace(r.index.get('rabbit'),{path:k.trail,speed:8.6,goal:[M[0],TOP,M[1]+3,10],prize:'race',label:'てっぺんまで',
        win:['ぜえ、ぜえ……。う、うそだろ！？','やくそくの しずくだ。もってけ！'],lose:['へへん、おれの勝ち！ いつでも もう一回うけてたつぜ。']});
      return ['ころがる岩には 気をつけろよ。近道は なんでもアリだ！'];
    }}];
  });
  npc('baker','パイ屋のミルク',...ring(-.13,14.6),-.13,{body:'#ffcf8a',hat:'chef'},r=>{
    if(r.index.get('berry').got||r.flags.pie)return ['ベリーパイ、大人気よ！ おかげさまで 売り切れちゃった。'];
    if(r.flags.berries){r.flags.pie=true;return {pages:['８つ ぜんぶ！ これで ごうかなベリーパイが やけるわ！','かまどから 出てきた このしずく、あなたに あげる。'],then:()=>r.show('berry')};}
    return ['いらっしゃい！ って言いたいけど、材料がたりないの。','赤いベリーが８つ、王国のあちこちに みのっているはず。集めてきてくれない？',r.sets.berry.n?'いまは '+r.sets.berry.n+' つね。いい調子！':'屋根の上とか、桟橋の先とか、へんなところに よくあるのよ。'];
  });
  npc('fisher','つりびとのウロ',-49,39.6,2.9,{body:'#6fc3ea',hat:'bucket',rod:true},['しーっ……。いま いいところなんだ。','まんなかの島の柱、見えるかい？ てっぺんで金色に光ってるのは しずくだよ。','水に入ると、ぼくらスライムは からだが もどる。いい湖だろう？'],{from:3.2});
  npc('miller','風車番のフウ',73,46.5,-1.9,{body:'#8fe08a',hat:'straw'},['ここは王国でいちばん 風がいい。花も よくそだつ。','見てごらん。東の空に、島がうかんでいるだろう。','村の南東にある大砲なら とどくんだ。帰りは ピンクのレールにのれば 村まで ひとっとびさ。']);
  npc('doctor','キノはかせ',-60,-36,-2.4,{body:'#f0a07a',hat:'mushroom',glasses:true},['ふむふむ。この森のきのこは カサの弾力が すばらしい！','黄 → 赤 → オレンジ → むらさき → ピンク の順に のりつぐと、いちばん高いカサに とどくのだ。','着地したい カサを、カメラで 見おろすのが コツだよ。']);
  npc('keeper','遺跡のイシ',rx+4.6,rz+13,-.4,{body:'#c5bca9',hat:'stone'},['……ここは むかしの王の 宝の間。','４つの 赤い的が、扉の かぎ。ひとつは 柱の 上。','「注目」で ねらって 撃つがよい。バネを つかえば 高い的も 見えよう。']);
  npc('gunner','砲台のドン',57.8,91.6,-2.2,{body:'#ff8d6b',hat:'helmet'},['おう！ 空の島に いきたいのか？','大砲に とびこめば、ドカンと 空まで とばしてやる！','島では 動く雲に のって 奥へすすめ。落ちても 下は やわらかい……たぶんな！']);
  npc('guard','山番のガン',-4.6,17,.5,{body:'#8aa4f0',hat:'helmet'},r=>r.flags.king||r.index.get('king').got?['キングを たおしたって！？ これで 安心して 山にのぼれるよ！']
    :['ここから先は ぽよん山。てっぺんに キングぷんぷんが いすわって、みんな こまってるんだ。','岩が ころがってくるから、道の はしに よけるか、とびこえるんだぞ。']);
  npc('kidP','おさんぽぷに',6.4,37.5,-.8,{body:'#ff8f8f',small:true,hat:'cap'},['ふんすいに 入ると、からだが もとに もどるよ！ つめたーい！']);
  npc('singer','うたう ぷに',9.4,46.8,-1.4,{body:'#ffe26a',hat:'note'},['♪ ぷにぷに ぽよよん そよかぜの〜','走りつづけると どんどん はやくなるの、知ってた？ 着地に合わせて 三回とべば、たかーく とべるよ！']);
  sign(-3.7,82,.35,'この先 ぷに村','まっすぐ → ぽよん山\n右 → 大砲の丘\n左うしろ → 虹の祭壇');
  sign(-23.4,96,1.2,'虹の祭壇','金のしずくを５つ集めると、金のリングが ひらきます。');
  sign(17,48.5,-.9,'東 → 風車の丘・花畑');sign(-17,47.6,.9,'西 → しずく湖');
  sign(3.6,24,.2,'北 → ぽよん山','左の道 → きのこの森\n右の道 → 古代遺跡');
  sign(-30,3.4,.4,'きのこの森 は この上','大きいきのこの カサは トランポリン！');
  sign(48.6,-4,-.3,'古代遺跡 は この上','敵に ちゅうい。うしろから そっと 近づくか、とんで ふもう。');
  {const p=on(8,-2.7);k.on('sign',p[0],p[2],{from:p[1]+4,yaw:.4,talk:['ぽよん山 登山口','ころがる岩に ちゅうい！ 音がしたら ジャンプ。']});
   const q=on(112,-2.4);k.on('sign',q[0],q[2],{from:q[1]+4,yaw:-1.2,talk:['風の柱','上の道まで ふきあげて くれる。近道したい人だけ どうぞ。']});}

  // ---- 敵とコイン -------------------------------------------------------
  for(const [x,z] of [[26,74],[-24,72],[40,26],[-34,14],[34,-2],[-48,-10],[rx-4,rz+4],[rx+5,rz+1],[-64,-34],[-80,-44],[88,56],[-52,60]])k.on('enemy',x,z,{r:4});
  k.coins([[0,96],[0,86],[0,74]],8);k.coinRing(0,44,7,8);
  k.coins([[0,33],[0,24],[0,14]],6);
  k.coins([[22,44],[36,45],[52,52],[68,55]],10);k.coins([[-19,44],[-32,42]],5);
  k.coins([[-12,8],[-30,6],[-46,-5],[-57,-20]],10);k.coins([[12,8.6],[32,4],[50,-14],[62,-30]],10);
  k.coins([[18,86],[32,88],[46,88.5]],6);
  for(let i=0;i<34;i++){const p=on(14+i*11.6,i%4<2?-1.2:1);k.on('coin',p[0],p[2],{from:p[1]+4});}
  k.coinRing(80,36,9,10);k.coinRing(rx,rz+4,4.4,8);
  for(const [x,z,h] of caps)k.put('coin',x,k.ground(x,z)+2.4,z);
  k.coins([[62,102],[70,106]],3,{from:80});k.coinRing(109,40,5.6,8,{from:90});k.put('coin',104.6,54.1,54.4);k.put('coin',108.6,55.1,50.8);
  {const r=k.rails[0];for(let s=16;s<r.path.length-6;s+=9){const q=r.path.at(s).p;k.put('coin',q[0],q[1]+.1,q[2]);}}
  for(let i=0;i<6;i++){const a=i*TAU/6;k.put('coin',LAKE[0]+15*Math.sin(a),.9,LAKE[1]+15*Math.cos(a));}
  k.on('checkpoint',ring(.2,15)[0],ring(.2,15)[1],{});k.on('checkpoint',rx-3.6,rz+13.4,{});k.on('checkpoint',-56.4,-33,{});
  k.on('spring',ring(-.46,18.4)[0]-3.4,ring(-.46,18.4)[1]+.6,{power:18.5});

  // ---- 植えこみ ---------------------------------------------------------
  const busy=(x,z)=>lane(x,z).d<1.7||Math.hypot(x-V[0],z-V[1])<31||Math.hypot(x-A[0],z-A[1])<11||Math.hypot(x-80,z-36)<9||Math.max(Math.abs(x-rx),Math.abs(z-rz))<18||Math.hypot(x-52,z-88)<7||Math.hypot(x,z-108)<6;
  k.scatter('tree',34,{x:0,z:92,r:46,inner:13,gap:6,avoid:busy});
  k.scatter('tree',22,{x:34,z:8,r:42,gap:6,avoid:(x,z)=>busy(x,z)||Math.hypot(x-M[0],z-M[1])<56});
  k.scatter('tree',18,{x:-34,z:14,r:38,gap:6,avoid:(x,z)=>busy(x,z)||Math.hypot(x-M[0],z-M[1])<56});
  k.scatter('tree',16,{x:86,z:40,r:36,inner:14,gap:6,avoid:busy});
  k.scatter('pine',30,{x:0,z:-46,r:58,inner:14,gap:5,flat:.72,avoid:(x,z)=>lane(x,z).d<2.6});
  k.scatter('pine',34,{x:4,z:-104,r:40,gap:5.5,avoid:busy});
  k.scatter('palm',14,{x:LAKE[0],z:LAKE[1],r:42,inner:27,gap:7,avoid:busy});
  k.scatter('mushroom',46,{x:W[0],z:W[1],r:32,gap:2.6,avoid:busy,color:['#ff5a57','#ffb02e','#a77bff','#ff7fb0']});
  k.scatter('bush',70,{r:120,gap:4,avoid:busy});k.scatter('rock',34,{r:120,gap:5,avoid:busy,color:['#b9b6c9','#cbbfb0','#a9b7c4']});
  k.scatter('flower',330,{r:122,gap:1.5,avoid:(x,z)=>lane(x,z).d<.5||Math.max(Math.abs(x-rx),Math.abs(z-rz))<17,color:['#ff7f9f','#ffe45c','#ffffff','#c49bff','#ff9e59']});
  k.scatter('tuft',820,{r:124,gap:1,avoid:(x,z)=>lane(x,z).d<.3||Math.max(Math.abs(x-rx),Math.abs(z-rz))<16});
  isles.forEach(([x,y,z,r],i)=>{k.scatter('flower',Math.round(r*2),{x,z,r:r*.8,from:y+10,gap:.9,color:['#ff7f9f','#ffe45c','#ffffff']});if(r>6)k.scatter('tree',2,{x,z,r:r*.75,inner:r*.5,from:y+10,gap:5});});

  // Opening flight: sky, mountain, village, then the player.
  k.shots=[{eye:[118,74,96],look:[0,30,-20]},{eye:[72,66,-4],look:[0,46,-46]},{eye:[-62,30,24],look:[-10,14,10]},{eye:[-16,16,84],look:[0,6,46]},{eye:[3,9,124],look:[0,5,96]}];
  k.sky={dome:['#2f9bf2','#cdf3ff'],fog:.0026,hills:'#8fd0ee',sun:[-60,95,40],hemi:['#ffffff','#bfe8a8'],cloud:'#ffffff',rainbow:[0,-30,-250,150]};
  k.paint={path:'#f7d596',rim:'#4aa83f',cliffA:'#efae72',cliffB:'#cf7f52',snow:0};
  k.run=9.4;k.music='meadow';
  k.start=r=>{if(r.index.get('kids').got)for(const i of ['kidA','kidB','kidC']){r.flags[i]=true;r.index.get(i).alive=false;}
    if(r.index.get('berry').got)for(const o of r.objects)if(o.type==='piece')o.alive=false;
    if(r.index.get('king').got){for(const o of r.foes)if(o.type==='king')o.alive=false;r.flags.king=true;}};
  return k.finish();
}
