// Hand-shaped models. Each becomes a single vertex-coloured geometry.
import * as T from '../three.module.min.js';
import {Forge,Path,TAU,lerp,blend,rgb,unit,add,smooth} from './shape.js?v=5';

export function geometry(chunks){
  const geos=[...chunks].map(c=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(c.pos),3));
    g.setAttribute('normal',new T.BufferAttribute(new Float32Array(c.nor),3));
    g.setAttribute('color',new T.BufferAttribute(new Float32Array(c.col),3));
    g.setAttribute('pat',new T.BufferAttribute(new Float32Array(c.uv),2));
    g.setAttribute('surf',new T.BufferAttribute(new Float32Array(c.surf),3));
    g.setIndex(new T.BufferAttribute(new Uint16Array(c.idx),1));g.computeBoundingSphere();return g;
  });
  return geos;
}
export function model(fn){
  const f=new Forge();f.single=true;f.only({solid:false},f=>fn(f));
  return geometry(f.chunks.values())[0];
}
const sway=k=>(u,v,p)=>Math.max(0,p[1])*k;
const tint=()=>1;
const leaf=(f,x,y,z,r,c,o={})=>f.ball(x,y,z,r,{ry:r*.92,color:(u,v,p,n)=>blend(o.low||blend(c,'#1f7a4d',.34),blend(c,'#fbff9a',.16),smooth(-.55,.85,n[1])),segs:o.segs||12,rows:o.rows||8,steep:sway(.011),weight:o.tint?tint:null,...o.x});

