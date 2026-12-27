// Shared format. Position is the top of a solid or the base of a prop.
export const sizes = {
  block:[6,2,6], ice:[5,1,5], crumble:[3,.7,3], move:[4,.8,4],
  ramp:[4,2,6], crate:[1.5,1.5,1.5], gate:[5,3,.6],
  pool:[3,.12,2.5], hazard:[4,.6,4], wind:[3,6,3], spinner:[6,1,1]
};
export const solids = new Set(['block','ice','crumble','move','ramp','gate','crate']);
export const kinds = new Set([...Object.keys(sizes),...'enemy spring boost switch plate portal checkpoint gem goal sign tree flower rock flag mushroom coin windmill fence path'.split(' ')]);
function check(ok, message){ if (!ok) throw new Error(message); }
const number = (n,min=-10000,max=10000)=>Number.isFinite(n)&&n>=min&&n<=max;
export function validate(m) {
  check(m && m.version===1,'PUNI POP の version 1 を選んでください');
  check(typeof m.name==='string' && m.name.trim() && (m.author===undefined||typeof m.author==='string'),'マップ名と作者名を確認してください');
  check(['meadow','sunset','candy','night'].includes(m.theme),'テーマが不明です');
  check(Array.isArray(m.spawn) && m.spawn.length===3 && m.spawn.every(n=>number(n)),'スタート座標を確認してください');
  check(Array.isArray(m.objects) && m.objects.length<=1600,'配置できるのは1600個までです');
  const ids=new Set();
  for(const [i,o] of m.objects.entries()){
    const at='配置 '+(i+1)+' ';
    check(o && kinds.has(o.type), at+'種類が不明です');
    check(typeof o.id==='string' && o.id.trim() && !ids.has(o.id),at+'ID が空か重複しています');
    ids.add(o.id);
    for(const k of ['x','y','z','dx','dy','dz']) if(k in o||k.length===1) check(number(o[k]),at+k+' 座標が不正です');
    for(const k of ['w','h','d']) if(k in o) check(number(o[k],.05,500),at+'大きさが不正です');
    for(const k of ['text','target','channel']) if(k in o) check(typeof o[k]==='string',at+k+' は文字列です');
    if('dir' in o) check([0,90,180,270].includes(o.dir),at+'向きは90度刻みです');
    if('period' in o) check(number(o.period,.3,300),at+'周期は0.3～300秒です');
    if('power' in o) check(number(o.power,1,60),at+'強さは1～60です');
    if('color' in o) check(typeof o.color==='string'&&/^#[0-9a-f]{6}$/i.test(o.color),at+'色を確認してください');
  }
  check(Number.isInteger(m.need)&&number(m.need,0,m.objects.filter(o=>o.type==='gem').length),'必要数に対して金のしずくが足りません');
  check(m.objects.some(o=>o.type==='goal'),'ゴールを追加してください');
  return m;
}
