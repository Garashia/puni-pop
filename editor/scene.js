import * as T from '/game/three.module.min.js';
import {sizes} from '/game/schema.js';

const V=(...args)=>new T.Vector3(...args);
const palette = {
  meadow:['#92d8f4','#e2f9fd','#7edc72','#d68b50','#a85b3a','#2eab72'],
  sunset:['#f8b995','#fff0c5','#ffc452','#c86046','#993c4e','#cf5151'],
  candy:['#e9c5ff','#ffedef','#ffaac9','#d89b6c','#b36370','#df58af'],
  night:['#32487e','#708fd2','#60cabf','#6a68a4','#564477','#128fa1']
};
const geo = {
  box:new T.BoxGeometry(), ball:new T.SphereGeometry(1,14,9),
  bush:new T.DodecahedronGeometry(1,0), gem:new T.OctahedronGeometry(),
  tube:new T.CylinderGeometry(.5,.5,1,18), cone:new T.ConeGeometry(.5,1,12),
  ring:new T.TorusGeometry(1,.13,8,32), base:new T.CircleGeometry(.5,20),
  water:new T.CircleGeometry(.5,48), foam:new T.RingGeometry(.46,.5,48)
};
const corners = [[-.5,-1,.5],[.5,-1,.5],[-.5,-1,-.5],[.5,-1,-.5],[-.5,0,-.5],[.5,0,-.5]];
const faces = [0,1,4,4,1,5,0,2,1,2,3,1,0,4,2,1,3,5,2,4,3,3,4,5];
geo.ramp=new T.BufferGeometry();
geo.ramp.setAttribute('position',new T.Float32BufferAttribute(faces.flatMap(i=>corners[i]),3));
geo.ramp.computeVertexNormals();
const materials=new Map();
const up = V(0,1,0), TAU = Math.PI*2;

