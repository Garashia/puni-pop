import * as T from './three.module.min.js';
import {group,mesh,ball,ring,star} from './art.js?v=4';
import {ease,LAND,POSE} from './finish.js?v=4';

const tau=2*Math.PI,mix=(a,b,t)=>a+(b-a)*t;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const flat=color=>new T.MeshBasicMaterial({color});

// A little party crown follows the soft head independently of the camera.
function crown(parent){
  const hat=group(parent),gold=flat('#ffd12e'),light=flat('#fff4a7');
  const band=new T.CylinderGeometry(.334,.281,.178,24);
  mesh(hat,band,'#ffb416',0,.076,0);
  ring(hat,gold,0,0,0,.286,.033).rotation.x=Math.PI/2;
  ring(hat,light,0,.156,0,.315,.021).rotation.x=Math.PI/2;
  const spike=new T.ConeGeometry(.159,.276,8);
  for(let i=0;i<7;i++){
    const a=tau*i/7,k=group(hat);k.rotation.y=a;
    const point=mesh(k,spike,gold,0,.24,.289);
    point.rotation.x=.33;
    ball(k,light,0,.382,.34,.052);
  }
  ball(hat,'#f52a74',0,.112,.335,.068,.086,.038);
  ball(hat,light,-.02,.144,.369,.02);
  return hat;
}

// Generate the two bursts as a single instanced draw. Thin, double-sided
// paper drifts sideways and tumbles while falling at terminal velocity.
function confetti(scene,f){
  const count=reduced.matches?32:148,items=[];
  const paper=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshBasicMaterial({side:T.DoubleSide}),count);
  const anchor=group(scene,f.goal.x,f.goal.y,f.goal.z);
  anchor.rotation.y=f.yaw;anchor.add(paper);
  paper.frustumCulled=false;paper.boundingSphere=new T.Sphere(new T.Vector3(),12);
  paper.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const palette=['#fff057','#ff537a','#ffbe12','#17d6ff','#8e65ff','#ffffff','#4effb8'];
  // Keep scene decoration and gameplay randomness independent.
  let seed=2173;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const transform=new T.Object3D();
  for(let i=0;i<count;i++){
    const late=i>count*.35,sign=i%2?1:-1;
    items.push({born:(late?1.32:.38)+rand()*.29,x:(late?1.1:.52)*sign,
      y:late?.05:1.52,z:rand()*2.98-2.45,vx:sign*(rand()*6-1.75),
      vy:(late?6.2:5.2)+rand()*5.6,spin:5+rand()*14,a:rand()*tau,w:.05+rand()*.054});
    paper.setColorAt(i,new T.Color(palette[i%palette.length]));
  }
  return t=>{
    for(let i=0;i<count;i++){
      const o=items[i],u=t-o.born;
      const spread=(1-Math.exp(-2.7*Math.max(0,u)))/2.7;
      const y=o.y+(o.vy+2.55)*spread-2.55*u;
      if(u<0||y<0){transform.scale.setScalar(0);}
      else{
        const a=o.a+u*o.spin;
        transform.position.set(o.x+spread*o.vx+.17*Math.sin(a*.52),y,o.z+.26*Math.cos(a*.32));
        transform.rotation.set(.51*a,a,a*.71);
        transform.scale.set(o.w,o.w*1.86,1);
      }
      transform.updateMatrix();paper.setMatrixAt(i,transform.matrix);
    }
    paper.instanceMatrix.needsUpdate=true;
  };
}

