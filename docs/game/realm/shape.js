// Pure geometry for the large worlds. The same triangles are drawn and walked
// on. Nothing here touches the DOM or three.js, so tests can run it directly.
export const TAU=Math.PI*2;
export const clamp=(a,l,h)=>Math.max(l,Math.min(a,h));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const len=a=>Math.hypot(a[0],a[1],a[2]);
export const unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];};

// Colours are written as sRGB hex and stored in linear space.
const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const swatches=new Map();
export function rgb(c){
  if(typeof c!=='string')return c;
  let v=swatches.get(c);
  if(!v){
    const n=parseInt(c.length===4?c[1]+c[1]+c[2]+c[2]+c[3]+c[3]:c.slice(1),16);
    v=[n>>16&255,n>>8&255,n&255].map(k=>linear(k/255));
    swatches.set(c,v);
  }
  return v;
}
export const blend=(a,b,t)=>{a=rgb(a);b=rgb(b);return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];};

export function dice(seed){
  return ()=>{
    seed=seed+0x6D2B79F5|0;
    let t=Math.imul(seed^seed>>>15,1|seed);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
function hash(x,y){
  let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;
  h=Math.imul(h^h>>>13,1274126177);
  return ((h^h>>>16)>>>0)/4294967296;
}
// Smooth value noise in 0..1.
export function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const a=u*u*(3-2*u),b=v*v*(3-2*v);
  return lerp(lerp(hash(i,j),hash(i+1,j),a),lerp(hash(i,j+1),hash(i+1,j+1),a),b);
}
export const fbm=(x,y)=>noise(x,y)*.57+noise(x*2.1+7,y*2.1-3)*.29+noise(x*4.3-11,y*4.3+5)*.14;

// Right-handed basis with `up` as Y. yaw=0 faces -Z when up is +Y.
export function basis(up=[0,1,0],yaw=0){
  const ref=Math.abs(up[1])>.999?[0,0,up[1]>0?1:-1]:[0,1,0];
  let x,z;
  if(up[1]>.999){x=[1,0,0];z=[0,0,1];}
  else{x=unit(cross(ref,up));z=cross(x,up);}
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {X:[x[0]*c-z[0]*s,x[1]*c-z[1]*s,x[2]*c-z[2]*s],U:up,Z:[x[0]*s+z[0]*c,x[1]*s+z[1]*c,x[2]*s+z[2]*c]};
}

// Arc-length parametrised curve with a transported up vector.
export class Path{
  constructor(points,{closed=false,step=.5,ups=null}={}){
    this.closed=closed;
    const raw=[],n=points.length,seg=closed?n:n-1;
    const at=i=>closed?points[(i+n)%n]:points[clamp(i,0,n-1)];
    for(let i=0;i<seg;i++){
      const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
      const k=Math.max(4,Math.ceil(len(sub(c,b))/step*1.5));
      for(let j=0;j<k;j++){
        const t=j/k,t2=t*t,t3=t2*t,p=[];
        for(let q=0;q<Math.min(b.length,c.length);q++){
          const A=a[q]??b[q],D=d[q]??c[q];
          p.push(.5*(2*b[q]+(c[q]-A)*t+(2*A-5*b[q]+4*c[q]-D)*t2+(3*b[q]-A-3*c[q]+D)*t3));
        }
        raw.push(p);
      }
    }
    raw.push(closed?raw[0].slice():points[n-1].slice());
    this._resample(raw,step,ups);
  }
  static from(raw,ups,step=.5){
    const p=Object.create(Path.prototype);p.closed=false;p._resample(raw,step,ups);return p;
  }
  _resample(raw,step,ups){
    const cum=[0];
    for(let i=1;i<raw.length;i++)cum.push(cum[i-1]+Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1],raw[i][2]-raw[i-1][2]));
    this.length=cum[cum.length-1];
    const n=this.n=Math.max(2,Math.round(this.length/step)+1);
    this.step=this.length/(n-1);
    this.p=[];this.t=[];this.u=[];this.extra=[];
    let k=0;
    for(let i=0;i<n;i++){
      const s=i*this.step;
      while(k<cum.length-2&&cum[k+1]<s)k++;
      const f=clamp((s-cum[k])/((cum[k+1]-cum[k])||1),0,1),a=raw[k],b=raw[k+1];
      this.p.push([lerp(a[0],b[0],f),lerp(a[1],b[1],f),lerp(a[2],b[2],f)]);
      this.extra.push(a.length>3?lerp(a[3],b[3],f):0);
      if(ups)this.u.push(unit([0,1,2].map(q=>lerp(ups[k][q],ups[k+1][q],f))));
    }
    for(let i=0;i<n;i++){
      const a=this.p[i?i-1:this.closed?n-2:0],b=this.p[i<n-1?i+1:this.closed?1:n-1];
      this.t.push(unit(sub(b,a)));
    }
    for(let i=0;i<n;i++){
      const t=this.t[i],u=ups?this.u[i]:[0,1,0],d=dot(u,t);
      let v=unit(add(u,t,-d));
      if(this.extra[i]){
        // Fourth coordinate banks the road, in radians.
        const r=cross(t,v),c=Math.cos(this.extra[i]),s=Math.sin(this.extra[i]);
        v=[v[0]*c+r[0]*s,v[1]*c+r[1]*s,v[2]*c+r[2]*s];
      }
      this.u[i]=v;
    }
  }
  at(s,o={}){
    if(this.closed)s=((s%this.length)+this.length)%this.length;
    const f=clamp(s/this.step,0,this.n-1),i=Math.min(this.n-2,Math.floor(f)),k=f-i;
    const mixv=(a,b)=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];
    o.p=mixv(this.p[i],this.p[i+1]);o.t=unit(mixv(this.t[i],this.t[i+1]));o.u=unit(mixv(this.u[i],this.u[i+1]));
    o.r=cross(o.t,o.u);
    return o;
  }
  // Closest sample. A hint limits the search, which keeps crossings distinct.
  nearest(x,y,z,hint=null,reach=16){
    let a=0,b=this.n-1,best=Infinity,at=0;
    if(hint!==null){const c=Math.round(hint/this.step),r=Math.ceil(reach/this.step);a=Math.max(0,c-r);b=Math.min(b,c+r);}
    for(let i=a;i<=b;i++){
      const q=this.p[i],d=(q[0]-x)**2+(q[1]-y)**2+(q[2]-z)**2;
      if(d<best){best=d;at=i;}
    }
    // Refine between neighbours by projecting on the tangent.
    const q=this.p[at],t=this.t[at],s=(x-q[0])*t[0]+(y-q[1])*t[1]+(z-q[2])*t[2];
    return {s:clamp(at*this.step+clamp(s,-this.step,this.step),0,this.length),d:Math.sqrt(best)};
  }
}

