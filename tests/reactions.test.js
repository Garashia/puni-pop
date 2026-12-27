import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../docs/game/physics.js';

const dt = 1 / 120;
const item = (type, fields = {}) => ({ type, id: type, x: 0, y: 0, z: 0, ...fields });
const floor = (w = 50) => item('block', { w, d: 40 });

function scene(...objects) {
  const events = [];
  const world = new World({
    name: '衝突と復帰の試験場', theme: 'meadow', version: 1, need: 0, spawn: [0, 0, 0],
    objects: [...objects, item('goal', { x: 15, z: 15 })]
  }, (name, data) => {
    // 位置は通知時に記録し、その後の移動と区別する。
    events.push({ name, cause: data?.cause, point: [data?.x, data?.y, data?.z] });
  });
  for (let i = 0; i < 30; i++) world.step(dt);
  assert.equal(world.hurt, null);
  return { world, events, count: name => events.filter(e => e.name === name).length };
}

function runIntoDanger(world) {
  for (let i = 0; i < 360; i++) {
    world.step(dt, 1, 0);
    if (world.hurt) return;
  }
  assert.fail('危険箇所を通過しても被弾や落下が発生しない');
}

for (const [cause, objects] of [
  ['enemy', [floor(), item('enemy', { x: 5, dx: 0 })]],
  ['hazard', [floor(), item('hazard', { x: 5, w: 2, d: 4 })]],
  ['spinner', [floor(), item('spinner', { x: 5, w: 4, period: 6 })]],
  ['fall', [floor(6)]]
]) {
  test(`${cause} で一度だけミスを数え、演出後に無敵状態で復帰する`, () => {
    const { world, events, count } = scene(...objects);
    runIntoDanger(world);
    assert.equal(world.falls, 1);
    assert.equal(world.hurt.cause, cause);
    assert.equal(count('hurt'), 1);
    assert.equal(count('return'), 0);
    const impact = events.find(e => e.name === 'hurt');
    assert.equal(impact.cause, cause);
    assert.ok(impact.point.every(Number.isFinite));
    assert.ok(impact.point[0] > 1, '衝突地点の代わりにスタート地点が記録された');

    for (let i = 0; i < 60; i++) world.step(dt);
    assert.ok(world.hurt, '0.5 秒経つ前に演出が終了した');
    assert.equal(count('return'), 0);
    let respawnFrame;
    for (let i = 61; i <= 100; i++) {
      world.step(dt);
      if (!world.hurt && !respawnFrame) respawnFrame = i;
    }
    assert.ok(Math.abs(respawnFrame * dt - .72) <= dt);
    assert.equal(world.hurt, null);
    assert.equal(world.falls, 1);
    assert.equal(count('hurt'), 1);
    assert.equal(count('return'), 1);
    const sequence = events.map(e => e.name).filter(s => ['hurt', 'pop', 'return'].includes(s));
    assert.deepEqual(sequence, ['hurt', 'pop', 'return']);
    assert.ok(world.p.inv > 0);
    assert.equal(world.p.x, 0);
    assert.equal(world.p.z, 0);
  });
}

test('敵に横からぶつかると進行方向の逆へ弾かれ、重力で上昇から落下に変わる', () => {
  const { world } = scene(floor(), item('enemy', { x: 5, dx: 0 }));
  runIntoDanger(world);
  const { x, y } = world.p;
  for (let i = 0; i < 6; i++) world.step(dt);
  assert.equal(world.p.x, x, '衝突直後の静止中に横へ移動した');
  assert.equal(world.p.y, y);
  for (let i = 0; i < 9; i++) world.step(dt);
  assert.ok(world.p.x < x && world.p.y > y);
  assert.ok(world.p.vy > 0);
  let peak = world.p.y;
  for (let i = 0; i < 60; i++) {
    world.step(dt);
    peak = Math.max(peak, world.p.y);
  }
  assert.ok(world.hurt);
  assert.ok(world.p.vy < 0 && world.p.y < peak);
});

