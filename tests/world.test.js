import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { World, top } from '../docs/game/physics.js';
import { kinds, validate } from '../docs/game/schema.js';

// 仮想時間で進める。実際の描画速度や端末の時計には依存しない。
const dt = 1 / 120;
const item = (type, props = {}) => ({ type, id: type, x: 0, y: 0, z: 0, ...props });
const floor = () => item('block', { id: 'floor', w: 100, d: 100 });
const map = (objects = [], overrides = {}) => ({
  version: 1, name: '試験場', theme: 'meadow', spawn: [0, 0, 0], need: 0,
  objects: [...objects, item('goal', { x: 40, z: 40 })], ...overrides
});
const arena = (...objects) => new World(map([floor(), ...objects]));

function advance(world, frames, x = 0, z = 0) {
  for (let i = 0; i < frames; i++) world.step(dt, x, z);
}

function until(world, condition, x = 0, z = 0, limit = 240) {
  for (let i = 0; i < limit; i++) {
    world.step(dt, x, z);
    if (condition(world.p)) return;
  }
  assert.fail(`条件を満たさないまま ${limit} ステップ経過`);
}

test('全パーツの読み込みと日本語メタデータの保持', () => {
  const objects = [...kinds].map((type, i) => item(type, { x: 5 + i }));
  const data = map([], { objects, author: '作り手', note: '拡張情報' });
  const snapshot = JSON.stringify(data);
  const world = new World(data);
  assert.equal(world.index.size, kinds.size);
  advance(world, 60, 1);
  assert.equal(JSON.stringify(data), snapshot);
});

test('同梱マップに開始直後の落下や行き先・連動先の欠落がない', () => {
  const dir = new URL('../docs/maps/', import.meta.url);
  const files = readdirSync(dir).filter(name => name.endsWith('.gamemap')).sort();
  assert.ok(files.length > 0);
  for (const name of files) {
    const world = new World(JSON.parse(readFileSync(new URL(name, dir), 'utf8')));
    advance(world, 240);
    assert.equal(world.falls, 0, name);
    assert.ok(world.p.surface, name);
    assert.equal(world.won, false, name);
    for (const obj of world.objects) {
      if (obj.type === 'portal') {
        assert.ok(obj.target !== obj.id && world.index.has(obj.target), name + ' ' + obj.id);
      }
      if (obj.type === 'gate') {
        assert.ok(world.objects.some(o => o.channel === obj.channel &&
          (o.type === 'switch' || o.type === 'plate')), name + ' ' + obj.id);
      }
    }
  }
});

test('マップの形式・座標・必要数・ゴールを検証する', () => {
  for (const props of [
    { version: 2 }, { name: ' ' }, { author: 1 }, { theme: 'unknown' },
    { spawn: [0, 0] }, { spawn: [0, 10001, 0] }, { objects: [] },
    { need: -1 }, { need: 0.5 }, { need: 2 }
  ]) {
    assert.throws(() => validate(map([item('gem')], props)), JSON.stringify(props));
  }
  const fill = Array.from({ length: 1599 }, (_, i) => item('rock', { id: String(i) }));
  assert.doesNotThrow(() => validate(map(fill)));
  assert.throws(() => validate(map([...fill, item('tree')])), /1600/);
});

test('ID重複・不正な寸法・非数・未対応の種類を拒否する', () => {
  for (const props of [
    { id: 'goal' }, { id: '' }, { type: 'unknown' }, { x: '0' }, { y: NaN },
    { z: Infinity }, { dx: null }, { w: 0 }, { h: -1 }, { d: 501 },
    { period: 0 }, { power: 61 }, { dir: 45 }, { color: '#abc' },
    { text: 1 }, { channel: true }, { target: [] }
  ]) {
    assert.throws(() => validate(map([item('block', props)])), JSON.stringify(props));
  }
  assert.doesNotThrow(() => validate(map([item('move', {
    x: -10000, y: 10000, w: 0.05, d: 500, period: 0.3, dir: 270, color: '#fF0088'
  })])));
});

test('倒し量で速度が変わり、斜め入力でも最高速度を超えない', () => {
  function speed(x, z) {
    const world = arena();
    advance(world, 90, x, z);
    return Math.hypot(world.p.vx, world.p.vz);
  }
  const half = speed(0.5, 0), full = speed(1, 0);
  assert.ok(half > 0 && half < full);
  assert.ok(Math.abs(speed(1, 1) - full) < 1e-8);
});

