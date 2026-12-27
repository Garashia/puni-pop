import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../docs/game/physics.js';

const dt = 1 / 120;
const wall = { type: 'block', id: 'wall', x: 0, y: 3, z: -4, w: 8, h: 4, d: .4 };
function launch(charge, objects, fx = 0, fz = -1) {
  const events = [];
  const world = new World({
    name: '反射の試験場', version: 1, theme: 'meadow', spawn: [0, 0, 0], need: 0,
    objects: [...objects, { type: 'goal', id: 'goal', x: 30, y: 0, z: 30 }]
  }, name => events.push(name));
  world.charge();
  Object.assign(world.p, { charge, fx, fz });
  world.fire();
  const shot = world.shots[0];
  function advance(frames = 1) {
    for (let i = 0; i < frames; i++) world.projectiles(dt);
  }
  function hit() {
    for (let i = 0; i < 200 && shot.life > 0 && !shot.impact; i++) advance();
  }
  return { world, shot, advance, hit, events };
}

test('ため率80%から一度だけ跳ね、変形が戻った後の次の壁で弾ける', () => {
  const walls = [wall, { ...wall, id: 'rear', z: 5 }];
  const low = launch(.799, walls);
  low.hit();
  assert.deepEqual(low.events, ['shoot', 'splash']);
  const { world, shot, events, hit, advance } = launch(.8, walls);
  const speed = -shot.vz;
  hit();
  assert.deepEqual(events, ['shoot', 'bounce']);
  assert.equal(shot.impact, .2);
  assert.ok(shot.vz > 0 && shot.vz < speed);
  assert.ok(shot.z > wall.z + wall.d / 2 + shot.r);
  advance(12);
  assert.ok(Math.abs(shot.impact - .1) < 1e-8);
  advance(13);
  assert.equal(shot.impact, 0);
  assert.equal(world.shots.length, 1);
  advance(80);
  assert.deepEqual(events, ['shoot', 'bounce', 'splash']);
  assert.equal(world.shots.length, 0);
});

test('斜めに撃った弾は壁に沿う速度を保った向きで反射する', () => {
  const { shot, hit } = launch(1, [wall], .6, -.8);
  hit();
  assert.ok(shot.vz > 0);
  assert.ok(Math.abs(shot.vx / shot.vz - .75) < 1e-8);
});

test('四方向の45度の坂で水平に飛ぶ弾が上方へ跳ねる', () => {
  for (const [dir, x, z] of [[0, 0, -1], [90, 1, 0], [180, 0, 1], [270, -1, 0]]) {
    const ramp = { ...wall, type: 'ramp', x: x * 5, y: 3.4, z: z * 5, dir, w: 4, d: 4 };
    const { shot, hit, advance, events } = launch(1, [ramp], x, z);
    hit();
    assert.ok(shot.vy > 20 && Math.hypot(shot.vx, shot.vz) < 1.5, dir + '度');
    advance(6);
    assert.deepEqual(events, ['shoot', 'bounce']);
  }
});

test('床と天井は鉛直方向を反転させる', () => {
  for (const sign of [-1, 1]) {
    const { shot, hit, events } = launch(1, [{ ...wall, z: 0, y: sign > 0 ? 6 : 0, d: 30 }]);
    shot.vy = sign * 10;
    hit();
    assert.deepEqual(events, ['shoot', 'bounce']);
    assert.ok(shot.vy * sign < 0 && shot.vz < 0);
  }
});

test('最大ため撃ちでも木箱は壊れ、弾は跳ね返らない', () => {
  const { world, hit, events } = launch(1, [{ ...wall, type: 'crate' }]);
  hit();
  assert.deepEqual(events, ['shoot', 'hit', 'burst', 'splash']);
  assert.equal(world.index.get('wall').alive, false);
  assert.equal(world.shots.length, 0);
});

test('反射弾でも背後のスイッチを作動させられる', () => {
  const target = { type: 'switch', id: 'target', x: 0, y: 0, z: 3, channel: 'red' };
  const { world, advance, events } = launch(1, [wall, target]);
  advance(90);
  assert.deepEqual(events, ['shoot', 'bounce', 'hit', 'open', 'splash']);
  assert.ok(world.index.get('target').on);
});
