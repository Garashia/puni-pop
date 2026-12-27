// Canvas fallback for browsers without a WebGL 2 context. Rasterizes the same
// Three.js camera, meshes, instance transforms and animations in software.
import * as T from './three.module.min.js';

const clampByte=x=>Math.max(0,Math.min(255,x))|0;
const screenColor=x=>x<=0?0:Math.min(255,255*Math.sqrt(x));
const pack=(r,g,b)=>0xff000000|clampByte(b)<<16|clampByte(g)<<8|clampByte(r);
const m=new T.Matrix4(),vp=new T.Matrix4(),inst=new T.Matrix4(),model=new T.Matrix4(),normal=new T.Matrix3();
const base=new T.Color(),tint=new T.Color(),origin=new T.Vector3();
const proj=new Float32Array(65536);
const stride=6,near=.045,scratch=proj.length-2*stride;
const polygon=new Uint32Array(4);

// A large floor can straddle the eye plane during a close-up. Clip only
// the crossing edges and reserve two temporary projected vertices for them.
function crossing(front,back,k){
  const w=1/proj[front+2],bw=proj[back+2]+near;
  const t=(w-near)/(w-bw);
  for(let i=0;i<2;i++){
    const a=proj[front+i]*w;
    proj[k+i]=(a+(proj[back+i]-a)*t)/near;
  }
  proj[k+2]=1/near;
  for(let i=3;i<stride;i++)proj[k+i]=proj[front+i]+t*(proj[back+i]-proj[front+i]);
  return k;
}
function clip(a,b,c){
  let n=0,k=scratch,prev=c;
  for(let i=0;i<3;i++){
    const next=i===0?a:i===1?b:c;
    const inside=proj[next+2]>0;
    if(inside!==(proj[prev+2]>0)){
      polygon[n++]=inside?crossing(next,prev,k):crossing(prev,next,k);
      k+=stride;
    }
    if(inside)polygon[n++]=next;
    prev=next;
  }
  return n;
}