test('走って着地に合わせて3回跳ぶと頂点が上がり、停止後は初段に戻る', () => {
  const world = arena();
  advance(world, 60, 1);
  let previous = 0;
  for (let stage = 1; stage <= 3; stage++) {
    world.jump();
    let height = 0;
    until(world, p => {
      height = Math.max(height, p.y);
      return p.surface;
    }, 1);
    assert.equal(world.p.combo, stage);
    assert.ok(height > previous);
    assert.ok(world.p.squash < 0);
    previous = height;
  }
  advance(world, 60);
  world.jump();
  advance(world, 1);
  assert.equal(world.p.combo, 1);
});

test('足場を離れた直後と着地直前のジャンプ入力を受け付ける', () => {
  const edge = new World(map([item('block')]));
  until(edge, p => p.surface);
  until(edge, p => !p.surface, 1);
  advance(edge, 4, 1);
  edge.jump();
  advance(edge, 1, 1);
  assert.ok(edge.p.vy > 0);

  const buffered = arena();
  advance(buffered, 30);
  buffered.jump();
  until(buffered, p => p.vy < 0 && p.y < 0.5);
  buffered.jump();
  until(buffered, p => p.surface);
  advance(buffered, 1);
  assert.ok(buffered.p.vy > 0);
});

test('壁にぶつかると止まり、壁を蹴れば逆方向へ飛ぶ', () => {
  const world = arena(item('block', { x: 3, w: 1, h: 6, y: 6 }));
  advance(world, 15);
  world.jump();
  until(world, p => p.wall > 0, 1);
  assert.ok(world.p.x < 2.5);
  assert.equal(world.p.vx, 0);
  world.jump();
  advance(world, 1, 1);
  assert.ok(world.p.vx < 0 && world.p.vy > 0);
});

test('ため撃ちは弾が大きく速くなり、体積を多く使う。池の外では消費分を維持する', () => {
  const tap = arena(), held = arena();
  for (const world of [tap, held]) {
    advance(world, 30);
    world.charge();
    if (world === held) advance(world, 120);
    world.fire();
    assert.equal(world.shots.length, 1);
    world.charge();
    world.fire();
    assert.equal(world.shots.length, 1);
  }
  assert.ok(held.shots[0].r > tap.shots[0].r);
  assert.ok(held.shots[0].vz < tap.shots[0].vz);
  assert.ok(held.p.mass < tap.p.mass && tap.p.mass < 1);
  const spent=held.p.mass;
  advance(held, 240);
  assert.equal(held.shots.length, 0);
  assert.equal(held.p.mass, spent);
  assert.equal(held.fragments.length, 1);
});

test('空中の発射反動で浮き直すのは着地まで1回', () => {
  const world = arena();
  advance(world, 30);
  world.jump();
  until(world, p => p.vy < 0);
  world.charge();
  world.fire();
  assert.ok(world.shots[0].vz < 0 && world.p.vz > 0 && world.p.vy > 0);
  until(world, p => !p.cool);
  assert.equal(world.p.surface, null);
  const vy = world.p.vy;
  world.charge();
  world.fire();
  assert.equal(world.shots.length, 2);
  assert.equal(world.p.vy, vy);
  until(world, p => p.surface);
  assert.equal(world.p.airshot, false);
});

test('射線を遮る箱を壊してスイッチを撃つと、同じチャンネルの扉だけが開く', () => {
  const world = arena(
    item('crate', { z: -3, y: 1.5 }),
    item('switch', { z: -8, channel: '赤' }),
    item('gate', { z: -12, y: 3, channel: '赤' }),
    item('gate', { id: 'other', z: -14, y: 3, channel: '青' })
  );
  advance(world, 30);
  assert.equal(world.aim().o.type, 'crate');
  world.charge();
  world.fire();
  advance(world, 70);
  assert.equal(world.index.get('crate').alive, false);
  assert.equal(world.index.get('gate').alive, true);
  assert.equal(world.aim().o.type, 'switch');
  world.charge();
  world.fire();
  advance(world, 90);
  assert.equal(world.index.get('switch').on, true);
  assert.equal(world.index.get('gate').alive, false);
  assert.equal(world.index.get('other').alive, true);
});

test('壁の裏のスイッチには照準も弾も届かない', () => {
  const world = arena(item('block', { z: -3, y: 3, h: 3, d: 1 }), item('switch', { z: -6 }));
  advance(world, 30);
  assert.equal(world.aim(), null);
  world.charge();
  world.fire();
  advance(world, 60);
  assert.equal(world.index.get('switch').on, false);
  assert.equal(world.shots.length, 0);
});

test('弾は途中のコインを回収して敵を倒す', () => {
  const world = arena(item('coin', { z: -3 }), item('enemy', { z: -6, dx: 0 }));
  advance(world, 30);
  world.charge();
  world.fire();
  advance(world, 60);
  assert.equal(world.coins, 1);
  assert.equal(world.index.get('enemy').alive, false);
  assert.equal(world.shots.length, 0);
});

