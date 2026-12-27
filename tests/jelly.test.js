import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../docs/game/physics.js';
import { Jelly } from '../docs/game/jelly.js';

// 描画メッシュの輪郭上で接地点・胴の両端・頭頂の動きを測る。
function measure(body) {
  const base = body.sample(0, 0, 0);
  const crown = body.sample(0, 1.15, 0);
  const width = body.sample(.7, .428, 0).x - body.sample(-.7, .428, 0).x;
  const depth = body.sample(0, .428, .7).z - body.sample(0, .428, -.7).z;
  return {
    height: crown.y - base.y, width, depth, bottom: base.y,
    leanX: crown.x - base.x, leanZ: crown.z - base.z
  };
}

function setup() {
  const world = new World({
    version: 1, name: '弾力試験', theme: 'meadow', need: 0, spawn: [0, 0, 0],
    objects: [
      { type: 'block', id: 'floor', x: 0, y: 0, z: 0, w: 200, d: 200 },
      // Refill between shots to isolate repeated deformation from the ammo limit.
      { type: 'pool', id: 'supply', x: 0, y: 0, z: 0, w: 200, d: 200, power: 60 },
      { type: 'goal', id: 'goal', x: 90, y: 0, z: 90 }
    ]
  });
  const body = new Jelly();
  // 静止中の呼吸と着地の揺れを区別するため、同時刻の静止モデルと比較する。
  const reference = new Jelly();
  const idlePlayer = { surface: true, vx: 0, vy: 0, vz: 0, fx: 0, fz: -1, mass: 1 };
  const idle = () => measure(reference);
  function step(x = 0, z = 0) {
    world.step(1 / 120, x, z);
    body.step(1 / 120, world.p);
    reference.step(1 / 120, idlePlayer);
    return measure(body);
  }
  for (let i = 0; i < 240; i++) step();
  return { world, body, step, idle, rest: measure(body) };
}

function recovered(rest, now) {
  for (const key of ['height', 'width', 'depth', 'leanX', 'leanZ']) {
    assert.ok(Math.abs(now[key] - rest[key]) < .02, `${key} が静止時の値に戻らない`);
  }
}

test('通常ジャンプの着地で縦につぶれ、前後左右に広がってから弾み返す', () => {
  const { world, body, step, idle, rest } = setup();
  assert.ok(rest.height > .85 && rest.height < 1.3);
  assert.ok(rest.width > 1.15 && rest.depth > 1.15);
  world.jump();
  step();
  assert.equal(world.p.surface, null);
  const landing = [];
  for (let i = 0; i < 360; i++) {
    const shape = step();
    if (!world.p.surface) continue;
    landing.push({ ...shape, delta: shape.height - idle().height });
    assert.ok(shape.bottom >= -.02, '底面が床を突き抜けた');
    for (const side of [-1, 1]) {
      assert.ok(body.sample(side * .29, .013, 0).y >= -.02);
      assert.ok(body.sample(0, .013, side * .29).y >= -.02);
    }
  }
  assert.ok(landing.length > 200);
  const first = landing.slice(0, 36);
  const low = first.reduce((a, b) => a.height < b.height ? a : b);
  assert.ok(low.height < rest.height * .9, '着地直後の圧縮が小さい');
  assert.ok(first.some(s => s.width > rest.width * 1.04 && s.depth > rest.depth * 1.04));
  assert.ok(landing.slice(first.indexOf(low) + 1, 96).some(s => s.delta > .04));
  recovered(idle(), landing.at(-1));
});

test('急停止すると頭が進行方向に流れ、反対側へ揺れ戻って静止する', () => {
  for (const [x, z] of [[1, 0], [0, -1]]) {
    const { world, body, step, idle, rest } = setup();
    for (let i = 0; i < 120; i++) step(x, z);
    const drift = [];
    for (let i = 0; i < 160; i++) {
      const s = step();
      if (Math.hypot(world.p.vx, world.p.vz) === 0) {
        drift.push((s.leanX - rest.leanX) * x + (s.leanZ - rest.leanZ) * z);
      }
    }
    const peak = Math.max(...drift);
    assert.ok(peak > .04, '停止直後の慣性が小さい');
    assert.ok(drift.slice(drift.indexOf(peak)).some(n => n < -.01), '揺れ戻りがない');
    for (let i = 0; i < 120; i++) step();
    recovered(idle(), measure(body));
  }
});

test('ためた側がふくらみ、発射直後に同じ場所がへこむ', () => {
  const { world, body, step, idle } = setup();
  // 初期の照準は -Z。断面の中心を引くことで体全体の傾きと区別する。
  const radiusDifference = () => {
    const [front, center, back] = [-.7, 0, .7].map(z => body.sample(0, .428, z).z);
    return (center - front) - (back - center);
  };
  world.charge();
  for (let i = 0; i < 120; i++) step();
  assert.ok(radiusDifference() > .03);
  assert.ok(measure(body).height < idle().height * .85);
  world.fire();
  const wave = [];
  for (let i = 0; i < 240; i++) {
    step();
    wave.push(radiusDifference());
  }
  assert.ok(Math.min(...wave.slice(0, 24)) < -.03);
  assert.ok(Math.abs(wave.at(-1)) < .005);
});

test('方向転換、ため撃ち、空中反動と着地を繰り返しても表面が発散しない', () => {
  const { world, body, step, idle } = setup();
  const directions = [[1, 0], [0, -1], [-1, 0], [0, 1]];
  let shots = 0;
  for (let frame = 0; frame < 3600; frame++) {
    const phase = frame % 300;
    if (phase === 0) world.charge();
    if (phase === 70) world.jump();
    if (phase === 110) {
      world.fire();
      if (world.p.airshot) shots++;
    }
    const shape = step(...directions[Math.floor(frame / 150) % 4]);
    assert.ok(shape.height > .2 && shape.width > .4 && shape.depth > .4);
    for (const [r, y] of [[.49, .057], [.7, .428], [.48, .933], [0, 1.15]]) {
      const a = (frame % 24) * Math.PI / 12;
      const p = body.sample(r * Math.cos(a), y, r * Math.sin(a));
      assert.ok(Math.hypot(p.x, p.y, p.z) < 3, `${frame} ステップ目で頂点の位置が異常`);
    }
  }
  assert.equal(shots, 12);
  assert.equal(world.falls, 0);
  for (let i = 0; i < 360; i++) step();
  recovered(idle(), measure(body));
});

test('つまんで離すと足元を保ちながら頭部が反対側へ揺れ戻る', () => {
  for (const softness of [.65, 1, 1.28]) {
    const j = new Jelly(softness), p = {vx:0,vy:0,vz:0,surface:{},mass:1};
    const run = () => { j.step(1/120,p); return measure(j); };
    j.poke(.3,.2);
    j.tug(.95,0,.9);
    for(let n=0;n<100;n++)run();
    assert.ok(run().leanX>.25 && run().height>1.38);
    j.release();
    const stretch=Array.from({length:200},run);
    assert.ok(stretch.some(o=>o.leanX<-.025));
    assert.ok(stretch.every(o=>o.bottom===0));
    assert.ok(Math.abs(stretch.at(-1).leanX)<.01);
  }
});
