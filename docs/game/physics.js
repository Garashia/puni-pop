import {beginFinish,advanceFinish} from './finish.js?v=5';
import {validate,sizes,solids} from './schema.js?v=5';
export const clamp=(a,l,h)=>Math.max(l,Math.min(a,h));
export const MIN_SHOT=.40;
const TAU=Math.PI*2, R=.41, H=1.05;
const inside=(a,b,r=0)=>Math.abs(a.x-b.x)<b.w*.5+r&&Math.abs(a.z-b.z)<b.d*.5+r;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const approach=(n,k,amt)=>n+clamp(k-n,-amt,amt);
export function top(b,p) {
  if(b.type!=='ramp') return b.y;
  const t=[(b.z-p.z)/b.d,(p.x-b.x)/b.w,(p.z-b.z)/b.d,(b.x-p.x)/b.w][b.dir/90];
  return b.y-b.h*clamp(.5-t,0,1);
}
function loadObject(o){
  const [w,h,d]=sizes[o.type]||[1,1,1];
  const dx=o.type==='move'?5:o.type==='enemy'?4:0;
  // Explicit fields keep arbitrary map metadata separate from simulation state.
  return {id:o.id,type:o.type,x:o.x,y:o.y,z:o.z,origin:o,w:o.w??w,h:o.h??h,d:o.d??d,
    color:o.color,dir:o.dir??0,dx:o.dx??dx,dy:o.dy??0,dz:o.dz??0,period:o.period??4,
    power:o.power,channel:o.channel||'A',target:o.target,text:o.text,
    alive:true,on:false,respawn:0,crack:0,angle:0};
}
export class World {
  constructor(map, emit=()=>{}){
    this.map=validate(map);this.emit=emit;this.objects=map.objects.map(loadObject);
    this.index=new Map(this.objects.map(o=>[o.id,o]));
    this.blocks=this.objects.filter(o=>solids.has(o.type));
    this.pools=this.objects.filter(o=>o.type==='pool');
    this.motion=this.objects.filter(o=>['move','enemy','spinner','crumble'].includes(o.type));
    this.actions=this.objects.filter(o=>!solids.has(o.type)&&!['tree','flower','rock','flag','mushroom','windmill','fence','path'].includes(o.type));
    this.targets=this.objects.filter(o=>['enemy','switch','crate'].includes(o.type));
    this.floor=Math.min(map.spawn[1],...this.blocks.map(o=>o.y+Math.min(0,o.dy)-(o.type==='ramp'?o.h:0)))-8;
    this.finish=null;this.time=0;this.running=false;this.won=false;this.gems=0;this.coins=0;this.falls=0;
    this.total=this.objects.filter(o=>o.type==='gem').length;
    this.save=map.spawn; this.shots=[];this.fragments=[];this.returnToStart(false);
  }
  returnToStart(manual=true){
    const [x,y,z]=this.save;
    this.hurt=null;this.wind=null;
    this.p={x,y:y+.04,z,vx:0,vy:0,vz:0,fx:0,fz:-1,mass:1,pool:null,reserveDelay:0,charge:0,charging:false,cool:0,
      squash:0,sv:0,surface:null,coyote:.09,queue:0,combo:0,chain:0,boost:0,warp:0,
      inv:manual?1.2:0,airshot:false,wall:0,wx:0,wz:0};
    this.shots.length=0;this.fragments.length=0;this.sign=null;this.locked=null;this.manual=null;
    if(manual)this.emit('return',this.p);
  }
  fail(source=null){
    if(this.hurt)return;
    const p=this.p,cause=source?.type||'fall';
    // Push away from the contact, or along the sweeping arm's tangent.
    let x=-p.vx,z=-p.vz;
    if(cause==='enemy'){x=p.x-source.x;z=p.z-source.z;}
    if(cause==='spinner'){x=p.z-source.z;z=source.x-p.x;}
    if(Math.hypot(x,z)<.01){x=-p.fx;z=-p.fz;}
    const speed=(cause==='spinner'?5.8:cause==='fall'?1.1:4)/Math.max(.001,Math.hypot(x,z));
    const reaction=this.hurt={cause,x:p.x,y:p.y,z:p.z,age:0,vx:x*speed,vz:z*speed};
    this.falls++;this.running=true;
    this.unlock();this.manual=null;this.sign=null;
    this.shots.length=0;
    p.charging=false;p.charge=p.queue=0;p.pool=null;p.surface=null;p.inv=1.2;
    p.vx=p.vy=p.vz=0;
    this.emit('hurt',reaction);
  }
  recoil(dt){
    const h=this.hurt,p=this.p,fall=h.cause==='fall',old=h.age;
    h.age+=dt;
    // Brief contact pause, then one ballistic arc. No further collisions
    // or collectibles count during the miss animation.
    const pause=fall?0:.083;
    if(h.age<=pause)return;
    if(old<=pause){
      p.vx=h.vx;p.vz=h.vz;
      p.vy=fall?1.2:h.cause==='hazard'?8.3:7.2;
    }
    p.vy-=22*dt;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    if(old<.47&&h.age>=.47)this.emit('pop',p);
    if(h.age>=.72)this.returnToStart();
  }
  activate(o){
    if(o.on)return;
    for(const a of this.objects) if(a.channel===o.channel){
      if(a.type==='gate'){a.alive=false;this.emit('burst',a);}
      if(a.type==='plate'||a.type==='switch')a.on=true;
    }
    this.emit('open',o);
  }
  jump(){if(this.won||this.hurt)return;this.p.queue=.155;this.running=true;}
  charge(){
    const p=this.p;
    if(this.won||this.hurt||p.cool>0||p.mass<MIN_SHOT||p.charging)return false;
    p.charging=true;p.charge=0;this.running=true;return true;
  }
  unlock(){this.locked=null;}
  // A surface blocks a sight line if the segment passes through its solid
  // portion. Clip to the footprint first, then test floor/ramp height.
  blocked(o,y){
    const p=this.p,from=p.y+.62,vx=o.x-p.x,vz=o.z-p.z,vy=y-from;
    for(const b of this.blocks){
      if(!b.alive||b===o)continue;
      let lo=0,hi=1;
      for(const [start,dir,half] of [[p.x-b.x,vx,b.w/2],[p.z-b.z,vz,b.d/2],[from-b.y+b.h/2,vy,b.h/2]]){
        if(Math.abs(dir)<1e-8){if(Math.abs(start)>half){lo=2;break;}continue;}
        const a=(-half-start)/dir,c=(half-start)/dir;
        lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
        if(hi<=lo)break;
      }
      if(hi-lo<.00001)continue;
      if(b.type!=='ramp')return true;
      const below=t=>from+vy*t<top(b,{x:p.x+vx*t,z:p.z+vz*t})-.001;
      if(below(lo)||below(hi))return true;
    }
    return false;
  }
  sight(o,range=22){
    const p=this.p;
    if(!o?.alive||o.on)return null;
    const d=gap(o,p),y=o.y+(o.type==='crate'?-o.h*.5:o.type==='enemy'?.62:1.12),dy=y-p.y-.62;
    if(d>range||Math.abs(dy)>d*.96+1.5||this.blocked(o,y))return null;
    return {o,dy,d,y};
  }
  choose(fx,fz,assist=false){
    const p=this.p;let best=Infinity,chosen=null;
    for(const o of this.targets){
      if(!o.alive||o.on)continue;
      const d=gap(o,p);
      if(d>(assist?18:22))continue;
      const dot=((o.x-p.x)*fx+(o.z-p.z)*fz)/Math.max(.001,d);
      if(dot<(assist?.77:.21)&&d>1.1)continue;
      const cost=d*.047+(1-dot)*(assist?3:5)+(o.type==='crate'?.12:0);
      if(cost>=best)continue;
      const visible=this.sight(o);
      if(visible){best=cost;chosen=visible;}
    }
    return chosen;
  }
  lockOn(o=null,fx=this.p.fx,fz=this.p.fz){
    if(this.won||this.hurt)return false;
    const info=o?(this.targets.includes(o)&&this.sight(o)):this.choose(fx,fz);
    if(!info)return false;
    this.manual=null;this.locked=info.o;this.faceTarget();return true;
  }
  cycleLock(){
    const n=this.targets.length,start=this.targets.indexOf(this.locked);
    for(let i=1;i<=n;i++){
      const o=this.targets[(i+start)%n];
      if(o!==this.locked&&this.lockOn(o))return true;
    }
    return false;
  }
  faceTarget(){
    const p=this.p,o=this.locked;
    if(o){
      const d=gap(p,o);
      if(d>.02){p.fx=(o.x-p.x)/d;p.fz=(o.z-p.z)/d;}
    }else if(this.manual){p.fx=this.manual.x;p.fz=this.manual.z;}
  }
  aim(){
    if(this.manual)return null;
    if(this.locked)return this.sight(this.locked);
    return this.choose(this.p.fx,this.p.fz,true);
  }
  // The dots and projectile share the exact launch state. Predict the
  // patrol phase at impact, keeping the projectile ballistic after release.
  shotPlan(target=this.aim()){
    const p=this.p,c=p.charge,v=19+12*c;
    let x=p.fx,z=p.fz,vy=1.35,d=12;
    if(this.manual){
      x=this.manual.x;z=this.manual.z;vy=v*this.manual.slope;
    }else if(target){
      const {o}=target;let tx=o.x,tz=o.z,dy=target.dy;
      d=target.d;
      if(o.type==='enemy'){
        for(let i=0;i<5;i++){
          const t=this.time+d/v,f=(1-Math.cos(TAU*t/o.period))*.5;
          tx=o.origin.x+o.dx*f;tz=o.origin.z+o.dz*f;
          dy=o.origin.y+o.dy*f-p.y;d=Math.hypot(tx-p.x,tz-p.z);
        }
      }
      if(d>.01){x=(tx-p.x)/d;z=(tz-p.z)/d;}
      vy=dy*v/Math.max(.35,d)+3*(d/v-1/120);
    }
    return {x:p.x,y:p.y+.62,z:p.z,vx:x*v,vz:z*v,vy,r:.22+.2*c,life:1.5,
      duration:Math.min(1.5,d/v),canBounce:c>=.8,impact:0};
  }
  fire(){
    const p=this.p;if(this.hurt||!p.charging)return;
    const c=p.charge,shot=this.shotPlan(),v=19+12*c,x=shot.vx/v,z=shot.vz/v;
    shot.amount=Math.min(p.mass-.20,.20+.17*c);
    shot.lastFloor=p.surface?{b:p.surface,x:p.x-p.surface.x,z:p.z-p.surface.z}:null;
    this.shots.push(shot);this.manual=null;
    p.mass=Math.max(.20,p.mass-shot.amount);p.cool=.24;p.charge=0;p.charging=false;
    p.reserveDelay=1.25;
    const air=!p.surface && !p.airshot;
    const recoil=air?4+6*c:1.5+3*c;
    p.vx-=x*recoil;p.vz-=z*recoil;
    if(air){p.vy=Math.max(4.3+3.3*c,p.vy+2.2);p.airshot=true;p.boost=.22;}
    p.sv=-5;this.emit('shoot',p);
    if(p.mass<MIN_SHOT)this.emit('low',p);
  }
  // Remember the last reachable ground under a shot. A miss over a void
  // leaves a recoverable piece at the edge, not an unreachable floating item.
  traceFloor(a){
    let floor=null,highest=-Infinity;
    for(const b of this.blocks){
      if(!b.alive||b.type==='gate'||b.type==='crate'||!inside(a,b))continue;
      const y=top(b,a);
      if(y<=a.y+.14&&y>highest){floor=b;highest=y;}
    }
    if(!floor)return;
    if(this.actions.some(o=>o.type==='hazard'&&inside(a,o,.24)&&Math.abs(o.y-highest)<.8))return;
    a.lastFloor={b:floor,x:a.x-floor.x,z:a.z-floor.z};
  }
  drop(a){
    if(!a.lastFloor?.b.alive||!a.amount)return;
    const {b,x,z}=a.lastFloor;
    const localX=clamp(x,-.42*b.w,.42*b.w),localZ=clamp(z,-.42*b.d,.42*b.d);
    const f={b,localX,localZ,x:b.x+localX,z:b.z+localZ,age:0,amount:a.amount,vy:1.7};
    f.y=top(b,f)+.15;
    if(this.fragments.length>=16)this.fragments.shift();
    this.fragments.push(f);
  }
  recover(dt){
    const p=this.p;
    let pool=null;
    if(p.surface)for(const o of this.pools){
      if(Math.abs(p.y-o.y)<.19&&((p.x-o.x)*2/o.w)**2+((p.z-o.z)*2/o.d)**2<=1){
        pool=o;break;
      }
    }
    if(pool&&pool!==p.pool)this.emit('soak',p);
    p.pool=pool;
    if(pool&&p.mass<1){
      p.mass=Math.min(1,p.mass+(pool.power??60)*dt/100);
      if(p.mass>=1)this.emit('full',p);
    }else if(!pool&&p.mass<MIN_SHOT&&!p.charging){
      p.reserveDelay=Math.max(0,p.reserveDelay-dt);
      if(p.reserveDelay<=0)p.mass=Math.min(MIN_SHOT,p.mass+dt*.15);
    }
    for(let i=this.fragments.length-1;i>=0;i--){
      const f=this.fragments[i];
      f.age+=dt;
      if(f.age>35||!f.b.alive){this.fragments.splice(i,1);continue;}
      f.x=f.b.x+f.localX;f.z=f.b.z+f.localZ;
      f.vy-=15*dt;f.y=Math.max(top(f.b,f)+.17,f.y+f.vy*dt);
      if(f.age<.25||p.mass>.9999||gap(p,f)>.93||Math.abs(p.y+.38-f.y)>.85)continue;
      const gain=Math.min(1-p.mass,f.amount);
      p.mass=Math.min(1,p.mass+gain);p.sv+=2.8;
      this.fragments.splice(i,1);this.emit('absorb',{...f,gain});
    }
  }
  projectiles(dt){
    for(const a of this.shots){
      a.impact=Math.max(0,a.impact-dt);
      a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;a.vy-=6*dt;a.life-=dt;
      this.traceFloor(a);
      for(const o of this.actions){
        if(!o.alive||o.on)continue;
        if(o.type==='coin' && gap(a,o)<a.r+.42&&Math.abs(a.y-o.y-.72)<.64){this.coin(o,false);continue;}
        if(o.type!=='switch'&&o.type!=='enemy')continue;
        if(gap(a,o)<a.r+.64&&Math.abs(a.y-o.y-(o.type==='switch'?1.12:.62))<a.r+.66){
          this.emit('hit',o);
          if(o.type==='switch')this.activate(o);
          else {o.alive=false;this.emit('burst',o);}
          a.life=0;break;
        }
      }
      if(a.life>0) for(const b of this.blocks){
        if(!b.alive||!inside(a,b,a.r)||a.y+a.r<=b.y-b.h||a.y-a.r>=b.y)continue;
        if(a.canBounce&&b.type!=='crate'){
          // Signed distances to the outward faces. Use the least penetration
          // to distinguish the tread of a ramp from its sides and underside.
          const dx=a.x-b.x,dz=a.z-b.z;
          let nx=0,ny=1,nz=0,distance=a.y-b.y;
          if(b.type==='ramp'){
            if(b.dir===0||b.dir===180)nz=(b.dir===0?1:-1)*b.h/b.d;
            else nx=(b.dir===90?-1:1)*b.h/b.w;
            ny=1/Math.hypot(nx,1,nz);
            distance=(distance+b.h*.5+nx*dx+nz*dz)*ny;
            nx*=ny;nz*=ny;
            if(distance>=a.r)continue;
          }
          const sideX=Math.abs(dx)-b.w*.5,sideZ=Math.abs(dz)-b.d*.5,below=b.y-b.h-a.y;
          if(sideX>distance){distance=sideX;nx=Math.sign(dx);ny=nz=0;}
          if(sideZ>distance){distance=sideZ;nz=Math.sign(dz);nx=ny=0;}
          if(below>distance){distance=below;ny=-1;nx=nz=0;}
          const dot=a.vx*nx+a.vy*ny+a.vz*nz;
          if(dot>=0)continue;
          const push=a.r-distance+.001;
          a.x+=push*nx;a.y+=push*ny;a.z+=push*nz;
          // Reflect about the face and shed energy as the jelly deforms.
          a.vx=.72*(a.vx-2*dot*nx);a.vy=.72*(a.vy-2*dot*ny);a.vz=.72*(a.vz-2*dot*nz);
          a.canBounce=false;a.impact=.20;this.emit('bounce',a);
          break;
        }
        if(a.y-a.r>=top(b,a))continue;
        if(b.type==='crate'){b.alive=false;this.emit('hit',b);this.emit('burst',b);}
        a.life=0;break;
      }
      if(a.life<=0){this.drop(a);this.emit('splash',a);}
    }
    this.shots=this.shots.filter(a=>a.life>0);
  }
  coin(o,touch=true){
    o.alive=false;this.coins++;
    if(touch)this.p.mass=Math.min(1,this.p.mass+.35);
    this.emit('coin',o);
  }
  animate(dt){
    const p=this.p;
    for(const o of this.motion){
      if(o.type==='crumble'){
        if(o.crack && (o.crack-=dt)<=0){o.crack=0;o.alive=false;o.respawn=3;this.emit('burst',o);}
        if(o.respawn && (o.respawn-=dt)<=0){o.respawn=0;o.alive=true;}
        continue;
      }
      const t=(this.time/o.period)*TAU;
      if(o.type==='spinner'){o.angle=t;continue;}
      const f=(1-Math.cos(t))*.5;
      for(const k of ['x','y','z']){
        const n=o.origin[k]+o['d'+k]*f;
        if(p.surface===o)p[k]+=n-o[k];
        o[k]=n;
      }
    }
  }
  move(dt,x,z){
    const p=this.p,g=p.surface?.alive?p.surface:null;
    for(const k of ['queue','coyote','chain','boost','warp','cool','inv','wall'])p[k]=Math.max(0,p[k]-dt);
    if(p.charging&&p.charge<1){
      p.charge=Math.min(1,p.charge+dt*1.25);
      if(p.charge===1)this.emit('charged',p);
    }
    if(g)p.coyote=.105;
    if(p.queue>0 && (p.coyote>0||p.wall>0)){
      const wall=p.coyote<=0;
      p.combo=!wall&&p.chain>0&&Math.hypot(p.vx,p.vz)>3.3?(p.combo%3)+1:1;
      if(wall){p.vx=p.wx*8;p.vz=p.wz*8;p.boost=.19;}
      p.vy=wall?10.4:[0,10.1,11.5,13.3][p.combo];
      p.queue=p.coyote=p.chain=p.wall=0;p.surface=null;p.sv=5;
      this.emit('jump',p);
    }
    const input=Math.hypot(x,z);
    if(input>.04){this.running=true;p.fx=x/input;p.fz=z/input;}
    this.faceTarget();
    const speed=(p.charging?4.7:7.7)/Math.max(1,input);
    const accel=g?.type==='ice'?6:g?48:21;
    if(p.boost<=0){
      p.vx=approach(p.vx,x*speed,dt*accel);p.vz=approach(p.vz,z*speed,dt*accel);
    }
    for(const k of ['x','z']){
      const old=p[k];p[k]+=p['v'+k]*dt;
      for(const b of this.blocks){
        if(!b.alive||!inside(p,b,R)||p.y+H<=b.y-b.h+.03)continue;
        const high=top(b,p);
        if(p.y>=high-.18 || (b.type==='ramp' && g===b))continue;
        const diff=p[k]-b[k],edge=b[k==='x'?'w':'d']/2+R;
        if(Math.abs(old-b[k])<edge-.02)continue;
        const sign=Math.sign(diff)||1;
        p[k]=b[k]+sign*edge;p['v'+k]=0;p.boost=0;p.wall=.115;
        p.wx=k==='x'?sign:0;p.wz=k==='z'?sign:0;
      }
    }
    const oldY=p.y;
    p.vy=Math.max(-42,p.vy-24*dt);p.y+=p.vy*dt;
    let found=null,high=-Infinity;
    for(const b of this.blocks){
      if(!b.alive||!inside(p,b,R*.67))continue;
      const y=top(b,p);
      if(p.vy>0 && oldY+H<=b.y-b.h+.02 && p.y+H>b.y-b.h){p.y=b.y-b.h-H;p.vy=0;}
      if(p.vy<=0&&oldY>=y-.19&&p.y<=y+(g===b&&b.type==='ramp'?.35:.001)&&y>high){
        found=b;high=y;
      }
    }
    if(found){
      if(!g && p.vy<-2){
        p.sv=-Math.min(9,-p.vy*.57);p.chain=.26;this.emit('land',p);
      }
      p.y=high;p.vy=0;p.airshot=false;
      if(found.type==='crumble'&&!found.crack){this.running=true;found.crack=.72;this.emit('crack',found);}
    }
    p.surface=found;
    p.sv+=(-185*p.squash-11*p.sv)*dt;p.squash=clamp(p.squash+p.sv*dt,-.42,.4);
  }
  interactions(){
    const p=this.p;this.sign=null;const oldWind=this.wind;this.wind=null;
    if(p.y<this.floor || p.y<this.save[1]-32 && !this.blocks.some(o=>o.alive&&inside(p,o,1)&&o.y<=p.y))return this.fail();
    for(const o of this.actions){
      if(!o.alive)continue;
      const dist=gap(p,o),h=p.y-o.y;
      if(o.type==='wind'&&inside(p,o)&&h>=-.12&&h<o.h){
        this.wind=o;if(!oldWind)this.emit('wind',p);
        p.vy=Math.min(o.power||18,Math.max(0,p.vy)+.58);p.surface=null;
      }
      if(o.type==='hazard'&&inside(p,o,.22)&&h<o.h&&h>-H&&!p.inv)return this.fail(o);
      if(o.type==='spinner'&&h<.85&&h>-.68&&!p.inv){
        const a=Math.cos(o.angle),b=Math.sin(o.angle),x=p.x-o.x,z=p.z-o.z;
        if(Math.abs(a*x-b*z)<o.w*.5+.36&&Math.abs(a*z+b*x)<.55)return this.fail(o);
      }
      if(dist>2.7||h< -1.2||h>2.6)continue;
      if(o.type==='coin'&&dist<.86&&h<1.35&&h>-.7)this.coin(o);
      if(o.type==='gem'&&dist<1.04&&h<1.8&&h>-.65){
        o.alive=false;this.gems++;this.emit('gem',o);
      }
      if(o.type==='enemy'&&dist<.91&&h<1.14){
        if(h>.52&&p.vy<0){o.alive=false;p.vy=9;this.emit('stomp',o);this.emit('burst',o);}
        else if(!p.inv&&h<.85)return this.fail(o);
      }
      if(o.type==='sign')this.sign=o.text;
      if(o.type==='goal'){
        if(this.gems>=this.map.need&&dist<1.45){beginFinish(this,o,top);return;}
        if(this.gems<this.map.need)this.sign='金のしずくを あと '+(this.map.need-this.gems)+' 個集めよう！';
      }
      if(o.type==='checkpoint'&&dist<1.12&&!o.on){
        for(const a of this.actions)if(a.type==='checkpoint')a.on=false;
        o.on=true;this.save=[o.x,o.y,o.z];this.emit('save',o);
      }
      if(o.type==='portal'&&dist<.99&&!p.warp){
        const a=this.index.get(o.target);
        if(a){p.x=a.x;p.y=a.y+.2;p.z=a.z;p.vx=p.vz=0;p.vy=3;p.warp=1.25;p.surface=null;this.unlock();this.emit('warp',a);return;}
      }
      if(h<-.18||h>.38||dist>1.04)continue;
      if(o.type==='plate')this.activate(o);
      if(o.type==='spring'&&p.vy<=0){
        p.vy=o.power||16;p.surface=null;p.coyote=0;p.sv=7;this.emit('spring',o);
      }
      if(o.type==='boost'&&p.boost<=0){
        const t=o.dir*Math.PI/180;p.vx=Math.sin(t)*(o.power||17);p.vz=-Math.cos(t)*(o.power||17);
        p.boost=.36;this.emit('boost',o);
      }
    }
  }
  step(dt,x=0,z=0){
    if(this.won){advanceFinish(this,dt);return;}
    if(this.running)this.time+=dt;
    this.animate(dt);
    if(this.hurt){this.recoil(dt);return;}
    this.move(dt,x,z);this.projectiles(dt);this.interactions();
    if(this.hurt||this.won)return;
    this.recover(dt);
    if(this.locked&&!this.sight(this.locked))this.unlock();
    this.faceTarget();
  }
}
