// Authoring kit. Course files describe places with these pieces; everything
// that stands on the ground is measured against the finished triangles.
import {Forge,Collider,Path,FLOOR,TAU,clamp,lerp,smooth,dot,cross,add,sub,len,unit,basis,rgb,blend,dice,noise,fbm} from './shape.js?v=5';
export {Path,FLOOR,TAU,clamp,lerp,smooth,dot,cross,add,sub,len,unit,basis,rgb,blend,dice,noise,fbm};

// Trunk and body sizes for props that should stop the player.
const girth={tree:[.36,3],pine:[.34,3],snowpine:[.34,3],palm:[.26,4],bigtree:[1.15,7],lamp:[.13,3],rock:[.6,.7],crystal:[.55,1.6],cane:[.18,3],barrel:[.42,1],hay:[.75,1.1],snowman:[.7,1.7],cactus:[.35,2],planter:[.7,.6]};

export class Kit{
  constructor(info){
    this.info=info;this.f=new Forge();this.collider=new Collider();
    this.objects=[];this.props=[];this.rails=[];this.loops=[];this.waters=[];this.zones=[];this.fields=[];this.sets={};this.decor=[];
    this.count=0;this.rand=dice(info.seed||7);this.abyss=info.abyss??-40;this.spawn={x:0,y:0,z:0};this.shots=[];
  }
  settle(){if(this.f.codes.length)this.collider.take(this.f);return this.collider;}
  ground(x,z,from=300){
    const h=this.settle().ray(x,from,z,0,-1,0,from+300,{});
    if(!h)throw Error(`no ground at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    return h.y;
  }
  has(x,z,from=300){return !!this.settle().ray(x,from,z,0,-1,0,from+300,{});}
  slopeAt(x,z,from=300){const h=this.settle().ray(x,from,z,0,-1,0,from+300,{});return h?h.ny:0;}
  put(type,x,y,z,o={}){
    const a={id:`${type}-${++this.count}`,type,x,y,z,up:[0,1,0],...o};
    if(this.objects.some(b=>b.id===a.id))throw Error('duplicate id '+a.id);
    this.objects.push(a);return a;
  }
  on(type,x,z,o={}){const {from,lift=0,...rest}=o;return this.put(type,x,this.ground(x,z,from)+lift,z,rest);}
  prop(kind,x,z,o={}){
    const y=o.y??this.ground(x,z,o.from),a={kind,x,y:y-(o.sink||0),z,up:o.up||[0,1,0],yaw:o.yaw??this.rand()*TAU,scale:o.scale||1,color:o.color||null};
    this.props.push(a);this.girdle(a);return a;
  }
  // Ground taken by a structure. Scattered plants stay out of it.
  keep(x,z,r){this.zones.push([x,z,r]);}
  taken(x,z,y,gap){
    if(this.zones.some(([a,b,r])=>(a-x)**2+(b-z)**2<(r+gap*.35)**2))return true;
    return gap>2&&this.rails.some(r=>Math.abs(x-r.c[0])<r.R+4&&Math.abs(z-r.c[2])<r.R+4&&r.path.p.some(p=>(p[0]-x)**2+(p[2]-z)**2<9&&p[1]>y-1&&p[1]<y+8));
  }
  girdle(a){
    const g=girth[a.kind];if(!g)return;
    this.f.proxy(f=>f.at(a,f=>f.lathe([[g[0],-.4],[g[0],g[1]],[0,g[1]]],{segs:8,smooth:false,scale:a.scale})));
  }
  // Scatter with spacing, slope and keep-out rules, so nothing overlaps.
  scatter(kind,n,{x=0,z=0,r=20,inner=0,scale=[.85,1.25],gap=2.4,flat=.86,avoid=null,color=null,from,sink=.05}={}){
    let made=0;
    for(let tries=0;tries<n*14&&made<n;tries++){
      const a=this.rand()*TAU,d=Math.sqrt(lerp(inner*inner,r*r,this.rand())),px=x+Math.sin(a)*d,pz=z+Math.cos(a)*d;
      if(avoid?.(px,pz))continue;
      const h=this.settle().ray(px,from??300,pz,0,-1,0,600,{});
      if(!h||h.ny<flat||(h.code&15)!==0)continue;
      if(this.waters.some(w=>h.y<w.y+.15&&w.inside(px,pz)))continue;
      if(this.taken(px,pz,h.y,gap))continue;
      if(this.props.some(b=>b.kind!=='tuft'&&(b.x-px)**2+(b.z-pz)**2<gap*gap&&Math.abs(b.y-h.y)<5))continue;
      if(this.objects.some(b=>(b.x-px)**2+(b.z-pz)**2<Math.max(4,gap*gap*.7)&&Math.abs(b.y-h.y)<5))continue;
      const c=Array.isArray(color)?color[Math.floor(this.rand()*color.length)]:color;
      this.prop(kind,px,pz,{y:h.y,scale:lerp(scale[0],scale[1],this.rand()),color:c,sink});made++;
    }
    return made;
  }
  coins(points,n,o={}){
    const p=new Path(points.map(([x,z,y])=>[x,y??0,z]),{step:.4,closed:o.closed});
    for(let i=0;i<n;i++){
      const q=p.at(p.length*(o.closed?i/n:n>1?i/(n-1):0)).p;
      if(points[0].length>2)this.put('coin',q[0],q[1],q[2]);else this.on('coin',q[0],q[2],{from:o.from});
    }
  }
  coinRing(x,z,r,n,o={}){for(let i=0;i<n;i++)this.on('coin',x+r*Math.sin(i*TAU/n),z+r*Math.cos(i*TAU/n),o);}
  // ---- ground -----------------------------------------------------------
  terrain({size,step,edge,height,color,path=()=>0,lip='#4bbd4a',rock='#dfa06a',depth=60}){
    const L=Math.ceil(size/step),W=2*L+1,ids=new Int32Array(W*W).fill(-1),px=[],pz=[],pts=[];
    const inside=(x,z)=>Math.hypot(x,z)<=edge(Math.atan2(x,z));
    const grid=(i,j)=>inside((i-L)*step,(j-L)*step);
    for(let j=0;j<W;j++)for(let i=0;i<W;i++){
      let x=(i-L)*step,z=(j-L)*step;
      if(!grid(i,j)){
        let near=false;
        for(let a=-1;a<=1&&!near;a++)for(let b=-1;b<=1;b++)if(i+a>=0&&j+b>=0&&i+a<W&&j+b<W&&grid(i+a,j+b)){near=true;break;}
        if(!near)continue;
        const a=Math.atan2(x,z),r=edge(a);x=Math.sin(a)*r;z=Math.cos(a)*r;
      }
      ids[j*W+i]=pts.length;pts.push([x,height(x,z),z]);
    }
    const acc=pts.map(()=>[0,0,0]),faces=[];
    const face=(a,b,c)=>{
      const g=cross(sub(pts[b],pts[a]),sub(pts[c],pts[a]));if(g[1]<1e-4)return;
      for(const k of [a,b,c]){acc[k][0]+=g[0];acc[k][1]+=g[1];acc[k][2]+=g[2];}
      faces.push([a,b,c]);
    };
    for(let j=0;j<W-1;j++)for(let i=0;i<W-1;i++){
      const a=ids[j*W+i],b=ids[j*W+i+1],c=ids[(j+1)*W+i+1],d=ids[(j+1)*W+i];
      const q=[a,b,c,d];
      if(q.includes(-1)){
        const k=q.filter(v=>v>=0);if(k.length===3)face(k[0],k[2],k[1]);continue;
      }
      if(Math.abs(pts[a][1]-pts[c][1])<Math.abs(pts[b][1]-pts[d][1])){face(a,c,b);face(a,d,c);}
      else{face(a,d,b);face(b,d,c);}
    }
    // Hand the vertices to the forge as one smooth patch.
    const n=acc.map(unit),f=this.f;
    f.surface(pts,n,faces,{look:'land',color:(p,m)=>color(p[0],p[2],p[1],m),uv:p=>[p[0],p[1]],weight:p=>path(p[0],p[2]),steep:(p,m)=>smooth(.84,.58,m[1])});
    // Soft lip and hanging rock under the whole coastline.
    const segs=200,E=u=>edge(u*TAU),H=u=>{const a=u*TAU,r=E(u)*.999;return height(Math.sin(a)*r,Math.cos(a)*r);};
    const ring=(prof,o)=>f.grid(segs,prof.length-1,(u,v)=>{
      const [k,y,q=0]=prof[Math.round(v*(prof.length-1))],a=u*TAU,r=E(u)*k+q;
      return [Math.sin(a)*r,H(u)+y,Math.cos(a)*r];
    },o);
    ring([[1,-2.6,-1.4],[1,-2,-.3],[1,-1.1,.5],[1,-.3,.45],[1,.06,-.25]],{color:lip,look:'plain'});
    f.grid(segs,9,(u,v)=>{
      const a=u*TAU,t=1-v,k=[0,.3,.52,.7,.82,.9,.95,.975,.985,.99][Math.round(v*9)],y=-depth*(t**1.7);
      const w=1+.13*(noise(Math.sin(a)*4+t*3,Math.cos(a)*4+9)-.5)*Math.min(1,t*4);
      return [Math.sin(a)*(E(u)*k*w-1),H(u)*(1-t)-2+y,Math.cos(a)*(E(u)*k*w-1)];
    },{color:rock,look:'rock',uv:(u,v,p)=>[u*200,p[1]]});
  }
  water(o){this.waters.push(o);return o;}
  // ---- tracks and flights -----------------------------------------------
  rail(points,{closed=false,color='#ffb72b',posts=true,...o}={}){
    const path=points instanceof Path?points:new Path(points,{closed,step:.6});
    const c=[0,1,2].map(i=>path.p.reduce((s,p)=>s+p[i],0)/path.n),radius=Math.max(...path.p.map(p=>len(sub(p,c))));
    const a={type:'rail',id:'rail-'+this.rails.length,path,c,R:radius,...o};this.rails.push(a);
    const circle=(r,dx,dy)=>Array.from({length:7},(_,i)=>[dx+r*Math.sin(i*TAU/6),dy+r*Math.cos(i*TAU/6)]);
    this.f.ghost(f=>{
      f.sweep(path,circle(.15,0,-.14),{smooth:true,color,step:1.4,flip:false});
      f.sweep(path,circle(.055,0,-.4),{smooth:true,color:'#fff6df',step:2,flip:false});
      for(let s=1;s<path.length;s+=3.2){const q=path.at(s);f.rod(add(q.p,q.u,-.42),add(q.p,q.u,-.2),.05,{color:'#fff6df',segs:5,caps:false});}
      if(posts)for(let s=4;s<path.length-2;s+=posts===true?13:posts){
        const q=path.at(s),h=this.collider.ray(q.p[0],q.p[1]-1,q.p[2],0,-1,0,26,{});
        if(h)f.rod([q.p[0],h.y-.3,q.p[2]],[q.p[0],q.p[1]-.4,q.p[2]],.13,{color:'#e8ecff',segs:7,r2:.09});
        else f.at({x:q.p[0],y:q.p[1]-.55,z:q.p[2]},f=>f.ball(0,0,0,.32,{color,segs:8,rows:6}));
      }
    });
    return a;
  }
  arc(from,to,{lift=14,upA=[0,1,0],upB=[0,1,0],bend=[0,0,0],outA=null,outB=null}={}){
    const d=len(sub(to,from)),a=add(from,outA||upA,lift+d*.12),b=add(to,outB||upB,lift*.9+d*.12),raw=[],ups=[];
    for(let i=0;i<=60;i++){
      const t=i/60,m=1-t,k=[m*m*m,3*m*m*t,3*m*t*t,t*t*t];
      raw.push([0,1,2].map(q=>k[0]*from[q]+k[1]*(a[q]+bend[q])+k[2]*(b[q]+bend[q])+k[3]*to[q]));
      const s=smooth(.15,.92,t);let u=[0,1,2].map(q=>lerp(upA[q],upB[q],s));
      if(dot(upA,upB)<-.85){const side=unit(cross(sub(to,from),upA));const g=s*Math.PI;u=add([upA[0]*Math.cos(g),upA[1]*Math.cos(g),upA[2]*Math.cos(g)],cross(side,upA),Math.sin(g));}
      ups.push(unit(u));
    }
    return Path.from(raw,ups,.7);
  }
  launch(from,to,o={}){
    const path=o.path||this.arc(add(from.p,from.up||[0,1,0],.4),add(to.p,to.up||[0,1,0],1.1),{upA:from.up,upB:to.up,...o});
    const {path:_,lift,bend,outA,outB,...rest}=o;
    this.keep(from.p[0],from.p[2],3);
    return this.put('launch',from.p[0],from.p[1],from.p[2],{up:from.up||[0,1,0],path,kind:'star',...rest});
  }
  // A vertical loop that shifts sideways. The ride follows its centre line.
  loop(x,y,z,yaw,{r=9,shift=7,width=2.6,color='#ff8f5a',edge='#fff3d0'}={}){
    const b=basis([0,1,0],yaw),F=[-b.Z[0],0,-b.Z[2]],S=b.X,raw=[],ups=[],lead=3;
    const P=(f,h,s)=>[x+F[0]*f+S[0]*s,y+h,z+F[2]*f+S[2]*s];
    for(let i=0;i<5;i++){raw.push(P(-lead+i*lead/5,0,0));ups.push([0,1,0]);}
    for(let i=0;i<=72;i++){
      const t=i/72,a=t*TAU,s=shift*smooth(.12,.88,t);
      raw.push(P(r*Math.sin(a),r*(1-Math.cos(a)),s));ups.push(unit(sub(P(0,r,s),raw[raw.length-1])));
    }
    for(let i=1;i<=5;i++){raw.push(P(i*lead/5,0,shift));ups.push([0,1,0]);}
    const path=Path.from(raw,ups,.6),w=width+.7;
    this.f.ghost(f=>f.sweep(path,[[-w,-.55,edge],[-w,.35,edge],[-w+.45,.35,edge],[-w+.5,-.02,color,'check'],[w-.5,-.02,edge],[w-.45,.35,edge],[w,.35,edge],[w,-.55,color],[-w,-.55,edge]],{step:1.2,from:lead*.8,to:path.length-lead*.8}));
    const a={type:'loop',path,width,start:path.at(0),exit:P(lead,0,shift)};this.loops.push(a);return a;
  }
  // ---- buildings --------------------------------------------------------
  house(x,z,yaw,o={}){
    const y=o.y??this.ground(x,z,o.from)-.06,{w=6,d=5.4,h=3.5,wall='#fff1cf',roof='#ff6257',trim='#b46a3e',door='#6fb0e8',glow='#ffe9a0'}=o;
    this.keep(x,z,Math.hypot(w,d)*.62*(o.scale||1));
    this.f.at({x,y,z,yaw,scale:o.scale},f=>{
      f.box(0,-.8,0,w+.5,1.12,d+.5,{color:'#c9bfb2',look:'stone',bevel:.12});
      f.box(0,.3,0,w,h,d,{color:wall,bevel:.12});
      const e=.75,p=2.7*(o.pitch||1),H=.3+h,hw=w/2+e;
      const run=new Path([[0,H,d/2+.7],[0,H,-d/2-.7]],{step:1});
      f.sweep(run,[[-hw,-.32,roof],[-hw,-.02,roof,'tile'],[0,p,roof,'tile'],[hw,-.02,roof],[hw,-.32,trim],[0,p-.42,trim],[-hw,-.32,trim]],{step:d+1.4});
      for(const s of [1,-1]){
        // Gable triangle and eave boards.
        f.grid(2,1,(u,v)=>[(u-.5)*w,H-.05+v*(u===.5?p-.45:0),s*(d/2-.02)],{color:wall,flip:s<0,solid:false});
        f.sweep(new Path([[0,H,s*(d/2+.72)],[0,H,s*(d/2+.58)]].reverse()[0][2]>0?[[0,H,s*(d/2+.74)],[0,H,s*(d/2+.56)]]:[[0,H,s*(d/2+.56)],[0,H,s*(d/2+.74)]],{step:.2}),[[-hw,-.4],[-hw,0],[0,p+.05],[hw,0],[hw,-.4],[0,p-.42],[-hw,-.4]],{color:'#fff7e4',step:1,caps:true,solid:false});
      }
      f.ghost(f=>{
        f.box(0,.3,d/2+.05,1.5,2.15,.18,{color:trim,bevel:.05});f.box(0,.3,d/2+.11,1.16,1.95,.16,{color:door,bevel:.05});
        f.ball(.36,1.2,d/2+.23,.075,{color:'#ffe27a',segs:8,rows:6});
        f.box(0,.12,d/2+.75,1.9,.24,1,{color:'#d8cdbd',look:'stone',bevel:.05});
        for(const [wx,wz,r] of [[-w*.32,d/2,0],[w*.32,d/2,0],[w/2,0,Math.PI/2],[-w/2,0,-Math.PI/2],[0,-d/2,Math.PI]])f.at({x:wx,y:1.55,z:wz,yaw:r},f=>{
          f.box(0,0,.02,1.02,1.12,.14,{color:'#ffffff',bevel:.04});f.box(0,.13,.06,.78,.86,.12,{color:glow,look:'glow',bevel:.02});
          f.box(0,.13,.1,.07,.86,.1,{color:'#ffffff',bevel:0});f.box(0,.52,.1,.78,.07,.1,{color:'#ffffff',bevel:0});
          f.box(0,-.2,.18,1.16,.24,.34,{color:trim,bevel:.03});
          for(let i=-2;i<=2;i++)f.ball(i*.21,.08,.24,.13,{color:['#ff7fa8','#fff06a','#ff9f4a'][(i+2)%3],segs:6,rows:4});
        });
        f.ball(0,H+p*.36,d/2+.02,.34,{rz:.1,color:'#ffe27a',segs:12,rows:8});
      });
      f.box(w*.27,H+p*.35,-d*.2,.75,1.9,.75,{color:'#d98f6a',look:'stone'});f.box(w*.27,H+p*.35+1.8,-d*.2,.95,.25,.95,{color:'#fff1da'});
      o.extra?.(f);
    });
    return y;
  }
  // Rounded cottage with a cap roof. The village signature.
  capHouse(x,z,yaw,o={}){
    const y=o.y??this.ground(x,z,o.from)-.08,{r=2.7,h=2.7,cap='#ff5b57',wall='#fff4da',door='#8c5a38',dots=true}=o;
    this.keep(x,z,(r+1.9)*(o.scale||1));
    this.f.at({x,y,z,yaw,scale:o.scale},f=>{
      f.lathe([[r*1.06,-.5],[r*1.08,.35],[r*.98,.42]],{color:'#c7bdb1',look:'stone',segs:22});
      f.lathe([[r*.98,.38],[r*1.02,h*.5],[r*.88,h],[r*.8,h+.4]],{color:wall,smooth:true,segs:24});
      f.lathe([[r*.8,h-.02],[r*1.6,h-.12]],{color:'#ffe9c4',segs:24});
      f.lathe([[r*1.6,h-.12],[r*1.7,h+.28],[r*1.52,h+1.1],[r*1.08,h+1.95],[r*.5,h+2.5],[0,h+2.66]],{color:cap,smooth:true,segs:28});
      f.ghost(f=>{
        if(dots)for(const [a,t,s] of [[.5,.72,.52],[1.9,.5,.42],[3,.78,.55],[4.3,.55,.46],[5.4,.76,.4],[0,.05,.5]]){
          const R=lerp(r*.3,r*1.5,t),Y=h+2.55-t*t*1.9;f.at({x:R*Math.sin(a),y:Y,z:R*Math.cos(a),up:unit([Math.sin(a)*t*1.1,1.1-t*.55,Math.cos(a)*t*1.1])},f=>f.ball(0,0,0,s,{ry:.1,color:'#fffaf0',segs:12,rows:6}));
        }
        f.at({z:r*.95},f=>{
          f.box(0,.2,0,1.5,1.62,.34,{color:'#fffaf0',bevel:.06});f.ball(0,1.8,.02,.75,{rz:.17,color:'#fffaf0'});
          f.box(0,.2,.1,1.14,1.6,.26,{color:door,look:'plank',bevel:.04});f.ball(0,1.8,.1,.57,{rz:.13,color:door});
          f.ball(.32,1.15,.27,.07,{color:'#ffd84a',segs:8,rows:6});f.box(0,.08,.6,1.7,.2,1,{color:'#d8cdbd',look:'stone'});
        });
        for(const a of [1.15,-1.15,Math.PI])f.at({x:Math.sin(a)*r*.97,y:1.75,z:Math.cos(a)*r*.97,yaw:a},f=>{
          f.ball(0,0,0,.52,{rz:.14,color:'#fffaf0'});f.ball(0,0,.08,.4,{rz:.1,color:'#ffe58c',look:'glow'});f.box(0,-.4,.17,.06,.8,.05,{color:'#fffaf0',bevel:0});f.box(0,-.03,.17,.8,.06,.05,{color:'#fffaf0',bevel:0});
        });
      });
      f.lathe([[.3,h+1.5],[.3,h+3],[.42,h+3],[.42,h+3.25],[0,h+3.25]],{x:r*.7,z:-r*.4,color:'#e7a27d',segs:12});
      o.extra?.(f);
    });
    return y;
  }
  tower(x,z,yaw,o={}){
    const y=o.y??this.ground(x,z,o.from)-.4,{r=2.4,h=10,wall='#f5ead6',roof='#5a8df0'}=o;
    this.keep(x,z,r+1.2);
    this.f.at({x,y,z,yaw},f=>{
      f.lathe([[r*1.22,0],[r*1.1,.9],[r,1.2],[r*.94,h],[r*1.22,h+.5],[r*1.22,h+1.5],[r*1.02,h+1.5],[r*1.02,h+1]],{color:wall,look:'stone',segs:18,wrap:Math.round(r*6)});
      f.lathe([[r*.95,h+1.1],[r*.95,h+2.5],[r*1.35,h+2.4],[r*.62,h+4.4],[.12,h+6.3],[0,h+6.4]],{color:roof,look:'tile',segs:18});
      f.ghost(f=>{
        f.ball(0,h+6.6,0,.3,{color:'#ffd43a'});
        for(let i=0;i<9;i++)f.at({x:Math.sin(i*TAU/9)*r*1.12,y:h+1.5,z:Math.cos(i*TAU/9)*r*1.12,yaw:i*TAU/9},f=>f.box(0,0,0,.6,.42,.3,{color:wall}));
        for(const [a,k] of [[0,.35],[2.1,.55],[-2.1,.55],[0,.76]])f.at({x:Math.sin(a)*r*.98,y:h*k,z:Math.cos(a)*r*.98,yaw:a},f=>{f.box(0,0,0,.72,1.15,.2,{color:'#fffaf0'});f.ball(0,1.15,0,.36,{rz:.1,color:'#fffaf0'});f.box(0,.12,.06,.46,.98,.18,{color:'#ffe58c',look:'glow'});});
      });
    });
    return y;
  }
  arch(x,z,yaw,o={}){
    const y=o.y??this.ground(x,z,o.from)-.3,{w=7,h=5.4,color='#fff1d6',trim='#ff7a59',look='stone',t=1.1}=o;
    this.keep(x,z,w/2+1);
    this.f.at({x,y,z,yaw},f=>{
      for(const s of [-1,1]){
        f.box(s*w/2,0,0,t+.5,.8,t+.5,{color:'#cfc2ae',look:'stone'});f.box(s*w/2,.7,0,t,h-1.2,t,{color,look});
        f.box(s*w/2,h-.6,0,t+.35,.4,t+.35,{color:trim});
      }
      const pts=Array.from({length:13},(_,i)=>{const a=Math.PI*i/12;return [-(w/2)*Math.cos(a),h-.3+(o.rise??1.9)*Math.sin(a),0];});
      f.sweep(new Path(pts,{step:.4}),[[-t/2,-.45,trim],[-t/2,.5,color],[t/2,.5,trim],[t/2,-.45,color],[-t/2,-.45,color]],{step:.8,caps:true});
      o.extra?.(f,h+(o.rise??1.9));
    });
  }
  lamps(list,o={}){for(const [x,z] of list)this.prop('lamp',x,z,{yaw:0,...o});}
  // A fence that follows the ground between corner points.
  fence(points,o={}){
    const path=new Path(points.map(([x,z])=>[x,0,z]),{step:.4,closed:o.closed}),n=Math.max(1,Math.round(path.length/1.7)),tops=[];
    for(let i=0;i<=n;i++){const q=path.at(path.length*i/n).p;tops.push([q[0],this.ground(q[0],q[2],o.from),q[2]]);}
    const color=o.color||'#ffd08a';
    this.f.ghost(f=>{
      for(const p of tops){this.keep(p[0],p[2],.5);f.box(p[0],p[1]-.2,p[2],.24,1.14,.24,{color,bevel:.05});f.ball(p[0],p[1]+.98,p[2],.17,{color:'#fff2d2',segs:8,rows:5});}
      for(let i=0;i<n;i++)for(const h of [.36,.72])f.rod(add(tops[i],[0,1,0],h),add(tops[i+1],[0,1,0],h),.07,{color:o.bar||'#cf8650',segs:6,caps:false});
    });
    this.f.proxy(f=>{for(let i=0;i<n;i++){
      const a=tops[i],b=tops[i+1],d=unit(sub([b[0],0,b[2]],[a[0],0,a[2]])),s=[-d[2]*.12,0,d[0]*.12];
      for(const k of [1,-1])f.grid(1,1,(u,v)=>{const e=u?b:a;return [e[0]+s[0]*k,e[1]-.2+v*1.2,e[2]+s[2]*k];},{flip:k<0});
    }});
  }
  bridge(a,b,o={}){
    const w=o.w||3,sag=o.sag??.5,path=new Path(Array.from({length:7},(_,i)=>{const t=i/6;return [lerp(a[0],b[0],t),lerp(a[1],b[1],t)-sag*Math.sin(Math.PI*t)*(1),lerp(a[2],b[2],t)];}),{step:.5});
    this.f.sweep(path,[[-w/2,-.3,'#a8673c'],[-w/2,0,o.color||'#e9ad69','plank'],[w/2,0,'#a8673c'],[w/2,-.3,'#8d5531'],[-w/2,-.3]],{step:1.2,caps:true});
    this.f.ghost(f=>{for(const s of [-1,1]){
      const n=Math.max(2,Math.round(path.length/2.6)),P=i=>{const q=path.at(path.length*i/n);return add(q.p,q.r,s*w/2);};
      for(let i=0;i<=n;i++){const p=P(i);f.rod(add(p,[0,1,0],-.2),add(p,[0,1,0],1.05),.11,{color:'#fff0cf',segs:7});if(i<n)for(const h of [.45,.95])f.rod(add(p,[0,1,0],h),add(P(i+1),[0,1,0],h),.055,{color:'#ff8a66',segs:5,caps:false});}
    }});
    return path;
  }
  stairs(x,y,z,yaw,{w=4,rise=3,run=5,color='#e8dcc6'}={}){
    const n=Math.ceil(rise/.32);this.keep(x-Math.sin(yaw)*run*.4,z-Math.cos(yaw)*run*.4,Math.max(w,run)*.6);
    this.f.at({x,y,z,yaw},f=>{
      f.ghost(f=>{for(let i=0;i<n;i++)f.box(0,-.4,-run*(i+.5)/n,w,rise*(i+1)/n+.4,run/n+.02,{color,look:'stone',bevel:.04});for(const s of [-1,1])f.sweep(new Path([[s*(w/2+.25),.35,.2],[s*(w/2+.25),rise+.35,-run]],{step:1}),[[-.25,-.7],[-.25,0],[.25,0],[.25,-.7],[-.25,-.7]],{color:'#fff4dc',caps:true});});
      f.proxy(f=>f.sweep(new Path([[0,0,.1],[0,rise,-run]],{step:run*1.2}),[[-w/2,-1.5],[-w/2,0],[w/2,0],[w/2,-1.5],[-w/2,-1.5]],{caps:true}));
    });
  }
  finish(extra={}){
    this.settle();
    for(const o of this.objects)if(!o.up)o.up=[0,1,0];
    return Object.assign(this,extra);
  }
}
