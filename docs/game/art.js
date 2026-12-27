import * as T from './three.module.min.js';
import {RoundedBoxGeometry} from './RoundedBoxGeometry.js';
import {THROUGH} from './finish.js?v=5';
const PI=Math.PI, TAU=2*PI;
const themes={
  meadow:['#46beff','#c4f7ff','#8ce451','#54be54','#f7b465','#e38b51','#49cc81','#94df46','#77caee'],
  candy:['#6cb9ff','#ffe3f9','#ffc3de','#f079af','#ffdda1','#e69d76','#6fe6cd','#fb75bd','#9abced'],
  sunset:['#9470e7','#ffdeb0','#ffca54','#ef843e','#f49a67','#ba5e57','#fb5e50','#ffa638','#c490af'],
  night:['#151351','#836cce','#a597ff','#705be4','#6d66bf','#524593','#5dc9d0','#f671bf','#4b4990']
};
let seed=231;
export function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
export function group(p,x=0,y=0,z=0){const g=new T.Group();p.add(g);g.position.set(x,y,z);return g;}
const sphere=new T.SphereGeometry(1,12,9), low=new T.IcosahedronGeometry(1,0), cube=new T.BoxGeometry(), cyl=new T.CylinderGeometry(1,1,1,20);
low.setAttribute('normal',low.getAttribute('position').clone());
const materials=new Map();
function paint(c){
  if(c?.isMaterial)return c;
  if(!materials.has(c))materials.set(c,new T.MeshLambertMaterial({color:c}));
  return materials.get(c);
}
export function mesh(p,geometry,c,x=0,y=0,z=0,w=1,h=1,d=1){
  const a=new T.Mesh(geometry,paint(c));a.scale.set(w,h,d);a.position.set(x,y,z);p.add(a);
  a.castShadow=a.receiveShadow=!a.material.transparent;a.frustumCulled=true;return a;
}
export const ball=(p,c,x,y,z,w,h=w,d=w)=>mesh(p,sphere,c,x,y,z,w,h,d);
const dot=(p,c,x,y,z,w,h=w,d=w)=>mesh(p,low,c,x,y,z,w,h,d);
export const box=(p,c,x,y,z,w,h,d)=>mesh(p,cube,c,x,y,z,w,h,d);
function round(p,c,x,y,z,w,h,d,r=.12){return mesh(p,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z);}
function tube(p,c,x,y,z,r,h,r2=r,n=16){
  return r===r2?mesh(p,cyl,c,x,y,z,r,h,r):mesh(p,new T.CylinderGeometry(r,r2,h,n),c,x,y,z);
}
export function ring(p,c,x,y,z,r,t){
  return mesh(p,new T.TorusGeometry(r,t,8,40),c,x,y,z);
}
function disk(p,c,x,y,z,r,t){const a=ring(p,c,x,y,z,r,t);a.rotation.x=PI/2;return a;}
function shine(c){return new T.MeshBasicMaterial({color:c});}
const white=shine('#ffffff'),dark=shine('#18284a'),gold=shine('#fff4a7');
function starGeo(){
  const s=new T.Shape();
  for(let i=0;i<10;i++){
    const a=i*PI/5,r=i%2?.51:.97;
    s[i?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a));
  }
  s.closePath();
  return new T.ExtrudeGeometry(s,{depth:.16,bevelEnabled:true,bevelThickness:.06,bevelSize:.035,bevelSegments:2});
}
export const star=starGeo();
function glowTexture(){
  const can=document.createElement('canvas');can.width=can.height=64;
  const ctx=can.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'#fff');grad.addColorStop(.54,'#ffffffcc');grad.addColorStop(1,'#ffffff00');
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(can);
}
const shade=new T.MeshBasicMaterial({color:'#272358',map:glowTexture(),transparent:true,opacity:.32,depthWrite:false});
const plane=new T.PlaneGeometry(1,1);
export function shadow(p,x,z,r,y=.022){
  const a=mesh(p,plane,shade,x,y,z,2.5*r,2*r,1);a.rotation.x=-PI*.5;return a;
}
// Group repeated static shapes into hardware instanced draws.
function batch(root){
  root.updateMatrixWorld(true);
  const buckets=new Map(),inv=new T.Matrix4().copy(root.matrixWorld).invert();
  root.traverse(m=>{
    if(!m.isMesh)return;
    const id=m.geometry.uuid+(m.material.isMeshLambertMaterial?'std':m.material.uuid);
    if(!buckets.has(id))buckets.set(id,[]);
    buckets.get(id).push(m);
  });
  for(const items of buckets.values()){
    if(items.length<2)continue;
    const first=items[0], standard=first.material.isMeshLambertMaterial;
    const merged=new T.InstancedMesh(first.geometry,standard?paint('#ffffff'):first.material,items.length);
    merged.castShadow=first.castShadow;merged.receiveShadow=first.receiveShadow;
    items.forEach((a,i)=>{
      merged.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,a.matrixWorld));
      if(standard)merged.setColorAt(i,a.material.color);
      a.removeFromParent();
    });
    root.add(merged);
  }
}
function cloud(p,x,y,z,s){
  const a=group(p,x,y,z);a.scale.setScalar(s);
  for(const [i,h,r] of [[0,1,2.1],[-1.7,.44,1.48],[1.7,.4,1.35],[-2.8,.1,.9],[2.95,.05,.73]]){
    ball(a,'#fffaff',i,h,rand(),r,r*.85,r*.85);
  }
  ball(a,'#f9fdff',0,0,0,3.4,.64,1.72);
}
function balloon(p,x,y,z,s,c){
  const a=group(p,x,y,z);a.scale.setScalar(s);
  for(let i=0;i<10;i++){
    const t=i*TAU/10;
    ball(a,i%2?c:'#fff7cf',.7*Math.cos(t),0,.7*Math.sin(t),.48,1.26,.48);
  }
  tube(a,c,0,-1.02,0,.72,.62,.33);tube(a,'#805442',0,-1.35,0,.36,.11);
  for(const k of [-1,1])tube(a,'#704638',k*.23,-1.62,0,.028,.55);
  tube(a,'#d37340',0,-2,0,.36,.4,.28,8);
}
function sky(scene,root,pal,world,animate){
  const night=world.map.theme==='night';
  scene.background=new T.Color(pal[1]);
  scene.fog=new T.FogExp2(pal[1],night?.014:.016);
  const dome=new T.Mesh(new T.SphereGeometry(145,36,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false, uniforms:{up:{value:new T.Color(pal[0])},horizon:{value:new T.Color(pal[1])}},
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 up,horizon;varying vec3 dir;void main(){
      float h=normalize(dir).y;
      vec3 c=mix(horizon,up,smoothstep(-.23,.32,h));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  }));
  scene.add(dome);
  const [sx,sy,sz]=world.map.spawn, bg=group(root,sx,sy,sz-12);
  for(let i=0;i<32;i++){
    const a=i*TAU/32,r=44+rand()*22, h=10+rand()*17;
    ball(bg,pal[8],Math.cos(a)*r,-20,Math.sin(a)*r,6+rand()*4,h,7);
  }
  for(let i=0;i<23;i++){
    const a=TAU*i/23,r=32+rand()*23;
    cloud(bg,Math.sin(a)*r,rand()*16-4,Math.cos(a)*r,.64+rand()*1.32);
  }
  for(let i=0;i<15;i++){
    const a=i*TAU/15;
    cloud(bg,Math.sin(a)*27,-8+rand()*2,Math.cos(a)*28,2.2+rand());
  }
  for(const [x,y,z,s,c] of [[-8,8.2,-18,1.04,'#ff485d'],[24,7.1,-21,1.25,'#ffb42e'],[29,8,11,1.4,'#e741a2'],[-24,10,14,1.25,'#17cecb'],[-5.6,8.7,-35,.79,'#944bf3']]){
    const g=group(scene,sx+x,sy+y,sz-12+z);balloon(g,0,0,0,s,c);batch(g);
    animate.push(t=>g.position.y=sy+y+Math.sin(t*.68+x)*.48);
  }
  if(night){
    ball(bg,gold,13,9,-34,3.5);
    for(let i=0;i<300;i++){
      const a=rand()*TAU;dot(bg,white,Math.sin(a)*43,rand()*30-3,Math.cos(a)*43,.04+rand()*.075);
    }
  }else{
    const g=group(bg,16,-6,-32);g.rotation.z=.12;
    ['#ff5c77','#ffab39','#fff069','#67ec86','#44dfea','#8685ff'].forEach((c,i)=>{
      mesh(g,new T.TorusGeometry(18-i*.69,.365,8,64,PI),shine(c));
    });
  }
  return dome;
}
function flower(p,x,z,col){
  const s=.69+rand()*.57,g=group(p,x,0,z);g.scale.setScalar(s);
  box(g,'#329858',0,.16,0,.042,.34,.042);
  for(let i=0;i<5;i++){
    const a=i*TAU/5;
    dot(g,col,.122*Math.cos(a),.34+.115*Math.sin(a),-.05*Math.sin(a),.093,.092,.075);
  }
  dot(g,'#ffaf13',0,.344,.052,.093);
  dot(g,'#249747',.08,.12,0,.13,.059,.065).rotation.z=.56;
}
function tree(g,pal,col){
  const s=.81+.4*rand();g.scale.setScalar(s);
  shadow(g,.24,-.16,1.62);
  tube(g,'#a14e37',0,.95,0,.19,1.9,.31,10);
  tube(g,'#a95331',.26,1.24,0,.11,.97,.17,8).rotation.z=-.74;
  const c=col||(rand()>.4?pal[6]:pal[7]);
  ball(g,c,0,2.5,0,1.25,1.55,1.15);
  ball(g,c,-.68,2.09,.2,.8,.91,.78);
  ball(g,c,.65,2.17,.1,.79,1,.82);
  ball(g,c,.26,2.12,.63,.76,.88,.67);
  for(const [x,y,z] of [[-.69,2.42,.93],[.64,1.99,1.2],[.43,3.18,.9]]){
    ball(g,'#ff4554',x,y,z,.182,.208,.181);dot(g,'#ffdd90',x-.055,y+.08,z+.15,.044);
  }
  dot(g,pal[6],.6,.29,0,.52,.43,.47);dot(g,pal[7],-.42,.25,.22,.4,.35,.41);
}
function island(g,o,pal,detail,pools){
  const {w,h,d}=o,cap=Math.min(.48,h*.42),mid=h-cap;
  const grass=o.color||pal[2];
  round(g,pal[5],0,-cap-mid*.5,0,w*.985,mid,d*.985,.33);
  round(g,pal[4],0,-cap-mid*.29,0,w*.996,mid*.6,d*.996,.16);
  round(g,pal[3],0,-cap*.76,0,w+.045,cap*.82,d+.045,.14);
  round(g,grass,0,-cap*.44,0,w+.12,cap*.89,d+.12,.185);
  if(!detail)return;
  // Small scallops on the lip and candy flecks in the biscuit sides.
  for(let s=0;s<4;s++){
    const a=group(g);a.rotation.y=s*PI/2;
    const len=s%2?d:w, depth=s%2?w:d;
    for(let i=-len/2+.56;i<len/2-.32;i+=.74+rand()*.45){
      dot(a,pal[3],i,-cap*.94,depth/2-.092,.33,.12+rand()*.25,.14);
      if(mid>1)dot(a,'#ffce84',i,-cap-mid*(.18+rand()*.29),depth/2-.018,.1+rand()*.09,.08,.045);
    }
  }
  for(let i=0;i<Math.min(w*d*.79,170);i++){
    const x=(rand()-.5)*(w-.55),z=(rand()-.5)*(d-.55);
    const c=(i%2===0?'#ffffff':'#2e963e'),mix=new T.Color(grass).lerp(new T.Color(c),i%2?.34:.18);
    dot(g,mix.getHex(),x,.003,z,.05+rand()*.12,.008,.044+rand()*.04);
    // Keep randomly scattered grass and flowers out of the water.
    if((i%6===0||i%14===0)&&pools.some(p=>Math.abs(p.y-o.y)<.32&&
      ((o.x+x-p.x)/(p.w*.5+.18))**2+((o.z+z-p.z)/(p.d*.5+.18))**2<1))continue;
    if(i%6===0){
      for(let j=-1;j<=1;j++)dot(g,pal[3],x+j*.074,.069,z,.043,.092+rand()*.08,.042).rotation.z=-j*.55;
    }
    if(i%14===0 && Math.abs(x)>w*.29 && w>4.2)flower(g,x,z,['#ffffff','#ffe95b','#ff82a3'][i%3]);
  }
}
function slope(g,o,pal){
  const {w,h,d}=o,a=o.dir%180===0?w:d,b=o.dir%180===0?d:w;
  g.rotation.y=-o.dir*PI/180;
  const v=[[-a/2,0,-b/2],[a/2,0,-b/2],[a/2,-h,b/2],[-a/2,-h,b/2],[-a/2,-h,-b/2],[a/2,-h,-b/2]];
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute([0,3,2,0,2,1,0,1,5,0,5,4,0,4,3,1,2,5,3,4,5,3,5,2].flatMap(i=>v[i]),3));
  geom.computeVertexNormals();mesh(g,geom,o.color||pal[4]);
  for(let i=0;i<7;i++){
    const f=(i+.5)/7;
    box(g,i%2?'#e89b55':'#ffd98c',0,-h*f,.0+b*(f-.5),a,.07,Math.hypot(h,b)/7-.025).rotation.x=Math.atan2(h,b);
  }
}
function windmill(g,c,animate){
  shadow(g,0,0,1.6);tube(g,'#fff0c9',0,2.1,0,1,4.2,1.54,16);
  tube(g,'#d06548',0,.27,0,1.53,.5,1.59);
  tube(g,c||'#ff4e4e',0,5,0,.18,1.8,1.46);
  tube(g,'#a53740',0,4.12,0,1.46,.18);
  round(g,'#7f4636',0,.81,1.41,1,1.78,.3,.14);
  for(const k of [-1,1])box(g,'#3787a2',k*.77,2.32,1.02,.37,.64,.19);
  const hub=group(g,0,3.65,1.64);
  for(let i=0;i<4;i++){
    const b=group(hub);b.rotation.z=i*PI/2;
    box(b,'#a55232',0,1.47,0,.16,2.94,.17);
    box(b,'#fffbe6',.33,1.9,0,.55,1.98,.15);
    for(let j=0;j<4;j++)box(b,'#f5ab50',.34,1+j*.6,.1,.6,.067,.06);
  }
  ball(hub,'#e44339',0,0,.18,.39);ball(hub,'#ffd83b',0,0,.45,.21);
  animate.push(t=>hub.rotation.z=t*.46+.54);
}
const coinRim=new T.TorusGeometry(.257,.033,6,24);
const jewelGeo=new T.LatheGeometry([[0,-.55],[.25,-.51],[.43,-.36],[.5,-.15],[.49,.04],[.4,.24],[.22,.48],[.055,.8],[0,.84]].map(([x,y])=>new T.Vector2(x,y)),24);
// Keep collectible transforms on the CPU. Draw each shape/material pair once.
export function batchPickups(scene,root,animate){
  const sets=new Map();
  root.traverse(m=>{
    if(!m.isMesh)return;
    const key=m.geometry.uuid+m.material.type+(m.material.emissiveIntensity||0);
    if(!sets.has(key))sets.set(key,[]);
    sets.get(key).push(m);
  });
  scene.remove(root);
  const batches=[];
  for(const items of sets.values()){
    const base=items[0],mat=base.material.clone();mat.color.set(0xffffff);
    const draw=new T.InstancedMesh(base.geometry,mat,items.length);draw.frustumCulled=false;
    scene.add(draw);batches.push({items,draw});
  }
  animate.push(()=>{
    root.updateMatrixWorld();
    for(const {items,draw} of batches){
      let n=0;
      for(const m of items){
        if(!m.parent.parent.visible)continue;
        draw.setMatrixAt(n,m.matrixWorld);draw.setColorAt(n++,m.material.color);
      }
      draw.count=n;draw.instanceMatrix.needsUpdate=true;
      if(draw.instanceColor)draw.instanceColor.needsUpdate=true;
    }
  });
}
const pebble=new T.SphereGeometry(1,9,6);
const poolBed=new T.LatheGeometry([.90,.82,.785,.76,.67,.45,.24,0]
  .map(r=>new T.Vector2(r,.091)),32);
