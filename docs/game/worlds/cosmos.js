// 04 星くずギャラクシー. Every body pulls toward its own surface, so the
// player can walk round spheres, through a ring and over the edge of a disc.
import {Kit,Path,TAU,clamp,lerp,smooth,blend,add,sub,dot,cross,unit,len,basis,noise,fbm} from '../realm/kit.js?v=5';
import {bigMushroom} from '../realm/pieces.js?v=5';

const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const polar=(lat,lon)=>[Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon)];

// Shapes. Each has gap (distance to the surface), up, and a spot function.
const sphere=(c,R,reach=17)=>({c,R,reach,gap:(x,y,z)=>Math.hypot(x-c[0],y-c[1],z-c[2])-R,up:(x,y,z)=>unit([x-c[0],y-c[1],z-c[2]]),
  spot:(lat,lon,h=0)=>{const u=polar(lat,lon);return {p:add(c,u,R+h),up:u};}});
const torus=(c,axis,R,r,reach=15)=>{
  const b=basis(unit(axis),0),core=(x,y,z)=>{const d=[x-c[0],y-c[1],z-c[2]],a=dot(d,b.X),e=dot(d,b.Z),l=Math.hypot(a,e)||1;return add(add(c,b.X,a/l*R),b.Z,e/l*R);};
  return {c,R:R+r,r,ring:R,b,reach,gap:(x,y,z)=>len(sub([x,y,z],core(x,y,z)))-r,up:(x,y,z)=>unit(sub([x,y,z],core(x,y,z))),
    spot:(a,v,h=0)=>{const o=add(mul(b.X,Math.sin(a)),b.Z,Math.cos(a)),u=unit(add(mul(o,Math.cos(v)),b.U,Math.sin(v)));return {p:add(add(c,o,R),u,r+h),up:u};}};
};
const capsule=(a,b,r,reach=15)=>{
  const ab=sub(b,a),L=len(ab),t=mul(ab,1/L),f=basis([0,1,0],0),side=unit(cross(t,[0,1,0])),top=cross(side,t),core=(x,y,z)=>add(a,t,clamp(dot(sub([x,y,z],a),t),0,L));
  return {a,b,r,L,t,side,top,reach,gap:(x,y,z)=>len(sub([x,y,z],core(x,y,z)))-r,up:(x,y,z)=>unit(sub([x,y,z],core(x,y,z))),
    spot:(s,v,h=0)=>{const u=unit(add(mul(top,Math.cos(v)),side,Math.sin(v)));return {p:add(add(a,t,s*L),u,r+h),up:u};}};
};
const cube=(c,H,e,reach=16)=>{
  const h=H-e,core=(x,y,z)=>[c[0]+clamp(x-c[0],-h,h),c[1]+clamp(y-c[1],-h,h),c[2]+clamp(z-c[2],-h,h)];
  const axes=[[[0,1,0],[1,0,0],[0,0,1]],[[0,-1,0],[1,0,0],[0,0,-1]],[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]];
  return {c,H,e,core,axes,reach,gap:(x,y,z)=>len(sub([x,y,z],core(x,y,z)))-e,up:(x,y,z)=>{const d=sub([x,y,z],core(x,y,z));return len(d)>1e-4?unit(d):[0,1,0];},
    spot:(n,a,b,q=0)=>{const [u,x,z]=axes[n];return {p:add(add(add(c,u,H+q),x,a),z,b),up:u};}};
};
const disc=(c,R,e,reach=15)=>{
  const core=(x,y,z)=>{const a=x-c[0],b=z-c[2],l=Math.hypot(a,b),k=l>R-e?(R-e)/l:1;return [c[0]+a*k,c[1],c[2]+b*k];};
  return {c,R,e,reach,gap:(x,y,z)=>len(sub([x,y,z],core(x,y,z)))-e,up:(x,y,z)=>{const d=sub([x,y,z],core(x,y,z));return len(d)>1e-4?unit(d):[0,1,0];},
    spot:(side,a,d,h=0)=>({p:[c[0]+d*Math.sin(a),c[1]+side*(e+h),c[2]+d*Math.cos(a)],up:[0,side,0]})};
};