test('被弾で照準とため撃ちが解除され、演出中の操作は体の動きにも復帰後にも影響しない', () => {
  function collide() {
    const run = scene(floor(), item('enemy', { x: 5, dx: 0 }));
    const w = run.world;
    w.lockOn(w.index.get('enemy'));
    w.charge();
    assert.ok(w.locked && w.p.charging);
    runIntoDanger(w);
    assert.equal(w.locked, null);
    assert.equal(w.p.charging, false);
    return run;
  }
  const { world: w, count } = collide();
  const control = collide().world;
  for (let i = 0; i < 100; i++) {
    if (w.hurt) {
      w.lockOn(w.index.get('enemy'));
      assert.equal(w.locked, null);
      w.jump();
      w.charge();
      w.fire();
      w.step(dt, 0, -1);
    } else {
      w.step(dt);
    }
    control.step(dt);
    for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'mass']) {
      assert.equal(w.p[key], control.p[key], `${i} ステップ目の ${key} が入力で変化した`);
    }
    assert.equal(w.p.charging, false);
  }
  assert.equal(count('jump'), 0);
  assert.equal(count('shoot'), 0);
  assert.equal(w.shots.length, 0);
  assert.equal(w.hurt, null);
  w.jump();
  w.step(dt);
  assert.ok(w.p.vy > 0, '復帰後にジャンプできない');
});

test('被弾後は最後の中間地点に戻り、回収した金のしずくは保持する', () => {
  const { world, count } = scene(floor(), item('gem', { x: 2 }),
    item('checkpoint', { x: 4 }), item('hazard', { x: 8, w: 1 }));
  runIntoDanger(world);
  assert.equal(count('save'), 1);
  for (let i = 0; i < 100; i++) world.step(dt);
  assert.equal(world.p.x, 4);
  assert.equal(world.gems, 1);
  assert.equal(world.index.get('gem').alive, false);
});

test('復帰直後の無敵時間を過ぎると同じ危険箇所で再び被弾する', () => {
  const { world, count } = scene(floor(), item('hazard', { x: 3, w: 2, d: 4 }));
  runIntoDanger(world);
  for (let i = 0; i < 100; i++) world.step(dt);
  for (let i = 0; i < 46; i++) world.step(dt, 1, 0);
  for (let i = 0; i < 25; i++) world.step(dt);
  assert.ok(world.p.inv > 0 && world.p.x > 2 && world.p.x < 4);
  assert.equal(world.falls, 1);
  for (let i = 0; i < 90 && !world.hurt; i++) world.step(dt);
  assert.equal(world.hurt?.cause, 'hazard');
  assert.equal(count('hurt'), 2);
  assert.equal(world.falls, 2);
});

test('回転バーに触れると、その位置の接線方向へ弾かれる', () => {
  const { world } = scene(floor(), item('spinner', { x: 5, w: 4, period: 6 }));
  runIntoDanger(world);
  const { x, z } = world.p;
  for (let i = 0; i < 24; i++) world.step(dt);
  const bar = world.index.get('spinner');
  const dx = world.p.x - x, dz = world.p.z - z;
  assert.ok(Math.hypot(dx, dz) > .2);
  assert.ok(Math.abs(dx * (x - bar.x) + dz * (z - bar.z)) < 1e-6);
});

test('上から敵を踏んで跳ね返ると stomp が一度だけ発生し、被弾しない', () => {
  const { world, count } = scene(floor(), item('enemy', { x: 5.2, dx: 0 }));
  world.jump();
  let descended = false;
  for (let i = 0; i < 120 && world.index.get('enemy').alive; i++) {
    if (world.p.vy < 0) descended = true;
    world.step(dt, 1, 0);
  }
  assert.equal(world.index.get('enemy').alive, false);
  assert.ok(descended && world.p.vy > 0);
  assert.equal(count('stomp'), 1);
  assert.equal(count('hurt'), 0);
  assert.equal(world.hurt, null);
  assert.equal(world.falls, 0);
});

test('弾で敵、スイッチ、木箱に当てると標的ごとに hit が一度だけ発生する', () => {
  for (const target of [
    item('enemy', { z: -6, dx: 0 }), item('switch', { z: -6 }),
    item('crate', { z: -6, y: 1.5 })
  ]) {
    const { world, count } = scene(floor(), target);
    world.charge();
    world.fire();
    for (let i = 0; i < 90; i++) world.step(dt);
    const object = world.index.get(target.id);
    assert.ok(target.type === 'switch' ? object.on : !object.alive);
    assert.equal(count('hit'), 1, target.type);
    assert.equal(count('stomp'), 0);
    assert.equal(count('hurt'), 0);
  }
});
