// レースの物理・AI・アイテム（描画に依存しない）
import { clamp, lerp, damp, sat, smooth, mod, wrapPi, rng, TAU } from './util.js';
import { CLASSES, VEHICLES } from './data.js';
import { waveAt, SCENES } from './tracks.js';
import { PERSONA } from './data.js';

const G = 30, HITR = 1.15;
export const DRIFT_T = [.85, 1.9, 3.2];
/* オンラインの子機が自分で先に動かしてよいアイテム（自分にだけ効くもの） */
const SELF = new Set(['boost', 'triple', 'shield', 'tail', 'magnet', 'ghost', 'mirror', 'decoy', 'spring', 'rocket', 'bell']);
const DRIFT_BOOST = [.75, 1.35, 2.2];
export const HOLD = new Set(['ball', 'homing', 'oil']);
let R = rng(Date.now());
export const seedSim = s => { R = rng(s); };

export function statsOf(char, veh) { return char.st.map((v, i) => clamp(v + veh.st[i], 1, 6)); }

class Kart {
  constructor(id, cfg, race) {
    Object.assign(this, { id, char: cfg.char, veh: cfg.veh, name: cfg.name || cfg.char.name, isPlayer: !!cfg.isPlayer, auto: !cfg.isPlayer, rival: !!cfg.rival, paint: cfg.paint, assist: cfg.assist, wing: !!VEHICLES.find(v => v.id === cfg.veh).glide, kit: cfg.kit });
    const s = this.st = statsOf(cfg.char, VEHICLES.find(v => v.id === cfg.veh)), m = race.cls.mul;
    this.vmax = (36.4 + s[0] * .55) * m; this.acc = 11.5 + s[1] * 1.7; this.turn = (1.0 + s[2] * .055) * lerp(1, m, .75); this.weight = .75 + s[3] * .12; this.offm = .47 + s[3] * .035;
    this.x = this.y = this.z = 0; this.yaw = 0; this.v = 0; this.vy = 0; this.kx = this.kz = 0; this.i = 0; this.total = 0; this.lap = 0;
    this.steer = 0; this.drift = 0; this.charge = 0; this.level = 0; this.boost = 0; this.boostPow = 1; this.air = 0; this.grounded = true; this.vis = 0; this.pitch = this.roll = 0; this.hop = 0;
    this.spin = 0; this.inv = 0; this.shield = 0; this.slow = 0; this.rocket = 0; this.item = null; this.itemN = 0; this.roul = 0; this.rescue = 0; this.trick = 0; this.slip = 0; this.stuck = 0; this.place = id + 1;
    this.finished = false; this.time = 0; this.laps = []; this.lapStart = 0; this.sf = {}; this.input = { steer: 0, gas: 1, brake: 0, drift: false, item: false }; this.pd = false; this.pi = false;
    this.ai = { off: R.range(-2.2, 2.2), skill: R.range(-.022, .018) + (cfg.rlv || 0) * .006, t: R.range(0, 3), useT: 0, dz: 0, wob: R.range(0, 9) }; this.wheel = 0; this.surf = 'road'; this.lat = 0; this.goodI = 0; this.wrong = 0; this.gap = 0; this.coins = 0; this.hold = null; this.glide = 0; this.stall = 0; this.startPress = null; this.wet = 0;
    this.per = PERSONA[cfg.char.per] || PERSONA.tech; this.team = cfg.team ?? null; this.rlv = cfg.rlv || 0; this.parts = cfg.tune || null; this.tailw = this.magnet = this.ghost = this.mirror = this.decoyT = 0; this.decoy = 0; this.score = 0; this.life = 3; this.out = false; this.hitT = -99; this.ai.mis = 0; this.ai.mt = R.range(4, 14);
    if (cfg.tune) { const q = cfg.tune; this.vmax *= 1 + .006 * (q.top || 0); this.acc *= 1 + .035 * (q.acc || 0); this.turn *= 1 + .018 * (q.hand || 0); this.weight *= 1 + .07 * (q.wt || 0); this.offm += .022 * (q.off || 0); this.chg = 1 + .05 * (q.drift || 0); this.gl = q.glide || 0; } else { this.chg = 1; this.gl = 0; }
    this.en = 0; this.tempest = 0; this.wp = -1; this.combo = 0; this.comboT = 0; this.lvT = 0; this.sec = 11; this.secN = 0; this.jam = 0; this.outT = 0; this.ringT = 0; this.ovT = 0; this.lane = 0;
    this.ropeT = this.bombT = this.bell = this.bombC = 0; this.ropeO = this.bombO = 0; this.spr = 0; this.stat = { top: 0, drift: 0, perfect: 0, combo: 0, pass: 0, hits: 0, glide: 0, dist: 0, ring: 0 };
  }
}