function model(o, theme, ghost=false) {
  const group = new T.Group(), [, ,grass, soil, base, leaf] = palette[theme];
  const dims=Object.hasOwn(sizes,o.type)?sizes[o.type]:o.type==='fence'?[3.2,1,.2]:o.type==='pool'?[3,0,2.5]:[2.5,1,2];
  const color=o.color, w=o.w??dims[0],h=o.h??dims[1],d=o.d??dims[2], dir=-(o.dir||0)*Math.PI/180;
  const part=(shape,c,x,y,z,a,b=a,e=a,opacity=1)=>{
    const alpha=ghost?.51:opacity, key=c+' '+alpha;
    if(!materials.has(key)) materials.set(key,new T.MeshStandardMaterial({
      color:c,transparent:alpha<1,opacity:alpha,flatShading:shape==='bush'||shape==='gem',
      roughness:.8,side:shape==='ramp'?T.DoubleSide:T.FrontSide,depthWrite:alpha===1
    }));
    const m=new T.Mesh(geo[shape],materials.get(key));
    m.scale.set(a,b,e); m.position.set(x,y,z); group.add(m); return m;
  };
  const box=(...args)=>part('box',...args), ball=(...args)=>part('ball',...args);
  const tube=(...args)=>part('tube',...args), ring=(...args)=>part('ring',...args);
  const gold='#ffbe14', navy='#30355c', pink='#f64572', white='#fff9ed', aqua='#32e0db';
  function shadow(size){part('base','#2b4854',0,.016,0,size,size,size,.17).rotation.x=-Math.PI/2;}
  switch(o.type) {
    case 'block':case 'crumble':case 'ice':case 'move': {
      const ice=o.type==='ice',move=o.type==='move',weak=o.type==='crumble';
      const top=color||(ice?'#aff4ff':move?'#9f7bff':weak?'#fca68c':grass);
      const depth=Math.min(.4,h*.28), taper=Math.min(w,d)*.04;
      box(move?navy:ice?'#48afdf':base,0,-h*.8,0,w-taper,h*.4,d-taper);
      box(move?'#6393bb':ice?'#69deff':soil,0,-h*.3-depth*.5,0,w*.992,h*.6-depth,d*.992);
      box(top,0,-depth*.5,0,w,depth,d);
      if(weak) for(let i=-1;i<=1;i+=2)box(base,i*w*.19,.012,0,w*.025,.02,d*.55).rotation.y=i*.24;
      if(move) for(let i=-1;i<=1;i+=2) box(navy,i*w*.34,.01,0,w*.05,.02,d*.65);
      break;
    }
    case 'ramp':
      part('ramp',color||grass,0,0,0,o.dir%180?d:w,h,o.dir%180?w:d).rotation.y=dir;
      break;
    case 'gate':
      box(color||pink,0,-h/2,0,w,h,d,.69);
      for(const k of [-1,1])box(navy,k*w*.45,-h/2,0,.12*w,h,d*1.08);
      box(gold,0,-h/2,0,.22*w,.22*h,d*1.1); break;
    case 'crate':
      box(color||'#d99554',0,-h/2,0,w,h,d);
      for (const k of [-1,1]) {
        box('#733d31',k*w*.39,-h/2,0,.08*w,h*1.03,d*1.02);
        box('#fce1a2',0,-h/2,k*d*.51,w*.12,h*.9,.035).rotation.z=.66;
      }
      break;
    case 'wind':case 'hazard': {
      const fire=o.type==='hazard', tint=color||(fire?'#ff432c':'#43ccff');
      box(tint,0,h*.5,0,w,h,d,fire?.79:.23);
      if(fire){
        for(let i=-1;i<=1;i++)part('cone',gold,i*w*.27,h*.7,0,w*.21,h*.75,d*.45);
      }else for(let i=0;i<3;i++)ring(white,0,h*(i+.2)/3,0,w*.37,d*.37,w*.15,.72).rotation.x=Math.PI/2;
      break;
    }
    case 'spinner':
      shadow(1);tube(navy,0,.47,0,.6,.94,.6);
      box(color||pink,0,.72,0,w,.32,.32);ball(gold,0,1,0,.23);break;
    case 'windmill':
      tube(color||white,0,2,0,2.7,4,2.7);part('cone',pink,0,5,0,3.2,2,3.2);
      for(let k of [-1,1])box('#e1a55f',0,3.74,1.4,.46,5,.15).rotation.z=k*Math.PI/4;
      ball(gold,0,3.74,1.57,.38);break;
    case 'fence':
      for(let k of [-1,1]){
        box(color||white,k*w*.4,h/2,0,.16,h,.2);
        box(color||white,0,h*(.5+.2*k),0,w,.16,.14);
      }
      group.rotation.y=dir;break;
    case 'path':part('base',color||'#ffdc96',0,.018,0,w,d,1).rotation.x=-Math.PI/2;break;
    case 'pool': {
      // Both surfaces have unit diameter, so the outline matches the XZ trigger.
      const water=color||'#00caff',s=Math.min(w,d);
      part('water',water,0,.038,0,w,d,1,.87).rotation.x=-Math.PI/2;
      part('foam','#c4fbff',0,.056,0,w,d,1).rotation.x=-Math.PI/2;
      box('#ffffff',0,.07,0,s*.36,.02,s*.095);
      box('#ffffff',0,.07,0,s*.095,.02,s*.36);
      ball('#dcffff',-.26*w,.07,-.15*d,s*.055);
      ball(water,-.16*w,.16,-.25*d,s*.042);
      ball('#dcffff',.31*w,.06,.06*d,s*.033);
      break;
    }
    case 'tree':
      shadow(1.6);tube('#914627',0,.95,0,.46,1.9,.46);
      for(const i of [-1,1]) part('bush',color||leaf,i*.55,1.84,0,.85,.94,.86);
      part('bush',color||'#55cc6d',0,2.65,0,1,1.1,1);
      for(const i of [-1,1]) ball('#ff705d',i*.52,2.5-i*.39,.72,.16);break;
    case 'flower':
      tube(leaf,0,.3,0,.07,.65,.07);
      for(let i=0;i<5;i++)ball(color||white,.23*Math.sin(i*TAU/5),.6+.2*Math.cos(i*TAU/5),0,.16);
      ball(gold,0,.6,.09,.14);break;
    case 'rock':part('bush',color||'#9c98a7',0,.3,0,.67,.51,.56);break;
    case 'mushroom':
      shadow(.85);tube(white,0,.25,0,.38,.5,.38);
      ball(color||pink,0,.61,0,.55,.35,.55);ball(white,.16,.89,.16,.12,.08,.12);break;
    case 'flag':case 'checkpoint':
      shadow(.87);tube(white,0,1,0,.12,2,.12);tube(navy,0,.08,0,.64,.16,.64);
      box(color||(o.type==='flag'?pink:aqua),.48,1.65,0,.94,.64,.1);ball(gold,0,2.12,0,.14);break;
    case 'gem':
      shadow(.67);ball(color||gold,0,1,0,.47,.49,.47);
      part('cone',color||gold,0,1.52,0,.8,.81,.8);
      for(const k of [-1,1])ball(navy,k*.15,.99,.45,.045,.1,.035);
      break;
    case 'coin':
      shadow(.68);tube(color||gold,0,.76,0,.71,.15,.71).rotation.x=Math.PI/2;
      box('#fff099',0,.76,.09,.11,.4,.03);break;
    case 'goal':case 'portal':
      const goal=o.type==='goal', hue=color||(goal?gold:'#985cf5');
      shadow(2.5);tube(navy,0,.09,0,2.6,.18,2.6);
      tube(hue,0,.21,0,2.35,.11,2.35);
      const radius=goal?1.96:1.11;ring(hue,0,radius,0,radius);
      part('base',goal?'#fff4b1':'#c295ff',0,radius,0,radius*1.85,radius*1.85,1,.46);
      if(goal) for(let i=-1;i<=1;i++)part('gem',gold,i*.52,4.42-Math.abs(i)*.25,0,.21,.38,.21);
      break;
    case 'enemy':case '$spawn':{
      const player=o.type==='$spawn';
      shadow(1.58);ball(color||(player?aqua:navy),0,.68,0,.9,.75,.9);
      if(player) ball('#e8ffff',-.31,1.21,.43,.21,.1,.16);
      for(const i of [-1,1]) {
        ball(player?navy:pink,i*.28,.81,.83,.09,.19,.08);
        if(!player)part('cone',pink,i*.46,1.38,0,.38,.58,.38).rotation.z=-i*.4;
      }
      if(player)ball('#ff829e',0,.54,.86,.13,.07,.05);break;
    }
    case 'sign':
      box(soil,0,.66,0,.19,1.33,.19);box(color||'#f2b673',0,1.35,0,1.85,.94,.2);
      for(let i=0;i<2;i++)box('#814629',0,1.5-i*.3,.115,1.21-i*.3,.1,.04);break;
    case 'switch':
      tube(navy,0,.55,0,.17,1.1,.17);
      [color||pink,white,pink].forEach((c,i)=>tube(c,0,1.12,i*.12,1.53-i*.52,.17,1.53-i*.52).rotation.x=Math.PI/2);
      break;
    case 'plate':case 'spring':
      tube(navy,0,.09,0,2,.18,2);tube(color||(o.type==='spring'?pink:gold),0,.25,0,1.74,.2,1.74);
      ring(white,0,.36,0,.46).rotation.x=Math.PI/2;break;
    case 'boost':
      box(color||aqua,0,.07,0,2.1,.14,2.1);
      for(let k of [-1,1]) for(let i=0;i<=1;i++)box(white,k*.32,.16,i*.7-.36,.2,.04,1).rotation.y=.85*k;
      group.rotation.y=dir;break;
    default:box(color||'#ed41f7',0,.5,0,1,1,1,.6);
  }
  group.position.set(o.x,o.y,o.z);
  group.userData.item=o;
  return group;
}