export class SoftwareRenderer{
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});
    if(!this.ctx)throw new Error('Canvas unavailable');
    this.shadowMap={};this.dpr=1;
  }
  setPixelRatio(ratio){this.dpr=ratio;}
  setSize(w,h){
    const r=Math.min(this.dpr,Math.sqrt(740000/(w*h)));
    this.w=this.canvas.width=Math.max(1,Math.round(w*r));
    this.h=this.canvas.height=Math.max(1,Math.round(h*r));
    this.img=this.ctx.createImageData(this.w,this.h);
    this.pixels=new Uint32Array(this.img.data.buffer);
    this.z=new Float32Array(this.w*this.h);
    this.sky=new Uint32Array(this.w*this.h);
    this.lastSky=null;
    this.cache=new Uint32Array(this.w*this.h);
    this.depthCache=new Float32Array(this.w*this.h);
    this.fixedView=new T.Matrix4();this.lastScene=null;
  }
  render(scene,camera){
    camera.updateMatrixWorld();scene.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    this.z.fill(0);
    const mat=scene.children.find(o=>o.material?.isShaderMaterial)?.material;
    const bg=mat?.uniforms.horizon.value||scene.background,high=mat?.uniforms.up.value||bg;
    const pitch=camera.matrixWorld.elements[9];
    if(bg!==this.lastSky||Math.abs(this.lastPitch-pitch)>.002){
      this.lastSky=bg;this.lastPitch=pitch;
      const c=new T.Color();
      for(let y=0;y<this.h;y++){
        const rise=(1-2*y/this.h)/camera.projectionMatrix.elements[5];
        const u=T.MathUtils.smoothstep((rise-pitch)/Math.sqrt(1+rise*rise),-.23,.32);
        c.copy(bg).lerp(high,u).convertLinearToSRGB();
        this.sky.fill(pack(c.r*255,c.g*255,c.b*255),this.w*y,this.w*(y+1));
      }
    }

    this.haze=scene.fog?.density||0;
    this.fr=screenColor(bg.r);this.fg=screenColor(bg.g);this.fb=screenColor(bg.b);
    const translucent=[];
    const paint=o=>{
      if(!o.isMesh||!o.material.color)return;
      if(o.material.transparent||!o.material.depthTest)translucent.push(o);
      else this.draw(o);
    };
    if(this.lastScene===scene && this.fixedView.equals(vp)){
      this.pixels.set(this.cache);this.z.set(this.depthCache);
    }else{
      this.pixels.set(this.sky);
      for(const root of scene.children)if(root.userData.fixed)root.traverseVisible(paint);
      for(const o of translucent)this.draw(o);
      translucent.length=0;
      this.cache.set(this.pixels);this.depthCache.set(this.z);
      this.lastScene=scene;this.fixedView.copy(vp);
    }
    for(const root of scene.children)if(!root.userData.fixed)root.traverseVisible(paint);
    for(const o of translucent)this.draw(o);
    this.ctx.putImageData(this.img,0,0);
  }
  draw(o){
    const geo=o.geometry,mat=o.material;
    if(!geo.boundingSphere)geo.computeBoundingSphere();
    const sphere=geo.boundingSphere,attr=geo.attributes;
    const points=attr.position.array,norms=attr.normal?.array,colors=attr.color?.array;
    const indices=geo.index?.array,n=attr.position.count,total=indices?.length||n;
    if(n*stride>scratch)return;
    const light=!mat.isMeshBasicMaterial&&norms;
    const count=o.isInstancedMesh?o.count:1;
    for(let instance=0;instance<count;instance++){
      base.copy(mat.color);
      if(o.isInstancedMesh){
        o.getMatrixAt(instance,inst);model.multiplyMatrices(o.matrixWorld,inst);
        if(o.instanceColor){o.getColorAt(instance,tint);base.multiply(tint);}
      }else model.copy(o.matrixWorld);
      m.multiplyMatrices(vp,model);
      const a=m.elements,rad=sphere.radius*model.getMaxScaleOnAxis();
      origin.copy(sphere.center);
      const depth=a[3]*origin.x+a[7]*origin.y+a[11]*origin.z+a[15];
      if(depth+rad<=.05||depth-rad>115)continue;
      const cx=a[0]*origin.x+a[4]*origin.y+a[8]*origin.z+a[12],cy=a[1]*origin.x+a[5]*origin.y+a[9]*origin.z+a[13];
      if(Math.abs(cx)>depth+rad*(1+Math.abs(vp.elements[0])+Math.abs(vp.elements[8]))||Math.abs(cy)>depth+rad*3.5)continue;
      if(depth>0&&rad*this.h/depth<.7)continue;
      if(light)normal.getNormalMatrix(model);
      const ne=normal.elements, fog=1-Math.exp(-Math.pow(this.haze*depth,2));
      const fogR=fog*this.fr, fogG=fog*this.fg, fogB=fog*this.fb;
      const e=mat.emissive,glow=mat.emissiveIntensity||0;
      const er=e?e.r*glow:0,eg=e?e.g*glow:0,eb=e?e.b*glow:0;
      const tintR=base.r,tintG=base.g,tintB=base.b;
      for(let i=0,j=0;i<points.length;i+=3,j+=stride){
        const x=points[i],y=points[i+1],z=points[i+2],w=a[3]*x+a[7]*y+a[11]*z+a[15];
        // Behind the near plane retain homogeneous screen coordinates.
        const iw=w<near?1:1/w;
        proj[j]=(w+(a[0]*x+a[4]*y+a[8]*z+a[12]))*iw*this.w*.5;
        proj[j+1]=(w-(a[1]*x+a[5]*y+a[9]*z+a[13]))*iw*this.h*.5;
        proj[j+2]=w<near?w-near:iw;
        let l=1;
        if(light){
          const u=norms[i],v=norms[i+1],s=norms[i+2];
          const nx=ne[0]*u+ne[3]*v+ne[6]*s,ny=ne[1]*u+ne[4]*v+ne[7]*s,nz=ne[2]*u+ne[5]*v+ne[8]*s;
          const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz+.0000001);
          l=.53+.058*ny*inv+.62*Math.max(0,(-.44*nx+.786*ny+.416*nz)*inv);
        }
        proj[j+3]=fogR+(1-fog)*screenColor(tintR*l*(colors?colors[i]:1)+er);
        proj[j+4]=fogG+(1-fog)*screenColor(tintG*l*(colors?colors[i+1]:1)+eg);
        proj[j+5]=fogB+(1-fog)*screenColor(tintB*l*(colors?colors[i+2]:1)+eb);
      }
      const soft=!!mat.map,alpha=mat.transparent?mat.opacity:1;
      for(let i=0;i<total;i+=3){
        const ia=(indices?indices[i]:i)*stride,ib=(indices?indices[i+1]:i+1)*stride,ic=(indices?indices[i+2]:i+2)*stride;
        if(proj[ia+2]>0&&proj[ib+2]>0&&proj[ic+2]>0){
          this.triangle(ia,ib,ic,mat,attr,soft,alpha);
        }else if(!soft&&(proj[ia+2]>0||proj[ib+2]>0||proj[ic+2]>0)){
          const count=clip(ia,ib,ic);
          for(let j=2;j<count;j++)this.triangle(polygon[0],polygon[j-1],polygon[j],mat,attr,soft,alpha);
        }
      }
    }
  }
  triangle(ia,ib,ic,mat,attr,soft,alpha){
    const az=proj[ia+2],bz=proj[ib+2],cz=proj[ic+2];
    const ax=proj[ia],ay=proj[ia+1],bx=proj[ib],by=proj[ib+1],cx=proj[ic],cy=proj[ic+1];
    const abx=bx-ax,aby=by-ay,acx=cx-ax,acy=cy-ay;
    const det=abx*acy-aby*acx;
    if(Math.abs(det)<.025||(det>0&&mat.side!==T.DoubleSide))return;
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(this.w-1,Math.floor(Math.max(ax,bx,cx)-.5));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(this.h-1,Math.floor(Math.max(ay,by,cy)-.5));
    if(x1<x0||y1<y0)return;
    const ux=acy/det,uy=-acx/det,vx=-aby/det,vy=abx/det;
    const r=proj[ia+3],g=proj[ia+4],b=proj[ia+5];
    const ur=proj[ib+3]-r,ug=proj[ib+4]-g,ub=proj[ib+5]-b;
    const vr=proj[ic+3]-r,vg=proj[ic+4]-g,vb=proj[ic+5]-b;
    for(let y=y0;y<=y1;y++){
      let u=(x0+.5-ax)*ux+(y+.5-ay)*uy,v=(x0+.5-ax)*vx+(y+.5-ay)*vy;
      let k=y*this.w+x0;
      for(let x=x0;x<=x1;x++,u+=ux,v+=vx,k++){
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const depth=az+(bz-az)*u+(cz-az)*v;
        if(mat.depthTest&&depth<this.z[k])continue;
        const rr=r+ur*u+vr*v,gg=g+ug*u+vg*v,bb=b+ub*u+vb*v;
        if(alpha===1){
          this.pixels[k]=pack(rr,gg,bb);this.z[k]=depth;
        }else{
          let f=alpha;
          if(soft){
            const uv=attr.uv.array,ai=ia/3,bi=ib/3,ci=ic/3;
            const s=(1-u-v)*uv[ai]+u*uv[bi]+v*uv[ci]-.5;
            const t=(1-u-v)*uv[ai+1]+u*uv[bi+1]+v*uv[ci+1]-.5;
            f*=Math.min(1,Math.max(0,2-8*(s*s+t*t)));
          }
          const old=this.pixels[k],w=1-f;
          this.pixels[k]=pack(rr*f+(old&255)*w,gg*f+((old>>8)&255)*w,bb*f+((old>>16)&255)*w);
        }
      }
    }
  }
}
