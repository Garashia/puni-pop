// PUNI POP! — original score and effects. All sound is made in the browser.
// Each bar has a bass offset, two chord tones and an eighth-note melody.
// In the second four bars the ends of the phrases answer one octave lower.
const scores = {
  meadow: { bpm: 104, key: 60, swing: .09, bars: [
    [0, 4, 11, [12,,16,19,,16,,14]],
    [9, 12, 16, [,,12,9,,16,,]],
    [5, 9, 12, [17,,16,,12,,9,]],
    [7, 11, 14, [,,14,11,,,7,]],
  ]},
  sunset: { bpm: 91, key: 58, swing: .15, bars: [
    [5, 9, 16, [,,9,12,,16,,12]],
    [4, 7, 14, [14,,,11,7,,,]],
    [2, 5, 12, [,5,,9,,,12,14]],
    [7, 11, 17, [11,,,7,,,14,]],
  ]},
  candy: { bpm: 118, key: 62, swing: .05, bars: [
    [0, 4, 9, [16,19,,12,,,9,]],
    [5, 9, 12, [,12,17,,16,,12,]],
    [2, 5, 9, [9,,5,9,,14,,17]],
    [7, 11, 14, [,,19,,14,11,,]],
  ]},
  night: { bpm: 80, key: 57, swing: .06, bars: [
    [0, 3, 10, [,,,15,,12,,]],
    [5, 8, 12, [8,,,,7,8,,]],
    [8, 12, 15, [,,12,,15,,19,]],
    [7, 10, 14, [14,,,,10,,,]],
  ]},
};
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const victoryStart = { win: 0, through: .38, flourish: .84, victoryLand: 1.36, pose: 1.70 };
const gaps = { win: 2.7, through: .38, flourish: .42, victoryLand: .3, pose: .95,
  open: .32, boost: .28, blip: .04, grind: .05, spring: .2, coin: .07, splash: .09,
  burst: .09, land: .12, charge: .12, gem: .16, save: .36, warp: .4,
  hurtEnemy: .65, hurtSpikes: .65, hurtSpinner: .65, hurtFall: .65,
  stomp: .11, hit: .075, empty: .26, deny: .24, low: .85 };

export class Sound {
  constructor() {
    this.enabled = true;
    this.paused = false;
    this.level = 'meadow';
    this.voices = new Set();
    this.last = new Map();
    this.step = 0;
  }

  unlock() {
    this.interacted = true;
    if (!this.enabled) return;
    if (!this.ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try { this.ctx = new Audio(); } catch { return; }
      const c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = .74;
      this.master.connect(c.destination);
      this.music = c.createGain();
      this.music.gain.value = .26;
      this.music.connect(this.master);
      this.noise = c.createBuffer(1, Math.ceil(c.sampleRate * .45), c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      c.onstatechange = () => this._sync();
    }
    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      this.ctx.resume().catch(() => {});
    }
    this._sync();
  }

  setEnabled(value) {
    this.enabled = !!value;
    if (this.enabled && this.interacted) this.unlock();
    else this._sync();
  }

  pause(value) {
    if (this.paused === !!value) return;
    this.paused = !!value;
    this._sync();
  }

  theme(name) {
    if (name === this.level || !Object.hasOwn(scores, name)) return;
    this.level = name;
    this.step = 0;
    if (!this.ctx) return;
    this._cut();
    this.last.clear();
    this._resetMix();
    this.next = this.ctx.currentTime + .12;
  }

  _resetMix() {
    const g = this.music.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(.26, now, .06);
  }

  _sync() {
    const c = this.ctx;
    if (!c) return;
    if (!this.enabled || this.paused || c.state !== 'running') {
      clearInterval(this.timer);
      this.timer = null;
      this._cut();
      this.last.clear();
      this._resetMix();
    } else if (!this.timer) {
      this.next = c.currentTime + .12;
      this.timer = setInterval(() => this._tick(), 65);
    }
  }