test('斜面の高い端、中央、低い端が4方向とも一致する', () => {
  const offsets = [[0, -3], [2, 0], [0, 3], [-2, 0]];
  offsets.forEach(([x, z], i) => {
    const ramp = item('ramp', { dir: i * 90, w: 4, d: 6, h: 2, y: 5 });
    assert.equal(top(ramp, { x, z }), 5);
    assert.equal(top(ramp, { x: 0, z: 0 }), 4);
    assert.equal(top(ramp, { x: -x, z: -z }), 3);
  });
});

test('移動床は乗ったスライムを運び、1周期後に元の位置へ戻る', () => {
  const world = new World(map([item('move', { dx: 4, dy: 2, dz: -3, period: 2 })]));
  advance(world, 30);
  world.charge();
  for (const [x, y, z] of [[4, 2, -3], [0, 0, 0]]) {
    advance(world, 120);
    assert.equal(world.p.surface.id, 'move');
    assert.ok(Math.hypot(world.p.x - x, world.p.y - y, world.p.z - z) < 1e-8);
  }
});

test('崩れる床は時間がたつと消えて復帰する', () => {
  const world = new World(map([item('crumble'), item('block', { y: -3 })]));
  world.charge();
  const tile = world.index.get('crumble');
  until(world, p => p.surface === tile);
  until(world, () => !tile.alive);
  until(world, p => p.surface?.type === 'block');
  advance(world, 360);
  assert.equal(tile.alive, true);
});

test('氷の上では同じ速さから止まるまでの距離が長くなる', () => {
  const stopDistance = type => {
    const world = new World(map([item(type, { w: 100 })]));
    advance(world, 240, 1);
    const start = world.p.x;
    until(world, p => p.vx === 0);
    return world.p.x - start;
  };
  assert.ok(stopDistance('ice') > stopDistance('block'));
});

test('ばねと上昇気流で浮き上がり、加速床は指定方向に押し出す', () => {
  for (const type of ['spring', 'wind']) {
    const world = arena(item(type, { power: 15 }));
    advance(world, 30);
    assert.ok(world.p.y > 0.5 && world.p.vy > 0, type);
    assert.equal(world.p.surface, null);
  }
  const boost = arena(item('boost', { dir: 90, power: 12 }));
  advance(boost, 20);
  assert.ok(boost.p.x > 1 && Math.abs(boost.p.z) < 1e-8);
});

test('感圧板は通過後も扉を開いたままにし、看板の文は離れると消える', () => {
  const world = arena(item('plate', { channel: '青' }),
    item('gate', { y: 3, x: 10, channel: '青' }), item('sign', { text: 'ひらけ！' }));
  advance(world, 10);
  assert.equal(world.sign, 'ひらけ！');
  advance(world, 80, 1);
  assert.equal(world.sign, null);
  assert.equal(world.index.get('gate').alive, false);
});

test('回転バーの先端に触れると復帰し、無敵時間中に再度触れても失敗数は増えない', () => {
  const world = arena(item('spinner', { w: 6, x: 2.8 }));
  advance(world, 30);
  assert.equal(world.falls, 1);
  assert.ok(world.p.inv > 0);
});

test('ワープ直後は出口側のポータルで即座に戻されない', () => {
  const world = arena(item('portal', { id: 'in', target: 'out' }),
    item('portal', { id: 'out', x: 10, target: 'in' }));
  advance(world, 60);
  assert.equal(world.p.x, 10);
  assert.ok(world.p.warp > 0);
});

test('危険地帯で失敗しても中間地点と取得済みのしずくが残る', () => {
  const world = arena(item('gem', { x: 2 }), item('checkpoint', { x: 4 }),
    item('hazard', { x: 8, w: 1 }));
  until(world, () => world.falls === 1, 1);
  assert.equal(world.hurt.cause, 'hazard');
  until(world, () => !world.hurt);
  assert.equal(world.p.x, 4);
  assert.ok(world.p.inv > 0);
  assert.equal(world.gems, 1);
  assert.equal(world.index.get('gem').alive, false);
});

test('必要数を満たせば未回収のしずくがあってもクリアし、結果が確定する', () => {
  const events = [];
  const world = new World(map([], {
    need: 1, objects: [floor(), item('goal'), item('gem', { x: 4 }),
      item('gem', { id: 'extra', x: -6 })]
  }), type => events.push(type));
  advance(world, 30);
  assert.equal(world.won, false);
  until(world, () => world.gems === 1, 1);
  until(world, () => world.won, -1);
  const finish = world.time;
  advance(world, 120, -1);
  assert.equal(world.time, finish);
  assert.equal(world.gems, 1);
  assert.equal(world.total, 2);
  assert.equal(events.filter(type => type === 'win').length, 1);
});
