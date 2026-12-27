// Larger set pieces shared by the worlds.
import {Path,TAU,lerp,add,unit,sub,FLOOR,smooth,dot} from './kit.js?v=5';

export function bigMushroom(k,x,z,h,r,o={}){
  const y=o.y??k.ground(x,z,o.from),cap=o.cap||'#ff5a57',f=k.f,power=o.power??18;k.keep(x,z,r*.5+.6);
  f.at({x,y,z,up:o.up},f=>{
    f.lathe([[r*.42,-.8],[r*.3,h*.25],[r*.24,h*.7],[r*.34,h-.1]],{color:'#fff3da',smooth:true,segs:14});
    f.lathe([[r*.34,h-.12],[r*.9,h-.28],[r,h-.05]],{color:'#ffdcb8',segs:22});
    f.lathe([[r,h-.05],[r*1.02,h+r*.13],[r*.9,h+r*.3],[r*.62,h+r*.42],[r*.3,h+r*.48],[0,h+r*.5]],{color:cap,smooth:true,segs:24,solid:power?f.bouncy(power):true});
    f.ghost(f=>{
      const spots=[[0,0,.3],...Array.from({length:6},(_,i)=>[i*TAU/6+.3,.62,.2]),...Array.from({length:5},(_,i)=>[i*TAU/5,.34,.13])];
      for(const [a,t,s] of spots){
        const n=unit([Math.sin(a)*t*.75,1,Math.cos(a)*t*.75]);
        f.at({x:Math.sin(a)*t*r,y:h+r*(.5-.34*t*t),z:Math.cos(a)*t*r,up:n},f=>f.ball(0,0,0,s*r,{ry:.07,color:'#fffbee',segs:12,rows:5}));
      }
    });
  });
  return y+h+r*.5;
}
export function pillar(k,x,z,h,o={}){
  const y=o.y??k.ground(x,z,o.from),r=o.r||.9,c=o.color||'#efe3cd';k.keep(x,z,r*1.8);
  k.f.at({x,y:y-.3,z,yaw:o.yaw||0},f=>{
    f.box(0,0,0,r*2.9,.75,r*2.9,{color:'#d9c9ad',look:'stone'});
    f.lathe([[r*1.18,.7],[r*1.18,1.05],[r,1.2],[r*.9,h-.6],[r*1.15,h-.35],[r*1.15,h]],{color:c,look:'stone',segs:14,wrap:8});
    if(!o.broken)f.box(0,h-.05,0,r*2.9,.5,r*2.9,{color:c,look:'stone'});
    else f.lathe([[r*1.15,h],[r*.5,h+.35],[0,h+.1]],{color:c,segs:9});
  });
  return y-.3+h+(o.broken?.3:.45);
}
export function wall(k,x,z,yaw,w,h,o={}){
  const y=o.y??k.ground(x,z,o.from),n=Math.max(1,Math.round(w/1.9)),t=o.t||.9;
  for(let i=0;i<=n;i++)k.keep(x+(i/n-.5)*w*Math.cos(yaw),z-(i/n-.5)*w*Math.sin(yaw),1.2);
  k.f.at({x,y:y-.6,z,yaw},f=>{
    for(let i=0;i<n;i++){
      const hh=o.broken?h*(.5+.55*Math.abs(Math.sin(i*2.3+x))):h;
      f.box((i+.5)*w/n-w/2,0,0,w/n+.03,hh+.6,t,{color:o.color||'#e9dbc2',look:'stone',bevel:.1});
    }
    if(o.cap)f.box(0,h+.5,0,w+.4,.35,t+.4,{color:o.cap});
  });
}
export function fountain(k,x,z,o={}){
  const y=o.y??k.ground(x,z),s=o.scale||1;k.keep(x,z,4.6*s);
  k.f.at({x,y:y-.1,z,scale:s},f=>{
    f.lathe([[3.7,0],[3.7,.62],[3.95,.7],[3.95,.92],[3.3,.92],[3.2,.3],[0,.3]],{color:'#f2ead9',look:'stone',segs:28});
    f.lathe([[.75,.3],[.55,1.5],[.5,2],[1.75,2.35],[1.9,2.65],[1.6,2.6],[.4,2.3],[.3,3.2],[.95,3.5],[1.02,3.7],[.2,3.6],[0,4.2]],{color:'#fffaf0',segs:20});
    f.ghost(f=>{f.ball(0,4.35,0,.42,{ry:.52,color:'#ffd53d'});f.lathe([[3.28,.74],[0,.78]],{color:'#55d9ff',look:'slick',segs:24});f.lathe([[1.68,2.62],[0,2.66]],{color:'#8cecff',look:'slick',segs:18});});
  });
  k.decor.push({kind:'spray',x,y:y+2.5*s,z,r:1.6*s,h:2*s});
}
export function stall(k,x,z,yaw,o={}){
  const y=o.y??k.ground(x,z),c=o.color||'#ff6b6b';k.keep(x,z,2.8);
  k.f.at({x,y:y-.05,z,yaw},f=>{
    f.box(0,0,0,3.4,1,1.5,{color:'#c98753',look:'plank'});f.box(0,1,.05,3.7,.14,1.8,{color:'#ffe7bd'});
    for(const [a,b] of [[-1.7,-.9],[1.7,-.9],[-1.7,1],[1.7,1]])f.rod([a,0,b],[a,b>0?2.65:3.1,b],.09,{color:'#fff4db',segs:7});
    f.ghost(f=>{
      for(let i=0;i<8;i++)f.sweep(new Path([[-2.1+i*.525,3.35,-1.15],[-2.1+i*.525,2.62,1.55]],{step:1}),[[0,-.09],[0,0],[.525,0],[.525,-.09],[0,-.09]],{color:i%2?'#fffdf3':c,step:1.4,caps:true});
      for(let i=0;i<8;i++)f.ball(-1.84+i*.525,2.6,1.55,.262,{ry:.2,rz:.06,color:i%2?'#fffdf3':c,segs:10,rows:5});
      for(let i=0;i<7;i++)for(let j=0;j<2;j++)f.ball(-1.35+i*.45,1.27,-.2+j*.48,.2,{color:(o.goods||['#ff5a4f','#ffb52e','#8bdc4a'])[(i+j)%3],segs:9,rows:6});
    });
  });
}
export function pier(k,x,z,yaw,l,o={}){
  const y=o.y;for(let i=-4;i<=l;i+=2)k.keep(x+Math.sin(yaw)*i,z+Math.cos(yaw)*i,2);
  k.f.at({x,y,z,yaw},f=>{
    f.sweep(new Path([[0,0,0],[0,0,l]],{step:.5}),[[-1.3,-.28,'#a5683d'],[-1.3,0,'#e5ab6a','plank'],[1.3,0,'#a5683d'],[1.3,-.28,'#8b5431'],[-1.3,-.28]],{step:1.5,caps:true});
    f.ghost(f=>{for(let i=0;i<=l;i+=2.6)for(const s of [-1,1]){f.rod([s*1.25,-5,i],[s*1.25,.75,i],.16,{color:'#b77745',segs:8});f.ball(s*1.25,.78,i,.2,{color:'#fff3d6',segs:8,rows:5});}});
  });
}
// A coloured pennant line between two high points.
export function bunting(k,a,b,o={}){
  const n=o.n||Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/.9),sag=o.sag??1.4,P=t=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)-sag*4*t*(1-t),lerp(a[2],b[2],t)];
  const colors=['#ff5f74','#ffd23c','#46cdf5','#7bdc55','#b98cff'];
  k.f.ghost(f=>{
    for(let i=0;i<n;i++){
      const p=P(i/n),q=P((i+1)/n);f.rod(p,q,.025,{color:'#fffaf0',segs:4,caps:false});
      const m=add(p,sub(q,p),.18),e=add(p,sub(q,p),.82),d=[(m[0]+e[0])/2,(m[1]+e[1])/2-.55,(m[2]+e[2])/2];
      for(const flip of [false,true])f.grid(1,1,(u,v)=>v?d:u?e:m,{color:colors[i%5],flip});
    }
  });
}
// Rounded stepping island with the usual grass cap.
export function skyIsle(k,x,y,z,r,o={}){k.f.islet(x,y,z,r,{color:'#8be04e',...o});return y;}
export function planter(k,x,z,o={}){k.prop('planter',x,z,{yaw:0,...o});}
// The goal terrace. `dir` is the side of the stairs, seen from the centre.
export function altar(k,x,z,o={}){
  const y=k.ground(x,z,o.from)+1.8,dir=o.dir??0,tones=o.tones||['#ff6d7c','#ffb13b','#ffe75a','#6fe07c','#55cdf6','#a98bff'],base=o.base||'#e4d3f5',floor=o.floor||'#fbf3ff';
  k.keep(x,z,8.4);
  k.f.lathe([[7.2,-3.4],[7.2,-1.15],[6.9,-1.1]],{x,y,z,color:base,look:'stone',segs:36,wrap:30});
  k.f.lathe([[6.9,-1.1],[5.4,-1.1],[5.4,-.1],[5.2,0],[0,0]],{x,y,z,color:floor,look:'stone',segs:36,wrap:26});
  k.stairs(x+8.2*Math.sin(dir),y-1.85,z+8.2*Math.cos(dir),dir,{w:4.2,rise:1.85,run:3.3,color:o.stair||'#fff2dc'});
  for(let i=0;i<6;i++){
    const a=dir+.52+i*TAU/6;
    k.f.at({x:x+6.1*Math.sin(a),y:y-1.1,z:z+6.1*Math.cos(a)},f=>{f.lathe([[.5,0],[.38,.3],[.32,3.1],[.55,3.4],[.55,3.7],[0,3.7]],{color:o.post||'#fffaf0',segs:12});f.ghost(f=>o.gem?f.lathe([[0,3.7],[.42,4.25],[0,5]],{color:tones[i],look:'glow',segs:6}):f.ball(0,4.15,0,.45,{color:tones[i],look:'glow'}));});
  }
  k.put('goal',x,y,z,{});return y;
}
// Tall flat-roofed town house. y is street level; the plinth reaches down.
export function townhouse(k,x,z,yaw,o={}){
  const {y=0,w=8,d=8,h=9,wall='#ffe3c4',trim='#ff8f6b',roof='gable',shop=null}=o;k.keep(x,z,Math.hypot(w,d)*.55);
  k.f.at({x,y,z,yaw},f=>{
    f.box(0,-.4,0,w+.4,.9,d+.4,{color:'#b9a4a8',look:'stone'});f.box(0,.4,0,w,h,d,{color:wall,bevel:.12});
    if(roof==='gable'){
      const H=h+.4,e=w/2+.5,p=w*.36;
      f.sweep(new Path([[0,H,d/2+.5],[0,H,-d/2-.5]],{step:2}),[[-e,-.3,trim],[-e,0,o.tile||'#e2684f','tile'],[0,p,o.tile||'#e2684f','tile'],[e,0,trim],[e,-.3,'#8b4a4a'],[0,p-.4,'#8b4a4a'],[-e,-.3]],{step:d+1});
      for(const s of [1,-1])f.grid(2,1,(u,v)=>[(u-.5)*w,H-.05+v*(u===.5?p-.42:0),s*(d/2-.02)],{color:wall,flip:s<0,solid:false});
    }else{f.box(0,h+.1,0,w+.7,.5,d+.7,{color:trim});f.box(0,h+.55,0,w-.3,.1,d-.3,{color:'#d9b8a6',look:'stone'});}
    f.ghost(f=>{
      const rows=Math.max(1,Math.floor((h-1)/2.8)),cols=Math.max(2,Math.round(w/2.5));
      for(const [side,span,off] of [[0,w,d/2],[Math.PI/2,d,w/2],[-Math.PI/2,d,w/2]])f.at({yaw:side},f=>{
        const n=side?Math.max(2,Math.round(span/2.8)):cols;
        for(let r=0;r<rows;r++)for(let c=0;c<n;c++){
          if(!r&&!side&&shop)continue;
          const X=(c+.5)*span/n-span/2,Y=1.3+r*2.8,lit=(c*7+r*5+Math.round(x+z))%5<3;
          f.box(X,Y-.08,off,1.14,1.6,.12,{color:'#fff7ea',bevel:.03});f.box(X,Y,off+.05,.9,1.42,.08,{color:lit?'#ffd978':'#7b6aa6',look:lit?'glow':'plain',bevel:0});
          if(!side&&r)f.box(X,Y-.3,off+.22,1.4,.26,.42,{color:trim,bevel:.04});
        }
      });
      if(shop){f.box(0,.4,d/2+.05,w*.86,2.3,.14,{color:'#ffeec9',look:'glow'});f.box(-w*.28,.4,d/2+.12,1.2,2.1,.14,{color:'#8c5a45',look:'plank'});const n=8,W=w*.94/n;for(let i=0;i<n;i++)f.sweep(new Path([[-w*.47+i*W,3.2,d/2+.05],[-w*.47+i*W,2.65,d/2+1.5]],{step:1}),[[0,-.08],[0,0],[W,0],[W,-.08],[0,-.08]],{color:i%2?'#fff8ec':shop,step:1.6,caps:true});}
    });
  });
}
