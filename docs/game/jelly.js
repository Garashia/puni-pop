// Reduced soft body model. Every horizontal slice has two shear DOFs and
// one axial strain. Radial waves travel on a second, circular spring lattice.
const H=1.15,N=7,M=12,dh=H/N,turn=2*Math.PI;
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const zeros=n=>new Float64Array(n);
const nx=Array.from({length:M},(_,i)=>Math.cos(i*turn/M));
const nz=Array.from({length:M},(_,i)=>Math.sin(i*turn/M));

export class Jelly{
  constructor(softness=1){
    this.softness=softness;
    this.rings=Array.from({length:N+1},(_,i)=>({
      x:0,z:0,vx:0,vz:0,strain:0,rate:0,y:i*dh,rad:1
    }));
    this.wave=zeros(M*(N+1));this.velocity=zeros(M*(N+1));
    this.vx=0;this.vz=0;this.vy=0;this.mass=1;this.contact=false;
    this.time=0;this.travel=0;
  }
  // A drag is a force on the upper layers only. The foot anchor, gameplay
  // velocity, and the player's jump timing stay independent of this gesture.
  poke(x,z){
    this.pull={x:0,z:0,up:0};
    for(let i=1;i<=N;i++){
      const a=this.rings[i],f=i/N;
      a.rate-=6.4*this.softness;
      a.vx-=x*4*f;a.vz-=z*4*f;
      for(let j=0;j<M;j++){
        this.velocity[i*M+j]-=3.8*Math.sin(f*2.9)*Math.max(0,x*nx[j]+z*nz[j]);
      }
    }
  }
  tug(x,z,up){
    if(!this.pull)return;
    this.pull.x=limit(x,-1,1);
    this.pull.z=limit(z,-1,1);
    this.pull.up=limit(up,-1,1);
  }
  release(){this.pull=null;}
  impact(){
    // A sharp compression spreads from the lower layers toward the crown.
    this.release();
    for(let i=1;i<=N;i++){
      const f=i/N;
      this.rings[i].rate-=this.softness*(7-3*f);
      for(let j=0;j<M;j++)this.velocity[i*M+j]+=2*Math.cos(3*j*turn/M+4*f);
    }
  }
  step(dt,p){
    // Keep integration stable if used outside the game's 120 Hz loop.
    if(dt>1/100){
      const n=Math.ceil(dt*120);
      for(let i=0;i<n;i++)this.step(dt/n,p);
      return;
    }
    if(dt<=0)return;
    const {rings,wave,velocity}=this,s=this.softness;
    const vx=p.vx||0,vz=p.vz||0,vy=p.vy||0;
    const ground=!!p.surface, power=p.charge||0,mass=p.mass??1;
    const dx=limit(vx-this.vx,-11,11),dz=limit(vz-this.vz,-11,11);
    const landing=ground&&!this.contact?limit(-this.vy,0,18):0;
    const launch=!ground&&vy-this.vy>2?Math.min(17,vy-this.vy):0;
    const loss=Math.max(0,this.mass-mass),gain=Math.max(0,mass-this.mass);
    const speed=Math.min(14,Math.hypot(vx,vz));
    this.time+=dt;this.travel+=dt*speed;
    const bob=ground?Math.sin(this.travel*2.87)*.045*Math.min(1,speed/6):0;
    const breath=Math.sin(this.time*3.8)*.038;
    const elastic=(1.28-.28*s)*(1+.18*(1-mass)),friction=10.2-3.2*s;
    const aimX=p.fx||0,aimZ=p.fz??-1;
    for(let i=1;i<=N;i++){
      const a=rings[i],prev=rings[i-1],next=rings[Math.min(N,i+1)],f=i/N;
      // Frame acceleration pulls the upper layers behind the moving feet.
      const shear=s*(.22+.61*f)*f;
      a.vx-=dx*shear;a.vz-=dz*shear;
      const k=elastic*(200-82*f);
      a.vx+=dt*(-k*a.x-friction*a.vx+260*(prev.x+next.x-2*a.x));
      a.vz+=dt*(-k*a.z-friction*a.vz+260*(prev.z+next.z-2*a.z));
      // Ground impulse is strongest at the base. Adjacent strains exchange
      // forces, so a compression reaches the crown after the lower layers.
      a.rate+=s*(launch*(.4+.15*f)-landing*(.99-.52*f)-loss*(4+5*f)+gain*(9-3*f));
      const stretch=ground?0:Math.min(.25,Math.abs(vy)*.023);
      let target=breath+bob+stretch-power*(.22+.16*f);
      if(this.pull){
        a.vx+=dt*k*this.pull.x*.45*f;
        a.vz+=dt*k*this.pull.z*.45*f;
        target+=this.pull.up*.43;
      }
      const coupling=(i===1?a.strain:prev.strain)+next.strain-2*a.strain;
      a.rate+=dt*(elastic*(225-70*f)*(target-a.strain)
        -(friction+1.55)*a.rate+375*coupling);
      const row=i*M;
      for(let j=0;j<M;j++){
        const index=row+j, r=wave[index];
        const along=nx[j]*dx+nz[j]*dz,fire=nx[j]*aimX+nz[j]*aimZ;
        const around=wave[row+(j+M-1)%M]+wave[row+(j+1)%M]-2*r;
        const vertical=wave[index-M]+wave[i<N?index+M:index]-2*r;
        const load=-along*.19 + landing*.085*Math.cos(j*turn*3/M+f*4)
          -loss*14*Math.pow(Math.max(0,fire),5);
        velocity[index]+=s*load*Math.sin(f*2.8);
        const pull=power*.12*Math.pow(Math.max(0,fire),5);
        velocity[index]+=dt*(248*elastic*(pull-r)+170*around+110*vertical-(friction+1)*velocity[index]);
      }
    }
    // Symplectic Euler. The radius compensates for the changing height of
    // each layer (area * height). This approximates a constant gel volume.
    for(let i=1;i<=N;i++){
      const a=rings[i],f=i/N;
      a.x+=a.vx*dt;a.z+=a.vz*dt;
      const lean=Math.hypot(a.x,a.z),edge=.46*f;
      if(lean>edge){a.x*=edge/lean;a.z*=edge/lean;a.vx*=.38;a.vz*=.38;}
      a.strain+=a.rate*dt;
      if(a.strain<-.55||a.strain>.56){
        a.strain=limit(a.strain,-.55,.56);a.rate*=-.27;
      }
      a.y=rings[i-1].y+dh*(1+a.strain);
      a.rad=1/Math.sqrt(1+a.strain);
      let mean=0;
      for(let j=0;j<M;j++){
        const n=i*M+j;
        wave[n]=limit(wave[n]+velocity[n]*dt,-.24,.24);mean+=wave[n];
      }
      for(let j=0;j<M;j++)wave[i*M+j]-=mean/M;
    }
    rings[0].rad=rings[1].rad;
    this.mass=mass;this.vx=vx;this.vy=vy;this.vz=vz;this.contact=ground;
  }
  sample(x,y,z,out={}){
    const level=limit(y/dh,0,N),i=Math.min(N-1,Math.floor(level)),u=level-i;
    const a=this.rings[i],b=this.rings[i+1],theta=Math.atan2(z,x)*M/turn+M;
    const j=Math.floor(theta),v=theta-j,l=i*M+j%M,r=i*M+(j+1)%M,w=this.wave;
    const ripple=mix(mix(w[l],w[r],v),mix(w[l+M],w[r+M],v),u);
    const scale=mix(a.rad,b.rad,u)*(1+ripple);
    out.x=mix(a.x,b.x,u)+x*scale;
    out.y=mix(a.y,b.y,u)+Math.max(0,y-H);
    out.z=mix(a.z,b.z,u)+z*scale;
    return out;
  }
}