const poolSkin=new T.LatheGeometry([[.893,.052],[.86,.104],[.76,.129],[.56,.14],[0,.15]]
  .map(([r,y])=>new T.Vector2(r,y)),32);
const rippleGeo=new T.RingGeometry(.945,1,32);
function pool(g,o,animate,detail){
  const basin=group(g),s=Math.min(1,Math.min(o.w,o.d)*.55);
  basin.scale.set(.5*o.w,s,.5*o.d);
  const tint=new T.Color(o.color||'#00caff'),foam=tint.clone().lerp(white.color,.47);
  // Model the depth with a colored bed and a convex clear coat. Both renderers
  // see the same glints even without a reflection map or custom shader.
  const rim=group(basin);
  tube(rim,'#798ba8',0,.044,0,.94,.087);
  const bed=poolBed.clone(),tones=[
    tint,foam,white.color,tint,tint.clone().multiplyScalar(.12),tint,
    tint.clone().lerp(foam,.46),foam
  ];
  const rgb=[];
  for(let i=0;i<bed.attributes.position.count;i++)tones[i%tones.length].toArray(rgb,i*3);
  bed.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  mesh(rim,bed,new T.MeshBasicMaterial({vertexColors:true}));
  const n=detail?16:11,colors=['#ffefcf','#eee2ce','#ebd6be','#fff3db'];
  for(let i=0;i<n;i++){
    const a=TAU*i/n;
    const stone=mesh(rim,pebble,colors[i%4],.902*Math.sin(a),.066,.902*Math.cos(a),
      3.43/n,.122+.026*Math.cos(i*1.9),.111);
    stone.rotation.y=a;
  }
  for(const [x,z,r] of [[-.52,.37,.16],[-.3,.48,.047],[.37,-.45,.12]]){
    mesh(rim,pebble,white,x,.149,z,r,.012,r*.32).rotation.y=x;
  }
  batch(rim);
  const skin=mesh(basin,poolSkin,new T.MeshStandardMaterial({
    color:tint,emissive:tint,emissiveIntensity:.25,roughness:.16,
    transparent:true,opacity:.46,depthWrite:false
  }));
  skin.renderOrder=-1;
  const ripple=mesh(basin,rippleGeo,new T.MeshBasicMaterial({
    color:foam,transparent:true,opacity:.72,depthWrite:false
  }),0,.163,0);
  ripple.rotation.x=-PI*.5;
  // Keep the recovery marker and floating bubbles circular on long pools.
  const badge=group(g,-o.w*.225,0,-o.d*.31);
  badge.scale.setScalar(s);
  tube(badge,white,0,0,0,.351,.102).rotation.x=PI*.5;
  tube(badge,shine('#00b47e'),0,0,0,.301,.128).rotation.x=PI*.5;
  box(badge,white,0,0,0,.404,.126,.156);
  box(badge,white,0,0,0,.126,.404,.153);
  batch(badge);
  const bubbles=[],glass=new T.MeshBasicMaterial({color:foam,transparent:true,opacity:.75,depthWrite:false});
  for(let i=0;i<(detail?5:2);i++){
    const b=group(g);
    mesh(b,pebble,glass);
    mesh(b,low,white,-.33,.49,.74,.31,.26,.22);
    bubbles.push(b);
  }
  animate.push(t=>{
    const u=t+.41*o.x-.32*o.z,phase=u*.72-Math.floor(u*.72);
    skin.scale.y=1+.053*Math.sin(u*3.8);
    ripple.scale.setScalar(.17+phase*.62);ripple.material.opacity=.83*(1-phase);
    badge.position.y=s*(.92+.074*Math.sin(u*2.75));
    badge.rotation.y=.48*Math.sin(u*1.32);
    for(let i=0;i<bubbles.length;i++){
      const b=bubbles[i],p=((u*.67+i/bubbles.length)%1+1)%1,a=2.4*i+.24*Math.sin(u+i);
      b.position.set(o.w*.262*Math.cos(a),s*(.145+.68*p),o.d*.241*Math.sin(a));
      b.scale.setScalar(s*(.074+.045*(i%2))*Math.sin(PI*p));
    }
  });
}
// Only the crossed goal allocates this rig. Its open centre stays clear even
// when the camera pushes past the ring for the close-up.
function goalBurst(g,r,base,contact,band,veil){
  const parts=g.children.filter(a=>a!==veil);
  const rim=group(g),burst=group(g,0,r,-.05);
  const originals=new Map(),fades=new Map();
  for(const a of parts){
    if(a!==base&&a!==contact)rim.add(a);
    originals.set(a,a.material);
    const source=a===band?gold:a.material;
    if(!fades.has(source))fades.set(source,new T.MeshBasicMaterial({
      color:source.color,map:source.map,transparent:true,depthWrite:false
    }));
    a.material=fades.get(source);
  }
  const pearls=rim.children.filter(a=>a.geometry===sphere);
  const clearGold=new T.Color('#ffbd18'),lightGold=new T.Color('#fffbcb');
  const arc=new T.RingGeometry(.975,1,64);
  const waves=['#ffcd2b','#fff2a3'].map(c=>mesh(burst,arc,
    new T.MeshBasicMaterial({color:c,transparent:true,depthWrite:false})));

  // Two instanced draws. Thin four-point rays flash first, then stars drift.
  const ray=new T.Shape();
  for(let i=0;i<8;i++){
    const a=i*PI/4,s=i%2?.24:1;
    ray[i?'lineTo':'moveTo'](Math.sin(a)*s,Math.cos(a)*s);
  }
  ray.closePath();
  function lights(geo,count){
    const draw=new T.InstancedMesh(geo,new T.MeshBasicMaterial({
      transparent:true,depthWrite:false
    }),count);
    draw.frustumCulled=false;
    for(let i=0;i<count;i++)draw.setColorAt(i,i%2?clearGold:lightGold);
    burst.add(draw);return draw;
  }
  const glints=lights(new T.ShapeGeometry(ray),16),stars=lights(star,9);
  const pose=new T.Object3D(),smooth=T.MathUtils.smoothstep;
  function scatter(draw,u,flash){
    draw.visible=u>=0&&u<1;
    if(!draw.visible)return;
    const spread=u*(2-u),pulse=Math.sin(PI*Math.sqrt(u));
    draw.material.opacity=1-smooth(u,.32,1);
    for(let i=0;i<draw.count;i++){
      const a=TAU*(i+.5)/draw.count+(flash?0:.12+u*.24);
      const distance=r+.18+spread*(flash?.96:1.28+.55*Math.cos(i*2.4));
      const s=pulse*(1+.23*Math.sin(i*2.1));
      pose.position.set(distance*Math.sin(a),distance*Math.cos(a)-(flash?0:.69*u*u),-.55*u);
      pose.rotation.z=flash?-a:(i%2?-1:1)*u*2.8;
      if(flash)pose.scale.set(.12*s,.56*s,1);
      else pose.scale.setScalar(.18*s);
      pose.updateMatrix();draw.setMatrixAt(i,pose.matrix);
    }
    draw.instanceMatrix.needsUpdate=true;
  }
  return finish=>{
    if(!finish){
      // A retry may reset the world without rebuilding its scene.
      g.rotation.y=0;veil.visible=true;
      rim.removeFromParent();burst.removeFromParent();
      for(const [a,mat] of originals){a.material=mat;a.visible=true;g.add(a);}
      base.scale.set(r*.89,.118,r*.89);base.position.y=.055;
      for(const p of pearls)p.scale.setScalar(.082);
      for(const m of fades.values())m.dispose();
      burst.children.forEach(a=>{a.material.dispose();if(a.isInstancedMesh)a.dispose();});
      arc.dispose();glints.geometry.dispose();return;
    }
    const {age,yaw}=finish,elapsed=age-THROUGH;
    g.rotation.y=yaw;veil.visible=false;
    rim.visible=base.visible=contact.visible=burst.visible=age<1.15;
    if(!rim.visible)return;
    const charge=smooth(age,0,THROUGH),cool=smooth(elapsed,.02,.34);
    const fade=smooth(age,.58,1.12),recede=smooth(age,.42,1.11);
    for(const [source,m] of fades)m.opacity=source.opacity*(1-fade);
    band.material.color.copy(clearGold).lerp(lightGold,1-4*charge*(1-charge)-cool);
    pearls.forEach((p,i)=>{
      const glint=Math.max(0,Math.cos(i*TAU/12-age*15))**5;
      p.scale.setScalar(.082+(1-cool)*charge*(.055+.075*glint));
    });
    // Recede behind the moving hero before contracting, leaving the floor clear.
    rim.position.z=-2.75*smooth(age,THROUGH,.86);
    rim.scale.setScalar(1+.06*charge*(1-cool)-.57*recede);
    base.position.y=.055*(1-recede);base.scale.y=.118*(1-recede);
    burst.visible=elapsed>=0;
    if(!burst.visible)return;
    waves.forEach((wave,i)=>{
      const u=(elapsed-i*.108)/(i?.66:.57);
      wave.visible=u>=0&&u<1;
      if(!wave.visible)return;
      wave.scale.setScalar(r+.18+(i?1.42:2.18)*u*(2-u));
      wave.material.opacity=.88*(1-smooth(u,.06,1));
    });
    scatter(glints,elapsed/.36,true);
    scatter(stars,elapsed/.76,false);
  };
}
function prop(g,o,pal,animate,detail,pools){
  const {type:t,color:c,w,h,d}=o;
  switch(t){
    case 'block':island(g,o,pal,detail,pools);break;
    case 'ramp':slope(g,o,pal);break;
    case 'ice':case 'move':case 'crumble':{
      const color=c||({move:'#9f7bff',ice:'#62dcff',crumble:'#ff9961'})[t];
      round(g,color,0,-h*.5,0,w,h,d,.18);
      round(g,t==='ice'?'#d1ffff':'#fff2cf',0,-h*.7,0,w+.02,h*.15,d+.02,.07);
      if(t==='crumble')for(let i=-1;i<=1;i++)box(g,'#b76754',i*.32,.016,i*.17,.55,.02,.08).rotation.y=i%2?.4:-1;
      if(t==='move')for(const k of [-1,1])box(g,'#ffffff',0,.013,k*.42,1,.018,.16);
      if(t==='ice')for(const k of [-1,0,1])box(g,'#aaf4ff',k*w*.15,.014,0,.21,.02,Math.min(w,d)*.5).rotation.y=.56;
      break;}
    case 'tree':tree(g,pal,c);break;
    case 'pool':pool(g,o,animate,detail);break;
    case 'windmill':windmill(g,c,animate);break;
    case 'path':{
      const rw=(o.origin.w||2.5)*.5,rd=(o.origin.d||2)*.5;
      ball(g,c||'#ffdb8d',0,.005,0,rw,.025,rd);
      for(let i=0;i<13;i++)dot(g,i%2?'#ffd378':'#f4bb69',(rand()-.5)*rw*1.5,.031,(rand()-.5)*rd*1.18,.05+rand()*.07,.008,.048);
      break;}
    case 'fence':{
      g.scale.y=o.origin.h||1;
      const width=o.origin.w||3.2,posts=Math.min(30,Math.max(2,Math.ceil(width/.69)));
      g.rotation.y=-o.dir*PI/180;
      for(let i=0;i<posts;i++){
        const x=(width-.2)*(i/(posts-1)-.5);
        box(g,c||'#ffbf72',x,.44,0,.22,.9,.2);
        dot(g,c||'#ffbf72',x,.9,0,.147,.1,.136);
        for(const y of [.28,.68])dot(g,'#895037',x,y,.106,.031);
      }
      for(const y of [.28,.68])box(g,'#c87946',0,y,0,width,.16,.144);break;}
    case 'flower':flower(g,0,0,c||['#ff588b','#fff26c','#ffffff'][Math.floor(rand()*3)]);break;
    case 'mushroom':
      shadow(g,0,0,.5);tube(g,'#fff4d3',0,.24,0,.17,.54,.23);
      ball(g,c||'#ff4c45',0,.58,0,.52,.36,.52);
      for(let i=0;i<5;i++)ball(g,'#fff8dd',.368*Math.cos(i*1.256),.78,.368*Math.sin(i*1.256),.101,.072,.101);
      ball(g,'#fff8dd',0,.93,0,.16,.028,.16);break;
    case 'rock':dot(g,c||'#979bbb',0,.35,0,.64,.48,.52);shadow(g,0,0,.63);break;
    case 'sign':
      shadow(g,0,0,.43);tube(g,'#a56239',0,.59,0,.112,1.22);
      round(g,'#aa5e39',0,1.15,0,1.65,.95,.17);
      round(g,c||'#ffcb70',0,1.2,.08,1.62,.83,.15);
      box(g,'#be512d',0,1.2,.166,.78,.142,.042);
      for(const k of [-1,1])box(g,'#be512d',k*.16,1.37,.17,.53,.15,.044).rotation.z=k*-.66;
      g.children.slice(-3).forEach((a,i)=>{if(i===0){a.rotation.z=PI/2;a.scale.x=.47;}});
      break;
    case 'flag':case 'checkpoint':{
      shadow(g,0,0,.42);tube(g,'#fff8ce',0,1.27,0,.061,2.56);
      ball(g,'#ffb327',0,2.58,0,.135);
      const flag=round(g,c||(t==='flag'?'#ff5372':'#3598ed'),.59,2.01,0,1.1,.74,.094,.05);
      mesh(g,star,white,.55,2.04,.052,.23,.23,.1);
      if(t==='checkpoint')animate.push(()=>{if(o.on)flag.material=paint('#00e495');});
      break;}
    case 'gem':{
      const main=group(g,0,1.1,0);
      mesh(main,jewelGeo,new T.MeshStandardMaterial({color:c||'#ffb500',roughness:.2,emissive:'#ff7c00',emissiveIntensity:.42}));
      for(const k of [-1,1])ball(main,dark,k*.148,-.075,.469,.046,.107,.03);
      ball(main,white,-.193,.233,.375,.084,.125,.03).rotation.z=-.49;
      const sparkle=mesh(main,star,gold,.53,.45,0,.152,.152,.18);
      animate.push(t=>{main.position.y=1.12+.127*Math.sin(t*2.4+o.x);main.rotation.y=.48*Math.sin(t*1.8+o.z);sparkle.scale.setScalar(.105+.069*Math.sin(t*4));});break;}
    case 'coin':{
      const main=group(g,0,.73,0);
      tube(main,c||'#ffae19',0,0,0,.31,.115).rotation.x=PI/2;
      for(const k of [-1,1]){
        mesh(main,coinRim,'#fff081',0,0,k*.06);
        mesh(main,star,gold,0,0,k*.063,.192,.192,.035);
      }
      animate.push(t=>{main.position.y=.74+.11*Math.sin(t*3+o.z);main.rotation.y=t*1.9+o.z*.12;});break;}
    case 'gate':
      round(g,c||'#ec4359',0,-h*.5,0,w,h,d,.1);
      for(let i=-.4;i<=.41;i+=.2)box(g,'#ff9277',w*i,-h*.5,0,w*.06,h*.97,d+.025);
      round(g,'#fff2ca',0,-h*.5,d/2,1.26,1.25,.14);ring(g,'#e7445c',0,-h*.5,d/2+.1,.4,.09);
      ball(g,'#f74844',0,-h*.5,d/2+.1,.17,.17,.04);break;
    case 'crate':
      round(g,c||'#d77537',0,-h*.5,0,w,h,d,.08);
      for(const k of [-1,1]){
        box(g,'#ffbe62',0,-h*.5,0,w*1.2,h*.13,d+.03).rotation.z=k*Math.atan2(h,w);
        box(g,'#ffdc80',0,-h*.5+k*h*.42,0,w+.03,h*.13,d+.04);
      }break;
    case 'plate':case 'switch':{
      shadow(g,0,0,.76);const m=group(g,0,t==='switch'?1.12:.11,0);
      if(t==='switch')tube(g,'#93556a',0,.51,0,.115,1.08);else m.rotation.x=-PI/2;
      const target=ball(m,c||'#fb4059',0,0,0,.72,.72,.17);
      ring(m,white,0,0,.124,.44,.091);
      ring(m,'#712e5f',0,0,-.04,.71,.054);
      ball(m,white,0,0,.155,.129,.129,.04);
      animate.push(()=>{if(o.on)target.material=paint('#13da86');});break;}
    case 'spring':
      for(let i=0;i<3;i++)disk(g,'#494f88',0,.08+i*.107,0,.535,.076);
      tube(g,c||'#ff4864',0,.35,0,.886,.24);
      disk(g,'#fff3a0',0,.473,0,.7,.067);mesh(g,star,'#ffea42',0,.48,0,.51,.51,.036).rotation.x=-PI/2;break;
    case 'boost':
      g.rotation.y=-o.dir*PI/180;round(g,c||'#fa6c1d',0,.05,0,2,.11,2.35);
      for(let j=-1;j<=1;j++)for(const k of [-1,1])box(g,white,k*.35,.12,j*.61,.89,.03,.18).rotation.y=-k*.48;break;
    case 'wind':
      disk(g,c||'#35eeed',0,.05,0,.94,.06);
      for(let i=0;i<5;i++){
        const a=disk(g,new T.MeshBasicMaterial({color:c||'#cbffff',opacity:.48,transparent:true}),0,0,0,.85,.037);
        animate.push(t=>{const f=(t*.58+i/5)%1;a.position.y=h*f;a.material.opacity=.72*(1-f);a.scale.setScalar(.89+f*.41);});
      }break;
    case 'hazard':
      box(g,c||'#af3755',0,.03,0,w,.07,d);
      for(let i=0;i<Math.min(w/.6,15);i++)for(let j=0;j<Math.min(d/.6,15);j++){
        tube(g,'#ff5466',(i+.5)*w/Math.min(Math.ceil(w/.6),15)-w/2,h/2,(j+.5)*d/Math.min(Math.ceil(d/.6),15)-d/2,.016,h,.26,6);}
      break;
    case 'spinner':
      box(g,c||'#ed3c5b',0,.49,0,w,.31,.31);ball(g,'#832860',0,.49,0,.51);
      for(const k of [-1,1])ball(g,'#ffa626',w*.48*k,.49,0,.336);
      animate.push(()=>g.rotation.y=o.angle);break;
    case 'enemy':{
      const a=group(g);shadow(g,0,0,.64);
      ball(a,c||'#da328d',0,.58,0,.65,.59,.63);
      for(const k of [-1,1]){
        ball(a,'#752964',k*.36,.18,.12,.31,.22,.46);
        ball(a,white,k*.203,.64,.555,.153,.162,.057);
        ball(a,dark,k*.157,.64,.606,.056,.093,.03);
        box(a,dark,k*.184,.77,.615,.33,.066,.036).rotation.z=k*.33;
        tube(a,'#fff7b9',k*.42,1.1,0,.02,.53,.17,7).rotation.z=-k*.42;
      }
      animate.push(t=>{a.position.y=.092*Math.abs(Math.sin(t*5));a.rotation.z=.12*Math.sin(t*5);});break;}
    case 'portal':case 'goal':{
      const isGoal=t==='goal',r=isGoal?1.96:1.11;
      const contact=shadow(g,0,0,r);
      const base=tube(g,'#ffca61',0,.055,0,r*.89,.118);
      const band=ring(g,c||(isGoal?'#ffb700':'#a455ff'),0,r,0,r,.16);
      ring(g,white,0,r,0,r-.2,.052);
      for(let i=0;i<12;i++){
        const a=i*TAU/12;ball(g,i%2?white:gold,Math.cos(a)*r,r+Math.sin(a)*r,.14,.082);
      }
      if(isGoal){
        mesh(g,star,'#ffb21a',0,r*2,0,.74,.74,.68);
        mesh(g,star,gold,0,r*2,.17,.53,.53,.33);
      }
      const veil=mesh(g,new T.CircleGeometry(r-.18,32),new T.MeshBasicMaterial({color:isGoal?'#fff4a6':'#efc2ff',transparent:true,opacity:.26,side:T.DoubleSide,depthWrite:false}),0,r,0);
      let celebrate;
      if(isGoal)animate.push((t,world)=>{
        if(world.finish?.goal===o){
          celebrate??=goalBurst(g,r,base,contact,band,veil);
          celebrate(world.finish);return;
        }
        if(celebrate){celebrate(null);celebrate=null;}
        if(world.gems>=world.map.need){veil.material.opacity=.46+.16*Math.sin(t*5);band.material=gold;}
      });break;}
  }
}
const single=(g,o)=>{const a=[];prop(g,o,themes.meadow,a,false,[]);return a[0];};
export const modelGem=single,modelCoin=single;
export const goalModel=(g,o,animate)=>prop(g,o,themes.meadow,animate,false,[]);
export function build(world,scene){
  seed=483;const pal=themes[world.map.theme],staticRoot=group(scene),background=group(scene),animate=[];
  const skyMesh=sky(scene,background,pal,world,animate);
  batch(background);background.traverse(m=>{m.castShadow=m.receiveShadow=false;});
  const pickups=group(scene),pools=world.objects.filter(o=>o.type==='pool');
  const fixed=['block','tree','fence','rock','flag','path','ramp','ice','hazard','sign','flower','mushroom','spring','boost'];
  for(const o of world.objects){
    const isStatic=fixed.includes(o.type),g=group(isStatic?staticRoot:(o.type==='coin'||o.type==='gem')?pickups:scene,o.x,o.y,o.z);
    prop(g,o,pal,animate,world.objects.length<300,pools);
    if(!isStatic){
      animate.push(()=>{g.visible=o.alive;g.position.set(o.x,o.y+(o.crack?.055*Math.sin(o.crack*60):0),o.z);});
      if(!['windmill','flag'].includes(o.type))g.traverse(m=>m.castShadow=false);
    }
  }
  batch(staticRoot);
  staticRoot.userData.fixed=true;background.userData.fixed=true;
  batchPickups(scene,pickups,animate);
  const hemi=new T.HemisphereLight('#fffdfa',world.map.theme==='night'?'#c6a4ff':'#ffdbeb',1.69);
  const sun=new T.DirectionalLight('#fff8e2',2.03),[x,y,z]=world.map.spawn;
  sun.position.set(x-18,y+32,z+4);sun.target.position.set(x,y,z-13);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-24,right:24,top:26,bottom:-26,far:95});
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.035;sun.shadow.bias=-.00035;
  scene.add(hemi,sun,sun.target);
  return {skyMesh,sun,update(t){for(const f of animate)f(t,world);}};
}
export function dispose(scene){
  const materialsUsed=new Set(),geos=new Set();
  scene.traverse(a=>{
    if(a.isInstancedMesh)a.dispose();
    if(a.shadow?.dispose)a.shadow.dispose();
    if(a.geometry)geos.add(a.geometry);
    if(a.material)materialsUsed.add(a.material);
  });
  geos.forEach(a=>a.dispose());materialsUsed.forEach(a=>a.dispose());materials.clear();
}