  // Fade active voices and cancel future ones, including notes in the lookahead.
  _cut(group) {
    const now = this.ctx.currentTime;
    for (const v of this.voices) {
      if (group && v.group !== group) continue;
      const g = v.env.gain;
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(now);
      else g.cancelScheduledValues(now);
      g.setTargetAtTime(0, now, .004);
      v.source.stop(now + .022);
      this.voices.delete(v);
    }
  }

  // A rounded attack and exponential tail keep short pitch bends click-free.
  _voice(group, time, type, from, to, length, gain, attack = .006) {
    const c = this.ctx;
    const env = c.createGain();
    const source = type === 'noise' ? c.createBufferSource() : c.createOscillator();
    let freq;
    if (type === 'noise') {
      source.buffer = this.noise;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = .8;
      freq = filter.frequency;
      source.connect(filter).connect(env);
    } else {
      source.type = type;
      freq = source.frequency;
      source.connect(env);
    }
    freq.setValueAtTime(from, time);
    if (to !== from) freq.exponentialRampToValueAtTime(to, time + length * .7);
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(gain, time + attack);
    env.gain.exponentialRampToValueAtTime(.0001, time + length);
    env.connect(group === 'music' ? this.music : this.master);
    const voice = { source, env, group };
    this.voices.add(voice);
    source.onended = () => { this.voices.delete(voice); env.disconnect(); };
    source.start(time);
    source.stop(time + length + .005);
  }

  _tick() {
    if (!this.timer) return;
    const now = this.ctx.currentTime, score = scores[this.level];
    const eighth = 30 / score.bpm;
    if (this.next < now) this.next = now + .015; // Never replay a backlog.
    while (this.next < now + .16) {
      const i = this.step % 8, bar = (this.step >> 3) % 4;
      const answer = this.step >= 32;
      const [bass, a, b, melody] = score.bars[bar];
      const time = this.next + (i % 2 ? score.swing * eighth : 0);
      const note = (offset, len, vol, type = 'sine', delay = 0) => {
        const f = hz(score.key + offset);
        this._voice('music', time + delay, type, f, f, len, vol, .012);
      };
      if (i === 0 || i === 5) note(bass - 12, .72, i ? .078 : .116, 'triangle');
      if (i === 2 || (i === 6 && bar !== 3)) {
        note(a, .45, .041);
        note(b, .48, .038, 'sine', .025);
      }
      if (melody[i] != null) {
        const pitch = melody[i] - (answer && bar % 2 ? 12 : 0);
        note(pitch, .56, .078);
        note(pitch + 12, .17, .019);
      }
      if (i === 0 || i === 4) this._voice('music', time, 'sine', 163, 76, .14, .07);
      if (i % 4 === 2) this._voice('music', time, 'noise', 4300, 2400, .09, .041);
      this.next += eighth;
      this.step = (this.step + 1) % 64;
    }
  }