export const props={
  tree:f=>{
    f.lathe([[.42,-.4],[.27,.4],[.2,1.5],[.26,2.1]],{color:'#a5613f',smooth:true,segs:8});
    f.rod([.05,1.2,0],[.72,2.1,.1],.1,{color:'#a5613f',segs:6});
    leaf(f,0,3.05,0,1.45,'#4fc65a',{segs:14,rows:9});leaf(f,-.85,2.55,.25,.95,'#5fd05a');leaf(f,.85,2.6,.05,.98,'#44ba58');leaf(f,.2,2.45,.82,.85,'#66d65e');leaf(f,-.1,2.5,-.85,.9,'#43b557');
    for(const [x,y,z] of [[-.8,2.7,1.02],[.72,2.35,.98],[.45,3.7,1.05],[-.95,3.2,-.75],[1.3,3.1,-.3]])f.ball(x,y,z,.19,{color:'#ff4d55',segs:8,rows:6,steep:sway(.011)});
  },
  pine:f=>{
    f.lathe([[.3,-.4],[.2,1.2]],{color:'#8d5638',smooth:true,segs:7});
    [[1.55,.75,1.75],[1.25,1.75,1.6],[.92,2.75,1.45],[.56,3.65,1.25]].forEach(([r,y,h],i)=>f.lathe([[r*.35,y+.12],[r,y],[r*1.02,y+.14],[r*.55,y+h*.5],[0,y+h]],{color:(u,v,p)=>blend('#23855a',i%2?'#4cc46c':'#3bb668',smooth(y,y+h*.7,p[1])),smooth:true,segs:11,steep:sway(.008)}));
  },
  snowpine:f=>{
    f.lathe([[.3,-.4],[.2,1.2]],{color:'#9a6b58',smooth:true,segs:7});
    [[1.6,.75,1.75],[1.28,1.75,1.6],[.95,2.75,1.45],[.58,3.65,1.25]].forEach(([r,y,h])=>f.lathe([[r*.35,y+.12],[r,y],[r*1.04,y+.18],[r*.55,y+h*.5],[0,y+h]],{color:(u,v,p)=>blend('#3fa79a','#ffffff',smooth(y+.1,y+h*.32,p[1])),smooth:true,segs:11,steep:sway(.006)}));
  },
  palm:f=>{
    let q=[0,-.4,0];for(let i=0;i<6;i++){const n=[.035*i*i,.72*(i+1),0];f.rod(q,n,.25-.02*i,{r2:.21-.02*i,color:i%2?'#c98f5c':'#b77c4c',segs:8,caps:false,steep:sway(.01)});q=n;}
    for(let i=0;i<8;i++){const a=i*TAU/8,c=i%2?'#48c25e':'#69d763';
      for(const flip of [false,true])f.grid(2,6,(u,v)=>{const w=.42*Math.sin(Math.PI*Math.min(1,v*.93+.07))*(u-.5)*2,r=2.1*v,y=q[1]+.5*Math.sin(v*2.2)-1.35*v*v-Math.abs(u-.5)*.22;return [q[0]+Math.sin(a)*r+Math.cos(a)*w,y,q[2]+Math.cos(a)*r-Math.sin(a)*w];},{color:(u,v)=>blend(c,'#e6ff8e',v*.35),flip,steep:sway(.012)});}
    for(let i=0;i<3;i++)f.ball(q[0]+.24*Math.sin(i*2.1),q[1]-.1,.24*Math.cos(i*2.1),.2,{color:'#8f5b3b',segs:8,rows:6});
  },
  bigtree:f=>{
    f.lathe([[2.5,-1],[1.5,.4],[1.1,2.2],[1,4.6],[1.5,6.6]],{color:'#a76742',smooth:true,segs:16,wobble:a=>1+.13*Math.sin(a*5)});
    for(const [a,l] of [[.5,3.4],[2.4,3.1],[4.2,3.6]])f.rod([0,5,0],[Math.sin(a)*l,7.4,Math.cos(a)*l],.5,{r2:.25,color:'#a76742',segs:8,caps:false});
    for(const [x,y,z,r] of [[0,9.6,0,3.9],[-3.3,8,1.1,2.7],[3.4,8.2,.4,2.8],[.8,7.8,3.2,2.6],[-.8,8,-3.2,2.7],[1.9,10.9,-1.5,2.4]])leaf(f,x,y,z,r,'#58cb57',{segs:18,rows:12});
    for(let i=0;i<13;i++){const a=i*2.4,r=3.7+.6*Math.sin(i);f.ball(Math.sin(a)*r,7.2+(i%4)*1.1,Math.cos(a)*r,.3,{color:i%2?'#ff5b62':'#ffd442',segs:8,rows:6});}
    f.box(0,.3,1.55,1.1,1.7,.3,{color:'#7a452c',look:'plank'});f.ball(0,2,1.55,.55,{rz:.15,color:'#7a452c'});f.ball(.33,1.2,1.75,.07,{color:'#ffd84a',segs:6,rows:4});
  },
  bush:f=>{leaf(f,0,.42,0,.72,'#4abf5b',{segs:10,rows:6});leaf(f,-.6,.3,.12,.5,'#5ccd5b',{segs:9,rows:6});leaf(f,.58,.32,.05,.54,'#3fb35a',{segs:9,rows:6});for(const [x,y,z] of [[-.2,.92,.42],[.5,.65,.45],[-.75,.55,.45]])f.ball(x,y,z,.1,{color:'#ffffff',weight:tint,segs:6,rows:4});},
  flower:f=>{
    f.rod([0,-.1,0],[0,.42,0],.028,{color:'#3a9a4a',segs:4,caps:false,steep:sway(.16)});
    f.ball(.1,.14,0,.12,{ry:.035,rz:.055,color:'#49b355',segs:6,rows:3});
    for(let i=0;i<5;i++){const a=i*TAU/5;f.ball(.125*Math.sin(a),.45,.125*Math.cos(a),.095,{ry:.05,color:'#ffffff',weight:tint,segs:6,rows:4,steep:()=>.07});}
    f.ball(0,.48,0,.075,{color:'#ffb52b',segs:6,rows:4,steep:()=>.07});
  },
  tuft:f=>{for(let i=0;i<5;i++){const a=i*1.3,l=.22+.08*(i%3),dx=Math.sin(a)*.14,dz=Math.cos(a)*.14;for(const flip of [false,true])f.grid(1,2,(u,v)=>[dx*(.4+v*1.3)+(u-.5)*.09*(1-v)*Math.cos(a),l*v-.03,dz*(.4+v*1.3)-(u-.5)*.09*(1-v)*Math.sin(a)],{color:(u,v)=>blend('#3faa49','#b6f06a',v),flip,steep:sway(.3)});}},
  mushroom:f=>{f.lathe([[.2,-.1],[.15,.4]],{color:'#fff3da',smooth:true,segs:8});f.lathe([[.14,.38],[.5,.36],[.52,.46],[.4,.72],[.2,.85],[0,.88]],{color:'#ffffff',weight:tint,smooth:true,segs:12});for(const [a,r,y] of [[0,0,.87],[.4,.36,.7],[2.4,.36,.7],[4.4,.36,.7]])f.ball(Math.sin(a)*r,y,Math.cos(a)*r,.1,{ry:.05,color:'#fffdf2',segs:7,rows:4});},
  rock:f=>f.ball(0,.3,0,.72,{ry:.52,rz:.62,color:(u,v,p,n)=>blend('#8f8a9e','#ffffff',smooth(-.5,1,n[1])*.75),weight:tint,segs:7,rows:5}),
  crystal:f=>{for(const [x,z,h,r,a] of [[0,0,2.2,.42,0],[.5,.2,1.3,.28,.35],[-.45,.25,1.5,.3,-.3],[.1,-.45,1.1,.26,.1]])f.at({x,z,up:unit([a,1,a*.4])},f=>f.lathe([[r*.7,-.3],[r,h*.35],[r*.8,h*.75],[0,h]],{color:'#ffffff',weight:tint,look:'glow',segs:6}));},
  lamp:f=>{f.lathe([[.3,-.1],[.3,.16],[.16,.3],[.08,.5],[.07,2.9]],{color:'#5f6fa8',segs:9});f.rod([0,2.85,0],[0,3.02,0],.24,{r2:.3,color:'#5f6fa8',segs:9});f.ball(0,3.32,0,.33,{color:'#fff0a8',look:'glow',segs:12,rows:8});f.lathe([[.4,3.52],[.12,3.8],[0,3.95]],{color:'#5f6fa8',segs:9});},
  cane:f=>{const P=new Path([[0,-.3,0],[0,2.6,0],[.15,3.15,0],[.6,3.35,0],[1.02,3.1,0],[1.05,2.65,0]],{step:.12});f.sweep(P,Array.from({length:9},(_,i)=>[.19*Math.sin(i*TAU/8),.19*Math.cos(i*TAU/8)]),{smooth:true,flip:false,step:.14,color:(u,v)=>Math.floor(v*13+u)%2?'#ffffff':'#ff5470'});},
  planter:f=>{f.box(0,-.1,0,1.7,.55,.7,{color:'#d08a5c',look:'plank'});f.box(0,.4,0,1.55,.1,.55,{color:'#7d5138'});for(let i=0;i<6;i++){const x=-.6+i*.24;f.ball(x,.55,(i%2-.5)*.22,.17,{color:'#4fbf5a',segs:6,rows:4});f.ball(x,.72,(i%2-.5)*.24,.13,{color:['#ff6f91','#ffe05a','#ffffff'][i%3],segs:7,rows:5});}},
  hay:f=>{f.rod([-.7,.62,0],[.7,.62,0],.72,{color:'#f2c65a',segs:14});for(const x of [-.35,.35])f.rod([x-.05,.62,0],[x+.05,.62,0],.745,{color:'#d1943e',segs:14,caps:false});},
  barrel:f=>{f.lathe([[.38,0],[.5,.5],[.38,1],[0,1]],{color:'#c1804e',segs:12,look:'plank'});for(const y of [.2,.76])f.lathe([[.47,y],[.49,y+.1]],{color:'#6f7698',segs:12});},
  snowman:f=>{f.ball(0,.62,0,.8,{color:'#ffffff'});f.ball(0,1.62,0,.56,{color:'#ffffff'});for(const k of [-1,1]){f.ball(k*.18,1.75,.5,.06,{color:'#26304f',segs:6,rows:4});f.rod([k*.7,.95,0],[k*1.3,1.4,0],.05,{color:'#8a5b42',segs:5});}f.lathe([[.1,0],[0,.42]],{color:'#ff8b35',segs:7,x:0,y:0,z:0});f.rod([0,1.6,.5],[0,1.58,.92],.08,{r2:.01,color:'#ff8b35',segs:7});f.lathe([[.56,1.16],[.6,1.28],[.5,1.38]],{color:'#ff5d73',segs:14,smooth:true});},
  cactus:f=>{f.lathe([[.3,-.2],[.36,.6],[.36,1.9],[.2,2.25],[0,2.33]],{color:'#4fbf83',smooth:true,segs:10});for(const k of [-1,1]){f.rod([k*.3,1+.2*k,0],[k*.75,1.05+.2*k,0],.17,{color:'#4fbf83',segs:8});f.rod([k*.75,1+.2*k,0],[k*.75,1.7+.2*k,0],.17,{color:'#4fbf83',segs:8});}f.ball(0,2.4,0,.16,{color:'#ff7fae',segs:8,rows:5});},
  sunflower:f=>{f.rod([0,-.1,0],[0,1.7,0],.05,{color:'#3d9d4c',segs:5,caps:false,steep:sway(.05)});for(let i=0;i<10;i++){const a=i*TAU/10;f.ball(Math.sin(a)*.3,1.75+Math.cos(a)*.3,.05,.14,{rz:.05,color:'#ffd02e',segs:6,rows:4,steep:()=>.08});}f.ball(0,1.75,.06,.23,{rz:.1,color:'#8a5230',segs:9,rows:5,steep:()=>.08});}
};