export function build(){
  const k=new Kit({id:'cosmos',name:'星くずギャラクシー',en:'STARDUST GALAXY',theme:'night',need:5,seed:47,abyss:-600});
  const f=k.f;
  const A=sphere([0,0,0],14),B=torus([62,14,-46],[.38,1,.24],16,5.6),C=capsule([42,62,-152],[74,67,-166],8),E=cube([-10,70,-178],11,3.2),D=disc([-72,8,-42],18,2.6),H=sphere([-60,96,-252],13);
  const tiny=[[94,34,-92,3.4],[101.5,37,-97,2.7],[105.6,42.4,-102.4,2.9],[101,50,-107.5,3.1],[93.5,53,-103,2.6],[87,58,-108.5,3.8]].map(([x,y,z,r])=>sphere([x,y,z],r,7.5));
  k.fields.push(A,B,C,E,D,H,...tiny);k.planets={A,B,C,D,E,H,tiny};
  const put=(type,s,o={})=>k.put(type,...s.p,{up:s.up,...o}),plant=(kind,s,o={})=>k.prop(kind,s.p[0],s.p[2],{y:s.p[1],up:s.up,...o});
  const stand=(s,yaw,fn)=>f.at({x:s.p[0],y:s.p[1],z:s.p[2],up:s.up,yaw},fn);
  // Closed surface with outward faces, whatever the parametrisation.
  const hull=(nu,nv,fn,body,o)=>{
    const i=Math.floor(nu*.4),j=Math.floor(nv*.4),a=fn(i/nu,j/nv),b=fn((i+1)/nu,j/nv),c=fn(i/nu,(j+1)/nv),g=cross(sub(b,a),sub(c,a)),flip=dot(g,body.up(...a))<0;
    f.grid(nu,nv,fn,{...o,flip});
  };
  // Distance from a direction to a chain of great-circle arcs, in metres.
  const trail=(R,dirs)=>p=>{
    let best=Infinity;const u=unit(p);
    for(let i=0;i<dirs.length-1;i++){const a=dirs[i],b=dirs[i+1];for(let j=0;j<=14;j++){const q=unit([0,1,2].map(n=>lerp(a[n],b[n],j/14)));best=Math.min(best,Math.acos(clamp(dot(u,q),-1,1))*R);}}
    return best;
  };
  const ground=(P,o)=>{const t=o.trail&&trail(P.R,o.trail);hull(o.segs||60,o.rows||36,(u,v)=>add(P.c,polar((v-.5)*Math.PI,u*TAU),P.R),P,{look:o.look||'land',color:o.color,uv:(u,v,p)=>[p[0],p[1]],weight:t?(u,v,p)=>clamp(.5-(t(sub(p,P.c))-1.5)*.3,0,1):null});};

  // ---- A はじまりの星 ---------------------------------------------------
  const pole=[0,1,0],south=[0,-1,0],door=polar(.35,2.5);
  ground(A,{color:(u,v,p,n)=>blend('#7be25a','#52c8a0',smooth(.5,-.9,n[1])),trail:[pole,polar(.6,3),polar(0,2.85),polar(-.7,3.1),south]});
  {const s=A.spot(.5,2.2);stand(s,-.9,()=>k.capHouse(0,0,0,{y:-.15,cap:'#ff6f91',scale:.86}));}
  {const s=A.spot(-.1,-1.6);stand(s,1.2,()=>k.capHouse(0,0,0,{y:-.15,cap:'#ffc23d',scale:.8}));}
  for(const [a,b,s] of [[.75,-1.2,.9],[.1,-2.5,1],[-.35,1.7,1.05],[.25,1.5,.8],[-.75,-1,.9],[-.6,2.1,1],[-.15,-.55,.85],[.55,-2.2,.75]])plant('tree',A.spot(a,b),{scale:s,yaw:a*9});
  for(let i=0;i<40;i++){const a=Math.asin(k.rand()*2-1),b=k.rand()*TAU,s=A.spot(a,b);if(k.props.some(p=>len(sub([p.x,p.y,p.z],s.p))<1.6)||s.up[1]>.9)continue;plant('flower',s,{color:['#ff7f9f','#ffe45c','#ffffff','#c49bff'][i%4],scale:1.2,yaw:b});}
  for(let i=0;i<90;i++)plant('tuft',A.spot(Math.asin(k.rand()*2-1),k.rand()*TAU),{yaw:i});
  k.spawn={x:0,y:14.05,z:0,yaw:0};

  // ---- B ドーナツ星 -----------------------------------------------------
  hull(84,26,(u,v)=>B.spot(u*TAU,v*TAU).p,B,{color:(u,v,p)=>{const w=Math.sin(v*TAU),drip=.02+.22*Math.sin(u*TAU*9)+.12*Math.sin(u*TAU*23);return w>drip?blend('#ff9ccb','#ff7ab8',noise(u*30,v*12)):blend('#e9ae6b','#cf8a4b',noise(u*40,v*14));}});
  f.ghost(f=>{for(let i=0;i<120;i++){const a=k.rand()*TAU,v=.45+k.rand()*2.2,s=B.spot(a,v,.03),t=unit(cross(s.up,[k.rand()-.5,k.rand()-.5,k.rand()-.5]));f.rod(add(s.p,t,-.32),add(s.p,t,.32),.11,{color:['#ffe14d','#7ae0ff','#ffffff','#9bee7a','#b98cff'][i%5],segs:6});}});

  // ---- D ふたごの円盤（表＝王さま、裏＝夜の庭） ---------------------------
  {
    const R=D.R,e=D.e,I=R-e,prof=[[0,-e],[I*.35,-e],[I*.7,-e],[I,-e],...Array.from({length:7},(_,i)=>{const a=-Math.PI/2+(i+1)*Math.PI/8;return [I+e*Math.cos(a),e*Math.sin(a)];}),[I,e],[I*.7,e],[I*.35,e],[0,e]];
    f.lathe(prof,{x:D.c[0],y:D.c[1],z:D.c[2],smooth:true,segs:52,color:(u,v,p,n)=>n[1]>.55?'#cdbbff':n[1]<-.55?'#3fae9a':'#8a6fe0',look:'plain'});
    for(const [r1,r2,c] of [[12.6,12,'#ffd94d'],[5,4.5,'#ff8fc4']])f.ghost(f=>f.lathe([[r1,.03],[r2,.035]],{x:D.c[0],y:D.c[1]+e,z:D.c[2],color:c,look:'glow',segs:48}));
    for(let i=0;i<10;i++){const a=i*TAU/10+.3,s=D.spot(1,a,15.2);stand(s,a,f=>{f.lathe([[.5,-.1],[.42,1.5],[0,1.5]],{color:'#f4ecff',segs:10});f.ghost(f=>f.ball(0,1.95,0,.45,{color:i%2?'#7af0ff':'#ffd94d',look:'glow'}));});}
    for(let i=0;i<7;i++){const s=D.spot(-1,i*TAU/7,10.6);bigMushroom({f,ground:()=>0,keep(){}},s.p[0],s.p[2],1.6+i%3*.9,1.7+i%2*.5,{y:s.p[1],up:s.up,cap:['#ff7ab8','#7ae0ff','#ffd94d','#b98cff'][i%4],power:15});}
    for(let i=0;i<26;i++)plant('flower',D.spot(-1,i*2.4,3+((i*.618)%1)*11),{color:['#7ae0ff','#ffd6f2','#ffe45c'][i%3],scale:1.4});
    for(let i=0;i<40;i++)plant('tuft',D.spot(-1,i*2.1,2.6+((i*.414)%1)*12),{});
  }

  // ---- 小さな星の とび石 -------------------------------------------------
  const skins=[['#9be36b','land'],['#fff2c4','plain'],['#ff8fa8','check'],['#8fe0ff','slick'],['#ffc65c','check'],['#c9a6ff','land']];
  tiny.forEach((P,i)=>{
    const [c,look]=skins[i];
    hull(30,18,(u,v)=>{const d=polar((v-.5)*Math.PI,u*TAU);return add(P.c,d,P.R);},P,{color:i===1?(u,v,p)=>noise(p[0]*1.3,p[1]*1.3+p[2])>.62?'#e6cf8a':c:c,look,uv:(u,v)=>[u*P.R*6,v*P.R*3.2]});
    if(i===0)plant('tree',P.spot(-.5,2.4),{scale:.6});if(i===5){plant('mushroom',P.spot(.1,2),{scale:1.6,color:'#ff7ab8'});plant('mushroom',P.spot(-.4,-2),{scale:1.3,color:'#ffd94d'});}
  });

  // ---- C 水晶カプセル ---------------------------------------------------
  hull(44,34,(u,v)=>{
    const L=C.L,r=C.r,s=v*(L+Math.PI*r)-Math.PI*r/2;const a=u*TAU,o=add(mul(C.top,Math.cos(a)),C.side,Math.sin(a));
    if(s<0){const q=-s/r;return add(add(C.a,C.t,-r*Math.sin(q)),o,r*Math.cos(q));}
    if(s>L){const q=(s-L)/r;return add(add(C.b,C.t,r*Math.sin(q)),o,r*Math.cos(q));}
    return add(add(C.a,C.t,s),o,r);
  },C,{look:'land',color:(u,v,p)=>blend('#6f7ff0','#9c6fe8',.5+.5*Math.sin(v*9)),uv:(u,v,p)=>[p[0],p[1]],weight:(u,v)=>clamp(.5-(Math.abs(Math.sin(v*Math.PI*2.5+u*TAU))*6-1.2)*.3,0,1)});
  for(let i=0;i<24;i++){const s=C.spot(.04+.92*((i*.618)%1),i*2.4);if(Math.abs(Math.sin(i*2.4))<.12&&Math.cos(i*2.4)>0)continue;plant('crystal',s,{scale:.55+.55*((i*.37)%1),color:['#8fe9ff','#ffb0e0','#c9a8ff','#a8ffe6'][i%4],sink:0});}

  // ---- E サイコロ星 -----------------------------------------------------
  {
    const H0=E.H,e=E.e,line=[-H0,-H0+e*.3,-H0+e*.62,-H0+e,...[-.6,-.2,.2,.6].map(t=>t*(H0-e)),H0-e,H0-e*.62,H0-e*.3,H0],n=line.length-1;
    const pips=[[[0,0]],[[-4,-4],[4,4]],[[-4.4,-4.4],[0,0],[4.4,4.4]],[[-4,-4],[4,4],[-4,4],[4,-4]],[[-4.4,-4.4],[4.4,4.4],[-4.4,4.4],[4.4,-4.4],[0,0]],[[-4,-4.6],[4,4.6],[-4,4.6],[4,-4.6],[-4,0],[4,0]]];
    const tone=['#fffdf5','#fff0f6','#eefcff','#fff7e2','#f3efff','#effff2'],dots=['#ff4d6a','#3f8ff0','#22b98a','#ff9a3a','#8f63e8','#e0559a'],face=[0,5,1,4,2,3];
    E.axes.forEach(([u,x,z],m)=>{
      const P=(i,j)=>{const q=add(add(add(E.c,u,H0),x,line[i]),z,line[j]),o=E.core(...q);return add(o,unit(sub(q,o)),e);};
      hull(n,n,(a,b)=>P(Math.round(a*n),Math.round(b*n)),E,{color:blend(tone[m],'#8f86c8',.38),look:'check',uv:(u,v)=>[line[Math.round(u*n)]*.78,line[Math.round(v*n)]*.78]});
      const number=face[m];
      for(const [a,b] of pips[number])stand(E.spot(m,a,b,.015),0,f=>f.ghost(f=>{f.lathe([[1.35,0],[0,0]],{color:dots[m],segs:22});}));
      k.dice??=[];k.dice.push({m,number});
    });
  }

  // ---- H 流れ星の祭壇 ---------------------------------------------------
  ground(H,{color:(u,v,p,n)=>blend('#ffd0ea','#8fd8ff',smooth(.9,-.8,n[1])),trail:[pole,polar(.7,2.2),polar(.1,2.4)]});
  stand(H.spot(Math.PI/2,0),0,f=>{f.lathe([[4.8,-.9],[4.8,.25],[4.4,.35],[0,.35]],{color:'#fff6d8',look:'stone',segs:32,wrap:24});});
  for(let i=0;i<7;i++){const a=i*TAU/7+.2,s=H.spot(1.05,a);stand(s,a,f=>{f.lathe([[.55,-.2],[.4,.4],[.34,3],[.6,3.3],[0,3.4]],{color:'#ffffff',segs:12});f.ghost(f=>f.ball(0,3.85,0,.5,{color:['#ff6d7c','#ffb13b','#ffe75a','#6fe07c','#55cdf6','#7a8cff','#c98bff'][i],look:'glow'}));});}
  {const s=H.spot(.05,-1.2);stand(s,0,()=>k.tower(0,0,0,{y:-.6,r:2,h:7,wall:'#fff3fb',roof:'#8f63e8'}));}
  for(const [a,b] of [[.2,.6],[-.3,1.5],[-.5,-2.4],[.1,-2.6],[-.8,.2]])plant('tree',H.spot(a,b),{scale:.85});
  for(let i=0;i<26;i++){const s=H.spot(Math.asin(k.rand()*1.5-.95),k.rand()*TAU);if(k.props.some(p=>len(sub([p.x,p.y,p.z],s.p))<1.5))continue;plant('flower',s,{color:['#ffffff','#ffe45c','#b98cff'][i%3],scale:1.3});}
  k.settle();
  k.put('goal',H.c[0],H.c[1]+H.R+.35,H.c[2],{});

  // ---- 星から星へ -------------------------------------------------------
  const star=(id,from,to,o={})=>{const {alive=true,...rest}=o;return k.launch(from,to,{id,lift:16,speed:44,hidden:!alive,...rest});};
  star('star-b',A.spot(-Math.PI/2,0),B.spot(.6,1.5),{lift:18});
  star('star-d',A.spot(.62,-1.75),D.spot(1,1.4,13.4),{lift:12});
  star('star-a2',D.spot(1,-1.4,13.4),A.spot(.98,-1.6),{lift:14});
  star('star-t',B.spot(2.4,1.2),tiny[0].spot(1.2,.4),{lift:14});
  star('star-c',B.spot(3.6,1.35),C.spot(.3,0),{lift:26,alive:false});
  star('star-c2',tiny[5].spot(1.3,2.6),C.spot(.85,.2),{lift:16});
  star('star-e',C.spot(.03,.05),E.spot(0,5.4,5.4),{lift:16,alive:false});
  star('star-home',H.spot(-.2,2.5),A.spot(1.2,2.9),{lift:26,speed:60});
  // 流星レール: two lines side by side, the prize is on the outer one
  const s0=E.spot(0,-6.6,-2),last=H.spot(.86,2.2,.8).p;
  const comet=[add(s0.p,s0.up,.42),[-26,86.5,-184],[-46,95,-184],[-72,103,-192],[-92,113,-214],[-97,122,-240],[-86,126,-262],[-68,122,-270],[-54,116,-264],last];
  const rail1=k.rail(comet,{color:'#ffd94d',min:19,max:30,grab:1.4,oneway:true,posts:false});
  const side=[];for(let q=46;q<=rail1.path.length;q+=6){const a=rail1.path.at(q);side.push(add(add(a.p,a.r,3.5*smooth(38,56,q)),a.u,.25));}
  const rail2=k.rail(side,{color:'#7ae0ff',min:19,max:30,grab:1.9,oneway:true,posts:false});

  // ---- しずく -----------------------------------------------------------
  const gem=(id,name,hint,s,o={})=>put('gem',s,{id,name,hint,...o});
  gem('rabbit','うさぎと おいかけっこ','はじまりの星。にげるウサギの ルナを つかまえよう',A.spot(1.18,.9),{hidden:true});
  gem('ring','ドーナツの あなの中','ドーナツ星の、あなの うちがわを ぐるっと 見てみよう',B.spot(4.9,Math.PI));
  gem('tiny','とび石の おわり','ドーナツ星の もう１つの スターから、小さな星を ぴょんぴょん！',tiny[5].spot(.55,-.6));
  gem('capsule','水晶カプセルの おそうじ','カプセルの星にいる ぷんぷん ６ひきを ぜんぶ たおそう',C.spot(.5,0),{hidden:true});
  gem('dice','サイコロの ６つの目','サイコロ星。６つの面の スイッチを ぜんぶ ふもう',E.spot(0,0,-3.4),{hidden:true});
  {const q=rail2.path.at(rail2.path.length*.72);k.put('gem',q.p[0],q.p[1]+.1,q.p[2],{id:'comet',name:'流星レールの のりかえ',hint:'サイコロ星から のびるレール。とちゅうで 青いレールに とびうつろう',air:true,grab:1.5});}
  gem('king','ほしくいキング','はじまりの星の むらさきの道から 円盤の星へ。王さまを たおそう',D.spot(1,0,0),{hidden:true});
  gem('under','円盤の うらがわ','円盤の星は うらがわも 歩ける。ふちを こえて まんなかへ',D.spot(-1,0,0));
  gem('coins','星コイン100まい','コースの中で星コインを100まい集める',A.spot(1.18,-.9),{hidden:true});
  k.coinGoal=100;
  k.sets.chip={label:'星のかけら',done:r=>{r.show('star-c');r.note('スターが あらわれた！');}};
  for(const [a,v] of [[1.2,Math.PI],[2.2,-1.4],[3.1,2.6],[4.2,.1],[5.4,-2.2]])put('piece',B.spot(a,v),{set:'chip',look:'chip',grab:1.3});
  E.axes.forEach((_,m)=>put('plate',E.spot(m,0,m===0?3.4:0,.02),{channel:'dice'}));
  k.switched=(r,ch)=>{if(ch==='dice')r.show('dice');};
  put('king',D.spot(1,0,0),{id:'king-foe',name:'ほしくいキング',size:2.2,hp:3,max:3,state:'sleep',arena:11.5,wait:0,face:[1,0,0],intro:['もぐもぐ……。なんだ、おまえは？ 星は ぜーんぶ おれの おやつだぞ！','たべかけの この円盤から、つきおとしてやる！'],fallen:r=>{r.flags.king=true;r.show('king');}});

  // ---- 敵とコイン -------------------------------------------------------
  const foe=(s,o={})=>put('enemy',s,{r:2.6,see:8,...o});
  foe(A.spot(-.45,-2.2));foe(A.spot(-.3,1));foe(B.spot(1.7,.8));foe(B.spot(3.9,-1));foe(B.spot(5.8,1.2));
  for(const [s,v] of [[.12,1.6],[.3,3],[.45,-1.5],[.62,1.1],[.78,3.3],[.92,-1.2]])foe(C.spot(s,v),{tone:'#6a5cf0',sweep:true,beaten:r=>{const n=r.flags.sweep=(r.flags.sweep||0)+1;if(n===6){r.show('capsule');r.show('star-e');}}});
  foe(E.spot(2,3,-4),{r:1.8});foe(E.spot(4,-4,3),{r:1.8});foe(E.spot(1,4,4),{r:1.8});foe(D.spot(-1,1,6.4),{r:1.5});foe(D.spot(-1,4,6.4),{r:1.5});
  const coin=(s,o={})=>put('coin',s,o);
  for(let i=0;i<16;i++)coin(A.spot(.12*Math.sin(i*.9),i*TAU/16));
  for(let i=0;i<30;i++)coin(B.spot(i*TAU/30,i*TAU/30*2+.4));
  for(let i=0;i<20;i++){const s=C.spot(.06+i*.045,i*.62+.5);if(!k.props.some(p=>p.kind==='crystal'&&len(sub([p.x,p.y,p.z],s.p))<1.7))coin(s);}
  for(let i=0;i<6;i++)for(let j=0;j<4;j++)coin(E.spot(i,6*Math.sin(j*TAU/4),6*Math.cos(j*TAU/4)));
  for(let i=0;i<12;i++)coin(D.spot(1,i*TAU/12,8.4));for(let i=0;i<8;i++)coin(D.spot(-1,i*TAU/8+.4,4));
  tiny.forEach((P,i)=>{for(let j=0;j<3;j++)coin(P.spot(i%2?.2:-.2,j*TAU/3+i));});
  for(let i=0;i<8;i++)coin(H.spot(.45,i*TAU/8+.1));
  for(let s=12;s<rail1.path.length-10;s+=9){const q=rail1.path.at(s).p;k.put('coin',q[0],q[1]+.1,q[2],{air:true});}
  for(let s=8;s<rail2.path.length-6;s+=9){const q=rail2.path.at(s).p;k.put('coin',q[0],q[1]+.1,q[2],{air:true});}
  for(const [s,o] of [[B.spot(.35,1.5)],[C.spot(.2,.35)],[E.spot(0,7,2)],[D.spot(1,1.05,13.2)],[tiny[0].spot(.8,-1.2)],[H.spot(1.02,2.7)]])put('checkpoint',s);

  // ---- 星の子と看板 -----------------------------------------------------
  const npc=(id,name,s,yaw,look,talk,o={})=>put('npc',s,{id,name,yaw,look,talk,...o}),kid=(c,o={})=>({kind:'star',body:c,...o});
  const sign=(s,yaw,...talk)=>put('sign',s,{yaw,talk});
  npc('pola','星の子 ポーラ',A.spot(1.2,2.45),.6,kid('#ffe14d'),r=>r.gems>=5
    ?['しずくが ５つ！ 流れ星の祭壇の リングが ひらいているよ。','サイコロ星から のびる 流星レールの先だよ！']
    :['ようこそ、星くずギャラクシーへ！','ここでは どの星も、足のほうへ ひっぱってくれるの。うらがわまで 歩いても おちないよ。','南の はてに スターが うかんでる。とびこむと、となりの星まで ひとっとび！']);
  npc('luna','ウサギの ルナ',A.spot(1.02,-2.3),.4,{kind:'rabbit',body:'#ffd6f0',scarf:'#7a8cff'},r=>{
    if(r.flags.caught||r.index.get('rabbit').got)return ['もう、はやいんだから！ また あそぼうね。'];
    return {pages:['うふふ、わたしを つかまえられる？','つかまえたら、いいもの あげる。よーい、どん！'],then:()=>{r.flags.chase=true;r.flags.chaseT=0;}};
  });
  npc('donut','ドーナツやの ココ',B.spot(.95,1.45),2.4,{body:'#c98a5a',hat:'chef'},['いらっしゃい！ この星、ぜんぶ たべられる……と いいのにな。','星のかけらを ５つ 見つけると、つぎの星への スターが あらわれるよ。','ふちのほうの スターは、小さな星の とび石コース！']);
  npc('miner','水晶ほりの ガリ',C.spot(.4,.42),-1.6,{body:'#8f9bf0',hat:'helmet'},r=>r.index.get('capsule').alive||r.index.get('capsule').got?['おかげで しずかに 水晶が ほれるよ！ スターも もどってきた。']:['まいったなあ。ぷんぷんが ６ひきも うろついてて、しごとに ならないんだ。','ぜんぶ おいはらってくれたら、スターも もどってくるはず。']);
  npc('gambler','サイコロずきの ピプ',E.spot(0,5.8,-6),-.7,{body:'#ff8fa8',hat:'cap',hatColor:'#ffffff'},['１の うらは ６、２の うらは ５、３の うらは ４。しってた？','６つの面に ひとつずつ スイッチが あるんだ。かどを こえて ぜんぶ ふんでみて！','そこの レールは 流れ星の祭壇ゆき。とちゅうで 青いレールに うつれるよ。']);
  npc('witness','みはりの ソラ',D.spot(1,.72,13.4),-2.4,kid('#8fe9ff'),r=>r.flags.king?['王さまを やっつけた！ すごーい！']:['しーっ。まんなかで ほしくいキングが ねてるの。','この円盤には うらがわも あるよ。ふちを ぐるっと まわってみて。']);
  npc('gard','夜の庭の ヨル',D.spot(-1,2.4,3.4),0,{body:'#5fd0b8',hat:'mushroom',hatColor:'#7a8cff'},['うらがわへ ようこそ。ここは ずーっと 夜なの。','上を 見て。……ううん、わたしたちが さかさまなのかも。']);
  npc('priest','祭壇の コメット',H.spot(1.02,.5),-2.6,kid('#ffb0e0'),r=>r.gems>=5?['しずくは そろっているね。さあ、金のリングへ！']:['しずくが ５つ あれば リングが ひらくよ。','うらの スターは はじまりの星ゆき。のこりを さがしておいで！']);
  sign(A.spot(.95,-2.9),.2,'南の はて → ドーナツ星','道なりに あるくと、星の うらがわに つくよ。');
  sign(A.spot(.8,-1.45),.8,'このさき → 円盤の星','つよい 王さまに ちゅうい！');
  sign(E.spot(0,-7,1.4),1.2,'流星レール','とびのると 流れ星の祭壇へ。');
  sign(tiny[0].spot(1.1,2.2),.4,'小さな星の とび石','つぎの星に むかって ジャンプ！ ちかづくと ひきよせられるよ。');

  // Luna runs along the surface, a little slower the longer she is chased.
  k.tick=(r,dt)=>{
    if(!r.flags.chase)return;
    const o=r.index.get('luna'),p=r.p,d=[o.x-p.x,o.y-p.y,o.z-p.z],l=len(d);r.flags.chaseT+=dt;
    if(l<1.45){r.flags.chase=false;r.flags.caught=true;o.run=false;r.emit('winrace',o);r.say(o,['きゃっ、つかまっちゃった！','やくそくの しずくだよ。はい、どうぞ！'],()=>r.show('rabbit'));return;}
    if(l>24){o.run=false;return;}
    const u=o.up,fly=unit(add(d,u,-dot(d,u))),side=cross(fly,u),w=unit(add(fly,side,.7*Math.sin(r.clock*1.7))),v=l>9?4.5:Math.max(6,9.2-r.flags.chaseT*.12);
    o.run=true;if(r.walk(o,w,v*dt))o.face=w;else if(r.walk(o,side,v*dt))o.face=side;else r.walk(o,mul(side,-1),v*dt);
  };
  k.quest=r=>r.flags.chase?'ルナを つかまえろ！':r.flags.sweep&&r.flags.sweep<6?'カプセルの おそうじ　'+r.flags.sweep+' / 6':'';
  k.start=r=>{
    const got=id=>r.index.get(id).got,open=id=>{r.index.get(id).alive=true;};
    if(got('king')){r.index.get('king-foe').alive=false;r.flags.king=true;}
    if(got('capsule')){open('star-e');for(const o of r.foes)if(o.sweep)o.alive=false;}
    // Later stars stay open once a prize beyond them has been taken.
    if(['tiny','capsule','dice','comet'].some(got))open('star-c');
    if(['dice','comet'].some(got))open('star-e');
  };
  k.guides={rabbit:A.spot(1.02,-2.3).p,capsule:C.spot(.5,0).p,dice:E.c,king:D.spot(1,0,0).p};
  k.shots=[{eye:[-130,150,-300],look:[-60,100,-250]},{eye:[60,130,-250],look:[-10,72,-178]},{eye:[140,80,-150],look:[90,48,-104]},{eye:[110,40,-10],look:[62,14,-46]},{eye:[24,26,34],look:[0,6,0]},{eye:[2,20,13],look:[0,15,-2]}];
  k.sky={dome:['#171a5c','#4a2f8f','#1a1450'],fogColor:'#2a2068',fog:.0009,sun:[30,80,60],glow:'#b7a0ff',hemi:['#dfe4ff','#7a62c9'],cloud:null,light:'#fff1dc',power:2.2,fill:1.9,stars:1,noSea:true};
  k.night=true;k.paint={path:'#ffe6b8',rim:'#3f9f7a',cliffA:'#8f7fe0',cliffB:'#6a5cc0'};
  k.run=9.6;k.leap=1.05;k.follow=.8;k.zoom=1.05;k.music='night';
  // Giant neighbours far away, for scale.
  k.scenery=(view,scene,T)=>{
    const orb=(x,y,z,r,c1,c2,seed)=>{
      const g=new T.SphereGeometry(r,40,28),n=g.attributes.position,c=new Float32Array(n.count*3),L=unit([.5,.6,.65]);
      for(let i=0;i<n.count;i++){const u=unit([n.getX(i),n.getY(i),n.getZ(i)]),b=blend(c1,c2,smooth(.3,.7,fbm(u[1]*7+seed,u[0]*.6+u[2]*.4))),l=.35+.75*smooth(-.35,.9,dot(u,L));c.set([b[0]*l,b[1]*l,b[2]*l],i*3);}
      g.setAttribute('color',new T.BufferAttribute(c,3));const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,fog:false}));m.position.set(x,y,z);scene.add(m);return m;
    };
    orb(-330,40,-470,120,'#ff9ac8','#7a5ce0',2);orb(330,190,-300,64,'#7ae0ff','#3a6fd8',5);orb(210,-150,190,80,'#ffd08a','#e0708a',8);orb(-230,-70,180,44,'#a8f0c8','#3a9fa8',1);
    for(const [r,w,o] of [[172,15,.5],[202,8,.34],[222,3,.5]]){const m=new T.Mesh(new T.RingGeometry(r-w,r+w,90),new T.MeshBasicMaterial({color:'#ffd9ee',transparent:true,opacity:o,side:T.DoubleSide,fog:false,depthWrite:false}));m.position.set(-330,40,-470);m.rotation.set(1.25,.32,0);scene.add(m);}
  };
  return k.finish();
}