  play(name, combo = 1) {
    const c = this.ctx;
    if (!this.enabled || this.paused || !c || c.state !== 'running') return;
    const now = c.currentTime;
    if (now - (this.last.get(name) ?? -Infinity) < (gaps[name] ?? .055)) return;
    this.last.set(name, now);
    if (name.startsWith('hurt')) {
      this._cut('charge');
      this._cut('low');
    }
    const tone = (from, to, len, vol, delay = 0, type = 'sine', attack) =>
      this._voice(name, now + delay, type, from, to, len, vol, attack);
    const air = (from, to, len, vol) => tone(from, to, len, vol, 0, 'noise');
    const bells = (notes, dt, len, vol, delay = 0) => notes.forEach((n, i) => {
      const f = hz(n);
      tone(f, f, len, vol, delay + i * dt);
      tone(f * 2.01, f * 2, len * .32, vol * .25, delay + i * dt);
    });
    if (Object.hasOwn(victoryStart, name)) {
      // Follow the animation's actual beats, including on slow frames. Each
      // cue leaves an automatic mix recovery in case the finale is skipped.
      const g = this.music.gain, key = scores[this.level].key;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(.018, now, .024);
      g.setTargetAtTime(.26, now + 2.68 - victoryStart[name], .15);
      const chime = (intervals, dt, length, gain, delay) =>
        bells(intervals.map(i => key + i), dt, length, gain, delay);
      const pluck = (interval, length, gain, delay = 0) => {
        const f = hz(key + interval);
        tone(f, f, length, gain, delay, 'triangle', .014);
      };
      switch (name) {
        case 'win':
          this._cut('charge');
          this._cut('low');
          tone(270, 1390, .37, .067, 0, 'sine', .105);
          pluck(-7, .45, .098);
          chime([17, 21, 19, 28], .077, .4, .073);
          break;
        case 'through':
          tone(620, 3470, .278, .116, 0, 'noise', .048);
          pluck(-8, .55, .127);
          chime([16, 12, 19], .111, .435, .109);
          pluck(7, .246, .08, .306);
          break;
        case 'flourish':
          pluck(-10, .48, .104);
          tone(421, 1760, .39, .059, 0, 'sine', .13);
          chime([14, 17, 16, 21, 24], .088, .302, .092);
          break;
        case 'victoryLand':
          tone(236, hz(key - 17), .21, .209, 0, 'triangle');
          tone(171, hz(key + 7), .188, .111, .047, 'sine', .044);
          chime([11, 14], .106, .242, .099, .105);
          break;
        case 'pose':
          pluck(-12, .91, .144);
          pluck(4, .72, .077);
          pluck(7, .74, .073, .029);
          chime([16, 21, 19], .106, .411, .112);
          chime([24, 31], .054, .562, .095, .319);
          pluck(12, .62, .09, .319);
          break;
      }
      return;
    }
    switch (name) {
      case 'jump': {
        const k = [1, 1.19, 1.5][combo - 1] || 1;
        tone(224 * k, 643 * k, .19, .17);
        tone(406 * k, 297 * k, .107, .065, .074);
        break;
      }
      case 'charge':
        tone(165, 692, .87, .073, 0, 'triangle', .44);
        tone(330, 1390, .88, .037, 0, 'sine', .52);
        break;
      case 'shoot':
        this._cut('charge');
        tone(329, 72, .28, .24, 0, 'triangle');
        tone(530, 1240, .14, .078, .021);
        air(3100, 460, .19, .13);
        break;
      case 'splash':
        air(1700, 620, .14, .092);
        tone(428, 902, .09, .071);
        tone(603, 1120, .095, .054, .042);
        break;
      case 'land':
        tone(215, 87, .134, .139);
        tone(167, 294, .104, .069, .054);
        break;
      case 'burst':
        air(2140, 290, .22, .176);
        tone(386, 102, .15, .12, 0, 'triangle');
        break;
      case 'hit':
        // A quick high ping leaves space for the object breaking or gate opening.
        tone(1210, 1590, .083, .073, 0, 'triangle');
        tone(1760, 1640, .117, .052, .028);
        break;
      case 'stomp':
        tone(177, 83, .107, .16);
        tone(306, 968, .215, .126, .025, 'triangle', .051);
        tone(988, 1318, .158, .074, .127);
        break;
      case 'empty':
        tone(269, 123, .096, .13, 0, 'triangle');
        tone(213, 109, .091, .09, .083, 'triangle');
        break;
      case 'deny':
        tone(748, 489, .127, .08, 0, 'triangle');
        tone(503, 332, .132, .069, .071);
        break;
      case 'low':
        // A softer warning just after the cannon transient.
        tone(492, 464, .173, .067, .12);
        tone(370, 349, .214, .062, .24);
        break;
      case 'gem': bells([76, 83, 88], .072, .58, .118); break;
      case 'lock': bells([84, 91], .054, .145, .074); break;
      case 'soak': tone(215, 660, .33, .084); tone(315, 835, .23, .06, .11); break;
      case 'absorb': tone(320, 890, .21, .10); tone(660, 1310, .125, .069, .08); break;
      case 'full': bells([72, 79, 84, 88], .06, .39, .076); break;
      case 'coin': bells([81, 86], .044, .23, .078); break;
      case 'save': bells([69, 73, 76, 81], .107, .56, .112); break;
      case 'spring':
        tone(143, 950, .31, .18, 0, 'triangle');
        tone(858, 516, .17, .083, .148);
        break;
      case 'boost':
        air(370, 4900, .37, .16);
        tone(159, 703, .31, .118, 0, 'triangle', .053);
        break;
      case 'open': bells([67, 74, 78], .087, .52, .115); break;
      case 'warp':
        tone(145, 1288, .38, .11, 0, 'sine', .115);
        tone(1144, 213, .42, .083, .139);
        break;
      case 'hurtEnemy':
        tone(182, 620, .121, .15, 0, 'triangle', .05);
        tone(613, 137, .324, .133, .078, 'triangle', .024);
        tone(286, 102, .196, .089, .225);
        break;
      case 'hurtSpikes':
        air(4340, 1410, .114, .126);
        tone(1648, 1077, .102, .076, 0, 'triangle');
        tone(1359, 841, .127, .068, .055, 'triangle');
        tone(512, 175, .239, .108, .092);
        break;
      case 'hurtSpinner':
        for (let i = 0; i < 3; i++) {
          tone(2730, 418, .162, .137 - i * .023, i * .102, 'noise', .032);
          tone(406 - i * 73, 157 - i * 27, .141, .103 - i * .014, i * .102, 'triangle');
        }
        break;
      case 'hurtFall':
        air(1450, 340, .412, .069);
        tone(896, 123, .61, .123, 0, 'sine', .096);
        tone(398, 93, .391, .083, .224, 'triangle', .058);
        break;
      case 'fall':
        this._cut('return'); // Respawn and fall can occur in the same physics step.
        this._cut('charge');
        tone(415, 104, .46, .13, 0, 'triangle');
        tone(236, 96, .26, .084, .166);
        break;
      case 'return':
        this._cut('charge');
        tone(326, 652, .19, .108, .018);
        break;
      case 'click': tone(645, 1090, .085, .087); break;
      case 'blip': tone(620 + Math.random() * 190, 560, .05, .045, 0, 'triangle'); break;
      case 'page': tone(760, 980, .06, .06); break;
      case 'talk': bells([76, 81], .05, .16, .06); break;
      case 'notice': tone(520, 1180, .12, .1, 0, 'triangle'); break;
      case 'ping': bells([79, 86], .06, .3, .1); break;
      case 'piece': bells([74, 79, 83], .05, .3, .1); break;
      case 'reveal': bells([67, 72, 76, 79, 84, 88], .11, .7, .11); break;
      case 'rail': tone(900, 1900, .12, .08, 0, 'triangle'); air(5200, 3900, .2, .07); break;
      case 'grind': air(5900 + Math.random() * 900, 4700, .11, .028); break;
      case 'windup': tone(210, 980, .55, .12, 0, 'triangle', .3); break;
      case 'launch': air(500, 5200, .55, .2); tone(300, 1500, .5, .15, 0, 'triangle'); bells([84, 88, 91], .06, .5, .07, .08); break;
      case 'arrive': tone(480, 160, .2, .12); bells([79, 84], .06, .3, .07); break;
      case 'lift': tone(300, 520, .3, .08); break;
      case 'dive': air(900, 330, .3, .15); tone(520, 180, .22, .1); break;
      case 'ouch': tone(613, 180, .26, .14, 0, 'triangle'); tone(300, 110, .2, .1, .08); break;
      case 'slam': tone(120, 42, .34, .3, 0, 'triangle'); air(700, 160, .3, .2); break;
      case 'clank': tone(1500, 1320, .1, .09, 0, 'triangle'); break;
      case 'dizzy': for (let i = 0; i < 4; i++) tone(900 + i * 60, 620, .13, .06, i * .12); break;
      case 'kingwake': tone(160, 95, .5, .17, 0, 'triangle'); tone(240, 120, .5, .1, .1); break;
      case 'kingdown': tone(420, 60, .8, .2, 0, 'triangle'); air(1800, 200, .7, .2); bells([72, 76, 79, 84, 88], .1, .6, .1, .35); break;
      case 'count': tone(660, 660, .16, .13, 0, 'triangle'); break;
      case 'ready': bells([67, 67], .16, .2, .09); break;
      case 'winrace': bells([72, 76, 79, 84], .08, .5, .11); break;
    }
  }
}
