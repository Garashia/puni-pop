import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../docs/game/physics.js';

// 120 Hz でスティックとボタンを操作する。位置・速度・取得数はシミュレーションに任せる。
function route(name, play) {
  const file = new URL(`../docs/maps/${name}.gamemap`, import.meta.url);
  const map = JSON.parse(readFileSync(file, 'utf8'));
  test(`「${map.name}」で金のしずくをすべて集めてノーミスでゴールする`, () => {
    const world = new World(map);
    const p = world.p;
    const state = () => {
      const position = [p.x, p.y, p.z].map(n => n.toFixed(2)).join(', ');
      return `${world.time.toFixed(2)} 秒、位置 (${position})、しずく ${world.gems}/${world.total}`;
    };

    function step(x = 0, z = 0) {
      const length = Math.max(1, Math.hypot(x, z));
      world.step(1 / 120, x / length, z / length);
      if (world.falls) assert.fail('落下または被弾 ' + state());
    }

    function wait(frames) {
      for (let i = 0; i < frames; i++) step();
    }

    function waitUntil(condition) {
      for (let i = 0; i < 480; i++) {
        if (condition()) return;
        step();
      }
      assert.fail('仕掛けの待ち時間を超過 ' + state());
    }

    function go(x, z, until) {
      for (let i = 0; i < 480; i++) {
        // 停止距離 v²/(2a) を見越して、目標に近づいたらスティックを戻す。
        const speed = Math.hypot(p.vx, p.vz);
        const decel = p.surface?.type === 'ice' ? 6 : p.surface ? 48 : 21;
        const lead = speed / (2 * decel);
        step(x - p.x - lead * p.vx, z - p.z - lead * p.vz);
        const arrived = p.surface && Math.hypot(x - p.x, z - p.z) < .18 && speed < 1.6;
        if (world.won || (until ? until() : arrived)) return;
      }
      assert.fail(`目標 (${x}, ${z}) に到達できません。 ` + state());
    }

    function leap(x, z, until) {
      world.jump();
      go(x, z, until);
    }

    function shoot(x, z) {
      step((x - p.x) * .05, (z - p.z) * .05);
      world.charge();
      wait(10);
      world.fire();
      wait(65);
    }

    wait(30);
    play({ world, p, go, leap, shoot, waitUntil });
    assert.ok(world.won, 'ゴール未到達 ' + state());
    assert.equal(world.falls, 0);
    assert.equal(world.gems, world.total, state());
  });
}

route('breeze', ({ p, go, leap, shoot }) => {
  go(0, -1.5);
  leap(0, -6.5);
  shoot(-1.4, -11.55);
  go(1.6, -9.2);

  // 右の島を往復したら、左のばねで高台に上がる。
  go(3.3, -6.8);
  leap(8, -6.1);
  go(6, -6.1);
  leap(2, -6.1);
  go(-3.5, -6.1);
  leap(-7.4, -6.1, () => p.vy > 14);
  go(-8.6, -11.4);
  go(-6.1, -10.5);
  leap(-2.5, -9.5);

  go(0, -11);
  shoot(0, -16);
  leap(0, -16.5);
  go(0, -27.5);
});

route('mill', ({ p, go, leap, shoot }) => {
  shoot(0, -1.2);
  go(0, -1.7);
  leap(0, -6.8);

  // 左の感圧板を踏んでから右のワープに入る。
  go(-3, -7.8);
  leap(-8, -8);
  go(-8, -9.6);
  go(-6.2, -8);
  leap(-2.5, -8);
  go(3.5, -8);
  leap(8, -8, () => p.warp > 0);
  go(11, -19.5);
  go(9, -17);

  leap(3, -17);
  shoot(0, -16);
  go(0, -17);
  go(0, -19, () => p.vy > 14);
  go(0, -25);
  go(0, -27);
});

route('soda', ({ p, go, leap, waitUntil }) => {
  // 加速床の左を通り、氷を横切って上昇気流へ。
  go(-2.2, 1.8);
  go(-2.5, -1.6);
  leap(-2.5, -8);
  leap(-7, -10);
  leap(0, -8);
  go(3, -8);
  leap(7, -8, () => p.y > 3.5 && p.vy > 0);
  go(8, -14);
  go(5.5, -16);
  leap(2, -18);
  go(2, -21);

  // 移動床の途中でしずくを取ってから崩れる床へ戻る。
  leap(7, -23, () => p.surface?.type === 'move');
  waitUntil(() => p.z <= -28.5);
  leap(-1, -29);
  leap(-1.6, -33);
  leap(0, -38);
});

route('cosmos', ({ world, p, go, leap, shoot, waitUntil }) => {
  go(0, -.6, () => p.y > 2.6);
  go(0, -5.6);
  go(-2.6, -5, () => p.x < -1.5);
  leap(-7, -7);
  leap(-2.5, -6);
  go(2.5, -5.7);
  leap(7, -7);
  leap(2.5, -8.7);

  // 回転バーを見送って移動床に乗る。
  waitUntil(() => world.time >= 8.5);
  go(0, -9.6);
  leap(0, -14, () => p.surface?.type === 'move');
  waitUntil(() => p.z <= -15.7);
  leap(0, -21);
  shoot(0, -23);
  go(0, -23.6);

  // 危険地帯を飛び越えて右の島に寄り、助走をつけてばねに着地する。
  go(1.3, -24.5);
  leap(8, -25);
  go(5, -25, () => p.x < 6.5);
  leap(0, -25, () => p.vy > 15);
  go(0, -31);
  go(0, -33.5);
  leap(0, -37);
  leap(0, -43);
});

test('各コースの入口から注目して撃つと的か木箱に当たり、右の池で全回復できる', () => {
  for (const name of ['breeze','soda','mill','cosmos']) {
    const file = new URL(`../docs/maps/${name}.gamemap`, import.meta.url);
    const w = new World(JSON.parse(readFileSync(file, 'utf8')));
    const step = (n,x=0,z=0) => { for (let i=0;i<n;i++) w.step(1/120,x,z); };
    step(20);
    assert.equal(w.pools.length, 2);
    assert.ok(w.lockOn(), name);
    const target = w.locked;
    if (name === 'breeze') assert.equal(target.type, 'switch');
    w.charge();
    step(100);
    w.fire();
    step(100);
    assert.ok(target.on || !target.alive, name);
    assert.equal(w.locked,null);
    assert.equal(w.fragments.length,1);
    assert.equal(w.p.mass,.63);
    step(60,Math.SQRT1_2,-Math.SQRT1_2);
    step(100);
    assert.equal(w.p.pool?.id,'pool-start',name);
    assert.equal(w.p.mass,1);
  }
});

route('practice', ({ go, shoot, waitUntil, world }) => {
  shoot(0,1.25);
  assert.equal(world.targets.find(o=>o.type==='enemy').alive,false);
  go(0,-2.9);
  shoot(2.4,-5.51);
  waitUntil(()=>world.targets.find(o=>o.type==='switch').on);
  go(0,-9.1);
});
