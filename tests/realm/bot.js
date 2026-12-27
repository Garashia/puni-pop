// Plays a realm with stick, jump and fire inputs only. World positions come
// from the course file, so a changed layout fails loudly instead of silently.
import {Realm} from '../../docs/game/realm/sim.js?v=5';
export const DT=1/120;
const len=Math.hypot;

export class Bot{
  constructor(land,saved=null){
    this.log=[];this.t=0;this.picks=[];
    this.r=new Realm(land,(name,o)=>{this.log.push(name);this['on_'+name]?.(o);},saved);
  }
  get p(){return this.r.p;}
  count(name){return this.log.filter(n=>n===name).length;}
  // One tick. Conversations are read to the end and choices taken in order.
  tick(x=0,z=0){
    const r=this.r;this.t+=DT;
    if(r.dialog){const page=r.dialog.pages[r.dialog.i];r.advance(page.ask?(this.picks.shift()??0):null);return;}
    r.step(DT,x,z);
  }
  wait(time,until=()=>false){for(let i=0;i<time/DT;i++){if(until())return true;this.tick();}return until();}
  settle(time=3){return this.wait(time,()=>!!this.p.surface&&!this.r.reveal&&!this.r.hurt&&!this.p.ride&&!this.r.queueReveal?.length);}
  stick(to,soft=false){
    const p=this.p,l=this.r.local(to[0]-p.x,to[1]-p.y,to[2]-p.z),d=len(l[0],l[2]);
    // On a planet the target may be underfoot, on the far side.
    if(this.r.land.fields.length&&Math.abs(l[1])>3&&d<Math.abs(l[1])*.9){const f=d>.6?[l[0]/d,l[2]/d]:[p.fx,p.fz];return [f[0],f[1],Math.hypot(d,l[1])];}
    if(d<.02)return [0,0,d];
    const k=soft?Math.min(1,d*3.4/(this.r.land.run||9.5)):1;return [l[0]/d*k,l[2]/d*k,d];
  }
  y(to){return to.length===2?[to[0],this.p.y,to[1]]:to;}
  // Run to a point. A jump is pressed whenever progress stops.
  go(to,{near=1.1,time=30,jump=true,soft=false,until=null}={}){
    let best=Infinity,stuck=0;
    for(let i=0;i<time/DT;i++){
      const [x,z,d]=this.stick(this.y(to),soft);
      if(until?.())return true;
      if(d<near&&!this.r.reveal&&!this.r.hurt)return true;
      if(d<best-.02){best=d;stuck=0;}else if(++stuck>40&&jump){if(this.p.surface||this.p.swim||this.p.wall)this.r.jump();if(stuck>240){best=Infinity;stuck=0;}}
      this.tick(x,z);
    }
    return false;
  }
  follow(path,{from=0,to=path.length,look=5,time=120,watch=null,side=0}={}){
    let s=from,dir=Math.sign(to-from);
    for(let i=0;i<time/DT;i++){
      const p=this.p;s=path.nearest(p.x,p.y,p.z,s,25).s;
      if((to-s)*dir<look*.6)return true;
      const q=path.at(Math.max(0,Math.min(path.length,s+dir*look))),k=typeof side==='function'?side(s):side;
      const [x,z]=this.stick([0,1,2].map(j=>q.p[j]+q.r[j]*k));watch?.(this,s);this.tick(x,z);
    }
    return false;
  }
  // Jump and land on a small target, braking in the air.
  hop(to,{run=0,time=3,tol=1.2,high=99,double=false}={}){
    const p=()=>this.p;let n=0;
    if(run)this.go(to,{near:run,jump:false,time:4});
    const aim=()=>typeof to==='function'?to():to;
    this.r.jump();
    for(let i=0;i<time/DT;i++){
      const [x,z,d]=this.stick(aim(),true),rise=p().vy>high;this.tick(rise?0:x,rise?0:z);n+=DT;
      if(double&&p().vy<1&&!p().surface){this.r.charge();if(p().charging)this.r.fire();double=false;}
      if(n>.12&&p().surface)return d<tol+.6;
      if(this.r.hurt)return false;
    }
    return false;
  }
  still(to,time=2){return this.go(to,{near:.25,soft:true,time,jump:false});}
  shoot(o,hold=.9){
    if(!this.r.lockOn(o))return false;
    this.wait(1.2,()=>this.r.charge());this.wait(hold);this.r.fire();this.wait(1);return true;
  }
  // Shoot or stomp every creature nearby before doing precise work.
  clear(range=12,time=14){
    const end=this.t+time;
    while(this.t<end){
      const p=this.p,o=this.r.foes.filter(o=>o.alive&&o.type==='enemy'&&Math.abs(o.y-p.y)<3&&len(o.x-p.x,o.z-p.z)<range).sort((a,b)=>len(a.x-p.x,a.z-p.z)-len(b.x-p.x,b.z-p.z))[0];
      if(!o)return true;
      if(p.mass>.5&&this.r.lockOn(o)&&len(o.x-p.x,o.z-p.z)>3){this.wait(.5,()=>this.r.charge());this.wait(.12);this.r.fire();this.wait(.35);continue;}
      const [x,z,d]=this.stick([o.x,o.y,o.z]);if(d<3&&p.surface)this.r.jump();this.tick(x,z);
    }
    return false;
  }
  talk(id,...picks){
    const o=this.r.index.get(id);this.picks=picks;
    if(!this.go([o.x,o.y,o.z],{near:2.2}))return false;
    this.wait(.4);if(this.r.near!==o&&!this.go([o.x,o.y,o.z],{near:1.5,time:4}))return false;
    this.wait(.1);const ok=this.r.near===o&&this.r.talk();this.wait(.2);return ok;
  }
  warp(at){this.r.spawn({p:at,up:this.r.fieldAt(...at)||[0,1,0],yaw:0},0);this.r.safe=this.r.save;this.settle();}
  gem(id){return this.r.index.get(id);}
  // Wait for a prize to appear, then walk to it.
  take(id,time=10){
    const g=this.gem(id);this.settle(6);
    this.go([g.x,g.y,g.z],{near:.3,time,until:()=>g.got});return g.got;
  }
  got(){return this.r.gemsList.filter(g=>g.got).map(g=>g.id).sort();}
  // Step into a launch star or lift and stay on until it lets go.
  ride(id){
    const o=this.r.index.get(id);this.go([o.x,o.y,o.z],{near:.5,time:15,until:()=>this.p.ride});
    const on=!!this.p.ride;this.wait(30,()=>!this.p.ride);this.settle();return on;
  }
  // Defeat a King by dodging its rings and stomping it while dizzy.
  duel(id,time=70){
    const o=this.r.index.get(id),end=this.t+time;
    while(o.alive&&this.t<end){
      const p=this.p,d=len(o.x-p.x,o.z-p.z);
      const ring=this.r.rings.find(r=>{const g=len(p.x-r.x,p.z-r.z)-r.r;return g>0&&g<2.6;});
      if(ring&&p.surface)this.r.jump();
      if(o.state==='dizzy'){
        if(d<4.2&&p.surface&&!ring)this.r.jump();
        const [x,z]=this.stick([o.x,o.y,o.z],false);this.tick(d<.4?0:x,d<.4?0:z);
      }else{
        // Circle around the arena centre, away from the king.
        const c=o.home,a=Math.atan2(p.x-c[0],p.z-c[2])+.35,r=(o.arena||9)*.74;
        const [x,z]=this.stick([c[0]+r*Math.sin(a),p.y,c[2]+r*Math.cos(a)]);
        if(d<6.5)this.tick(x,z);else this.tick(x*.4,z*.4);
      }
    }
    return !o.alive;
  }
}
