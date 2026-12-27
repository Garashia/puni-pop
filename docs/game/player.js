import * as T from './three.module.min.js';
import {group,ball,mesh,shadow,rand,ring,star} from './art.js?v=5';
import {clamp,top} from './physics.js?v=5';
import {ease} from './finish.js?v=5';
import {Jelly} from './jelly.js?v=5';
const tau=Math.PI*2;
const axis=new T.Vector3(0,0,1),velocity=new T.Vector3();
const flatten=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2),spin=new T.Quaternion(),yAxis=new T.Vector3(0,1,0),xAxis=new T.Vector3(1,0,0);
const basisM=new T.Matrix4(),ax=new T.Vector3(),ay=new T.Vector3(),az=new T.Vector3();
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
  const eyes=[],ouch=[];
  for(const k of [-1,1]){
    const eye=group(body,k*.237,.594,.633);
    eye.rotation.y=k*.343;eye.rotation.x=-.29;eyes.push(eye);
    ball(eye,black,0,0,0,.067,.122,.043);
    ball(eye,white,-.011,.049,.039,.024,.027,.018);
    const shut=group(body,k*.237,.6,.647);
    shut.rotation.copy(eye.rotation);ouch.push(shut);
    for(const j of [-1,1]){
      ball(shut,black,.01*k,j*.049,0,.115,.034,.039).rotation.z=j*k*.52;
    }
    const cheek=ball(body,pink,k*.37,.46,.596,.094,.049,.022);
    cheek.rotation.y=k*.57;
    ball(body,white,k*.38-.018,.48,.616,.022,.009,.012);
  }
  const wink=group(body,-.237,.605,.644);
  wink.rotation.copy(eyes[0].rotation);wink.visible=false;
  for(const k of [-1,1])ball(wink,black,.047*k,0,0,.083,.032,.038).rotation.z=-k*.49;
  const mouth=new T.Shape();
  mouth.moveTo(-.102,.015);mouth.quadraticCurveTo(0,-.014,.102,.015);
  mouth.bezierCurveTo(.1,-.166,-.1,-.166,-.102,.015);
  const smile=[mesh(body,new T.ShapeGeometry(mouth),black,0,.534,.705),
    ball(body,pink,0,.452,.709,.051,.025,.012)];
  ouch.push(ball(body,black,0,.458,.706,.096,.116,.035),
    ball(body,pink,0,.408,.73,.065,.035,.019));
  return {eyes,smile,ouch,wink};
}
export class PlayerArt{
  constructor(scene){
    this.scene=scene;
    // Orientation of the ground under the player. Identity on flat maps.
    this.frame=new T.Quaternion();this.up=new T.Vector3(0,1,0);
    const root=this.root=group(scene),body=this.body=group(root);
    this.skin=mesh(body,bodyGeometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.21,emissive:'#002f56',emissiveIntensity:.29}));
    const blue=this.blue=new T.MeshStandardMaterial({color:'#12dbff',roughness:.16});
    Object.assign(this,face(body));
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
    this.gel=new Jelly();
    this.rest=this.skin.geometry.attributes.position.array.slice();
    this.skin.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
    this.skin.frustumCulled=false;
    this.attachments=body.children.filter(a=>a!==this.skin).map(a=>({
      part:a,pos:a.position.clone(),scale:a.scale.clone()
    }));
    this.stars=group(root);
    const sun=flat('#ffdb1f'),rose=flat('#ff5a73');
    for(let i=0;i<5;i++){
      const a=i*tau/5;
      const spark=mesh(this.stars,star,i%2?rose:sun,.94*Math.cos(a),.18*Math.sin(a+.4),.72*Math.sin(a),.17,.17,.17);
      mesh(spark,star,white,0,0,-.19,1.22,1.22,1);
    }
    this.shield=group(root,0,.61,0);
    ball(this.shield,new T.MeshBasicMaterial({color:'#91faff',opacity:.13,transparent:true,depthWrite:false}),0,0,0,.945);
    ring(this.shield,flat('#ceffff'),0,0,0,.94,.019);
    ball(this.shield,white,-.51,.63,.47,.136,.051,.06).rotation.z=.62;
    this.waves=[];
    this.shadow=shadow(scene,0,0,.68);
    this.cursor=group(scene);
    for(const k of [-1,1]){
      const a=ball(this.cursor,white,k*.133,0,0,.057,.036,.207);a.rotation.y=k*.91;
    }
    this.charged=ball(root,blue,0,.56,.96,.32);
    this.shotArt=[];this.scraps=[];this.effects=[];
    this.facing=0;this.idle=1;
    this.reticle=ring(scene,flat('#fffbd2'),0,0,0,.88,.038);
    this.reticle.material.depthTest=false;this.reticle.renderOrder=4;
    this.dots=Array.from({length:9},()=>ball(scene,white,0,0,0,.062));
    root.traverse(m=>{m.castShadow=m.receiveShadow=false;});
  }
  burst(o,color,count,force=1){
    for(let i=0;i<count;i++){
      const t=rand()*tau,v=(1.4+rand()*2.5)*force;
      const u=this.up,b=ball(this.scene,color,o.x+u.x*.24,o.y+u.y*.24,o.z+u.z*.24,.12);b.castShadow=false;
      velocity.set(Math.sin(t)*v,rand()*5*force+.7,Math.cos(t)*v).applyQuaternion(this.frame);
      this.effects.push({b,vx:velocity.x,vy:velocity.y,vz:velocity.z,gx:u.x*12,gy:u.y*12,gz:u.z*12,life:.3+rand()*.29,size:.034+rand()*.139});
    }
  }
  // Reuse a small set of expanding rings, including for repeated bounces.
  wave(o,color,radius=1.45,y=.085,upright=false){
    let a=this.waves.find(v=>v.life<=0);
    if(!a){
      if(this.waves.length>=5)a=this.waves[0];
      else{
        const b=ring(this.scene,new T.MeshBasicMaterial({transparent:true,depthWrite:false}),0,0,0,1,.036);
        b.castShadow=b.receiveShadow=false;
        a={b};this.waves.push(a);
      }
    }
    a.b.position.set(o.x,o.y,o.z).addScaledVector(this.up,y);a.b.material.color.set(color);
    a.life=.34;a.radius=radius;a.upright=upright;
  }
  reset(softness){this.gel=new Jelly(softness);this.facing=0;this.idle=1;}
  deform(p,t,walk,hop){
    const gel=this.gel,cos=Math.cos(this.facing),sin=Math.sin(this.facing);
    const out={},rest=this.rest,geo=this.skin.geometry,pos=geo.attributes.position;
    // Evaluate in world axes so a turn does not rotate away stored momentum.
    function sample(x,y,z){
      gel.sample(x*cos+z*sin,y,z*cos-x*sin,out);
      const a=out.x,b=out.z;
      out.x=a*cos-b*sin;out.z=b*cos+a*sin;
      return out;
    }
    for(let i=0;i<rest.length;i+=3){
      sample(rest[i],rest[i+1],rest[i+2]);
      pos.setXYZ(i/3,out.x,out.y,out.z);
    }
    pos.needsUpdate=true;
    geo.computeVertexNormals();
    // Bind the face, hands, feet and highlights to the deformed surface.
    for(const a of this.attachments){
      const {part,pos:r,scale}=a;
      sample(r.x,r.y,r.z);
      part.position.copy(out);
      const ring=gel.rings[Math.min(7,Math.max(1,Math.round(r.y/1.15*7)))];
      const w=Math.pow(ring.rad,.68),h=1+ring.strain*.56;
      part.scale.set(scale.x*w,scale.y*h,scale.z*w);
    }
    const crown=gel.rings[7];
    this.sprout.rotation.z=Math.sin(t*5)*.26-(crown.x*cos-crown.z*sin)*1.38;
    this.sprout.rotation.x=(crown.x*sin+crown.z*cos)*1.38;
    if(t%4.5<.135)this.eyes.forEach(a=>a.scale.y*=.08);
    for(let i=0;i<2;i++){
      const d=(i===0?-1:1)*Math.sin(hop);
      this.feet[i].position.z+=d*walk*.22;
      this.feet[i].position.y+=Math.max(0,-d)*walk*.16;
      this.arms[i].position.z-=d*walk*.23;
      this.arms[i].position.y+=.028+.062*Math.sin(t*3.3)+(p.surface?0:.19);
    }
  }
  update(world,t,dt,yaw,camera){
    const p=world.finish?.hero||world.p,speed=Math.hypot(p.vx,p.vz);
    if(p.U){
      this.frame.setFromRotationMatrix(basisM.makeBasis(ax.set(...p.X),ay.set(...p.U),az.set(...p.Z)));this.up.set(...p.U);
    }else{this.frame.identity();this.up.set(0,1,0);}
    const U=this.up,ride=p.ride?.kind;
    const moving=!!world.locked||speed>.44||p.charging||!p.surface;
    this.idle=!world.running?1:moving?0:Math.min(1,this.idle+dt);
    const angle=!moving&&this.idle>.78?yaw:Math.atan2(p.fx,p.fz);
    const diff=angle-this.facing;this.facing+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*13));
    const hop=t*14,walk=clamp(speed/7,0,1)*(p.surface?1:0);
    const hurt=world.hurt,age=hurt?.age||0,inv=!hurt&&p.inv>0;
    const fade=hurt?clamp((.58-age)/.125,0,1):inv?clamp((1.25-p.inv)*5,.23,1):1;
    const size=Math.cbrt(p.mass)*fade;
    if(hurt)this.facing=yaw;
    if(world.finish){
      const f=world.finish;
      this.facing=f.yaw+Math.PI*(1-ease(f.age,.42,1.14));
    }
    for(const a of this.eyes)a.visible=!hurt;
    for(const a of this.smile)a.visible=!hurt;
    for(const a of this.ouch)a.visible=!!hurt;
    this.root.position.set(p.x,p.y,p.z).addScaledVector(U,p.lift||0);
    this.root.quaternion.copy(this.frame).multiply(spin.setFromAxisAngle(yAxis,this.facing));
    this.body.scale.setScalar(size);
    this.body.visible=fade>.001;
    this.body.rotation.x=hurt?-.255:0;
    this.body.rotation.z=hurt?.22*Math.sin(age*21):0;
    this.body.position.set(0,0,0);
    if(ride==='launch'&&p.ride.t>0){
      // Tumble around the middle of the body during a flight.
      const a=p.ride.t*11,h=.55*size;this.body.rotation.x=a;this.body.position.set(0,h-h*Math.cos(a),-h*Math.sin(a));
    }else if(ride==='rail'){this.body.rotation.z=.12*Math.sin(t*7);this.body.rotation.x=.16;}
    else if(ride==='loop')this.body.rotation.x=.22;
    this.stars.visible=!!hurt&&age<.57;
    if(hurt){
      this.stars.position.y=size*1.45+.15;
      this.stars.rotation.y=age*7;
      this.stars.scale.setScalar(fade);
      for(const a of this.stars.children)a.rotation.set(0,-age*7,age*12+a.position.x);
    }
    this.shield.visible=inv;
    if(inv){
      this.shield.rotation.set(-.36,yaw-this.facing,0,'YXZ');
      this.shield.scale.setScalar((1+.055*Math.cos(p.inv*12))*Math.min(1,fade*1.6,p.inv*7));
    }
    for(const a of this.waves){
      if(!a.b.visible&&a.life<=0)continue;
      a.life=Math.max(0,a.life-dt);
      a.b.visible=a.life>0;
      a.b.material.opacity=a.life/.34;
      a.b.scale.setScalar(a.radius*(1-.88*(a.life/.34)**2));
      if(a.upright)a.b.quaternion.copy(camera.quaternion);
      else a.b.quaternion.copy(this.frame).multiply(flatten);
    }
    this.deform(p,t,walk,hop);
    this.charged.visible=p.charging;
    const front=this.gel.sample(p.fx*.69,.52,p.fz*.69);
    const s=Math.sin(this.facing),c=Math.cos(this.facing);
    this.charged.position.set((front.x*c-front.z*s)*size,front.y*size,(front.x*s+front.z*c)*size+.13);
    this.charged.scale.setScalar(.2+.28*p.charge+.023*Math.sin(t*28));
    let floor=-Infinity;
    const under=world.realm&&!world.finish?world.footing(p):null;
    if(world.realm)floor=under?p.y-(under.d-.6):world.finish?world.finish.base:-Infinity;
    else for(const o of world.blocks)if(o.alive&&Math.abs(p.x-o.x)<o.w/2+.23&&Math.abs(p.z-o.z)<o.d/2+.23){
      const y=top(o,p);if(y<=p.y+.16)floor=Math.max(floor,y);
    }
    const onFloor=Number.isFinite(floor);
    this.shadow.visible=onFloor&&fade>.001;
    if(onFloor){
      this.shadow.position.set(p.x,floor+.046,p.z);
      const spread=size*this.gel.rings[2].rad*clamp(1-(p.y-floor)*.088,.46,1);
      this.shadow.scale.set(1.82*spread,1.47*spread,1);
      if(under){
        this.shadow.position.set(under.x,under.y,under.z).addScaledVector(U,.05);
        this.shadow.quaternion.setFromUnitVectors(axis,velocity.set(under.nx,under.ny,under.nz));
      }
    }
    this.cursor.visible=!world.won&&!!p.surface&&!ride&&!world.dialog&&(moving||world.running);
    this.cursor.position.set(p.fx*1.24,.095-1.24*(p.nx||0)*p.fx-1.24*(p.nz||0)*p.fz,p.fz*1.24).applyQuaternion(this.frame).add(ax.set(p.x,p.y,p.z));
    this.cursor.quaternion.copy(this.frame).multiply(spin.setFromAxisAngle(yAxis,Math.atan2(-p.fx,-p.fz)));
    const target=p.charging?world.aim():null;
    this.reticle.visible=!world.locked&&!!target;
    if(target){
      if(target.pt)this.reticle.position.set(...target.pt);else this.reticle.position.set(target.o.x,p.y+.62+target.dy,target.o.z);
      this.reticle.quaternion.copy(camera.quaternion);this.reticle.scale.setScalar(1+.067*Math.cos(t*10));
    }
    const plan=p.charging?world.shotPlan(target):null;
    this.dots.forEach((d,i)=>{
      d.visible=!!plan;if(!plan)return;
      const u=(i+1)*plan.duration/(this.dots.length+1);
      d.position.set(plan.x+plan.vx*u,plan.y+plan.vy*u,plan.z+plan.vz*u).addScaledVector(U,-3*u*(u-1/120));
    });
    while(this.scraps.length<world.fragments.length){
      const root=group(this.scene),drop=group(root);
      const halo=ring(root,flat('#baffff'),0,0,0,.4,.023);
      halo.rotation.x=Math.PI/2;
      ball(drop,this.blue,0,0,0,.33,.247,.33);
      ball(drop,this.blue,.05,.19,0,.105,.137,.105);
      ball(drop,white,-.12,.124,.25,.073,.044,.038);
      ball(drop,white,0,.018,.329,.086,.025,.018);
      ball(drop,white,0,.018,.329,.025,.086,.018);
      root.traverse(m=>{m.castShadow=m.receiveShadow=false;});
      this.scraps.push({root,halo,drop});
    }
    this.scraps.forEach(({root,halo,drop},i)=>{
      const f=world.fragments[i];root.visible=!!f;if(!f)return;
      const pulse=Math.sin(f.age*6),r=1+(f.amount-.2)*1.25;
      if(f.b)root.position.set(f.x,top(f.b,f)+.04,f.z);else{root.position.set(f.x,f.y,f.z).addScaledVector(U,.04);root.quaternion.copy(this.frame);}
      root.scale.setScalar(r*Math.min(1,(35-f.age)*1.6));
      halo.scale.setScalar(1+.13*pulse);
      drop.position.y=(f.b?f.y-root.position.y:f.lift)+.20+.075*pulse;
      drop.rotation.y=yaw;
      drop.scale.set(1-.055*pulse,1+.12*pulse,1-.055*pulse);
    });
    while(this.shotArt.length<world.shots.length){
      const b=ball(this.scene,this.blue,0,0,0,.3);ball(b,white,-.3,.47,.8,.18);this.shotArt.push(b);
    }
    this.shotArt.forEach((b,i)=>{
      const a=world.shots[i];b.visible=!!a;
      if(a){
        b.position.set(a.x,a.y,a.z);
        const recoil=(a.impact||0)/.2;
        const stretch=1.18+.15*Math.sin(a.life*29)-.63*recoil;
        const radius=a.r/Math.sqrt(stretch);
        b.scale.set(radius,radius,a.r*stretch);
        b.quaternion.setFromUnitVectors(axis,velocity.set(a.vx,a.vy,a.vz).normalize());
      }
    });
    for(const f of this.effects){
      f.life-=dt;f.vx-=dt*f.gx;f.vy-=dt*f.gy;f.vz-=dt*f.gz;f.b.position.x+=f.vx*dt;f.b.position.y+=f.vy*dt;f.b.position.z+=f.vz*dt;
      f.b.scale.setScalar(f.size*Math.min(1,Math.max(0,f.life*4)));
      if(f.life<=0)f.b.removeFromParent();
    }
    this.effects=this.effects.filter(f=>f.life>0);
  }
}
