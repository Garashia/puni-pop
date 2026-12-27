// The result is sealed at contact. Only a second body moves from here on.
// Times in seconds are shared with the camera, the gold ring and the score.
export const END=2.8, THROUGH=.38, LAND=1.36, POSE=1.7;
const cues=[[THROUGH,'through'],[.84,'flourish'],[LAND,'victoryLand'],[POSE,'pose']];
const unit=x=>Math.max(0,Math.min(1,x));
export function ease(t,a,b){const x=unit((t-a)/(b-a));return x*x*(3-2*x);}

export function beginFinish(world,goal,top){
  const p=world.p,dx=p.x-goal.x,dz=p.z-goal.z,r=Math.hypot(dx,dz);
  const yaw=r>.01?Math.atan2(dx,dz):Math.atan2(-p.fx,-p.fz);
  const nx=Math.sin(yaw),nz=Math.cos(yaw);
  // A short landing zone works on the original islands. Shorten the jump
  // on a custom map if the far side has no floor or is blocked by a wall.
  let landing=0,base=goal.y,floor=null;
  for(let i=0;i<=14;i++){
    const d=i*.08,q={x:goal.x-nx*d,z:goal.z-nz*d};
    let best=-Infinity,surface=null,blocked=false;
    for(const b of world.blocks){
      if(!b.alive||Math.abs(b.x-q.x)>b.w/2||Math.abs(b.z-q.z)>b.d/2)continue;
      const y=top(b,q);
      if(y>goal.y+.36&&b.y-b.h<goal.y+1.28)blocked=true;
      if(y>best&&Math.abs(y-goal.y)<.36){best=y;surface=b;}
    }
    if(blocked||!surface)break;
    landing=d;base=best;floor=surface;
  }
  world.won=true;
  world.unlock();world.manual=null;world.sign=null;
  p.charging=false;p.charge=0;
  const hero={...p,inv:0,pool:null,fx:-nx,fz:-nz};
  world.finish={goal,hero,age:0,done:false,yaw,nx,nz,r,landing,base,floor};
  world.emit('win',goal);
}

export function advanceFinish(world,dt){
  const f=world.finish;
  if(!f||f.done||dt<=0)return;
  const {goal:g,hero:p,base,floor,nx,nz,landing,r}=f,start=world.p,prev=f.age;
  const t=f.age=Math.min(END,prev+dt);
  let offset,y;
  if(t<THROUGH){
    const u=t/THROUGH;
    offset=r*(1-u);
    // Let an incoming jump carry straight into the gate instead of
    // snapping the character down for the short ground anticipation.
    const v=unit((t-(start.surface?.125:0))/(THROUGH-(start.surface?.125:0)));
    y=start.y+(g.y+1.38-start.y)*v+.25*v*(1-v);
    p.surface=v===0?start.surface:null;
  }else{
    const u=unit((t-THROUGH)/(LAND-THROUGH));
    offset=-landing*(1-(1-u)**3);
    y=base+(1-u)*(g.y+1.38-base+6.55*u);
    p.surface=t>=LAND?floor:null;
  }
  if(t>=LAND){
    // A small second hop is separate from the pressure wave in the gel.
    const b=unit((t-1.47)/.46);
    y+=1.16*b*(1-b);
    if(b>0&&b<1)p.surface=null;
  }
  const x=g.x+offset*nx,z=g.z+offset*nz;
  p.vx=(x-p.x)/dt;p.vy=(y-p.y)/dt;p.vz=(z-p.z)/dt;
  p.x=x;p.y=y;p.z=z;
  p.mass=start.mass+(1-start.mass)*ease(t,THROUGH,.96);
  for(const [at,event] of cues)if(prev<at&&t>=at)world.emit(event,p);
  f.done=t>=END;
}
