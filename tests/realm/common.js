// Checks that every large world has to pass, whatever its theme.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Realm} from '../../docs/game/realm/sim.js?v=5';
import {audit} from './audit.js';
import {Bot} from './bot.js';

export {test,assert,Bot};
export const flat=(o,p)=>Math.hypot(o.x-p.x,o.y-p.y,o.z-p.z);

export function common(land,{npcs=6,signs=3,span=250}={}){
  const name=land.info.name,r=new Realm(land,()=>{});
  test(name+': nothing floats, is buried or overlaps',()=>assert.deepEqual(audit(land),[]));
  test(name+': is large and inhabited',()=>{
    const all=['x','y','z'].map(k=>land.objects.map(o=>o[k]));
    assert.ok(Math.max(...all.map(v=>Math.max(...v)-Math.min(...v)))>span);
    assert.ok(land.objects.filter(o=>o.type==='npc').length>=npcs);
    assert.ok(land.objects.filter(o=>o.type==='sign').length>=signs);
  });
  test(name+': moving things are in place before the first step',()=>{
    const w=new Realm(land,()=>{}),all=[...w.objects.filter(o=>o.type==='mover'),...w.rollers],was=all.map(o=>({x:o.x,y:o.y,z:o.z}));
    w.step(1/120,0,0);all.forEach((o,i)=>assert.ok(flat(o,was[i])<.3,o.id));
  });
  test(name+': its drops and coins add up',()=>{
    assert.ok(r.gemsList.length>=land.info.need+3);
    assert.equal(new Set(r.gemsList.map(g=>g.id)).size,r.gemsList.length);
    for(const g of r.gemsList)assert.ok(g.name&&g.hint,g.id);
    assert.ok(land.objects.filter(o=>o.type==='coin').length>=land.coinGoal*1.1,'spare coins for the coin drop');
  });
  test(name+': everybody has something to say, before and after',()=>{
    const later=new Realm(land,()=>{},{drops:r.gemsList.map(g=>g.id),time:1,coins:0,falls:0});
    for(const w of [r,later])for(const o of w.objects.filter(o=>o.talk)){
      const t=typeof o.talk==='function'?o.talk(w):o.talk,pages=Array.isArray(t)?t:t.pages;
      assert.ok(pages.length&&pages.every(p=>(typeof p==='string'?p:p.t).length>2),o.id);
      // Three lines on a phone.
      for(const p of pages)assert.ok((typeof p==='string'?p:p.t).length<=66,o.id+': '+(p.t||p));
    }
  });
  test(name+': the goal ring needs enough drops',()=>{
    const b=new Bot(land),g=b.r.objects.find(o=>o.type==='goal');
    b.warp([g.x,g.y+.2,g.z]);b.wait(1);assert.equal(b.r.won,false);
    b.r.gems=land.info.need;b.wait(1);assert.equal(b.r.won,true);
  });
  test(name+': a saved run resumes with its drops',()=>{
    const id=r.gemsList[0].id,b=new Bot(land,{drops:[id],time:12.5,coins:7,falls:1});
    assert.deepEqual(b.got(),[id]);assert.deepEqual(b.r.snapshot(),{drops:[id],time:12.5,coins:7,falls:1});
  });
}
