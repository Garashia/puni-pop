import * as T from './three.module.min.js';
import {World,clamp,top,MIN_SHOT} from './physics.js?v=5';
import {build,dispose} from './art.js?v=5';
import {Celebration} from './celebration.js?v=5';
import {PlayerArt} from './player.js?v=5';
import {feedback,resetCues,shakeCamera,drawCues} from './feedback.js?v=5';
import {Sound} from './audio.js?v=5';
import {Realm} from './realm/sim.js?v=5';
import {RealmView} from './realm/view.js?v=5';
import {Rig} from './realm/rig.js?v=5';
import {Talk,questLine,dropList} from './realm/talk.js?v=5';

const $=id=>document.getElementById(id);
// Large worlds are built by code. Small box maps come from .gamemap files.
const courses=[
  ['breeze','そよかぜ王国','まるごと探検できる 空の島'],['soda','ソーダ大雪山','山頂から すべりおりる 雪の国'],
  ['dash','夕焼けハイウェイ','レールとループを 駆けぬける'],['cosmos','星くずギャラクシー','重力のちがう 星から星へ']
];
const get=k=>{try{return localStorage.getItem('puni-'+k);}catch{return null;}};
const save=(k,v)=>{try{localStorage.setItem('puni-'+k,v);}catch{}};
const audio=new Sound();
const softness=[.65,1,1.28],labels=['もちっ','ぷるん','ぷるっぷる'];
let feel=['0','1','2'].includes(get('feel'))?+get('feel'):2;
let rig=null,talk=null,run=null;const lands=new Map();
let world,art,actor,scene,renderer,course=0,page='',busy=false,t=1,carry=0,last=0,notice='',until=0;
let playingView=0,finale=null,demoReady=false;
let yaw=0,incline=.475,dist=7.54,trackY=0,wait=false,firePointer=null;
let camera=new T.PerspectiveCamera(55,1,.055,200);
const keys=new Set(),stick={x:0,z:0,id:null},drag={id:null};
const dt=1/120;
const finger={x:0,y:0},labelsByType={enemy:'敵',switch:'赤い的',crate:'木箱'};
let lockView=0;
const alias=i=>String(i+1).padStart(2,'0');
const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')+'.'+String(Math.floor(n*100)%100).padStart(2,'0');
function toast(msg,secs=2){notice=msg;until=t+secs;}
function change(id,str){const s=String(str);if($(id).textContent!==s)$(id).textContent=s;}
function keep(){if(world?.realm&&course>=0&&!world.won&&(world.gems||world.coins))save('run-'+courses[course][0],JSON.stringify(world.snapshot()));}
function event(name,o){
  if(!world)return;
  audio.play(name,o.combo);
  feedback(name,o,world,actor,audio,t);
  switch(name){
    case 'note':toast(o.text,2.4);break;
    case 'piece':actor.burst(o,'#ff6a86',12);toast(o.label+' '+o.n+' / '+o.total,1.6);break;
    case 'reveal':release();until=0;break;
    case 'talk':release();until=0;talk.open(o);break;
    case 'page':talk.page();break;
    case 'hush':talk.close();break;
    case 'notice':actor.wave({x:o.x,y:o.y+1.4,z:o.z},'#ff5a6b',.8,0,true);break;
    case 'ping':actor.burst({x:o.x,y:o.y+1,z:o.z},'#5dffb0',14);break;
    case 'slam':actor.burst(o,'#ffd98a',16,1.5);break;
    case 'dizzy':toast('目をまわした！ いまだ！',1.6);break;
    case 'clank':toast('目をまわすまで 待とう！',1.4);break;
    case 'kingwake':toast((o.name||'キングぷんぷん')+' が あらわれた！',1.6);break;
    case 'kingdown':actor.burst(o,'#ffe14a',34,2.2);actor.burst(o,'#ff7bd0',28,1.8);break;
    case 'rail':case 'arrive':actor.burst(o,'#fff3a0',12);break;
    case 'grind':actor.burst(o,'#ffd84a',2,.8);break;
    case 'launch':actor.burst(o,'#fff3a0',22,1.4);break;
    case 'dive':actor.burst(o,'#bdf3ff',16,1.1);break;
    case 'ouch':actor.gel.impact();actor.burst(o,'#57deff',14,1.1);break;
    case 'count':toast(o.n>0?String(o.n):'スタート！',.9);break;
    case 'hurt':release();until=0;break;
    case 'low':toast('体が小さいよ！ ＋の池か青いかけらで回復',1.6);break;
    case 'jump':if(o.combo>1)toast(o.combo===2?'２段ジャンプ！':'３段ジャンプ！',.8);actor.burst(o,'#efffff',6,.72);break;
    case 'land':actor.burst(o,'#cafff3',5,.56);break;
    case 'gem':
      if(world.realm){toast('しずく「'+o.name+'」'+(world.gems===world.map.need?' ── ゴールが開いた！':''),3);actor.burst(o,'#ffec46',30,1.6);keep();break;}
      toast(world.gems===world.map.need?'ゴールが開いた！ 金のリングへ':world.gems===world.total?'金のしずく コンプリート！':'金のしずくをゲット！');
      actor.burst(o,'#ffec46',23,1.38);break;
    case 'soak':actor.burst(o,'#7bffec',9,.86);if(o.mass<1)toast('溜めスライム池で回復中！',1.25);break;
    case 'full':actor.burst(o,'#94ffbb',19,1.13);toast('ぷるぷる満タン！',1.2);break;
    case 'absorb':actor.burst(o,'#63f6ff',14);toast('かけらを回収！ ＋'+Math.round(o.gain*100)+'%',1.2);break;
    case 'coin':actor.burst(o,'#ffcf2e',7);break;
    case 'bounce':audio.play('land');actor.burst(o,'#abfbff',7,.7);break;
    case 'splash':case 'shoot':actor.burst(o,'#30dbff',9);break;
    case 'burst':actor.burst(o,'#ff9666',15);break;
    case 'return':lockView=0;actor.reset(softness[feel]);if(rig){rig.set=false;rig.s=null;rig.behind();break;}yaw=0;incline=.475;trackY=o.y;toast('復帰地点に戻ったよ',1.25);break;
    case 'warp':trackY=o.y;if(rig)rig.set=false;actor.burst(o,'#c490ff',19);toast('雲のうらがえし！');break;
    case 'save':keep();actor.burst(o,'#66ff9b',13);toast('チェックポイント！');break;
    case 'open':toast(world.realm?'カチッ！ どこかの扉が ひらいた！':'スイッチ ON！ 扉が開いたよ');break;
    case 'spring':case 'boost':actor.burst(o,'#fff690',14);break;
    case 'through':actor.burst(o,'#fff3a0',12,.86);break;
    case 'victoryLand':
      actor.wave(o,'#ffe544',1.58);actor.burst(o,'#9afff4',16,.86);break;
    case 'pose':actor.wave(o,'#fffdd7',1.08,.2);break;
    case 'win':
      release();resetCues();until=0;
      $('hud').hidden=true;
      if(rig){camera.up.set(0,1,0);camera.fov=camera.aspect<1?64:54;camera.updateProjectionMatrix();camera.userData.far=0;run=world.snapshot();save('run-'+courses[course][0],'');}
      finale=new Celebration(scene,camera,actor,world.finish);
      if(course>=0){
        const id=courses[course][0];
        save('time2-'+id,Math.min(world.time,Number(get('time2-'+id))||Infinity));
        save('best2-'+id,Math.max(world.gems,+get('best2-'+id)));
        const mark=world.rankMark=rank();if(mark)save('rank2-'+id,['C','B','A','S'][Math.max('CBAS'.indexOf(mark),'CBAS'.indexOf(get('rank2-'+id)||'C'))]);
      }
      wait=true;break;
  }
}
// S to C, from the time, drops, coins and misses of a run.
function rank(){
  const r=world.land?.rank;if(!r)return '';
  const points=Math.max(0,1-Math.max(0,world.time-r.time)/r.time)*50+30*world.gems/world.total+Math.min(20,20*world.coins/r.coins)-world.falls*4;
  return points>=84?'S':points>=68?'A':points>=48?'B':'C';
}
function setSound(on){
  audio.setEnabled(on);$('mute').classList.toggle('off',!on);$('mute').setAttribute('aria-pressed',String(on));save('audio',on?'1':'0');
}
function release(){
  actor?.gel.release();drag.tug=false;keys.clear();stick.x=stick.z=0;stick.id=drag.id=firePointer=null;
  $('knob').style.transform='';$('jump').classList.remove('active');$('fire').classList.remove('active');
  if(world){world.p.charging=false;world.p.charge=0;world.manual=null;}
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
  $('modal').classList.toggle('results',kind==='clear');
  page=kind;release();$('modal').hidden=false;$('options').replaceChildren();
  $('help').hidden=kind!=='help';$('error').hidden=true;
  $('close').hidden=kind==='clear'||!world;
  $('close').onclick=()=>kind==='pause'||kind==='courses'&&!world?.won?resume():menu(world.won?'clear':'pause');
  change('eyebrow','PUNI POP!');$('modal').querySelector('section').scrollTop=0;
  audio.pause(true);
  const restart=()=>{if(world.realm){save('run-'+courses[course][0],'');startRealm(world.land,course);}else start(world.map,course);};
  if(kind==='clear'){
    const perfect=world.total>0&&world.gems===world.total;
    change('eyebrow',world.rankMark?'RANK '+world.rankMark:perfect?'PERFECT!':'COURSE CLEAR!');
    change('heading',perfect?'ぜんぶ集めた！':'コースクリア！');
    change('caption',world.map.name+'　'+fmt(world.time)+'\n金のしずく '+world.gems+' / '+world.total+'　星コイン '+world.coins+'　ミス '+world.falls);
    if(course===-3){
      change('heading','ゴール！');change('caption','ゴール演出のデモ');
      option('もう一度見る',()=>{restart();runDemo();},'primary');
      option('本編であそぶ',()=>load(0));option('コースを選ぶ',()=>menu('courses'));
      return;
    }
    if(world.realm&&!perfect&&!world.land.rank)option('のこりのしずくを集める',()=>startRealm(world.land,course,run),'primary');
    if(course>=0&&course+1<courses.length)option('次のコースへ',()=>load(course+1),'primary');
    option('もう一度あそぶ',restart);option('コースを選ぶ',()=>menu('courses'));
  }else if(kind==='courses'){
    change('heading','コースを選ぶ');change('caption','ベストタイムと集めた金のしずく');
    courses.forEach(([id,name,about],i)=>{
      let part='';try{part=JSON.parse(get('run-'+id)||'null');}catch{}
      const b=option(alias(i)+'　'+name,()=>load(i),'course world '+id+(i===course?' primary':''),part?.drops?.length?'ぼうけん中 ・ しずく '+part.drops.length+'個':get('time2-'+id)?(get('rank2-'+id)?'ランク '+get('rank2-'+id)+' ・ ':'')+fmt(+get('time2-'+id))+' ・ '+get('best2-'+id)+'個':about);
      b.dataset.world=id;
    });
    option('EX　ぷにっと道場',()=>load(-2),'course'+(course===-2?' primary':''),'練習');
    option('自作マップを開く（.gamemap）',()=>$('import').click());
  }else if(kind==='drops'){
    change('heading','しずくリスト');change('caption',world.map.name+'　'+world.gems+' / '+world.total+'\n名前をタップすると 矢印で 案内するよ');
    option('つづける',resume,'primary');
    dropList(world,(o,b)=>{world.track=world.track===o.id?null:o.id;resume();if(world.track)toast('「'+o.name+'」へ 案内するよ',2);},$('options'));
  }else if(kind==='help'){
    change('heading','あそびかた');change('caption','');option('ゲームに戻る',resume,'primary');
  }else{
    change('heading',world.map.name);
    change('caption','金のしずく '+world.gems+' / '+world.total+'　星コイン '+world.coins+'　'+fmt(world.time));
    option('つづける',resume,'primary');if(world.realm)option('しずくリスト',()=>menu('drops'));option('あそびかた',()=>menu('help'));
    const jelly=option('弾力　'+labels[feel],()=>{
      feel=(feel+1)%3;save('feel',feel);actor.gel.softness=softness[feel];
      jelly.textContent='弾力　'+labels[feel];
    });
    option('チェックポイントに戻る',()=>{world.returnToStart();resume();});
    option('コースの最初から',restart);option('コースを選ぶ',()=>menu('courses'));
  }
}
function startRealm(land,i,saved=null){
  const boot=(name,o)=>{if(world===next)event(name,o);},next=new Realm(land,boot,saved);
  finale=null;camera.clearViewOffset();$('victory').setAttribute('hidden','');$('watch').hidden=true;demoReady=false;
  const s=new T.Scene();
  world=next;course=i;rig=new Rig(next,camera);
  const view=new RealmView(next,s);
  actor=new PlayerArt(s);if(scene)dispose(scene);scene=s;art=view;actor.reset(softness[feel]);
  release();resetCues();talk.close();yaw=rig.yaw;until=0;notice='';lockView=playingView=0;
  if(saved||reducedMotion.matches)rig.intro=null;
  $('hud').classList.remove('playing');change('number',alias(i));change('name',land.info.name);change('needed',land.info.need);
  $('titleCard').hidden=!rig.intro;change('titleName',land.info.name);change('titleEn',land.info.en);$('hud').hidden=!!rig.intro;
  audio.theme(land.music||land.info.theme);busy=false;wait=false;resume();render(1/60);$('loading').hidden=true;
  if(saved?.drops?.length)toast('つづきから！ しずく '+next.gems+'個',2.4);
}
function endTour(){if(rig)rig.intro=null;$('titleCard').hidden=true;$('hud').hidden=false;}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function start(map,i){
  const next=new World(map,event);
  rig=null;talk?.close();$('titleCard').hidden=true;camera.up.set(0,1,0);camera.near=.055;camera.far=200;camera.userData.far=0;viewport();
  finale=null;camera.clearViewOffset();
  $('victory').setAttribute('hidden','');$('hud').hidden=i===-3;
  demoReady=i===-3;$('watch').hidden=!demoReady;
  const s=new T.Scene(),graphics=build(next,s),character=new PlayerArt(s);
  if(scene)dispose(scene);
  scene=s;world=next;course=i;art=graphics;actor=character;actor.reset(softness[feel]);
  renderer.shadowMap.needsUpdate=true;
  release();resetCues();playingView=lockView=0;yaw=0;incline=.475;trackY=world.p.y;dist=7.54;until=0;notice='';
  $('hud').classList.remove('playing');change('number',i<0?'EX':alias(i));change('name',map.name);
  change('needed',map.need);audio.theme(map.theme);
  busy=false;wait=false;resume();render(1/60);$('loading').hidden=true;
}
function failLoad(e){
  busy=false;$('loading').hidden=true;menu('courses');error('読み込めませんでした。'+e.message);
}
async function load(i){
  if(busy)return;
  keep();busy=true;$('loading').hidden=false;
  try{
    if(i>=0){
      const id=courses[i][0];
      // Give the browser a frame to show the loading screen.
      await new Promise(r=>setTimeout(r,30));
      let land=lands.get(id);
      if(!land){
        land=(await import('./worlds/'+id+'.js?v=5')).build();
        // Large meshes are heavy on phones, so only the latest world stays.
        lands.clear();lands.set(id,land);
      }
      let saved=null;try{saved=JSON.parse(get('run-'+id)||'null');}catch{}
      startRealm(land,i,saved?.drops?saved:null);return;
    }
    const id=i===-3?'breeze':'practice';
    const res=await fetch('./maps/'+id+'.gamemap?v=5');
    if(!res.ok)throw Error('マップを取得できません。');
    const map=await res.json();
    if(i===-3){
      // Fly through the actual first island finish. This short approach
      // only exists in memory and cannot write any course record.
      map.name='ゴール演出';map.spawn=[0,1.99,-21.5];map.need=1;
      map.objects=map.objects.filter(o=>o.type!=='gem'&&o.type!=='coin');
      map.objects.push({type:'gem',id:'last-gem',x:0,y:3.25,z:-25});
    }
    start(map,i);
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
  if(!canPlay())return;
  if(rig){world.unlock();world.manual=null;rig.behind();return;}
  world.unlock();world.manual=null;yaw=0;incline=.475;world.p.fx=0;world.p.fz=-1;
}
function runDemo(){
  if(!demoReady||busy||page)return;
  audio.unlock();demoReady=false;$('watch').hidden=true;
}
$('watch').onclick=runDemo;
function canPlay(){return course!==-3&&!!world&&!busy&&!page&&!wait&&!world.won&&!world.hurt&&!world.dialog&&!rig?.intro;}
function jump(){if(canPlay()){world.jump();$('jump').classList.add('active');}}
function fireDown(){
  if(!canPlay())return;
  if(world.p.charging)return;
  if(world.p.mass<MIN_SHOT){event('empty',world.p);toast('体が小さいよ！ ＋の池か青いかけらで回復',1.6);return;}
  if(world.charge()){$('fire').classList.add('active');audio.play('charge');}
}
function fireUp(){if(canPlay())world.fire();$('fire').classList.remove('active');}
function lock(o=null,cycle=false){
  if(!canPlay())return;
  if(!cycle&&world.locked&&(!o||world.locked===o)){
    world.unlock();audio.play('click');return;
  }
  const ok=cycle?world.cycleLock():world.lockOn(o,-Math.sin(yaw),-Math.cos(yaw));
  if(!ok){
    event('deny',world.p);toast(cycle?'ほかに狙える相手がいないよ':'的・敵・木箱の方を向いて近づこう',1.4);return;
  }
  audio.play('lock');incline=.475;if(rig)rig.pitch=.34;
}
function projectedTarget(o){
  const a=world.sight(o);if(!a)return null;
  const v=a.pt?new T.Vector3(...a.pt):new T.Vector3(o.x,a.y,o.z);
  const radius=innerHeight*camera.projectionMatrix.elements[5]*.45/v.distanceTo(camera.position);
  v.project(camera);
  if(Math.abs(v.z)>1||Math.abs(v.x)>1||Math.abs(v.y)>1)return null;
  return {x:(1+v.x)*innerWidth/2,y:(1-v.y)*innerHeight/2,radius};
}
function focusHUD(){
  const o=world.locked,mark=$('focusMark'),pt=o&&projectedTarget(o);
  mark.hidden=!pt;
  if(pt){
    mark.style.left=pt.x+'px';mark.style.top=pt.y+'px';
    mark.style.width=clamp(pt.radius*2,40,Math.min(105,innerHeight*.19))+'px';
  }
  if($('cycle').hidden===!!o){
    change('lockLabel',o?'解除':'注目');
    $('cycle').hidden=!o;$('lock').setAttribute('aria-pressed',String(!!o));
  }
  const label=o?labelsByType[o.type]+'に注目中':'注目する相手を選ぶ';
  if($('lock').title!==label)$('lock').title=label;
}
$('lock').onclick=()=>lock();
$('cycle').onclick=()=>lock(null,true);
$('pause').onclick=()=>menu();$('stage').onclick=()=>menu('courses');
$('mute').onclick=()=>{setSound(!audio.enabled);audio.unlock();audio.play('click');};
$('center').onclick=recenter;
window.addEventListener('pointerdown',()=>audio.unlock(),true);
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  audio.unlock();
  if(course===-3&&!page){
    if(['Space','Enter'].includes(e.code)){e.preventDefault();if(!e.repeat)runDemo();}
    return;
  }
  if(e.code==='Escape'&&!e.repeat){
    if(!page)menu();else if(!$('close').hidden)$('close').click();return;
  }
  if(rig?.intro&&!page){e.preventDefault();endTour();return;}
  if(world?.dialog&&!page){e.preventDefault();if(!e.repeat)talk.key(e.code);return;}
  if(!canPlay())return;
  if(['KeyF','Enter'].includes(e.code)&&world.near){e.preventDefault();world.talk();return;}
  if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyC','KeyR'].includes(e.code))e.preventDefault();
  if(e.repeat)return;keys.add(e.code);
  if(e.code==='Space')jump();
  if(e.code==='KeyJ')fireDown();
  if(e.code==='KeyL')lock();
  if(e.code==='KeyK')lock(null,true);
  if(e.code==='KeyC')recenter();
  if(e.code==='KeyR')world.returnToStart();
});
window.addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(e.code==='Space')$('jump').classList.remove('active');
  if(e.code==='KeyJ')fireUp();
});
window.addEventListener('blur',release);
document.addEventListener('visibilitychange',()=>{if(document.hidden){keep();if(canPlay())menu();}});
window.addEventListener('pagehide',keep);
$('titleCard').onpointerdown=e=>{e.preventDefault();endTour();};
$('speak').onpointerdown=e=>{e.preventDefault();if(canPlay()&&world.near)world.talk();};
document.addEventListener('contextmenu',e=>e.preventDefault());
function catchPointer(el,e){el.setPointerCapture(e.pointerId);e.preventDefault();}
$('jump').onpointerdown=e=>{catchPointer($('jump'),e);jump();};
$('jump').onlostpointercapture=()=>$('jump').classList.remove('active');
$('fire').onpointerdown=e=>{
  if(firePointer!==null||!canPlay())return;
  catchPointer($('fire'),e);firePointer=e.pointerId;finger.x=e.clientX;finger.y=e.clientY;fireDown();
};
$('fire').onpointermove=e=>{
  if(e.pointerId!==firePointer||!canPlay()||world.locked||!world.p.charging)return;
  const dx=e.clientX-finger.x,dy=e.clientY-finger.y;
  if(Math.hypot(dx,dy)<11){world.manual=null;return;}
  const a=yaw-clamp(dx*.006,-1.25,1.25);
  world.manual={x:-Math.sin(a),z:-Math.cos(a),slope:clamp(.05-dy*.006,-.72,.94)};
  world.faceTarget();
};
$('fire').onpointerup=e=>{if(e.pointerId===firePointer){fireUp();firePointer=null;}};
$('fire').onpointercancel=()=>{firePointer=null;if(world){world.p.charging=false;world.p.charge=0;world.manual=null;}$('fire').classList.remove('active');};
function updateStick(e){
  if(stick.id!==e.pointerId)return;
  const rect=$('base').getBoundingClientRect(),r=rect.width*.34;
  const dx=e.clientX-rect.x-rect.width/2,dz=e.clientY-rect.y-rect.height/2;
  const len=Math.hypot(dx,dz),scale=len<r*.095?0:1/Math.max(r,len);
  stick.x=dx*scale;stick.z=dz*scale;
  $('knob').style.transform='translate('+stick.x*r+'px,'+stick.z*r+'px)';
}
$('joystick').onpointerdown=e=>{
  if(stick.id!==null||!canPlay())return;
  stick.id=e.pointerId;catchPointer($('joystick'),e);updateStick(e);
};
$('joystick').onpointermove=updateStick;
$('joystick').onlostpointercapture=e=>{
  if(stick.id===e.pointerId){stick.x=stick.z=0;stick.id=null;$('knob').style.transform='';}
};
$('scene').onpointerdown=e=>{
  if(drag.id!==null||!canPlay())return;catchPointer($('scene'),e);drag.id=e.pointerId;drag.x=e.clientX;drag.y=e.clientY;
  drag.moved=false;
  const p=world?.p;
  if(!canPlay()||Math.hypot(p.vx,p.vz)>.55||p.charging)return;
  // Project the actual character center. Only touches on the idle gel
  // grab it, leaving the rest of the canvas available to orbit the camera.
  const pt=p.U?new T.Vector3(p.x+p.U[0]*.54,p.y+p.U[1]*.54,p.z+p.U[2]*.54):new T.Vector3(p.x,p.y+.54,p.z);
  const radius=innerHeight*camera.projectionMatrix.elements[5]*.39*Math.cbrt(p.mass)/pt.distanceTo(camera.position);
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
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
  drag.moved=true;world.unlock();
  if(rig){rig.drag(e.clientX-drag.x,e.clientY-drag.y);yaw=rig.yaw;}
  else{yaw-=(e.clientX-drag.x)*.006;incline=clamp(incline+(e.clientY-drag.y)*.004,.08,1.19);}
  drag.x=e.clientX;drag.y=e.clientY;
  if(!rig&&!stick.x&&!stick.z){world.p.fx=-Math.sin(yaw);world.p.fz=-Math.cos(yaw);}
};
$('scene').onpointerup=e=>{
  if(e.pointerId!==drag.id||!canPlay()||drag.tug||drag.moved)return;
  let best=Infinity,target=null;
  for(const o of world.targets){
    const pt=projectedTarget(o);if(!pt)continue;
    const d=Math.hypot(e.clientX-pt.x,e.clientY-pt.y);
    if(d<Math.max(24,pt.radius)&&d<best){target=o;best=d;}
  }
  if(target){lock(target);return;}
  if(world.near){
    const o=world.near,u=o.up,pt=new T.Vector3(o.x+u[0],o.y+u[1],o.z+u[2]).project(camera);
    if(Math.hypot(e.clientX-(pt.x+1)*innerWidth/2,e.clientY-(1-pt.y)*innerHeight/2)<90)world.talk();
  }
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
  if(world.hurt){
    // Hold the impact site in view instead of chasing the knockback arc.
    const a=world.hurt;
    p={x:a.x+(p.x-a.x)*.35,z:a.z+(p.z-a.z)*.35,y:a.y,surface:null};
  }
  const c=Math.cos(yaw),s=Math.sin(yaw),portrait=camera.aspect<.86;
  const depth=portrait?8.18:7.54;
  trackY+=(p.y-trackY)*(1-Math.exp(-delta*(p.surface?15:6)));
  trackY=clamp(trackY,p.y-1.4,p.y+1.4);
  // Ease from the wide opening view into a better angle for judging gaps.
  playingView+=((world.running?1:0)-playingView)*(1-Math.exp(-delta*3.7));
  const aim=world.locked&&world.sight(world.locked);
  const tilt=aim?clamp(Math.atan2(aim.dy,aim.d+2)*.83,-.25,.55):0;
  lockView+=((aim?playingView*.13+.055+tilt:0)-lockView)*(1-Math.exp(-delta*9));
  const pitch=clamp(incline+(portrait?.078:0)+playingView*.13-lockView,.045,1.33);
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
  camera.position.copy(eye);camera.lookAt(focus);shakeCamera(camera,t);art.skyMesh.position.copy(eye);
}
function render(delta){
  const p=world.p;
  if(finale){
    finale.camera(camera);art.skyMesh.position.copy(camera.position);
  }else if(rig){if(!rig.tour(delta)){if(!$('titleCard').hidden)endTour();rig.frame(delta);shakeCamera(camera,t);}}
  else cameraFrame(p,delta);
  actor.update(world,t,delta,yaw,camera);finale?.pose(actor);
  if(rig){camera.updateMatrixWorld();art.update(t,delta,camera,renderer.shadowMap);talk.tick(delta);}else art.update(t);
  renderer.render(scene,camera);
  if(finale)return;
  focusHUD();drawCues(camera,world,t);
  const low=p.mass<MIN_SHOT;
  const pct=(low?Math.floor(p.mass*100):Math.round(p.mass*100))+'%';
  change('bodyPct',pct);
  $('bodyMeter').querySelector('i').style.width=pct;
  $('bodyMeter').classList.toggle('soaking',!!p.pool);
  $('bodyMeter').classList.toggle('low',low);
  $('fire').classList.toggle('empty',low);
  change('count',world.gems);change('money',world.coins);
  const meter=$('mass').firstElementChild;
  meter.style.width=(100*(p.charging?p.charge:p.mass))+'%';meter.style.background=p.charging?'#ffe943':'#52faff';
  $('hud').classList.toggle('playing',world.running||!!world.locked);
  $('speak').hidden=!(rig&&world.near&&!world.dialog&&!world.hurt);
  if(rig&&world.near)change('speakLabel',world.near.type==='npc'?'はなす':'よむ');
  const quest=rig?questLine(world):'';$('quest').hidden=!quest;if(quest)change('quest',quest);
  if(rig)$('hud').classList.toggle('chatting',!!world.dialog||!!world.reveal);
  const lesson=!rig&&course===0&&!p.charging&&!world.locked&&world.running&&world.time<2.1?'島の端でジャンプ！ しずく３つで金のリングへ':'';
  const hint=world.hurt?'':until>t?notice:low&&!p.pool?'＋の池か青いかけらで回復':world.sign||lesson;
  $('hint').hidden=!hint;if(hint)change('hint',hint);
}
function frame(now){
  const delta=clamp((now-last)/1000,0,.1);last=now;
  if(world&&!page&&!busy){
    t+=delta;carry+=delta;
    if(rig?.intro)carry=0;
    const held=(...k)=>Number(k.some(a=>keys.has(a)));
    while(carry>=dt){
      const turn=held('KeyQ')-held('KeyE');
      if(turn){world.unlock();if(rig)rig.turn(turn*dt*2.6);else yaw+=turn*dt*2.6;}
      if(rig){if(!world.dialog)rig.steer(dt);yaw=rig.yaw;}
      else if(world.locked){
        const p=world.p,o=world.locked;
        const diff=Math.atan2(p.x-o.x,p.z-o.z)-yaw;
        yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*11));
      }
      const x=stick.x+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),z=stick.z+held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
      const c=Math.cos(yaw),s=Math.sin(yaw);
      if(turn&&!rig&&!x&&!z){world.p.fx=-s;world.p.fz=-c;}
      if(course===-3)world.step(dt,0,demoReady?0:-1);
      else world.step(dt,x*c+z*s,z*c-x*s);
      actor.gel.step(dt,world.finish?.hero||world.p);carry-=dt;
      if((keys.has('KeyJ')||firePointer!==null)&&!world.p.charging&&world.p.cool<=0&&world.p.mass>=MIN_SHOT)fireDown();
    }
    render(delta);
    if(wait&&world.finish?.done){wait=false;menu('clear');}
  }
  requestAnimationFrame(frame);
}
try{
  const canvas=$('scene');
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
  if(context){
    renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false});
  }else{
    const {SoftwareRenderer}=await import('./software.js?v=5');
    renderer=new SoftwareRenderer(canvas);
  }
  talk=new Talk($('talk'),()=>world,audio);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  viewport();window.addEventListener('resize',()=>{
    viewport();if(finale&&page)render(0);
  });setSound(get('audio')!=='0');
  const params=new URLSearchParams(location.search);
  if(params.has('preview')){
    const raw=get('preview');if(!raw)throw Error('エディタからテストプレイを選んでください。');
    start(JSON.parse(raw),-1);
  }else if(params.get('demo')==='finish')await load(-3);
  else if(params.has('practice'))await load(-2);
  else await load(clamp((parseInt(params.get('course'),10)||1)-1,0,3));
}catch(e){
  if(!renderer){$('loading').textContent='このブラウザではゲームを描画できません。';$('loading').style.font='bold 18px sans-serif';}
  else failLoad(e);
  console.error(e);
}
requestAnimationFrame(frame);
// Test hook for automated screenshots. Only present with ?debug=1.
if(new URLSearchParams(location.search).has('debug'))window.puni={
  get ready(){return !!world&&!busy;},get world(){return world;},get rig(){return rig;},get renderer(){return renderer;},menu,resume,
  look(s){
    page='debug';$('modal').hidden=true;$('loading').hidden=true;
    const stats=()=>({calls:renderer.info.render.calls,tris:renderer.info.render.triangles});
    if(s.startsWith('eye:')){
      const [,e,l]=s.split(':').map(a=>a.split(',').map(Number));$('titleCard').hidden=true;$('hud').hidden=true;
      camera.up.set(0,1,0);camera.near=.2;camera.far=1100;camera.fov=56;camera.updateProjectionMatrix();camera.position.set(...e);camera.lookAt(...l);camera.updateMatrixWorld();
      const q=world.p,o=[q.x,q.y,q.z];[q.x,q.y,q.z]=l;t+=.1;for(let i=0;i<7;i++)art.update(t,.02,camera,renderer.shadowMap);renderer.render(scene,camera);[q.x,q.y,q.z]=o;return stats();
    }
    endTour();const [x,y,z,a,b]=s.split(',').map(Number),r=world;
    r.spawn({p:[x,y,z],up:r.fieldAt(x,y,z)||[0,1,0],yaw:a||0},0);r.safe=r.save;rig.set=false;rig.yaw=a||0;rig.pitch=b??.36;rig.boom=9;
    for(let i=0;i<700&&(i<30||!r.p.surface);i++)r.step(dt);
    for(let i=0;i<14;i++){t+=.03;render(.05);}
    return {...stats(),at:[r.p.x,r.p.y,r.p.z].map(n=>+n.toFixed(1)),ground:!!r.p.surface,near:r.near?.name||r.near?.id};
  }
};