export class Race {
  constructor({ track, entries, laps = 3, cls = 1, mode = 'race', rule = null, assist = false, wind = false, storm = false, items = true, wet = 0, cpLeft = 0, me = null, guest = false }) {
    /* n=経過コマ数 guest=オンラインの子機（判定はホストが行う） re=巻き戻して計算し直している間 */ this.n = 0; this.guest = guest; this.re = false; this.net = me != null;
    Object.assign(this, { track, laps, mode, rule, assist, cls: CLASSES[cls], t: 0, clock: -4.2, state: 'count', events: [], shots: [], traps: [] });
    this.karts = entries.map((e, i) => new Kart(i, e, this)); this.players = this.karts.filter(k => k.isPlayer); if (!this.players.length) this.players = [this.karts[0]]; this.humans = this.players; if (me != null) this.players = [this.karts[me]]; this.player = this.players[0]; this.coins = track.coins.map(c => ({ ...c, t: 0 })); this.hazAll = track.haz.map(h => ({ ...h, st: 0, t: 0 })); this.haz = this.hazAll.filter(h => !h.lap); this.lead = 0; this.useItems = items; this.stormMode = storm; this.storming = false; track.open = false; track.windOn = false; track.erupt = false; const sc = SCENES[track.def.id]; this.scn = sc && rule !== 'arena' && !track.def.gen ? { i: (track.def.reverse ? 1 - sc[0] : sc[0]) * track.N, lead: sc[1] / track.main.ds, name: sc[2], dur: sc[3], t: -1, lap: laps < 2 || rule === 'drift' || mode === 'free' ? 0 : 1, wi: 0 } : null; for (const c of track.cuts) c.was = undefined; for (const r of track.ramps) r.lit = false; this.drafts = track.drafts; const wa = R.range(0, Math.PI * 2); this.wind = { on: wind, a: wa, s: wind ? R.range(.35, .7) : 0, ta: wa, ts: .5, next: R.range(16, 24), warned: false };
    this.zones = []; this.wetK = wet; this.alive = entries.length; this.outNext = 26; this.strongT = -99; this.limit = rule === 'drift' ? 95 : rule === 'arena' ? 150 : 0; this.finishedN = 0; if (rule === 'check') this.cp = { left: 18 + cpLeft, n: 0, next: 1, bonus: 0 }; this.orbs = items ? track.orbs.map(o => ({ ...o, t: 0 })) : [];
    this.karts.forEach((k, i) => {
      const per = track.def.hw > 7.8 ? 4 : 3, row = Math.floor(i / per), col = i % per, n = this.karts.length;
      const back = -(8 + row * 7.2 + col * 1.5) / track.main.ds, lat = n === 1 ? 0 : (col - (per - 1) / 2) * (track.def.hw * 1.45 / per);
      this.place(k, mod(back, track.N), lat); k.total = back;
    });
    if (mode === 'free') { this.state = 'go'; this.clock = 0; }
    if (mode === 'time') { this.player.item = 'triple'; this.player.itemN = 3; }
    this.rank();
  }
  /* 海の中：空へは飛ばず、泡のカプセルに入って海流に乗る */
  bubble(k) { k.bub = 2.8; this.addBoost(k, 2.6, 1); this.gain(k, 10, 'sky'); this.ev('bubble', k); }
  /* 見せ場：近づいた選手がいたら1レースに1度だけ始める */
  scene(dt) {
    const c = this.scn, T = this.track; if (c.t >= c.dur) return;
    if (c.t < 0) { if (this.state === 'count' || this.guest) return; for (const k of this.humans) { if (k.lap < c.lap || k.finished || k.out || k.total < 0) continue; const d = T.delta(k.i, c.i); if (d > 0 && d < c.lead) { c.t = 0; c.k = k; c.wi = mod(k.i - 20 / T.main.ds, T.N); if (T.def.id === 'volcano' && this.mode !== 'time' && this.mode !== 'free') { T.erupt = true; for (const q of T.cuts) if (q.storm) q.was = true; } this.ev('scene', k, { name: c.name, id: T.def.id }); break; } } return; }
    c.t += dt; if (T.def.id === 'aqua') { const v = clamp(34 + (T.delta(c.wi, c.k.i) * T.main.ds + 27) * .5, 14, 54); c.wi = mod(c.wi + v * dt / T.main.ds, T.N); if (this.mode !== 'time' && c.t > 2 && c.t < c.dur - 2) for (const k of this.karts) if (Math.abs(T.delta(c.wi, k.i) * T.main.ds + 20) < 26 && k.sf.road && !k.finished && !k.out) k.tailw = Math.max(k.tailw, .3); }
  }
  ev(type, k, d) { if (this.re) return; this.events.push({ type, k, ...d }); }
  place(k, i, lat, lift = 0) { const p = this.track.main.point(i, lat); k.x = p.x; k.z = p.z; k.y = p.y + lift; k.yaw = p.yaw; k.i = i; k.v = 0; k.vy = 0; k.kx = k.kz = 0; k.drift = 0; k.charge = 0; k.vis = 0; this.track.surface(k.x, k.z, k, k.sf); k.prevProg = k.sf.prog; }
  step(dt) {
    this.n++; this.t += dt; const prev = this.clock; this.clock += dt;
    if (this.state === 'count') { for (const s of [-3, -2, -1]) if (prev < s && this.clock >= s) this.ev('count', null, { n: -s }); if (this.clock >= 0) { this.state = 'go'; this.ev('go'); for (const k of this.karts) if (k.auto) { const q = R(); if (q < .16) this.addBoost(k, 1.3, 1); else if (q < .5) this.addBoost(k, .7, 1); else if (q > .96) { k.stall = .9; this.ev('stall', k); } } else if (k.startPress != null) { const p = k.startPress; if (p > -.24) { this.addBoost(k, 1.7, 1.05); this.ev('startdash', k, { l: 2 }); } else if (p > -.6) { this.addBoost(k, .85, .9); this.ev('startdash', k, { l: 1 }); } else { k.stall = 1.1; this.ev('stall', k); } } } }
    if (this.rule) this.judge(dt); this.blow(dt); for (const k of this.karts) { if (k.out) continue; if (k.auto) this.think(k, dt); this.move(k, dt); this.windUse(k, dt); }
    if (this.scn) this.scene(dt); this.hazards(dt); this.collide(dt); this.bombs(dt); this.items(dt); this.pickCoins(dt); this.rank();
  }
  /* ---- 風：向きと強さはゆっくり変わり、3秒前に予告する ---- */
  blow(dt) {
    const w = this.wind; if (!w.on || this.state === 'count') return; w.next -= dt;
    if (!w.warned && w.next < 3) { w.warned = true; { const T = this.track, q = R(), g = T.cuts.find(c => c.storm), rp = T.ramps.find(r => r.wind); w.na = q < .34 && g && !T.gateOpen(g) ? g.yaw + R.range(-.35, .35) : q < .62 && rp && !rp.lit ? rp.yaw + R.range(-.35, .35) : w.ta + (R() < .5 ? -1 : 1) * R.range(.9, 2.4); } w.ns = this.storming ? R.range(.85, 1) : R.range(.38, .8); this.ev('windwarn', null, { a: w.na }); }
    if (w.next <= 0) { w.ta = w.na; w.ts = w.ns; w.next = this.storming ? R.range(9, 14) : R.range(16, 26); w.warned = false; this.ev('windshift'); }
    { const T = this.track; T.windOn = true; T.windAt = w; for (const c of T.cuts) if (c.storm) { const o = T.gateOpen(c); if (o !== c.was) { if (c.was !== undefined && !T.open) this.ev('gate', null, { c, o }); c.was = o; } } for (const r of T.ramps) if (r.wind) r.lit = Math.cos(w.a - r.yaw) * w.s > .26; }
    w.a = wrapPi(w.a + wrapPi(w.ta - w.a) * Math.min(1, dt * 1.3)); w.s = damp(w.s, w.ts, 1.2, dt);
  }
  gain(k, n, why) { if (k.finished || this.mode === 'time') return; const b = k.en; k.en = Math.min(100, k.en + n); if (why) this.ev('en', k, { n, why }); if (b < 100 && k.en >= 100) this.ev('enfull', k); }
  /* 風エネルギー：短く押すと25%で加速、長押しは50%でバリア、満タンで短く押すとテンペスト */
  windUse(k, dt) {
    if (k.tempest > 0) { k.tempest = Math.max(0, k.tempest - dt); for (const o of this.karts) if (o !== k && o.rescue <= 0 && o.rocket <= 0) { const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz); if (d < 6 && d > .1 && Math.abs(o.y - k.y) < 3) { o.kx += dx / d * 26 * dt; o.kz += dz / d * 26 * dt; } } }
    if (this.state === 'count' || k.finished || k.spin > 0 || k.rescue > 0) { k.wp = -1; return; }
    if (k.auto && !k.rk) { if (this.guest) return; const a = k.ai; a.wt = (a.wt ?? R.range(4, 9)) - dt; if (a.wt < 0) { a.wt = R.range(1.5, 5); const kc = Math.abs(this.track.main.k[mod(Math.round(k.i + 8), this.track.N)]), thr = this.shots.some(s => s.tgt === k && Math.hypot(s.x - k.x, s.z - k.z) < 40); if (thr && k.en >= 50 && k.shield <= 0) this.cast(k, 'shield'); else if (kc < 1 / 90 && k.boost <= 0 && k.sf.road && (this.cls.id || R() < .2)) { if (k.en >= 100) this.cast(k, 'tempest'); else if (k.en >= 25 && k.id % 3 === 0) this.cast(k, 'mini'); } } return; }
    const d = !!k.input.wind; if (d) { if (k.wp < 0 && !k.wl) k.wp = 0; if (k.wp >= 0) { k.wp += dt; if (k.wp > .38) { k.wp = -1; k.wl = true; this.cast(k, 'shield'); } } } else { if (k.wp >= 0) this.cast(k, k.en >= 100 ? 'tempest' : 'mini'); k.wp = -1; k.wl = false; }
  }
  cast(k, w) {
    const c = { mini: 25, shield: 50, tempest: 100 }[w]; if (k.en < c - .01) { this.ev('enlow', k); return false; } k.en -= c;
    if (w === 'mini') this.addBoost(k, .8, .85); else if (w === 'shield') k.shield = Math.max(k.shield, 4.5); else { k.tempest = 3.2; this.addBoost(k, 3.2, 1.3); }
    k.stat.cast = (k.stat.cast || 0) + 1; this.ev('cast', k, { w }); return true;
  }
  addBoost(k, t, p = 1) { k.boost = Math.max(k.boost, t); k.boostPow = p; k.v = Math.max(k.v, k.vmax * .92 * (k.slow > 0 ? .75 : 1)); this.ev('boost', k, { t }); }
  move(k, dt) {
    const I = k.input, tr = this.track, sf = k.sf, go = this.state !== 'count';
    const dp = I.drift && !k.pd, dr = !I.drift && k.pd; k.pd = I.drift; const ip = I.item && !k.pi; k.pi = !!I.item;
    if (!go) { if (dp && k.startPress == null && this.clock > -3) k.startPress = this.clock; k.v = 0; k.rev = clamp((k.rev || 0) + (I.gas ? 2 : -2) * dt, 0, 1); this.pose(k, dt); return; }
    for (const q of ['inv', 'shield', 'slow', 'boost', 'spin', 'stall', 'wet', 'tailw', 'magnet', 'ghost', 'mirror', 'decoyT', 'bell', 'bombC']) if (k[q] > 0) k[q] = Math.max(0, k[q] - dt);
    if (k.rescue > 0) { k.rescue -= dt; k.y = damp(k.y, k.ry, 3, dt); if (k.rescue <= 0) { k.inv = 1.5; this.ev('drop', k); } return; }
    if (k.roul > 0) { k.roul -= dt; if (k.roul <= 0 && this.guest) k.roul = .001; else if (k.roul <= 0) { k.item = this.roll(k); k.itemN = k.item === 'triple' ? 3 : 1; this.ev('gotitem', k); } }
    if (k.hold) { if (!I.item && k.spin <= 0) { k.hold = null; this.use(k, I.dir || 0); } } else if (ip && k.item && k.roul <= 0 && k.spin <= 0) { if (HOLD.has(k.item)) { k.hold = k.item; this.ev('hold', k); } else this.use(k, I.dir || 0); }
    const spun = k.spin > 0, vm0 = k.vmax * (k.auto ? this.aiMul(k) : 1) * (k.slow > 0 ? .68 : 1) * (1 + .007 * k.coins);
    let vm = vm0, off = sf.surf === 'off', gripTurn = 1;
    if (k.grounded) { if (off) vm *= this.mode === 'free' ? .85 : k.offm; else if (sf.surf === 'dirt') vm *= .93 + k.offm * .06; }
    if (k.boost > 0) vm = vm0 * (1 + .30 * k.boostPow); if (k.slip > .4) vm *= 1.04; if (k.tailw > 0) { vm *= 1.11; this.gain(k, 5 * dt); } if (k.magnet > 0 && k.pull) vm *= 1.09; if (k.zs > 0) vm *= .5; if (k.bombT > 0) vm *= 1.05; if (k.towed > 0) { k.towed -= dt; vm *= .96; } if (k.ropeT > 0) vm = this.tow(k, vm, dt); if (k.glide) vm *= k.spr ? 1.2 : 1.05; if (k.wet > 0) vm *= .72; const wd = this.wind; k.lane = 0; if (wd.s > .01) { const ta = Math.cos(wrapPi(k.yaw - wd.a)) * wd.s; k.tail = ta; vm *= 1 + ta * (ta > 0 ? .07 : .05) * (this.storming ? 1.35 : 1); if (k.grounded && !sf.cut && wd.s > .2) for (const l of tr.lanes) { const d = tr.delta(l.i, k.i); if (d > 0 && d < l.len && Math.abs(k.lat - tr.laneLat(l, wd.a)) < 2.1) { k.lane = 1; vm *= 1.06; this.gain(k, 7 * dt); } } } else k.tail = 0; if (k.rocket > 0) vm = k.vmax * 1.55;
    const gas = spun || k.stall > 0 ? 0 : I.gas, back = I.brake && !spun;
    if (back) { k.v -= (k.v > 0 ? 34 : 9) * dt; k.v = Math.max(k.v, -9); }
    else if (k.v < vm) k.v += k.acc * gas * (k.boost > 0 || k.rocket > 0 ? 3 : 1) * Math.max(.06, 1 - Math.pow(Math.max(0, k.v) / vm, 1.7)) * dt * (k.v < 0 ? 3 : 1);
    if (k.v > vm) k.v = Math.max(vm, k.v - (off ? 30 : 11) * dt);
    if (!gas && !back) k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), (spun ? 16 : 7) * dt);
    if (k.rocket > 0) { k.rocket -= dt; if (k.rocket <= 0) { k.inv = 1; this.ev('rocketend', k); } }
    let st = I.steer; if ((k.assist ?? this.assist) && !k.auto && this.mode !== 'free') st = this.help(k, st);
    k.steer = damp(k.steer, spun ? 0 : st, 11, dt);
    const av = Math.abs(k.v);
    // ドリフト
    if (dp && k.grounded && !spun && k.v > 12) { k.vy = 4.6; k.grounded = false; k.air = 0; k.wantDrift = .4; k.hopping = true; this.ev('hop', k); }
    else if (dp && !k.grounded && k.air > .12 && !k.hopping && !k.trick && !k.glide) { k.trick = 1; k.trickT = 0; this.ev('trick', k); }
    if (k.wantDrift > 0 && I.drift && !k.drift) { k.wantDrift -= dt; if (Math.abs(st) > .22 && k.grounded) { k.drift = Math.sign(st); k.charge = 0; k.level = 0; k.wantDrift = 0; } }
    if (k.drift) {
      const inw = k.steer * k.drift; if (k.grounded) k.charge += dt * k.chg * (1 + .55 * Math.max(0, inw)) * (sf.surf === 'ice' ? 1.15 : 1);
      const l = k.charge > DRIFT_T[2] ? 3 : k.charge > DRIFT_T[1] ? 2 : k.charge > DRIFT_T[0] ? 1 : 0; if (l > k.level) { k.level = l; k.lvT = 0; this.ev('level', k, { l }); } else k.lvT += dt;
      if (dr || !I.drift) { if (k.level && !spun) { const just = k.lvT < .34, c = k.combo = k.comboT > 0 ? Math.min(9, k.combo + 1) : 1; k.comboT = 3.2; this.addBoost(k, DRIFT_BOOST[k.level - 1] * (1 + .05 * Math.min(5, c - 1)) + (just ? .35 : 0)); this.gain(k, [8, 14, 22][k.level - 1] + (just ? 6 : 0)); k.stat.drift++; if (just) k.stat.perfect++; k.stat.combo = Math.max(k.stat.combo, c); this.ev('driftout', k, { l: k.level, just, c }); } k.drift = 0; k.charge = 0; k.level = 0; }
      else if (k.v < 11 || spun || (off && k.boost <= 0 && k.grounded && (k.offT = (k.offT || 0) + dt) > .5)) { k.drift = 0; k.charge = 0; k.level = 0; }
      if (!off) k.offT = 0;
    }
    if (k.comboT > 0 && !k.drift) { k.comboT -= dt; if (k.comboT <= 0) k.combo = 0; }
    let w; const low = smooth(0, 9, av), hi = lerp(1.25, 1, smooth(14, 34, av));
    if (k.drift) w = k.drift * (.98 + .78 * k.steer * k.drift) * k.turn * .93; else w = k.steer * k.turn * hi * low * (back ? 1.25 : 1) * Math.sign(k.v || 1);
    if (!k.grounded && !k.hopping) w *= k.glide ? .78 : .35; if (sf.surf === 'ice' && k.grounded) gripTurn = .8; else if (this.wetK && k.grounded) gripTurn = this.wetK === 2 ? .91 : .95;
    if (k.auto) w *= 1.12; w *= gripTurn; k.w = w; k.yaw = wrapPi(k.yaw - w * dt);
    k.vis = damp(k.vis, k.drift ? k.drift * (.40 + .12 * k.steer * k.drift) : k.steer * .09 * low, k.drift ? 7 : 9, dt);
    // 移動
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw); if (sf.surf === 'ice' && k.grounded) { k.kx += Math.cos(k.yaw) * w * av * dt * .16; k.kz -= Math.sin(k.yaw) * w * av * dt * .16; }
    if (wd.s > .01 && av > 8) { const q = wd.s * (this.storming ? 4.6 : 3) * (k.grounded ? 1 : 1.5) * dt, si = Math.sin(wd.a) * -fz + Math.cos(wd.a) * fx; k.kx += -fz * si * q; k.kz += fx * si * q; k.side = si * wd.s; } else k.side = 0;
    k.x += (fx * k.v + k.kx) * dt; k.z += (fz * k.v + k.kz) * dt; const kd = Math.exp(-(k.grounded ? 3.4 : 1) * dt); k.kx *= kd; k.kz *= kd;
    if (this.mode === 'free' && !sf.road && Math.abs(sf.mainLat) > 26) { tr.main.locate(k.x, k.z, null, 0, tr._o); if (tr._o.dist < 40) k.i = tr._o.i; }
    sf.ramp = false; const py = sf.y; tr.surface(k.x, k.z, k, sf); this.walls(k, dt);
    if (this.state !== 'count') { let d = tr.delta(k.prevProg, sf.prog); if (Math.abs(d) > 60) d = 0; k.total += d; k.prevProg = sf.prog; k.wrong = Math.cos(wrapPi(k.yaw - tr.main.point(sf.prog, 0, this._p || (this._p = {})).yaw)) < -.3 && k.v > 4 ? k.wrong + dt : 0; }
    // 高さ
    const gy = sf.y;
    if (k.grounded) {
      const rate = (gy - (k.gy ?? gy)) / dt;
      if (gy < k.y - .35 && k.gRate > 1.2) { k.grounded = false; k.vy = clamp(k.gRate, 0, 13); k.air = 0; k.hopping = false; k.trick = 0; k.y += k.vy * dt; if (k.vy > 3) this.ev('jump', k); const wr = tr.ramps.find(r => r.lit && Math.abs(tr.delta(r.i + r.len, k.i)) < 5 && Math.abs(k.lat - r.lat) < r.w + 1); if (wr && tr.sea) this.bubble(k); else if (wr && k.v > 18) { k.glide = 1; k.vy = 11.5; k.drift = 0; k.sky = 0; this.gain(k, 12, 'sky'); this.ev('windjump', k); } }
      else if (gy < k.y - .9) { k.grounded = false; k.vy = 0; k.air = 0; k.hopping = false; }
      else { k.y = gy; k.gRate = lerp(k.gRate || 0, clamp(rate, -14, 14), .5); }
    } else {
      k.air += dt; if (k.glide) { const dive = I.drift && !k.auto; k.vy = Math.max(k.vy - (dive ? 34 : k.wing ? 6 : 7 - k.gl * .35) * tr.grav * dt, dive ? -17 : k.wing ? -3.3 : -4.2 + k.gl * .22); } else k.vy -= G * tr.grav * dt * (k.hopping ? 1.15 : .82); k.y += k.vy * dt; /* 屋根のある区間では、天井より上へ出ない */ const lid = sf.cut ? 99 : tr.ceil[Math.floor(k.i) % tr.N]; if (lid < 50) { const top = Math.max(gy, tr.main.get(tr.main.y, k.i)) + lid; if (k.y > top) { k.y = Math.max(top, k.y - 44 * dt); if (k.vy > 0) k.vy = 0; } }
      if (k.y <= gy) { const hard = -k.vy; k.y = gy; k.vy = 0; k.grounded = true; k.gRate = 0; if (k.trick && !spun) { this.addBoost(k, .95); this.gain(k, 9, 'trick'); } if (hard > 6 || k.trick || k.glide) this.ev('land', k, { hard: k.glide ? 7 : hard }); if (k.glide && !spun) this.addBoost(k, k.spr ? 1.9 : .5, k.spr ? 1.15 : .8); k.glide = 0; k.spr = 0; k.trick = 0; k.hopping = false; k.air = 0; }
    }
    k.gy = gy; k.surf = sf.surf; k.lat = sf.mainLat;
    if (k.glide && !sf.cut && this.mode !== 'free' && this.rule !== 'arena' && (k.auto || (k.assist ?? this.assist))) { const o = Math.abs(k.lat) - tr.def.hw + 1.5; if (o > 0) { const q = Math.sign(k.lat) * Math.min(o, 9) * 9 * dt; k.kx -= tr.main.get(tr.main.nx, k.i) * q; k.kz -= tr.main.get(tr.main.nz, k.i) * q; } const e = wrapPi(k.yaw - Math.atan2(tr.main.get(tr.main.tx, k.i), tr.main.get(tr.main.tz, k.i))), w = Math.abs(e) - (k.auto ? .3 : .55); if (w > 0) k.yaw = wrapPi(k.yaw - Math.sign(e) * w * (1 - Math.exp(-7 * dt))); if (k.auto) { k.input.brake = 0; k.input.gas = 1; } } /* 滑空でコースから離れすぎないよう、道の上へ吹き戻す */
    // 上昇気流
    if (!k.glide && !spun && !sf.cut && k.y - gy < 3) for (const u of this.drafts) { const d = tr.delta(u.i, k.i); if (d >= 0 && d < 4 && Math.abs(k.lat - u.lat) < u.w + .4 && k.v > 14) { if (tr.sea) { if (!(k.bub > .4)) this.bubble(k); break; } k.glide = 1; k.vy = u.tor ? 15.5 : 10.5; k.grounded = false; k.hopping = false; k.air = 0; k.trick = 0; k.drift = 0; k.charge = 0; k.level = 0; k.y += .1; this.ev('glide', k, { tor: u.tor }); } }
    if (k.glide && tr.sky && wd.on && !k.sky && Math.abs(tr.delta(tr.sky.i, k.i)) < 2.4 && Math.abs(k.lat - tr.sky.lat) < 4.4 && Math.abs(k.y + 1 - tr.sky.y) < 4) { k.sky = 1; k.stat.ring++; this.gain(k, 28, 'ring'); this.addBoost(k, 1.1, 1.05); this.ev('ring', k, { g: { ...tr.sky, big: 1 } }); }
    // 風のリング
    if (k.ringT > 0) k.ringT -= dt; else if (wd.on && !sf.cut) for (const g of tr.rings) if (Math.abs(tr.delta(g.i, k.i)) < 1.6 && Math.abs(k.lat - g.lat) < 2.3 && k.y - gy < 3.4) { k.ringT = 1.5; k.stat.ring++; this.gain(k, 12, 'ring'); this.addBoost(k, .45, .7); this.ev('ring', k, { g }); }
    if (sf.cut) k.cutP = Math.max(k.cutP || 0, sf.cutI / (sf.cut.M - 1)); else if (k.cutP) { if (k.cutP > .8) { this.gain(k, 15, 'cut'); k.stat.cut = (k.stat.cut || 0) + 1; } k.cutP = 0; }
    if (k.bub > 0) k.bub -= dt; if (k.glide) k.stat.glide += dt; k.stat.dist += av * dt; if (k.v > k.stat.top) k.stat.top = k.v; if (k.ovT > 0) k.ovT -= dt;
    // 加速板
    if (k.grounded && !sf.cut) for (const p of tr.pads) { const d = tr.delta(p.i, k.i); if (d > 0 && d < p.len && Math.abs(k.lat - p.lat) < p.w + .5) { if (k.boost < .9) this.addBoost(k, 1.15, 1.05); } }
    if (sf.cut && k.grounded) { const q = sf.cutI / (sf.cut.M - 1); if (q > sf.cut.pad && q < sf.cut.pad + .07 && Math.abs(sf.lat) < 2.6 && k.boost < .9) this.addBoost(k, 1.15, 1.05); }
    // 障害物
    const cx = Math.floor(k.x / 12), cz = Math.floor(k.z / 12);
    if (!sf.road || sf.cut) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = tr.colliders.get((cx + a) + ',' + (cz + b)); if (L) for (const c of L) { const dx = k.x - c.x, dz = k.z - c.z, r = c.r + .9, d2 = dx * dx + dz * dz; if (d2 < r * r && k.y - tr.terrain(c.x, c.z) < 5) { const d = Math.sqrt(d2) || 1, nx = dx / d, nz = dz / d; k.x = c.x + nx * r; k.z = c.z + nz * r; const im = -(fx * nx + fz * nz) * k.v; if (im > 2) { if (im > 8) this.ev('bump', k, { p: im }); k.v *= 1 - .75 * sat(im / av); k.kx += nx * 5; k.kz += nz * 5; } } } }
    // 復帰
    const under = !sf.road && k.y < tr.def.water - .35, far = Math.abs(sf.mainLat) > (this.mode === 'free' ? 9e9 : 48) && !sf.cut;
    if (sf.road && Math.abs(k.lat) < tr.def.hw - 1) k.goodI = sf.prog;
    if (k.auto && this.state === 'go') { k.stuck = av < 5 && !spun ? k.stuck + dt : 0; } else k.stuck = 0;
    if (!k.auto && this.state === 'go') { k.jam = av < 2.2 && I.gas && !spun && k.stall <= 0 ? k.jam + dt : 0; }
    const wl = sf.mainLat > 0 ? tr.wallR[Math.floor(k.i) % tr.N] : tr.wallL[Math.floor(k.i) % tr.N]; k.outT = wl && !sf.cut && !k.glide && Math.abs(sf.mainLat) > tr.def.hw + 4 ? k.outT + dt : 0;
    const lim = tr.size / 2 - 40, ob = Math.abs(k.x - tr.ox - tr.size / 2) > lim || Math.abs(k.z - tr.oz - tr.size / 2) > lim;
    if (under || far || ob || k.stuck > 2.2 || k.jam > 3.2 || k.outT > .7) this.save(k, under);
    this.pose(k, dt); k.wheel += k.v * dt / .38;
    if (this.mode !== 'free' && !k.finished && !this.guest) {
      const sc = Math.min(11, Math.floor(sf.prog / tr.N * 12)), ds = mod(sc - k.sec, 12); if (ds > 0 && ds < 4) { k.secN += ds; k.sec = sc; } else if (ds > 8) { k.secN += ds - 12; k.sec = sc; }
      const lap = Math.floor(k.total / tr.N);
      if (lap > k.lap && k.secN >= lap * 12) { k.lap = lap; const T = this.clock; k.laps.push(T - k.lapStart); k.lapStart = T; if (lap >= this.laps && (!this.rule || this.rule === 'check')) { k.finished = true; k.time = T; k.place = ++this.finishedN; k.auto = true; k.input = { steer: 0, gas: 1, brake: 0, drift: false, item: false }; k.item = null; k.hold = null; k.roul = 0; this.ev('finish', k); } else this.ev('lap', k, { lap, t: k.laps.at(-1) }); }
    }
  }
  save(k, wet) { this.ev(wet ? 'splash' : 'rescue', k); k.jam = 0; k.outT = 0; k.wp = -1; k.combo = 0; const i = k.goodI; this.place(k, i, 0); k.ry = k.y; k.y += 5; k.rescue = 1.3; k.rocket = 0; k.glide = 0; k.ropeT = 0; if (k.hold) { k.hold = null; k.item = null; } k.boost = 0; k.stuck = 0; k.spin = 0; k.grounded = true; k.gy = k.ry; k.gRate = 0; }
  help(k, st) {
    const tr = this.track, m = tr.main; if (k.sf.cut) return st; const la = 6 + k.v * .5, f = k.i + la / m.ds, hw = tr.def.hw - 1.6;
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), o = this._h || (this._h = {}); m.point(f, 0, o); const nx = m.get(m.nx, f), nz = m.get(m.nz, f), lat = (k.x + fx * la - o.x) * nx + (k.z + fz * la - o.z) * nz;
    const e = lat > hw ? lat - hw : lat < -hw ? lat + hw : 0; return clamp(st - clamp(e * .16, -.85, .85), -1, 1);
  }
  walls(k, dt) {
    const tr = this.track, sf = k.sf; if (sf.cut) { const c = sf.cut, L = c.w - .7, o = Math.abs(sf.lat) - L; if (c.wall && o > 0 && sf.cutI > c.wa && sf.cutI < c.wb) { const s = Math.sign(sf.lat), nx = c.get(c.nx, sf.cutI) * s, nz = c.get(c.nz, sf.cutI) * s; k.x -= nx * o; k.z -= nz * o; sf.lat = s * L; const into = Math.sin(k.yaw) * nx + Math.cos(k.yaw) * nz; if (into > 0) { if (into * k.v > 4) { this.ev('wall', k, { p: into * k.v, s }); k.v *= 1 - .4 * into; } else if (Math.random() < .25) this.ev('scrape', k, { s }); const d = wrapPi(Math.atan2(c.get(c.tx, sf.cutI), c.get(c.tz, sf.cutI)) - k.yaw); if (Math.abs(d) < 1.75) k.yaw += d * Math.min(1, dt * 7); } } return; } const i = Math.floor(k.i) % tr.N, s = Math.sign(sf.mainLat), w = s > 0 ? tr.wallR[i] : tr.wallL[i]; if (!w) return;
    const lim = tr.def.hw + (k.glide && k.y > sf.y + 2.5 && !(tr.flag[i] & 1) ? (tr.def.id === 'neon' ? 1.5 : 7) : -.35), over = Math.abs(sf.mainLat) - lim; if (over <= 0 || over > 5) return;
    const m = tr.main, nx = m.get(m.nx, k.i) * s, nz = m.get(m.nz, k.i) * s; k.x -= nx * over; k.z -= nz * over; sf.mainLat = sf.lat = s * lim; sf.y = m.get(m.y, k.i) - m.get(m.bank, k.i) * s * lim; for (const r of tr.ramps) { const d = tr.delta(r.i, k.i); if (d >= 0 && d <= r.len && Math.abs(sf.lat - r.lat) <= r.w) sf.y += r.h * (d / r.len) ** 1.25; }
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), into = (fx * nx + fz * nz) * Math.sign(k.v || 1);
    const kin = k.kx * nx + k.kz * nz; if (kin > 0) { k.kx -= nx * kin * 1.5; k.kz -= nz * kin * 1.5; }
    if (into > 0) { const p = into * Math.abs(k.v); if (p > 4) { this.ev('wall', k, { p, s }); k.kx -= nx * Math.min(7, p * .5); k.kz -= nz * Math.min(7, p * .5); k.v *= 1 - (k.glide ? .15 : .45) * into; if (into > .55 && k.drift) k.drift = 0; } else { k.v -= k.v * .25 * dt; if (Math.random() < .25) this.ev('scrape', k, { s }); } const ty = Math.atan2(m.get(m.tx, k.i), m.get(m.tz, k.i)); const d = wrapPi(ty - k.yaw); if (Math.abs(d) < 1.75) k.yaw += d * Math.min(1, dt * 7); }
  }
  pose(k, dt) {
    if (this.re) return;
    const tr = this.track, o = this._s || (this._s = {}), q = this._q || (this._q = { i: 0 }), fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), e = 1.1; let p = 0, r = 0;
    if (k.grounded && !k.rescue) { const h = (x, z) => { q.i = k.i; tr.surface(x, z, q, o); return o.y; }; const f = h(k.x + fx * e, k.z + fz * e), b = h(k.x - fx * e, k.z - fz * e), R1 = h(k.x - fz * .8, k.z + fx * .8), L1 = h(k.x + fz * .8, k.z - fx * .8); p = clamp(Math.atan2(f - b, 2 * e), -.6, .6); r = clamp(Math.atan2(L1 - R1, 1.6), -.5, .5); }
    else p = k.glide ? clamp(k.vy * .03, -.3, .22) : k.hopping ? 0 : clamp(k.vy * .025, -.35, .3);
    k.pitch = damp(k.pitch, p, 14, dt); k.roll = damp(k.roll, r, 12, dt); if (k.trick) k.trickT = (k.trickT || 0) + dt;
  }
  aiMul(k) {
    if (k.finished) return .8; const rb = this.cls.rb, a = this.cls.ai + k.per.v + k.ai.skill - (k.id / this.karts.length) * .02 + (k.rival ? .012 : 0); let P = null, bd = 1e9; for (const p of this.humans) if (!p.finished && !(p.auto && !p.rk)) { const d = Math.abs(p.total - k.total); if (d < bd) { bd = d; P = p; } } if (!P) return a;
    const d = (k.total - P.total) * this.track.main.ds; if (k.rival) return a * (d > 0 ? 1 - .08 * rb * smooth(14, 110, d) : 1 + .075 * rb * smooth(14, 130, -d)); return a * (d > 0 ? 1 - .07 * rb * smooth(25, 190, d) : 1 + .065 * rb * smooth(25, 240, -d));
  }
  think(k, dt) {
    const tr = this.track, m = tr.main, I = k.input, a = k.ai; a.t -= dt; a.wob += dt; if (this.state === 'count') return;
    if (this.rule === 'arena') { this.hunt(k, dt); return; }
    if (a.t < 0) { a.t = R.range(1.5, 4); a.off = R.range(-2.6, 2.6) * k.per.line; }
    a.mt -= dt; if (a.mt < 0) { a.mt = 1; if (R() < this.cls.err * k.per.err * (1 - .12 * k.rlv)) { a.mis = R.range(.5, 1.1); a.ms = R() < .5 ? -1 : 1; } } if (a.mis > 0) a.mis -= dt;
    if (this.route(k)) return;
    const la = 7 + k.v * .42, f = k.i + la / m.ds, hw = tr.def.hw - 1.8; let want = tr.line[mod(Math.round(f), tr.N)] + a.off * .8, dodge = 0;
    // 前方の罠と車を避け、風玉へ寄る
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    const see = (x, z, r) => { const dx = x - k.x, dz = z - k.z, d = dx * fx + dz * fz, s = -dx * fz + dz * fx; return d > 1 && d < r ? { d, s } : null; };
    for (const t of this.traps) { const q = see(t.x, t.z, 30); if (q && Math.abs(q.s) < 2) dodge += q.s > 0 ? -3 : 3; }
    for (const o of this.karts) if (o !== k) { const q = see(o.x, o.z, 11); if (q && Math.abs(q.s) < 1.9 && o.v < k.v + 1) dodge += q.s > 0 ? -1.8 : 1.8; }
    if (!k.item && k.roul <= 0) { let b = null, bd = 1e9; for (const o of this.orbs) if (o.t <= 0) { const d = tr.delta(k.i, o.i); if (d > 2 && d < 22) { const c = Math.abs(o.lat - k.lat); if (c < bd) { bd = c; b = o; } } } if (b && bd < 5) want = lerp(want, b.lat, .8); }
    for (const p of tr.pads) { const d = tr.delta(k.i, p.i); if (d > 1 && d < 24) want = lerp(want, p.lat + a.off * .3, .6); }
    for (const l of tr.lanes) if (this.wind.s > .3 && k.id % 3 !== 1) { const d = tr.delta(l.i, k.i); if (d > -8 && d < l.len) want = lerp(want, tr.laneLat(l, this.wind.a) + a.off * .3, .55); }
    for (const p of this.drafts) { const d = tr.delta(k.i, p.i); if (d > 1 && d < 26 && k.id % 4 !== 3) want = lerp(want, p.lat + clamp(a.off * .4, -1.5, 1.5), .75); }
    for (const h of this.haz) { if (h.type === 'ice') { if (h.st && tr.delta(k.i, h.i) > 0 && tr.delta(k.i, h.i) < 18 && Math.abs(want - h.lat) < 4) want = h.lat + (want > h.lat && h.lat < 2 || h.lat < -2 ? 4.4 : -4.4); } else if (h.type === 'truck') { const d = tr.delta(k.i, h.ci ?? h.i0); if (d > -3 && d < 17 && Math.abs(want - h.lat) < 3.4) want = h.lat - Math.sign(h.lat) * 4; } else if (h.type === 'log' && h.on) { const d = tr.delta(k.i, h.i); if (d > 0 && d < 15 && Math.abs(want - h.lat) < 3.2) want = h.lat - Math.sign(h.dir) * 4; } else if (h.type === 'wave') { const d = tr.delta(k.i, h.i0); if (d > -h.len && d < 14 && (h.w?.k || 0) > .15) want = Math.min(want * h.s, -hw * .55) * h.s; } }
    for (const h of this.haz) if (h.type === 'gate' || h.type === 'spin' || h.type === 'fall') { const d = tr.delta(k.i, h.i); if (d < 0 || d > (h.type === 'spin' ? 28 : 19)) continue; if (h.type === 'gate' && Math.abs(want - (h.lat || 0)) < 4) want = (h.lat || 0) > 0 ? h.lat - 5 : (h.lat || 0) + 5; else if (h.type === 'spin') want = (k.lat >= 0 ? 1 : -1) * hw; else if (h.type === 'fall' && h.on && Math.abs(want - h.lat) < 3.4) want = h.lat > 0 ? h.lat - 4.5 : h.lat + 4.5; }
    for (const z of this.zones) if (z.own !== k) { const q = see(z.x, z.z, 26); if (q && Math.abs(q.s) < z.r + 1) dodge += (q.s > 0 ? -1 : 1) * z.r; }
    if (k.bombT > 0 && k.bombT < 7) { let b = null, bd = 30; for (const o of this.karts) if (o !== k && !(o.bombT > 0) && !o.out) { const d = tr.delta(k.i, o.i) * m.ds; if (d > -2 && d < bd) { bd = d; b = o; } } if (b) { want = b.lat; dodge = 0; } }
    if (a.mis > 0) want += a.ms * 4.5;
    if (k.rocket > 0) want = tr.line[mod(Math.round(f), tr.N)];
    want = clamp(want + dodge, -hw, hw); for (const h of this.haz) if (h.type === 'ice' && h.st) { const d = tr.delta(k.i, h.i) * m.ds; if (d > -1 && d < 50) want = h.lat > 0 ? Math.min(want, h.lat - 4.7) : Math.max(want, h.lat + 4.7); } const p = m.point(f, want, this._t || (this._t = {}));
    const ang = wrapPi(Math.atan2(p.x - k.x, p.z - k.z) - k.yaw), need = clamp(-ang * 2.7, -2, 2);
    let kc = 0; for (let j = 4; j < 20; j += 4) kc += m.k[mod(Math.round(k.i + j), tr.N)]; kc /= 4;
    if (!k.drift) { I.steer = clamp(need / (k.turn * 1.12), -1, 1); I.drift = false; if (a.mis <= 0 && Math.abs(kc) > 1 / (62 * k.per.drift) && k.v > 22 && Math.sign(need) === Math.sign(kc) && Math.abs(need) > .45 && k.sf.road && !k.spin) { I.drift = true; I.steer = Math.sign(kc); } else if (k.wantDrift > 0 && !k.grounded) { I.drift = true; I.steer = Math.sign(kc) || 1; } }
    else { I.steer = clamp((need / (k.turn * .93 * 1.12) * k.drift - .98) / .78, -1, 1) * k.drift; I.drift = !(need * k.drift < -.05 || (Math.abs(kc) < 1 / 110 && need * k.drift < .45)); if (I.drift && k.level && k.lvT < .1 && Math.abs(kc) < 1 / 70 && a.jt !== k.level) { a.jt = k.level; if (R() < this.cls.just * k.per.drift) I.drift = false; } if (!k.level) a.jt = 0; }
    let kmax = 0; for (let j = 2; j < 16; j += 2) kmax = Math.max(kmax, Math.abs(m.k[mod(Math.round(k.i + j), tr.N)])); const vs = 1.75 * k.turn / Math.max(kmax, .001);
    I.gas = 1; I.brake = (Math.abs(ang) > .75 && k.v > 15) || k.v > vs * 1.25 && k.rocket <= 0 ? 1 : 0; if (k.sf.surf === 'off' && Math.abs(ang) > .5 && k.v > 14) I.brake = 1;
    if (k.glide) I.drift = false; else if (!k.grounded && k.air > .15 && !k.hopping && !k.trick && R() < .06) I.drift = true;
    // アイテムの使いどころ
    I.item = false; I.dir = 0; if (k.hold && a.keep > 0) { a.keep -= dt; I.item = true; } else if (k.hold) I.dir = a.dir || 0; else if (k.item && !k.finished && this.clock > 6) {
      a.useT -= dt; if (a.useT < 0) {
        const it = k.item, ahead = this.karts.find(o => o.place === k.place - 1), behind = this.karts.find(o => o.place === k.place + 1), ga = ahead ? (ahead.total - k.total) * m.ds : 999, gb = behind ? (k.total - behind.total) * m.ds : 999; let u = false;
        if (it === 'boost' || it === 'triple') u = Math.abs(kc) < 1 / 90 && k.boost <= 0 && k.sf.road; else if (it === 'ball') u = ga < 26 && Math.abs(ang) < .12; else if (it === 'homing') u = ga < 90; else if (it === 'oil') u = gb < 25; else if (it === 'shield' || it === 'mirror' || it === 'decoy') u = this.shots.some(s => s.tgt === k) || R() < .12 * k.per.def; else if (it === 'tornado') u = ga < 45; else if (it === 'gust') u = ga < 14 || gb < 9; else if (it === 'slowf') u = gb < 30; else if (it === 'steal') u = !!ahead?.item; else if (it === 'rope') u = ga > 8 && ga < 60 && Math.abs(kc) < 1 / 70; else if (it === 'bomb') u = ga < 70 || gb < 30; else if (it === 'bell') u = gb < 40 || R() < .2; else if (it === 'wsw') u = Math.cos(k.yaw - this.wind.a) * this.wind.s < .3; else if (it === 'tail') u = Math.abs(kc) < 1 / 100; else if (it === 'spring') u = Math.abs(kc) < 1 / 120 && k.sf.road && !(tr.flag[Math.floor(k.i) % tr.N] & 2); else u = true; if (['ball', 'homing', 'tornado', 'gust'].includes(it) && !u) u = R() < .05 * (k.per.atk - 1);
        if (it === 'twister') u = true; const rear = it === 'ball' && gb < 16 && gb > 4 && ga > 26; if (rear) u = true; if (u || R() < .04) { I.item = true; a.dir = rear ? -1 : it === 'oil' && ga < 26 && gb > 30 ? 1 : 0; a.keep = HOLD.has(it) && gb < 45 && R() < .4 * k.per.def ? R.range(1, 4) : 0; } a.useT = R.range(.35, 1.2);
      }
    } else a.useT = R.range(1, 4);
  }
  /* 連結ロープ：前の車に引かれ、追いつくか時間が来たら飛び出す */
  tow(k, vm, dt) { const o = this.karts[k.ropeO - 1], d = o ? this.track.delta(k.i, o.i) * this.track.main.ds : 0; k.ropeT = Math.max(0, k.ropeT - dt); if (!o || o.rescue > 0 || o.out || d > 95 || d < -6) k.ropeT = 0; if (k.ropeT > 0 && d > 5.5) { o.towed = .1; return Math.max(vm, Math.min(k.vmax * 1.34, o.v + 8 + d * .2)); } k.ropeT = 0; k.ropeO = 0; this.addBoost(k, 1.2, 1.1); this.ev('ropeend', k); return vm * 1.2; }
  /* 風船爆弾：時間が来たら、持っている人と近くの車を巻き上げる */
  bombs(dt) {
    for (const k of this.karts) if (k.bombT > 0) { const b = k.bombT; k.bombT = Math.max(0, b - dt); if (k.out || k.finished) { k.bombT = 0; continue; } if (k.bombT <= 0) { if (this.guest) { k.bombT = .001; continue; } const w = this.karts[k.bombO - 1]; this.ev('bombpop', k, { x: k.x, y: k.y + 1.5, z: k.z }); for (const o of this.karts) if (o === k || Math.hypot(o.x - k.x, o.z - k.z) < 5 && Math.abs(o.y - k.y) < 4) this.hit(o, 'bomb', w === o ? null : w); } else if (Math.floor(b) !== Math.floor(k.bombT) && k.bombT < 4) this.ev('bombtick', k); }
  }
  passBomb(p, q) { if (this.guest) return; for (const [a, b] of [[p, q], [q, p]]) if (a.bombT > 0 && !(a.bombC > 0) && !(b.bombT > 0) && !b.finished && b.ghost <= 0) { b.bombT = Math.max(a.bombT, 1.2); b.bombO = a.bombO; b.bombC = .9; a.bombT = 0; this.ev('bombpass', b, { from: a }); return; } }
  collide() {
    const K = this.karts;
    for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) {
      const p = K[a], q = K[b]; if (p.rescue > 0 || q.rescue > 0) continue; const dx = q.x - p.x, dz = q.z - p.z, d2 = dx * dx + dz * dz; if (p.ghost > 0 || q.ghost > 0 || d2 > 5.3 || Math.abs(p.y - q.y) > 1.8 || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, ov = HITR * 2 - d; if (ov <= 0) continue; const wp = p.weight * (p.rocket > 0 ? 6 : 1), wq = q.weight * (q.rocket > 0 ? 6 : 1), s = wp + wq;
      p.x -= nx * ov * wq / s; p.z -= nz * ov * wq / s; q.x += nx * ov * wp / s; q.z += nz * ov * wp / s;
      const rv = (Math.sin(p.yaw) * p.v + p.kx - Math.sin(q.yaw) * q.v - q.kx) * nx + (Math.cos(p.yaw) * p.v + p.kz - Math.cos(q.yaw) * q.v - q.kz) * nz;
      const j = clamp(rv * .55 + 1.4, 0, 9); p.kx -= nx * j * wq / s * 1.6; p.kz -= nz * j * wq / s * 1.6; q.kx += nx * j * wp / s * 1.6; q.kz += nz * j * wp / s * 1.6;
      this.passBomb(p, q); if (p.rocket > 0) this.hit(q, 'rocket', p); if (q.rocket > 0) this.hit(p, 'rocket', q);
      if (rv > 2.5 && (p.isPlayer || q.isPlayer)) this.ev('kartbump', p.isPlayer ? p : q, { p: rv });
    }
    for (const k of K) { // スリップストリーム
      let ok = false; if (k.v > 24) for (const o of K) if (o !== k) { const dx = o.x - k.x, dz = o.z - k.z, f = dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw), s = Math.abs(-dx * Math.cos(k.yaw) + dz * Math.sin(k.yaw)); if (f > 2.5 && f < 15 && s < 1.5 && o.v > 20) { ok = true; break; } }
      const was = k.slip > .4; k.slip = k.slip < 0 ? k.slip + 1 / 60 : ok ? k.slip + 1 / 60 : Math.max(0, k.slip - 1 / 40); if (!was && k.slip > .4) this.ev('slip', k); if (k.slip > 1.5) { k.slip = -1.6; this.addBoost(k, .85, .9); this.gain(k, 8); this.ev('slipburst', k); }
    }
  }
  roll(k) {
    const n = this.karts.length, r = n > 1 ? (k.place - 1) / (n - 1) : .5, F = { oil: 28, shield: 18, ball: 18, boost: 12, slowf: 17, mirror: 13, decoy: 12, magnet: 9, bell: 13 }, M = { boost: 24, ball: 18, homing: 24, triple: 12, shield: 9, oil: 9, storm: 4, tornado: 10, tail: 11, magnet: 11, decoy: 7, mirror: 8, gust: 9, steal: 7, spring: 7, rope: 10, bomb: 8, wsw: 9 }, B = { tail: 13, spring: 10, ghost: 14, steal: 9, tornado: 7, triple: 32, rocket: 24, storm: 13, homing: 12, boost: 19, rope: 12, bomb: 4, wsw: 8 }; if (n > 3 && this.clock > 22 && r > .4 && !this.shots.some(s => s.type === 'twister')) { M.twister = 6; B.twister = 11; }
    const W = {}, add = (o, f) => { if (f > 0) for (const q in o) W[q] = (W[q] || 0) + o[q] * f; }; add(F, 1 - sat(r / .4)); add(M, 1 - Math.abs(r - .45) / .5); add(B, sat((r - .5) / .5));
    if (this.mode === 'free') return R.pick(['boost', 'triple', 'rocket', 'shield']); if (this.shots.some(s => s.type === 'cloud') || this.clock < 14) { delete W.storm; if (this.clock < 14) delete W.rocket; }
    if (this.rule === 'arena') return R.pick(['ball', 'homing', 'oil', 'shield', 'boost', 'tornado', 'mirror', 'decoy', 'ghost', 'gust', 'slowf', 'spring', 'bomb', 'bell']); if (!this.wind.on) delete W.wsw; if (n < 3) delete W.bomb; if (this.track.sea) delete W.spring; if (this.clock - this.strongT < 7) { delete W.storm; delete W.rocket; delete W.twister; } if (n < 2) { delete W.rope; delete W.steal; delete W.homing; }
    let s = 0; for (const q in W) s += W[q]; let x = R() * s; for (const q in W) { x -= W[q]; if (x <= 0) { if (q === 'storm' || q === 'rocket' || q === 'twister') this.strongT = this.clock; return q; } } return 'boost';
  }
  use(k, dir = 0) {
    const it = k.item, fx = Math.sin(k.yaw), fz = Math.cos(k.yaw); if (it === 'triple' && --k.itemN > 0); else { k.item = null; k.itemN = 0; }
    this.ev('use', k, { it, dir }); if (this.guest && !SELF.has(it)) return;
    if (it === 'boost' || it === 'triple') this.addBoost(k, 1.35, 1.12);
    else if (it === 'ball') { const s = dir < 0 ? -1 : 1; this.shots.push({ type: 'ball', x: k.x + fx * 2.4 * s, z: k.z + fz * 2.4 * s, y: k.y + .6, dx: fx * s, dz: fz * s, v: s < 0 ? 34 : Math.max(56, k.v + 22), i: k.i, own: k, life: 5, safe: .25, vy: 0, sf: {} }); }
    else if (it === 'homing') { const t = this.karts.filter(o => o !== k && !o.finished && !o.out && o.ghost <= 0 && (k.team == null || o.team !== k.team) && (this.rule === 'arena' || o.place < k.place && this.clock - o.hitT > 4)).sort((a, b) => this.rule === 'arena' ? Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z) : b.place - a.place)[0]; this.shots.push({ type: 'homing', x: k.x + fx * 2, z: k.z + fz * 2, y: k.y + 1.6, i: k.i, lat: k.lat, v: Math.max(50, k.v + 18), own: k, tgt: t, life: 9, safe: .3, sf: {}, dx: fx, dz: fz }); }
    else if (it === 'twister') this.shots.push({ type: 'twister', x: k.x + fx * 3, z: k.z + fz * 3, y: k.y + 2, dx: fx, dz: fz, i: k.i, own: k, life: 40, safe: 1, lock: 0, sf: {} });
    else if (it === 'oil') { const D = dir > 0 ? 24 : -2.6, x = k.x + fx * D, z = k.z + fz * D, q = { i: k.i }, o = {}; this.track.surface(x, z, q, o); this.traps.push({ x, z, y: o.y, own: k, arm: .5, t: 0, fx: k.x, fy: k.y + 1, fz: k.z, fly: dir > 0 ? .55 : 0, yaw: k.yaw, i: q.i }); if (this.traps.length > 40) this.traps.shift(); }
    else if (it === 'shield') k.shield = 8; else if (it === 'tail') k.tailw = 6; else if (it === 'magnet') k.magnet = 6; else if (it === 'ghost') k.ghost = 5; else if (it === 'mirror') k.mirror = 7; else if (it === 'decoy') { k.decoy = 2; k.decoyT = 12; }
    else if (it === 'tornado' || it === 'slowf') { const D = it === 'tornado' ? 26 : -4, x = k.x + fx * D, z = k.z + fz * D, q = { i: k.i }, o = {}; this.track.surface(x, z, q, o); this.zones.push({ type: it, x, z, y: o.y, i: q.i, lat: clamp(o.mainLat ?? 0, -6, 6), own: k, t: 0, life: it === 'tornado' ? 7 : 10, r: it === 'tornado' ? 2.6 : 9.5, ph: R() * 6 }); this.ev('zone', k, { it, x, y: o.y, z }); }
    else if (it === 'gust') { for (const o of this.karts) if (o !== k && !o.out && o.rescue <= 0 && o.rocket <= 0 && o.ghost <= 0) { const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz), f = (dx * fx + dz * fz) / (d || 1); if (d > 24 || (f < .35 && d > 9) || Math.abs(o.y - k.y) > 5) continue; if (o.shield > 0) { o.shield = 0; this.ev('block', o); continue; } const s = Math.sign(-dx * fz + dz * fx) || 1; o.kx += (-fz * s * 15 + fx * 4); o.kz += (fx * s * 15 + fz * 4); o.v *= .72; o.drift = 0; this.ev('blown', o, { own: k }); } this.ev('gust', k); }
    else if (it === 'spring' && this.track.sea) this.bubble(k); else if (it === 'spring') { k.vy = 13.5; k.y += .1; k.grounded = false; k.hopping = false; k.glide = 1; k.air = 0; k.trick = 0; k.drift = 0; k.spr = 1; this.addBoost(k, 1.6, 1); this.ev('glide', k, { spring: 1 }); }
    else if (it === 'steal') { const o = this.karts.filter(o => o !== k && !o.out && !o.finished && o.item && o.roul <= 0 && o.total > k.total && (o.total - k.total) * this.track.main.ds < 160).sort((a, b) => a.total - b.total)[0]; if (o) { k.item = o.item; k.itemN = o.item === 'triple' ? o.itemN : 1; o.item = null; o.hold = null; o.itemN = 0; this.ev('steal', k, { o }); } else { this.addBoost(k, .9, .9); this.ev('stealmiss', k); } }
    else if (it === 'bell') k.bell = 16;
    else if (it === 'rope') { const o = this.karts.filter(o => o !== k && !o.out && !o.finished && o.rescue <= 0).map(o => [o, this.track.delta(k.i, o.i) * this.track.main.ds]).filter(([, d]) => d > 4 && d < 80).sort((a, b) => a[1] - b[1])[0]; if (o) { k.ropeT = 3.4; k.ropeO = o[0].id + 1; this.ev('rope', k, { o: o[0] }); } else { this.addBoost(k, 1, 1); this.ev('ropemiss', k); } }
    else if (it === 'bomb') { const foe = o => o !== k && !o.out && !o.finished && !(o.bombT > 0) && o.rescue <= 0 && (k.team == null || o.team !== k.team), d = o => this.rule === 'arena' ? Math.hypot(o.x - k.x, o.z - k.z) : (o.total - k.total) * this.track.main.ds, L = this.karts.filter(foe).map(o => [o, d(o)]), a = L.filter(([, q]) => q > 0 && q < 110).sort((a, b) => a[1] - b[1])[0] || L.filter(([, q]) => q > -60).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0]; if (a) { a[0].bombT = 8; a[0].bombO = k.id + 1; a[0].bombC = .6; this.ev('bombset', a[0], { own: k }); } else { this.addBoost(k, .9, .9); this.ev('stealmiss', k); } }
    else if (it === 'wsw') { const m = this.track.main, y = Math.atan2(m.get(m.tx, k.i), m.get(m.tz, k.i)), w = this.wind; w.a = w.ta = y; w.s = w.ts = .95; w.next = Math.max(9, w.next); w.warned = false; this.gain(k, 20); this.ev('windshift'); this.ev('wsw', k); }
    else if (it === 'storm') { for (const o of this.karts) if (o !== k && o.total > k.total && !o.finished) { if (o.shield > 0) { o.shield = 0; this.ev('block', o); } else if (o.rocket <= 0) { o.slow = lerp(2.4, 4.2, 1 - (o.place - 1) / this.karts.length); o.v *= .5; if (o.item !== 'triple') { o.item = null; o.hold = null; o.itemN = 0; } this.ev('zap', o); } } this.ev('storm', k); }
    else if (it === 'rocket') { k.rocket = 4.6 + (k.place > this.karts.length * .7 ? 1.2 : 0); k.wasAuto = k.auto; k.drift = 0; this.ev('rocket', k); }
  }
  hit(k, by, own) {
    if (this.guest) return false;
    if (k.out || k.ghost > 0 || own && own !== k && own.team != null && own.team === k.team) return false; if (k.inv > 0 || k.bub > 0 || k.rocket > 0 || k.rescue > 0 || k.finished) return false; if (k.shield > 0) { k.shield = 0; k.inv = .6; this.ev('block', k); return true; }
    const lose = Math.min(3, k.coins); if (lose) { k.coins -= lose; this.ev('coinlose', k, { n: lose }); } if (k.hold) { k.hold = null; k.item = null; } k.glide = 0; k.hitT = this.clock; k.stat.hits++; if (own && own !== k) { own.stat.atk = (own.stat.atk || 0) + 1; own.score += this.rule === 'arena' ? 1 : 0; } if (this.rule === 'arena' && this.state === 'go') { k.life--; this.ev('life', k); if (k.life <= 0) this.drop(k); } k.tempest = 0; k.combo = 0; k.spin = by === 'oil' ? 1 : 1.25; k.inv = 3.4; k.v *= by === 'oil' ? .4 : .18; k.boost = 0; k.drift = 0; k.charge = 0; k.level = 0; if (by !== 'oil') { k.vy = by === 'twister' ? 11 : 7; k.grounded = false; k.hopping = true; } k.ropeT = 0; if (k.bell > 0 && own && own !== k) { const n = Math.min(3, own.coins); own.coins -= n; k.coins = Math.min(10, k.coins + 3); k.bell = 0; k.spin *= .6; this.ev('bell', k, { o: own, n }); } this.ev('hit', k, { by, own }); return true;
  }
  pickCoins(dt) {
    for (const c of this.coins) { if (c.t > 0) { c.t -= dt; continue; } for (const k of this.karts) { const dx = k.x - c.x, dz = k.z - c.z; if (dx * dx + dz * dz < (c.air ? 9 : 3) && Math.abs(k.y + .8 - c.y) < (c.air ? 3.2 : 1.5) && k.rescue <= 0 && !k.finished) { c.t = this.karts.length > 1 ? 7 : 12; if (k.coins < 10) k.coins++; k.got = (k.got || 0) + 1; this.ev('coin', k, { c }); break; } } }
  }
  hazards(dt) {
    const tr = this.track, m = tr.main, hw = tr.def.hw, T = Math.max(0, this.clock); const L0 = this.order?.[0]?.lap || 0; if (L0 !== this.lead) { this.lead = L0; if (L0 && this.hazAll.some(h => h.lap === L0)) this.ev('change'); this.haz = this.hazAll.filter(h => (h.lap || 0) <= L0); } for (const r of tr.ramps) if (r.osc != null) r.h = r.h0 * (.12 + .88 * (.5 + .5 * Math.sin(T * 1.25 + r.osc))); const P = this._hp || (this._hp = {});
    for (const h of this.haz) {
      if (h.type === 'wave') { const w = h.w = waveAt(h, T, hw); if (w.k < .4 || w.warn) continue; for (const k of this.karts) { const d = tr.delta(h.i0, k.i); if (d < 0 || d > h.len || k.lat * h.s < w.edge || k.y > k.gy + 1.6 || k.rocket > 0 || k.shield > 0 || k.rescue > 0) continue; if (k.wet <= 0) this.ev('wet', k); k.wet = Math.max(k.wet, .35); const nx = m.get(m.nx, k.i) * h.s, nz = m.get(m.nz, k.i) * h.s; k.kx -= nx * 30 * dt * w.k; k.kz -= nz * 30 * dt * w.k; } }
      else if (h.type === 'gate') { const lat = h.lat = (hw - 1.6) * Math.sin((T + (h.ph || 0)) * TAU / h.per) * h.s; m.point(h.i, lat, P); h.x = P.x; h.y = P.y; h.z = P.z; h.yaw = P.yaw; for (const k of this.karts) { const d = tr.delta(h.i, k.i) * m.ds; if (Math.abs(d) < 1.7 && Math.abs(k.lat - lat) < 2.5 && k.y < k.gy + 1.7 && !k.sf.cut) this.hit(k, h.skin); } }
      else if (h.type === 'spin') { const a = h.a = T * h.w * h.s; for (const k of this.karts) { if (k.y > k.gy + 1 || k.sf.cut) continue; const dx = k.x - h.x, dz = k.z - h.z, d = Math.hypot(dx, dz); if (d > hw * .56 + 1) continue; const c = Math.cos(a), s = Math.sin(a), al = dx * s + dz * c, ac = Math.abs(dx * c - dz * s); if (d < 1.7 || ac < .95 && Math.abs(al) < hw * .56) this.hit(k, h.skin); } }
      else if (h.type === 'fall') { const c = Math.floor((T + h.ph) / h.per), t = (T + h.ph) - c * h.per; if (h.c !== c) { h.c = c; h.lat = (((c * 7 + Math.round(h.i)) * 37 % 100) / 100 * 2 - 1) * (hw - 2); m.point(h.i, h.lat, P); h.x = P.x; h.y = P.y; h.z = P.z; h.done = false; } h.k = t; h.on = t < h.per * .8; if (t > 1.5 && !h.done) { h.done = true; this.ev('impact', null, { x: h.x, y: h.y, z: h.z, skin: h.skin }); } if (t > 1.45 && h.on) for (const k of this.karts) { const dx = k.x - h.x, dz = k.z - h.z; if (dx * dx + dz * dz < 5 && k.y < h.y + 2.2) this.hit(k, h.skin); } }
      else if (h.type === 'log') { const R0 = hw + 13, tau = mod(T + h.ph, h.per), lat = -h.s * R0 + h.s * 8.5 * tau; h.on = Math.abs(lat) <= R0; h.lat = lat; h.dir = h.s; h.roll = tau * 8.5 / .75; if (!h.on) continue; m.point(h.i, lat, P); const q = { i: h.i }, o = h.o || (h.o = {}); tr.surface(P.x, P.z, q, o); h.x = P.x; h.z = P.z; h.y = o.y + .75; h.yaw = P.yaw; for (const k of this.karts) if (Math.abs(tr.delta(h.i, k.i)) * m.ds < 3.4 && Math.abs(k.lat - lat) < 1.5 && Math.abs(k.y + .5 - h.y) < 1.5) { if (this.hit(k, 'log')) { k.kx += m.get(m.nx, h.i) * h.s * 6; k.kz += m.get(m.nz, h.i) * h.s * 6; } } }
      else if (h.type === 'truck') { h.ci = mod(h.i0 + h.v * T / m.ds, tr.N); m.point(h.ci, h.lat, P); h.x = P.x; h.y = P.y; h.z = P.z; h.yaw = P.yaw; h.pitch = Math.atan(m.get(m.slope, h.ci)); for (const k of this.karts) { const d = tr.delta(h.ci, k.i) * m.ds, l = k.lat - h.lat; if (Math.abs(d) > 5.9 || Math.abs(l) > 2.2 || Math.abs(k.y - h.y) > 3 || k.rocket > 0 || k.rescue > 0 || k.sf.cut) continue; const s = Math.abs(l) < .3 ? -Math.sign(h.lat) : Math.sign(l), nx = m.get(m.nx, k.i), nz = m.get(m.nz, k.i); if (d < -3.5 && k.v > h.v + 8 && Math.abs(l) < 1.9) this.hit(k, 'truck'); k.x += nx * s * 7 * dt; k.z += nz * s * 7 * dt; k.kx += nx * s * 20 * dt; k.kz += nz * s * 20 * dt; if (d < -3.5) k.v = Math.min(k.v, h.v); if (k.bumpT !== Math.floor(T * 2)) { k.bumpT = Math.floor(T * 2); this.ev('bump', k, { p: 7 }); } } }
      else if (h.type === 'ice') { if (h.st) { h.t += dt; if (this.guest) { } else if (h.st === 1 && h.t > 1.7) { h.st = 2; h.t = 0; this.ev('icebreak', null, { x: h.x, y: h.y, z: h.z }); } else if (h.st === 2 && h.t > 5.5) { h.st = 0; h.t = 0; } } if (this.state === 'go' && !this.guest) for (const k of this.karts) { if (!k.grounded || k.rescue > 0) continue; const dx = k.x - h.x, dz = k.z - h.z, d = dx * dx + dz * dz; if (d < h.r * h.r) { if (!h.st) { h.st = 1; h.t = 0; this.ev('icecrack', null, { x: h.x, y: h.y, z: h.z }); } else if (h.st === 2 && d < (h.r - .5) ** 2 && k.rocket <= 0 && k.inv <= 0) this.save(k, true); } } }
    }
  }
  twister(s, dt) {
    const tr = this.track, m = tr.main; if (!s.lock) { const t = s.tgt = this.order.find(k => !k.finished); if (!t) { s.life = 0; return; } tr.main.locate(s.x, s.z, s.i, 24, tr._o); s.i = tr._o.i; const p = m.point(s.i + 6, 0, this._tw || (this._tw = {})), a = Math.atan2(p.x - s.x, p.z - s.z), v = 74 * Math.max(1, this.cls.mul); s.dx = Math.sin(a); s.dz = Math.cos(a); s.x += s.dx * v * dt; s.z += s.dz * v * dt; s.y = damp(s.y, p.y + 3, 6, dt); if (Math.hypot(t.x - s.x, t.z - s.z) < 34) { s.lock = 2.6; this.ev('twwarn', t); } return; }
    const t = s.tgt; s.lock -= dt; s.x = damp(s.x, t.x, 9, dt); s.z = damp(s.z, t.z, 9, dt); s.y = t.y + Math.max(0, s.lock) * 2.6; if (t.finished) { s.life = 0; return; }
    if (s.lock <= .02) { s.life = 0; this.ev('twister', t, { x: t.x, y: t.y, z: t.z }); for (const k of this.karts) { const d = Math.hypot(k.x - s.x, k.z - s.z); if (d < 4.4 && k.rescue <= 0) { if (k.boost > 0 || k.glide || k.rocket > 0) this.ev('twdodge', k); else this.hit(k, 'twister', s.own); } } }
  }
  items(dt) {
    const tr = this.track, m = tr.main;
    for (const o of this.orbs) { if (o.t > 0) { o.t -= dt; continue; } for (const k of this.karts) { const dx = k.x - o.x, dz = k.z - o.z; if (dx * dx + dz * dz < 4.4 && Math.abs(k.y + 1 - o.y) < 2.6) { o.t = 3.2; if (!k.item && k.roul <= 0 && !k.finished) k.roul = k.auto ? 1 : 1.5; this.ev('orb', k, { o }); break; } } }
    for (const s of this.shots) {
      s.life -= dt; s.safe -= dt; if (s.type === 'twister') { this.twister(s, dt); continue; } const k = { i: s.i };
      if (s.type === 'ball') {
        s.x += s.dx * s.v * dt; s.z += s.dz * s.v * dt; tr.surface(s.x, s.z, k, s.sf); s.i = k.i; const i = Math.floor(s.i) % tr.N, sd = Math.sign(s.sf.mainLat), w = sd > 0 ? tr.wallR[i] : tr.wallL[i];
        if (Math.abs(s.sf.mainLat) > tr.def.hw - .2 && !s.sf.cut) { if (w || Math.abs(s.sf.mainLat) > tr.def.hw + 6) { const nx = m.nx[i] * sd, nz = m.nz[i] * sd, d = s.dx * nx + s.dz * nz; if (d > 0) { s.dx -= 2 * d * nx; s.dz -= 2 * d * nz; this.ev('ping', null, { x: s.x, y: s.y, z: s.z }); } } }
        s.vy -= 40 * dt; s.y += s.vy * dt; if (s.y < s.sf.y + .5) { s.y = s.sf.y + .5; s.vy = 7; }
      } else {
        const t = s.tgt; tr.main.locate(s.x, s.z, s.i, 24, tr._o); s.i = tr._o.i; const lat0 = tr._o.lat; let gx, gz, ty;
        if (t && !t.finished && Math.hypot(t.x - s.x, t.z - s.z) < 22) { gx = t.x; gz = t.z; ty = t.y + .9; } else { const p = m.point(s.i + 8, clamp(tr.line[mod(Math.round(s.i + 8), tr.N)], -4, 4), this._t2 || (this._t2 = {})); gx = p.x; gz = p.z; ty = p.y + 1.7; }
        const a = Math.atan2(gx - s.x, gz - s.z), c = Math.atan2(s.dx, s.dz), n = c + clamp(wrapPi(a - c), -4.5 * dt, 4.5 * dt); s.dx = Math.sin(n); s.dz = Math.cos(n); s.x += s.dx * s.v * dt; s.z += s.dz * s.v * dt; s.y = damp(s.y, ty, 9, dt);
        if ((this.net ? t?.isPlayer : t === this.player) && !s.warned && Math.hypot(t.x - s.x, t.z - s.z) < 60) { s.warned = 1; this.ev('warn', t); }
      }
      for (const q of this.karts) { if (q === s.own && s.safe > 0) continue; const dx = q.x - s.x, dz = q.z - s.z; if (dx * dx + dz * dz < 3.6 && Math.abs(q.y + .7 - s.y) < 2.2 && q.rescue <= 0 && q.ghost <= 0) { if (q.mirror > 0 && s.own !== q) { const o = s.own; s.own = q; s.dx = -s.dx; s.dz = -s.dz; s.safe = .4; s.life = Math.max(s.life, 4); s.v = Math.max(s.v, 58); if (s.type === 'homing') { s.tgt = o; s.warned = 0; } this.ev('reflect', q, { x: s.x, y: s.y, z: s.z }); break; } if (q.decoy > 0 && q.decoyT > 0 && s.own !== q) { q.decoy--; s.life = 0; this.ev('decoyhit', q, { x: s.x, y: s.y, z: s.z }); break; } if (q.hold && (s.dx * Math.sin(q.yaw) + s.dz * Math.cos(q.yaw)) > .2) { q.hold = null; q.item = null; q.inv = Math.max(q.inv, .4); this.ev('guard', q); } else this.hit(q, s.type, s.own); s.life = 0; this.ev('boom', q, { x: s.x, y: s.y, z: s.z }); break; } }
      for (const t of this.traps) if (s.life > 0) { const dx = t.x - s.x, dz = t.z - s.z; if (dx * dx + dz * dz < 2.2 && s.type === 'ball') { t.dead = true; s.life = 0; this.ev('boom', null, { x: s.x, y: s.y, z: s.z }); } }
    }
    this.shots = this.shots.filter(s => s.life > 0);
    for (const k of this.karts) if (k.hold) { const x = k.x - Math.sin(k.yaw) * 2.1, z = k.z - Math.cos(k.yaw) * 2.1; for (const q of this.karts) if (q !== k && Math.abs(q.y - k.y) < 1.5 && Math.hypot(q.x - x, q.z - z) < 1.35 && q.inv <= 0 && q.rescue <= 0) { const it = k.hold; k.hold = null; k.item = null; this.hit(q, it, k); this.ev('guard', k); break; } }
    for (const t of this.traps) { t.arm -= dt; t.t += dt; if (t.fly > 0) { t.fly -= dt; continue; } for (const k of this.karts) { if (k === t.own && t.arm > 0) continue; const dx = k.x - t.x, dz = k.z - t.z; if (dx * dx + dz * dz < 4.2 && Math.abs(k.y - t.y) < 1) { if (this.hit(k, 'oil', t.own) || k.rocket > 0) { t.dead = true; break; } } } }
    for (const z of this.zones) { z.t += dt; if (z.type === 'tornado') { const lat = clamp(z.lat + Math.sin(z.t * 1.4 + z.ph) * 3.5, -tr.def.hw + 2, tr.def.hw - 2), p = m.point(z.i, lat, this._z || (this._z = {})); z.x = p.x; z.z = p.z; z.y = p.y; } }
    for (const k of this.karts) { k.zs = Math.max(0, (k.zs || 0) - dt); if (k.out) continue; for (const z of this.zones) { if (z.own === k && (z.type === 'slowf' || z.t < 1.5) || z.own?.team != null && z.own.team === k.team) continue; const dx = k.x - z.x, dz = k.z - z.z; if (dx * dx + dz * dz > z.r * z.r || Math.abs(k.y - z.y) > 4) continue; if (z.type === 'slowf') { if (k.shield <= 0 && k.ghost <= 0 && k.rocket <= 0) k.zs = .15; } else if (z.t > .6) this.hit(k, 'twister', z.own); }
      if (k.magnet > 0) { k.pull = false; for (const c of this.coins) if (c.t <= 0) { const dx = k.x - c.x, dz = k.z - c.z, d = dx * dx + dz * dz; if (d < 170 && Math.abs(k.y - c.y) < 6) { c.t = this.karts.length > 1 ? 7 : 12; if (k.coins < 10) k.coins++; k.got = (k.got || 0) + 1; this.ev('coin', k, { c }); break; } } for (const o of this.karts) if (o !== k && !o.out) { const dx = o.x - k.x, dz = o.z - k.z, f = dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw); if (f > 2 && f < 40 && Math.abs(-dx * Math.cos(k.yaw) + dz * Math.sin(k.yaw)) < 7) { k.pull = true; break; } } } else k.pull = false; }
    this.zones = this.zones.filter(z => z.t < z.life); this.traps = this.traps.filter(t => !t.dead && t.t < 60);
    for (const k of this.karts) if (!k.finished && !k.isPlayer === false) { if (k.rocket > 0 && !k.auto) { k.auto = true; k.rk = true; } else if (k.rocket <= 0 && k.rk) { k.auto = false; k.rk = false; k.input = { steer: 0, gas: 1, brake: 0, drift: false, item: false }; } }
  }
  /* 近道・分岐をたどる。たどっている間は true */
  route(k) {
    const tr = this.track, a = k.ai, I = k.input; if (a.path) { const c = a.path, o = this._ro || (this._ro = {}); c.locate(k.x, k.z, null, 0, o); if (o.i > c.M - 9 || o.dist > 26 || k.rescue > 0 || (a.pt += 1 / 60) > 14) { a.path = null; return false; } const inn = tr.delta(c.from, k.i) > 1 || k.sf.cut, p = c.point(clamp(inn ? o.i + 4 + k.v * .14 : 4, 0, c.M - 1), 0, this._rp || (this._rp = {})), an = wrapPi(Math.atan2(p.x - k.x, p.z - k.z) - k.yaw); I.steer = clamp(-an * 2.5, -1, 1); I.drift = false; I.gas = 1; I.brake = Math.abs(an) > .7 && k.v > 18 ? 1 : 0; I.item = false; return true; }
    if (k.rocket > 0 || k.finished || this.state !== 'go') return false; for (const c of tr.cuts) { if (c.storm && !tr.gateOpen(c)) continue; const d = tr.delta(k.i, c.from); if (d > 6 && d < 12 && a.asked !== c.from + k.lap * 1e4) { a.asked = c.from + k.lap * 1e4; if (R() < (c.branch ? .22 + this.cls.cut * .3 : this.cls.cut * .55) * k.per.risk) { a.path = c; a.pt = 0; } } } return false;
  }
  /* 闘技場のCPU：風玉を拾い、近い相手をねらう */
  hunt(k, dt) {
    const I = k.input, a = k.ai, tr = this.track, m = tr.main; a.useT -= dt; let gx, gz, bd = 1e9; if (!k.item && k.roul <= 0) for (const o of this.orbs) if (o.t <= 0) { const d = Math.hypot(o.x - k.x, o.z - k.z); if (d < bd) { bd = d; gx = o.x; gz = o.z; } } let E = null, ed = 1e9; for (const o of this.karts) if (o !== k && !o.out && o.inv <= 0) { const d = Math.hypot(o.x - k.x, o.z - k.z) * (1 + (o.id * 7 + k.id * 3) % 5 * .1); if (d < ed) { ed = d; E = o; } } if (gx == null && E) { gx = E.x; gz = E.z; } if (gx == null) { const p = m.point(k.i + 12, 0); gx = p.x; gz = p.z; }
    const ci = m.point(k.i, 0, this._hc || (this._hc = {})), cr = tr.def.hw - 4; let an = wrapPi(Math.atan2(gx - k.x, gz - k.z) - k.yaw); if (Math.abs(k.lat) > cr) { const p = m.point(k.i + 7, k.lat * .4); an = wrapPi(Math.atan2(p.x - k.x, p.z - k.z) - k.yaw); } else if (Math.abs(tr.delta(k.i, m.locate(gx, gz, null, 0, this._hl || (this._hl = {})).i)) > tr.N * .22) { const s = Math.sign(tr.delta(k.i, this._hl.i)), p = m.point(k.i + s * 9, k.lat * .6); an = wrapPi(Math.atan2(p.x - k.x, p.z - k.z) - k.yaw); }
    a.stk = Math.abs(k.v) < 3 ? (a.stk || 0) + dt : 0; if (a.stk > .8) a.rv = .9; if (a.rv > 0) { a.rv -= dt; I.gas = 0; I.brake = 1; I.steer = 1; } else { I.gas = 1; I.brake = Math.abs(an) > 1.2 && k.v > 14 ? 1 : 0; I.steer = clamp(-an * 2.2, -1, 1); } I.drift = false; I.dir = 0; I.item = false;
    if (k.hold) { if (a.useT > 0) I.item = true; return; } if (k.item && a.useT < 0 && this.clock > 3) { const face = E ? Math.abs(wrapPi(Math.atan2(E.x - k.x, E.z - k.z) - k.yaw)) : 9; if (!['ball', 'tornado', 'gust'].includes(k.item) || face < .2 && ed < 34 || R() < .01) { I.item = true; a.useT = R.range(.3, .9); } }
  }
  /* 脱落 */
  drop(k) { if (k.out) return; k.out = true; k.place = this.alive--; k.outAt = this.clock; k.rescue = 1e9; k.item = null; k.hold = null; k.input = { steer: 0, gas: 0, brake: 0, drift: false, item: false }; this.ev('out', k); if (k.isPlayer) this.end(k); }
  end(k) { if (k.finished) return; k.finished = true; k.time = this.clock; if (!k.laps.length) k.laps.push(this.clock); k.auto = true; this.ev('finish', k); }
  judge(dt) {
    if (this.state !== 'go') return; const L = this.karts, T = this.clock, live = L.filter(k => !k.out);
    if (this.rule === 'survival') { if (live.length > 1 && T > this.outNext) { this.outNext = T + (live.length > 6 ? 9 : 13); this.drop([...live].sort((a, b) => a.total - b.total)[0]); } }
    if (this.rule === 'drift') for (const k of live) if (k.drift && k.grounded && !k.finished) { const g = Math.min(1.4, Math.abs(k.vis) * 2) * Math.abs(k.v) * dt * (1 + .25 * k.combo) * (1 + .3 * k.level); k.score += g; k.ds = (k.ds || 0) + g; } else k.ds = 0;
    if (this.rule === 'check') { const c = this.cp, k = this.player; c.left -= dt; if (k.total / this.track.N * 8 >= c.next) { c.next++; c.n++; const b = Math.max(5, (this.track.L / 8 / 30) * Math.pow(.985, c.n)) / this.cls.mul ** .5; c.left += b; this.ev('cp', k, { b }); } if (c.left <= 0 && !k.finished) { c.left = 0; this.end(k); } }
    if (this.limit && T > this.limit && !this.over) { this.over = true; for (const k of this.karts) if (!k.finished) { if (k.isPlayer) this.end(k); } }
    const now = this.karts.filter(k => !k.out); if ((this.rule === 'survival' || this.rule === 'arena') && now.length === 1 && !now[0].finished) { now[0].place = 1; if (now[0].isPlayer) this.end(now[0]); else now[0].finished = true; }
  }
  rank() { if (this.rule && this.rule !== 'check') { const s = this.rule === 'survival' ? k => k.total : this.rule === 'drift' ? k => k.score : k => k.life * 100 + k.score, l = this.karts.filter(k => !k.out).sort((a, b) => s(b) - s(a) || a.id - b.id); if (!this.over) l.forEach((k, i) => { if (!k.finished || this.rule !== 'survival') k.place = i + 1; }); this.order = [...this.karts].sort((a, b) => a.place - b.place); return; }
    const l = [...this.karts].sort((a, b) => a.finished && b.finished ? a.place - b.place : a.finished ? -1 : b.finished ? 1 : b.total - a.total); l.forEach((k, i) => { if (!k.finished) { const p = i + 1; if (p < k.place && this.state === 'go' && this.clock > 5 && k.ovT <= 0 && l[i + 1] && Math.abs(l[i + 1].total - k.total) < 6 && k.v > 12) { k.ovT = 2; k.stat.pass++; this.gain(k, 6, 'pass'); } k.place = p; } }); if (this.stormMode && !this.storming && this.laps > 1 && l[0].lap >= this.laps - 1) this.stormOn(); this.order = l; }
  stormOn() { this.storming = true; this.track.open = true; if (this.track.tornado) this.drafts = [...this.track.drafts, this.track.tornado]; this.wind.ts = 1; this.wind.next = Math.min(this.wind.next, 8); this.ev('tempestlap'); }
  /* 未完走のカートにも順位と見込みタイムを付ける */
  settle() { let last = 0; for (const k of this.order) { if (!k.finished) { const rem = (this.laps * this.track.N - k.total) * this.track.main.ds; k.time = Math.max(last + .05, this.clock + rem / (k.vmax * .9)); } last = k.time; } return this.order; }
}
