// Placement rules for a finished land: nothing floats, sinks, or blocks
// something else. Returns readable complaints; an empty list is a pass.
const stand={enemy:.35,king:.35,npc:.25,sign:.25,checkpoint:.3,spring:.3,switch:.3,plate:.3,launch:.8,portal:.4,goal:.3,boost:.6};
const solidThings=['npc','sign','checkpoint','spring','switch','launch','goal','portal'];
export function audit(land,{ignore=()=>false}={}){
  const out=[],C=land.collider,fields=land.fields||[];
  const say=(o,m)=>{if(!ignore(o,m))out.push(`${o.id||o.kind} (${[o.x,o.y,o.z].map(n=>n.toFixed(1)).join(', ')}): ${m}`);};
  const movers=land.objects.filter(o=>['mover','crumble','crate'].includes(o.type));
  const cast=(o,h,max)=>C.ray(o.x+o.up[0]*h,o.y+o.up[1]*h,o.z+o.up[2]*h,-o.up[0],-o.up[1],-o.up[2],max,{});
  const near=[0,0,0];
  const clearance=(o,h,r)=>{
    const x=o.x+o.up[0]*h,y=o.y+o.up[1]*h,z=o.z+o.up[2]*h;let best=r;
    for(const i of C.near(x,y,z,r)){C.closest(i,x,y,z,near);best=Math.min(best,Math.hypot(near[0]-x,near[1]-y,near[2]-z));}
    return best;
  };
  for(const o of land.objects){
    if(o.y<land.abyss)say(o,'below the world');
    const onBox=movers.some(m=>Math.hypot(m.x-o.x,m.z-o.z)<Math.max(m.w,m.d)&&Math.abs(m.y-o.y)<1.5);
    if(o.type in stand&&!onBox){
      const g=cast(o,1,4),gap=g?g.d-1:Infinity;
      if(gap>stand[o.type])say(o,`floats ${gap===Infinity?'over nothing':gap.toFixed(2)+' m'}`);
      if(gap<-.45)say(o,`buried ${(-gap).toFixed(2)} m`);
      const roof=C.ray(o.x+o.up[0]*.4,o.y+o.up[1]*.4,o.z+o.up[2]*.4,...o.up,1.2,{});
      if(roof)say(o,'no headroom');
    }
    if(['coin','gem','piece'].includes(o.type)&&!onBox){
      if(clearance(o,.62,.5)<.22)say(o,'inside a wall');
      if(!o.air&&!cast(o,.6,14)&&!(land.rails||[]).some(r=>r.path.nearest(o.x,o.y,o.z).d<3)&&!(land.waters||[]).some(w=>w.inside(o.x,o.z)))say(o,'hangs over the void');
    }
    if(['npc','sign'].includes(o.type)&&clearance(o,.75,.5)<.2)say(o,'stands in a wall');
  }
  const list=land.objects.filter(o=>solidThings.includes(o.type)&&!(o.type==='npc'&&o.hidden));
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j];if(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1.5)say(a,'overlaps '+(b.name||b.id));
  }
  const spots=land.objects.filter(o=>['npc','sign','checkpoint','spring','switch','gem','launch','goal'].includes(o.type));
  for(const p of land.props){
    if(p.kind==='tuft'||p.kind==='flower')continue;
    const g=C.ray(p.x+p.up[0]*.9*0+p.up[0]*.05,p.y+p.up[1]*.35,p.z+p.up[2]*.05,-p.up[0],-p.up[1],-p.up[2],3,{});
    if(!g)say({...p,id:p.kind},'prop without ground');
    for(const o of spots)if(!o.hidden&&Math.hypot(o.x-p.x,o.y-p.y,o.z-p.z)<(['tree','bigtree','pine','snowpine'].includes(p.kind)?1.5:.9)*Math.max(1,p.scale))say(o,'overlaps '+p.kind);
  }
  const ids=new Set();for(const o of land.objects){if(ids.has(o.id))say(o,'duplicate id');ids.add(o.id);}
  if(!land.objects.some(o=>o.type==='goal'))out.push('no goal');
  return out;
}
