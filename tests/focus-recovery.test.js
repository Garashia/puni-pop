import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../docs/game/physics.js';

const item = (type, fields = {}) => ({ type, id: type, x: 0, y: 0, z: 0, ...fields });
const pool = (fields = {}) => item('pool', { w: 3, d: 2.5, power: 60, ...fields });
function advance(world, frames, x = 0, z = 0) {
  for (let i = 0; i < frames; i++) world.step(1 / 120, x, z);
}

function arena(...objects) {
  const world = new World({
    name: '照準と回復の試験場', theme: 'meadow', version: 1, spawn: [0, 0, 0], need: 0,
    objects: [
      item('block', { id: 'floor', w: 100, d: 100 }),
      item('goal', { x: 40, z: 40 }), ...objects
    ]
  });
  advance(world, 30);
  return world;
}

test('正面の標的をロックし、横に走っても追い続け、手動で解除できる', () => {
  const w = arena(item('switch', { z: -8 }), item('gem', { z: -3 }));
  const button = w.index.get('switch');
  w.lockOn();
  assert.equal(w.locked, button);
  advance(w, 80, 1);
  assert.ok(w.p.x > 3);
  const aim = w.aim();
  assert.equal(aim.o, button);
  assert.ok(Number.isFinite(aim.dy) && aim.d > 8);
  w.unlock();
  assert.equal(w.locked, null);
});

test('指定した標的から次へ切り替えると、範囲外の敵と装飾を除外する', () => {
  const w = arena(
    item('switch', { x: -2, z: -8 }), item('crate', { x: 2, z: -7, y: 1.5 }),
    item('enemy', { dx: 0, z: -30 }), item('tree', { z: -2 })
  );
  const box = w.index.get('crate'), button = w.index.get('switch');
  w.lockOn(box);
  assert.equal(w.locked, box);
  w.cycleLock();
  assert.equal(w.locked, button);
  w.cycleLock();
  assert.equal(w.locked, box);
  for (const id of ['tree', 'enemy']) {
    w.unlock();
    w.lockOn(w.index.get(id));
    assert.equal(w.locked, null);
  }
});

test('壁越しにロックできず、移動後に射線が遮られるとロックが外れる', () => {
  const w = arena(item('enemy', { z: -10, dx: 0 }),
    item('block', { x: 2.5, z: -5, w: 2.4, d: 1, y: 3, h: 3 }));
  const enemy = w.index.get('enemy');
  w.lockOn();
  assert.equal(w.locked, enemy);
  advance(w, 80, 1);
  advance(w, 60);
  assert.equal(w.locked, null);
  w.lockOn(enemy);
  assert.equal(w.locked, null);
  assert.equal(w.aim(), null);
  const front = arena(item('switch', { z: -8 }), item('block', { z: -4, y: 4, h: 4, d: 1 }));
  front.lockOn();
  assert.equal(front.locked, null);
  assert.equal(front.aim(), null);
});

test('薄い壁の奥は狙えず、低い斜面の上を通る射線は遮らない', () => {
  const target = item('enemy', { z: -9, dx: 0 });
  const thin = arena(target, item('block', { z: -3.24, y: 2, h: 2, d: .05 }));
  thin.lockOn();
  assert.equal(thin.locked, null);
  // 斜面の上端はプレイヤーより高いが、手前の低い側を横切る線は通る。
  const ramp = item('ramp', { dir: 90, x: 1.6, z: -5, w: 4, d: 3, y: 2, h: 2 });
  const low = arena(target, ramp);
  low.lockOn();
  assert.equal(low.locked, low.index.get('enemy'));
  const high = arena(target, { ...ramp, dir: 270 });
  high.lockOn();
  assert.equal(high.locked, null);
});

test('標的から離れたときとワープしたときにロックを解除する', () => {
  const target = item('switch', { z: -10 });
  const far = arena(target);
  far.lockOn();
  assert.ok(far.locked);
  advance(far, 270, 0, 1);
  assert.equal(far.locked, null);
  const warp = arena(target, item('portal', { x: 3, target: 'flag' }), item('flag', { x: 8 }));
  warp.lockOn();
  assert.ok(warp.locked);
  advance(warp, 60, 1);
  assert.ok(warp.p.warp > 0);
  assert.equal(warp.locked, null);
});

