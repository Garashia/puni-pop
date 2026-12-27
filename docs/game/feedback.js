// Visual and sound cues follow simulation time, so pausing also stops the reveal.
import {Vector3} from './three.module.min.js';
const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const causes={
  enemy:  ['hurtEnemy','ぷぎゅっ！','敵にぶつかった'],
  hazard: ['hurtSpikes','チクッ！','トゲを踏んだ'],
  spinner:['hurtSpinner','ぐるんっ！','回転バーに当たった'],
  fall:   ['hurtFall','ひゅ〜っ！','島から落ちた']
};
let call=null,kick=null;
const point=new Vector3();

export function resetCues(){
  call=kick=null;
  $('damage').hidden=$('callout').hidden=true;
  $('fire').classList.remove('ready');
}
function pop(id){
  if(reduced.matches)return;
  const node=$(id);
  for(const a of node.getAnimations())if(a.id==='pop')a.cancel();
  node.animate([{scale:'1'},{scale:'1.14',offset:.32},{scale:'1'}],{duration:275,id:'pop'});
}
function say(t,text,style,point=null,sub='',life=.57){
  const el=$('callout');
  el.className=style;el.firstElementChild.textContent=text;el.lastElementChild.textContent=sub;
  el.lastElementChild.hidden=!sub;
  call={t,point,life,style};
}
function shake(t,strength,duration=.21){kick={t,strength,duration};}
export function feedback(name,o,world,actor,audio,t){
  switch(name){
    case 'hurt':{
      const [cue,word,reason]=causes[o.cause];
      audio.play(cue);actor.gel.impact();
      actor.burst(o,'#57deff',16,1.24);actor.burst(o,'#fff06a',10,1.34);
      actor.wave(o,'#fff593',1.64,.32,true);
      say(t,word,'hurt',null,reason,.72);
      if(o.cause!=='fall')shake(t,.128,.31);
      break;
    }
    case 'ouch':say(t,'ぷぎゅっ！','hurt',null,'からだが減った！',.6);actor.wave(o,'#fff593',1.4,.32,true);shake(t,.1,.25);pop('bodyMeter');break;
    case 'slam':actor.wave(o,'#ffd98a',2.2,.2);shake(t,.14,.35);break;
    case 'kingdown':say(t,'やったー！','gold',{x:o.x,y:o.y+2,z:o.z},'',1);shake(t,.16,.5);break;
    case 'launch':shake(t,.08,.4);break;
    case 'pop':
      actor.burst(o,'#26d5ff',22,1.32);actor.burst(o,'#e1fffc',9);
      actor.wave(o,'#d2ffff',1.42,.39,true);audio.play('splash');break;
    case 'return':
      call=kick=null;actor.wave(o,'#bcffff',1.85);actor.burst(o,'#94ffff',15);
      pop('bodyMeter');break;
    case 'stomp':
      say(t,'ぽよん！','gold',{x:o.x,y:o.y+1,z:o.z});
      actor.wave(o,'#ffe636',1.45,.32);shake(t,.049);break;
    case 'hit':{
      const h=o.type==='crate'?-o.h*.5:o.type==='switch'?1.12:.62;
      const word={switch:'ON!',crate:'バコン！',enemy:'HIT!'};
      say(t,word[o.type],'gold',{x:o.x,y:o.y+h+.85,z:o.z});
      actor.wave(o,'#ffed60',1.62,h,true);shake(t,.034,.14);
      break;
    }
    case 'charged':actor.wave(o,'#fff472',1.2);pop('fire');break;
    case 'shoot':if(o.cool>0)shake(t,.018,.11);pop('bodyMeter');break;
    case 'low':case 'empty':pop('bodyMeter');pop('fire');break;
    case 'deny':pop(world.locked?'cycle':'lock');break;
    case 'coin':pop('coins');break;
    case 'gem':actor.wave(o,'#ffe052',1.42,1,true);pop('gems');break;
    case 'absorb':case 'full':actor.wave(world.p,'#90fff4',1.25,.23);pop('bodyMeter');break;
    case 'spring':actor.wave(o,'#fff964',1.6,.27);break;
    case 'boost':actor.wave(o,'#d4fcff',1.24,.51,true);break;
    case 'warp':actor.wave(o,'#ffc6ff',2.25,1.11,true);break;
    case 'wind':actor.wave(o,'#ccffff',1.21,.18);audio.play('boost');break;
    case 'crack':actor.burst(o,'#ffab59',6,.6);audio.play('burst');break;
    case 'bounce':actor.wave(o,'#b5ffff',.84,0,true);break;
    case 'save':actor.wave(o,'#c3ffbe',1.97);break;
    case 'open':if(o.type==='plate')actor.wave(o,'#ffff91',1.48);break;
  }
}
export function shakeCamera(camera,t){
  if(!kick||reduced.matches)return;
  const u=(t-kick.t)/kick.duration;
  if(u>=1){kick=null;return;}
  const s=kick.strength*(1-u)**2;
  camera.translateX(Math.cos(u*24)*s);
  camera.translateY(Math.sin(u*29)*s*.66);
}
export function drawCues(camera,world,t){
  const hit=world.hurt,edge=$('damage'),el=$('callout');
  $('fire').classList.toggle('ready',world.p.charge>=1);
  edge.hidden=!hit;
  if(hit)edge.style.opacity=(reduced.matches?.46:.83)*Math.min(1,(.72-hit.age)*3);
  if(!call||t-call.t>call.life){el.hidden=true;call=null;return;}
  const u=Math.max(0,(t-call.t)/call.life);
  const hurt=call.style==='hurt';
  let x=innerWidth*.5,y=innerHeight*(innerWidth<innerHeight?.36:.35);
  if(call.point){
    point.copy(call.point).project(camera);
    if(Math.abs(point.z)>1||Math.abs(point.x)>1.1){el.hidden=true;return;}
    x=Math.max(60,Math.min(innerWidth-60,(1+point.x)*innerWidth/2));
    y=Math.max(innerHeight*.27,Math.min(innerHeight*.68,(1-point.y)*innerHeight/2));
  }
  const scale=reduced.matches?1:1+.26*Math.sin(Math.min(1,u*3.5)*Math.PI);
  const dy=reduced.matches?0:u*(hurt?6:22);
  el.hidden=false;
  el.style.left=x+'px';el.style.top=(y-dy)+'px';
  el.style.opacity=Math.min(1,(1-u)*5);
  el.style.transform='translate(-50%,-50%) rotate(-6deg) scale('+scale+')';
}
