import * as T from './three.module.min.js';
import {World,clamp,top} from './physics.js?v=2';
import {build,dispose} from './art.js?v=2';
import {PlayerArt} from './player.js?v=2';
import {Sound} from './audio.js';

const $=id=>document.getElementById(id);
const courses=[
  ['breeze','そよかぜの丘'],['soda','ソーダ氷河'],['mill','夕焼けの風車島'],['cosmos','星くずサーカス']
];
const get=k=>{try{return localStorage.getItem('puni-'+k);}catch{return null;}};
const save=(k,v)=>{try{localStorage.setItem('puni-'+k,v);}catch{}};
const audio=new Sound();
const softness=[.65,1,1.28],labels=['もちっ','ぷるん','ぷるっぷる'];
let feel=['0','1','2'].includes(get('feel'))?+get('feel'):2;
let world,art,actor,scene,renderer,course=0,page='',busy=false,t=1,carry=0,last=0,notice='',until=0;
let playingView=0;
let yaw=0,incline=.475,dist=7.54,trackY=0,wait=false,firePointer=null;
let camera=new T.PerspectiveCamera(55,1,.055,200);
const keys=new Set(),stick={x:0,z:0,id:null},drag={id:null};
const dt=1/120;
const alias=i=>String(i+1).padStart(2,'0');
const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')+'.'+String(Math.floor(n*100)%100).padStart(2,'0');
function toast(msg,secs=2){notice=msg;until=t+secs;}
function change(id,str){const s=String(str);if($(id).textContent!==s)$(id).textContent=s;}
function event(name,o){
  audio.play(name,o.combo);
  switch(name){
    case 'jump':if(o.combo>1)toast(o.combo===2?'２段ジャンプ！':'３段ジャンプ！',.8);actor.burst(o,'#efffff',6,.72);break;
    case 'land':actor.burst(o,'#cafff3',5,.56);break;
    case 'gem':
      toast(world.gems===world.map.need?'ゴールが開いた！ 金のリングへ':world.gems===world.total?'金のしずく コンプリート！':'金のしずくをゲット！');
      actor.burst(o,'#ffec46',23,1.38);break;
    case 'coin':actor.burst(o,'#ffcf2e',7);break;
    case 'bounce':audio.play('land');actor.burst(o,'#abfbff',7,.7);break;
    case 'splash':case 'shoot':actor.burst(o,'#30dbff',9);break;
    case 'burst':actor.burst(o,'#ff9666',15);break;
    case 'return':actor.reset(softness[feel]);yaw=0;incline=.475;trackY=o.y;toast('復帰地点に戻ったよ',1.25);break;
    case 'warp':trackY=o.y;actor.burst(o,'#c490ff',19);toast('雲のうらがえし！');break;
    case 'save':actor.burst(o,'#66ff9b',13);toast('チェックポイント！');break;
    case 'open':toast('スイッチ ON！ 扉が開いたよ');break;
    case 'spring':case 'boost':actor.burst(o,'#fff690',14);break;
    case 'win':
      actor.burst(o,'#ffe438',32,2);actor.burst(o,'#ff5577',32,1.8);
      if(course>=0){
        const id=courses[course][0];
        save('time-'+id,Math.min(world.time,Number(get('time-'+id))||Infinity));
        save('best-'+id,Math.max(world.gems,+get('best-'+id)));
      }
      wait=true;setTimeout(()=>{wait=false;menu('clear');},680);break;
  }
}
function setSound(on){
  audio.setEnabled(on);$('mute').classList.toggle('off',!on);$('mute').setAttribute('aria-pressed',String(on));save('audio',on?'1':'0');
}
function release(){
  actor?.gel.release();drag.tug=false;keys.clear();stick.x=stick.z=0;stick.id=drag.id=firePointer=null;
  $('knob').style.transform='';$('jump').classList.remove('active');$('fire').classList.remove('active');
  if(world){world.p.charging=false;world.p.charge=0;}
}
function option(name,cb,style='',note=''){
  const b=document.createElement('button');b.className=style;b.textContent=name;
  if(note){const s=document.createElement('small');s.textContent=note;b.append(s);}
  b.onclick=()=>{audio.unlock();audio.play('click');cb();};$('options').append(b);return b;
}
function error(message){$('error').hidden=false;change('error',message);}
function resume(){
  if(busy||!world)return;
  if(world.won){menu('clear');return;}
  page='';$('modal').hidden=true;audio.pause(false);last=performance.now();carry=0;
}
function menu(kind='pause'){
  if(busy||wait)return;
  if(!world)kind='courses';
  page=kind;release();$('modal').hidden=false;$('options').replaceChildren();
  $('help').hidden=kind!=='help';$('error').hidden=true;
  $('close').hidden=kind==='clear'||!world;
  $('close').onclick=()=>kind==='pause'||kind==='courses'&&!world?.won?resume():menu(world.won?'clear':'pause');
  change('eyebrow','PUNI POP!');$('modal').querySelector('section').scrollTop=0;
  audio.pause(true);
  const restart=()=>start(world.map,course);
  if(kind==='clear'){
    change('eyebrow',world.gems===world.total?'PERFECT!':'COURSE CLEAR!');
    change('heading',world.gems===world.total?'ぜんぶ集めた！':'コースクリア！');
    change('caption',world.map.name+'　'+fmt(world.time)+'\n金のしずく '+world.gems+' / '+world.total+'　星コイン '+world.coins+'　ミス '+world.falls);
    if(course>=0&&course+1<courses.length)option('次のコースへ',()=>load(course+1),'primary');
    option('もう一度あそぶ',restart);option('コースを選ぶ',()=>menu('courses'));
  }else if(kind==='courses'){
    change('heading','コースを選ぶ');change('caption','ベストタイムと集めた金のしずく');
    courses.forEach(([id,name],i)=>option(alias(i)+'　'+name,()=>load(i),'course'+(i===course?' primary':''),get('time-'+id)?fmt(+get('time-'+id))+' ・ '+get('best-'+id)+'個':'—'));
    option('自作マップを開く（.gamemap）',()=>$('import').click());
  }else if(kind==='help'){
    change('heading','あそびかた');change('caption','');option('ゲームに戻る',resume,'primary');
  }else{
    change('heading',world.map.name);
    change('caption','金のしずく '+world.gems+' / '+world.total+'　星コイン '+world.coins+'　'+fmt(world.time));
    option('つづける',resume,'primary');option('あそびかた',()=>menu('help'));
    const jelly=option('弾力　'+labels[feel],()=>{
      feel=(feel+1)%3;save('feel',feel);actor.gel.softness=softness[feel];
      jelly.textContent='弾力　'+labels[feel];
    });
    option('チェックポイントに戻る',()=>{world.returnToStart();resume();});
    option('コースの最初から',restart);option('コースを選ぶ',()=>menu('courses'));
  }
}
function start(map,i){
  const next=new World(map,event);
  const s=new T.Scene(),graphics=build(next,s),character=new PlayerArt(s);
  if(scene)dispose(scene);
  scene=s;world=next;course=i;art=graphics;actor=character;actor.reset(softness[feel]);
  renderer.shadowMap.needsUpdate=true;
  release();playingView=0;yaw=0;incline=.475;trackY=world.p.y;dist=7.54;until=0;notice='';
  $('hud').classList.remove('playing');change('number',i<0?'EX':alias(i));change('name',map.name);
  change('needed',map.need);audio.theme(map.theme);
  busy=false;wait=false;resume();render(1/60);$('loading').hidden=true;
}
function failLoad(e){
  busy=false;$('loading').hidden=true;menu('courses');error('読み込めませんでした。'+e.message);
}
async function load(i){
  if(busy)return;
  busy=true;$('loading').hidden=false;
  try{
    const res=await fetch('./maps/'+courses[i][0]+'.gamemap');
    if(!res.ok)throw Error('マップを取得できません。');
    start(await res.json(),i);
  }catch(e){failLoad(e);}
}
$('import').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    if(file.size>2*1024*1024)throw Error('2 MiB 以下のファイルを指定してください。');
    start(JSON.parse(await file.text()),-1);
  }catch(e){failLoad(e);}
  e.target.value='';
};
function recenter(){
  if(!world)return;
  yaw=0;incline=.475;world.p.fx=0;world.p.fz=-1;
}
function canPlay(){return !!world&&!busy&&!page&&!wait&&!world.won;}
function jump(){if(canPlay()){world.jump();$('jump').classList.add('active');}}
function fireDown(){
  if(!canPlay())return;
  if(world.p.charging)return;
  world.charge();if(world.p.charging){$('fire').classList.add('active');audio.play('charge');}
}
function fireUp(){if(canPlay())world.fire();$('fire').classList.remove('active');}
$('pause').onclick=()=>menu();$('stage').onclick=()=>menu('courses');
$('mute').onclick=()=>{setSound(!audio.enabled);audio.unlock();audio.play('click');};
$('center').onclick=recenter;
window.addEventListener('pointerdown',()=>audio.unlock(),true);
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  audio.unlock();
  if(e.code==='Escape'&&!e.repeat){
    if(!page)menu();else if(!$('close').hidden)$('close').click();return;
  }
  if(!canPlay())return;
  if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyC','KeyR'].includes(e.code))e.preventDefault();
  if(e.repeat)return;keys.add(e.code);
  if(e.code==='Space')jump();
  if(e.code==='KeyJ')fireDown();
  if(e.code==='KeyC')recenter();
  if(e.code==='KeyR')world.returnToStart();
});
window.addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(e.code==='Space')$('jump').classList.remove('active');
  if(e.code==='KeyJ')fireUp();
});
window.addEventListener('blur',release);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&canPlay())menu();});
document.addEventListener('contextmenu',e=>e.preventDefault());
function catchPointer(el,e){el.setPointerCapture(e.pointerId);e.preventDefault();}
$('jump').onpointerdown=e=>{catchPointer($('jump'),e);jump();};
$('jump').onlostpointercapture=()=>$('jump').classList.remove('active');
$('fire').onpointerdown=e=>{
  if(firePointer!==null)return;
  catchPointer($('fire'),e);firePointer=e.pointerId;fireDown();
};
$('fire').onpointerup=e=>{if(e.pointerId===firePointer){fireUp();firePointer=null;}};
$('fire').onpointercancel=()=>{firePointer=null;if(world){world.p.charging=false;world.p.charge=0;}$('fire').classList.remove('active');};
function updateStick(e){
  if(stick.id!==e.pointerId)return;
  const rect=$('base').getBoundingClientRect(),r=rect.width*.34;
  const dx=e.clientX-rect.x-rect.width/2,dz=e.clientY-rect.y-rect.height/2;
  const len=Math.hypot(dx,dz),scale=len<r*.095?0:1/Math.max(r,len);
  stick.x=dx*scale;stick.z=dz*scale;
  $('knob').style.transform='translate('+stick.x*r+'px,'+stick.z*r+'px)';
}
$('joystick').onpointerdown=e=>{
  if(stick.id!==null)return;
  stick.id=e.pointerId;catchPointer($('joystick'),e);updateStick(e);
};
$('joystick').onpointermove=updateStick;
$('joystick').onlostpointercapture=e=>{
  if(stick.id===e.pointerId){stick.x=stick.z=0;stick.id=null;$('knob').style.transform='';}
};
$('scene').onpointerdown=e=>{
  if(drag.id!==null)return;catchPointer($('scene'),e);drag.id=e.pointerId;drag.x=e.clientX;drag.y=e.clientY;
  const p=world?.p;
  if(!canPlay()||Math.hypot(p.vx,p.vz)>.55||p.charging)return;
  // Project the actual character center. Only touches on the idle gel
  // grab it, leaving the rest of the canvas available to orbit the camera.
  const pt=new T.Vector3(p.x,p.y+.54,p.z);
  const radius=innerHeight*camera.projectionMatrix.elements[5]*.39/pt.distanceTo(camera.position);
  pt.project(camera);
  const x=(e.clientX-(pt.x+1)*innerWidth*.5)/radius;
  const y=(e.clientY-(1-pt.y)*innerHeight*.5)/radius;
  if(x*x+y*y<1){
    drag.tug=true;drag.radius=radius;
    actor.gel.poke(x*Math.cos(yaw)+.45*Math.sin(yaw),-x*Math.sin(yaw)+.45*Math.cos(yaw));
    audio.play('land');
  }
};
$('scene').onpointermove=e=>{
  if(e.pointerId!==drag.id||!canPlay())return;
  if(drag.tug){
    const x=(e.clientX-drag.x)/drag.radius;
    actor.gel.tug(x*Math.cos(yaw),-x*Math.sin(yaw),(drag.y-e.clientY)/drag.radius);
    return;
  }
  yaw-=(e.clientX-drag.x)*.006;incline=clamp(incline+(e.clientY-drag.y)*.004,.08,1.19);
  drag.x=e.clientX;drag.y=e.clientY;
  if(!stick.x&&!stick.z){world.p.fx=-Math.sin(yaw);world.p.fz=-Math.cos(yaw);}
};
$('scene').onlostpointercapture=()=>{
  if(drag.tug){actor.gel.release();audio.play('splash');}
  drag.id=null;drag.tug=false;
};
function viewport(){
  const w=innerWidth,h=Math.max(1,innerHeight);
  camera.aspect=w/h;camera.fov=w<h?64:54;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(1560000/(w*h))));renderer.setSize(w,h,false);
}
const eye=new T.Vector3(),focus=new T.Vector3(),tmp=new T.Vector3();
function cameraFrame(p,delta){
  const c=Math.cos(yaw),s=Math.sin(yaw),portrait=camera.aspect<.86;
  const depth=portrait?8.18:7.54;
  trackY+=(p.y-trackY)*(1-Math.exp(-delta*(p.surface?15:6)));
  trackY=clamp(trackY,p.y-1.4,p.y+1.4);
  // Ease from the wide opening view into a better angle for judging gaps.
  playingView+=((world.running?1:0)-playingView)*(1-Math.exp(-delta*3.7));
  const pitch=Math.min(1.33,incline+(portrait?.078:0)+playingView*.13);
  const height=trackY+.76;
  // Shorten the camera boom before it passes through a solid.
  let limit=depth;
  for(let j=.64;j<=depth;j+=.22){
    const r=j*Math.cos(pitch);tmp.set(p.x+r*s,height+j*Math.sin(pitch),p.z+r*c);
    if(world.blocks.some(b=>b.alive&&Math.abs(tmp.x-b.x)<b.w/2+.12&&Math.abs(tmp.z-b.z)<b.d/2+.12&&tmp.y<top(b,tmp)+.14&&tmp.y>b.y-b.h-.12)){
      limit=Math.max(1.19,j-.26);break;
    }
  }
  dist=limit<dist?limit:dist+(limit-dist)*(1-Math.exp(-delta*7));
  const r=dist*Math.cos(pitch),lead=dist*.23;
  eye.set(p.x+s*r,height+dist*Math.sin(pitch),p.z+c*r);
  focus.set(p.x-s*lead,height+dist*((portrait?.085:.153)-playingView*(portrait?.065:.112)),p.z-c*lead);
  camera.position.copy(eye);camera.lookAt(focus);art.skyMesh.position.copy(eye);
}
function render(delta){
  const p=world.p;
  cameraFrame(p,delta);actor.update(world,t,delta,yaw,camera);art.update(t);
  renderer.render(scene,camera);
  change('count',world.gems);change('money',world.coins);
  const meter=$('mass').firstElementChild;
  meter.style.width=(100*(p.charging?p.charge:p.mass))+'%';meter.style.background=p.charging?'#ffe943':'#52faff';
  $('hud').classList.toggle('playing',world.running);
  const lesson=course===0&&world.running&&world.time<2.1?'島の端でジャンプ！ しずく３つで金のリングへ':'';
  const hint=until>t?notice:world.sign||lesson;
  $('hint').hidden=!hint;if(hint)change('hint',hint);
}
function frame(now){
  const delta=clamp((now-last)/1000,0,.1);last=now;
  if(world&&!page&&!busy){
    t+=delta;carry+=delta;
    const held=(...k)=>Number(k.some(a=>keys.has(a)));
    while(carry>=dt){
      const turn=held('KeyQ')-held('KeyE');yaw+=turn*dt*2.6;
      const x=stick.x+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),z=stick.z+held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
      const c=Math.cos(yaw),s=Math.sin(yaw);
      if(turn&&!x&&!z){world.p.fx=-s;world.p.fz=-c;}
      world.step(dt,x*c+z*s,z*c-x*s);actor.gel.step(dt,world.p);carry-=dt;
      if((keys.has('KeyJ')||firePointer!==null)&&!world.p.charging&&world.p.cool<=0&&world.p.mass>=.22)fireDown();
    }
    render(delta);
  }
  requestAnimationFrame(frame);
}
try{
  const canvas=$('scene');
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
  if(context){
    renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false});
  }else{
    const {SoftwareRenderer}=await import('./software.js');
    renderer=new SoftwareRenderer(canvas);
  }
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  viewport();window.addEventListener('resize',viewport);setSound(get('audio')!=='0');
  const params=new URLSearchParams(location.search);
  if(params.has('preview')){
    const raw=get('preview');if(!raw)throw Error('エディタからテストプレイを選んでください。');
    start(JSON.parse(raw),-1);
  }else await load(clamp((parseInt(params.get('course'),10)||1)-1,0,3));
}catch(e){
  if(!renderer){$('loading').textContent='このブラウザではゲームを描画できません。';$('loading').style.font='bold 18px sans-serif';}
  else failLoad(e);
  console.error(e);
}
requestAnimationFrame(frame);