export class Celebration{
  constructor(scene,camera,actor,f){
    this.f=f;
    this.origin=camera.position.clone();
    this.direction=camera.quaternion.clone();
    this.normal=new T.Vector3();
    this.aim=new T.Vector3();
    this.hat=crown(actor.body);
    this.paper=confetti(scene,f);
    this.starbursts=group(actor.root);
    for(let i=0;i<6;i++){
      const s=mesh(this.starbursts,star,flat(i%2?'#fffbea':'#ffda20'));
      s.position.set((i%2?1:-1)*[.92,1.23,1.04,.91,1.3,.85][i],
        [.54,.85,1.4,1.61,1.03,.28][i],.03);
    }
    this.title=document.getElementById('victory');
    this.title.removeAttribute('hidden');
    f.reduced=reduced.matches;
  }
  camera(camera){
    const f=this.f,t=f.age,p=f.hero;
    const portrait=camera.aspect<=1;
    const u=ease(t,.02,.49),close=ease(t,.62,1.94);
    const pan=f.reduced?0:.56*Math.sin(Math.PI*ease(t,.18,1.61));
    const a=f.yaw+pan;
    const distance=mix(portrait?7.85:6.48,portrait?4.32:3.73,close);
    const tilt=mix(.255,.15,close);
    const offset=mix(.62,1.01,close);
    const y=p.y+offset;
    this.aim.set(p.x,y,p.z);
    this.normal.set(Math.sin(a)*Math.cos(tilt),Math.sin(tilt),Math.cos(a)*Math.cos(tilt));
    camera.position.copy(this.aim).addScaledVector(this.normal,distance);
    camera.lookAt(this.aim);
    if(u<1){
      // Orbit toward the entry side without cutting through the subject.
      const orig=this.origin.clone().sub(this.aim);
      const diff=Math.atan2(orig.x,orig.z)-a,angle=a+(1-u)*Math.atan2(Math.sin(diff),Math.cos(diff));
      const r=mix(Math.hypot(orig.x,orig.z),distance*Math.cos(tilt),u);
      camera.position.set(p.x+Math.sin(angle)*r,mix(this.origin.y,camera.position.y,u),p.z+Math.cos(angle)*r);
      camera.lookAt(this.aim);
      camera.quaternion.slerp(this.direction,1-u);
    }
    // Leave room beside (or below) the character for the result card.
    const side=ease(t,2.29,2.8),dx=portrait?0:side*.238,dy=portrait?side*.225:0;
    camera.setViewOffset(innerWidth,innerHeight,dx*innerWidth,dy*innerHeight,innerWidth,innerHeight);
    const logo=this.title,show=ease(t,.54,.83);
    const jump=f.reduced?0:.15*Math.sin(Math.PI*ease(t,.71,1.08))+.1*Math.sin(Math.PI*ease(t,1.65,1.99));
    logo.style.left=(50-dx*100)+'%';
    logo.style.top=(portrait?18-10*side:16)+'%';
    logo.style.transform='translate(-50%,-50%) rotate(-5deg) scale('+((.45+.55*show+jump)*(1-side*(portrait?.29:.16)))+')';
    logo.style.opacity=show;
    this.paper(t);
  }
  pose(actor){
    const f=this.f,t=f.age;
    const rise=ease(t,1.42,1.66),pose=ease(t,1.51,POSE);
    const roll=f.reduced?0:tau*ease(t,.48,1.27);
    const bank=-.14*pose+.058*Math.sin(t*10)*rise;
    // Rotate through the soft body's centre, retaining foot contact on landing.
    const b=actor.body,spin=roll+bank,pivot=.55*b.scale.y;
    b.rotation.z=spin;b.rotation.x=-.12*pose;
    b.position.set(pivot*Math.sin(spin),pivot*(1-Math.cos(spin)),0);
    for(let i=0;i<2;i++){
      const a=actor.arms[i],k=i?1:-1;
      a.position.y+=rise*(i?.59:.39)+.075*pose*Math.cos(t*16+i);
      a.position.x+=rise*k*.09;
      actor.feet[i].position.z+=rise*.072;
    }
    const wink=t>1.55&&t<2.16;
    actor.eyes[0].visible=!wink;actor.wink.visible=wink;
    if(t>LAND)for(const eye of actor.eyes)eye.scale.y=1;
    const hat=this.hat,top=actor.sprout.position.y;
    hat.visible=t>1.48;
    const entrance=ease(t,1.48,1.73),settle=Math.max(0,t-1.73);
    hat.position.set(actor.sprout.position.x,top-.012+(1-entrance)*.74+.085*Math.sin(23*settle)*Math.exp(-7*settle),-.034);
    hat.scale.setScalar(entrance+.12*Math.sin(settle*17)*Math.exp(-6*settle));
    hat.rotation.z=.23+.16*Math.exp(-4*settle)*Math.cos(12*settle);
    actor.sprout.visible=t<1.66;
    for(const [i,s] of this.starbursts.children.entries()){
      s.rotation.z=t*2.4+i;
      s.scale.setScalar(ease(t,1.61,1.81)*(.098+.063*Math.sin(t*9+i*2.2)));
    }
  }
}
