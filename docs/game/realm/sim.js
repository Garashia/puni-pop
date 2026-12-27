// Simulation of the large worlds: walking on triangles under any gravity
// direction, rails, launch arcs, moving boxes, creatures, talk and missions.
import {clamp,smooth,dot,cross,add,sub,len,unit,basis,FLOOR} from './shape.js?v=5';
import {beginFinish,advanceFinish} from '../finish.js?v=5';
const TAU=Math.PI*2,R=.41,MIN_SHOT=.40,HEAD=1.05,WALK=.62;
const approach=(n,k,amt)=>n+clamp(k-n,-amt,amt);
const hit={},probe={};

export class Realm{
  constructor(land,emit=()=>{},saved=null){
    this.land=land;this.emit=emit;this.map=land.info;this.realm=true;
    this.collider=land.collider;this.rails=land.rails;this.loops=land.loops;this.waters=land.waters;
    this.objects=land.objects.map(o=>({...o,home:[o.x,o.y,o.z],alive:!o.hidden,on:false,got:false,age:0}));
    this.index=new Map(this.objects.map(o=>[o.id,o]));
    const pick=(...t)=>this.objects.filter(o=>t.includes(o.type));
    this.boxes=pick('mover','crumble','crate','gate');
    this.foes=pick('enemy','king');this.targets=pick('enemy','king','switch','crate');
    this.speakers=pick('npc','sign');this.gemsList=pick('gem');
    this.touch=this.objects.filter(o=>!['mover','crumble','crate','gate','enemy','king','npc','sign','roller'].includes(o.type));
    this.pools=pick('pool');this.rollers=[];
    for(const o of pick('roller'))for(let i=0;i<o.count;i++)this.rollers.push({...o,type:'enemy',s:o.from-(o.from-o.to)*i/o.count,roll:0});this.blocks=[];
    this.time=0;this.clock=0;this.running=false;this.won=false;this.hurt=null;this.finish=null;
    this.gems=0;this.coins=0;this.falls=0;this.total=this.gemsList.length;this.flags={};this.sets={};
    this.shots=[];this.fragments=[];this.rings=[];this.dialog=null;this.near=null;this.reveal=null;this.race=null;this.sign=null;
    for(const o of pick('piece')){const s=this.sets[o.set]??={n:0,total:0,...land.sets[o.set]};s.total++;}
    const s=land.spawn;
    this.save=this.safe={p:[s.x,s.y,s.z],yaw:s.yaw||0,up:s.up||[0,1,0]};
    this.spawn(this.save,0);
    if(saved){
      for(const id of saved.drops||[]){const o=this.index.get(id);if(o&&!o.got){o.got=true;o.alive=false;this.gems++;}}
      this.time=saved.time||0;this.coins=saved.coins||0;this.falls=saved.falls||0;this.resumed=this.gems>0;
    }
    // Put everything that moves in its place before the opening flight.
    this.animate(0);
    land.start?.(this);
  }
  snapshot(){return {drops:this.gemsList.filter(o=>o.got).map(o=>o.id),time:+this.time.toFixed(2),coins:this.coins,falls:this.falls};}
  // ---- body frame -------------------------------------------------------
  spawn(at,inv=1.2){
    const b=basis(at.up,0),y=at.yaw||0;
    this.sx=this.sz=0;this.hurt=null;this.wind=null;this.pull=null;
    this.p={x:at.p[0]+at.up[0]*.05,y:at.p[1]+at.up[1]*.05,z:at.p[2]+at.up[2]*.05,X:b.X,U:b.U,Z:b.Z,
      vx:0,vy:0,vz:0,fx:-Math.sin(y),fz:-Math.cos(y),mass:1,pool:null,swim:false,reserveDelay:0,charge:0,charging:false,cool:0,
      squash:0,sv:0,surface:null,coyote:.09,queue:0,combo:0,chain:0,boost:0,warp:0,pace:0,rise:0,lift:0,nx:0,ny:1,nz:0,code:0,
      inv,airshot:false,wall:0,wx:0,wz:0,ride:null,rideCool:0,steady:0,lost:0};
    this.shots.length=0;this.locked=this.manual=null;
  }
  returnToStart(manual=true,at=this.save){
    const mass=this.p.mass;this.spawn(at);if(at===this.safe)this.p.mass=Math.max(.4,mass);
    if(manual)this.emit('return',this.p);
  }
  get frame(){return this.p;}
  // Facing as a yaw in the plain basis, so a respawn looks the same way.
  heading(){
    const p=this.p,d=this.world(p.fx,0,p.fz),b=basis(p.U,0);
    return Math.atan2(-dot(d,b.X),-dot(d,b.Z));
  }
  world(a,b,c,o=[0,0,0]){const {X,U,Z}=this.p;for(let i=0;i<3;i++)o[i]=X[i]*a+U[i]*b+Z[i]*c;return o;}
  local(x,y,z,o=[0,0,0]){const {X,U,Z}=this.p;o[0]=X[0]*x+X[1]*y+X[2]*z;o[1]=U[0]*x+U[1]*y+U[2]*z;o[2]=Z[0]*x+Z[1]*y+Z[2]*z;return o;}
  // Shortest rotation from the current up to u. Keeping the other two axes
  // parallel means camera and stick directions never jump on a planet.
  tilt(u,limit=Infinity,keep=false){
    const p=this.p,U=p.U,c=clamp(dot(U,u),-1,1);
    if(c>.999999)return;
    let to=u;
    const angle=Math.acos(c);
    if(angle>limit||c<-.9995){
      let side=sub(u,[U[0]*c,U[1]*c,U[2]*c]);
      if(len(side)<.03)side=p.Z;
      side=unit(side);const a=Math.min(angle,limit,Math.PI-.02);
      to=unit(add([U[0]*Math.cos(a),U[1]*Math.cos(a),U[2]*Math.cos(a)],side,Math.sin(a)));
    }
    const v=keep?this.world(p.vx,p.vy,p.vz):null,k=1/(1+dot(U,to)),h=add(U,to);
    const turn=a=>unit(add(a,h,-dot(a,to)*k));
    p.X=turn(p.X);p.U=to;p.X=unit(add(p.X,to,-dot(p.X,to)));p.Z=cross(p.X,to);
    if(v){const l=this.local(...v);p.vx=l[0];p.vy=l[1];p.vz=l[2];}
  }
  up(x,y,z){
    const list=this.land.fields;
    if(!list.length)return [0,1,0];
    let best=Infinity,o=null;
    for(const f of list){
      const s=f.gap(x,y,z)-(f===this.pull?.6:0);
      if(s<best&&s<f.reach){best=s;o=f;}
    }
    if(!o)return null;
    this.pull=o;return o.up(x,y,z);
  }
  // Drop to the ground below, used by the shadow and by loose pieces.
  footing(p=this.p,range=26,U=this.p.U){
    const a=this.collider.ray(p.x+U[0]*.6,p.y+U[1]*.6,p.z+U[2]*.6,-U[0],-U[1],-U[2],range,{});
    let best=a;
    for(const b of this.boxes){
      if(!b.alive)continue;
      const l=this.boxLocal(b,p.x,p.y,p.z);
      if(Math.abs(l[0])<b.w/2&&Math.abs(l[2])<b.d/2&&l[1]>-.6&&(!best||l[1]+.6<best.d))
        best={d:l[1]+.6,nx:U[0],ny:U[1],nz:U[2],x:p.x-U[0]*l[1],y:p.y-U[1]*l[1],z:p.z-U[2]*l[1],box:b};
    }
    return best;
  }
  boxLocal(b,x,y,z){
    const c=Math.cos(b.yaw||0),s=Math.sin(b.yaw||0),dx=x-b.x,dy=y-b.y,dz=z-b.z;
    if(!b.up||b.up[1]>.999)return [dx*c-dz*s,dy,dx*s+dz*c];
    const f=b.basis??=basis(b.up,b.yaw||0),d=[dx,dy,dz];
    return [dot(d,f.X),dot(d,f.U),dot(d,f.Z)];
  }
  // ---- player commands --------------------------------------------------
  get idle(){return !this.dialog&&!this.reveal;}
  jump(){if(this.won||this.hurt||!this.idle)return;this.p.queue=.155;this.running=true;}
  charge(){
    const p=this.p;
    if(this.won||this.hurt||!this.idle||p.cool>0||p.mass<MIN_SHOT||p.charging||p.ride&&p.ride.kind!=='rail')return false;
    p.charging=true;p.charge=0;this.running=true;return true;
  }
  unlock(){this.locked=null;}
  aimHeight(o){return o.type==='crate'?-o.h*.5:o.type==='switch'?1.12:.62*(o.size||1);}
  sight(o,range=24){
    const p=this.p;if(!o?.alive||o.on)return null;
    const h=this.aimHeight(o),u=o.up||[0,1,0],pt=[o.x+u[0]*h,o.y+u[1]*h,o.z+u[2]*h];
    const e=[p.x+p.U[0]*.62,p.y+p.U[1]*.62,p.z+p.U[2]*.62],v=sub(pt,e),dist=len(v);
    if(dist>range)return null;
    const l=this.local(...v),d=Math.hypot(l[0],l[2]);
    if(Math.abs(l[1])>d*.96+1.5)return null;
    const w=unit(v),stop=Math.max(0,dist-.9*(o.size||1));
    if(this.collider.ray(e[0],e[1],e[2],w[0],w[1],w[2],stop,probe))return null;
    for(const b of this.boxes)if(b!==o&&b.alive&&this.boxRay(b,e,w,stop)!==null)return null;
    return {o,d,dy:l[1],lx:l[0],lz:l[2],pt,y:pt[1]};
  }
  boxRay(b,e,w,max){
    const a=this.boxLocal(b,...e),c=this.boxLocal(b,e[0]+w[0],e[1]+w[1],e[2]+w[2]);
    let lo=0,hi=max;
    for(const [s,v,l,h] of [[a[0],c[0]-a[0],-b.w/2,b.w/2],[a[1],c[1]-a[1],-b.h,0],[a[2],c[2]-a[2],-b.d/2,b.d/2]]){
      if(Math.abs(v)<1e-8){if(s<l||s>h)return null;continue;}
      const m=(l-s)/v,n=(h-s)/v;lo=Math.max(lo,Math.min(m,n));hi=Math.min(hi,Math.max(m,n));
      if(hi<=lo)return null;
    }
    return lo;
  }
  choose(fx,fz,assist=false){
    let best=Infinity,chosen=null;
    for(const o of this.targets){
      if(!o.alive||o.on||Math.abs(o.x-this.p.x)+Math.abs(o.y-this.p.y)+Math.abs(o.z-this.p.z)>40)continue;
      const l=this.local(o.x-this.p.x,o.y-this.p.y,o.z-this.p.z),d=Math.hypot(l[0],l[2]);
      if(d>(assist?18:24))continue;
      const k=(l[0]*fx+l[2]*fz)/Math.max(.001,d);
      if(k<(assist?.77:.21)&&d>1.1)continue;
      const cost=d*.047+(1-k)*(assist?3:5)+(o.type==='crate'?.12:0);
      if(cost>=best)continue;
      const seen=this.sight(o);if(seen){best=cost;chosen=seen;}
    }
    return chosen;
  }
  lockOn(o=null,fx=this.p.fx,fz=this.p.fz){
    if(this.won||this.hurt||!this.idle)return false;
    const info=o?(this.targets.includes(o)&&this.sight(o)):this.choose(fx,fz);
    if(!info)return false;
    this.manual=null;this.locked=info.o;this.faceTarget();return true;
  }
  cycleLock(){
    const n=this.targets.length,start=this.targets.indexOf(this.locked);
    for(let i=1;i<=n;i++){const o=this.targets[(i+start)%n];if(o!==this.locked&&this.lockOn(o))return true;}
    return false;
  }
  faceTarget(){
    const p=this.p,o=this.locked;
    if(o){
      const l=this.local(o.x-p.x,o.y-p.y,o.z-p.z),d=Math.hypot(l[0],l[2]);
      if(d>.02){p.fx=l[0]/d;p.fz=l[2]/d;}
    }else if(this.manual){p.fx=this.manual.x;p.fz=this.manual.z;}
  }
  aim(){
    if(this.manual)return null;
    return this.locked?this.sight(this.locked):this.choose(this.p.fx,this.p.fz,true);
  }
  shotPlan(target=this.aim()){
    const p=this.p,c=p.charge,v=21+12*c;let x=p.fx,z=p.fz,vy=1.35,d=14;
    if(this.manual){x=this.manual.x;z=this.manual.z;vy=v*this.manual.slope;}
    else if(target){
      d=Math.max(.35,target.d);x=target.lx/d;z=target.lz/d;vy=target.dy*v/d+3*(d/v-1/120);
    }
    const w=this.world(x*v,vy,z*v),U=p.U;
    return {x:p.x+U[0]*.62,y:p.y+U[1]*.62,z:p.z+U[2]*.62,vx:w[0],vy:w[1],vz:w[2],U,lx:x,lz:z,
      r:.22+.2*c,life:1.6,duration:Math.min(1.5,d/v),canBounce:c>=.8,power:c,impact:0};
  }
  fire(){
    const p=this.p;if(this.hurt||!p.charging)return;
    const c=p.charge,shot=this.shotPlan();
    shot.amount=Math.min(p.mass-.20,.16+.14*c);
    this.shots.push(shot);this.manual=null;
    p.mass=Math.max(.20,p.mass-shot.amount);p.cool=.24;p.charge=0;p.charging=false;p.reserveDelay=2.4;
    const air=!p.surface&&!p.airshot,recoil=air?4+6*c:p.ride?0:1.5+3*c;
    p.vx-=shot.lx*recoil;p.vz-=shot.lz*recoil;
    if(air){p.vy=Math.max(5+3.6*c,p.vy+2.2);p.airshot=true;p.boost=.22;}
    p.sv=-5;this.emit('shoot',p);
    if(p.mass<MIN_SHOT)this.emit('low',p);
  }
  // ---- harm and recovery ------------------------------------------------
  harm(source,force=7){
    const p=this.p;
    if(p.inv>0||this.hurt||this.won)return;
    p.ride=null;p.rideCool=.5;p.charging=false;p.charge=0;this.unlock();
    p.mass-=.26;
    if(p.mass<.2){p.mass=.2;return this.fail(source);}
    const l=this.local(p.x-source.x,p.y-source.y,p.z-source.z),d=Math.hypot(l[0],l[2])||1;
    p.vx=l[0]/d*force;p.vz=l[2]/d*force;p.vy=6.6;p.boost=.3;p.surface=null;p.inv=1.7;p.reserveDelay=3;p.pace=0;
    this.emit('ouch',p);
  }
  fail(source=null){
    if(this.hurt||this.won)return;
    const p=this.p,cause=source?.type==='king'?'enemy':source?.type||'fall';
    this.falls++;p.ride=null;p.charging=false;p.charge=p.queue=0;p.pool=null;p.surface=null;p.boost=0;p.inv=1.2;
    this.unlock();this.manual=null;this.shots.length=0;this.race&&this.endRace(false,true);
    this.hurt={cause,x:p.x,y:p.y,z:p.z,age:0,vx:-p.fx*3,vz:-p.fz*3};
    p.vx=p.vy=p.vz=0;this.emit('hurt',this.hurt);
  }
  recoil(dt){
    const h=this.hurt,p=this.p,old=h.age,fall=h.cause==='fall';h.age+=dt;
    if(h.age<.083&&!fall)return;
    if(old<.083){p.vx=fall?0:h.vx;p.vz=fall?0:h.vz;p.vy=fall?1.2:7;}
    p.vy-=22*dt;this.shift(p.vx*dt,p.vy*dt,p.vz*dt);
    if(old<.47&&h.age>=.47)this.emit('pop',p);
    if(h.age>=.72)this.returnToStart(true,fall?this.safe:this.save);
  }
  shift(a,b,c){const p=this.p,v=this.world(a,b,c);p.x+=v[0];p.y+=v[1];p.z+=v[2];}
  recover(dt){
    const p=this.p;let pool=null;
    if(p.swim)pool=p.swim;
    else if(p.surface)for(const o of this.pools){
      const l=this.boxLocal(o,p.x,p.y,p.z);
      if(Math.abs(l[1])<.4&&(l[0]*2/o.w)**2+(l[2]*2/o.d)**2<=1){pool=o;break;}
    }
    if(pool&&!p.pool)this.emit('soak',p);
    p.pool=pool;
    p.reserveDelay=Math.max(0,p.reserveDelay-dt);
    if(p.mass<1&&(pool||!p.charging&&p.reserveDelay<=0)){
      p.mass=Math.min(1,p.mass+dt*(pool?.6:.09));
      if(pool&&p.mass>=1)this.emit('full',p);
    }
    for(let i=this.fragments.length-1;i>=0;i--){
      const f=this.fragments[i];f.age+=dt;f.vy-=15*dt;f.lift=Math.max(.17,f.lift+f.vy*dt);
      if(f.age>35){this.fragments.splice(i,1);continue;}
      if(f.age<.25||p.mass>.9999||Math.hypot(p.x-f.x,p.y-f.y,p.z-f.z)>1.15)continue;
      const gain=Math.min(1-p.mass,f.amount);p.mass+=gain;p.sv+=2.8;
      this.fragments.splice(i,1);this.emit('absorb',{...f,gain});
    }
  }
  // ---- projectiles ------------------------------------------------------
  projectiles(dt){
    for(const a of this.shots){
      a.impact=Math.max(0,a.impact-dt);
      const v=[a.vx,a.vy,a.vz],speed=len(v),w=unit(v),go=speed*dt;
      let far=go+a.r*.6,got=this.collider.ray(a.x,a.y,a.z,w[0],w[1],w[2],far,hit),box=null;
      if(got)far=got.d;
      for(const b of this.boxes)if(b.alive){const d=this.boxRay(b,[a.x,a.y,a.z],w,far);if(d!==null){far=d;box=b;}}
      a.life-=dt;
      for(const o of this.touch){
        if(!o.alive||o.on||o.type!=='coin'&&o.type!=='switch'&&o.type!=='piece'&&o.type!=='bell')continue;
        const u=o.up||[0,1,0],h=o.type==='switch'?1.12:.72,s=o.type==='switch'?.95:.7;
        if(Math.abs(o.x-a.x)>3||Math.hypot(o.x+u[0]*h-a.x,o.y+u[1]*h-a.y,o.z+u[2]*h-a.z)>a.r+s)continue;
        if(o.type==='coin')this.coin(o,false);
        else if(o.type==='piece')this.piece(o);
        else{this.emit('hit',o);this.activate(o);a.life=0;break;}
      }
      if(a.life>0)for(const o of this.foes){
        if(!o.alive)continue;
        const s=o.size||1,h=.62*s;
        if(Math.hypot(o.x+o.up[0]*h-a.x,o.y+o.up[1]*h-a.y,o.z+o.up[2]*h-a.z)>a.r+.72*s)continue;
        this.emit('hit',o);this.strike(o,a.power>=.8);a.life=0;break;
      }
      if(a.life>0&&box?.type==='crate'){box.alive=false;this.emit('hit',box);this.emit('burst',box);this.loot(box);a.life=0;}
      if(a.life>0&&(got||box)){
        const n=box?unit(box.up||[0,1,0]):[hit.nx,hit.ny,hit.nz],k=dot(v,n);
        if(a.canBounce&&k<0&&!box){
          a.vx=.72*(a.vx-2*k*n[0]);a.vy=.72*(a.vy-2*k*n[1]);a.vz=.72*(a.vz-2*k*n[2]);
          a.canBounce=false;a.impact=.2;this.emit('bounce',a);
        }else{
          this.drop({x:a.x+w[0]*(far-.3),y:a.y+w[1]*(far-.3),z:a.z+w[2]*(far-.3),U:a.U,amount:a.amount});a.amount=0;a.life=0;
        }
      }else if(a.life>0){a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;const g=6*dt;a.vx-=a.U[0]*g;a.vy-=a.U[1]*g;a.vz-=a.U[2]*g;}
      if(a.life<=0){if(a.amount)this.drop(a);this.emit('splash',a);}
    }
    this.shots=this.shots.filter(a=>a.life>0);
  }
  drop(a){
    const g=this.collider.ray(a.x+a.U[0]*.5,a.y+a.U[1]*.5,a.z+a.U[2]*.5,-a.U[0],-a.U[1],-a.U[2],9,{});
    if(!g)return;
    if(this.fragments.length>=16)this.fragments.shift();
    this.fragments.push({x:g.x,y:g.y,z:g.z,up:a.U,age:0,amount:a.amount,vy:1.7,lift:.3});
  }
  loot(o){
    if(o.gives){const g=this.index.get(o.gives);if(g)this.show(g.id);return;}
    this.coins++;this.p.mass=Math.min(1,this.p.mass+.2);this.emit('coin',o);
  }
  strike(o,strong){
    if(o.type==='king'){
      if(o.state==='sleep')return;
      if(o.state!=='dizzy'&&!strong){this.emit('clank',o);return;}
      if(o.guard>0)return;
      o.hp--;o.guard=1.3;o.state='hop';o.wait=.9;o.lift=0;o.flash=.4;this.emit('stomp',o);
      if(o.hp<=0){o.alive=false;this.emit('burst',o);this.emit('kingdown',o);o.fallen?.(this,o);}
      return;
    }
    if(!o.alive)return;
    o.alive=false;this.emit('burst',o);this.coins++;this.emit('coin',o);
    o.beaten?.(this,o);
  }
  activate(o){
    if(o.on)return;
    o.on=true;this.emit('ping',o);
    const mates=this.objects.filter(a=>a.channel&&a.channel===o.channel&&(a.type==='switch'||a.type==='plate'||a.type==='bell'));
    const left=mates.filter(a=>!a.on).length;
    if(left){this.note('のこり '+left+' こ！');return;}
    for(const a of this.objects)if(a.channel===o.channel&&a.type==='gate'){a.alive=false;this.emit('burst',a);}
    this.emit('open',o);
    this.land.switched?.(this,o.channel);
  }
  note(text){this.emit('note',{text});}
  coin(o,touch=true){
    o.alive=false;this.coins++;
    if(touch)this.p.mass=Math.min(1,this.p.mass+.12);
    this.emit('coin',o);
    if(this.land.coinGoal&&this.coins>=this.land.coinGoal)this.show('coins');
  }
  piece(o){
    if(!o.alive)return;
    o.alive=false;const s=this.sets[o.set];s.n++;this.emit('piece',{...o,n:s.n,total:s.total,label:s.label});
    if(s.n===s.total)s.done?.(this,o);
  }
  // Bring a hidden prize into the world and point the camera at it.
  show(id,at=null){
    const o=this.index.get(id);if(!o||o.alive||o.got)return;
    if(at)[o.x,o.y,o.z]=at;
    o.alive=true;o.age=0;
    this.queueReveal??=[];this.queueReveal.push(o);
  }
  // ---- boxes that move --------------------------------------------------
  animate(dt){
    this.clock+=dt;const p=this.p,T=this.clock;
    for(const o of this.boxes){
      if(o.type==='crumble'){
        if(o.crack&&(o.crack-=dt)<=0){o.crack=0;o.alive=false;o.respawn=3;this.emit('burst',o);}
        if(o.respawn&&(o.respawn-=dt)<=0){o.respawn=0;o.alive=true;}
        continue;
      }
      if(o.type!=='mover')continue;
      const old=[o.x,o.y,o.z],oy=o.yaw||0;
      if(o.path){
        const u=((T/o.period+(o.phase||0))%1+1)%1,k=o.path.closed?u:(1-Math.cos(u*TAU))/2,q=o.path.at(k*o.path.length).p;
        [o.x,o.y,o.z]=q;
      }else{
        const f=(1-Math.cos((T/o.period+(o.phase||0))*TAU))/2;
        o.x=o.home[0]+(o.dx||0)*f;o.y=o.home[1]+(o.dy||0)*f;o.z=o.home[2]+(o.dz||0)*f;
      }
      if(o.spin)o.yaw=(oy+o.spin*dt)%TAU;
      if(p.surface===o){
        p.x+=o.x-old[0];p.y+=o.y-old[1];p.z+=o.z-old[2];
        if(o.spin){
          const a=o.spin*dt,c=Math.cos(a),s=Math.sin(a),x=p.x-o.x,z=p.z-o.z;
          p.x=o.x+x*c+z*s;p.z=o.z-x*s+z*c;
        }
      }
    }
    for(const b of this.rollers){
      b.s-=b.speed*dt;b.roll+=b.speed*dt/b.size;if(b.s<b.to)b.s=b.from;
      const q=b.path.at(b.s),k=1.1*Math.sin(b.s*.07+b.from);
      b.x=q.p[0]+q.r[0]*k;b.y=q.p[1]+Math.abs(Math.sin(b.s*.42))*.28;b.z=q.p[2]+q.r[2]*k;b.t=q.t;
      const dx=p.x-b.x,dz=p.z-b.z,h=p.y-b.y;
      if(dx*dx+dz*dz<(b.size+.2)**2&&h<b.size*1.45&&h>-1)this.harm(b,8);
    }
    for(const r of this.rings){
      r.r+=r.speed*dt;r.life-=dt;
      const q=[p.x-r.x,p.y-r.y,p.z-r.z],h=dot(q,r.up),d=len(add(q,r.up,-h));
      if(Math.abs(d-r.r)<.55&&h<.55&&h>-1.2)this.harm(r,6);
    }
    this.rings=this.rings.filter(r=>r.life>0);
  }
  // ---- creatures --------------------------------------------------------
  think(o,dt){
    const p=this.p,d=Math.abs(o.x-p.x)+Math.abs(o.y-p.y)+Math.abs(o.z-p.z);
    if(!o.alive||d>70)return;
    o.age+=dt;o.guard=Math.max(0,(o.guard||0)-dt);o.flash=Math.max(0,(o.flash||0)-dt);
    const u=o.up,s=o.size||1,q=[p.x-o.x,p.y-o.y,p.z-o.z],h=dot(q,u),flat=add(q,u,-h),dist=len(flat);
    if(o.type==='king')this.reign(o,dt,flat,dist,h);
    else{
      const home=sub([p.x,p.y,p.z],o.home),near=dist<(o.see??9)&&Math.abs(h)<3&&len(home)<(o.see??9)+(o.r??5);
      if(near&&!o.angry){o.angry=true;o.wait=.45;this.emit('notice',o);}
      if(!near&&o.angry&&dist>12)o.angry=false;
      o.wait=Math.max(0,(o.wait||0)-dt);
      let to,v=o.speed??4.3;
      if(o.angry)to=flat;
      else{
        const b=basis(o.up0??=o.up.slice(),0),a=o.age*.55+(o.phase||0),r=o.r??4;
        to=sub(add(add(o.home,b.X,r*Math.cos(a)),b.Z,r*Math.sin(a)),[o.x,o.y,o.z]);to=add(to,u,-dot(to,u));v=2.4;
      }
      const l=len(to);
      if(l>.15&&!o.wait){
        const w=unit(to);this.walk(o,w,Math.min(v*dt,l));o.face=w;
      }
    }
    // Contact. Stomps need a downward body and enough height over the back.
    const r=.93*s+(s>1?.1:0);
    if(dist>r+.2||h>1.18*s||h<-1)return;
    const k=len(add(sub([p.x,p.y,p.z],[o.x,o.y,o.z]),u,-h));
    if(k>r)return;
    if(this.hurt||this.won)return;
    const fast=Math.hypot(p.vx,p.vz)>(this.land.ram||99);
    if(h>.5*s&&p.vy<0||fast&&o.type!=='king'){
      if(!fast){p.vy=o.type==='king'?12:10;p.surface=null;p.airshot=false;}
      this.emit('stomp',o);this.strike(o,o.type!=='king'||o.state==='dizzy');
    }else if(o.type!=='king'||o.state!=='sleep'&&o.state!=='dizzy')this.harm(o,o.type==='king'?10:7);
  }
  walk(o,w,step){
    const x=o.x+w[0]*step,y=o.y+w[1]*step,z=o.z+w[2]*step,u=this.land.fields.length?this.fieldAt(x,y,z)||o.up:o.up;
    const g=this.collider.ray(x+u[0]*1.3,y+u[1]*1.3,z+u[2]*1.3,-u[0],-u[1],-u[2],3.2,probe);
    if(!g||g.nx*u[0]+g.ny*u[1]+g.nz*u[2]<.68)return false;
    o.x=g.x;o.y=g.y;o.z=g.z;o.up=u;return true;
  }
  fieldAt(x,y,z){const old=this.pull,u=this.up(x,y,z);this.pull=old;return u;}
  reign(o,dt,flat,dist,h){
    if(o.state==='sleep'){
      if(dist<(o.arena||10)&&Math.abs(h)<4){o.state='hop';o.wait=1;this.emit('kingwake',o);if(o.intro)this.say(o,o.intro);}
      return;
    }
    if(dist>30){o.state='sleep';o.hp=o.max;[o.x,o.y,o.z]=o.home;o.lift=0;return;}
    if(dist>.4)o.face=unit(flat);
    if(o.state==='dizzy'){o.wait-=dt;if(o.wait<=0){o.state='hop';o.wait=.5;o.hops=0;}return;}
    if(o.wait>0){o.wait-=dt;if(o.wait<=0){o.jump=0;o.dir=dist>.5?unit(flat):[0,0,0];o.reach=Math.min(dist,6.5);}return;}
    const T=.92-.09*(o.max-o.hp),old=o.jump;o.jump+=dt/T;
    const mid=sub([o.x,o.y,o.z],o.home);
    if(old<1){
      const w=o.dir,next=add([o.x,o.y,o.z],w,o.reach*dt/T);
      if(len(sub(next,o.home))<(o.arena||10)||len(sub(next,o.home))<len(mid))this.walk(o,w,o.reach*dt/T);
      o.lift=9*Math.min(1,o.jump)*(1-Math.min(1,o.jump));
    }
    if(o.jump>=1){
      o.lift=0;o.hops=(o.hops||0)+1;this.emit('slam',o);
      this.rings.push({type:'king',x:o.x,y:o.y,z:o.z,up:o.up,r:1.6,speed:9,life:1.35});
      if(o.hops>=2){o.state='dizzy';o.wait=2.7;this.emit('dizzy',o);}else o.wait=.55;
    }
  }
  // ---- riding -----------------------------------------------------------
  board(){
    const p=this.p;
    if(p.ride||p.rideCool>0||p.hurt)return;
    const v=this.world(p.vx,p.vy,p.vz);
    for(const a of this.rails){
      if(a.need&&!this.flags[a.need])continue;
      if(Math.hypot(p.x-a.c[0],p.y-a.c[1],p.z-a.c[2])>a.R+1||p.vy>2.5)continue;
      const n=a.path.nearest(p.x,p.y,p.z),grab=a.grab||.95;if(n.d>grab)continue;
      const q=a.path.at(n.s),off=this.local(p.x-q.p[0],p.y-q.p[1],p.z-q.p[2]);
      if(Math.hypot(off[0],off[2])>grab*.92||off[1]<-.6||off[1]>.7)continue;
      const along=dot(v,q.t),dir=a.oneway?1:along>=0?1:-1;
      if(!a.path.closed&&(dir>0?a.path.length-n.s:n.s)<1.5)continue;
      p.ride={kind:'rail',o:a,path:a.path,s:n.s,dir,speed:Math.max(a.min||11,Math.abs(along))};
      p.vy=0;p.airshot=false;p.surface=a;p.sv=-4;this.running=true;this.emit('rail',p);return;
    }
    for(const a of this.loops){
      const q=a.start;
      if(Math.abs(p.x-q.p[0])>9||Math.abs(p.z-q.p[2])>9||Math.abs(p.y-q.p[1])>2.5)continue;
      const o=[p.x-q.p[0],p.y-q.p[1],p.z-q.p[2]],along=dot(o,q.t),side=dot(o,q.r);
      if(along<-.2||along>2.4||Math.abs(side)>a.width||dot(v,q.t)<6)continue;
      p.ride={kind:'loop',o:a,path:a.path,s:along,dir:1,speed:Math.max(24,dot(v,q.t)),side};
      p.surface=a;p.vy=0;this.emit('boost',p);return;
    }
  }
  // Side speed that lands on the next rail over, or null if there is none.
  neighbour(ride,sx,sz){
    const p=this.p,T=.92,to=this.world(p.vx*T,0,p.vz*T),side=this.world(sx,0,sz);let best=9,speed=null;
    for(const a of this.rails){
      if(a===ride.o)continue;
      const n=a.path.nearest(p.x+to[0],p.y+to[1],p.z+to[2]);if(n.d>9)continue;
      const q=a.path.at(n.s).p,d=[q[0]-p.x-to[0],q[1]-p.y-to[1],q[2]-p.z-to[2]],k=dot(d,side);
      if(k>1&&k<best&&Math.abs(dot(d,p.U))<5){best=k;speed=k/T;}
    }
    return speed;
  }
  launch(o){
    const p=this.p;
    p.ride={kind:o.kind==='lift'?'lift':'launch',o,path:o.path,s:0,dir:1,speed:0,t:-(o.windup??.55),top:o.speed||34};
    p.charging=false;p.charge=0;p.surface=null;p.vx=p.vy=p.vz=0;this.unlock();this.running=true;
    if(p.ride.kind==='lift')p.surface=o;
    this.emit(p.ride.kind==='lift'?'lift':'windup',o);
  }
  travel(dt,x,z){
    const p=this.p,r=p.ride,a=r.path;
    for(const k of ['queue','cool','inv'])p[k]=Math.max(0,p[k]-dt);
    if(p.charging&&p.charge<1){p.charge=Math.min(1,p.charge+dt*1.25);if(p.charge===1)this.emit('charged',p);}
    const flying=r.kind==='launch';
    if(flying||r.kind==='lift'){
      const was=r.t;r.t+=dt;
      if(r.t<0){
        const q=a.at(0),k=1-Math.exp(-dt*12);
        p.x+=(q.p[0]-p.x)*k;p.y+=(q.p[1]-p.y)*k;p.z+=(q.p[2]-p.z)*k;this.tilt(q.u,dt*6);
        const f=this.local(...q.t),l=Math.hypot(f[0],f[2]);if(l>.05){p.fx=f[0]/l;p.fz=f[2]/l;}
        return;
      }
      if(was<0)this.emit(flying?'launch':'lift',p);
      const left=a.length-r.s;
      r.speed=flying?Math.min(r.top,12+r.t*70,8+left*2.2):Math.min(r.top,r.t*9,1.2+left*1.2);
    }else if(r.kind==='rail'){
      const T=a.at(r.s).t;
      r.speed=clamp(r.speed-dot(T,p.U)*r.dir*13*dt-dt*.4,r.o.min||10,r.o.max||36);
      r.spark=(r.spark||0)+dt;if(r.spark>.05){r.spark=0;this.emit('grind',p);}
    }
    r.s+=r.dir*r.speed*dt;
    if(a.closed)r.s=(r.s+a.length)%a.length;
    const q=a.at(clamp(r.s,0,a.length));
    p.x=q.p[0];p.y=q.p[1];p.z=q.p[2];
    if(r.kind==='rail')this.tilt(this.up(p.x,p.y,p.z)||p.U,dt*8);
    else this.tilt(q.u,flying?dt*5:Infinity);
    if(r.kind==='loop'){
      const l=this.local(...q.r);
      r.side=clamp(r.side+(x*l[0]+z*l[2])*7*dt,-r.o.width,r.o.width);
      r.speed=Math.max(23,r.speed-dot(q.t,[0,1,0])*9*dt);
      p.x+=q.r[0]*r.side;p.y+=q.r[1]*r.side;p.z+=q.r[2]*r.side;
    }
    const f=this.local(q.t[0]*r.dir,q.t[1]*r.dir,q.t[2]*r.dir),l=Math.hypot(f[0],f[2]);
    if(l>.05&&!this.locked){p.fx=f[0]/l;p.fz=f[2]/l;}
    p.vx=f[0]*r.speed;p.vz=f[2]*r.speed;p.vy=flying?f[1]*r.speed:0;p.surface=flying?null:r.o;
    const done=!a.closed&&(r.dir>0?r.s>=a.length-.02:r.s<=.02);
    const leap=p.queue>0&&(r.kind==='rail'||r.kind==='lift');
    if(done||leap){
      p.ride=null;p.rideCool=r.kind==='rail'?.22:.6;p.queue=0;p.surface=null;p.coyote=0;
      if(leap){
        p.vy=11+Math.max(-2,f[1]*r.speed*.5);p.sv=5;this.emit('jump',p);
        // Lean to hop across to a neighbouring rail.
        const n=Math.hypot(x,z);
        if(n>.3){
          const w=(x*f[0]+z*f[2])/Math.max(.01,l);let sx=x-f[0]/l*w,sz=z-f[2]/l*w;const m=Math.hypot(sx,sz);
          if(m>.25){
            sx/=m;sz/=m;const aim=this.neighbour(r,sx,sz),v=aim??8;
            p.vx+=sx*v;p.vz+=sz*v;p.boost=aim===null?.28:.95;
          }
        }
      }else if(flying){p.vx*=.2;p.vz*=.2;p.vy=Math.min(0,p.vy)*.2;p.inv=.8;this.emit('arrive',p);r.o.arrive?.(this);}
      else if(r.kind==='rail')p.vy=Math.max(3.5,f[1]*r.speed*.8);
      else if(r.kind==='lift'){p.vy=5;}
      else{p.boost=.15;p.surface=null;p.coyote=.12;}
    }
  }
  // ---- walking ----------------------------------------------------------
  move(dt,x,z){
    const p=this.p,land=this.land;
    if(p.ride)return this.travel(dt,x,z);
    const g=p.surface,ground=!!g;
    for(const k of ['queue','coyote','chain','boost','warp','cool','inv','wall','rideCool'])p[k]=Math.max(0,p[k]-dt);
    if(p.charging&&p.charge<1){p.charge=Math.min(1,p.charge+dt*1.25);if(p.charge===1)this.emit('charged',p);}
    const up=this.up(p.x,p.y,p.z),turning=!!up&&!ground&&dot(up,p.U)<.8;
    if(up){
      p.lost=0;
      if(ground)this.tilt(up);
      else if(dot(up,p.U)<.99999){
        const c=add([p.x,p.y,p.z],p.U,.5);this.tilt(up,dt*(turning?8.5:5.5),true);
        [p.x,p.y,p.z]=add(c,p.U,-.5);
      }
    }else if((p.lost+=dt)>1.5)return this.fail();
    if(ground||p.swim)p.coyote=.105;
    if(p.queue>0&&(p.coyote>0||p.wall>0)){
      const wall=p.coyote<=0,speed=Math.hypot(p.vx,p.vz);
      p.combo=!wall&&!p.swim&&p.chain>0&&speed>3.3?(p.combo%3)+1:1;
      if(wall){p.vx=p.wx*9;p.vz=p.wz*9;p.boost=.2;p.fx=p.wx;p.fz=p.wz;}
      p.vy=(wall?11.2:[0,10.6,12.2,14.8][p.combo])*(land.leap||1)+clamp(p.rise,0,14)*.55;
      p.queue=p.coyote=p.chain=p.wall=0;p.surface=null;p.swim=false;p.sv=5;p.airborne=true;
      this.emit('jump',p);
    }
    const input=Math.min(1,Math.hypot(x,z)),slide=ground&&(p.code&15)===FLOOR.slide;
    if(input>.04){this.running=true;const n=Math.hypot(x,z);p.fx=x/n;p.fz=z/n;}
    if(slide&&Math.hypot(p.vx,p.vz)>2){const n=Math.hypot(p.vx,p.vz);p.fx=p.vx/n;p.fz=p.vz/n;}
    this.faceTarget();
    const v=Math.hypot(p.vx,p.vz),run=land.run||9.5;
    // A steady run gathers pace, which keeps long roads brisk.
    p.pace=clamp(p.pace+(input>.9&&v>run*.8&&!p.charging?dt/1.6:input<.5?-dt*2.5:0),0,1);
    if(p.boost<=0&&!turning){
      if(slide){
        const k=dt*24*p.ny;
        p.vx+=p.nx*k+x*15*dt;p.vz+=p.nz*k+z*15*dt;
        const drag=Math.exp(-dt*(.16+Math.max(0,v-25)*.08));p.vx*=drag;p.vz*=drag;
      }else{
        const top=(p.charging?.58:p.swim?.62:1)*run*(1+.3*p.pace),tx=x*top/Math.max(1,Math.hypot(x,z)),tz=z*top/Math.max(1,Math.hypot(x,z));
        const ice=ground&&(p.code&15)===FLOOR.ice;
        let a=ice?7:ground?52:p.swim?20:24;
        // Past top speed, coast down slowly instead of braking.
        if(v>top+.3&&input>.3&&(p.vx*x+p.vz*z)/(v*input)>.3){
          a=land.momentum?7:18;
          const n=Math.hypot(x,z),k=v-Math.min(v-top,a*dt);
          // Steer while keeping most of the extra speed.
          const turn=clamp((land.momentum?3.4:6)*dt,0,1),hx=p.vx/v+(x/n-p.vx/v)*turn,hz=p.vz/v+(z/n-p.vz/v)*turn,m=Math.hypot(hx,hz);
          p.vx=hx/m*k;p.vz=hz/m*k;
        }else{
          const dx=tx-p.vx,dz=tz-p.vz,l=Math.hypot(dx,dz),k=Math.min(l,a*dt);
          if(l>1e-6){p.vx+=dx/l*k;p.vz+=dz/l*k;}
        }
        if(ground&&land.slope){p.vx+=p.nx*p.ny*24*land.slope*dt;p.vz+=p.nz*p.ny*24*land.slope*dt;}
      }
    }
    if(turning){
      // Crossing between two bodies: fall toward the new one at once, while
      // the player is still turning over.
      const g=this.local(...up);p.vx-=g[0]*24*dt;p.vz-=g[2]*24*dt;p.vy-=g[1]*24*dt;
    }else p.vy=Math.max(-42,p.vy-24*dt);
    this.float(dt);
    this.shift(p.vx*dt,p.vy*dt,p.vz*dt);
    this.walls();
    this.land_(dt,g);
    p.sv+=(-185*p.squash-11*p.sv)*dt;p.squash=clamp(p.squash+p.sv*dt,-.42,.4);
    p.lift*=Math.exp(-dt*16);
    this.board();
  }
  float(dt){
    const p=this.p;let w=null;
    for(const a of this.waters)if(p.y<a.y+.2&&p.y>a.y-9&&a.inside(p.x,p.z)){w=a;break;}
    if(w&&p.y<w.y-.42&&!p.airborne||w&&p.y<w.y-.5&&p.vy<=0){
      if(!p.swim){p.swim=w;p.airborne=false;this.emit('dive',p);p.vy*=.35;p.combo=0;p.airshot=false;}
      const depth=w.y-.52-p.y;
      p.vy+=dt*(24+depth*46-p.vy*7.5);
    }else if(p.swim&&(!w||p.y>w.y-.2))p.swim=false;
    if(p.vy<0)p.airborne=false;
  }
  walls(){
    const p=this.p,c=[0,0,0],C=this.collider,t=C.t;
    for(let pass=0;pass<2;pass++){
      let moved=false;
      for(const h of [.46,.8]){
        const U=p.U;let x=p.x+U[0]*h,y=p.y+U[1]*h,z=p.z+U[2]*h;
        for(const i of C.near(x,y,z,R)){
          const q=i*12,n=[t[q+9],t[q+10],t[q+11]],nu=dot(n,U),code=C.code[i]&15;
          if(nu>WALK||code===FLOOR.slide&&nu>.15)continue;
          C.closest(i,x,y,z,c);
          const d=[x-c[0],y-c[1],z-c[2]],l2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2];
          if(l2>=R*R)continue;
          const side=dot(d,n);
          if(side<-.12)continue;
          if(nu<-.45){
            if(p.vy>0&&h>.6){p.vy=0;}
            const push=R-side;if(push>0&&h>.6&&!p.surface){p.x+=n[0]*push;p.y+=n[1]*push;p.z+=n[2]*push;x+=n[0]*push;y+=n[1]*push;z+=n[2]*push;}
            continue;
          }
          const foot=(c[0]-p.x)*U[0]+(c[1]-p.y)*U[1]+(c[2]-p.z)*U[2];
          if(foot<.38&&nu<.35)continue;
          let e=add(d,U,-dot(d,U)),l=len(e);
          const f=add(n,U,-nu);
          if(l<.02||dot(e,f)<=0){e=f;l=len(f);}
          if(l<1e-4)continue;
          e=[e[0]/l,e[1]/l,e[2]/l];
          // Horizontal distance needed to clear this triangle.
          const v=Math.sqrt(Math.max(0,l2-(dot(d,e))**2)),push=Math.sqrt(Math.max(0,R*R-v*v))-dot(d,e);
          if(push<=0||push>R*2)continue;
          p.x+=e[0]*push;p.y+=e[1]*push;p.z+=e[2]*push;x+=e[0]*push;y+=e[1]*push;z+=e[2]*push;moved=true;
          const w=this.local(...e),k=p.vx*w[0]+p.vz*w[2];
          if(k<0){p.vx-=k*w[0];p.vz-=k*w[2];p.boost=0;if(k<-4)p.pace=0;}
          if(Math.abs(nu)<.32&&!p.surface){p.wall=.13;const m=Math.hypot(w[0],w[2])||1;p.wx=w[0]/m;p.wz=w[2]/m;}
        }
      }
      if(!moved)break;
    }
    for(const b of this.boxes){
      if(!b.alive||Math.abs(b.x-p.x)>b.w+b.d||Math.abs(b.z-p.z)>b.w+b.d)continue;
      const l=this.boxLocal(b,p.x,p.y,p.z),ex=b.w/2+R-Math.abs(l[0]),ez=b.d/2+R-Math.abs(l[2]);
      if(ex<=0||ez<=0||l[1]>-.36||l[1]+HEAD<-b.h)continue;
      if(l[1]+HEAD<-b.h+.35&&p.vy>0){p.vy=0;this.shift(0,-b.h-l[1]-HEAD-.01,0);continue;}
      const s=ex<ez?[Math.sign(l[0])||1,0]:[0,Math.sign(l[2])||1],k=Math.min(ex,ez),yaw=b.yaw||0;
      const f=b.up&&b.up[1]<.999?(b.basis??=basis(b.up,yaw)):basis([0,1,0],yaw);
      const e=add([f.X[0]*s[0],f.X[1]*s[0],f.X[2]*s[0]],f.Z,s[1]);
      p.x+=e[0]*k;p.y+=e[1]*k;p.z+=e[2]*k;
      const w=this.local(...e),q=p.vx*w[0]+p.vz*w[2];if(q<0){p.vx-=q*w[0];p.vz-=q*w[2];p.boost=0;}
      p.wall=.13;p.wx=w[0];p.wz=w[2];
    }
  }
  land_(dt,g){
    const p=this.p,U=p.U,C=this.collider,v=Math.hypot(p.vx,p.vz),eye=.9;
    const stick=g&&p.vy<=0?.14+v*dt*1.7:.02;
    const cast=(a,b)=>{
      const o=a||b?this.world(a,0,b):[0,0,0];
      return C.ray(p.x+U[0]*eye+o[0],p.y+U[1]*eye+o[1],p.z+U[2]*eye+o[2],-U[0],-U[1],-U[2],eye+stick,{});
    };
    let found=cast(0,0),height=0,surface=null,slip=null;
    const flat=h=>h.nx*U[0]+h.ny*U[1]+h.nz*U[2],ok=h=>flat(h)>((h.code&15)===FLOOR.slide?.15:WALK);
    if(found&&!ok(found)){slip=found;found=null;}
    if(!found&&!slip)for(const [a,b] of [[.24,0],[-.24,0],[0,.24],[0,-.24]]){const h=cast(a,b);if(h&&ok(h)&&h.d>eye-.4){found=h;break;}}
    if(found){height=eye-found.d;surface=found;}
    for(const b of this.boxes){
      if(!b.alive||Math.abs(b.x-p.x)>b.w+b.d||Math.abs(b.z-p.z)>b.w+b.d)continue;
      const l=this.boxLocal(b,p.x,p.y,p.z);
      if(Math.abs(l[0])>b.w/2+.2||Math.abs(l[2])>b.d/2+.2||l[1]<-.4||l[1]>stick)continue;
      if(!surface||-l[1]>height){height=-l[1];surface=b;found={nx:U[0],ny:U[1],nz:U[2],code:0};}
    }
    if(surface&&(p.vy<=0||height>.02)){
      const n=this.local(found.nx,found.ny,found.nz);
      if(height>.05&&g&&!surface.type)p.lift=clamp(p.lift-height,-.5,0);
      this.shift(0,height,0);
      if(p.vy<=0){
        const fell=-p.vy;p.nx=n[0];p.ny=n[1];p.nz=n[2];p.code=found.code;
        p.rise=-(p.vx*n[0]+p.vz*n[2])/Math.max(.2,n[1]);
        if((found.code&15)===FLOOR.bounce){
          p.vy=C.power[found.code>>4]||17;p.surface=null;p.coyote=0;p.sv=7;p.airshot=false;p.airborne=true;this.emit('spring',p);return;
        }
        if(!g&&fell>2){p.sv=-Math.min(9,fell*.57);p.chain=.26;this.emit('land',p);}
        p.vy=0;p.airshot=false;p.surface=surface.type?surface:this.earth;p.swim=false;
        if(surface.type==='crumble'&&!surface.crack){surface.crack=.8;this.running=true;this.emit('crack',surface);}
        // Remember firm, level ground for a gentle return after a fall.
        p.steady=!surface.type&&n[1]>.86&&(found.code&15)===0?p.steady+dt:0;
        if(p.steady>.35&&!(this.land.unsafe?.(p))){p.steady=.1;this.safe={p:[p.x,p.y,p.z],up:U.slice(),yaw:this.heading()};}
        return;
      }
    }
    if(slip&&eye-slip.d>0){
      // Too steep to stand on. Slide down, but never fall through.
      this.shift(0,eye-slip.d,0);const n=this.local(slip.nx,slip.ny,slip.nz),k=Math.hypot(n[0],n[2])||1;
      const w=(p.vx*n[0]+p.vz*n[2])/k;if(w<0){p.vx-=w*n[0]/k;p.vz-=w*n[2]/k;}
      p.vx+=n[0]/k*34*dt;p.vz+=n[2]/k*34*dt;p.vy=Math.max(p.vy,-9);p.coyote=Math.max(p.coyote,.02);
    }
    if(g){
      // Leaving an upward ramp keeps the climb as lift.
      if(p.vy<=0)p.vy=clamp(p.rise,-6,18);
    }
    p.surface=null;p.steady=0;
  }
  // ---- things on the ground ---------------------------------------------
  interactions(dt){
    const p=this.p;
    if(p.ride?.kind==='launch')return;
    if(p.y<this.land.abyss)return this.fail();
    this.wind=null;
    for(const o of this.touch){
      if(!o.alive)continue;
      const dx=p.x-o.x,dy=p.y-o.y,dz=p.z-o.z;
      const far=o.type==='wind'?Math.max(o.h,o.w):o.reach||4;
      if(dx>far||dx<-far||dy>far||dy<-far||dz>far||dz<-far)continue;
      const u=o.up||[0,1,0],h=dx*u[0]+dy*u[1]+dz*u[2],dist=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-h*h));
      switch(o.type){
        case 'coin':if(dist<.95&&h<1.4&&h>-.95)this.coin(o);break;
        case 'piece':if(dist<(o.grab||1.05)&&h<1.8&&h>-1)this.piece(o);break;
        case 'gem':
          if(dist<(o.grab||1.15)&&h<2.1&&h>-1.2){o.alive=false;o.got=true;this.gems++;this.emit('gem',o);o.taken?.(this,o);}break;
        case 'goal':
          if(dist<1.6&&Math.abs(h)<2.4){
            if(this.gems>=this.map.need){
              this.blocks=[{alive:true,type:'pad',x:o.x,z:o.z,y:o.y,w:6,d:6,h:.5}];
              beginFinish(this,o,b=>b.y);
              Object.assign(this.finish.hero,{X:[1,0,0],U:[0,1,0],Z:[0,0,1]});return;
            }
            this.sign='金のしずくが あと '+(this.map.need-this.gems)+' 個あれば開くよ';
          }break;
        case 'checkpoint':
          if(dist<3&&Math.abs(h)<2&&!o.on){
            for(const a of this.touch)if(a.type==='checkpoint')a.on=false;
            o.on=true;this.save={p:[o.x,o.y,o.z],up:u,yaw:o.yaw||0};this.emit('save',o);
          }break;
        case 'spring':
          if(dist<1.05*(o.scale||1)&&h>-.3&&h<.6&&p.vy<=0&&!p.ride){
            p.vy=o.power||17;p.surface=null;p.coyote=0;p.sv=7;p.airborne=true;p.airshot=false;p.combo=0;
            if(o.push){const w=this.local(...o.push);p.vx=w[0];p.vz=w[2];p.boost=o.hold??.5;}
            this.emit('spring',o);
          }break;
        case 'boost':
          if(dist<(o.w||1.6)&&h>-.4&&h<1&&p.boost<=0&&!p.ride){
            const w=this.local(...o.dirv),l=Math.hypot(w[0],w[2])||1,s=Math.max(o.power||26,Math.hypot(p.vx,p.vz));
            p.vx=w[0]/l*s;p.vz=w[2]/l*s;p.fx=w[0]/l;p.fz=w[2]/l;p.boost=.4;p.pace=1;this.running=true;this.emit('boost',o);
          }break;
        case 'wind':
          if(dist<o.w/2&&h>-.3&&h<o.h){
            this.wind=o;if(!this.wasWind)this.emit('wind',p);
            p.vy=Math.min(o.power||13,Math.max(0,p.vy)+.6);p.surface=null;p.airshot=false;p.ride=null;
            // With the stick at rest the column gathers the player to its axis.
            if(Math.hypot(this.sx,this.sz)<.25){const l=this.local(o.x-p.x,0,o.z-p.z);p.vx+=(l[0]*2.2-p.vx)*.09;p.vz+=(l[2]*2.2-p.vz)*.09;}
          }break;
        case 'hazard':{
          const l=this.boxLocal(o,p.x,p.y,p.z);
          if(Math.abs(l[0])<o.w/2+.2&&Math.abs(l[2])<o.d/2+.2&&l[1]<o.h&&l[1]>-1)this.harm(o);break;}
        case 'plate':if(dist<1.3&&h<.5&&h>-.4&&!o.on)this.activate(o);break;
        case 'launch':
          if(!o.locked&&dist<(o.r||1.7)&&h<2.8&&h>-.8&&!p.ride&&p.rideCool<=0)this.launch(o);break;
        case 'portal':
          if(dist<1.05&&h<1.6&&h>-.6&&!p.warp){
            const a=this.index.get(o.target);
            if(a){[p.x,p.y,p.z]=[a.x,a.y+.2,a.z];p.vx=p.vz=0;p.vy=3;p.warp=1.6;p.surface=null;this.unlock();this.emit('warp',a);return;}
          }break;
        case 'zone':if(dist<(o.r||4)&&Math.abs(h)<(o.h||4)&&!o.on){o.on=!o.again;o.enter?.(this,o);}break;
      }
    }
    this.wasWind=this.wind;
  }
  listen(){
    const p=this.p;let best=3.1,who=null;
    if(p.surface&&!p.ride&&!this.race?.on)for(const o of this.speakers){
      if(!o.alive)continue;
      const d=Math.hypot(o.x-p.x,o.y-p.y,o.z-p.z)-(o.type==='npc'?.5:0);
      if(d<best){best=d;who=o;}
    }
    this.near=who;
    this.sign=null;
  }
  // ---- conversation -----------------------------------------------------
  talk(o=this.near){
    if(!o||this.dialog||this.hurt||this.won)return false;
    const p=this.p,l=this.local(o.x-p.x,o.y-p.y,o.z-p.z),d=Math.hypot(l[0],l[2]);
    if(d>.05){p.fx=l[0]/d;p.fz=l[2]/d;}
    p.vx=p.vz=0;this.unlock();
    if(o.type==='npc')o.facing=true;
    const said=typeof o.talk==='function'?o.talk(this,o):o.talk;
    if(said?.pages)this.say(o,said.pages,said.then);else this.say(o,said);
    return true;
  }
  say(o,pages,after=null){
    pages=(Array.isArray(pages)?pages:[pages]).filter(Boolean);
    if(!pages.length)return after?.();
    this.p.charging=false;this.p.charge=0;
    this.dialog={who:o,name:o?.name||(o?.type==='sign'?'かんばん':''),pages,i:0,after};this.emit('talk',this.dialog);
  }
  advance(pick=null){
    const d=this.dialog;if(!d)return;
    const page=d.pages[d.i];
    if(page.ask){
      if(pick===null)return;
      const more=page.pick(pick);
      if(more){d.pages=[...d.pages.slice(0,d.i+1),...(Array.isArray(more)?more:[more])];}
    }
    if(++d.i<d.pages.length){this.emit('page',d);return;}
    this.dialog=null;if(d.who)d.who.facing=false;this.emit('hush',d);d.after?.();
    const next=this.afterTalk;this.afterTalk=null;next?.();
  }
  // ---- foot race --------------------------------------------------------
  startRace(o,{path,speed,goal,prize,lose,win,label}){
    o.back=[o.x,o.y,o.z];
    this.race={o,path,speed,s:0,goal,prize,lose,win,label,count:3.2,on:true,t:0};
    const q=path.at(0),p=this.p;
    [o.x,o.y,o.z]=add(q.p,q.r,-1.2);[p.x,p.y,p.z]=add(add(q.p,q.r,1.2),q.u,.1);p.vx=p.vz=p.vy=0;p.surface=null;
    const f=this.local(...q.t),l=Math.hypot(f[0],f[2]);p.fx=f[0]/l;p.fz=f[2]/l;this.emit('ready',p);
  }
  runRace(dt){
    const r=this.race,o=r.o,p=this.p;
    if(r.count>0){
      const was=Math.ceil(r.count-.2);r.count-=dt;const now=Math.ceil(r.count-.2);
      if(now!==was)this.emit('count',{n:now});
      return;
    }
    r.t+=dt;
    // The rival eases off when far ahead, and pushes when passed.
    const mine=r.path.nearest(p.x,p.y,p.z,r.mine??0,30).s;r.mine=mine;
    r.s=Math.min(r.path.length,r.s+r.speed*clamp(1+(mine-r.s)*.006,.86,1.1)*dt);
    const q=r.path.at(r.s);[o.x,o.y,o.z]=add(q.p,q.r,-.9);o.face=q.t;o.up=q.u;o.run=true;
    const g=this.footing({x:o.x,y:o.y+1.5,z:o.z},8,[0,1,0]);if(g)o.y=g.y;
    if(Math.hypot(p.x-r.goal[0],p.y-r.goal[1],p.z-r.goal[2])<r.goal[3])this.endRace(true);
    else if(r.s>=r.path.length-.1)this.endRace(false);
  }
  endRace(won,quiet=false){
    const r=this.race,o=r.o;this.race=null;o.run=false;
    if(won){o.away=true;this.emit('winrace',o);this.say(o,r.win,()=>this.show(r.prize));this.flags[r.prize]=true;}
    else if(!quiet)this.say(o,r.lose);
    const send=()=>{[o.x,o.y,o.z]=o.back;o.up=[0,1,0];};
    if(!won)send();else this.flags.raceHome=send;
  }
  // ---- main step --------------------------------------------------------
  step(dt,x=0,z=0){
    if(this.won){advanceFinish(this,dt);return;}
    if(this.reveal){this.reveal.age+=dt;if(this.reveal.age>2.1)this.reveal=null;return;}
    if(this.dialog)return;
    this.sx=x;this.sz=z;
    if(this.queueReveal?.length&&!this.hurt&&(this.p.surface||this.p.swim)){
      const o=this.queueReveal.shift();this.reveal={o,age:0};this.emit('reveal',o);return;
    }
    if(this.running)this.time+=dt;
    this.animate(dt);
    if(this.hurt){this.recoil(dt);return;}
    if(this.race){this.runRace(dt);if(this.race?.count>0){x=z=0;this.p.queue=0;}if(this.dialog)return;}
    this.move(dt,x,z);
    if(this.hurt)return;
    for(const o of this.foes)this.think(o,dt);
    this.projectiles(dt);
    if(this.hurt||this.dialog)return;
    this.listen();this.interactions(dt);
    if(this.hurt||this.won)return;
    this.land.tick?.(this,dt);
    this.recover(dt);
    if(this.locked&&!this.sight(this.locked))this.unlock();
    this.faceTarget();
  }
}
Realm.prototype.earth={type:'earth',alive:true};
export {MIN_SHOT};