test('作動したスイッチと壊れた箱からロックが外れ、再選択もできない', () => {
  for (const obj of [item('switch', { z: -6 }), item('crate', { z: -6, y: 1.5 })]) {
    const w = arena(obj);
    const target = w.index.get(obj.id);
    w.lockOn(target);
    assert.equal(w.locked, target);
    w.charge();
    w.fire();
    advance(w, 90);
    assert.ok(obj.type === 'switch' ? target.on : !target.alive);
    assert.equal(w.locked, null);
    w.lockOn(target);
    assert.equal(w.locked, null);
    assert.equal(w.aim(), null);
  }
});

test('横移動する敵の現在地より進行方向に先回りして当てる', () => {
  const w = arena(item('enemy', { x: -3, z: -11, dx: 6, period: 4 }));
  const enemy = w.index.get('enemy');
  w.lockOn(enemy);
  w.charge();
  advance(w, 60);
  assert.equal(w.locked, enemy);
  const startX = enemy.x;
  const preview = w.shotPlan();
  w.fire();
  const shot = w.shots[0];
  for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'r']) {
    assert.equal(shot[key], preview[key], '照準の予測と実弾の初期状態が一致しない');
  }
  // 発射時の敵を通る直線より、敵の移動方向（+X）へ狙いをずらす。
  const crossingX = shot.x + shot.vx * (enemy.z - shot.z) / shot.vz;
  assert.ok(crossingX > startX + .5);
  advance(w, 100);
  assert.equal(enemy.alive, false);
  assert.equal(w.locked, null);
});

test('残量40%で撃てるが20%を下回らず、自動回復は次の一発分で止まる', () => {
  const w = arena();
  w.p.mass = .399;
  w.charge();
  w.fire();
  assert.equal(w.shots.length, 0);
  w.p.mass = .4;
  w.charge();
  w.fire();
  assert.equal(w.shots.length, 1);
  assert.equal(w.p.mass, .2);
  advance(w, 120);
  assert.equal(w.p.mass, .2, '発射後すぐに自動回復した');
  advance(w, 120 * 19);
  assert.equal(w.p.mass, .4);
  w.charge();
  w.fire();
  assert.equal(w.shots.length, 1);
  assert.equal(w.p.mass, .2);
});

test('一発分以上が残っているときは待っても増えず、コインで回復する', () => {
  const w = arena(item('coin', { x: 4 }));
  w.charge();
  w.fire();
  const after = w.p.mass;
  assert.ok(after > .4 && after < 1);
  advance(w, 600);
  assert.equal(w.p.mass, after);
  advance(w, 80, 1);
  assert.equal(w.coins, 1);
  assert.ok(w.p.mass > after && w.p.mass <= 1);
});

test('回復池の内側で接地中だけ毎秒60%回復し、満タンで止まる', () => {
  const w = arena(pool());
  w.p.mass = .45;
  advance(w, 60);
  assert.ok(Math.abs(w.p.mass - .75) < 1e-8);
  const before = w.p.mass;
  w.jump();
  advance(w, 60);
  assert.equal(w.p.surface, null);
  assert.equal(w.p.mass, before);
  advance(w, 180);
  assert.equal(w.p.mass, 1);
});

test('回復池の外接長方形の角では回復しない', () => {
  const w = arena(pool({ x: 1.4, z: 1.2 }));
  w.p.mass = .5;
  advance(w, 120);
  assert.equal(w.p.mass, .5);
});

test('回復池の設定値が反映され、別の階の池や重なった池で二重に回復しない', () => {
  const w = arena(pool({ power: 20 }), pool({ id: 'overlap', power: 20 }),
    pool({ id: 'above', y: 4, power: 60 }));
  w.p.mass = .5;
  advance(w, 120);
  assert.ok(Math.abs(w.p.mass - .7) < 1e-8);
  const below = arena(pool({ y: -4 }));
  below.p.mass = .5;
  advance(below, 120);
  assert.equal(below.p.mass, .5);
});

