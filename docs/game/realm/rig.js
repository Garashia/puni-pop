// Camera for the large worlds. It works in the player's own frame, so the same
// orbit, follow and boom logic serves hills, loops and the far side of planets.
import * as T from '../three.module.min.js';
import {clamp,lerp,dot,add,unit,smooth} from './shape.js?v=5';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export class Rig{
  constructor(realm,camera){
    this.realm=realm;this.camera=camera;this.yaw=realm.land.spawn.yaw||0;this.pitch=.36;this.dist=8;this.hold=0;this.boom=8;
    this.q=new T.Quaternion();this.set=false;this.focus=new T.Vector3();this.speed=0;this.lift=0;this.fly=0;
    this.m=new T.Matrix4();this.intro=realm.land.shots?.length?{t:0,shots:realm.land.shots}:null;
  }
  drag(dx,dy){this.yaw-=dx*.006;this.pitch=clamp(this.pitch+dy*.004,-.25,1.25);this.hold=1.6;}
  turn(a){this.yaw+=a;this.hold=1.2;}
  behind(){const p=this.realm.p;this.yaw=Math.atan2(-p.fx,-p.fz);this.pitch=.36;this.hold=0;}
  // World direction of the course in front of the player, if it is a guided one.
  lane(){
    const r=this.realm,p=r.p,g=r.land.guide;if(!g||p.ride)return null;
    const n=g.nearest(p.x,p.y,p.z,this.s??null,60);
    if(n.d>26){this.s=null;return null;}
    this.s=n.s;return g.at(Math.min(g.length,n.s+7)).t;
  }
  steer(dt){
    const r=this.realm,p=r.p,land=r.land,v=Math.hypot(p.vx,p.vz);
    this.hold=Math.max(0,this.hold-dt);
    if(r.locked){
      const o=r.locked,l=r.local(o.x-p.x,o.y-p.y,o.z-p.z);this.yaw+=wrap(Math.atan2(-l[0],-l[2])-this.yaw)*(1-Math.exp(-dt*9));return;
    }
    if(p.ride){const k=p.ride.kind==='rail'?4.5:6;this.yaw+=wrap(Math.atan2(-p.fx,-p.fz)-this.yaw)*(1-Math.exp(-dt*k*(this.hold?0:1)));return;}
    if(this.hold||v<1.5)return;
    const lane=this.lane();
    if(lane){
      const l=r.local(...lane),want=Math.atan2(-l[0],-l[2]);
      // On a racing line the road decides, unless the player walks back.
      if(l[0]*p.vx+l[2]*p.vz>-.2*v){this.yaw+=wrap(want-this.yaw)*(1-Math.exp(-dt*3.2));return;}
      return;
    }
    // Free roaming: running sideways gently swings the view behind the player.
    const e=wrap(Math.atan2(-p.vx,-p.vz)-this.yaw),slide=(p.code&15)===2&&p.surface;
    this.yaw+=(slide?Math.sin(e)*3.4:Math.sin(e)*(land.follow??1.15)*Math.min(1,v/8))*dt;
  }
  frame(dt){
    const r=this.realm,p=r.p,c=this.camera,portrait=c.aspect<.86,v=Math.hypot(p.vx,p.vz);
    this.m.makeBasis(new T.Vector3(...p.X),new T.Vector3(...p.U),new T.Vector3(...p.Z));
    const target=new T.Quaternion().setFromRotationMatrix(this.m);
    const ride=p.ride?.kind,k=ride==='loop'?16:ride==='launch'?3.2:r.land.fields.length?7:9;
    if(!this.set)this.q.copy(target);else this.q.slerp(target,1-Math.exp(-dt*k));
    const U=new T.Vector3(...p.U),pos=new T.Vector3(p.x,p.y,p.z).addScaledVector(U,p.lift||0);
    if(r.hurt){pos.set(r.hurt.x,r.hurt.y,r.hurt.z).lerp(new T.Vector3(p.x,p.y,p.z),.3);}
    // Filter only the vertical part, so small jumps do not rock the view.
    if(!this.set){this.focus.copy(pos);this.set=true;}
    const d=pos.clone().sub(this.focus),h=d.dot(U);
    this.focus.add(d.addScaledVector(U,-h));
    const rate=p.surface||p.swim||ride?12:p.vy<-14?9:3.2;
    let gain=h*(1-Math.exp(-dt*rate));if(Math.abs(h-gain)>2.1)gain=h-Math.sign(h)*2.1;
    this.focus.addScaledVector(U,gain);
    this.speed+=(clamp((v-11)/22,0,1)-this.speed)*(1-Math.exp(-dt*3));
    this.fly+=((ride==='launch'&&p.ride.t>0?1:ride==='lift'?.6:0)-this.fly)*(1-Math.exp(-dt*2.6));
    const talk=r.dialog?.who&&r.dialog.who.type;this.chat=(this.chat||0)+((talk?1:0)-(this.chat||0))*(1-Math.exp(-dt*7));
    const slope=p.surface&&!ride?clamp((p.rise||0)/Math.max(6,v),-.5,.5):0;this.lift+=(slope-this.lift)*(1-Math.exp(-dt*2.2));
    const base=(portrait?9.4:8.3)*(r.land.zoom||1),dist=lerp(base*(1+this.speed*.2+this.fly*.75),4.6,this.chat);
    const lock=r.locked&&r.sight(r.locked),tilt=lock?clamp(Math.atan2(lock.dy,lock.d+3)*.8,-.25,.5):0;this.tilt=(this.tilt||0)+(tilt-(this.tilt||0))*(1-Math.exp(-dt*8));
    let pitch=clamp(this.pitch+(portrait?.05:0)-this.lift*.55-this.tilt-this.speed*.06,-.3,1.3);pitch=lerp(pitch,.2,this.chat);
    let yaw=this.yaw;
    if(talk){const o=r.dialog.who,l=r.local(o.x-p.x,o.y-p.y,o.z-p.z);const side=Math.atan2(-l[0],-l[2]);
      // A two-shot from whichever side has the clearer view.
      if(this.chatWith!==o){
        this.chatWith=o;const mid=[(o.x+p.x)/2+p.U[0],(o.y+p.y)/2+p.U[1],(o.z+p.z)/2+p.U[2]];
        const room=a=>r.collider.ray(...mid,...r.world(Math.sin(side+a),.2,Math.cos(side+a)),5.4,{})?.d??5.4;
        this.shoulder=room(1.08)+.3>=room(-1.08)?1.08:-1.08;
      }
      this.side=side+this.shoulder;
    }else this.chatWith=null;
    if(this.chat>.01&&this.side!==undefined)yaw+=wrap(this.side-yaw)*this.chat;
    const f=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).applyQuaternion(this.q);
    const up=new T.Vector3(0,1,0).applyQuaternion(this.q),eye=this.focus.clone().addScaledVector(up,.95);
    if(talk&&this.chat>.01){const o=r.dialog.who;eye.lerp(new T.Vector3((o.x+p.x)/2,(o.y+p.y)/2,(o.z+p.z)/2).addScaledVector(up,.95),this.chat);}
    // Shorten the boom in front of walls and hills.
    let max=dist;
    if(ride!=='launch'&&ride!=='loop'){
      const hit=r.collider.ray(eye.x,eye.y,eye.z,f.x,f.y,f.z,dist+.5,{});
      if(hit)max=clamp(hit.d-.45,1.3,dist);
    }
    this.boom=max<this.boom?lerp(this.boom,max,1-Math.exp(-dt*22)):lerp(this.boom,max,1-Math.exp(-dt*3));
    if(this.boom>max+1.2)this.boom=max+1.2;
    c.position.copy(eye).addScaledVector(f,this.boom);
    // Look slightly ahead and over the head, keeping the landing area in view.
    const ahead=new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)).applyQuaternion(this.q),look=eye.clone().addScaledVector(ahead,this.boom*.2*(1-this.chat)).addScaledVector(up,portrait?.1:.38-.95*this.chat);
    c.up.copy(up);c.lookAt(look);
    const fov=(portrait?66:56)+this.speed*(portrait?10:15)+this.fly*8-this.chat*9;
    if(Math.abs(c.fov-fov)>.05||c.userData.far!==1){c.fov=fov;c.near=.09;c.far=1100;c.userData.far=1;c.updateProjectionMatrix();}
    const show=r.reveal;
    if(show){
      // Cut to the prize, held a little above and toward the player.
      const o=show.o,u=new T.Vector3(...(o.up||[0,1,0])),q=new T.Vector3(o.x,o.y,o.z).addScaledVector(u,1.2),dir=pos.clone().sub(q);dir.addScaledVector(u,-dir.dot(u));if(dir.length()<1)dir.copy(f);dir.normalize();
      const a=show.age*.28-.25,side=dir.clone().cross(u);dir.multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a));
      c.position.copy(q).addScaledVector(dir,6.4).addScaledVector(u,1.7);c.up.copy(u);c.lookAt(q);
    }
  }
  // Opening flight over the level. Returns false when finished or skipped.
  tour(dt){
    const i=this.intro;if(!i)return false;
    i.t+=dt;const n=i.shots.length-1,T0=i.time||6.4,u=clamp(i.t/T0,0,1),e=u*u*(3-2*u)*n,k=Math.min(n-1,Math.floor(e)),f=e-k,at=(j,key)=>i.shots[clamp(j,0,n)][key];
    const cr=key=>[0,1,2].map(q=>{const a=at(k-1,key)[q],b=at(k,key)[q],c=at(k+1,key)[q],d=at(k+2,key)[q];return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f);});
    const c=this.camera;c.up.set(0,1,0);c.position.set(...cr('eye'));c.lookAt(...cr('look'));
    if(c.fov!==58||c.far!==1100){c.fov=58;c.near=.2;c.far=1100;c.updateProjectionMatrix();c.userData.far=0;}
    if(u>=1){this.intro=null;return false;}
    return true;
  }
}