// ---- people --------------------------------------------------------------
const bodyLine=[[0,0],[.3,.013],[.5,.06],[.635,.17],[.7,.32],[.7,.45],[.66,.62],[.58,.8],[.46,.95],[.32,1.05],[.17,1.12],[0,1.15]];
const ink='#1b2850';
function hats(f,h,look){
  const c=look.hatColor;
  switch(h){
    case 'straw':f.lathe([[.86,.86],[.9,.9],[.5,.97],[.45,1.24],[.2,1.34],[0,1.35]],{color:c||'#f6cf6b',smooth:true,segs:18});f.lathe([[.5,.99],[.475,1.09]],{color:'#ff6b5c',segs:18});break;
    case 'ribbon':for(const k of [-1,1])f.ball(k*.23,1.17,.12,.21,{ry:.16,rz:.1,color:c||'#ff4f7d',segs:9,rows:6});f.ball(0,1.16,.15,.1,{color:'#fff',segs:8,rows:5});break;
    case 'chef':f.lathe([[.38,.94],[.38,1.18]],{color:'#fff',segs:14});for(let i=0;i<6;i++)f.ball(.24*Math.sin(i*TAU/6),1.32,.24*Math.cos(i*TAU/6),.23,{color:'#fff',segs:9,rows:6});f.ball(0,1.43,0,.26,{color:'#fff'});break;
    case 'bucket':f.lathe([[.62,.84],[.42,1],[.37,1.3],[0,1.31]],{color:c||'#e7b45b',segs:16});f.ball(.3,1.12,.3,.07,{color:'#ff6d5c',segs:6,rows:4});break;
    case 'helmet':f.lathe([[.6,.8],[.62,.9],[.54,1.1],[.3,1.28],[0,1.34]],{color:c||'#7e8bb4',smooth:true,segs:16});f.lathe([[.64,.82],[.65,.93]],{color:'#ffd454',segs:16});f.ball(0,1.4,0,.11,{color:'#ff5a5a',segs:8,rows:6});break;
    case 'mushroom':f.lathe([[.3,.98],[.82,.88],[.86,.98],[.66,1.32],[.3,1.5],[0,1.53]],{color:c||'#ff5a57',smooth:true,segs:18});for(const a of [.2,1.8,3.2,4.7])f.ball(Math.sin(a)*.6,1.26,Math.cos(a)*.6,.13,{color:'#fff',segs:8,rows:5});break;
    case 'stone':f.box(0,.98,0,.78,.26,.78,{color:'#a99f90',look:'stone'});f.box(0,1.22,0,.5,.2,.5,{color:'#bfb5a5',look:'stone'});break;
    case 'cap':f.lathe([[.5,.94],[.46,1.12],[.25,1.25],[0,1.28]],{color:c||'#3f8ff0',smooth:true,segs:14});f.ball(0,.96,.5,.36,{ry:.05,rz:.3,color:c||'#3f8ff0',segs:10,rows:4});break;
    case 'note':f.rod([.12,1.12,0],[.12,1.55,0],.03,{color:ink,segs:5});f.ball(.04,1.14,0,.1,{ry:.075,color:ink,segs:8,rows:5});f.rod([.12,1.55,0],[.32,1.42,0],.035,{color:ink,segs:5});break;
    case 'crown':f.lathe([[.34,.98],[.38,1.16]],{color:'#ffc82e',segs:14});for(let i=0;i<7;i++)f.at({x:.36*Math.sin(i*TAU/7),y:1.14,z:.36*Math.cos(i*TAU/7)},f=>f.lathe([[.12,0],[0,.24]],{color:'#ffd94e',segs:6}));break;
    case 'beanie':f.lathe([[.6,.8],[.62,.92],[.5,1.14],[.25,1.3],[0,1.34]],{color:c||'#ff7a5c',smooth:true,segs:14});f.lathe([[.63,.78],[.66,.86],[.63,.95]],{color:'#fff',smooth:true,segs:14});f.ball(0,1.42,0,.15,{color:'#fff',segs:8,rows:6});break;
    case 'band':f.lathe([[.625,.72],[.6,.84]],{color:c||'#ff4d5e',segs:16});break;
    case 'antenna':f.rod([0,1.08,0],[0,1.45,0],.025,{color:'#ffe27a',segs:5});f.ball(0,1.52,0,.12,{color:c||'#ffe14f',look:'glow',segs:8,rows:6});break;
    case 'captain':f.lathe([[.5,.92],[.6,1.12],[.55,1.22],[0,1.26]],{color:'#ffffff',segs:16});f.lathe([[.51,.88],[.51,.98]],{color:'#2c4f9e',segs:16});f.ball(0,.92,.45,.34,{ry:.05,rz:.24,color:'#23345f',segs:10,rows:4});f.ball(0,1.08,.56,.08,{color:'#ffd23c',segs:6,rows:4});break;
    default:f.ball(.04,1.22,0,.15,{ry:.19,color:look.body,segs:9,rows:6});
  }
}
export function person(look){
  const c=look.body||'#7fd0ff',dark=blend(c,'#20306c',.32),light=blend(c,'#ffffff',.45),kind=look.kind||'puni';
  const face=(f,y=.6,z=.62,s=1)=>{
    for(const k of [-1,1])f.ball(k*.37*s,y-.14,z-.05,.1*s,{ry:.055*s,rz:.04,color:'#ff8fa5',segs:8,rows:5});
    const n=6;for(let i=0;i<n;i++){const a=(i/(n-1)-.5)*1.9;f.ball(Math.sin(a)*.13*s,y-.12-Math.cos(a)*.055*s,z+.035,.026*s,{color:ink,segs:5,rows:4});}
  };
  const body=model(f=>{
    if(kind==='rabbit'){
      f.lathe([[0,.05],[.36,.1],[.46,.36],[.4,.66],[.24,.86],[0,.9]],{color:c,smooth:true,segs:18});f.ball(0,.42,.24,.27,{ry:.3,color:'#ffffff'});
      f.ball(0,1.16,.03,.45,{ry:.41,color:c,segs:18,rows:12});face(f,1.17,.4,.8);f.ball(0,1.15,.47,.055,{color:'#ff7d95',segs:6,rows:4});
      for(const k of [-1,1]){f.rod([k*.17,1.46,0],[k*.3,2.16,-.12],.12,{r2:.09,color:c,segs:9});f.ball(k*.3,2.16,-.12,.09,{color:c,segs:8,rows:6});f.rod([k*.175,1.52,.07],[k*.29,2.08,-.05],.06,{color:'#ffb0bd',segs:7});f.ball(k*.2,.07,.12,.17,{ry:.1,rz:.29,color:c,segs:9,rows:6});}
      f.ball(0,.4,-.45,.15,{color:'#fff',segs:9,rows:6});
      f.lathe([[.34,.78],[.42,.86],[.33,.95]],{color:look.scarf||'#ff5a5a',smooth:true,segs:14});f.rod([.2,.85,-.32],[.45,.75,-.8],.1,{r2:.13,color:look.scarf||'#ff5a5a',segs:6});
    }else if(kind==='penguin'){
      f.lathe([[0,.03],[.42,.08],[.56,.4],[.5,.85],[.4,1.15],[.22,1.38],[0,1.44]],{color:c,smooth:true,segs:20});f.ball(0,.5,.19,.42,{ry:.44,color:'#ffffff'});f.ball(0,1.05,.17,.3,{ry:.22,rz:.27,color:'#ffffff'});
      for(const k of [-1,1]){f.ball(k*.2,.05,.2,.19,{ry:.07,rz:.28,color:'#ffa52e',segs:9,rows:5});f.ball(k*.25,.94,.4,.06,{ry:.035,color:'#ff9fb0',segs:6,rows:4});}
      f.rod([0,1,.4],[0,.97,.66],.11,{r2:.02,color:'#ffa52e',segs:8});
      if(look.scarf){f.lathe([[.42,.78],[.52,.86],[.42,.96]],{color:look.scarf,smooth:true,segs:16});f.rod([.24,.84,.42],[.3,.42,.55],.1,{color:look.scarf,segs:6});}
    }else if(kind==='snowman'){
      f.ball(0,.55,0,.8,{ry:.72,color:'#ffffff',segs:20,rows:12});f.ball(0,1.5,0,.55,{color:'#ffffff',segs:18,rows:11});
      for(const y of [.55,.85])f.ball(0,y,.76-(y-.55)*.35,.07,{color:ink,segs:7,rows:5});
      const n=6;for(let i=0;i<n;i++){const a=(i/(n-1)-.5)*1.9;f.ball(Math.sin(a)*.2,1.38-Math.cos(a)*.08,.5,.035,{color:ink,segs:5,rows:4});}
      if(look.done){f.rod([0,1.52,.5],[0,1.48,1.02],.1,{r2:.015,color:'#ff8a30',segs:10});f.lathe([[.42,1.02],[.56,1.1],[.44,1.2]],{color:'#ff5a6e',smooth:true,segs:16});f.rod([.3,1.08,.42],[.42,.55,.72],.11,{color:'#ff5a6e',segs:6});f.lathe([[.36,1.9],[.46,2.5],[0,2.5]],{color:'#5a7fe0',segs:16});f.lathe([[.38,1.93],[.4,2.05]],{color:'#ffd454',segs:16});}
    }else if(kind==='star'){
      const pts=[];for(let i=0;i<10;i++){const a=i*TAU/10,r=i%2?.36:.72;pts.push([Math.sin(a)*r,.72+Math.cos(a)*r]);}
      for(const s of [1,-1])f.grid(10,3,(u,v)=>{const q=pts[Math.round(u*10)%10],k=1-v;return [q[0]*k,.72+(q[1]-.72)*k,s*.3*Math.sqrt(1-k*k*.95)];},{color:(u,v)=>blend(c,'#ffffff',v*.4),flip:s>0,look:'glow'});
      face(f,.78,.3,.72);
    }else{
      f.lathe(bodyLine,{color:(u,v,p)=>blend(dark,light,smooth(0,1.1,p[1])),smooth:true,segs:22});
      for(const k of [-1,1])f.ball(k*.32,.1,.3,.21,{ry:.13,rz:.25,color:c,segs:9,rows:6});
      face(f);f.ball(-.3,.93,.36,.12,{ry:.06,rz:.05,color:'#ffffff',segs:7,rows:4});
      if(look.beard)for(const [x,y,r] of [[0,.3,.24],[-.2,.38,.18],[.2,.38,.18],[0,.14,.16]])f.ball(x,y,.62,r,{rz:r*.7,color:'#ffffff',segs:9,rows:6});
      if(look.glasses)for(const k of [-1,1]){const P=new Path(Array.from({length:12},(_,i)=>[k*.235+.17*Math.sin(i*TAU/12),.62+.17*Math.cos(i*TAU/12),.72]),{closed:true,step:.09});f.sweep(P,Array.from({length:6},(_,i)=>[.025*Math.sin(i*TAU/5),.025*Math.cos(i*TAU/5)]),{smooth:true,step:.09,color:'#5a3f2e'});}
      if(look.rod){f.rod([.72,.35,.1],[1,1.75,1.7],.035,{r2:.015,color:'#9a5c36',segs:5});f.rod([1,1.75,1.7],[1.02,-.6,2.1],.008,{color:'#fff',segs:3,caps:false});}
      if(look.scarf)f.lathe([[.6,.3],[.75,.36],[.68,.46]],{color:look.scarf,smooth:true,segs:16});
    }
    if(look.hat||kind==='puni')f.at({y:kind==='penguin'?.36:kind==='rabbit'?.28:0,scale:kind==='penguin'?.86:1},f=>hats(f,look.hat,look));
  });
  const eyeAt=kind==='rabbit'?[.17,1.24,.4]:kind==='penguin'?[.15,1.1,.4]:kind==='snowman'?[.19,1.6,.48]:kind==='star'?[.14,.8,.31]:[.235,.6,.63];
  const eyes=model(f=>{for(const k of [-1,1]){f.ball(k*eyeAt[0],0,eyeAt[2],.062,{ry:.108,rz:.045,color:ink,segs:9,rows:6});f.ball(k*eyeAt[0]-.018,.045,eyeAt[2]+.035,.022,{color:'#fff',segs:6,rows:4});}});
  const arm=model(f=>{if(kind==='star')f.ball(0,0,0,.001,{segs:3,rows:2});else if(kind==='snowman'){f.rod([0,-.1,0],[0,.34,0],.045,{color:'#8a5638',segs:6});f.ball(0,.4,0,.15,{color:look.done?'#ff5a6e':'#8a5638',segs:8,rows:6});}else if(kind==='penguin')f.ball(0,-.22,0,.1,{ry:.34,rz:.2,color:blend(c,'#ffffff',.08),segs:9,rows:7});else f.ball(0,-.02,0,.16,{color:c,segs:10,rows:7});});
  return {body,eyes,arm,eyeY:eyeAt[1],hand:kind==='penguin'?[.52,.86,0]:kind==='snowman'?[.86,.85,0]:kind==='rabbit'?[.42,.6,.1]:[.68,.38,.04],height:kind==='rabbit'?2.3:kind==='snowman'?2.6:kind==='star'?1.5:1.6};
}

