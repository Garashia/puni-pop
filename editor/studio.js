import {Viewport} from './scene.js';
import {sizes,solids,validate} from '/game/schema.js';

const $=id=>document.getElementById(id);
const escape=value=>String(value??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[x]);
const icons={
  edit:'M4 20h4L21 7l-4-4L4 16v4M14 6l4 4', plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  save:'M3 3h14l4 4v14H3zM7 3v6h9V3M7 21v-8h10v8', folder:'M2 19V5h7l3 3h8v3M2 19l3-8h17l-3 8z',
  export:'M12 3v12M6 10l6 6 6-6M3 16v5h18v-5', play:'M6 3l14 9L6 21z',
  search:'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15l6 6',
  undo:'M9 4L3 10l6 6M3 10h11q7 0 7 10',redo:'M15 4l6 6-6 6M21 10H10q-7 0-7 10',
  pointer:'M4 3l16 9-7 2-3 7z', pan:'M3 12h18M12 3v18M6 9l-3 3 3 3M18 9l3 3-3 3M9 6l3-3 3 3M9 18l3 3 3-3',
  grid:'M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18',home:'M2 11L12 3l10 8M5 10v11h14V10M10 21v-7h4v7',
  top:'M3 8h18v13H3zM12 2v14M8 12l4 4 4-4',focus:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  close:'M5 5l14 14M5 19L19 5',check:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M8 12l3 3 5-6',
  code:'M7 6l-5 6 5 6M17 6l5 6-5 6M14 4l-4 16',help:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M9 9q0-3 3-3t3 3q0 2-3 4v1M12 17h.1'
};
document.querySelectorAll('[data-i]').forEach(n=>n.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="'+(n.dataset.i==='play'?'currentColor':'none')+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[n.dataset.i]+'"/></svg>');
const groups=[
  ['地形','block ramp move ice crumble crate'],
  ['冒険','gem coin goal checkpoint sign enemy'],
  ['仕掛け','spring boost plate switch gate portal wind hazard spinner pool'],
  ['かざり','tree flower rock mushroom flag windmill fence path']
];
const types=groups.flatMap(([,s])=>s.split(' '));
const labels=Object.fromEntries(types.map((k,i)=>[k,'草の島 坂道 移動床 氷の床 崩れる床 木箱 金のしずく 星コイン ゴール 中間地点 看板 敵 バネ 加速板 感圧板 射撃の的 ゲート ワープ 上昇気流 トゲ 回転棒 溜めスライム池 木 花 岩 キノコ 旗 風車 柵 小道'.split(' ')[i]]));
const colors='72c950 66c765 9f7bff 70dffa ff9671 e49654 ffbc16 f6ac09 ffbd24 21c9bd edb15a 393e67 f9456a 23dbd1 ffad31 ff5660 f95f7f 8a60e0 3fbce7 ff4635 f54555 00caff 18ae75 ff8bcf 9289a1 ff5878 f25671 ed7643 bf8542 e9b460'.split(' ');
const tint=t=>'#'+(colors[types.indexOf(t)]||'16dccb');
const label=t=>Object.hasOwn(labels,t)?labels[t]:t;
function art(k){
  const c=tint(k);
  const draw={
    tree:'<path fill="#9b5930" d="M21 19h6v18h-6z"/><path d="M15 28A10 10 0 0 1 13 9A11 11 0 0 1 35 11A9 9 0 0 1 33 28Z"/><circle fill="#78d656" cx="20" cy="11" r="8"/>',
    flower:'<rect fill="#4aab64" x="23" y="13" width="3" height="24"/>'+Array.from({length:5},(_,i)=>'<circle transform="rotate('+i*72+' 24 16)" cx="24" cy="7" r="6.5"/>').join('')+'<circle fill="#ffcb36" cx="24" cy="16" r="5"/>',
    mushroom:'<rect fill="#e4be92" x="18" y="15" width="13" height="21" rx="5"/><path d="M5 22A19 18 0 0 1 43 22Z"/><circle fill="white" cx="24" cy="10" r="5"/>',
    gem:'<path d="M24 1L39 18L24 37L9 18Z"/><path fill="#ffe56c" d="M24 1L39 18H9Z"/><path fill="#f39411" d="M24 37L39 18H24Z"/>',
    coin:'<circle cx="24" cy="19" r="16"/><circle cx="24" cy="19" r="12" fill="#ffda48"/><path d="M24 8l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/>',
    ramp:'<path d="M4 22L24 2L44 10V27L24 35Z"/><path fill="#a45b30" d="M24 35L44 10V27Z"/><path fill="#10433a" opacity=".22" d="M4 22l20 13v-4L4 20Z"/>',
    goal:'<ellipse fill="#405275" cx="24" cy="33" rx="18" ry="5"/><circle cx="24" cy="18" r="16"/><circle cx="24" cy="18" r="10" fill="#fffadf"/>',
    portal:'<ellipse cx="24" cy="19" rx="14" ry="18"/><ellipse fill="#d0a6ff" cx="24" cy="19" rx="9" ry="13"/>',
    enemy:'<ellipse cx="24" cy="21" rx="18" ry="15"/><path fill="#fa4169" d="M11 12L12 1L20 8ZM29 7L36 0L38 12ZM14 16l7 4-5 3ZM34 16l-7 4 5 3Z"/>',
    hazard:'<path d="M4 31L11 9L17 31L24 4L31 31L38 9L44 31Z"/>',
    sign:'<path fill="#93552b" d="M21 36V16H27V36Z"/><rect x="5" y="4" width="39" height="22" rx="3"/><path stroke="#865120" stroke-width="3" d="M12 11H36M12 18H28"/>',
    flag:'<rect x="9" y="2" width="3" height="34" fill="#595b72"/><path d="M12 3h26l-6 9 6 9H12Z"/>',
    switch:'<circle cx="24" cy="19" r="17"/><circle cx="24" cy="19" r="12" fill="white"/><circle cx="24" cy="19" r="6"/>',
    fence:'<path d="M4 12h40v4H4zM4 23h40v4H4zM9 6h5v28H9zM34 6h5v28h-5z"/>',
    windmill:'<circle r="9" cx="24" cy="19"/><path stroke="#ab6230" stroke-width="6" d="M8 3l32 32M8 35L40 3"/>',
    wind:'<path fill="none" stroke="'+c+'" stroke-width="4" d="M8 14L15 7l7 7M15 7v23M27 23l7-7 7 7M34 16v20"/>',
    rock:'<path d="M3 28L10 10L29 3L43 17L39 34H16Z"/><path fill="#ffffff55" d="M3 28L10 10L29 3L19 19Z"/>',
    spinner:'<circle cx="24" cy="19" r="8" fill="#344368"/><path d="M2 15h44v8H2Z"/><circle fill="#ffc832" cx="24" cy="19" r="5"/>',
    pool:'<ellipse cx="24" cy="23" rx="22" ry="12" fill="#219dcb"/><ellipse cx="24" cy="20" rx="21" ry="11" stroke="#b9faff" stroke-width="2"/><path d="M16 20h16M24 14v12" stroke="white" stroke-width="3.5" stroke-linecap="round"/><circle cx="11" cy="10" r="4"/><circle cx="17" cy="4" r="2.5"/>',
    path:'<ellipse cx="24" cy="20" rx="21" ry="12"/>',
    spring:'<ellipse fill="#314b77" cx="24" cy="25" rx="19" ry="10"/><ellipse cx="24" cy="18" rx="18" ry="10"/><ellipse fill="none" stroke="white" stroke-width="2" cx="24" cy="18" rx="10" ry="5"/>'
  };
  draw.plate=draw.spring;draw.checkpoint=draw.flag;
  const block='<path fill="'+(k==='block'?'#c77942':c)+'" d="M3 12L24 3L45 12V26L24 36L3 26Z"/><path fill="#342a51" opacity=".24" d="M24 36V22L45 12V26Z"/><path fill="'+c+'" d="M3 12L24 3L45 12V17L24 27L3 17Z"/><path fill="#ffffff40" d="M3 12L24 3L45 12L24 22Z"/>';
  return '<svg viewBox="0 0 48 38" aria-hidden="true" fill="'+c+'">'+(draw[k]||block)+'</svg>';
}
const defaults={
  move:{dx:5,dy:0,dz:0,period:4},enemy:{dx:4,dz:0,period:4},spinner:{w:6,period:4},
  gate:{channel:'A'},plate:{channel:'A'},switch:{channel:'A'},portal:{target:''},
  ramp:{dir:0},spring:{power:16},boost:{dir:0,power:17},wind:{power:18},
  pool:{w:sizes.pool?.[0]??3,d:sizes.pool?.[2]??2.5,power:60},
  sign:{text:'やっほー！'},fence:{w:3.2,h:1,dir:0},path:{w:2.5,d:2}
};
function item(type,x=0,y=0,z=0){
  const size=Object.hasOwn(sizes,type)?sizes[type]:null;
  return {type,x,y,z,...(size&&!['spinner','path','fence','pool'].includes(type)?{w:size[0],h:size[1],d:size[2]}:{}),...(Object.hasOwn(defaults,type)?defaults[type]:{})};
}
function starter(){
  const objects=[
    {...item('block'),w:12,h:3,d:10}, {...item('block',0,1,-9),w:8,h:3,d:6},
    {...item('ramp',0,1,-5.5),d:3,h:1},item('goal',0,1,-10),item('tree',-4,0,-2),
    item('tree',3,1,-10),item('mushroom',-2.9,0,-3.5),item('gem',2,0,0),
    item('coin',0,0,0),item('coin',0,0,-1.5),item('coin',0,0,-3),item('sign',-3,0,1),
    item('flower',3.5,0,2),item('flower',4.1,0,1.2),item('fence',3.5,0,-4),
    item('tree',4.5,0,-2.5),item('flower',-3,1,-8),item('rock',-2.5,1,-9.5)
  ];
  return {version:1,name:'はじまりの小島',theme:'meadow',need:1,author:'',spawn:[0,0,2],
    objects:objects.map((o,i)=>({id:o.type+(i+1),...o}))};
}
let map=starter(),selected=new Set(),history=[],index=-1,saved='',file='',revision=null,tab='parts';
let hand=false,tool=null,clip=[],toastTimer,seq=0;
const code=()=>JSON.stringify(map);
const changes=()=>saved!==code();
const step=()=>Number($('step').value);
const isMobile=()=>matchMedia('(max-width:890px)').matches;
const find=id=>map.objects.find(o=>o.id===id);
const one=()=>[...selected][0];
const pos=id=>id===null?[...map.spawn]:['x','y','z'].map(k=>find(id)[k]);
const move=(id,[x,y,z])=>id===null?map.spawn=[x,y,z]:Object.assign(find(id),{x,y,z});
let view;
try{view=new Viewport($('canvas'),{
  select,deselect,step,move,place,commit:()=>commit(),pan:()=>hand,placing:()=>tool,
  coords:p=>$('coord').textContent='X '+p.x+'   Y '+p.y+'   Z '+p.z,
  hidePanels:()=>{
    const panels=document.querySelectorAll('aside.visible');
    panels.forEach(p=>p.classList.remove('visible'));return isMobile()&&panels.length>0;
  }
});}catch(error){
  $('hint').style.display='block';
  $('hint').textContent='3D 画面を初期化できません。WebGL 2 対応ブラウザでハードウェアアクセラレーションを有効にしてください。';
  throw error;
}
function notify(msg){
  $('toast').textContent=msg;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200);
}
async function api(route,data){
  const res=await fetch('/api/'+route,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await res.json();if(!res.ok)throw new Error(result.error);return result;
}
function report(e){if($('modal').open&&$('error'))$('error').textContent=e.message;else notify(e.message);}
function dialog(title,html,large=false){
  $('modalTitle').textContent=title;$('content').innerHTML=html+'<div class="error" id="error" role="alert"></div>';
  $('modal').classList.toggle('big',large);if(!$('modal').open)$('modal').showModal();
}
function select(id,add=false){
  if(!add)selected.clear();if(add&&selected.has(id))selected.delete(id);else selected.add(id);
  view.sel=selected;view.updateOverlay();inspector();librarySelection();status();
}
function deselect(){selected.clear();view.sel=selected;view.updateOverlay();inspector();librarySelection();status();}
function status(){
  $('title').textContent=map.name;$('dirty').textContent=changes()?'●':'';
  $('status').textContent=map.objects.length+' パーツ　'+map.objects.filter(o=>o.type==='gem').length+' / '+map.need+' しずく';
  $('undo').disabled=index<=0;$('redo').disabled=index>=history.length-1;
  $('actions').hidden=!!tool||![...selected].some(id=>id!==null);
  $('hint').textContent=tool?'クリックで配置　 Esc で終了':hand?'ドラッグで平行移動　Esc で選択に戻る':selected.size?
    'ドラッグで移動　緑の矢印で高さ変更　Shift で複数選択':'空白ドラッグで回転　ホイールでズーム　中ボタンで平行移動';
}
function redraw(refresh=true){
  view.update(map,selected);if(refresh)inspector();if(tab==='layers')library();else librarySelection();status();
}
function commit(refresh=true){
  const now=code();
  if(history[index]!==now){
    history.splice(index+1);history.push(now);
    while(history.length>80||history.length>2&&history.length*now.length>16000000)history.shift();
    index=history.length-1;
    try{localStorage.setItem('puni-studio-recovery',now);}catch{}
  }
  redraw(refresh);
}
function undo(n){
  if(history[index+n]===undefined)return;cancel();
  index+=n;map=JSON.parse(history[index]);selected.clear();redraw();
  try{localStorage.setItem('puni-studio-recovery',code());}catch{}
}
function replace(value,filename='',rev=null,initial=false){
  map=value;file=filename;revision=rev;history=[];index=-1;
  saved=code();selected.clear();cancel();if(initial){history=[code()];index=0;redraw();}else commit();view.fit();
}
function openPanel(id){
  for(const n of ['left','right'])$(n).classList.toggle('visible',isMobile()&&id===n);
}
function cancel(){
  tool=null;hand=false;view.resetTool();
  $('pointer').classList.add('active');$('pan').classList.remove('active');$('placing').hidden=true;librarySelection();status();
}
function begin(arr,text){
  // For obstacles the placement point is the base. The map stores the top.
  arr=arr.map(o=>['gate','crate'].includes(o.type)?{...o,y:o.y+o.h}:o);
  cancel();deselect();tool=arr;view.resetTool(arr);
  $('pointer').classList.remove('active');$('placing').hidden=false;
  $('placing').querySelector('span').textContent=text;librarySelection();openPanel('');status();
}
function add(arr){
  if(map.objects.length+arr.length>1600){notify('配置できるのは 1600 個までです。');return;}
  const assigned=new Set(map.objects.map(o=>o.id)),renamed=new Map();
  const values=arr.map(o=>{
    let id;do{id=o.type+(++seq);}while(assigned.has(id));assigned.add(id);
    if(o.id)renamed.set(o.id,id);
    return {...o,id};
  });
  for(const o of values){if(renamed.has(o.target))o.target=renamed.get(o.target);}
  map.objects.push(...values);selected=new Set(values.map(o=>o.id));commit();
}
function place(p){
  if(!tool)return;
  const arr=tool.map(o=>({...o,x:+(o.x+p.x).toFixed(4),y:+(o.y+p.y).toFixed(4),z:+(o.z+p.z).toFixed(4)}));
  if(!$('repeat').checked)cancel();
  add(arr);
}
function copy(){clip=structuredClone(map.objects.filter(o=>selected.has(o.id)));}
function paste(){if(clip.length){cancel();add(clip.map(o=>({...o,x:o.x+Math.max(1,step()),z:o.z+Math.max(1,step())})));}}
function remove(){
  map.objects=map.objects.filter(o=>!selected.has(o.id));selected.clear();commit();
}
const options=(list,value)=>list.map(([k,n])=>'<option value="'+escape(k)+'"'+(k==value?' selected':'')+'>'+escape(n)+'</option>').join('');
const field=(title,id,value,type='number',extra='')=>'<label>'+title+'<input id="'+id+'" type="'+type+'" '+(type==='number'?'step="any" ':'')+extra+' value="'+escape(value)+'"></label>';
const row=(...parts)=>'<div class="row">'+parts.join('')+'</div>';
const choose=(title,id,list,value)=>'<label>'+title+'<select id="'+id+'">'+options(list,value)+'</select></label>';
const btn=(id,title,cls='')=>'<button id="'+id+'" class="wide '+cls+'">'+title+'</button>';
const stamp={mode:'stairs',kind:'block',count:5,rows:3,step:3,width:3,rise:.7,radius:6,angle:0,turn:45,w:3,h:1,d:3,
  poolW:defaults.pool.w,poolD:defaults.pool.d,power:defaults.pool.power};
function stampForm(){
  const m=stamp.mode,isGrid=m==='grid',isRadial=['ring','helix'].includes(m),solid=solids.has(stamp.kind);
  const pool=stamp.kind==='pool';
  const num=(title,key)=>field(title,'st-'+key,stamp[key]);
  $('library').innerHTML='<h3>パターン</h3>'+row(choose('配置方法','mode',[['stairs','階段・一直線'],['grid','格子'],['ring','円環'],['helix','らせん']],m))+
    row(choose('パーツ','kind',types.map(t=>[t,label(t)]),stamp.kind))+
    (solid?row(num('幅','w'),num('高さ','h'),num('奥行','d')):'')+
    (pool?row(num('幅','poolW'),num('奥行','poolD'))+row(num('回復量（最大量の % / 秒）','power')):'')+
    row(num(isGrid?'列数':'個数','count'),isGrid?num('行数','rows'):num('開始角度','angle'))+
    row(isRadial?num('半径','radius'):num('間隔','step'),isGrid?num('行間隔','width'):m!=='ring'?num('段差','rise'):'')+
    (isGrid?row(num('角度','angle')):m==='helix'?row(num('回転角度','turn')):'')+
    btn('make','パターンを配置','primary')+'<div class="tip">配置する場所をクリック。角度 0° は奥、90° は右。階段の段差を 0 にすると一直線です。</div>';
  for(const key of ['mode','kind'])$(key).onchange=e=>{stamp[key]=e.target.value;stampForm();};
  for(const el of $('library').querySelectorAll('input'))el.onchange=()=>stamp[el.id.slice(3)]=Number(el.value);
  $('make').onclick=async()=>{
    const base=item(stamp.kind);
    if(solid){const {w,h,d}=stamp;if([w,h,d].some(n=>n<.05||n>500)){notify('寸法は 0.05～500 の間です。');return;}Object.assign(base,{w,h,d});}
    if(pool){
      const {poolW:w,poolD:d,power}=stamp;
      if([w,d].some(n=>n<.05||n>500)){notify('寸法は 0.05～500 の間です。');return;}
      if(power<1||power>60){notify('回復量は 1～60 の間です。');return;}
      Object.assign(base,{w,d,power});
    }
    try{
      const pattern=await api('generate',{...stamp,item:base});
      begin(pattern,label(stamp.kind)+' × '+pattern.length);
    }catch(e){report(e);}
  };
}
function librarySelection(){
  document.querySelectorAll('[data-part]').forEach(n=>n.classList.toggle('active',tool?.length===1&&tool[0].type===n.dataset.part));
  document.querySelectorAll('[data-layer]').forEach(n=>n.classList.toggle('active',selected.has(n.dataset.layer||null)));
}
function library(){
  const q=$('search').value.trim().toLowerCase(),lib=$('library');
  $('filter').hidden=tab==='stamps';lib.innerHTML='';
  if(tab==='stamps')return stampForm();
  if(tab==='parts'){
    for(const [title,list] of groups){
      const filtered=list.split(' ').filter(k=>(label(k)+k).includes(q));if(!filtered.length)continue;
      lib.insertAdjacentHTML('beforeend','<h3>'+title+'</h3><div class="palette">'+filtered.map(k=>'<button class="tile" data-part="'+k+'" title="'+label(k)+' · '+k+'">'+art(k)+label(k)+'</button>').join('')+'</div>');
    }
    lib.querySelectorAll('[data-part]').forEach(n=>n.onclick=()=>{const k=n.dataset.part;begin([item(k)],label(k));});
  }else{
    const entries=[{type:'スタート',id:''},...map.objects].filter(o=>(label(o.type)+' '+o.id+' '+o.type).toLowerCase().includes(q));
    lib.innerHTML='<h3>シーン内のパーツ</h3>'+entries.map(o=>'<button class="layer" data-layer="'+escape(o.id)+'"><b style="background:'+tint(o.type)+'"></b>'+escape(label(o.type))+'<span>'+escape(o.id)+'</span></button>').join('');
    lib.querySelectorAll('[data-layer]').forEach(n=>n.onclick=e=>{cancel();select(n.dataset.layer||null,e.ctrlKey||e.metaKey||e.shiftKey);openPanel('');});
  }
  if(!lib.innerHTML)lib.innerHTML='<h3>該当するパーツがありません。</h3>';
  librarySelection();
}
function shift(dx,dy,dz){
  for(const id of selected)move(id,pos(id).map((v,i)=>+(v+[dx,dy,dz][i]).toFixed(4)));
  commit();
}
// Transform points and movement vectors together, keeping IDs and links.
function transform(mode){
  if(!selected.size)return;
  const positions=[...selected].map(pos);
  const center=i=>{const c=positions.map(p=>p[i]);return (Math.max(...c)+Math.min(...c))/2;};
  const cx=center(0),cz=center(2),turn=mode==='turn';
  const vector=(x,z)=>turn?[-z,x]:[-x,z];
  const clean=v=>+v.toFixed(4);
  for(const id of selected){
    const [x,y,z]=pos(id);
    if(mode==='level'){move(id,[x,positions[0][1],z]);continue;}
    const [u,v]=vector(x-cx,z-cz);
    move(id,[clean(cx+u),y,clean(cz+v)]);
    if(id===null)continue;
    const o=find(id),t=o.type,props={...item(t),...o};
    if(turn&&'w' in props&&'d' in props&&t!=='fence'){o.d=props.w;o.w=props.d;}
    if('dir' in props)o.dir=(turn?props.dir+90:360-props.dir)%360;
    if('dx' in props||'dz' in props)[o.dx,o.dz]=vector(props.dx||0,props.dz||0);
  }
  commit();
}
const axes=['x','y','z'];
const themes=[['meadow','草原'],['sunset','夕焼け'],['candy','キャンディ'],['night','夜空']];
const explain={
  pool:'射撃で減った体を回復する池です。足場の上に置いてください。幅と奥行は楕円の直径です。',
  ramp:'Y は高い方の端です。向きは上り方向です。',move:'点線は移動区間。座標は出発点です。',
  switch:'スライム弾で作動します。ゲートと同じチャンネルを設定します。',plate:'踏むと作動します。ゲートと同じチャンネルを設定します。',
  gate:'同じチャンネルの的か感圧板で開きます。Y は上端です。',portal:'移動先の ID を指定します。往復には相互に設定してください。',
  enemy:'移動範囲は点線で表示します。',gem:'マップ設定の必要数も確認しましょう。'
};
function inspector(){
  const p=$('properties'),n=selected.size,first=one(),o=find(first),type=o?.type;
  $('panelTitle').textContent=!n?'マップ設定':n>1?n+' 個を選択中':o?label(type):'スタート';
  $('deselect').hidden=!n&&!isMobile();
  const xyz=(values)=>row(...axes.map((k,i)=>field(['X 左右','Y 高さ','Z 奥行'][i],'ax-'+k,values[i])));
  if(!n){
    p.innerHTML=row(field('マップ名','name',map.name,'text'))+row(field('作者','author',map.author,'text'))+
      row(choose('テーマ','theme',themes,map.theme),field('しずく必要数','need',map.need,'number','min="0" max="1600"'))+
      '<hr><h3>スタート地点</h3>'+xyz(map.spawn)+btn('pickStart','スタートを選択')+
      '<hr><h3>ファイル</h3><p class="note">'+escape(file||'未保存のマップ')+'</p>'+btn('saveAs','名前を付けて保存')+
      '<div class="tip">左からパーツを選び、マップ上をクリックして配置します。重なったパーツは「一覧」から選択できます。</div>';
    for(const key of ['name','author','theme','need'])$(key).onchange=e=>{
      const value=key==='need'?Number(e.target.value):e.target.value;
      if(key==='need'&&(!Number.isInteger(value)||value<0||value>1600))return inspector();
      map[key]=value;commit(false);
    };
    $('pickStart').onclick=()=>{select(null);view.fit(true);openPanel('');};
    $('saveAs').onclick=()=>saveDialog();
  }else{
    const active=n===1&&o,props=active?{...item(type),...o}:{},solid=solids.has(type);
    const dims=[['w','幅'],['h','高さ'],['d','奥行']].filter(([k])=>k in props);
    const num=(k,t)=>field(t,'f-'+k,props[k]);
    const ids=map.objects.filter(a=>a!==o).map(a=>[a.id,a.id+' · '+label(a.type)]);
    const text=active?(Object.hasOwn(explain,type)?explain[type]:solid?'Y は足場の上面の高さです。':'Y は足元の高さです。'):'';
    p.innerHTML=(active?row(field('ID','rename',o.id,'text')):'')+
      '<h3>'+(n>1?'まとめて移動（相対値）':'位置')+'</h3>'+xyz(n>1?[0,0,0]:pos(first))+
      (text?'<p class="note">'+text+'</p>':'')+
      (dims.length?'<h3>寸法</h3>'+row(...dims.map(([k,t])=>num(k,t))):'')+
      (active?'<hr>':'')+
      ('dx'in props?row(...['dx','dy','dz'].filter(k=>k in props).map(k=>num(k,'移動 '+k[1].toUpperCase()))):'')+
      ('dir'in props?row(choose('向き','f-dir',[[0,'奥 −Z'],[90,'右 +X'],[180,'手前 +Z'],[270,'左 −X']],props.dir)):'')+
      ('period'in props?row(num('period','周期（秒）')):'')+('power'in props?row(num('power',type==='pool'?'回復量（最大量の % / 秒）':'強さ')):'')+
      ('channel'in props?row(field('チャンネル','f-channel',props.channel,'text')):'')+
      ('text'in props?row('<label>表示する文章<textarea rows="3" id="f-text">'+escape(props.text)+'</textarea></label>'):'')+
      ('target'in props?row(choose('行き先','f-target',[['','未設定'],...ids],props.target)):'')+
      (active?row(field('色','f-color',props.color||tint(type),'color'),'<button id="reset">標準色</button>'):'')+
      '<hr>'+row(btn('rotate','90° 回転'),btn('mirror','左右反転'))+(n>1?btn('level','最初の選択に高さを揃える'):'')+btn('toFocus','選択に寄る')+(active?btn('raw','このパーツの JSON'):'')+
      (n>1?btn('cloneMany','まとめて複製'):'');
    if(n===1&&!active){$('rotate').disabled=true;$('mirror').disabled=true;}
    $('rotate').onclick=()=>transform('turn');$('mirror').onclick=()=>transform('mirror');
    if(n>1)$('level').onclick=()=>transform('level');
    $('toFocus').onclick=()=>{view.fit(true);openPanel('');};
    if(n>1)$('cloneMany').onclick=()=>{copy();paste();};
    if(active){
      $('raw').onclick=()=>source(o);
      $('reset').onclick=()=>{delete o.color;commit();};
      $('rename').onchange=e=>{
        const v=e.target.value.trim();
        if(!v||find(v)){notify('別の ID を指定してください。');return inspector();}
        for(const other of map.objects)if(other.target===o.id)other.target=v;
        o.id=v;selected=new Set([v]);commit();
      };
      for(const el of p.querySelectorAll('[id^="f-"]'))el.onchange=()=>{
        const key=el.id.substring(2),v=typeof props[key]==='number'?Number(el.value):el.value;
        if(typeof v==='number'){
          const [lo,hi]=({w:[.05,500],h:[.05,500],d:[.05,500],period:[.3,300],power:[1,60]})[key]||[-10000,10000];
          if(!el.value||v<lo||v>hi){notify(lo+'～'+hi+' で指定してください。');return inspector();}
        }
        o[key]=v;commit(false);
      };
    }
  }
  axes.forEach((k,i)=>$('ax-'+k).onchange=e=>{
    const v=Number(e.target.value);
    if(!Number.isFinite(v)||Math.abs(v)>10000)return inspector();
    if(n>1){const delta=[0,0,0];delta[i]=v;shift(...delta);}
    else{const id=n?first:null,values=pos(id);values[i]=v;move(id,values);commit(false);}
  });
}
async function checkValue(value){
  const result=await api('check',value);
  if(result.errors.length)throw new Error(result.errors.slice(0,8).join('\n'));
  return result.warnings;
}
function source(part=null){
  dialog(part?'パーツを編集':'マップ全体を編集','<textarea id="json" spellcheck="false" aria-label="JSON"></textarea>'+btn('apply','検査して反映','primary'),true);
  $('json').value=JSON.stringify(part||map,null,2);
  $('apply').onclick=async()=>{
    try{
      const value=JSON.parse($('json').value),next=part?structuredClone(map):value;
      if(part){
        next.objects[map.objects.indexOf(part)]=value;
        if(value.id!==part.id)for(const t of next.objects)if(t.target===part.id)t.target=value.id;
      }
      const warnings=await checkValue(next);
      map=next;selected=new Set(part?[value.id]:[]);cancel();commit();
      $('modal').close();if(!part)view.fit();if(warnings.length)notify(warnings[0]);
    }catch(e){report(e);}
  };
}
async function load(value,filename='',rev=null){
  const warnings=await checkValue(value);
  if(changes()&&!confirm('未保存の変更を破棄しますか？'))return;
  replace(value,filename,rev);$('modal').close();openPanel('');
  if(warnings.length)notify(warnings[0]);
}
async function openDialog(){
  try{
    const files=await api('maps'),draft=localStorage.getItem('puni-studio-recovery');
    dialog('マップを開く',btn('import','端末からファイルを選ぶ','primary')+
      (draft&&draft!==code()?btn('draft','前回の自動バックアップを復元'):'')+
      ['user','sample'].map((s,i)=>'<h3>'+['保存したマップ','ゲーム収録マップ'][i]+'</h3>'+
        (files.map((m,j)=>m.source===s?btn('open-'+j,escape(m.name)):'').join('')||'<p class="note">まだありません。</p>')).join(''));
    $('import').onclick=()=>$('upload').click();
    if($('draft'))$('draft').onclick=async()=>{try{await load(JSON.parse(draft));}catch(e){report(e);}};
    files.forEach(({source,name},i)=>$('open-'+i).onclick=async()=>{
      try{
        const data=await api('open?'+new URLSearchParams({source,name}));
        await load(data.map,...source==='user'?[name,data.revision]:[]);
      }catch(e){report(e);}
    });
  }catch(e){report(e);}
}
const legalName=()=>map.name.replace(/[^\p{L}\d_ .-]/gu,'').trim().replace(/^\.+/,'').slice(0,80)||'puni';
function saveDialog(){
  dialog('名前を付けて保存',row(field('ファイル名（.gamemap）','filename',file?file.slice(0,-8):legalName(),'text'))+
    '<p class="note">Python を起動した保存先フォルダに保存します。</p>'+btn('write','保存','primary'));
  $('write').onclick=()=>save($('filename').value.trim().replace(/\.gamemap$/i,'')+'.gamemap');
}
async function save(name=file){
  if(!name)return saveDialog();
  if($('save').disabled)return;
  $('save').disabled=true;
  try{
    const snapshot=code(),data=await api('save',{name,revision:name===file?revision:null,map});
    file=name;revision=data.revision;saved=snapshot;$('modal').close();status();inspector();
    notify('保存しました　'+name+(data.warnings.length?'\n'+data.warnings[0]:''));
  }catch(e){report(e);}finally{$('save').disabled=false;}
}
$('export').onclick=async()=>{
  try{
    const snapshot=structuredClone(map),warnings=await checkValue(snapshot);
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)+'\n'],{type:'text/plain;charset=utf-8'}));
    a.download=file||legalName()+'.gamemap';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    notify('ダウンロードを開始しました。'+(warnings.length?'\n'+warnings[0]:''));
  }catch(e){report(e);}
};
$('upload').onchange=async e=>{
  try{
    const f=e.target.files[0];if(!f)return;if(f.size>2097152)throw new Error('上限は 2 MiB です。');
    await load(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())));
  }catch(e){report(e);}finally{e.target.value='';}
};
$('new').onclick=()=>{
  dialog('新規作成',row(field('マップ名','newName','新しいマップ','text'))+
    row(choose('ひな形','template',[['blank','スタート用の島のみ'],['example','遊べるサンプル'],['empty','完全に空白']],'blank'))+btn('create','作成','primary'));
  $('create').onclick=()=>{
    if(changes()&&!confirm('未保存の変更を破棄しますか？'))return;
    const m=starter();m.name=$('newName').value.trim()||'新しいマップ';
    if($('template').value!=='example'){m.objects=$('template').value==='blank'?[m.objects[0]]:[];m.need=0;}
    replace(m);$('modal').close();openPanel('');
  };
};
$('check').onclick=async()=>{
  try{
    const {errors,warnings}=await api('check',map);
    try{validate(map);}catch(e){errors.push('ゲーム側　'+e.message);}
    const list=arr=>'<ul>'+arr.map(msg=>'<li>'+escape(msg)+'</li>').join('')+'</ul>';
    dialog('検査結果','<h2>'+(errors.length?'修正が必要です':'テストを開始できます')+'</h2>'+
      list(errors)+(warnings.length?'<h3>確認ポイント</h3>'+list(warnings):'')+
      '<p class="note">到達できるかどうかはテストプレイで確認してください。</p>');
  }catch(e){report(e);}
};
$('play').onclick=()=>{
  try{
    validate(map);
    if(new Blob([code()]).size>2097152)throw new Error('2 MiB を超えています。');
    localStorage.setItem('puni-preview',code());window.open('/?preview=1','_blank','noopener');
  }catch(e){report(e);}
};
$('help').onclick=()=>dialog('使い方','<h2>島をつくろう</h2><ol><li>左のパーツを選択し、地面をクリックして配置します。「連続」で続けて置けます。Esc で配置を終えます。</li><li>ドラッグで移動。緑の矢印で高さ変更。右の設定から寸法・色・動きを調整します。地形の Y は上面、その他は足元です。木箱とゲートは配置時に底面を地面に合わせます。</li><li>開始位置とゴールを入れ、しずくを必要数以上にします。「テスト」でゲームを別タブで開きます。</li><li>「保存」はローカル保存。「書き出し」は UTF-8 の .gamemap をダウンロードします。</li></ol><hr><p class="note">空白または右ドラッグ　回転<br>中ドラッグ・十字ツール　平行移動<br>ホイール・ピンチ　拡大縮小<br>Shift + クリック　複数選択<br>矢印キー　移動　　Q / E　上下<br>R　90°回転　　F　選択に寄る　　Home　全体表示<br>Ctrl / ⌘ + C・V・D　コピー・貼付・複製<br>Ctrl / ⌘ + Z・Y・S　戻す・やり直す・保存<br>Delete　削除</p>');
$('source').onclick=()=>source();$('save').onclick=()=>save();$('open').onclick=openDialog;
$('project').onclick=()=>{cancel();deselect();openPanel('right');};
$('libOpen').onclick=()=>openPanel('left');$('inspectOpen').onclick=()=>openPanel('right');
$('deselect').onclick=()=>{deselect();openPanel('');};
$('copy').onclick=()=>{copy();paste();};$('remove').onclick=remove;
$('undo').onclick=()=>undo(-1);$('redo').onclick=()=>undo(1);
$('home').onclick=()=>view.fit();$('focus').onclick=()=>view.fit(true);$('top').onclick=()=>view.top();
$('closer').onclick=()=>view.scale(.8);$('farther').onclick=()=>view.scale(1.25);
$('pointer').onclick=$('cancel').onclick=cancel;
$('pan').onclick=()=>{cancel();hand=true;$('pan').classList.add('active');$('pointer').classList.remove('active');status();};
$('grid').onclick=()=>{view.grid.visible=$('grid').classList.toggle('active');view.render();};
$('search').oninput=library;
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
  tab=b.dataset.tab;document.querySelectorAll('[data-tab]').forEach(t=>t.classList.toggle('active',b===t));
  $('search').value='';library();$('library').scrollTop=0;
});
document.onkeydown=e=>{
  if($('modal').open)return;
  const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase(),s=step();
  if(mod&&k==='s'){e.preventDefault();document.activeElement.blur();save();return;}
  if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  const commands=mod?{c:copy,v:paste,d:()=>{copy();paste();},z:()=>undo(e.shiftKey?1:-1),y:()=>undo(1)}:
    {escape:()=>{cancel();deselect();openPanel('');},home:()=>view.fit(),f:()=>view.fit(true),r:()=>transform('turn'),delete:remove,backspace:remove,
      arrowup:()=>shift(0,0,-s),arrowdown:()=>shift(0,0,s),arrowleft:()=>shift(-s,0,0),arrowright:()=>shift(s,0,0),
      q:()=>shift(0,-s,0),e:()=>shift(0,s,0)};
  if(Object.hasOwn(commands,k)){e.preventDefault();commands[k]();}
};
window.onbeforeunload=e=>{if(changes()){e.preventDefault();e.returnValue=true;}};
window.addEventListener('resize',()=>{$('deselect').hidden=!selected.size&&!isMobile();});
library();replace(map,'',null,true);