// Shader pattern codes. See paint.js.
export const LOOK={plain:0,land:1,stone:2,road:3,slick:4,plank:5,check:6,tile:7,glow:8,rock:9,snow:10};
// Physical surfaces.
export const FLOOR={ground:0,ice:1,slide:2,bounce:3,stick:4};

const CHUNK=46;
class Patch{
  constructor(){this.pos=[];this.nor=[];this.col=[];this.uv=[];this.surf=[];this.idx=[];}
  vert(x,y,z,nx,ny,nz,c,u=0,v=0,look=0,w=0,st=0){
    this.pos.push(x,y,z);this.nor.push(nx,ny,nz);this.col.push(c[0],c[1],c[2]);
    this.uv.push(u,v);this.surf.push(look,w,st);
    return this.pos.length/3-1;
  }
  tri(a,b,c){this.idx.push(a,b,c);}
  quad(a,b,c,d){this.idx.push(a,b,c,a,c,d);}
}

export class Forge{
  constructor(){
    this.chunks=new Map();this.tris=[];this.codes=[];this.power=[0];
    this.origin=[0,0,0];this.X=[1,0,0];this.U=[0,1,0];this.Z=[0,0,1];this.scale=1;
    this.mode={draw:true,solid:true};
  }
  // Run a builder in a local frame. Nesting is supported.
  at(o,fn){
    const old=[this.origin,this.X,this.U,this.Z,this.scale];
    const b=basis(o.up,o.yaw||0),turn=v=>this.dir(v);
    this.origin=this.point([o.x||0,o.y||0,o.z||0]);
    const f=[b.X,b.U,b.Z].map(turn);
    [this.X,this.U,this.Z]=f;this.scale=old[4]*(o.scale||1);
    fn(this);
    [this.origin,this.X,this.U,this.Z,this.scale]=old;
    return this;
  }
  only(mode,fn){const old=this.mode;this.mode={...old,...mode};fn(this);this.mode=old;return this;}
  proxy(fn){return this.only({draw:false,solid:true},fn);}
  ghost(fn){return this.only({solid:false},fn);}
  dir(v){const {X,U,Z}=this;return [X[0]*v[0]+U[0]*v[1]+Z[0]*v[2],X[1]*v[0]+U[1]*v[1]+Z[1]*v[2],X[2]*v[0]+U[2]*v[1]+Z[2]*v[2]];}
  point(v){return add(this.origin,this.dir(v),this.scale);}
  bouncy(power){let i=this.power.indexOf(power);if(i<0){i=this.power.length;this.power.push(power);}return FLOOR.bounce+i*16;}
  commit(patch,o={}){
    const {pos,nor,col,uv,surf,idx}=patch,n=pos.length/3;
    const P=new Array(n),N=new Array(n);
    for(let i=0;i<n;i++){
      P[i]=this.point([pos[3*i],pos[3*i+1],pos[3*i+2]]);
      N[i]=this.dir([nor[3*i],nor[3*i+1],nor[3*i+2]]);
    }
    const solid=o.solid??this.mode.solid,draw=(o.draw??true)&&this.mode.draw;
    const code=typeof solid==='number'?solid:o.floor??FLOOR.ground;
    const layer=o.layer||'';
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2],A=P[a],B=P[b],C=P[c];
      if(solid!==false){
        const g=cross(sub(B,A),sub(C,A)),l=len(g);
        if(l>1e-7){
          this.tris.push(A[0],A[1],A[2],B[0],B[1],B[2],C[0],C[1],C[2],g[0]/l,g[1]/l,g[2]/l);
          this.codes.push(code);
        }
      }
      if(!draw)continue;
      const key=this.single?layer:layer+Math.floor((A[0]+B[0]+C[0])/3/CHUNK)+','+Math.floor((A[1]+B[1]+C[1])/3/90)+','+Math.floor((A[2]+B[2]+C[2])/3/CHUNK);
      let ch=this.chunks.get(key);
      if(!ch||ch.n>10200){
        if(ch)this.chunks.set(key+'#'+this.chunks.size,ch);
        ch={pos:[],nor:[],col:[],uv:[],surf:[],idx:[],n:0,layer,map:null,owner:null};this.chunks.set(key,ch);
      }
      if(ch.owner!==patch){ch.owner=patch;ch.map=new Map();}
      for(const k of [a,b,c]){
        let j=ch.map.get(k);
        if(j===undefined){
          j=ch.n++;ch.map.set(k,j);
          ch.pos.push(P[k][0],P[k][1],P[k][2]);ch.nor.push(N[k][0],N[k][1],N[k][2]);
          ch.col.push(col[3*k],col[3*k+1],col[3*k+2]);ch.uv.push(uv[2*k],uv[2*k+1]);
          ch.surf.push(surf[3*k],surf[3*k+1],surf[3*k+2]);
        }
        ch.idx.push(j);
      }
    }
    return this;
  }
  // Parametric surface. fn(u,v) returns a point, and normals are averaged
  // from the welded faces, so poles and seams stay smooth.
  grid(nu,nv,fn,o={}){
    const patch=new Patch(),look=LOOK[o.look]??0;
    const pts=[],acc=[],keys=new Map(),id=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const p=fn(i/nu,j/nv,i,j);pts.push(p);
      const k=Math.round(p[0]*500)+'_'+Math.round(p[1]*500)+'_'+Math.round(p[2]*500);
      if(!keys.has(k)){keys.set(k,acc.length);acc.push([0,0,0]);}
      id.push(keys.get(k));
    }
    const W=nu+1,faces=[];
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
      const a=j*W+i,b=a+1,c=a+W+1,d=a+W;
      for(const f of (o.flip?[[a,c,b],[a,d,c]]:[[a,b,c],[a,c,d]])){
        if(id[f[0]]===id[f[1]]||id[f[1]]===id[f[2]]||id[f[0]]===id[f[2]])continue;
        const g=cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]));
        for(const k of f){const q=acc[id[k]];q[0]+=g[0];q[1]+=g[1];q[2]+=g[2];}
        faces.push(f);
      }
    }
    pts.forEach((p,k)=>{
      const n=unit(acc[id[k]]),i=k%W,j=(k-i)/W,u=i/nu,v=j/nv;
      const c=rgb(typeof o.color==='function'?o.color(u,v,p,n):o.color||'#ffffff');
      const q=o.uv?o.uv(u,v,p):[u,v],w=o.weight?o.weight(u,v,p,n):0,st=o.steep?o.steep(u,v,p,n):0;
      patch.vert(p[0],p[1],p[2],n[0],n[1],n[2],c,q[0],q[1],look,w,st);
    });
    for(const f of faces)patch.tri(...f);
    return this.commit(patch,o);
  }
  surface(pts,normals,faces,o){
    const patch=new Patch(),look=LOOK[o.look]??0;
    pts.forEach((p,i)=>{const n=normals[i],q=o.uv(p);patch.vert(p[0],p[1],p[2],n[0],n[1],n[2],rgb(o.color(p,n)),q[0],q[1],look,o.weight(p,n),o.steep(p,n));});
    for(const f of faces)patch.tri(...f);
    return this.commit(patch,o);
  }
  // Soft-edged box. y is the bottom. The bevel shares face normals, which
  // rounds the shading without extra vertices.
  box(x,y,z,w,h,d,o={}){
    const patch=new Patch(),look=LOOK[o.look]??0,b=Math.min(o.bevel??.07,w/2.1,h/2.1,d/2.1);
    const H=[w/2,h/2,d/2],C=[x,y+h/2,z],yaw=o.yaw||0,cy=Math.cos(yaw),sy=Math.sin(yaw),v=[];
    const main=rgb(o.color||'#ffffff'),cap=rgb(o.top||o.color||'#ffffff');
    for(let a=0;a<3;a++)for(const s of [1,-1]){
      const p=(a+1)%3,q=(a+2)%3;
      for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const c=[0,0,0],n=[0,0,0];c[a]=s*H[a];c[p]=i*(H[p]-b);c[q]=j*(H[q]-b);n[a]=s;
        const uvv=a===1?[c[0],c[2]]:[c[a===0?2:0]*s,c[1]+h/2];
        const taper=o.taper&&c[1]>0?1-o.taper:1;
        const px=c[0]*taper,pz=c[2]*taper;
        v.push(patch.vert(C[0]+px*cy+pz*sy,C[1]+c[1],C[2]-px*sy+pz*cy,n[0]*cy+n[2]*sy,n[1],-n[0]*sy+n[2]*cy,a===1&&s>0?cap:main,uvv[0],uvv[1],look));
      }
    }
    const id=(a,s,i,j)=>v[a*8+(s>0?0:4)+(j<0?(i<0?0:1):(i<0?3:2))];
    const push=(q,ref)=>{
      // Orient by the outward reference instead of tracking parity by hand.
      const g=k=>[patch.pos[3*k],patch.pos[3*k+1],patch.pos[3*k+2]];
      const n=cross(sub(g(q[1]),g(q[0])),sub(g(q[2]),g(q[0])));
      const world=[ref[0]*cy+ref[2]*sy,ref[1],-ref[0]*sy+ref[2]*cy];
      if(dot(n,world)<0)q.reverse();
      if(q.length===4)patch.quad(...q);else patch.tri(...q);
    };
    for(let a=0;a<3;a++){
      const p=(a+1)%3,q=(a+2)%3;
      for(const s of [1,-1]){
        const r=[0,0,0];r[a]=s;push([id(a,s,-1,-1),id(a,s,1,-1),id(a,s,1,1),id(a,s,-1,1)],r);
        if(b>0)for(const t of [1,-1]){
          // Edge between face a (sign s) and face p (sign t).
          const e=[0,0,0];e[a]=s;e[p]=t;
          push([id(a,s,t,-1),id(a,s,t,1),id(p,t,1,s),id(p,t,-1,s)],e);
        }
      }
    }
    if(b>0)for(const sx of [1,-1])for(const s2 of [1,-1])for(const sz of [1,-1])
      push([id(0,sx,s2,sz),id(1,s2,sz,sx),id(2,sz,sx,s2)],[sx,s2,sz]);
    return this.commit(patch,o);
  }
  // Surface of revolution from [radius, y] pairs, listed bottom to top.
  lathe(profile,o={}){
    const segs=o.segs||20,{x=0,y=0,z=0}=o,arc=o.arc||TAU,start=o.start||0;
    const wob=o.wobble||(()=>1);
    const ring=(r,h,a)=>[x+r*wob(a,h)*Math.sin(a),y+h,z+r*wob(a,h)*Math.cos(a)];
    const uv=(u,v,p)=>[u*(o.wrap||segs),p[1]-y];
    if(o.smooth){
      const n=profile.length-1;
      return this.grid(segs,n,(u,v)=>{const q=profile[Math.round(v*n)];return ring(q[0],q[1],start+u*arc);},{uv,...o});
    }
    for(let i=0;i<profile.length-1;i++){
      const a=profile[i],b=profile[i+1];
      if(a[0]===b[0]&&a[1]===b[1])continue;
      const color=a[2]||o.color;
      const flat=Math.abs(a[0]-b[0])>Math.abs(a[1]-b[1]),look=a[3]||o.look,W=o.wrap||segs;
      const down=v=>flat?lerp(a[0],b[0],v):lerp(a[1],b[1],v),uw=look==='tile'?(u,v)=>[-Math.hypot(a[0]-b[0],a[1]-b[1])*v,u*W*.9]:look==='stone'&&flat?(u,v)=>[u*W*1.1,down(v)]:(u,v)=>[u*W*1.1,down(v)];
      this.grid(segs,1,(u,v)=>{const q=v?b:a;return ring(q[0],q[1],start+u*arc);},{...o,uv:uw,color,look});
    }
    return this;
  }
  ball(x,y,z,r,o={}){
    const ry=o.ry??r,rz=o.rz??r;
    return this.grid(o.segs||14,o.rows||9,(u,v)=>{
      const a=u*TAU,b=v*Math.PI;
      return [x+r*Math.sin(b)*Math.sin(a),y-ry*Math.cos(b),z+rz*Math.sin(b)*Math.cos(a)];
    },o);
  }
  // Tube between two points, optionally tapered.
  rod(a,b,r,o={}){
    const t=unit(sub(b,a)),ref=Math.abs(t[1])>.9?[1,0,0]:[0,1,0],p=unit(cross(ref,t)),q=cross(t,p),r2=o.r2??r,k=o.segs||8;
    this.grid(k,1,(u,v)=>{
      const c=Math.cos(u*TAU),s=Math.sin(u*TAU),w=v?b:a,R=v?r2:r;
      return [w[0]+R*(p[0]*c+q[0]*s),w[1]+R*(p[1]*c+q[1]*s),w[2]+R*(p[2]*c+q[2]*s)];
    },o);
    if(o.caps!==false)for(const [w,R,s] of [[a,r,-1],[b,r2,1]])if(R>.02)this.grid(k,1,(u,v)=>{
      const c=Math.cos(u*TAU),n=Math.sin(u*TAU),e=v*R;
      return [w[0]+e*(p[0]*c+q[0]*n),w[1]+e*(p[1]*c+q[1]*n),w[2]+e*(p[2]*c+q[2]*n)];
    },{...o,flip:s>0});
    return this;
  }
  // Carry a cross-section along a path. Points are [right, up, colour, look].
  sweep(path,section,o={}){
    const from=o.from||0,to=o.to??path.length,k=Math.max(1,Math.round((to-from)/(o.step||2)));
    const frames=Array.from({length:k+1},(_,i)=>path.at(from+(to-from)*i/k));
    const place=(f,a,i)=>{
      const g=o.shape?o.shape(i/k,a):a,q=f[i];
      return [q.p[0]+q.r[0]*g[0]+q.u[0]*g[1],q.p[1]+q.r[1]*g[0]+q.u[1]*g[1],q.p[2]+q.r[2]*g[0]+q.u[2]*g[1]];
    };
    const n=section.length;
    if(o.smooth)return this.grid(n-1,k,(u,v)=>place(frames,section[Math.round(u*(n-1))],Math.round(v*k)),{uv:(u,v)=>[lerp(section[0][0],section[n-1][0],u),from+(to-from)*v],...o});
    for(let i=0;i<n-1;i++){
      const a=section[i],b=section[i+1];
      this.grid(1,k,(u,v)=>place(frames,u?b:a,Math.round(v*k)),{uv:(u,v)=>[u?b[0]:a[0],from+(to-from)*v],...o,color:a[2]||o.color,look:a[3]||o.look,solid:a[4]??o.solid});
    }
    if(o.caps)for(const [i,flip] of [[0,true],[k,false]]){
      const c=section.slice(0,n-1),mid=[c.reduce((s,a)=>s+a[0],0)/c.length,c.reduce((s,a)=>s+a[1],0)/c.length];
      this.grid(n-1,1,(u,v)=>place(frames,v?section[Math.round(u*(n-1))]:mid,i),{...o,flip:!flip,color:o.capColor||section[0][2]||o.color});
    }
    return this;
  }
  // Free-form floating islet: grass cap, rounded lip and tapering rock.
  islet(x,y,z,r,o={}){
    const seed=o.seed??x*1.7+z*.9,wob=a=>1+(o.rough??.13)*(noise(Math.cos(a)*1.7+seed,Math.sin(a)*1.7-seed)-.5)*2;
    const R=a=>r*wob(a),segs=o.segs||Math.max(18,Math.min(64,Math.round(r*4.5))),depth=o.depth??r*1.15,lip=o.lip??.55;
    const bump=o.height||(()=>0),pathAt=o.path||(()=>0),rings=o.rings||Math.max(3,Math.ceil(r/2));
    const mid=(a,k)=>[x+R(a)*k*Math.sin(a),0,z+R(a)*k*Math.cos(a)];
    this.grid(segs,rings,(u,v)=>{
      const q=mid(u*TAU,v*.985);q[1]=y+bump(q[0],q[2])*(1-smooth(.72,1,v));return q;
    },{look:o.look||'land',color:o.color,uv:(u,v,p)=>[p[0],p[1]],weight:(u,v,p)=>pathAt(p[0],p[2]),flip:true,solid:o.solid});
    const lipColor=o.lipColor||blend(o.color,'#1d7a3a',.45);
    this.lathe([[.86,-lip*1.9],[.965,-lip*1.45],[1.012,-lip*.72],[1.012,-lip*.24],[.985,0]].map(([a,b])=>[a*r,b]),{x,y,z,segs,smooth:true,color:lipColor,wobble:a=>wob(a)});
    const rock=[[0,-depth],[.24,-depth*.86],[.5,-depth*.56],[.78,-depth*.27],[.93,-lip*1.8],[.95,-lip*.8]];
    this.lathe(rock.map(([a,b])=>[a*r,b]),{x,y,z,segs,smooth:true,look:'rock',color:o.rock||'#e2a066',uv:(u,v,p)=>[u*segs,p[1]],
      wobble:(a,h)=>wob(a)*(1+.16*(noise(a*3+seed,h*.35)-.5))});
    return this;
  }
}