export class Viewport {
  constructor(canvas, handlers) {
    this.canvas=canvas;
    this.handlers=handlers;
    const renderer=this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.camera=new T.OrthographicCamera(-14,14,14,-14,.1,80000);
    this.scene=new T.Scene();
    this.objects=new T.Group();this.overlay=new T.Group();this.guide=new T.Group();
    this.scene.add(this.objects,this.overlay,this.guide);
    this.scene.add(new T.HemisphereLight(0xfffaff,0xffe5f3,1.92));
    const sun=new T.DirectionalLight(0xfff9df,2.18);sun.position.set(-5,9,5);this.scene.add(sun);
    const fill=new T.DirectionalLight(0x80caff,1);fill.position.set(6,4,-5);this.scene.add(fill);
    this.grid=new T.GridHelper(160,160,'#3a7ba0','#5283a5');
    this.grid.material.opacity=.21;this.grid.material.transparent=true;this.grid.position.y=.009;
    this.scene.add(this.grid);this.tgt=V();this.pitch=.63;this.yaw=.62;this.zoom=27;
    this.ray=new T.Raycaster();
    this.events();
    new ResizeObserver(()=>this.layout()).observe(canvas);
    this.layout();
  }
  layout(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    this.aspect=w/Math.max(h,1);
    this.renderer.setSize(w,h,false); this.render();
  }
  render(){
    if(this.pending)return;
    this.pending=requestAnimationFrame(()=>{
      this.pending=null;
      const {zoom:z,aspect:a,camera:c,pitch:p,yaw:q,tgt}=this;
      Object.assign(c,{left:-z*a/2,right:z*a/2,top:z/2,bottom:-z/2});
      c.position.set(Math.sin(q)*Math.cos(p),Math.sin(p),Math.cos(q)*Math.cos(p)).multiplyScalar(30000).add(tgt);
      c.lookAt(tgt);c.updateProjectionMatrix();
      if(this.handle)this.handle.scale.setScalar(this.zoom/35);
      this.grid.position.x=Math.round(tgt.x);this.grid.position.z=Math.round(tgt.z);
      this.renderer.render(this.scene,c);
    });
  }
  update(map,sel){
    this.map=map;this.sel=sel;
    const [sky,sea]=palette[map.theme];
    this.canvas.style.background='linear-gradient('+sky+','+sea+')';
    this.objects.clear();this.lookup=new Map();
    const [x,y,z]=map.spawn;
    this.start={type:'$spawn',id:null,x,y,z};
    for(const o of [this.start,...map.objects]){
      const m=model(o,map.theme);this.lookup.set(o.id,m);this.objects.add(m);
    }
    this.updateOverlay();
  }
  dispose(group){
    group.traverse(o=>{if(o.userData.temporary){o.geometry.dispose();o.material.dispose();}});
    group.clear();
  }
  updateOverlay(){
    this.dispose(this.overlay);this.handle=null;
    let y=-Infinity,center=V(),count=0;
    const line=(a,b,c)=>{
      const l=new T.Line(new T.BufferGeometry().setFromPoints([a,b]),
        new T.LineDashedMaterial({color:c,dashSize:.29,gapSize:.15,depthTest:false}));
      l.computeLineDistances();l.renderOrder=9;l.userData.temporary=true;this.overlay.add(l);
    };
    for(const id of this.sel) {
      const m=this.lookup.get(id);if(!m)continue;
      center.add(m.position);count++;
      const box=new T.Box3().setFromObject(m).expandByScalar(.07);
      y=Math.max(box.max.y,y);
      const l=new T.Box3Helper(box,'#12375e');
      l.material.depthTest=false;l.material.transparent=true;l.material.opacity=.95;
      l.renderOrder=10;l.userData.temporary=true;this.overlay.add(l);
      const o=m.userData.item;
      if(o.type==='move'||o.type==='enemy'){
        const v=V(o.dx??(o.type==='enemy'?4:5),o.dy??0,o.dz??0);
        const ghost=model(o,this.map.theme,true);ghost.position.add(v);
        this.overlay.add(ghost);line(m.position,ghost.position,'#3748cc');
      }
      if(o.type==='portal'&&this.lookup.has(o.target))line(m.position,this.lookup.get(o.target).position,'#aa34dd');
      if(o.channel)for(const t of this.lookup.values()){
        if(t!==m&&t.userData.item.channel===o.channel)line(m.position,t.position,'#fa4361');
      }
    }
    if(count){
      center.divideScalar(count);center.y=y;
      this.handle=new T.Group();this.handle.position.copy(center);
      for(const [g,h,c] of [[new T.CylinderGeometry(.14,.14,1.52),.78,0x086348],[new T.ConeGeometry(.48,.95,20),1.95,0x008664]]){
        const m=new T.Mesh(g,new T.MeshBasicMaterial({color:c,depthTest:false,transparent:true}));
        m.userData.temporary=true;m.position.y=h;m.renderOrder=20;this.handle.add(m);
      }
      this.overlay.add(this.handle);
    }
    this.render();
  }
  fit(selected=false){
    const b=new T.Box3();
    if(!selected){this.yaw=.59;this.pitch=.63;}
    for(const [id,obj] of this.lookup)if(!selected||this.sel.has(id))b.expandByObject(obj);
    if(b.isEmpty())return;
    b.getCenter(this.tgt);
    const s=b.getSize(V()), maxSide=Math.hypot(s.x,s.z);
    this.zoom=Math.max(selected?9:15,maxSide*1.05/this.aspect,s.y+maxSide*.78);
    this.render();
  }
  top(){this.pitch=Math.PI/2-.005;this.yaw=0;this.render();}
  scale(factor){this.zoom=T.MathUtils.clamp(this.zoom*factor,2,60000);this.render();}
  resetTool(objects=null){
    this.guide.clear();this.guide.visible=false;
    if(objects) for(const o of objects)this.guide.add(model(o,this.map.theme,true));
    this.render();
  }
  pick(ev){
    const r=this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new T.Vector2((ev.clientX-r.left)*2/r.width-1,1-(ev.clientY-r.top)*2/r.height),this.camera);
    const hits=this.ray.intersectObjects(this.objects.children,true);
    return hits[0];
  }
  plane(y){
    return this.ray.ray.intersectPlane(new T.Plane(up,-y),V())||V();
  }
  location(hit){
    const s=this.handlers.step(), snap=n=>Math.round(n/s)*s;
    let v=this.plane(0);
    if(hit){
      const o=hit.object.parent.userData.item;
      v=hit.point.clone();
      v.y=o.type==='ramp'?v.y:o.y;
    }
    return V(snap(v.x),+v.y.toFixed(4),snap(v.z));
  }
  events(){
    const c=this.canvas,H=this.handlers, pointers=new Map();
    let drag=null,pinch=null;
    const distance=()=>{
      const [a,b]=pointers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    };
    c.oncontextmenu=e=>e.preventDefault();
    c.onwheel=e=>{e.preventDefault();this.scale(Math.exp(Math.max(-.5,Math.min(.5,e.deltaY*.0013))));};
    c.onpointerdown=e=>{
      if(H.hidePanels())return;
      document.activeElement?.blur(); c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);
      if(pointers.size>=2){
        if(drag?.moved&&['move','raise'].includes(drag.mode))H.commit();
        drag=null;pinch={d:distance(),zoom:this.zoom};return;
      }
      const hit=this.pick(e),o=hit?.object.parent.userData.item;
      const handle=this.handle&&this.ray.intersectObject(this.handle,true).length;
      const add=e.ctrlKey||e.metaKey||e.shiftKey;
      const mode=e.button===1||H.pan()?'pan':e.button===2?'orbit':H.placing()?'place':handle?'raise':o?'move':'orbit';
      drag={x:e.clientX,y:e.clientY,mode,o,yaw:this.yaw,pitch:this.pitch,tgt:this.tgt.clone(),add,
        height:o?.y??0,pt:this.plane(o?.y??0)};
      if(mode==='move'&&!this.sel.has(o.id)) { H.select(o.id,add); drag.fresh=true; }
      if(mode==='move'||mode==='raise')drag.positions=[...this.sel].map(k=>[k,this.lookup.get(k).position.clone()]);
    };
    c.onpointermove=e=>{
      if(pointers.has(e.pointerId))pointers.set(e.pointerId,e);
      if(pinch&&pointers.size>1){this.zoom=pinch.zoom*pinch.d/Math.max(distance(),1);this.scale(1);return;}
      const hit=this.pick(e), point=this.location(hit);
      H.coords(point);
      if(H.placing()){
        this.guide.visible=true;this.guide.position.copy(point);this.render();
      }
      if(!drag){
        const handle=this.handle&&this.ray.intersectObject(this.handle,true).length;
        c.style.cursor=H.pan()?'grab':H.placing()?'crosshair':handle?'ns-resize':hit?'move':'grab';return;
      }
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<4)return;
      drag.moved=true;
      if(drag.mode==='pan'){
        const scale=this.zoom/c.clientHeight;
        this.tgt.copy(drag.tgt).addScaledVector(V(1,0,0).applyQuaternion(this.camera.quaternion),-dx*scale)
          .addScaledVector(V(0,1,0).applyQuaternion(this.camera.quaternion),dy*scale);
      }else if(drag.mode==='orbit'){
        this.yaw=drag.yaw-dx*.007;
        this.pitch=T.MathUtils.clamp(drag.pitch+dy*.006,.08,Math.PI/2-.005);
      }else if(drag.mode!=='place'){
        const s=H.step(), snap=v=>Math.round(v/s)*s;
        const delta=drag.mode==='raise'?V(0,-dy*this.zoom/c.clientHeight,0):this.plane(drag.height).sub(drag.pt);
        delta.set(snap(delta.x),snap(delta.y),snap(delta.z));
        for(const [id,v] of drag.positions){
          const m=this.lookup.get(id);m.position.copy(v).add(delta);
          const values=m.position.toArray().map(n=>+n.toFixed(4));
          H.move(id,values);
          if(id===null)[this.start.x,this.start.y,this.start.z]=values;
        }
        this.updateOverlay();
      }
      this.render();
    };
    const finish=(e,cancel=false)=>{
      pointers.delete(e.pointerId); if(pointers.size<2)pinch=null;
      if(!drag)return;
      if(drag.mode==='place'&&!cancel)H.place(this.location(this.pick(e)));
      else if((drag.mode==='move'||drag.mode==='raise')&&drag.moved)H.commit();
      else if(!cancel&&!drag.moved&&drag.mode==='move'&&!drag.fresh)H.select(drag.o.id,drag.add);
      else if(!cancel&&!drag.moved&&drag.mode==='orbit'&&e.button===0)H.deselect();
      drag=null;
    };
    c.onpointerup=e=>finish(e);
    c.onpointercancel=e=>finish(e,true);
    c.onpointerleave=()=>{this.guide.visible=false;this.render();};
  }
}
