import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../docs/game/physics.js';

const dt = 1 / 120;
const cues = ['win', 'through', 'flourish', 'victoryLand', 'pose'];
const position = p => [p.x, p.y, p.z];
const result = w => [w.time, w.gems, w.coins, w.falls, ...position(w.p)];

// 固定したカメラ方向や原点への依存を検出できるよう、高台の途中にリングを置く。
function course(x, z, { need = 0, extra = [], edge = false } = {}) {
  const goal = { type: 'goal', id: 'ring', x: 2, y: 3, z: -4 };
  const floor = { type: 'block', id: 'floor', x: edge ? -2 : 2, y: 3, z: -4,
    w: edge ? 8.5 : 30, d: 30, h: 2 };
  let frame = 0;
  const events = [];
  const world = new World({
    name: 'ゴール演出', version: 1, theme: 'meadow', need,
    spawn: [goal.x - x * 6, goal.y, goal.z - z * 6],
    objects: [floor, goal, ...extra]
  }, name => {
    if (cues.includes(name)) events.push({ name, frame });
  });
  function step(dx = 0, dz = 0) {
    frame++;
    world.step(dt, dx, dz);
  }
  for (let i = 0; i < 30; i++) step();
  assert.equal(world.finish, null);
  assert.equal(world.won, false);
  function enter(jumping = false) {
    for (let i = 0; i < 160 && !world.won; i++) {
      if (jumping && i === 24) world.jump();
      step(x, z);
    }
    assert.equal(world.won, true);
    const f = world.finish;
    assert.equal(f.goal, world.index.get('ring'));
    assert.equal(f.age, 0);
    assert.equal(f.done, false);
    assert.ok(Number.isFinite(f.yaw));
    assert.notEqual(f.hero, world.p);
  }
  return { world, goal, events, step, enter };
}

test('必要数に届かない間はリングを通り過ぎても演出が始まらず、回収して戻ると始まる', () => {
  const { world, events, step } = course(1, 0, {
    need: 1, extra: [{ type: 'gem', id: 'drop', x: 6, y: 3, z: -4 }]
  });
  for (let i = 0; i < 135; i++) step(1, 0);
  assert.ok(world.p.x > 3.45);
  assert.equal(world.gems, 0);
  assert.equal(world.won, false);
  assert.equal(world.finish, null);
  assert.equal(events.length, 0);
  for (let i = 0; i < 30; i++) step(1, 0);
  assert.equal(world.gems, 1);
  for (let i = 0; i < 140 && !world.won; i++) step(-1, 0);
  assert.ok(world.finish);
  assert.deepEqual(events.map(e => e.name), ['win']);
});

test('ゴール後の2.8秒間に演出の通知が順に一度ずつ届き、操作しても成績は変わらない', () => {
  const { world, events, step, enter } = course(1, 0, {
    need: 1, extra: [
      { type: 'coin', id: 'coin', x: -3, y: 3, z: -4 },
      { type: 'gem', id: 'drop', x: -1, y: 3, z: -4 },
      { type: 'gem', id: 'extra', x: 3, y: 3, z: -4 },
      { type: 'coin', id: 'bonus', x: 3, y: 3, z: -4 },
      { type: 'hazard', id: 'danger', x: 4, y: 3, z: -4, w: 1, d: 2, h: 1 }
    ]
  });
  enter();
  const frozen = result(world);
  assert.ok(world.time > 0);
  assert.equal(world.gems, 1);
  assert.equal(world.coins, 1);
  let completed;
  for (let i = 1; i <= 600; i++) {
    if (i % 60 === 1) {
      world.jump();
      world.charge();
      world.fire();
    }
    step(1, 0);
    assert.deepEqual(result(world), frozen);
    assert.equal(world.shots.length, 0);
    assert.equal(world.p.charging, false);
    assert.equal(world.p.queue, 0);
    if (world.finish.done && !completed) completed = i * dt;
  }
  assert.equal(world.finish.done, true);
  assert.ok(Math.abs(completed - 2.8) < dt + 1e-8);
  assert.ok(Math.abs(world.finish.age - 2.8) < 1e-8);
  assert.deepEqual(events.map(e => e.name), cues);
  const schedule = [0, .38, .84, 1.36, 1.70];
  events.forEach(({ name, frame }, i) => {
    const seconds = (frame - events[0].frame) * dt;
    assert.ok(Math.abs(seconds - schedule[i]) < dt + 1e-8, `${name} の発生時刻 ${seconds}`);
  });
});

for (const [side, x, z, jump] of [
  ['右', -1, 0, false], ['左', 1, 0, false], ['奥', 0, 1, false],
  ['手前', 0, -1, false], ['斜め手前', .6, -.8, true]
]) {
  test(`${side}から${jump ? 'ジャンプして' : '走って'}入り、リング中央を抜けて反対側に着地する`, () => {
    const { world, goal, step, enter } = course(x, z);
    enter(jump);
    if (jump) assert.ok(world.p.y > goal.y + .5 && !world.p.surface);
    const entry = position(world.p);
    let highest = -Infinity;
    for (let i = 1; i <= 360; i++) {
      step();
      const actor = world.finish.hero;
      assert.ok([...position(actor), actor.vy].every(Number.isFinite));
      if (i === Math.round(.38 / dt)) {
        assert.ok(Math.hypot(actor.x - goal.x, actor.z - goal.z) < .05);
        assert.ok(Math.abs(actor.y - goal.y - 1.38) < .08);
        assert.ok(!actor.surface);
      }
      if (i * dt > .38) highest = Math.max(highest, actor.y);
    }
    const actor = world.finish.hero;
    assert.ok(highest > goal.y + 1.48);
    assert.ok((actor.x - goal.x) * x + (actor.z - goal.z) * z > 0);
    assert.ok(Math.abs(actor.y - goal.y) < .01);
    assert.ok(Math.abs(actor.vy) < .01 && actor.surface);
    assert.deepEqual(position(world.p), entry);
    assert.equal(world.finish.done, true);
  });
}

test('リングの直後が崖でも足場に着地し、ゴール後の落下ミスにならない', () => {
  const { world, step, enter } = course(1, 0, { edge: true });
  enter();
  for (let i = 0; i < 400; i++) step();
  const actor = world.finish.hero;
  const floor = world.index.get('floor');
  assert.ok(actor.x <= floor.x + floor.w / 2 && actor.x >= floor.x - floor.w / 2);
  assert.ok(Math.abs(actor.y - floor.y) < .01);
  assert.ok(world.finish.done && !world.hurt);
  assert.equal(world.falls, 0);
});

test('リングの先に壁があるときは手前に着地して小さく跳ね戻る', () => {
  const wall = { type: 'block', id: 'wall', x: 3.5, y: 6, z: -4, w: 2, h: 3, d: 4 };
  const { world, step, goal, enter } = course(1, 0, { extra: [wall] });
  enter();
  let landed = false, bounced = false;
  for (let frame = 1; frame <= 360; frame++) {
    step();
    const actor = world.finish.hero;
    assert.ok(actor.x <= wall.x - wall.w / 2);
    if (frame * dt > 1.36 && actor.surface && Math.abs(actor.y - goal.y) < .01) landed = true;
    if (landed && !actor.surface && actor.y > goal.y + .1) bounced = true;
  }
  assert.ok(landed && bounced);
  assert.ok(world.finish.hero.surface);
  assert.ok(Math.abs(world.finish.hero.y - goal.y) < .01);
});
