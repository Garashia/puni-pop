// 03 夕焼けハイウェイ. A 1.4 km line for running flat out: hillside town, loop,
// three rails over the bay, harbour fair, banked coast road, sky boulevard.
import {Kit,Path,TAU,clamp,lerp,smooth,blend,add} from '../realm/kit.js?v=5';
import {townhouse,stall,bunting,skyIsle} from '../realm/pieces.js?v=5';

const W=5.2,PLAZA=[-20,28,-536],END=[150,37,-84],LIGHT=[-145,13.6,-468];

export function build(){
  const k=new Kit({id:'dash',name:'夕焼けハイウェイ',en:'SUNSET HIGHWAY',theme:'sunset',need:3,seed:31,abyss:1.2});
  const f=k.f,road=(...p)=>new Path(p,{step:1});
  // 坂の町 → ループ → レール → 港 → 海ぞいのカーブ → ２連ループ → 空の大通り
  const A=road([0,72,24],[0,72,6],[0,71,-22],[12,66.5,-64,-.1],[42,61,-98,-.16],[66,55.5,-134,.05],[62,50,-178,.2],[36,45,-208,.18],[12,41,-240,-.1],[8,38.4,-274],[8,38,-300],[8,38,-316]);
  const B=road([20,38,-314],[20,38,-330],[20,38.6,-346],[20,40.4,-357]);
  const C=road([-40,27.8,-542],[-58,27,-546],[-96,24.5,-548,-.2],[-140,21.5,-532,-.42],[-168,18.5,-498,-.5],[-174,16,-458,-.5],[-156,13.8,-420,-.46],[-120,12,-399,-.3],[-74,11,-392],[-30,10.4,-396],[10,10,-402],[36,10,-402],[52,10,-402]);
  const D=road([50,10,-390],[66,10,-390],[84,10,-390],[92,10,-390]);
  const E=road([90,10,-402],[108,10,-402],[128,10,-402,-.1],[146,10.6,-396]);
  const F=road([186,64,-352],[190,62.6,-330],[190,58,-292,.1],[172,52.5,-248,.2],[146,47.5,-212,-.1],[136,43,-176,-.18],[146,39.4,-138,-.05],[150,37.2,-112],[150,37,-98]);
  const all=[A,B,C,D,E,F],SL=C.nearest(LIGHT[0],17,LIGHT[2]).s;
  const lane=(path,o={})=>{
    const gaps=o.gaps||[],c1=o.curb||'#ffe1b8',c2=o.curb2||'#ff7e62',w=o.w||W;
    f.sweep(path,[[-w,0,o.color||'#7a7299','road'],[w,0]],{step:1.6,weight:()=>w});
    f.sweep(path,[[w+.5,-.9,'#a98aa8'],[-w-.5,-.9]],{step:4});
    for(const s of [-1,1]){
      const L=path.length;
      for(let a=0;a<L;a+=5){
        const b=Math.min(L,a+5),mid=(a+b)/2,open=gaps.some(([p,q,e])=>mid>p&&mid<q&&(!e||e===s)),h=open?.02:.72;
        const sec=[[w+.5,-.9],[w+.5,h],[w,h],[w,-.02]].map(([x,y])=>[x*s,y]);if(s>0)sec.reverse();
        f.sweep(path,sec,{from:a,to:b,step:1.7,color:Math.round(a/5)%2?c1:c2});
      }
    }
    for(let s=10;s<path.length-4;s+=26){const q=path.at(s),h=q.p[1]-1;if(!o.air)f.box(q.p[0],-6,q.p[2],2.4,h+6,2.4,{color:'#c9a6b8',look:'stone',yaw:Math.atan2(-q.t[0],-q.t[2])});}
  };
  lane(A,{gaps:[[0,16]]});lane(B,{gaps:[[B.length-6,99]]});lane(C,{gaps:[[0,8],[SL-6,SL+6,-1]]});lane(D);lane(E,{gaps:[[E.length-6,99]]});lane(F,{gaps:[[0,4]],air:true});
  k.settle();
  const at=(path,s,side=0,up=0)=>{const q=path.at(s);return add(add(q.p,q.r,side),q.u,up);};
  const face=(path,s)=>{const t=path.at(s).t;return Math.atan2(-t[0],-t[2]);};

  // ---- 坂の町の家なみ ---------------------------------------------------
  // Lots are pushed away from the bend until all corners clear the road.
  const lots=[],free=(x,z,yaw,w,d,own)=>{
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(const [a,b] of [[-1,-1],[0,-1],[1,-1],[-1,1],[0,1],[1,1],[-1,0],[1,0]]){
      const X=x+a*w/2*c+b*d/2*s,Z=z-a*w/2*s+b*d/2*c;
      for(const r of all)for(let i=0;i<r.n;i+=2)if(Math.hypot(r.p[i][0]-X,r.p[i][2]-Z)<W+.95)return false;
    }
    return !lots.some(l=>Math.hypot(l.x-x,l.z-z)<(l.r+Math.hypot(w,d)/2)*.86);
  };
  const lot=(path,s,side,w,d)=>{
    for(let gap=1;gap<9;gap+=.8){
      const q=path.at(s),o=side*(W+gap+d/2),l=Math.hypot(q.t[0],q.t[2]),r=[-q.t[2]/l,q.t[0]/l],x=q.p[0]+r[0]*o,z=q.p[2]+r[1]*o,yaw=Math.atan2(-r[0]*side,-r[1]*side);
      if(!free(x,z,yaw,w,d))continue;
      const a={x,z,y:q.p[1]-.12,yaw,w,d,r:Math.hypot(w,d)/2,s,side};lots.push(a);
      f.box(x,-8,z,w,a.y+8,d,{color:blend('#e8b196','#c98aa6',k.rand()),look:'stone',top:'#f4d3b0',yaw});return a;
    }
    return null;
  };
  const walls=['#ffe3c4','#ffd1b0','#fff0d6','#f9c6c0','#e9d3f2','#ffe9a8'],tiles=['#e2684f','#d9577a','#8d63c9','#e88a3c','#4f8fc9'];
  let roofLot=null,n=0;
  for(let s=26;s<A.length-26;s+=15.5)for(const side of [-1,1]){
    const a=lot(A,s,side,13.6,12.6);if(!a)continue;n++;
    const flat=n%4===2,h=[7.2,9.8,6.6,11.6,8.4][n%5];
    const back=1.7,X=a.x-Math.sin(a.yaw)*back,Z=a.z-Math.cos(a.yaw)*back;
    k.settle();
    if(flat&&!roofLot&&s>120)roofLot={...a,X,Z,h:9.8};
    townhouse(k,X,Z,a.yaw,{y:a.y,w:9.6+n%3,d:8,h:roofLot&&roofLot.s===a.s&&roofLot.side===side?9.8:h,wall:walls[n%6],tile:tiles[n%5],trim:['#ff8f6b','#ffcf6b','#7fb9e6','#e58fb0'][n%4],roof:flat?'flat':'gable',shop:n%3===0?['#ff6b6b','#46a8f0','#7ac943'][n%9/3|0]:null});
    k.settle();
    const F1=(u,v)=>[a.x+u*Math.cos(a.yaw)+v*Math.sin(a.yaw),a.z-u*Math.sin(a.yaw)+v*Math.cos(a.yaw)];
    if(n%2)k.prop('lamp',...F1(5.9,5.2),{y:a.y,yaw:a.yaw});
    if(n%3===1)k.prop('palm',...F1(-5.7,4.8),{y:a.y,scale:.8});else if(n%3===2)k.prop('planter',...F1(-5,5.2),{y:a.y,yaw:a.yaw});
  }
  for(const [s1,s2] of [[60,70],[150,160],[244,254]]){const p=at(A,s1,-W-.4,6.4),q=at(A,s2,W+.4,6.4);for(const e of [p,q])k.f.ghost(f=>f.rod([e[0],e[1]-7.4,e[2]],[e[0],e[1]+.3,e[2]],.11,{color:'#fff1dc',segs:7}));bunting(k,p,q,{sag:1});}

  // ---- スタート広場 -----------------------------------------------------
  f.lathe([[17,-76],[17,-.6],[16.4,0],[0,0]],{x:0,y:72.02,z:36,color:'#ffd9b5',look:'stone',segs:48,wrap:60});
  k.arch(0,16,0,{y:71.7,w:12.6,h:6.2,rise:2.2,color:'#fff1da',trim:'#ff6f61',extra:(f,h)=>f.ghost(f=>{for(let i=0;i<9;i++)for(let j=0;j<2;j++)f.box(-4+i,h-2.3+j*.62,.66,.98,.6,.16,{color:(i+j)%2?'#2f2c4f':'#ffffff',bevel:0});})});
  k.spawn={x:0,y:72.1,z:34,yaw:0};
  for(const a of [1.25,-1.25,2.1,-2.1,2.8,-2.8])k.prop('lamp',15*Math.sin(a),36+15*Math.cos(a),{y:72,yaw:a});
  k.fence(Array.from({length:19},(_,i)=>{const a=lerp(-2.42,2.42,i/18);return [16*Math.sin(a),36+16*Math.cos(a)];}),{color:'#fff1da',bar:'#ff8f6b'});
  stall(k,9.4,44,-2.5,{y:72,color:'#ff7a5c',goods:['#ffb52e','#ff5a4f','#ffe45c']});

  // ---- ループとレール ---------------------------------------------------
  const lead=3,L1=k.loop(8,38,-316,0,{r:10.5,shift:12,width:4.8,color:'#ff6f7f',edge:'#fff1cf'});
  const rails=[-4.2,0,4.2].map((o,i)=>k.rail([[20+o,41,-359],[20+o,41.6,-368],[14+o,39,-392],[2+o,35.5,-420],[0+o*1.05,37+[2.4,0,2.4][i],-448],[-10+o,34.5,-476],[-19+o*.8,31.4,-500],[-20+o*.8,30.6,-515]],{color:['#46d0ff','#ffcf33','#ff7fc0'][i],min:21,max:33,grab:2.15,oneway:true,posts:i===1?22:false}));

  // ---- 港のひろば -------------------------------------------------------
  const [px,py,pz]=PLAZA;
  f.lathe([[24,-34],[24,-.6],[23.3,0],[0,0]],{x:px,y:py,z:pz,color:'#ffdcb8',look:'stone',segs:56,wrap:84});
  f.lathe([[9.4,.02],[8.8,.03]],{x:px,y:py,z:pz,color:'#ff7e62',segs:44});
  k.settle();
  const rim=a=>[px+22.4*Math.sin(a),pz+22.4*Math.cos(a)];
  for(const [a,b] of [[.55,Math.PI-.55],[Math.PI+.55,TAU-1.85],[TAU-1.3,TAU-.5]])k.fence(Array.from({length:12},(_,i)=>rim(lerp(a,b,i/11))),{from:60,color:'#fff1da',bar:'#7fb9e6'});
  stall(k,px+14,pz+6,-2,{y:py,color:'#ffb52e',goods:['#ff8fb0','#fff0dc','#8fd8ff']});stall(k,px+15,pz-5,-1.4,{y:py,color:'#ff6b8f'});stall(k,px-13,pz+11,2.4,{y:py,color:'#46a8f0',goods:['#ffd94f','#ff8a4f','#8bdc4a']});
  // 観覧車: the cabins are real platforms
  const HZ=pz-27,HY=py+19,HR=15,ring=new Path(Array.from({length:40},(_,i)=>[px+HR*Math.sin(i*TAU/40),HY+HR*Math.cos(i*TAU/40),HZ]),{closed:true,step:1}),period=34;
  for(let i=0;i<8;i++)k.put('mover',px,HY,HZ,{w:3.2,h:.5,d:3.4,skin:'metal',path:ring,period,phase:i/8});
  k.decor.push({kind:'wheel',x:px,y:HY,z:HZ-2.3,size:HR,period});k.decor.push({kind:'wheel',x:px,y:HY,z:HZ+2.3,size:HR,period});
  for(const s of [-1,1])for(const z of [-3,3])f.rod([px+s*8,py-14,HZ+z],[px,HY,HZ+z],.42,{color:'#fff1da',segs:9,r2:.3});
  f.rod([px,HY,HZ-3.2],[px,HY,HZ+3.2],.55,{color:'#ff6fa0',segs:14});
  k.stairs(px,py,pz-20,0,{w:4,rise:2.6,run:4.4,color:'#fff0d8'});f.box(px,py+2.2,pz-24.9,6,.4,1.6,{color:'#ffcf6b',look:'plank'});f.box(px,py-6,pz-24.9,1.4,8.2,1.2,{color:'#c9a6b8',look:'stone'});
  // 展望デッキ
  f.lathe([[2.1,-40],[1.7,-2],[4.2,-.4],[4.2,0],[0,0]],{x:px+4.8,y:HY+HR+.4,z:HZ+8.2,color:'#fff0d8',look:'stone',segs:20,wrap:20});k.keep(px+4.8,HZ+8.2,4);
  f.ghost(f=>{for(let i=0;i<9;i++){const a=i*TAU/9;f.ball(px+4.8+4*Math.sin(a),HY+HR+.62,HZ+8.2+4*Math.cos(a),.24,{color:'#ff7e62',look:'glow',segs:8,rows:6});}});

  // ---- 灯台の島 ---------------------------------------------------------
  const [lx,ly,lz]=LIGHT;
  k.f.islet(lx,ly,lz,15,{color:'#a9cf5e',depth:16,rock:'#c98a7c',seed:4});
  k.settle();
  k.f.at({x:lx,y:ly-.2,z:lz},f=>{
    f.lathe([[4,0],[3.6,1],[3,1.2],[2.2,18.4],[5.3,19.6],[5.3,20.1],[0,20.1]],{color:'#fff3e0',segs:22});
    // Railing, open on the side the updraft comes from.
    for(let i=0;i<20;i++){const a=i*TAU/20;if(Math.cos(a-Math.PI/4)>.62)continue;f.box(5*Math.sin(a),20.05,5*Math.cos(a),1.62,.8,.22,{yaw:a,color:'#ff6f61'});}
    for(const y of [4,9,14])f.lathe([[3.02-(y-1.2)*.0449+.03,y],[3.02-(y+1.3)*.0449+.03,y+2.5]],{color:'#ff6f61',segs:22});
    f.at({y:20.1},f=>{f.lathe([[1.2,0],[1.2,1.9]],{color:'#ffe58a',look:'glow',segs:14});f.lathe([[1.7,1.9],[1.5,2.3],[0,3.4]],{color:'#ff6f61',segs:14});});
  });k.keep(lx,lz,4.6);
  {const p=at(C,SL,-W-.2),d=Math.hypot(lx-p[0],lz-p[2]),e=[lerp(lx,p[0],12.6/d),ly+.1,lerp(lz,p[2],12.6/d)];k.bridge(p,e,{w:4,sag:.2});k.lightBridge=[p,e];}
  k.put('wind',lx+4.9,ly,lz+4.9,{w:3.4,h:21.5,power:12});

  // ---- ２連ループと大ジャンプ -------------------------------------------
  k.loop(52,10,-402,-Math.PI/2,{r:10,shift:12,width:4.8,color:'#46c4f0',edge:'#fff1cf'});
  k.loop(92,10,-390,-Math.PI/2,{r:12,shift:-12,width:4.8,color:'#ffbf3a',edge:'#fff1cf'});
  const jump=at(E,E.length-3),sky=at(F,8);
  k.launch({p:jump,up:[0,1,0]},{p:sky,up:[0,1,0]},{id:'cannon',lift:26,speed:46,windup:.45,r:4.6,bend:[14,0,0]});
  skyIsle(k,176,58,-372,7,{seed:2});skyIsle(k,214,50,-318,9,{seed:9});skyIsle(k,120,40,-250,8,{seed:5});skyIsle(k,176,34,-176,10,{seed:7});

  // ---- ゴール広場 -------------------------------------------------------
  const [ex,ey,ez]=END;
  f.lathe([[20,-44],[20,-.6],[19.4,0],[0,0]],{x:ex,y:ey+.02,z:ez,color:'#ffe0bf',look:'stone',segs:52,wrap:72});
  f.lathe([[5.4,0],[5.4,.5],[5,.6],[0,.6]],{x:ex,y:ey,z:ez+4,color:'#fff3df',look:'stone',segs:32,wrap:24});
  k.settle();k.put('goal',ex,ey+.6,ez+4,{});
  k.tower(ex,ez+17,Math.PI,{y:ey-.3,r:2.8,h:19,wall:'#ffeed2',roof:'#ff6f61'});
  f.ghost(f=>f.at({x:ex,y:ey+15,z:ez+14.1,yaw:Math.PI},f=>{f.ball(0,0,0,1.9,{rz:.18,color:'#fffaf0',segs:24});f.ball(0,0,.1,1.6,{rz:.16,color:'#ffe9b0',look:'glow',segs:24});f.box(0,-.1,.26,.16,1.2,.08,{color:'#4a3560'});f.box(.35,-.08,.26,.85,.16,.08,{color:'#4a3560'});}));
  for(const a of [.8,-.8,1.6,-1.6,2.4,-2.4])k.prop(Math.abs(a)>2?'lamp':'palm',ex+17.4*Math.sin(a),ez+17.4*Math.cos(a),{y:ey,yaw:a});
  k.fence(Array.from({length:20},(_,i)=>{const a=lerp(-2.65,2.65,i/19);return [ex+18.8*Math.sin(a),ez+18.8*Math.cos(a)];}),{from:60,color:'#fff1da',bar:'#ff8f6b'});

  // ---- 加速、敵、コイン -------------------------------------------------
  const pad=(path,s,side=0)=>{const q=path.at(s),p=at(path,s,side,.03);k.put('boost',...p,{up:q.u,yaw:face(path,s),dirv:q.t,power:31,w:2.2});};
  pad(A,64);pad(A,150,-2);pad(A,232,2);pad(A,A.length-34);pad(B,6);pad(C,30);pad(C,84);pad(C,170);pad(C,236,2);pad(C,C.length-26);pad(D,10);pad(E,10);pad(E,34);pad(F,30);pad(F,96,-2);pad(F,160,2);pad(F,220);
  const gang=(path,s,offs)=>offs.forEach((o,i)=>{const p=at(path,s+i%2*2,o);k.put('enemy',...p,{r:.6,see:6,speed:2.4,up:[0,1,0],beaten:r=>{r.flags.ram=(r.flags.ram||0)+1;if(r.flags.ram===15)r.show('ram');}});});
  gang(A,98,[-2.6,0,2.6]);gang(A,186,[-3,-1]);gang(A,262,[0,2.6]);gang(C,60,[-2.6,0,2.6]);gang(C,150,[-1.4,1.4]);gang(C,216,[-3,0,3]);gang(F,58,[-2.6,0,2.6]);gang(F,130,[-2.6,2.6]);gang(F,192,[-3,0,3]);
  const line=(path,a,b,n,side)=>{for(let i=0;i<n;i++){const s=lerp(a,b,i/(n-1)),q=path.at(s),p=at(path,s,typeof side==='function'?side(i/(n-1)):side,.05);k.put('coin',...p,{up:q.u});}};
  line(A,40,60,6,0);line(A,72,92,6,u=>-3+6*u);line(A,112,140,8,3);line(A,156,180,7,-2.6);line(A,200,226,7,u=>3*Math.sin(u*4));line(A,286,314,7,0);
  line(C,36,54,5,0);line(C,70,92,6,2.6);line(C,100,116,5,-2);line(C,176,208,8,u=>-3*Math.cos(u*5));line(C,240,268,7,2);line(F,36,54,5,0);line(F,68,92,7,-2.4);line(F,100,126,7,u=>-2+4*u);line(F,140,158,5,2.4);line(F,166,188,6,0);line(F,204,218,5,-2);
  rails.forEach((r,i)=>{for(let s=14+i*3;s<r.path.length-10;s+=i===1?17:11){const q=r.path.at(s);k.put('coin',q.p[0],q.p[1]+.1,q.p[2],{air:true});}});
  for(let i=0;i<8;i++){const a=i*TAU/8;k.on('coin',px+9*Math.sin(a),pz+9*Math.cos(a),{from:40});}
  for(let i=0;i<8;i++){const a=i*TAU/8;k.on('coin',lx+8*Math.sin(a),lz+8*Math.cos(a),{from:20});}
  for(const h of [5,9,13,17])k.put('coin',lx+4.9,ly+h,lz+4.9,{air:true});

  // ---- しずく -----------------------------------------------------------
  const gem=(id,name,hint,p,o={})=>k.put('gem',p[0],p[1],p[2],{id,name,hint,...o});
  gem('hill','坂の町を かけおりろ','坂の町の おわり、ループの手前',at(A,A.length-14,0,.05),{grab:2.4});
  gem('roof','屋上の ひなたぼっこ','坂の町の とちゅう。バネのある ひらたい屋根を さがそう',[roofLot.X,roofLot.y+roofLot.h+.66,roofLot.Z]);
  {const q=rails[2].path.at(rails[2].path.length*.52);gem('rail','ピンクのレールの てっぺん','３本のレールは、よこに たおしてジャンプすると のりかえられる',[q.p[0],q.p[1]+.1,q.p[2]],{air:true});}
  gem('wheel','観覧車の てっぺん','港のひろば。観覧車に のって、いちばん上で 展望デッキへ',[px+4.8,HY+HR+.45,HZ+8.2]);
  gem('light','灯台の ひかり','海ぞいの大カーブ。内がわの橋をわたって、風で 上へ',[lx-3.1*Math.SQRT1_2,ly+19.95,lz-3.1*Math.SQRT1_2]);
  gem('loops','２連ループの ごほうび','２つの大ループを ぬけた先',at(E,E.length-16,0,.05),{grab:2.4});
  gem('ram','ぷんぷん けちらし 15','加速して ぶつかれば、敵を はじきとばせる。ぜんぶで15ひき！',[ex-6,ey+.1,ez-4],{hidden:true});
  gem('coins','星コイン100まい','コースの中で星コインを100まい集める',[ex+6,ey+.1,ez-4],{hidden:true});
  k.coinGoal=100;
  {const a=roofLot,u=5.4,v=5;k.put('spring',a.x+u*Math.cos(a.yaw)+v*Math.sin(a.yaw),a.y,a.z-u*Math.sin(a.yaw)+v*Math.cos(a.yaw),{power:26});k.roof=a;}

  // ---- 住人と看板 -------------------------------------------------------
  const npc=(id,name,x,z,yaw,look,talk,from)=>k.on('npc',x,z,{id,name,yaw,look,talk,from});
  const sign=(x,z,yaw,from,...talk)=>k.on('sign',x,z,{yaw,talk,from});
  npc('coach','コーチの ダッシュ',4.4,27,-2.4,{body:'#ff8f5a',hat:'band'},['夕焼けハイウェイへ ようこそ！ ここは 走るための コースだ。','スティックを たおしつづけると どんどん 加速する。オレンジの板は もっと 速い！','スピードにのったら、敵は そのまま はじきとばせるぞ。','しずくを３つ取って、ゴール広場の リングへ。タイムと コインで ランクが つくんだ！'],90);
  npc('fan','おうえんの ポム',-5.6,28,2.2,{body:'#ffd75e',hat:'ribbon'},['がんばれ〜！ S ランク、めざしてね！','ジャンプで レールを のりかえるのが かっこいいの！'],90);
  npc('oldie','さんぽの モク',10.4,38,-1.8,{body:'#c3a4f0',hat:'cap',beard:true},['わしも 若いころは この坂を 30秒で くだったもんじゃ。','いそがなくても、まちなみを ながめて歩くのも よいぞ。'],90);
  npc('captain','船長の マーレ',px+4,pz+13,-.6,{body:'#6fc3ea',hat:'captain'},['港のひろばへ ようこそ！ ここで ひとやすみしていきな。','観覧車の てっぺんには 展望デッキが あるんだぜ。のりばは 南の かいだんの上だ。','先へ すすむなら 西の道だ！'],50);
  npc('kid','アイスの ペコ',px+9.6,pz+4.6,-1.7,{body:'#ff9fc4',small:true,hat:'cap'},['アイスたべたら からだが ちょっと ふえた！'],50);
  npc('wheelman','観覧車の グルリ',px+5.4,pz-14.6,-.5,{body:'#8fe0c0',hat:'beanie'},['ゴンドラが 下にきたら とびのって！','てっぺんで 右ななめ前の デッキへ ジャンプ。あわてなくて だいじょうぶ、なんども まわるよ。'],50);
  npc('keeper','灯台もりの ヒカリ',lx-7,lz+5,1,{body:'#fff0a8',hat:'helmet'},['あら、寄り道する子は めずらしいわ。','灯台のよこの 風に のれば、上の バルコニーへ 行けるの。'],30);
  npc('judge','ゴールの フィーニ',ex-7,ez+.5,1.2,{body:'#a5e86a',hat:'crown'},r=>r.gems>=3?['おつかれさま！ しずくは じゅうぶん。リングを くぐって ゴールよ！']:['しずくが ３つ ひつようよ。','よこの むらさきの 輪に 入れば、スタートへ もどれるわ。'],60);
  k.on('portal',ex+9.6,ez+1,{id:'back',target:'home',from:60});k.on('portal',-10.5,42,{id:'home',target:'back',from:90,hidden:true});
  sign(-4.4,20.4,.3,90,'スタート！','まっすぐ → 坂の町\nうしろの広場で 作戦会議も できるよ。');
  sign(px-15.4,pz-4.4,1.6,50,'西 → 海ぞいの道・灯台');sign(px-4.2,pz-17.4,.3,50,'大観覧車 のりば','のったら てっぺんまで のんびり どうぞ。');
  k.put('checkpoint',5.4,38.02,-296,{});k.on('checkpoint',px+3,pz+3,{from:40});{const p=at(C,196,-4);k.put('checkpoint',...p,{});}{const p=at(F,14,-3.6);k.put('checkpoint',...p,{});}

  // The road itself steers the camera; it includes rails, loops and flight.
  k.guide=new Path([...[A,B].flatMap(p=>p.p.filter((_,i)=>i%6===0)),...rails[1].path.p.filter((_,i)=>i%10===0),[-20,28.4,-524],[-28,28,-536],...[C,D,E].flatMap(p=>p.p.filter((_,i)=>i%6===0)),[158,30,-388],[172,56,-372],...F.p.filter((_,i)=>i%6===0),[ex,ey,ez]],{step:1});
  k.roads={A,B,C,D,E,F};
  k.guides={ram:at(A,98),coins:at(A,40)};
  k.run=14.5;k.momentum=true;k.slope=.75;k.ram=17;k.leap=1.06;k.zoom=1.08;
  k.rank={time:120,coins:110};k.music='sunset';
  k.quest=r=>r.flags.ram&&r.flags.ram<15?'ぷんぷん けちらし　'+r.flags.ram+' / 15':'';
  k.shots=[{eye:[60,120,60],look:[20,50,-110]},{eye:[90,70,-250],look:[20,44,-330]},{eye:[60,60,-470],look:[-20,38,-540]},{eye:[-120,50,-360],look:[-60,16,-430]},{eye:[-26,90,10],look:[6,66,-60]},{eye:[2,77,49],look:[0,73,14]}];
  k.sky={dome:['#5a55c4','#ffc07a','#ff9a76'],fogColor:'#ffb98a',fog:.00165,sun:[-60,34,-58],glow:'#ffd9a0',hemi:['#ffe3cf','#c98fb0'],cloud:'#ffc9b5',cloudGlow:.4,light:'#ffc98f',power:2.4,fill:1.85,noSea:true,mid:[0,-240],span:1.35};
  k.paint={path:'#f0cfa0',rim:'#8fa84a',cliffA:'#e2a37c',cliffB:'#b8707a'};
  k.decor.push({kind:'sea',y:0,x:0,z:-240,r:1050,color:'#5b5fb4',glint:'#ffe0a6'});
  // Far skyline with lit windows.
  k.scenery=(view,scene,T)=>{
    const N=16,data=new Uint8Array(N*N*4),r=()=>k.rand();
    for(let i=0;i<N*N;i++){const x=i%N,y=i/N|0,on=x%2&&y%2&&r()<.55;data.set(on?[255,214,128,255]:[88,62,118,255],i*4);}
    const tex=new T.DataTexture(data,N,N);tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.NearestFilter;tex.needsUpdate=true;
    const g=new T.BoxGeometry(1,1,1);g.translate(0,.5,0);
    const im=new T.InstancedMesh(g,new T.MeshBasicMaterial({map:tex}),150),m=new T.Matrix4(),q=new T.Quaternion();
    for(let i=0;i<150;i++){const a=i/150*TAU+r()*.03,d=430+r()*170,h=26+r()*r()*130,w=16+r()*22;m.compose(new T.Vector3(Math.sin(a)*d,-4,-240+Math.cos(a)*d*1.05),q.setFromAxisAngle(new T.Vector3(0,1,0),a),new T.Vector3(w,h,w));im.setMatrixAt(i,m);}
    im.computeBoundingSphere();scene.add(im);
  };
  return k.finish();
}