export const things={
  enemy:o=>f=>{
    const c=o.tone||'#e0409a',d=blend(c,'#3c1360',.45);
    f.ball(0,.6,0,.68,{ry:.58,color:(u,v,p,n)=>blend(d,c,smooth(-.8,.1,n[1])),segs:18,rows:12});
    for(const k of [-1,1]){
      f.ball(k*.34,.12,.14,.27,{ry:.15,rz:.36,color:'#5b2b73',segs:9,rows:6});
      f.ball(k*.215,.7,.55,.17,{ry:.19,rz:.08,color:'#fff',segs:10,rows:7});f.ball(k*.175,.68,.615,.075,{ry:.1,rz:.045,color:ink,segs:8,rows:6});
      f.rod([k*.06,.8,.67],[k*.4,.97,.56],.05,{color:ink,segs:6});
      f.lathe([[.15,0],[.08,.28],[0,.46]],{x:k*.36,y:1,z:0,color:'#ffe9a8',segs:9,smooth:true});
    }
    for(let i=-1;i<=1;i++)f.ball(i*.13,.4,.63,.055,{color:'#fff',segs:6,rows:4});
  },
  king:()=>f=>{
    things.enemy({tone:'#c33bd0'})(f);
    f.lathe([[.36,1.1],[.42,1.3]],{color:'#ffc22b',segs:16});for(let i=0;i<7;i++)f.at({x:.4*Math.sin(i*TAU/7),y:1.28,z:.4*Math.cos(i*TAU/7)},f=>{f.lathe([[.13,0],[0,.27]],{color:'#ffd94e',segs:6});f.ball(0,.28,0,.05,{color:'#ff5a6b',segs:6,rows:4});});
    for(const k of [-1,1]){f.ball(k*.2,.46,.68,.2,{ry:.09,rz:.08,color:'#fff4da',segs:9,rows:5});f.ball(k*.41,.52,.6,.1,{ry:.08,color:'#fff4da',segs:7,rows:5});}
    f.grid(12,6,(u,v)=>{const a=lerp(1.9,TAU-1.9,u);return [Math.sin(a)*(.6+v*.42),1-v*.86,Math.cos(a)*(.6+v*.42)];},{color:'#ff4b55',flip:false});
    f.grid(12,6,(u,v)=>{const a=lerp(1.9,TAU-1.9,u);return [Math.sin(a)*(.58+v*.42),1-v*.86,Math.cos(a)*(.58+v*.42)];},{color:'#ffcf52',flip:true});
  },
  roller:()=>f=>{f.ball(0,0,0,1,{color:(u,v,p,n)=>blend('#77708f','#aaa2bd',.5+.5*Math.sin(p[0]*7+p[1]*5)*Math.cos(p[2]*6)),segs:16,rows:11});for(const [a,b] of [[.4,.3],[2,1.1],[3.4,-.4],[4.8,.6],[1.2,-.9]]){const n=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];f.at({x:n[0]*.96,y:n[1]*.96,z:n[2]*.96,up:n},f=>f.lathe([[.24,0],[.2,.1],[.1,.12]],{color:'#5f5878',segs:8}));}},
  sign:()=>f=>{f.lathe([[.13,-.3],[.11,1.1]],{color:'#a5623a',segs:8});f.box(0,.92,0,1.75,1,.17,{color:'#b06a3f',bevel:.07});f.box(0,1,.08,1.52,.84,.08,{color:'#ffdd97',look:'plank',bevel:.03});for(let i=0;i<3;i++)f.box(i===2?-.22:0,1.62-i*.2,.13,i===2?.7:1.14,.07,.03,{color:'#b8562d',bevel:.01});for(const k of [-1,1])f.ball(k*.72,1.44,.13,.045,{color:'#8d5130',segs:6,rows:4});},
  mark:()=>f=>{f.ball(0,.52,0,.42,{ry:.36,rz:.12,color:'#ffffff',segs:18,rows:10});f.lathe([[.12,0],[0,-.26]].reverse(),{y:.22,color:'#ffffff',segs:7});for(const k of [-1,0,1])f.ball(k*.18,.52,.11,.06,{color:'#26467d',segs:8,rows:6});},
  switch:()=>f=>{f.lathe([[.42,-.05],[.36,.1],[.11,.18],[.1,.8]],{color:'#7f5a93',segs:12});},
  disc:o=>f=>{for(const [r,c,z] of [[.78,'#6d2c60',.0],[.72,o.on?'#23d98b':'#ff4159',.045],[.5,'#ffffff',.075],[.34,o.on?'#23d98b':'#ff4159',.1],[.14,'#ffffff',.125]])f.rod([0,0,z-.09],[0,0,z],r,{color:c,segs:24});},
  spring:()=>f=>{f.lathe([[.9,-.05],[.9,.1],[.7,.16]],{color:'#4a5596',segs:18});for(let i=0;i<3;i++)f.lathe([[.5,.16+i*.1],[.58,.21+i*.1],[.5,.26+i*.1]],{color:'#dfe6ff',segs:16,smooth:true});f.lathe([[.86,.44],[.98,.52],[.98,.64],[.86,.7],[.6,.7]],{color:'#ff4763',segs:20});f.lathe([[.6,.7],[.6,.73],[0,.74]],{color:'#ffe85c',segs:20});},
  boost:()=>f=>{f.box(0,-.05,0,2.9,.16,3.2,{color:'#ff7a1c',bevel:.05});for(let j=0;j<3;j++)for(const k of [-1,1])f.at({x:k*.48,y:.1,z:-.95+j*.95,yaw:k*.72},f=>f.box(0,0,0,1.25,.05,.34,{color:'#fff7c0',look:'glow',bevel:.01}));},
  flag:o=>f=>{f.lathe([[.4,-.05],[.36,.12],[.09,.2],[.07,3]],{color:'#fff4d3',segs:9});f.ball(0,3.08,0,.16,{color:'#ffc02e',segs:9,rows:6});},
  cloth:o=>f=>{const c=o.on?'#22d38b':'#3a8ef0';for(const flip of [false,true])f.grid(8,3,(u,v)=>[.08+u*1.35,2.15+v*.78,.13*Math.sin(u*5)],{color:(u,v)=>Math.hypot(u-.45,(v-.5)*.7)<.2?'#ffffff':c,flip});},
  crate:o=>f=>{f.box(0,-o.h,0,o.w,o.h,o.d,{color:'#e09a55',look:'plank',bevel:.06});for(const s of [1,-1]){for(const y of [-o.h+.02,-.2])f.box(0,y,s*o.d/2,o.w+.04,.2,.1,{color:'#ffd58a',bevel:.02});f.rod([-o.w*.42,-o.h+.2,s*(o.d/2+.02)],[o.w*.42,-.2,s*(o.d/2+.02)],.08,{color:'#ffd58a',segs:5});for(const y of [-o.h+.02,-.2])f.box(s*o.w/2,y,0,.1,.2,o.d+.04,{color:'#ffd58a',bevel:.02});}},
  gate:o=>f=>{const n=Math.max(2,Math.round(o.w/1.05));for(let i=0;i<n;i++)f.box((i+.5)*o.w/n-o.w/2,-o.h,0,o.w/n+.01,o.h,o.d,{color:i%2?'#ff8a6d':'#ef4b5f',bevel:.05});for(const y of [-o.h+.35,-.6])f.box(0,y,0,o.w,.32,o.d+.12,{color:'#ffe0a1',bevel:.04});f.rod([0,-o.h*.5,o.d/2],[0,-o.h*.5,o.d/2+.16],.72,{color:'#fff3d2',segs:20});f.rod([0,-o.h*.5,o.d/2+.1],[0,-o.h*.5,o.d/2+.2],.34,{color:'#f0445a',segs:16});},
  mover:o=>f=>{
    const {w,h,d}=o;
    switch(o.skin){
      case 'lily':f.lathe([[w*.1,-h],[w*.55,-h*.8],[w*.62,0],[w*.55,.02],[0,-.02]],{color:'#48bd62',segs:20,smooth:false});for(let i=0;i<6;i++){const a=i*TAU/6;f.rod([0,.01,0],[Math.sin(a)*w*.5,.03,Math.cos(a)*w*.5],.025,{color:'#8fe07c',segs:4});}if(w>2.8)for(let i=0;i<6;i++){const a=i*TAU/6;f.ball(w*.28+Math.sin(a)*.17,.17,w*.2+Math.cos(a)*.17,.16,{ry:.22,color:'#ff9fc4',segs:7,rows:5});}break;
      case 'cloud':for(const [x,z,r] of [[0,0,.5],[-.32,.2,.36],[.32,-.16,.38],[.26,.28,.32],[-.26,-.28,.34]])f.ball(x*w,-h*.62,z*d,r*w*.62,{ry:h*.95,color:'#ffffff',segs:14,rows:8});f.box(0,-h*.35,0,w*.94,h*.35,d*.94,{color:'#fafdff',bevel:.14});break;
      case 'metal':f.box(0,-h,0,w,h,d,{color:'#6f7fb8',bevel:.1});f.box(0,-h*.18,0,w*.88,h*.2,d*.88,{color:'#ffd453',look:'check',bevel:.03});for(const x of [-1,1])for(const z of [-1,1])f.ball(x*w*.44,-h*.5,z*d*.44,.16,{color:'#ff6d5f',look:'glow',segs:8,rows:6});break;
      case 'ice':f.box(0,-h,0,w,h,d,{color:'#8fe3ff',look:'slick',bevel:.12});break;
      default:f.box(0,-h,0,w,h,d,{color:'#f2e7d2',look:'stone',bevel:.12});f.box(0,-h*.22,0,w*.72,h*.24,d*.72,{color:'#ff9f70',bevel:.03});
    }
  },
  crumble:o=>f=>{if(o.skin)return things.mover(o)(f);f.box(0,-o.h,0,o.w,o.h,o.d,{color:'#ffb57a',look:'stone',bevel:.1});for(const [x,z,a] of [[-.2,.1,.4],[.22,-.15,-.6],[.05,.3,1.2]])f.box(x*o.w,-.02,z*o.d,o.w*.34,.035,.07,{yaw:a,color:'#a65c3c',bevel:0});},
  berry:()=>f=>{for(const [x,y,z] of [[-.2,0,0],[.2,.04,.05],[0,.02,.22],[0,.3,.05]])f.ball(x,y,z,.23,{color:(u,v,p,n)=>blend('#c5163f','#ff4d63',smooth(-.7,.6,n[1])),segs:11,rows:8});for(const a of [0,2.1,4.2])f.ball(Math.sin(a)*.18,.54,Math.cos(a)*.18,.17,{ry:.05,rz:.1,color:'#57c95c',segs:7,rows:4});f.rod([0,.5,0],[.06,.76,0],.03,{color:'#3f9a48',segs:5});},
  chip:()=>f=>{const pts=[];for(let i=0;i<10;i++){const a=i*TAU/10,r=i%2?.24:.5;pts.push([Math.sin(a)*r,Math.cos(a)*r]);}for(const s of [1,-1])f.grid(10,1,(u,v)=>{const q=pts[Math.round(u*10)%10];return v?[0,0,s*.2]:[q[0],q[1],0];},{color:'#ffe34d',look:'glow',flip:s>0});},
  carrot:()=>f=>{f.rod([0,-.4,0],[0,.3,0],.03,{r2:.2,color:'#ff8a30',segs:10});for(const a of [0,2,4])f.ball(Math.sin(a)*.1,.44,Math.cos(a)*.1,.07,{ry:.2,color:'#54c65a',segs:6,rows:5});},
  flake:()=>f=>{for(let i=0;i<6;i++){const a=i*TAU/6,d=[Math.sin(a),Math.cos(a)],q=[Math.cos(a),-Math.sin(a)];f.rod([0,0,0],[d[0]*.55,d[1]*.55,0],.055,{color:'#bff4ff',look:'glow',segs:6});for(const k of [-1,1])f.rod([d[0]*.3,d[1]*.3,0],[d[0]*.46+q[0]*k*.17,d[1]*.46+q[1]*k*.17,0],.042,{color:'#ffffff',look:'glow',segs:5});}f.ball(0,0,0,.12,{color:'#ffffff',look:'glow',segs:8,rows:6});},
  bucket:()=>f=>{f.lathe([[.28,-.3],[.42,.34],[.46,.36],[.36,.3],[.24,-.24],[0,-.24]],{color:'#5a7fe0',segs:16});f.lathe([[.36,.08],[.395,.2]],{color:'#ffd454',segs:16});},
  mitten:()=>f=>{for(const k of [-1,1])f.at({x:k*.24,yaw:k*.3},f=>{f.ball(0,.08,0,.21,{ry:.26,rz:.13,color:'#ff5a6e',segs:11,rows:8});f.ball(-k*.19,.02,0,.09,{ry:.13,color:'#ff5a6e',segs:8,rows:6});f.lathe([[.17,-.26],[.19,-.1]],{color:'#ffffff',segs:12});});},
  muffler:()=>f=>{f.lathe([[.28,-.05],[.42,.06],[.3,.17]],{color:'#ff5a6e',smooth:true,segs:16});f.rod([.2,.05,.3],[.34,-.42,.4],.11,{color:'#ff5a6e',segs:7});f.lathe([[.4,.03],[.42,.08]],{color:'#ffffff',segs:16});},
  gondola:()=>f=>{f.lathe([[1.15,-.12],[1.3,.0],[0,.0]],{color:'#ffcf5a',segs:20});f.lathe([[1.3,0],[1.42,.62],[1.34,.68],[1.24,.6],[1.2,.02]],{color:'#ff6f7f',segs:20});for(let i=0;i<4;i++){const a=i*TAU/4+.78;f.rod([Math.sin(a)*1.32,.6,Math.cos(a)*1.32],[Math.sin(a)*1.2,2.5,Math.cos(a)*1.2],.055,{color:'#ffffff',segs:6});}f.lathe([[1.5,2.42],[1.55,2.56],[.7,3],[0,3.08]],{color:'#ff6f7f',segs:20});f.lathe([[1.52,2.44],[1.42,2.42],[0,2.8]].reverse(),{color:'#fff2dc',segs:20});f.rod([0,3,0],[0,4.05,0],.08,{color:'#5f6f9c',segs:7});f.rod([0,4.05,-.35],[0,4.05,.35],.16,{color:'#ffd454',segs:9});},
  launch:()=>f=>{
    const pts=[];for(let i=0;i<10;i++){const a=i*TAU/10,r=i%2?.62:1.3;pts.push([Math.sin(a)*r,Math.cos(a)*r]);}
    for(const s of [1,-1])f.grid(10,1,(u,v)=>{const q=pts[Math.round(u*10)%10],k=v?.42:1;return [q[0]*k,s*(v?.17:.03),q[1]*k];},{color:(u,v)=>v?'#fff6b0':'#ffb92b',look:'glow',flip:s<0});
    f.grid(10,1,(u,v)=>{const q=pts[Math.round(u*10)%10];return [q[0]*.42,(v-.5)*.34,q[1]*.42];},{color:'#ff9a1f',flip:true});
  },
  cannon:()=>f=>{f.lathe([[1.75,0],[1.75,.5],[1.5,.6]],{color:'#8a5a44',look:'plank',segs:20});f.at({y:.75,up:unit([0,1,-.62])},f=>{f.lathe([[.4,-.8],[1.05,-.5],[1.18,.4],[1.02,1.8],[1.2,2],[1.2,2.35],[.95,2.35],[.9,1.2]],{color:'#3d4a7c',segs:24});f.lathe([[1.2,.35],[1.23,.62]],{color:'#ffcf3f',segs:24});f.lathe([[1.06,1.55],[1.09,1.75]],{color:'#ffcf3f',segs:24});});for(const k of [-1,1]){f.rod([k*1.25,.75,0],[k*1.62,.75,0],.72,{color:'#d98d52',segs:16});f.rod([k*1.6,.75,0],[k*1.7,.75,0],.25,{color:'#ffcf3f',segs:10});}},
  sails:()=>f=>{for(let i=0;i<4;i++){const a=i*TAU/4,d=[Math.sin(a),Math.cos(a)],q=[Math.cos(a),-Math.sin(a)];const P=(r,s,z)=>[d[0]*r+q[0]*s,d[1]*r+q[1]*s,z];f.rod(P(0,0,0),P(1,0,0),.022,{color:'#9c5a3a',segs:5});for(const flip of [false,true])f.grid(1,1,(u,v)=>P(lerp(.28,.98,v),lerp(.02,.26,u),.012),{color:'#fffaf0',flip});for(let j=0;j<=4;j++)f.rod(P(.28+j*.175,.0,.02),P(.28+j*.175,.27,.02),.008,{color:'#ff9f5a',segs:4});}f.ball(0,0,.03,.075,{color:'#ff5a55',segs:12,rows:8});f.ball(0,0,.09,.035,{color:'#ffd84a',segs:8,rows:6});},
  wheel:()=>f=>{for(const z of [-.06,.06]){const P=new Path(Array.from({length:24},(_,i)=>[Math.sin(i*TAU/24),Math.cos(i*TAU/24),z]),{closed:true,step:.1});f.sweep(P,Array.from({length:6},(_,i)=>[.02*Math.sin(i*TAU/5),.02*Math.cos(i*TAU/5)]),{smooth:true,step:.12,color:'#fff0f7'});}for(let i=0;i<12;i++){const a=i*TAU/12;f.rod([0,0,0],[Math.sin(a),Math.cos(a),0],.01,{color:'#ffd6ea',segs:4,caps:false});}f.rod([0,0,-.12],[0,0,.12],.08,{color:'#ff6fa0',segs:14});}
};
