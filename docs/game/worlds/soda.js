// 02 ソーダ大雪山. The run starts at the summit lodge. A 400 m halfpipe winds
// down the face of the mountain to a snowy village and its frozen lake.
import {Kit,Path,FLOOR,TAU,clamp,lerp,smooth,fbm,noise,blend,add} from '../realm/kit.js?v=5';
import {altar,stall,bunting,pillar} from '../realm/pieces.js?v=5';

const S=[0,-88],TOP=84,V=[4,90],LAKE=[-58,80],IGLOO=[66,84],SPA=[86,-22],VY=5.5;
const edge=a=>133+5*Math.sin(2*a+.6)+4*Math.sin(3*a+2)+4*Math.sin(5*a);
const cone=(x,z)=>{const d=Math.hypot((x-S[0])/1.25,z-S[1]);return d<16?TOP:TOP-(d-16)*.66;};

export function build(){
  const k=new Kit({id:'soda',name:'ソーダ大雪山',en:'SODA SNOW MOUNTAIN',theme:'candy',need:5,seed:23,abyss:-34});
  // ---- 大すべり台の線形 ------------------------------------------------
  // The plan is drawn by hand; the height follows the mountain within limits.
  const plan=new Path([[2,-76],[4,-68],[18,-58],[44,-50],[64,-34],[58,-14],[28,-6],[-8,-10],[-42,-6],[-62,12],[-52,32],[-22,36],[12,28],[36,29],[48,40],[38,53],[20,55],[7,58.5],[4,67]].map(([x,z])=>[x,0,z]),{step:2});
  const want=plan.p.map((p,i)=>{let s=0,n=0;for(let j=-9;j<=9;j++){const q=plan.p[clamp(i+j,0,plan.n-1)];s+=Math.max(VY,cone(q[0],q[2]));n++;}return s/n;});
  const drop=[TOP+.1];for(let i=1;i<plan.n;i++)drop.push(clamp(want[i],drop[i-1]-.36*plan.step,drop[i-1]-.115*plan.step));
  const low=drop.at(-1),fit=drop.map((y,i)=>i<4?TOP+.1:TOP-(TOP-y)*(TOP-VY-.3)/(TOP-low));
  const slide=k.slide=new Path(plan.p.map((p,i)=>{
    // Bank into the bends, from the turn over a few metres.
    const a=plan.t[clamp(i-4,0,plan.n-1)],b=plan.t[clamp(i+4,0,plan.n-1)],turn=a[2]*b[0]-a[0]*b[2],e=smooth(4,12,i)*smooth(plan.n-3,plan.n-12,i);
    return [p[0],fit[i],p[2],clamp(turn*.62,-.42,.42)*e];
  }).filter((_,i)=>i%2===0||i===plan.n-1),{step:1});
  const bowl=s=>{const a=Math.min(6.2,Math.abs(s));return 6.6-Math.sqrt(6.6*6.6-a*a);};
  const roads=[
    [new Path([[4,5.8,67],[4,5.6,72],[4,5.5,78]],{step:1}),2.6],
    [new Path([[-10,5.5,88],[-22,5.4,85],[-32,5,82]],{step:1}),2.2],
    [new Path([[18,5.5,90],[34,5.8,88],[52,6.2,85]],{step:1}),2.2],
    [new Path([[4,5.5,104],[2,5.6,110],[0,5.8,116]],{step:1}),2.4],
    [new Path([[-66,5.6,58],[-76,6,46],[-84,6.2,30],[-90,6.4,12],[-96,6.6,-6]],{step:1}),2.6],
    [new Path([[-14,5.5,78],[-34,5.6,64],[-52,5.6,56],[-66,5.6,58]],{step:1}),2]
  ];
  const near=(list,x,z)=>{let best=Infinity,at=null;for(const [p,w] of list)for(const q of p.p){const d=Math.hypot(q[0]-x,q[2]-z)-w;if(d<best){best=d;at=q;}}return [best,at];};
  const gorge=roads[4][0],track=slide.p.map((p,i)=>({p,t:slide.t[i],u:slide.u[i]}));
  const memo=new Map(),line=(x,z)=>{
    const id=Math.round(x*50)*100003+Math.round(z*50);let v=memo.get(id);if(v)return v;
    let d=Infinity,s=null;for(const q of track){const e=(q.p[0]-x)**2+(q.p[2]-z)**2;if(e<d){d=e;s=q;}}
    const l=Math.hypot(s.t[0],s.t[2]),r=[-s.t[2]/l,s.t[0]/l],side=(x-s.p[0])*r[0]+(z-s.p[2])*r[1];
    const rr=[s.t[1]*s.u[2]-s.t[2]*s.u[1],s.t[2]*s.u[0]-s.t[0]*s.u[2],s.t[0]*s.u[1]-s.t[1]*s.u[0]];
    const [rd,rp]=near(roads,x,z),wall=smooth(9,17,track.indexOf(s)*slide.step);
    v={d:Math.sqrt(d),side,y:s.p[1]+side*rr[1]/Math.max(.5,Math.hypot(rr[0],rr[2])),rd,ry:rp[1],wall,end:s===track[0]||s===track.at(-1)};memo.set(id,v);return v;
  };
  const height=(x,z)=>{
    let h=Math.max(cone(x,z)+(fbm(x*.045+3,z*.045)-.5)*9*smooth(16,34,Math.hypot((x-S[0])/1.25,z-S[1])),VY-.4+fbm(x*.03,z*.03)*3.2);
    const flat=(c,r0,r1,y)=>{h=lerp(y,h,smooth(r0,r1,Math.hypot(x-c[0],z-c[1])));};
    flat(S,17,24,TOP);
    flat(SPA,12.5,19,27);
    flat([-6,12],7,15,32);flat([-97,-23],6,12,20);
    let g=Infinity;for(const q of gorge.p){const d=Math.hypot(q[0]-x,q[2]-z);if(d<g)g=d;}
    if(z<50)h=lerp(6.2,h,smooth(7+1.6*noise(x*.2,z*.2),11.5,g));
    const l=line(x,z);
    if(!l.end||l.d<6){const inner=l.y+(bowl(l.side)-1)*l.wall,rim=l.y+(bowl(5.6)-.12)*l.wall;h=lerp(l.d<5.3?inner:rim,h,smooth(6.8,15,l.d));}
    flat(V,30,42,VY);flat(IGLOO,15,24,6.2);
    const lake=Math.hypot(x-LAKE[0],(z-LAKE[1])*1.1);h=lerp(3.2,h,smooth(20.5,27,lake));
    if(l.rd<9)h=lerp(l.ry,h,smooth(.2,7,l.rd));
    if(l.d<5.3&&!l.end)h=Math.min(h,l.y+(bowl(l.side)-1)*l.wall);
    if(Math.hypot(x-S[0],z-S[1])<13)h=Math.min(h,TOP);
    const spa=Math.hypot(x-SPA[0],z-SPA[1]);if(spa<6)h=lerp(25.2,h,smooth(3.4,5.4,spa));
    return h;
  };
  k.terrain({size:144,step:1.7,edge,height,depth:62,lip:'#e4f4ff',rock:'#9fb1d8',
    path:(x,z)=>clamp(Math.max(.5-line(x,z).rd*.25,.5+(17-Math.hypot(x-V[0],z-V[1]))*.25,.5+(12.5-Math.hypot(x-S[0],z-S[1]))*.25),0,1),
    color:(x,z,y)=>{let c=blend('#ffffff','#dbeeff',fbm(x*.03,z*.03));return blend(c,'#ffeaf6',smooth(30,80,y)*.65);}});
  k.settle();
  const gy=VY;

  // ---- 大すべり台 -------------------------------------------------------
  const half=Array.from({length:15},(_,i)=>{const s=lerp(-5.6,5.6,i/14);return [s,bowl(s)];});
  const a0=8,a1=slide.length-3;
  k.f.sweep(slide,half,{smooth:true,from:a0,to:a1,step:1.6,look:'slick',floor:FLOOR.slide,color:(u,v)=>{const c=blend('#7fdcff','#d9f7ff',Math.abs(u-.5)*1.7);return blend(c,'#ffb7da',Math.max(0,Math.sin(v*slide.length*.105))**8*.75);}});
  for(const s of [-1,1]){
    k.f.sweep(slide,[[s*5.6-.34,bowl(5.6)-.5],[s*5.6-.34,bowl(5.6)+.24],[s*5.6+.34,bowl(5.6)+.24],[s*5.6+.34,bowl(5.6)-1.4]],{from:a0,to:a1,step:3.2,color:'#ffffff'});
    k.f.ghost(f=>{for(let q=a0;q<a1-3;q+=6.4)f.sweep(slide,[[s*5.6-.36,bowl(5.6)-.4],[s*5.6-.36,bowl(5.6)+.27],[s*5.6+.36,bowl(5.6)+.27],[s*5.6+.36,bowl(5.6)-.6]],{from:q,to:q+3.2,step:1.6,color:'#ff6f9f'});});
  }
  const on=(s,side,up=0)=>{const q=slide.at(s);return add(add(q.p,q.r,side),q.u,bowl(side)+up);};
  // Gates over the run, every one a different colour.
  [60,150,235,320].forEach((s,i)=>{const q=slide.at(s);k.f.ghost(f=>f.at({x:q.p[0],y:q.p[1],z:q.p[2],yaw:Math.atan2(-q.t[0],-q.t[2])},f=>{
    const c=['#ff7fb0','#ffd23f','#61d9ff','#8fe26a'][i],pts=Array.from({length:15},(_,j)=>{const a=Math.PI*j/14;return [-6.4*Math.cos(a),1.2+5.4*Math.sin(a),0];});
    f.sweep(new Path(pts,{step:.5}),Array.from({length:9},(_,j)=>[.34*Math.sin(j*TAU/8),.34*Math.cos(j*TAU/8)]),{smooth:true,step:.8,color:(u,v)=>Math.floor(v*18)%2?'#ffffff':c});
    for(const e of [-1,1])f.rod([e*6.4,-4,0],[e*6.4,1.3,0],.34,{color:c,segs:10});
  }));});
  for(const [s,side] of [[96,0],[188,.8],[262,-.8],[345,0]]){const q=slide.at(s),p=on(s,side,.04);k.put('boost',p[0],p[1],p[2],{up:q.u,yaw:Math.atan2(-q.t[0],-q.t[2]),dirv:q.t,power:29,w:2.1});}

  // ---- 山頂ロッジ -------------------------------------------------------
  const ty=TOP;
  const logs={wall:'#c98a57',roof:'#fafdff',trim:'#ff7f8f',door:'#5ba4e6'};
  k.f.lathe([[13.6,-1],[13.6,.08],[13.2,.14],[0,.14]],{x:S[0],y:ty,z:S[1],color:'#ffe7d2',look:'plank',segs:44,wrap:40});
  k.house(S[0],S[1]-8.4,0,{...logs,y:ty,w:10,d:6.2,h:4.2,pitch:1.35});
  k.house(S[0]-9.6,S[1]-1.5,Math.PI/2,{...logs,y:ty,w:5.4,d:4.6,trim:'#6fcf9a',door:'#ff9f5a'});
  for(const a of [-2.35,2.35,-.62,.62])k.prop('lamp',S[0]+12*Math.sin(a),S[1]+12*Math.cos(a),{yaw:a});
  k.fence([[S[0]+12.6,S[1]-2],[S[0]+11.4,S[1]+5.6]],{color:'#ffffff',bar:'#ff8fa8'});k.fence([[S[0]-11.2,S[1]+5.8],[S[0]-6.4,S[1]+11]],{color:'#ffffff',bar:'#ff8fa8'});
  k.arch(2.4,-73.4,-.1,{w:9.4,h:4.6,rise:1.6,color:'#ffffff',trim:'#ff7fa5',extra:(f,h)=>f.ghost(f=>{f.box(0,h-1.9,.72,5,1.3,.22,{color:'#4aa9ee',bevel:.1});for(let i=0;i<3;i++)f.ball((i-1)*1.3,h-1.25,.88,.34,{rz:.1,color:'#ffffff'});})});
  k.spawn={x:0,y:ty+.2,z:S[1]+1,yaw:Math.PI};

  // ---- 雪どけ村 ---------------------------------------------------------
  const ring=(a,r)=>[V[0]+r*Math.sin(a),V[1]+r*Math.cos(a)];
  k.f.lathe([[13.4,-.5],[13.4,.1],[13,.16],[0,.16]],{x:V[0],y:gy,z:V[1],color:'#ffe9d8',look:'stone',segs:44,wrap:56});
  k.f.lathe([[7.4,.17],[6.9,.18]],{x:V[0],y:gy,z:V[1],color:'#ff8fb0',segs:44});
  // 大ツリー
  k.keep(...V,4);
  k.f.at({x:V[0],y:gy+.1,z:V[1]},f=>{
    f.lathe([[.62,0],[.5,2]],{color:'#8d5b3c',segs:10});f.lathe([[2.1,0],[2.1,.55],[1.8,.62],[0,.62]],{color:'#ffffff',segs:22});
    for(let i=0;i<4;i++){const y=1.6+i*2,r=3.5-i*.78;f.lathe([[r*.35,y-.02],[r,y-.35],[r*.98,y],[r*.4,y+2],[.05,y+2.7]],{color:blend('#2e9f6b','#59cf8b',i/3),smooth:true,segs:18,solid:i<2});f.ghost(f=>{f.lathe([[r*.99,y-.28],[r*1.02,y-.05],[r*.82,y+.55]],{color:'#ffffff',smooth:true,segs:18});for(let j=0;j<8;j++){const a=j*TAU/8+i*.4;f.ball(Math.sin(a)*r*.8,y+.42,Math.cos(a)*r*.8,.2,{color:['#ff5f74','#ffd23c','#46cdf5','#b98cff'][(i+j)%4],look:'glow',segs:8,rows:6});}});}
    f.ghost(f=>{for(const s of [1,-1])f.grid(10,1,(u,v)=>{const a=Math.round(u*10)*TAU/10,r=Math.round(u*10)%2?.42:.95;return v?[0,11,s*.32]:[Math.sin(a)*r,11+Math.cos(a)*r,0];},{color:'#ffd93d',look:'glow',flip:s>0});});
  });
  const homes=[[.5,'#ff7f8f'],[1.12,'#5ba4e6'],[2.05,'#ffb13b'],[2.62,'#7fcf6a'],[-.5,'#b48cf2'],[-1.02,'#ff9a5c'],[-2.05,'#4fc3c9'],[-2.6,'#ff7fae']];
  homes.forEach(([a,c],i)=>{const [x,z]=ring(a,22.6);if(i%2)k.capHouse(x,z,a+Math.PI,{cap:'#fbfdff',dots:false,wall:blend('#fff4da',c,.16),door:c});else k.house(x,z,a+Math.PI,{...logs,trim:c,w:6.4,d:5.4});});
  for(const a of [.27,-.27,.82,-.76,1.42,-1.36,1.78,-1.78,2.33,-2.33,2.88,-2.88])k.prop(Math.abs(a)>1.2&&Math.abs(a)<2?'lamp':'cane',...ring(a,15.4),{yaw:a+Math.PI/2});
  stall(k,...ring(.98,11.6),.98+Math.PI,{color:'#ff7f9f',goods:['#fff0dc','#ffb0c8','#b98058']});
  stall(k,...ring(-2.2,11.6),-2.2+Math.PI,{color:'#5cc0f0',goods:['#ff8a4f','#ffd94f','#ff5f5f']});
  for(const [a,b] of [[.82,1.42],[-.76,-1.36],[1.78,2.33],[-1.78,-2.33]]){const p=ring(a,15.4),q=ring(b,15.4);bunting(k,[p[0],gy+3.3,p[1]],[q[0],gy+3.3,q[1]],{sag:.8});}
  altar(k,0,120,{dir:Math.PI,tones:['#7ff0ff','#a6c8ff','#d4a8ff','#ffa8e0','#ffc7a8','#b6ffd9'],gem:true,base:'#c9dcf6',floor:'#f4faff',stair:'#e8f3ff'});

  // ---- 凍った湖 ---------------------------------------------------------
  k.f.lathe([[23.4,-.6],[23.4,0],[0,0]],{x:LAKE[0],y:4.5,z:LAKE[1],color:'#bfeaff',look:'slick',segs:48,wrap:60,floor:FLOOR.ice});
  k.f.ghost(f=>{f.lathe([[1.25,.03],[0,.03]],{x:LAKE[0]+9,y:4.5,z:LAKE[1]+11,color:'#2f7fd0',segs:18});f.lathe([[1.6,.0],[1.5,.16],[1.2,.05]],{x:LAKE[0]+9,y:4.5,z:LAKE[1]+11,color:'#ffffff',segs:18});});
  const king=k.put('king',LAKE[0]-2,4.52,LAKE[1]-2,{id:'king-foe',name:'つるつるキング',size:2.1,hp:3,max:3,state:'sleep',arena:15,wait:0,face:[1,0,0],
    intro:['つるつるつるーっ！ この湖は ぜーんぶ おれのスケートリンクだ！','すべって ころんで 泣いても しらないぜ！'],fallen:r=>{r.flags.king=true;r.show('king');}});

  // ---- 氷の家と的 -------------------------------------------------------
  const iy=6.2;
  k.keep(IGLOO[0],IGLOO[1],6);
  k.f.at({x:IGLOO[0],y:iy-.1,z:IGLOO[1],yaw:-Math.PI/2},f=>{
    const R=5;
    f.grid(20,6,(u,v)=>{const a=lerp(.36,TAU-.36,u),b=v*Math.PI/2;return [R*Math.cos(b)*Math.sin(a),R*Math.sin(b),R*Math.cos(b)*Math.cos(a)];},{color:'#e3f5ff',look:'stone',uv:(u,v)=>[u*24,v*7.6]});
    f.grid(20,6,(u,v)=>{const a=lerp(.36,TAU-.36,u),b=v*Math.PI/2;return [(R-.5)*Math.cos(b)*Math.sin(a),(R-.5)*Math.sin(b),(R-.5)*Math.cos(b)*Math.cos(a)];},{color:'#a9dcf7',look:'stone',flip:true,uv:(u,v)=>[u*24,v*7.6]});
    f.grid(6,5,(u,v)=>{const a=lerp(-.37,.37,u),b=lerp(.52,Math.PI/2,v);return [R*Math.cos(b)*Math.sin(a),R*Math.sin(b),R*Math.cos(b)*Math.cos(a)];},{color:'#e3f5ff',look:'stone',uv:(u,v)=>[u*3,v*5]});
    for(const s of [-1,1])f.box(s*1.75,0,5.1,.6,2.7,2.6,{color:'#d3eefe',look:'stone'});f.box(0,2.65,5.1,4.3,.6,2.7,{color:'#f4fbff',look:'stone',bevel:.2});
    f.lathe([[1.1,0],[.95,.35],[0,.35]],{color:'#bfe6ff',segs:16});
  });
  k.put('gate',IGLOO[0]-6.1,iy+2.6,IGLOO[1],{w:2.9,h:2.6,d:.4,yaw:Math.PI/2,channel:'igloo'});
  for(const [x,z,h] of [[-10,-11,0],[-14,9,0],[4,-13,2.4],[7,12,2.4],[-2,15,0]]){
    const X=IGLOO[0]+x,Z=IGLOO[1]+z;if(h)k.f.lathe([[1.2,-.6],[1.05,h],[0,h]],{x:X,y:iy,z:Z,color:'#cfeaff',look:'stone',segs:12});
    k.put('switch',X,iy+h,Z,{channel:'igloo'});
  }

  // ---- ひみつの温泉 -----------------------------------------------------
  k.water({y:26.6,x:SPA[0],z:SPA[1],r:7,color:'#7de9d8',deep:'#3fc4b8',inside:(x,z)=>Math.hypot(x-SPA[0],z-SPA[1])<6});
  for(let i=0;i<16;i++){const a=i*TAU/16+.1;if(Math.abs(a-4.7)<.3)continue;k.prop('rock',SPA[0]+5.8*Math.sin(a),SPA[1]+5.8*Math.cos(a),{scale:.95,yaw:a*3,color:'#a7a3bb'});}
  k.f.at({x:SPA[0]+1,y:27,z:SPA[1]-9.4},f=>{f.box(0,-.6,0,7,.8,3.4,{color:'#d99b62',look:'plank'});for(const s of [-1,1])for(const d of [-1.3,1.3])f.rod([s*3,0,d],[s*3,2.7,d],.13,{color:'#a5663c',segs:7});f.sweep(new Path([[-4,2.7,0],[4,2.7,0]],{step:1}),[[-2.4,-.15,'#ff8f8f'],[-2.4,0,'#ff6f7f','tile'],[0,1.2,'#ff6f7f','tile'],[2.4,0,'#ff8f8f'],[2.4,-.15,'#a5663c'],[0,1,'#a5663c'],[-2.4,-.15]],{step:4,caps:true,capColor:'#a5663c'});});
  k.decor.push({kind:'steam',x:SPA[0],y:26.6,z:SPA[1],r:4.6});

  // ---- クリスタル渓谷 ---------------------------------------------------
  const falls=gorge.at(gorge.length).p,fz=falls[2]-7;
  const topY=k.ground(-99,-22);
  k.f.grid(10,8,(u,v)=>[lerp(-103,-91,u),lerp(5.4,Math.min(topY,24)+.2,v),fz-1.2-1.6*v+.8*noise(u*6,v*7)],{color:(u,v,p)=>blend('#aee6ff','#ffffff',noise(p[0]*1.4,p[1]*.18)),look:'slick',uv:(u,v)=>[u*12,v*18]});
  const steps=[[-93,1.6,4],[-98,3.5,1],[-93.5,5.5,-2],[-98.6,7.5,-4],[-94.4,9.5,-5.4],[-98.6,11.5,-6.4]];
  steps.forEach(([x,h,z],i)=>k.put('mover',x,6.4+h,falls[2]+z,{w:3,h:.7,d:3,skin:'ice',dx:i%2?2.4:0,dy:i%2?0:.7,period:4.4+i*.3,phase:i*.17}));
  for(let i=0;i<30;i++){const s=8+i*(gorge.length-12)/30,q=gorge.at(s),side=(i%2?1:-1)*(6.6+k.rand()*2);const x=q.p[0]+q.r[0]*side,z=q.p[2]+q.r[2]*side;k.prop('crystal',x,z,{scale:1+k.rand()*1.5,color:['#8fe9ff','#c9a8ff','#ffb0e0','#a8ffe6'][i%4],sink:.2});}

  // ---- となりの とんがり岩 ----------------------------------------------
  const PK=[100,-78],pb=k.ground(...PK)-4;
  k.keep(...PK,7);
  k.f.lathe([[7,0],[5.6,8],[4.4,18],[3.8,28],[4.4,72.4-pb],[4.1,73.2-pb],[0,73.3-pb]],{x:PK[0],y:pb,z:PK[1],color:(u,v,p)=>p[1]>71.5?'#ffffff':blend('#8ea3cf','#c3d2ef',noise(u*7,p[1]*.2)),look:'plain',segs:20,wobble:(a,h)=>1+.2*(noise(Math.cos(a)*2+4,Math.sin(a)*2+h*.12)-.5)});
  k.rail([[11.5,84.55,-84],[18,85.4,-84],[34,83,-86],[56,78.4,-88],[78,76,-85],[93,75,-80],[96.8,74.4,-79]],{color:'#ff9ac2',min:12});

  // ---- ゴンドラ ---------------------------------------------------------
  const G=[34,72],gb=k.ground(...G),GT=[13.4,-92];
  const cable=new Path([[G[0],gb+.5,G[1]],[G[0]+1,gb+7,G[1]-9],[31,45,10],[22,76,-52],[15.6,88.4,-84],[GT[0],ty+1,GT[1]]],{step:1});
  k.f.lathe([[3.4,-.6],[3.4,.34],[3.1,.42],[0,.42]],{x:G[0],y:gb,z:G[1],color:'#ffe2c4',look:'plank',segs:24,wrap:18});
  k.launch({p:[G[0],gb+.4,G[1]]},null,{path:cable,kind:'lift',id:'gondola',speed:17,windup:.35,r:1.3});
  k.f.ghost(f=>{
    for(const d of [-.32,.32]){const pts=[];for(let s=3;s<cable.length-2;s+=4){const q=cable.at(s).p;pts.push([q[0]+d,q[1]+4.05,q[2]]);}for(let i=0;i<pts.length-1;i++)f.rod(pts[i],pts[i+1],.045,{color:'#51608f',segs:4,caps:false});}
  });
  for(const s of [12,58,104,150]){const q=cable.at(Math.min(s,cable.length-8)).p,x=q[0]+2.4,g=k.ground(x,q[2]);k.keep(x,q[2],1.4);k.f.lathe([[.5,-.6],[.3,q[1]+4.6-g]],{x,y:g,z:q[2],color:'#ff8fa5',segs:9});k.f.ghost(f=>f.box(x-1.2,q[1]+4.25,q[2],3.2,.35,.4,{color:'#ffffff'}));}

  // ---- しずく -----------------------------------------------------------
  const gem=(id,name,hint,x,y,z,o={})=>k.put('gem',x,y,z,{id,name,hint,...o}),E=slide.at(slide.length).p;
  gem('flake','雪のけっしょう あつめ','大すべり台の上にならぶ 雪のけっしょうを８つ集めよう。すべり直しても OK',E[0]-3,k.ground(E[0]-3,E[2]+3)+.1,E[2]+3,{hidden:true});
  gem('race','ペンペンと すべり台競走','山頂の すべり台の入口で、ペンギンのペンペンに勝とう',8.5,gy+.2,77.5,{hidden:true});
  gem('king','つるつるキング','凍った湖の ぬしを たおそう。目をまわしたら チャンス！',LAKE[0],4.6,LAKE[1]+4,{hidden:true});
  gem('baby','まいごの こペンギン','山頂にいる こペンギンを、湖のほとりの ママのところへ つれていこう',-30,k.ground(-30,86)+.1,86,{hidden:true});
  gem('snowman','ゆきだるまの おめかし','村の ゆきだるまの 落としもの ４つを さがそう',ring(2.35,8)[0],gy+.3,ring(2.35,8)[1],{hidden:true});
  gem('gorge','クリスタル渓谷の 氷の滝','西の谷の いちばん奥。うごく氷を のぼって 滝の上へ',-97,k.ground(-97,-22)+.1,-22);
  gem('spa','ひみつの温泉','山の東がわ。すべり台の さいしょの大カーブから とびおりると……',SPA[0]+1,27.3,SPA[1]-9.4);
  gem('peak','となりの とんがり岩','山頂の ピンクのレールに のって、東の岩へ',PK[0],73.3,PK[1]);
  gem('igloo','氷の家の たからもの','村の東、５つの赤い的を ぜんぶ撃つと とびらが ひらく',IGLOO[0],iy+.4,IGLOO[1]);
  gem('coins','星コイン100まい','コースの中で星コインを100まい集める',ring(-.4,8)[0],gy+.4,ring(-.4,8)[1],{hidden:true});
  k.coinGoal=100;
  k.sets.flake={label:'雪のけっしょう',done:r=>r.show('flake')};
  k.sets.part={label:'ゆきだるまの 落としもの',done:r=>{r.flags.parts=true;r.note('ぜんぶ そろった！ 村の ゆきだるまへ');}};
  [70,104,126,168,212,256,300,344].forEach((s,i)=>{const p=on(s,[-3.6,-2.5,-2.4,-1.8,2.6,1,2,-2.6][i],.15);k.put('piece',...p,{set:'flake',look:'flake',grab:2.6,size:1.8});});
  const part=(look,x,z,o={})=>k.on('piece',x,z,{set:'part',look,...o});
  part('carrot',SPA[0]-6.8,SPA[1]+4);part('mitten',-86,22);part('muffler',-6,12);
  k.put('piece',ring(.5,22.6)[0],gy+6.7,ring(.5,22.6)[1],{set:'part',look:'bucket'});
  k.on('spring',...ring(.81,19.4),{power:20.5,from:gy+2});

  // ---- 住人と看板 -------------------------------------------------------
  const npc=(id,name,x,z,yaw,look,talk,o={})=>k.on('npc',x,z,{id,name,yaw,look,talk,...o});
  const sign=(x,z,yaw,...talk)=>k.on('sign',x,z,{yaw,talk});
  const pen=(body,o={})=>({kind:'penguin',body,...o});
  npc('host','ロッジの ポラ',4.6,-86,-2.2,{body:'#ffb0c8',hat:'beanie'},r=>r.gems>=5
    ?['しずくが ５つ！ 村の南の「オーロラの祭壇」が ひらいているわ。','ゴールしても、また いつでも あそびに来てね。']
    :['ようこそ、ソーダ大雪山へ！ ここが いちばん てっぺんよ。','正面の アーチから 大すべり台に のれば、ふもとの村まで ひとすべり！','しずくを５つ集めて、村の南の祭壇へ行ってね。','上に もどりたくなったら、村のはずれの ゴンドラが べんりよ。']);
  npc('racer','ペンペン',7,-76.6,-2.6,pen('#3d62b8',{scarf:'#ff5a5a'}),r=>{
    if(r.index.get('race').got||r.flags.race)return ['きみの すべり、しびれたぜ！','ジャンプより、カーブの内がわを ねらうのが コツさ。'];
    return ['ペペッ！ おれは 雪山さいそくの ペンペン！',{t:'ふもとまで すべり台で 勝負するか？',ask:['する！','またこんど'],pick:i=>{
      if(i)return ['ペペ……。いつでも まってるぜ。'];
      r.afterTalk=()=>r.startRace(r.index.get('racer'),{path:slide,speed:18.4,goal:[E[0],E[1],E[2],7],prize:'race',label:'ふもとまで',win:['ペペーッ！？ お、おれが 負けた！？','やくそくだ。しずくは きみのものさ！'],lose:['ペッペッペ！ まだまだ だな！ 加速パネルを つかってみな。']});
      return ['オレンジの 加速パネルを のがすなよ！'];
    }}];
  });
  const follow=r=>r.flags.baby&&!r.flags.babyHome;
  npc('chick','こペンギン チビ',-5.4,-79.4,2.6,pen('#8fa9c9',{small:true}),r=>{
    if(r.flags.babyHome||r.index.get('baby').got)return ['ピィ！ ママと いっしょ！'];
    r.flags.baby=true;return ['ピィ……。ママと はぐれちゃった。','ママは ふもとの 湖のそばに いるはずなの。ついていっても いい？'];
  });
  npc('mother','ママペンギン',-31.6,88.4,1.2,pen('#3a4f86',{big:1.2,scarf:'#ff9fc0'}),r=>{
    if(r.flags.babyHome||r.index.get('baby').got)return ['チビったら、すべり台が 気に入ったみたい。またのせてあげてね。'];
    const b=r.index.get('chick'),d=Math.hypot(b.x-r.p.x,b.z-r.p.z);
    if(follow(r)&&d<14){r.flags.babyHome=true;return {pages:['チビ！ ああ、よかった……！','つれてきてくれて ありがとう。これを うけとって！'],then:()=>r.show('baby')};}
    return ['うちの チビを 見ませんでしたか？','山頂の ロッジで はぐれてしまって……。ゴンドラは こわくて のれないんです。'];
  });
  const bare=npc('snow1','ゆきだるま',...ring(2.75,9.4),2.75+Math.PI,{kind:'snowman',big:1.3},r=>{
    if(!r.flags.parts)return ['やあ……。大風で ぼくの おめかしが とんでっちゃった。','バケツの ぼうし、にんじんの鼻、赤いマフラー、赤い手ぶくろ。',r.sets.part.n?'いま '+r.sets.part.n+' こ 見つけて くれたんだね！':'屋根の上、温泉、すべり台の内がわの雪原、それと 西の谷かな……。'];
    return {pages:['わあ、ぜんぶ ある！ さっそく つけてみるね……。'],then:()=>{r.index.get('snow1').alive=false;r.index.get('snow2').alive=true;r.emit('burst',r.index.get('snow2'));r.show('snowman');}};
  });
  k.put('npc',bare.x,bare.y,bare.z,{id:'snow2',name:'ゆきだるま',yaw:bare.yaw,hidden:true,look:{kind:'snowman',big:1.3,done:true},talk:['どう？ にあうかな。冬じゅう ここに 立っていたい気分だよ！']});
  npc('pilot','ゴンドラの ロープ',38.6,71.4,-1.4,{body:'#ffd166',hat:'captain'},['ゴンドラに のるかい？ 台の上に 立てば 山頂まで ごあんなーい！','とちゅうの ながめは 最高だよ。']);
  npc('spaman','湯もりの ユゲ',SPA[0]-2.2,SPA[1]-8.6,-.5,{body:'#c9b6f2',beard:true,hat:'band'},['おや、よく ここを 見つけたねえ。','つかっていきなさい。温泉は からだが みるみる もどるよ。','帰りは 雪の斜面を おりれば 村さ。'],{from:29});
  npc('angler','こおりづりの ウロ',LAKE[0]+11.4,LAKE[1]+11.6,-1.7,{body:'#6fc3ea',hat:'bucket',rod:true},['しーっ……。氷の下に おおものが いるんだ。','湖のまんなかには つるつるキングが ねているよ。氷の上は とまりにくいから 早めに ブレーキ！']);
  npc('guide','谷の ガイド リリ',-62,55,.6,{body:'#a6ecd0',hat:'beanie',hatColor:'#7f8cf0'},['この先は クリスタル渓谷。いちばん奥に 氷の滝が あるの。','うごく氷は、むこうの はしまで 来てから とぶと 安全よ。']);
  npc('keeper','氷の家の モチ',IGLOO[0]-12,IGLOO[1]+1.6,-1.6,{body:'#f2f7ff',hat:'cap',hatColor:'#ff8f5a'},['じぶんで つくった 家の かぎを 忘れちゃった……。','赤い的が ５つ、合図の しかけに なってるんだ。ぜんぶ 撃ってくれない？']);
  npc('skater','スケートの ミント',LAKE[0]+21,LAKE[1]-14,.9,{body:'#8ff0d0',hat:'ribbon',hatColor:'#8f7bff'},['氷の上では、すこし まえから 逆に たおすと ピタッと とまれるよ。']);
  npc('cook','おしるこの マル',...ring(.98,14),.98,{body:'#c98a6a',hat:'chef'},['あつあつ おしるこ、いかが？','村の 祭壇は 南。湖は 西。氷の家は 東。渓谷は 湖の むこうだよ。']);
  sign(-3,-74.6,Math.PI-.3,'大すべり台 入口','ふもとまで 約400メートル。オレンジの板で さらに加速！');
  sign(9.4,-80.6,-2.4,'空のレール','とびのると 東の とんがり岩へ。',);
  sign(9,71,-.3,'雪どけ村','まっすぐ → 村の広場\n左 → ゴンドラのりば');
  sign(-18,82.6,.6,'西 → 凍った湖・クリスタル渓谷');sign(22,86.4,-.7,'東 → 氷の家');
  sign(6.6,106,.1,'南 → オーロラの祭壇','金のしずくを５つ集めると ひらきます。');
  sign(-70,50,.4,'クリスタル渓谷','足もとの 敵に ちゅうい！');

  // ---- 敵とコイン -------------------------------------------------------
  for(const [x,z] of [[-78,44],[-83,30],[-90,14],[-92,2],[IGLOO[0]-6,IGLOO[1]+8],[IGLOO[0]+2,IGLOO[1]-9],[-10,14],[SPA[0]-6,SPA[1]+7],[-24,64],[46,74],[24,46],[-34,14]])k.on('enemy',x,z,{r:3.4,tone:'ice'});
  for(let i=0;i<46;i++){const s=26+i*((slide.length-44)/46),p=on(s,2.6*Math.sin(i*.42),.1);k.put('coin',...p,{up:slide.at(s).u});}
  k.coinRing(...V,9.6,12);k.coins([[8,74],[4,80]],3);k.coins([[-14,87],[-30,83]],5);k.coins([[22,90],[46,86]],6);k.coins([[3,106],[1,111]],3);
  for(let i=0;i<14;i++){const q=gorge.at(4+i*4.6).p;k.on('coin',q[0]+Math.sin(i)*2,q[2],{});}
  for(let i=0;i<10;i++){const a=i*TAU/10;k.put('coin',LAKE[0]+15*Math.sin(a),4.55,LAKE[1]+15*Math.cos(a));}
  k.coinRing(SPA[0],SPA[1],7.3,6);k.coinRing(-6,12,4,6);k.coinRing(S[0],S[1]+1,6,8);k.coinRing(...IGLOO,8.4,8);
  {const r=k.rails[0];for(let s=10;s<r.path.length-6;s+=8){const q=r.path.at(s).p;k.put('coin',q[0],q[1]+.1,q[2]);}}
  k.on('checkpoint',...ring(2.98,12.8),{});k.on('checkpoint',-70,54.6,{});k.on('checkpoint',IGLOO[0]-13,IGLOO[1]-4,{});k.on('checkpoint',SPA[0]-5,SPA[1]-9,{});k.put('checkpoint',9.6,ty+.14,S[1]+4,{});

  // ---- 植えこみ ---------------------------------------------------------
  const busy=(x,z)=>{const l=line(x,z);return l.rd<1.8||l.d<8.5||Math.hypot(x-V[0],z-V[1])<30||Math.hypot(x-LAKE[0],z-LAKE[1])<27||Math.hypot(x-IGLOO[0],z-IGLOO[1])<17||Math.hypot(x-S[0],z-S[1])<20||Math.hypot(x-SPA[0],z-SPA[1])<12;};
  k.scatter('snowpine',150,{x:0,z:-20,r:122,gap:5,flat:.72,avoid:busy,scale:[.8,1.5]});
  k.scatter('snowpine',46,{x:0,z:100,r:92,gap:5.5,avoid:busy});
  k.scatter('rock',60,{r:124,gap:5,flat:.7,avoid:busy,color:['#aebbdd','#c9d4ef','#98a6cd']});
  k.scatter('snowman',7,{x:20,z:86,r:70,inner:30,gap:9,avoid:busy});
  k.scatter('crystal',22,{x:0,z:-40,r:110,gap:9,flat:.7,avoid:busy,color:['#a8ecff','#d5b8ff','#ffc2e6'],scale:[.5,1]});
  k.scatter('cane',9,{x:4,z:100,r:42,inner:31,gap:8,avoid:busy});

  // The chick keeps a few steps behind its new friend, slide included.
  k.tick=(r,dt)=>{
    if(!follow(r))return;
    const o=r.index.get('chick'),p=r.p,q=r.trace??=[],l=q.at(-1);
    if(!l||Math.hypot(l[0]-p.x,l[1]-p.y,l[2]-p.z)>.3)q.push([p.x,p.y,p.z]);
    while(q.length>9)q.shift();
    const d=Math.hypot(q[0][0]-o.x,q[0][1]-o.y,q[0][2]-o.z);o.run=d>.5;if(d<.05)return;
    const m=d>26?1:Math.min(1,dt*(6+d*3)/d),v=[q[0][0]-o.x,q[0][1]-o.y,q[0][2]-o.z];
    o.x+=v[0]*m;o.y+=v[1]*m;o.z+=v[2]*m;if(o.run)o.face=[v[0]/d,0,v[2]/d];
  };
  k.start=r=>{
    if(r.index.get('king').got){r.index.get('king-foe').alive=false;}
    if(r.index.get('snowman').got){r.index.get('snow1').alive=false;r.index.get('snow2').alive=true;}
    if(r.index.get('baby').got){r.flags.babyHome=true;const b=r.index.get('chick');[b.x,b.y,b.z]=[-32.6,r.index.get('mother').y,91];}
  };
  k.guides={baby:[-31.6,6,88.4]};
  k.shots=[{eye:[-40,30,150],look:[0,20,60]},{eye:[-96,46,60],look:[-20,30,10]},{eye:[30,70,20],look:[0,50,-50]},{eye:[24,98,-44],look:[0,84,-86]},{eye:[-3,91,-104],look:[1,83,-70]}];
  k.sky={dome:['#3a93f0','#ffe6f2'],fog:.0021,sun:[70,85,60],hemi:['#ffffff','#cfe0ff'],cloud:'#ffffff',light:'#fff0dc',fill:2.15};
  k.paint={path:'#ecdccb',rim:'#b9dcf4',cliffA:'#b7c8ea',cliffB:'#8fa4d2',snow:1};
  k.decor.push({kind:'snow'});
  k.run=9.4;k.music='candy';
  return k.finish();
}
