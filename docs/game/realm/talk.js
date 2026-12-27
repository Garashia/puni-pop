// Speech box, objective line and the list of drops.
export class Talk{
  constructor(el,world,audio){
    this.el=el;this.world=world;this.audio=audio;this.shown=0;this.text='';this.pick=0;
    [this.nameTag,this.body,this.choices]=[el.querySelector('b'),el.querySelector('p'),el.querySelector('.choices')];
    el.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();e.stopPropagation();this.next();});
  }
  open(d){this.el.hidden=false;this.el.classList.toggle('board',d.who?.type==='sign');this.nameTag.textContent=d.name;this.page();}
  close(){this.el.hidden=true;this.text='';}
  page(){
    const d=this.world().dialog,p=d.pages[d.i];
    this.text=typeof p==='string'?p:p.t;this.ask=p.ask||null;this.shown=0;this.pick=0;this.body.textContent='';
    this.choices.replaceChildren();this.el.classList.add('typing');this.el.classList.toggle('asking',!!this.ask);
  }
  tick(dt){
    if(this.el.hidden||this.shown>=this.text.length)return;
    const was=Math.floor(this.shown);this.shown=Math.min(this.text.length,this.shown+dt*46);
    const now=Math.floor(this.shown);if(now===was)return;
    this.body.textContent=this.text.slice(0,now);
    if(now%3===0&&/\S/.test(this.text[now-1]||''))this.audio.play('blip');
    if(now>=this.text.length)this.done();
  }
  done(){
    this.shown=this.text.length;this.body.textContent=this.text;this.el.classList.remove('typing');
    if(this.ask)this.ask.forEach((label,i)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>this.choose(i);this.choices.append(b);});
    this.mark();
  }
  mark(){[...this.choices.children].forEach((b,i)=>b.classList.toggle('on',i===this.pick));}
  choose(i){this.audio.play('click');this.world().advance(i);}
  next(){
    if(this.shown<this.text.length){this.done();return;}
    if(this.ask)return;
    this.audio.play('page');this.world().advance();
  }
  key(code){
    if(this.ask&&this.shown>=this.text.length){
      if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(code)){this.pick=(this.pick+1)%this.ask.length;this.mark();return;}
      if(['Enter','Space','KeyF'].includes(code))this.choose(this.pick);
      return;
    }
    if(['Enter','Space','KeyF','KeyJ'].includes(code))this.next();
  }
}
export function questLine(w){
  const r=w.race;
  if(r)return r.count>0?'よーい……':r.label+'　あと '+Math.max(0,Math.round(r.path.length-(r.mine||0)))+' m　'+((r.mine||0)>=r.s?'リード中！':'おいかけろ！');
  const king=w.foes.find(o=>o.type==='king'&&o.alive&&o.state!=='sleep');
  if(king)return (king.name||'キングぷんぷん')+'　'+'●'.repeat(Math.max(0,king.hp))+'○'.repeat(Math.max(0,king.max-king.hp));
  const custom=w.land.quest?.(w);if(custom)return custom;
  for(const s of Object.values(w.sets))if(s.n&&s.n<s.total)return s.label+'　'+s.n+' / '+s.total;
  return '';
}
export function dropList(w,choose,box){
  for(const o of w.gemsList){
    const b=document.createElement('button');b.className='drop '+(o.got?'got':'todo')+(w.track===o.id?' on':'');
    b.innerHTML='<svg><use href="#gem"/></svg><span></span><small></small>';
    b.children[1].textContent=o.name;b.children[2].textContent=o.got?'ゲット！':o.hint;
    b.onclick=()=>{if(!o.got)choose(o,b);};box.append(b);
  }
}
