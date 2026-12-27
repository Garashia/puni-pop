// Draws a Realm. Static ground is chunked for frustum culling, props are
// instanced by area, and creatures are a handful of draws each.
import * as T from '../three.module.min.js';
import {paintMaterial,noiseMap} from './paint.js?v=5';
import {model,geometry,props as propModels,things,person} from './models.js?v=5';
import {TAU,clamp,lerp,smooth,basis,dice,dot,add,sub,unit} from './shape.js?v=5';
import {modelGem,modelCoin,batchPickups,goalModel,group} from '../art.js?v=5';

const small={tuft:46,flower:62,planter:110,mushroom:110,bush:120,rock:120,hay:130,barrel:110,crystal:150,sunflower:90,lamp:170};
const cache=new Map();
const shared=(key,fn)=>{if(!cache.has(key))cache.set(key,model(fn));return cache.get(key);};
const flat=(c,o={})=>new T.MeshBasicMaterial({color:c,...o});

export class RealmView{
  constructor(realm,scene){
    const land=realm.land,sky=land.sky;
    this.realm=realm;this.scene=scene;this.anim=[];this.t=0;this.frame=0;
    this.material=paintMaterial({...land.paint,night:land.night});
    this.uniforms=this.material.userData.uniforms;
    this.root=new T.Group();scene.add(this.root);
    this.horizon=new T.Color(sky.dome[1]);
    scene.background=this.horizon.clone();scene.fog=new T.FogExp2(sky.fogColor||sky.dome[1],sky.fog);
    this.heaven(scene,sky,land);
    this.chunks=[];
    land.geos??=geometry(land.f.chunks.values());
    for(const g of land.geos){
      const m=new T.Mesh(g,this.material);m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;
      this.root.add(m);this.chunks.push(m);
    }
    this.plant(land.props);
    this.waters(land);
    this.lights(scene,sky);
    this.actors=[];
    const pickups=group(scene);this.pickups=pickups;
    for(const o of realm.objects)this.thing(o,scene,pickups);
    for(const b of realm.rollers)this.ballRoll(b);
    const spin=[];batchPickups(scene,pickups,spin);this.spin=spin[0];
    this.rings=[];
    for(const d of land.decor)this.decor(d);
    this.arrow=this.pointer(scene);
  }
  add(geo,o={}){
    const m=new T.Mesh(geo,o.material||this.material);m.castShadow=!!o.cast;m.receiveShadow=o.receive!==false&&!o.material;(o.parent||this.root).add(m);return m;
  }
  stand(m,o,yaw=o.yaw||0){
    const b=basis(o.up||[0,1,0],yaw);m.position.set(o.x,o.y,o.z);
    m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...b.X),new T.Vector3(...b.U),new T.Vector3(...b.Z)));return m;
  }
  // ---- sky --------------------------------------------------------------
  heaven(scene,sky,land){
    const sun=new T.Vector3(...sky.sun).normalize();
    this.skyMesh=new T.Mesh(new T.SphereGeometry(820,40,24),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{up:{value:new T.Color(sky.dome[0])},horizon:{value:new T.Color(sky.dome[1])},low:{value:new T.Color(sky.dome[2]||sky.dome[1])},
        sun:{value:sun},glow:{value:new T.Color(sky.glow||'#fff6d8')},stars:{value:sky.stars||0},uNoise:{value:noiseMap()},time:{value:0}},
      vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform vec3 up,horizon,low,sun,glow;uniform float stars,time;uniform sampler2D uNoise;varying vec3 dir;
      void main(){
        vec3 d=normalize(dir);float h=d.y;
        vec3 c=mix(horizon,up,smoothstep(-.02,.55,h));c=mix(c,low,smoothstep(-.02,-.4,h));
        float s=max(0.,dot(d,sun));c+=glow*(.24*pow(s,9.)+.5*pow(s,90.));c=mix(c,vec3(1.,.99,.93),smoothstep(.9985,.9991,s));
        if(stars>0.){
          vec2 q=d.xz/(1.+abs(d.y))*4.6;
          vec4 n=texture2D(uNoise,q*.11),m=texture2D(uNoise,q*.045+.3);
          float milk=smoothstep(.42,.75,m.r+.18*sin(q.x*.8+q.y*1.6));
          c=mix(c,vec3(.55,.36,.95),milk*.42*stars)+vec3(.12,.32,.5)*smoothstep(.55,.8,m.g)*stars*.45;
          vec2 g=q*17.,id=floor(g),f=fract(g)-.5;float r=texture2D(uNoise,(id+.5)/256.*7.).a;
          float tw=.7+.3*sin(time*2.+r*40.);
          c+=vec3(1.,.96,.85)*smoothstep(.2*r,.0,length(f+(vec2(r,fract(r*9.))-.5)*.5))*step(.6,r)*tw*stars;
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`}));
    this.skyMesh.frustumCulled=false;this.skyMesh.renderOrder=-10;scene.add(this.skyMesh);
    const rnd=dice(land.info.seed||3),puffs=[];
    const cloud=(x,y,z,s)=>{for(const [a,b,c,r] of [[0,.25,0,1.15],[-1.05,0,.2,.82],[1.1,.02,-.15,.86],[-1.95,-.18,0,.52],[2.02,-.16,.1,.56],[.35,.05,.7,.7]])puffs.push([x+a*s,y+b*s,z+c*s,r*s,r*s*.66,r*s]);};
    const span=sky.span||1;
    if(sky.cloud){
      for(let i=0;i<34;i++){const a=i*TAU/34+rnd()*.12,r=(210+rnd()*190)*span;cloud(Math.sin(a)*r+(sky.mid?.[0]||0),24+rnd()*120,Math.cos(a)*r+(sky.mid?.[1]||0),12+rnd()*17);}
      if(!sky.noSea)for(let i=0;i<150;i++){const a=rnd()*TAU,r=(60+rnd()**.7*430)*span,s=22+rnd()*34;puffs.push([Math.sin(a)*r+(sky.mid?.[0]||0),(sky.sea??-66)-s*.35+rnd()*7,Math.cos(a)*r+(sky.mid?.[1]||0),s*1.25,s*.52,s]);}
    }
    if(puffs.length){
      const mat=new T.MeshLambertMaterial({color:sky.cloud,emissive:sky.cloud,emissiveIntensity:sky.cloudGlow??.34});
      const im=new T.InstancedMesh(new T.SphereGeometry(1,14,9),mat,puffs.length),m=new T.Matrix4();
      puffs.forEach((p,i)=>im.setMatrixAt(i,m.compose(new T.Vector3(p[0],p[1],p[2]),new T.Quaternion(),new T.Vector3(p[3],p[4],p[5]))));
      im.computeBoundingSphere();scene.add(im);this.clouds=im;
    }
    if(sky.rainbow){
      const [x,y,z,r]=sky.rainbow,g=new T.Group();g.position.set(x,y,z);
      ['#ff6b86','#ffb052','#fff07a','#77e98f','#5bdcf0','#a08cff'].forEach((c,i)=>{const m=new T.Mesh(new T.TorusGeometry(r-i*3.6,1.85,6,72,Math.PI),flat(c,{transparent:true,opacity:.5,fog:false,depthWrite:false}));g.add(m);});
      scene.add(g);
    }
    land.scenery?.(this,scene,T);
  }
  lights(scene,sky){
    this.hemi=new T.HemisphereLight(sky.hemi[0],sky.hemi[1],sky.fill??1.75);
    this.sun=new T.DirectionalLight(sky.light||'#fff3d6',sky.power??2.15);this.sunDir=new T.Vector3(...sky.sun).normalize();
    const s=this.sun.shadow,small=Math.min(innerWidth,innerHeight)<620;
    this.sun.castShadow=true;this.span=small?34:44;
    Object.assign(s.camera,{left:-this.span,right:this.span,top:this.span,bottom:-this.span,near:1,far:170});
    s.mapSize.set(small?1024:2048,small?1024:2048);s.normalBias=.06;s.bias=-.0005;
    scene.add(this.hemi,this.sun,this.sun.target);this.lit=new T.Vector3(1e6,0,0);
  }
  // Move the shadow camera in whole texels and only when it matters.
  shade(p,camera,shadowMap){
    const free=this.realm.land.fields.length>0,d=this.sunDir;
    if(free){
      const U=p.U,X=p.X,Z=p.Z,k=1-Math.exp(-this.dt*3);
      this.soft??=new T.Vector3(...U);this.soft.lerp(new T.Vector3(...U),k).normalize();
      const s=this.sunLocal??=new T.Vector3(...this.realm.land.sky.sun).normalize();
      d.copy(this.soft).multiplyScalar(1).add(s.clone().multiplyScalar(.55)).normalize();
      this.hemi.position.copy(this.soft);
    }
    const cx=p.x,cy=p.y,cz=p.z;
    const moved=Math.hypot(cx-this.lit.x,cy-this.lit.y,cz-this.lit.z);
    const turn=this.litDir?this.litDir.dot(d):0;
    if(moved<(free?2.2:5)&&turn>.9995&&this.frame>3)return;
    this.lit.set(cx,cy,cz);(this.litDir??=new T.Vector3()).copy(d);
    this.sun.target.position.set(cx,cy,cz);this.sun.position.set(cx+d.x*85,cy+d.y*85,cz+d.z*85);
    this.sun.target.updateMatrixWorld();shadowMap.needsUpdate=true;
  }
  // ---- plants and street furniture --------------------------------------
  plant(list){
    const cells=new Map();
    for(const p of list){
      const big=small[p.kind]?46:70,k=p.kind+'|'+Math.floor(p.x/big)+','+Math.floor(p.y/90)+','+Math.floor(p.z/big);
      if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);
    }
    this.fields=[];const m=new T.Matrix4(),q=new T.Quaternion(),r=new T.Matrix4(),c=new T.Color();
    for(const [k,items] of cells){
      const kind=k.split('|')[0],geo=shared('prop-'+kind,propModels[kind]),im=new T.InstancedMesh(geo,this.material,items.length);
      items.forEach((p,i)=>{
        const b=basis(p.up,p.yaw);r.makeBasis(new T.Vector3(...b.X),new T.Vector3(...b.U),new T.Vector3(...b.Z));q.setFromRotationMatrix(r);
        im.setMatrixAt(i,m.compose(new T.Vector3(p.x,p.y,p.z),q,new T.Vector3(p.scale,p.scale,p.scale)));im.setColorAt(i,c.set(p.color||'#ffffff'));
      });
      im.castShadow=!['tuft','flower'].includes(kind);im.receiveShadow=true;im.computeBoundingSphere();
      this.root.add(im);this.fields.push({im,c:im.boundingSphere.center,r:im.boundingSphere.radius,far:small[kind]||420});
    }
  }
  waters(land){
    for(const w of land.waters){
      const n=52,R=w.r,pos=[],dep=[],idx=[];
      for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
        const x=w.x+(i/n*2-1)*R,z=w.z+(j/n*2-1)*R,h=land.collider.ray(x,w.y+30,z,0,-1,0,60,{});
        pos.push(x,w.y,z);dep.push(h?w.y-h.y:6);
      }
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,q=[a,a+1,a+n+2,a+n+1];if(q.every(k=>dep[k]<-.6))continue;idx.push(q[0],q[2],q[1],q[0],q[3],q[2]);}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('depth',new T.Float32BufferAttribute(dep,1));
      g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));g.setIndex(idx);g.computeBoundingSphere();
      const mat=new T.MeshBasicMaterial({color:w.color||'#35bdf0',transparent:true,opacity:.8,depthWrite:false}),u={uTime:this.uniforms.uTime,uNoise:{value:noiseMap()},uDeep:{value:new T.Color(w.deep||'#1f8fe0')}};
      mat.onBeforeCompile=s=>{
        Object.assign(s.uniforms,u);
        s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float depth;varying float vD;varying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvD=depth;vW=position;');
        s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uTime;uniform sampler2D uNoise;uniform vec3 uDeep;varying float vD;varying vec3 vW;')
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec2 q=vW.xz*.035;float a=texture2D(uNoise,q+uTime*.008).g,b=texture2D(uNoise,q*1.7-uTime*.011).g;
          diffuseColor.rgb=mix(diffuseColor.rgb,uDeep,smoothstep(.3,4.,vD));
          float web=smoothstep(.035,.0,abs(a-b))*.55+smoothstep(.62,.68,a*b*2.)*.25;
          float foam=smoothstep(.55,.35,vD+.35*(a-.5)+.09*sin(uTime*1.6+vW.x*.4+vW.z*.3));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),max(web*.7,foam*.9));
          diffuseColor.a=mix(.62,.9,smoothstep(.0,3.,vD))+foam*.2;`);
      };
      const m=new T.Mesh(g,mat);m.renderOrder=1;this.root.add(m);
    }
  }
  // ---- actors -----------------------------------------------------------
  thing(o,scene,pickups){
    const far=(m,d,tick,parent)=>{this.actors.push({o,m,far:d,tick});if(!m.parent)(parent||this.root).add(m);return m;};
    switch(o.type){
      case 'coin':case 'gem':{
        const g=group(pickups,o.x,o.y,o.z);this.stand(g,o,0);const spin=o.type==='gem'?modelGem(g,o):modelCoin(g,o);
        this.actors.push({o,m:g,far:o.type==='gem'?400:75,tick:t=>{spin(t);if(o.type==='gem'){g.position.set(o.x,o.y,o.z);const k=smooth(0,.5,this.realm.reveal?.o===o?this.realm.reveal.age:1);g.scale.setScalar(1.25*k*(1+.6*Math.sin(Math.PI*k)));}}});
        break;}
      case 'piece':{const m=this.add(shared('piece-'+o.look,things[o.look]()));this.stand(m,o,0);m.scale.setScalar(o.size||1);const up=o.up;far(m,o.size?170:90,t=>{const h=.75+.12*Math.sin(t*2.6+o.x);m.position.set(o.x+up[0]*h,o.y+up[1]*h,o.z+up[2]*h);m.rotateY(this.dt*1.8);});break;}
      case 'enemy':{const m=this.add(shared('enemy'+(o.tone||''),things.enemy(o)),{cast:false}),s=o.size||1;far(m,95,t=>{
        const f=o.face?this.faceUp(o.up,o.face):basis(o.up,o.yaw||0),b=Math.abs(Math.sin(t*(o.angry?9:5)+o.x));this.orient(m,f);m.position.set(o.x+o.up[0]*b*.16,o.y+o.up[1]*b*.16,o.z+o.up[2]*b*.16);m.scale.set(s*(1.06-.1*b),s*(.92+.14*b),s*(1.06-.1*b));});this.blob(o,.72*s);break;}
      case 'king':{
        const m=this.add(shared('king',things.king())),s=o.size,stars=new T.Group();this.root.add(stars);
        const st=shared('chip',things.chip());for(let i=0;i<4;i++){const a=this.add(st,{parent:stars});a.position.set(Math.sin(i*TAU/4)*1.5,0,Math.cos(i*TAU/4)*1.5);a.scale.setScalar(.8);}
        far(m,260,t=>{
          const lift=o.lift||0,diz=o.state==='dizzy',sleep=o.state==='sleep',b=Math.sin(t*(diz?4:sleep?1.6:6));
          this.orient(m,o.face?this.faceUp(o.up,o.face):basis(o.up,0));if(diz)m.rotateZ(.16*Math.sin(t*5));if(sleep)m.rotateX(.18);
          m.position.set(o.x+o.up[0]*lift,o.y+o.up[1]*lift,o.z+o.up[2]*lift);
          const sq=lift>.1?1.08:o.wait>0&&!diz&&!sleep?.86+.06*b:1+.03*b;m.scale.set(s*(2-sq),s*sq,s*(2-sq));
          stars.visible=diz&&o.alive;stars.position.set(o.x,o.y+1.75*s,o.z);stars.rotation.y=t*4;
        });this.blob(o,.85*s);break;}
      case 'npc':this.folk(o,far);break;
      case 'sign':{const m=this.add(shared('sign',things.sign()),{cast:true});this.stand(m,o);far(m,120);break;}
      case 'switch':{
        const g=new T.Group();this.root.add(g);this.stand(g,o);this.add(shared('switch',things.switch()),{parent:g});
        const d=this.add(shared('disc0',things.disc({on:false})),{parent:g});d.position.y=1.12;
        far(g,170,t=>{d.geometry=shared(o.on?'disc1':'disc0',things.disc({on:o.on}));d.scale.setScalar(o.on?.86:1+.05*Math.sin(t*4));if(!o.on&&!o.yaw){const e=this.eye;const l=e.clone().sub(g.position);d.rotation.y=Math.atan2(l.x,l.z);}});break;}
      case 'spring':{const m=this.add(shared('spring',things.spring()),{cast:true});this.stand(m,o);far(m,140,t=>m.scale.set(o.scale||1,(o.scale||1)*(1+.04*Math.sin(t*5)),o.scale||1));break;}
      case 'boost':{const m=this.add(shared('boost',things.boost()));this.stand(m,o);far(m,200);break;}
      case 'crate':{const m=this.add(shared('crate'+o.w+o.h,things.crate(o)),{cast:true});this.stand(m,o);far(m,120);break;}
      case 'gate':{const m=this.add(model(things.gate(o)));this.stand(m,o);far(m,240);break;}
      case 'mover':case 'crumble':{
        const f=o.type==='mover'?things.mover(o):things.crumble(o),m=this.add(shared(o.type+(o.skin||'')+o.w+'/'+o.h+'/'+o.d,f),{cast:false});
        far(m,260,t=>{m.position.set(o.x,o.y+(o.crack?.06*Math.sin(t*60):0),o.z);if(o.spin||o.yaw)m.rotation.y=o.yaw||0;});if(o.up[1]<.999)this.stand(m,o);break;}
      case 'checkpoint':{
        const g=new T.Group();this.root.add(g);this.stand(g,o);this.add(shared('flag',things.flag(o)),{parent:g,cast:true});
        const c=this.add(shared('cloth0',things.cloth({on:false})),{parent:g});far(g,170,t=>{c.geometry=shared(o.on?'cloth1':'cloth0',things.cloth({on:o.on}));c.rotation.y=.25*Math.sin(t*2.2);});break;}
      case 'launch':{
        if(o.kind==='none')break;
        if(o.kind==='lift'){
          // The cabin waits at the bottom and carries the player up the cable.
          const m=this.add(shared('gondola',things.gondola()),{cast:true});
          this.actors.push({o:{alive:true,get x(){return m.position.x;},get y(){return m.position.y;},get z(){return m.position.z;}},m,far:900,tick:()=>{const r=this.realm.p.ride,q=o.path.at(r?.o===o?r.s:0);m.position.set(q.p[0],q.p[1]-.02,q.p[2]);m.rotation.y=Math.atan2(q.t[0],q.t[2]);}});break;
        }
        if(o.kind==='cannon'){const m=this.add(shared('cannon',things.cannon()),{cast:true}),q=o.path.at(2);this.stand(m,o,Math.atan2(-(o.path.at(o.path.length*.5).p[0]-o.x),-(o.path.at(o.path.length*.5).p[2]-o.z)));far(m,300);break;}
        const m=this.add(shared('launch',things.launch())),halo=this.add(new T.TorusGeometry(1.75,.07,6,36),{material:flat('#8ff2ff',{transparent:true,opacity:.75,depthWrite:false})});
        far(m,400,t=>{const h=.95+.13*Math.sin(t*2.4),u=o.up,on=o.on!==false&&!o.locked,ride=this.realm.p.ride?.o===o&&this.realm.p.ride.t<0;
          this.stand(m,o,t*(ride?14:1.5));this.stand(halo,o,0);halo.rotateX(Math.PI/2);for(const a of [m,halo])a.position.set(o.x+u[0]*h,o.y+u[1]*h,o.z+u[2]*h);
          m.scale.setScalar(on?1.1:.001);halo.visible=on&&m.visible;halo.scale.setScalar(1+.13*Math.sin(t*3));});break;}
      case 'goal':{const g=group(scene,o.x,o.y,o.z),anim=[];goalModel(g,o,anim);g.traverse(m=>{m.castShadow=false;});far(g,600,t=>anim.forEach(f=>f(t,this.realm)));break;}
      case 'wind':{
        const g=new T.Group();this.root.add(g);this.stand(g,o);const rings=[];
        for(let i=0;i<7;i++){const r=this.add(new T.TorusGeometry(o.w*.42,.05,5,28),{parent:g,material:flat('#eaffff',{transparent:true,opacity:.6,depthWrite:false})});r.rotation.x=Math.PI/2;rings.push(r);}
        far(g,220,t=>rings.forEach((r,i)=>{const u=(t*.42+i/7)%1;r.position.y=u*o.h;r.material.opacity=.75*Math.sin(Math.PI*u);r.scale.setScalar(.75+.35*u);}));break;}
      case 'plate':{const m=this.add(shared('disc0',things.disc({on:false})));this.stand(m,o);m.rotateX(-Math.PI/2);far(m,120,()=>{m.geometry=shared(o.on?'disc1':'disc0',things.disc({on:o.on}));});break;}
      case 'portal':{const g=group(scene);this.stand(g,o);const a=this.add(new T.TorusGeometry(1.2,.16,8,36),{parent:g,material:flat(o.tone||'#a975ff')}),v=this.add(new T.CircleGeometry(1.1,32),{parent:g,material:flat('#e6cfff',{transparent:true,opacity:.6,side:T.DoubleSide,depthWrite:false})});a.position.y=v.position.y=1.25;far(g,200,t=>{v.material.opacity=.5+.2*Math.sin(t*4);a.rotation.z=t;});break;}
    }
  }
  blob(o,r){
    const m=this.add(this.blobGeo??=new T.CircleGeometry(1,20),{material:this.blobMat??=flat('#1f2a55',{transparent:true,opacity:.27,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})});
    this.actors.push({o,m,far:60,tick:()=>{this.stand(m,o,0);m.rotateX(-Math.PI/2);m.position.set(o.x+o.up[0]*.05,o.y+o.up[1]*.05,o.z+o.up[2]*.05);m.scale.setScalar(r*(1-.05*(o.lift||0)));}});
  }
  faceUp(u,f){const z=unit(add(f,u,-dot(f,u)));const x=[u[1]*z[2]-u[2]*z[1],u[2]*z[0]-u[0]*z[2],u[0]*z[1]-u[1]*z[0]];return {X:x,U:u,Z:z};}
  orient(m,b){m.quaternion.setFromRotationMatrix((this.mm??=new T.Matrix4()).makeBasis(new T.Vector3(...b.X),new T.Vector3(...b.U),new T.Vector3(...b.Z)));}
  ballRoll(b){
    const m=this.add(shared('roller',things.roller()));this.actors.push({o:{...b,alive:true,get x(){return b.x??0;},get y(){return b.y??-999;},get z(){return b.z??0;}},m,far:150,tick:()=>{
      if(!b.t)return;m.position.set(b.x,b.y+b.size,b.z);m.scale.setScalar(b.size);const s=[-b.t[2],0,b.t[0]];m.quaternion.setFromAxisAngle(new T.Vector3(...unit(s)),b.roll);}});
  }
  folk(o,far){
    const p=o.model=person(o.look),g=new T.Group(),k=(o.look.small?.72:1.12)*(o.look.big||1);this.root.add(g);
    const body=new T.Group();g.add(body);this.add(p.body,{parent:body});
    const eyes=this.add(p.eyes,{parent:body});eyes.position.y=p.eyeY;
    const arms=[-1,1].map(s=>{const a=this.add(p.arm,{parent:body});a.position.set(s*p.hand[0],p.hand[1],p.hand[2]);return a;});
    const mark=this.add(shared('mark',things.mark()));mark.scale.setScalar(.9);
    let turn=o.yaw||0,seed=Math.abs(o.x*7.3+o.z*3.1)%10;
    far(g,85,t=>{
      const P=this.realm.p,b=basis(o.up,0),d=[P.x-o.x,P.y-o.y,P.z-o.z],l=Math.hypot(...d);
      let want=o.yaw||0;
      if(o.run&&o.face)want=Math.atan2(dot(o.face,b.X),dot(o.face,b.Z));else if(l<9)want=Math.atan2(dot(d,b.X),dot(d,b.Z));
      const e=want-turn;turn+=Math.atan2(Math.sin(e),Math.cos(e))*(1-Math.exp(-this.dt*7));
      this.stand(g,o,turn);
      const talk=this.realm.dialog?.who===o,T0=t+seed,hop=o.run?Math.abs(Math.sin(t*11)):talk?Math.max(0,Math.sin(t*9))*.35:0,br=Math.sin(T0*2.6)*.025;
      body.position.y=hop*.42;body.scale.set(k*(1-br-hop*.05),k*(1+br+hop*.1),k*(1-br-hop*.05));body.rotation.x=o.run?.2:0;
      eyes.scale.y=(T0*.31)%1<.035?.1:1;
      const wave=l<9&&!talk&&!o.run;arms.forEach((a,i)=>{a.position.y=p.hand[1]+(o.run?.22*Math.sin(t*11+i*Math.PI):wave&&i?.42+.1*Math.sin(t*10):.03*Math.sin(T0*3+i));});
      const near=this.realm.near===o&&!this.realm.dialog;mark.visible=near||!!(o.look.mark?.(this.realm)&&l<60);
      if(mark.visible){const h=(p.height+.45)*k+.12*Math.sin(t*3.4);mark.position.set(o.x+o.up[0]*h,o.y+o.up[1]*h,o.z+o.up[2]*h);mark.quaternion.copy(this.camera.quaternion);}
    });
    this.actors.at(-1).extra=mark;this.blob(o,.72*k);
  }
  decor(d){
    if(d.kind==='sails'||d.kind==='wheel'){const m=this.add(shared(d.kind,things[d.kind]()),{cast:false});m.position.set(d.x,d.y,d.z);m.rotation.set(0,d.yaw||0,0);m.scale.setScalar(d.size);const base=d.yaw||0;this.anim.push(t=>{m.rotation.set(0,base,d.period?-this.realm.clock/d.period*TAU:t*(d.speed||.55),'YXZ');});}
    if(d.kind==='spray'){
      const n=36,m=new T.InstancedMesh(new T.SphereGeometry(1,6,5),flat('#e8fbff'),n),q=new T.Matrix4();m.frustumCulled=false;this.root.add(m);
      this.anim.push(t=>{m.visible=Math.hypot(this.eye.x-d.x,this.eye.z-d.z)<90;if(!m.visible)return;for(let i=0;i<n;i++){const u=(t*.8+i/n*3.7)%1,a=i*2.4,r=d.r*u,s=.1*(1-u*.5);q.makeScale(s,s*1.3,s);q.setPosition(d.x+Math.sin(a)*r,d.y+d.h*(2.6*u-3.4*u*u),d.z+Math.cos(a)*r);m.setMatrixAt(i,q);}m.instanceMatrix.needsUpdate=true;});
    }
    if(d.kind==='sea'){
      const g=new T.CircleGeometry(d.r||900,48),mat=new T.MeshBasicMaterial({color:d.color||'#3f7fd0'});g.rotateX(-Math.PI/2);
      mat.onBeforeCompile=s=>{Object.assign(s.uniforms,{uTime:this.uniforms.uTime,uNoise:{value:noiseMap()},uGlint:{value:new T.Color(d.glint||'#ffffff')},uSun:{value:this.sunDir||new T.Vector3(...this.realm.land.sky.sun).normalize()},uEye:{value:new T.Vector3()}});
        s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
        s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uTime;uniform sampler2D uNoise;uniform vec3 uGlint,uSun;varying vec3 vW;').replace('#include <color_fragment>',`#include <color_fragment>
        vec2 q=vW.xz*.012;float a=texture2D(uNoise,q+uTime*.004).g,b=texture2D(uNoise,q*1.7-uTime*.006).g;
        vec3 v=normalize(vW-cameraPosition);float track=pow(max(0.,dot(normalize(v.xz),normalize(uSun.xz))),26.);
        float web=smoothstep(.05,.0,abs(a-b)),spark=smoothstep(.56,.66,a*.6+b*.5+track*.1);
        diffuseColor.rgb=mix(diffuseColor.rgb,uGlint,clamp(web*.22+track*(.25+.75*spark),0.,1.));`);};
      const m=new T.Mesh(g,mat);m.position.set(d.x||0,d.y,d.z||0);this.root.add(m);
    }
    if(d.kind==='steam'){
      const n=d.n||22,m=new T.InstancedMesh(new T.SphereGeometry(1,9,7),flat('#ffffff',{transparent:true,opacity:.3,depthWrite:false}),n),q=new T.Matrix4();m.frustumCulled=false;m.renderOrder=3;this.root.add(m);
      this.anim.push(t=>{m.visible=Math.hypot(this.eye.x-d.x,this.eye.y-d.y,this.eye.z-d.z)<120;if(!m.visible)return;for(let i=0;i<n;i++){const u=(t*.16+i*.618)%1,a=i*2.4,r=d.r*Math.sqrt((i+.5)/n),s=(.35+u*1.1)*Math.sin(Math.PI*u);q.makeScale(s,s*.8,s);q.setPosition(d.x+Math.sin(a)*r+u*.8,d.y+.2+u*3.6,d.z+Math.cos(a)*r);m.setMatrixAt(i,q);}m.instanceMatrix.needsUpdate=true;});
    }
    if(d.kind==='snow'){
      // Flakes wrap around the camera, so a few hundred fill the whole sky.
      const n=d.n||620,g=new T.BufferGeometry(),a=new Float32Array(n*3),r=dice(5);for(let i=0;i<a.length;i++)a[i]=r()*36;g.setAttribute('position',new T.BufferAttribute(a,3));
      const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:this.uniforms.uTime,eye:{value:new T.Vector3()},tint:{value:new T.Color(d.color||'#ffffff')},fall:{value:d.fall??1.5}},
        vertexShader:'uniform float t,fall;uniform vec3 eye;varying float a;void main(){vec3 p=position+vec3(sin(t*.7+position.z)*.9+t*.5,-t*fall,cos(t*.6+position.x)*.9);p=mod(p-eye,36.)-18.;a=smoothstep(18.,11.,length(p))*smoothstep(.8,2.4,length(p));vec4 q=viewMatrix*vec4(p+eye,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(9.,(70.+50.*fract(position.x*7.))/-q.z);}',
        fragmentShader:'uniform vec3 tint;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tint,a*smoothstep(.5,.2,d)*.92);\n#include <colorspace_fragment>\n}'});
      const m=new T.Points(g,mat);m.frustumCulled=false;m.renderOrder=4;this.root.add(m);this.anim.push(()=>mat.uniforms.eye.value.copy(this.eye));
    }
    if(d.kind==='fall'){
      const w=d.w,h=d.top-d.bottom,g=new T.PlaneGeometry(w,h,14,16),p=g.attributes.position;
      for(let i=0;i<p.count;i++){const v=p.getY(i)/h+.5,x=p.getX(i);p.setXYZ(i,x*(1+.18*(1-v)),p.getY(i),(1-v**3)*2.2+.25*Math.cos(x*2)-(v>.96?.9:0));}
      g.computeVertexNormals();
      const mat=new T.MeshBasicMaterial({color:'#9de6ff',transparent:true,opacity:.88,side:T.DoubleSide,depthWrite:false});
      mat.onBeforeCompile=s=>{Object.assign(s.uniforms,{uTime:this.uniforms.uTime,uNoise:{value:noiseMap()}});
        s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;');
        s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uTime;uniform sampler2D uNoise;varying vec2 vQ;').replace('#include <color_fragment>',`#include <color_fragment>
        float n=texture2D(uNoise,vec2(vQ.x*.5,vQ.y*.22+uTime*.32)).g,m=texture2D(uNoise,vec2(vQ.x*1.1+.3,vQ.y*.3+uTime*.45)).b;
        diffuseColor.rgb=mix(vec3(.22,.68,.95),vec3(1.),smoothstep(.4,.62,n*.7+m*.35+.18*pow(1.-vQ.y,5.)));diffuseColor.a*=smoothstep(0.,.07,vQ.x)*smoothstep(1.,.93,vQ.x);`);};
      const m=new T.Mesh(g,mat);m.position.set(d.x,(d.top+d.bottom)/2,d.z);m.rotation.y=d.yaw;m.renderOrder=2;this.root.add(m);
      const n=26,f=new T.InstancedMesh(new T.SphereGeometry(1,8,6),flat('#ffffff',{transparent:true,opacity:.8,depthWrite:false}),n),q=new T.Matrix4();f.frustumCulled=false;this.root.add(f);
      const c=Math.cos(d.yaw),s=Math.sin(d.yaw);
      this.anim.push(t=>{for(let i=0;i<n;i++){const u=(t*.55+i*.37)%1,x=((i*.618)%1-.5)*w*1.2,z=2.5+u*2.2,r=.5*Math.sin(Math.PI*u)+.05;q.makeScale(r*1.3,r*.8,r*1.3);q.setPosition(d.x+x*c+z*s,d.bottom+.1+u*.6,d.z-x*s+z*c);f.setMatrixAt(i,q);}f.instanceMatrix.needsUpdate=true;});
    }
  }
  // Points toward the next prize when the list asks for guidance.
  pointer(scene){
    const g=new T.Group(),m=flat('#ffe14a',{depthTest:false,transparent:true}),e=flat('#1f3c70',{depthTest:false,transparent:true});
    const tip=(s,mat,o)=>{const a=new T.Mesh(new T.ConeGeometry(.24*s,.62*s,4),mat);a.rotation.x=-Math.PI/2;a.renderOrder=o;a.scale.y=1;g.add(a);};tip(1.35,e,8);tip(1,m,9);g.visible=false;scene.add(g);return g;
  }
  // ---- per frame --------------------------------------------------------
  update(t,dt,camera,shadowMap){
    this.t=t;this.dt=dt;this.frame++;this.camera=camera;this.eye=camera.position;this.uniforms.uTime.value=t;this.skyMesh.material.uniforms.time.value=t;
    const e=camera.position;this.skyMesh.position.copy(e);
    if(this.frame%6===1)for(const f of this.fields)f.im.visible=f.c.distanceTo(e)-f.r<f.far;
    for(const a of this.actors){
      const o=a.o,d=Math.abs(o.x-e.x)+Math.abs(o.y-e.y)+Math.abs(o.z-e.z);
      const show=o.alive&&d<a.far*1.3;a.m.visible=show;if(a.extra&&!show)a.extra.visible=false;
      if(show)a.tick?.(t);
    }
    this.spin();
    for(const f of this.anim)f(t);
    const R=this.realm.rings;
    while(this.rings.length<R.length){const m=this.add(new T.TorusGeometry(1,.16,6,48),{material:flat('#ffd04a',{transparent:true,depthWrite:false})});this.rings.push(m);}
    this.rings.forEach((m,i)=>{const r=R[i];m.visible=!!r;if(!r)return;this.stand(m,r,0);m.rotateX(Math.PI/2);m.position.set(r.x+r.up[0]*.25,r.y+r.up[1]*.25,r.z+r.up[2]*.25);m.scale.set(r.r,r.r,1.4);m.material.opacity=Math.min(1,r.life*2);});
    this.guide();
    this.shade(this.realm.p,camera,shadowMap);
  }
  guide(){
    const r=this.realm,o=r.track&&r.index.get(r.track),g=this.arrow;
    if(o?.got)r.track=null;
    g.visible=!!o&&!o.got&&!r.dialog&&!r.reveal&&!r.won;if(!g.visible)return;
    const to=o.hidden&&!o.alive&&r.land.guides?.[o.id]||[o.x,o.y,o.z],p=r.p,v=new T.Vector3(to[0]-p.x,to[1]-p.y,to[2]-p.z);
    if(v.length()<5){g.visible=false;return;}
    const h=2.35;g.position.set(p.x+p.U[0]*h,p.y+p.U[1]*h,p.z+p.U[2]*h);g.lookAt(g.position.clone().add(v));
  }
  dispose(){for(const g of this.realm.land.geos||[])g.dispose();this.realm.land.geos=null;}
}