// Uniform hash of solid triangles.
const CELL=4;
const key=(i,j,k)=>(i+4096)*67108864+(j+4096)*8192+(k+4096);
export class Collider{
  constructor(){this.t=[];this.code=[];this.mark=[];this.power=[0];this.cells=new Map();this.stamp=0;this.found=[];}
  // Append whatever the forge has built since the last call.
  take(forge){
    this.power=forge.power;
    for(let i=0;i<forge.codes.length;i++)this.insert(forge.tris,i*12,forge.codes[i]);
    forge.tris=[];forge.codes=[];return this;
  }
  insert(src,q,code){
    const i=this.code.length,t=this.t,lo=[],hi=[];
    for(let k=0;k<12;k++)t.push(src[q+k]);
    this.code.push(code);this.mark.push(0);q=i*12;
    for(let a=0;a<3;a++){
      lo.push(Math.floor((Math.min(t[q+a],t[q+3+a],t[q+6+a])-.02)/CELL));
      hi.push(Math.floor((Math.max(t[q+a],t[q+3+a],t[q+6+a])+.02)/CELL));
    }
    const nx=t[q+9],ny=t[q+10],nz=t[q+11],d=nx*t[q]+ny*t[q+1]+nz*t[q+2],r=CELL/2*(Math.abs(nx)+Math.abs(ny)+Math.abs(nz))+.05;
    const big=(hi[0]-lo[0]+1)*(hi[1]-lo[1]+1)*(hi[2]-lo[2]+1)>2;
    for(let a=lo[0];a<=hi[0];a++)for(let b=lo[1];b<=hi[1];b++)for(let c=lo[2];c<=hi[2];c++){
      if(big&&Math.abs(nx*(a+.5)*CELL+ny*(b+.5)*CELL+nz*(c+.5)*CELL-d)>r)continue;
      const k=key(a,b,c),list=this.cells.get(k);
      if(list)list.push(i);else this.cells.set(k,[i]);
    }
  }
  near(x,y,z,r){
    const out=this.found;out.length=0;const s=++this.stamp;
    const a1=Math.floor((x+r)/CELL),b1=Math.floor((y+r)/CELL),c1=Math.floor((z+r)/CELL);
    for(let a=Math.floor((x-r)/CELL);a<=a1;a++)for(let b=Math.floor((y-r)/CELL);b<=b1;b++)for(let c=Math.floor((z-r)/CELL);c<=c1;c++){
      const list=this.cells.get(key(a,b,c));
      if(list)for(const i of list)if(this.mark[i]!==s){this.mark[i]=s;out.push(i);}
    }
    return out;
  }
  // First front-facing hit along a unit direction. Returns distance or null.
  ray(x,y,z,dx,dy,dz,max,out=null,back=false){
    let i=Math.floor(x/CELL),j=Math.floor(y/CELL),k=Math.floor(z/CELL);
    const sx=dx>0?1:-1,sy=dy>0?1:-1,sz=dz>0?1:-1;
    const ix=1/Math.abs(dx||1e-12),iy=1/Math.abs(dy||1e-12),iz=1/Math.abs(dz||1e-12);
    let tx=(dx>0?(i+1)*CELL-x:x-i*CELL)*ix,ty=(dy>0?(j+1)*CELL-y:y-j*CELL)*iy,tz=(dz>0?(k+1)*CELL-z:z-k*CELL)*iz;
    const s=++this.stamp,t=this.t;let best=max,hit=-1,enter=0;
    while(enter<=best){
      const list=this.cells.get(key(i,j,k));
      if(list)for(const n of list){
        if(this.mark[n]===s)continue;this.mark[n]=s;
        const q=n*12,nx=t[q+9],ny=t[q+10],nz=t[q+11],den=nx*dx+ny*dy+nz*dz;
        if(back?Math.abs(den)<1e-7:den>-1e-7)continue;
        const d=(nx*(t[q]-x)+ny*(t[q+1]-y)+nz*(t[q+2]-z))/den;
        if(d<-1e-4||d>=best)continue;
        const px=x+dx*d,py=y+dy*d,pz=z+dz*d;
        if(this.inside(q,px,py,pz)){best=d;hit=n;}
      }
      if(tx<ty&&tx<tz){enter=tx;tx+=CELL*ix;i+=sx;}
      else if(ty<tz){enter=ty;ty+=CELL*iy;j+=sy;}
      else{enter=tz;tz+=CELL*iz;k+=sz;}
    }
    if(hit<0)return null;
    const o=out||{},q=hit*12;
    o.d=best;o.i=hit;o.nx=t[q+9];o.ny=t[q+10];o.nz=t[q+11];o.code=this.code[hit];
    o.x=x+dx*best;o.y=y+dy*best;o.z=z+dz*best;return o;
  }
  inside(q,px,py,pz){
    const t=this.t,nx=t[q+9],ny=t[q+10],nz=t[q+11];
    for(let e=0;e<3;e++){
      const a=q+e*3,b=q+(e+1)%3*3,ex=t[b]-t[a],ey=t[b+1]-t[a+1],ez=t[b+2]-t[a+2],wx=px-t[a],wy=py-t[a+1],wz=pz-t[a+2];
      if((ey*wz-ez*wy)*nx+(ez*wx-ex*wz)*ny+(ex*wy-ey*wx)*nz<-1e-4*Math.hypot(ex,ey,ez))return false;
    }
    return true;
  }
  // Closest point on triangle i, written to c.
  closest(i,px,py,pz,c){
    const t=this.t,q=i*12;
    const ax=t[q],ay=t[q+1],az=t[q+2],bx=t[q+3],by=t[q+4],bz=t[q+5],cx=t[q+6],cy=t[q+7],cz=t[q+8];
    const abx=bx-ax,aby=by-ay,abz=bz-az,acx=cx-ax,acy=cy-ay,acz=cz-az;
    const apx=px-ax,apy=py-ay,apz=pz-az,d1=abx*apx+aby*apy+abz*apz,d2=acx*apx+acy*apy+acz*apz;
    const put=(u,v)=>{c[0]=ax+abx*u+acx*v;c[1]=ay+aby*u+acy*v;c[2]=az+abz*u+acz*v;};
    if(d1<=0&&d2<=0)return put(0,0);
    const bpx=px-bx,bpy=py-by,bpz=pz-bz,d3=abx*bpx+aby*bpy+abz*bpz,d4=acx*bpx+acy*bpy+acz*bpz;
    if(d3>=0&&d4<=d3)return put(1,0);
    const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return put(d1/(d1-d3),0);
    const cpx=px-cx,cpy=py-cy,cpz=pz-cz,d5=abx*cpx+aby*cpy+abz*cpz,d6=acx*cpx+acy*cpy+acz*cpz;
    if(d6>=0&&d5<=d6)return put(0,1);
    const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return put(0,d2/(d2-d6));
    const va=d3*d6-d5*d4;
    if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));return put(1-w,w);}
    const den=1/(va+vb+vc);put(vb*den,vc*den);
  }
}
