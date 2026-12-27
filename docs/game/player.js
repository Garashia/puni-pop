import * as T from './three.module.min.js';
import {group,ball,mesh,shadow,rand,ring} from './art.js';
import {clamp,top} from './physics.js';
const tau=Math.PI*2;
const flat=color=>new T.MeshBasicMaterial({color});
const black=flat('#122451'),white=flat('#ffffff'),pink=flat('#ff7192');
function bodyGeometry(){
  const points=[[0,0],[.29,.013],[.49,.057],[.625,.16],[.69,.295],[.7,.428],[.665,.604],[.588,.793],[.48,.933],[.343,1.034],[.22,1.092],[.113,1.14],[0,1.15]].map(p=>new T.Vector2(...p));
  const geo=new T.LatheGeometry(points,36),pos=geo.getAttribute('position'),rgb=[];
  const base=new T.Color('#0060dc'),mid=new T.Color('#00cfff'),high=new T.Color('#66fff0');
  for(let i=0;i<pos.count;i++){
    const h=pos.getY(i);
    const c=h<.54?base.clone().lerp(mid,h/.54):mid.clone().lerp(high,(h-.54)/.63);
    rgb.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));return geo;
}
function face(body){
  const eyes=[];
  for(const k of [-1,1]){
    const eye=group(body,k*.237,.594,.633);
    eye.rotation.y=k*.343;eye.rotation.x=-.29;eyes.push(eye);
    ball(eye,black,0,0,0,.067,.122,.043);
    ball(eye,white,-.011,.049,.039,.024,.027,.018);
    const cheek=ball(body,pink,k*.37,.46,.596,.094,.049,.022);
    cheek.rotation.y=k*.57;
    ball(body,white,k*.38-.018,.48,.616,.022,.009,.012);
  }
  const mouth=new T.Shape();
  mouth.moveTo(-.102,.015);mouth.quadraticCurveTo(0,-.014,.102,.015);
  mouth.bezierCurveTo(.1,-.166,-.1,-.166,-.102,.015);
  mesh(body,new T.ShapeGeometry(mouth),black,0,.534,.705);
  ball(body,pink,0,.452,.709,.051,.025,.012);
  return eyes;
}
export class PlayerArt{
  constructor(scene){
    this.scene=scene;
    const root=this.root=group(scene),body=this.body=group(root);
    this.skin=mesh(body,bodyGeometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.21,emissive:'#002f56',emissiveIntensity:.29}));
    const blue=this.blue=new T.MeshStandardMaterial({color:'#12dbff',roughness:.16});
    this.eyes=face(body);
    this.sprout=group(body,.09,1.05,-.07);
    ball(this.sprout,blue,0,.144,0,.156,.193,.161).rotation.z=-.53;
    ball(this.sprout,white,-.04,.241,.128,.046,.033,.022);
    this.arms=[];this.feet=[];
    for(const k of [-1,1]){
      this.arms.push(ball(body,blue,k*.65,.33,.02,.164,.158,.18));
      this.feet.push(ball(body,blue,k*.32,.117,.33,.218,.135,.261));
    }
    for(const k of [-1,1]){
      const spec=ball(body,white,k*.334,.902,k===-1?.376:-.386,.136,.067,.036);
      spec.rotation.set(-.53,k*.66,-k*.26);
      ball(body,white,k*.474,.791,k===-1?.345:-.345,.05,.042,.03);
    }
    this.shadow=shadow(scene,0,0,.68);
    this.cursor=group(scene);
    for(const k of [-1,1]){
      const a=ball(this.cursor,white,k*.133,0,0,.057,.036,.207);a.rotation.y=k*.91;
    }
    this.charged=ball(root,blue,0,.56,.96,.32);
    this.shotArt=[];this.effects=[];
    this.facing=0;this.idle=1;
    this.reticle=ring(scene,flat('#fffbd2'),0,0,0,.88,.038);
    this.reticle.material.depthTest=false;this.reticle.renderOrder=4;
    this.dots=Array.from({length:9},()=>ball(scene,white,0,0,0,.062));
    root.traverse(m=>{m.castShadow=m.receiveShadow=false;});
  }
  burst(o,color,count,force=1){
    for(let i=0;i<count;i++){
      const t=rand()*tau,v=(1.4+rand()*2.5)*force;
      const b=ball(this.scene,color,o.x,o.y+.24,o.z,.12);b.castShadow=false;
      this.effects.push({b,vx:Math.sin(t)*v,vz:Math.cos(t)*v,vy:rand()*5*force+.7,life:.3+rand()*.29,size:.034+rand()*.139});
    }
  }
  update(world,t,dt,yaw,camera){
    const p=world.p,speed=Math.hypot(p.vx,p.vz);
    const moving=speed>.44||p.charging||!p.surface;
    this.idle=!world.running?1:moving?0:Math.min(1,this.idle+dt);
    const angle=this.idle>.78?yaw:Math.atan2(p.fx,p.fz);
    const diff=angle-this.facing;this.facing+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*13));
    const hop=t*14,walk=clamp(speed/7,0,1)*(p.surface?1:0);
    const size=.73+.27*p.mass, wobble=Math.sin(t*3.3)*.037+Math.sin(hop*2)*walk*.058;
    const stretch=1+p.squash+wobble+Math.min(.245,Math.abs(p.vy)*.02)-p.charge*.29;
    const width=size/Math.sqrt(stretch);
    this.root.position.set(p.x,p.y,p.z);this.root.rotation.y=this.facing;
    this.body.scale.set(width,stretch*size,width);
    this.body.rotation.z=Math.sin(t*3.3)*.038+walk*.083*Math.sin(hop);
    this.body.rotation.x=speed*.016;
    this.body.visible=p.inv<=0||Math.sin(t*28)>-.4;
    this.sprout.rotation.z=Math.sin(t*5)*.3+this.body.rotation.z*2;
    this.eyes.forEach(a=>a.scale.y=(t%4.5)<.135?.08:1);
    for(let i=0;i<2;i++){
      const d=(i===0?-1:1)*Math.sin(hop);
      this.feet[i].position.z=.33+d*walk*.26;
      this.feet[i].position.y=.117+Math.max(0,-d)*walk*.17;
      this.arms[i].position.z=-d*walk*.27;
      this.arms[i].position.y=.35+.057*Math.sin(t*3.3)+(p.surface?0:.24);
    }
    this.charged.visible=p.charging;
    this.charged.scale.setScalar(.2+.28*p.charge+.023*Math.sin(t*28));
    let floor=-Infinity;
    for(const o of world.blocks)if(o.alive&&Math.abs(p.x-o.x)<o.w/2+.23&&Math.abs(p.z-o.z)<o.d/2+.23){
      const y=top(o,p);if(y<=p.y+.16)floor=Math.max(floor,y);
    }
    const onFloor=Number.isFinite(floor);
    this.shadow.visible=onFloor;
    if(onFloor)this.shadow.position.set(p.x,floor+.046,p.z);
    this.cursor.visible=!!p.surface&&(moving||world.running);
    this.cursor.position.set(p.x+p.fx*1.24,p.y+.095,p.z+p.fz*1.24);this.cursor.rotation.y=Math.atan2(-p.fx,-p.fz);
    const target=p.charging?world.aim():null;
    this.reticle.visible=!!target;
    if(target){
      this.reticle.position.set(target.o.x,p.y+.62+target.dy,target.o.z);
      this.reticle.quaternion.copy(camera.quaternion);this.reticle.scale.setScalar(1+.067*Math.cos(t*10));
    }
    this.dots.forEach((d,i)=>{
      d.visible=p.charging;if(!d.visible)return;
      const r=(i+1)*.095;
      if(target)d.position.set(p.x+(target.o.x-p.x)*r,p.y+.62+r*target.dy,p.z+(target.o.z-p.z)*r);
      else d.position.set(p.x+p.fx*r*10,p.y+.62+r*.5-r*r*.44,p.z+p.fz*r*10);
    });
    while(this.shotArt.length<world.shots.length){
      const b=ball(this.scene,this.blue,0,0,0,.3);ball(b,white,-.3,.47,.8,.18);this.shotArt.push(b);
    }
    this.shotArt.forEach((b,i)=>{
      const a=world.shots[i];b.visible=!!a;
      if(a){b.position.set(a.x,a.y,a.z);b.scale.setScalar(a.r);}
    });
    for(const f of this.effects){
      f.life-=dt;f.vy-=dt*12;f.b.position.x+=f.vx*dt;f.b.position.y+=f.vy*dt;f.b.position.z+=f.vz*dt;
      f.b.scale.setScalar(f.size*Math.min(1,Math.max(0,f.life*4)));
      if(f.life<=0)f.b.removeFromParent();
    }
    this.effects=this.effects.filter(f=>f.life>0);
  }
}