test('木箱への着弾で手前の床に残った体の一部を歩いて一度だけ吸収する', () => {
  const w = arena(item('crate', { z: -6, y: 1.5 }),
    item('block', { y: -4, w: 10, d: 16 }));
  w.charge();
  w.fire();
  const after = w.p.mass;
  advance(w, 60);
  assert.equal(w.index.get('crate').alive, false);
  assert.equal(w.shots.length, 0);
  assert.equal(w.fragments.length, 1);
  const { x, y, z, amount } = w.fragments[0];
  assert.ok(Math.abs(x) < .5 && Math.abs(z + 6) < 1.5);
  assert.ok(y >= 0 && y < .8, '下層の床や空中に出現した');
  assert.ok(amount > 0);
  advance(w, 115, 0, -1);
  assert.equal(w.fragments.length, 0);
  assert.ok(w.p.mass > after);
  assert.ok(Math.abs(w.p.mass - Math.min(1, after + amount)) < 1e-8);
  const absorbed = w.p.mass;
  advance(w, 120, 0, 1);
  assert.equal(w.p.mass, absorbed);
});

test('足場の外に撃っても、最後に通った足場の内側に破片が残る', () => {
  const w = new World({
    name: '孤島', theme: 'meadow', version: 1, spawn: [0, 0, 0], need: 0,
    objects: [item('block', { d: 8, w: 8 }), item('goal', { x: 3, z: 3 })]
  });
  advance(w, 30);
  w.charge();
  w.fire();
  advance(w, 210);
  assert.equal(w.fragments.length, 1);
  const f = w.fragments[0];
  assert.ok(f.z < -2 && f.z > -4);
  advance(w, 60, 0, -1);
  assert.equal(w.fragments.length, 0);
  assert.equal(w.p.mass, 1);
  assert.equal(w.falls, 0);
});

test('移動床に落とした破片も床と同じ距離だけ移動する', () => {
  const w = arena(
    item('move', { z: -6, y: .24, w: 6, d: 4, period: 4, dx: 3 }),
    item('switch', { z: -6, y: .24 })
  );
  w.charge();
  w.fire();
  advance(w, 70);
  assert.equal(w.fragments.length, 1);
  const tile = w.index.get('move');
  const fragment = w.fragments[0];
  const offset = fragment.x - tile.x;
  const start = fragment.x;
  advance(w, 140);
  assert.ok(fragment.x > start + 1);
  assert.ok(Math.abs(fragment.x - tile.x - offset) < 1e-8);
});

test('反射時には破片を出さず、弾が消えたときに一発分だけ残す', () => {
  const w = arena(item('block', { z: -4, w: 8, d: 1, y: 3, h: 3 }));
  w.charge();
  advance(w, 120);
  w.fire();
  const amount = 1 - w.p.mass;
  advance(w, 20);
  assert.ok(w.shots[0].vz > 0);
  assert.equal(w.fragments.length, 0);
  advance(w, 180);
  assert.equal(w.fragments.length, 1);
  assert.ok(Math.abs(w.fragments[0].amount - amount) < 1e-8);
  w.returnToStart();
  assert.equal(w.fragments.length, 0);
  assert.equal(w.p.mass, 1);
});

test('手動照準は正面の的への補正を外し、指定した方向に発射したら解除する', () => {
  const w = arena(item('switch', { z: -7 }));
  w.charge();
  w.manual = { x: .6, z: -.8, slope: -.23 };
  advance(w, 20);
  assert.equal(w.aim(), null);
  const { vx, vy, vz } = w.shotPlan();
  w.fire();
  assert.equal(w.manual, null);
  assert.ok(vx > 0 && vy < 0 && vz < 0);
  advance(w, 45);
  assert.equal(w.index.get('switch').on, false);
  const [f] = w.fragments;
  assert.ok(f.x > .45 && f.z < -.45);
});

test('弾で星コインを取っても体の消費は残り、破片を回収できる', () => {
  const w = arena(item('coin', { z: -2 }), item('switch', { z: -5 }));
  w.lockOn();
  w.charge();
  w.fire();
  advance(w, 100);
  assert.equal(w.coins, 1);
  assert.equal(w.p.mass, .8);
  assert.equal(w.fragments.length, 1);
  advance(w, 67, 0, -1);
  assert.equal(w.fragments.length, 0);
  assert.equal(w.p.mass, 1);
});
