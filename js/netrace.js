// オンライン対戦の同期：ホストが判定し、子機は手元で先に動かして、届いた正しい状態から計算し直す
import { clamp, mod, wrapPi } from './util.js';
import { ITEMS } from './data.js';

export const DT = 1 / 60, SNAP = 3, KEEP = 12, LEAD = 24;
const IT = Object.keys(ITEMS), itN = v => v ? IT.indexOf(v) + 1 : 0, itS = n => n ? IT[n - 1] || null : null;
/* 1台分の状態。F=実数 T=ゼロでないものだけ送る時間や量 B=小さな整数 G=はい・いいえ */
const F = ['x', 'y', 'z', 'yaw', 'v', 'vy', 'kx', 'kz', 'i', 'total', 'gRate'], FN = F.length;
const T = ['boost', 'inv', 'shield', 'slow', 'rocket', 'roul', 'rescue', 'spin', 'stall', 'wet', 'tailw', 'magnet', 'ghost', 'mirror', 'decoyT', 'charge', 'lvT', 'wantDrift', 'comboT', 'ringT', 'zs', 'offT', 'jam', 'outT', 'air', 'bub', 'boostPow', 'trickT', 'tempest', 'cutP', 'ovT', 'bumpT'], TB = ['ropeT', 'bombT', 'bell', 'bombC', 'towed'];
const T2 = [['en', 500, 0], ['slip', 1e4, 2], ['wp', 1e4, 1], ['ry', 50, 200], ['goodI', 20, 0], ['gl', 1, 0]], B = ['level', 'lap', 'itemN', 'coins', 'place', 'combo', 'decoy', 'life', 'ropeO', 'bombO', 'score'];
const G = ['grounded', 'hopping', 'trick', 'glide', 'finished', 'out', 'auto', 'pd', 'pi', 'wl', 'rk', 'pull', 'sky', 'spr'], NUM = new Set(['trick', 'glide', 'sky', 'spr']);
export const packIn = (o, I) => { o[0] = Math.round(clamp(I.steer, -1, 1) * 127); o[1] = (I.gas ? 1 : 0) | (I.brake ? 2 : 0) | (I.drift ? 4 : 0) | (I.item ? 8 : 0) | (I.wind ? 16 : 0) | ((I.dir || 0) + 1 << 5); return o; };
export const unpackIn = (a, b) => ({ steer: (a > 127 ? a - 256 : a) / 127, gas: b & 1, brake: b & 2 ? 1 : 0, drift: !!(b & 4), item: !!(b & 8), wind: !!(b & 16), dir: (b >> 5 & 3) - 1 });
const scratch = new DataView(new ArrayBuffer(32768));

/* ---- ホスト → 子機：いまの状態 ---- */
export function encodeSnap(r, full) {
  const d = scratch, tr = r.track; let p = 1; const u8 = v => d.setUint8(p++, v & 255), u16 = v => { d.setUint16(p, clamp(Math.round(v), 0, 65535)); p += 2; }, f32 = v => { d.setFloat32(p, v || 0); p += 4; };
  d.setUint8(0, 2); u8(0); /* 余裕（相手ごとに入れる） */ d.setUint32(p, r.n); p += 4; f32(r.clock); const w = r.wind, s = r.scn;
  u8((r.state === 'go' ? 1 : 0) | (r.storming ? 2 : 0) | (s && s.t >= 0 ? 4 : 0) | (tr.erupt ? 8 : 0) | (full ? 16 : 0)); f32(w.a); f32(w.s); f32(w.ta); f32(w.ts); if (s && s.t >= 0) { f32(s.t); f32(s.wi); u8(s.k?.id ?? 0); }
  const ice = r.hazAll.filter(h => h.type === 'ice'); u8(ice.length); for (const h of ice) { u8(h.st); u16(h.t * 1000); }
  for (const L of [r.coins, r.orbs]) { u8(L.length); for (let i = 0; i < L.length; i += 8) { let b = 0; for (let q = 0; q < 8; q++) if (L[i + q]?.t > 0) b |= 1 << q; u8(b); } }
  u8(r.karts.length); for (const k of r.karts) {
    for (const n of F) f32(k[n]); u8(clamp(k.steer, -1, 1) * 127); const I = packIn([0, 0], k.input); u8(I[0]); u8(I[1]); let g = 0; G.forEach((n, i) => { if (k[n]) g |= 1 << i; }); u16(g);
    u8((k.drift + 1) | (k.level << 2)); u8(itN(k.item)); u8(itN(k.hold)); for (const n of B) if (n !== 'level') u8(k[n]); u8(k.sf.cut ? tr.cuts.indexOf(k.sf.cut) + 1 : 0); u16(k.startPress == null ? 0 : (k.startPress + 10) * 1000); u16(k.secN); u8(k.sec);
    let m = 0; T.forEach((n, i) => { if (k[n] > 0) m |= 1 << i; }); d.setUint32(p, m >>> 0); p += 4; T.forEach((n, i) => { if (k[n] > 0) u16(k[n] > 65 ? 65e3 : k[n] * 1000); }); let m2 = 0; TB.forEach((n, i) => { if (k[n] > 0) m2 |= 1 << i; }); u8(m2); TB.forEach(n => { if (k[n] > 0) u16(k[n] * 1000); }); for (const [n, s, o] of T2) u16(((k[n] || 0) + o) * s);
  }
  u8(Math.min(30, r.shots.length)); for (const s of r.shots.slice(0, 30)) { s.uid ??= r.uid = (r.uid || 0) % 60000 + 1; u16(s.uid); u8(['ball', 'homing', 'twister'].indexOf(s.type)); f32(s.x); f32(s.y); f32(s.z); f32(Math.atan2(s.dx, s.dz)); f32(s.v ?? (s.lock ? 0 : 74 * Math.max(1, r.cls.mul))); u8(s.own?.id ?? 255); u8(s.tgt?.id ?? 255); u16(Math.max(0, s.life) * 1000); u16(Math.max(0, s.lock || 0) * 1000); f32(s.vy || 0); f32(s.sf?.y ?? s.y); }
  if (full) { const t = r.traps, z = r.zones; u8(t.length); for (const a of t) { a.uid ??= r.uid = (r.uid || 0) % 60000 + 1; u16(a.uid); for (const n of ['x', 'y', 'z', 'yaw', 'i']) f32(a[n]); u16(a.t * 1000); u16(Math.max(0, a.arm) * 1000); u16(Math.max(0, a.fly) * 1000); u8(a.own?.id ?? 255); f32(a.fx); f32(a.fy); f32(a.fz); } u8(z.length); for (const a of z) { a.uid ??= r.uid = (r.uid || 0) % 60000 + 1; u16(a.uid); u8(a.type === 'tornado' ? 1 : 0); for (const n of ['x', 'y', 'z', 'i', 'lat', 'ph', 'r']) f32(a[n]); u16(a.t * 1000); u16(a.life * 1000); u8(a.own?.id ?? 255); } }
  return d.buffer.slice(0, p);
}
export const snapTick = b => new DataView(b).getUint32(2);
/* 届いた状態を、そのままレースに入れる */
export function applySnap(r, buf) {
  const d = new DataView(buf), tr = r.track, K = r.karts; let p = 1; const u8 = () => d.getUint8(p++), i8 = () => d.getInt8(p++), u16 = () => { p += 2; return d.getUint16(p - 2); }, f32 = () => { p += 4; return d.getFloat32(p - 4); }, who = () => K[u8()] || null;
  i8(); r.n = d.getUint32(p); p += 4; r.clock = f32(); const g = u8(), w = r.wind, s = r.scn; r.state = g & 1 ? 'go' : 'count'; w.a = f32(); w.s = f32(); w.ta = f32(); w.ts = f32(); if (g & 2 && !r.storming) r.stormNow = true; if (g & 4) { const t = f32(), wi = f32(), k = who(); if (s) { s.t = t; s.wi = wi; s.k = k; } } tr.erupt = !!(g & 8);
  const ice = r.hazAll.filter(h => h.type === 'ice'), n = u8(); for (let i = 0; i < n; i++) { const a = u8(), b = u16() / 1000; if (ice[i]) { ice[i].st = a; ice[i].t = b; } }
  const now = performance.now(); for (const L of [r.coins, r.orbs]) { const n = u8(); for (let i = 0; i < n; i += 8) { const b = u8(); for (let q = 0; q < 8 && i + q < n; q++) { const o = L[i + q]; if (!o) continue; if (b & 1 << q) { if (!(o.t > 0)) o.t = 99; o.lp = 0; } else if (o.t > 0 && !(o.lp > now)) o.t = 0; } } }
  const kn = u8(); for (let j = 0; j < kn; j++) {
    const k = K[j] || {}; for (const n of F) k[n] = f32(); k.steer = i8() / 127; const a = u8(), b = u8(); k.input = unpackIn(a, b); const g = u16(); G.forEach((n, i) => { const v = !!(g & 1 << i); k[n] = NUM.has(n) ? +v : v; }); const q = u8(); k.drift = (q & 3) - 1; k.level = q >> 2; k.item = itS(u8()); k.hold = itS(u8()); for (const n of B) if (n !== 'level') k[n] = u8(); const c = u8(), sp = u16(); k.startPress = sp ? sp / 1000 - 10 : null; k.secN = u16(); k.sec = u8();
    const m = d.getUint32(p); p += 4; T.forEach((n, i) => { k[n] = m & 1 << i ? u16() / 1000 : 0; }); const m2 = u8(); TB.forEach((n, i) => { k[n] = m2 & 1 << i ? u16() / 1000 : 0; }); for (const [n, s, o] of T2) k[n] = u16() / s - o; if (k.out) k.rescue = 1e9; if (!k.sf) continue; k.sf.cut = c ? tr.cuts[c - 1] : null; tr.surface(k.x, k.z, k, k.sf); k.prevProg = k.sf.prog; k.lat = k.sf.mainLat; k.gy = k.sf.y;
  }
  r.order = [...K].sort((a, b) => a.place - b.place); const ang = s => { const a = f32(); s.dx = Math.sin(a); s.dz = Math.cos(a); };
  { const n = u8(), O = new Map(r.shots.map(s => [s.uid, s])), L = []; for (let i = 0; i < n; i++) { const id = u16(), s = O.get(id) || { uid: id, sf: {} }; s.type = ['ball', 'homing', 'twister'][u8()]; s.x = f32(); s.y = f32(); s.z = f32(); ang(s); s.v = f32(); s.own = who(); s.tgt = who(); s.life = u16() / 1000; s.lock = u16() / 1000; s.vy = f32(); s.fy = f32(); L.push(s); } r.shots = L; }
  if (g & 16) { const O = new Map([...r.traps, ...r.zones].map(s => [s.uid, s])); let n = u8(), L = []; for (let i = 0; i < n; i++) { const id = u16(), a = O.get(id) || { uid: id }; for (const q of ['x', 'y', 'z', 'yaw', 'i']) a[q] = f32(); a.t = u16() / 1000; a.arm = u16() / 1000; a.fly = u16() / 1000; a.own = who(); a.fx = f32(); a.fy = f32(); a.fz = f32(); L.push(a); } r.traps = L; n = u8(); L = []; for (let i = 0; i < n; i++) { const id = u16(), a = O.get(id) || { uid: id }; a.type = u8() ? 'tornado' : 'slowf'; for (const q of ['x', 'y', 'z', 'i', 'lat', 'ph', 'r']) a[q] = f32(); a.t = u16() / 1000; a.life = u16() / 1000; a.own = who(); L.push(a); } r.zones = L; }
}

/* ---- 子機の1コマ：車の動きと、時刻で決まる仕掛けだけを進める ---- */
export function guestStep(r, inp) {
  const dt = DT, tr = r.track, K = r.karts, me = r.player, prev = r.clock; r.n++; r.t += dt; r.clock += dt; if (!me.auto && inp && !r.spec) me.input = { ...inp };
  if (r.state === 'count') { for (const s of [-3, -2, -1]) if (prev < s && r.clock >= s) r.ev('count', null, { n: -s }); if (r.clock >= 0) { r.state = 'go'; r.ev('go'); for (const k of K) if (!k.auto && k.startPress != null) { const p = k.startPress; if (p > -.24) { r.addBoost(k, 1.7, 1.05); r.ev('startdash', k, { l: 2 }); } else if (p > -.6) { r.addBoost(k, .85, .9); r.ev('startdash', k, { l: 1 }); } else { k.stall = 1.1; r.ev('stall', k); } } } }
  const w = r.wind; if (w.on && r.state === 'go') { tr.windOn = true; tr.windAt = w; for (const c of tr.cuts) if (c.storm) c.was = tr.gateOpen(c); for (const q of tr.ramps) if (q.wind) q.lit = Math.cos(w.a - q.yaw) * w.s > .26; w.a = wrapPi(w.a + wrapPi(w.ta - w.a) * Math.min(1, dt * 1.3)); w.s += (w.ts - w.s) * (1 - Math.exp(-1.2 * dt)); }
  for (const k of K) { if (k.out) continue; r.move(k, dt); r.windUse(k, dt); } const c = r.scn; if (c && c.t >= 0 && c.t < c.dur) r.scene(dt); r.hazards(dt); r.collide(dt); r.bombs(dt);
  for (const s of r.shots) { s.life -= dt; if (s.type === 'twister' && s.lock > 0 && s.tgt) { const q = 1 - Math.exp(-9 * dt); s.lock = Math.max(.001, s.lock - dt); s.x += (s.tgt.x - s.x) * q; s.z += (s.tgt.z - s.z) * q; s.y = s.tgt.y + s.lock * 2.6; continue; } s.x += s.dx * s.v * dt; s.z += s.dz * s.v * dt; if (s.type === 'ball') { s.vy -= 40 * dt; s.y += s.vy * dt; if (s.y < s.fy + .5) { s.y = s.fy + .5; s.vy = 7; } } }
  for (const t of r.traps) { t.t += dt; t.arm -= dt; if (t.fly > 0) t.fly -= dt; } for (const z of r.zones) { z.t += dt; if (z.type === 'tornado') { const q = tr.main.point(z.i, clamp(z.lat + Math.sin(z.t * 1.4 + z.ph) * 3.5, -tr.def.hw + 2, tr.def.hw - 2)); z.x = q.x; z.z = q.z; z.y = q.y; } } for (const k of K) k.zs = Math.max(0, k.zs - dt);
  if (!r.re && !r.spec && !me.auto && me.rescue <= 0) { const now = performance.now(); for (const c of r.coins) if (!(c.t > 0) && (me.x - c.x) ** 2 + (me.z - c.z) ** 2 < (c.air ? 9 : 3) && Math.abs(me.y + .8 - c.y) < (c.air ? 3.2 : 1.5)) { c.t = 99; c.lp = now + 700; r.ev('coin', me, { c }); } for (const o of r.orbs) if (!(o.t > 0) && (me.x - o.x) ** 2 + (me.z - o.z) ** 2 < 4.4 && Math.abs(me.y + 1 - o.y) < 2.6) { o.t = 99; o.lp = now + 700; r.ev('orb', me, { o }); } }
}

/* ---- 出来事の受け渡し ---- */
/* 自分の車の、手元で先に起こる出来事（ホストから届いた分は使わない） */
const OWN = new Set(['hop', 'trick', 'level', 'driftout', 'boost', 'land', 'jump', 'wall', 'scrape', 'bump', 'kartbump', 'en', 'enfull', 'enlow', 'cast', 'glide', 'windjump', 'bubble', 'ring', 'hold', 'slip', 'slipburst', 'startdash', 'stall', 'coin', 'orb', 'wet', 'use', 'splash', 'rescue', 'drop', 'rocketend', 'rocket', 'ropeend']), LOCAL = new Set(['count', 'go', 'impact', 'change']), SKIP = new Set(['en', 'scrape', 'enlow', 'enfull', 'hop', 'land', 'jump', 'wall', 'level', 'bump', 'kartbump', 'slip', ...LOCAL]);
export function packEv(r, e) {
  if (SKIP.has(e.type)) return null; const tr = r.track, o = {}; for (const q in e) { const v = e[q]; if (v == null) continue; if (typeof v !== 'object') { o[q] = typeof v === 'number' ? +v.toFixed(3) : v; continue; } let i; if ((i = r.karts.indexOf(v)) >= 0) o[q] = ['k', i]; else if ((i = r.coins.indexOf(v)) >= 0) o[q] = ['c', i]; else if ((i = r.orbs.indexOf(v)) >= 0) o[q] = ['o', i]; else if ((i = tr.rings.indexOf(v)) >= 0) o[q] = ['r', i]; else if ((i = tr.cuts.indexOf(v)) >= 0) o[q] = ['u', i]; else o[q] = ['x', Object.fromEntries(Object.entries(v).filter(([, a]) => typeof a !== 'object'))]; }
  if (e.type === 'gotitem') o.item = e.k.item; if (e.type === 'finish') { o.time = e.k.time; o.laps = e.k.laps; o.stat = { ...e.k.stat }; o.got = e.k.got || 0; o.place = e.k.place; } return o;
}
/* 子機で使う形に戻す。使わないものは null */
export function openEv(r, o) {
  const tr = r.track, M = { k: r.karts, c: r.coins, o: r.orbs, r: tr.rings, u: tr.cuts }, e = {}; for (const q in o) { const v = o[q]; e[q] = Array.isArray(v) && q !== 'laps' ? v[0] === 'x' ? v[1] : M[v[0]]?.[v[1]] : v; } if (e.k === undefined && 'k' in o) return null; const k = e.k;
  if (e.type === 'lap') { k.laps.push(e.t); k.lapStart += e.t; k.lap = Math.max(k.lap, e.lap); } if (e.type === 'finish') { k.finished = true; k.time = e.time; k.laps = e.laps; k.stat = e.stat; k.got = e.got; k.place = e.place; k.auto = true; } if (e.type === 'scene' && r.scn && r.scn.t < 0) { r.scn.t = 0; r.scn.k = k; } if (e.type === 'tempestlap') { if (r.storming) return null; r.stormNow = false; r.storming = true; tr.open = true; if (tr.tornado) r.drafts = [...tr.drafts, tr.tornado]; }
  if (e.type === 'coin' && e.c) e.c.t = 99; return !r.spec && k === r.player && OWN.has(e.type) && !(k.auto && !k.rk) ? null : e;
}
/* 途中から入る人へ渡す、絵に出ない記録 */
export const packFull = r => r.karts.map(k => ({ laps: k.laps, ls: k.lapStart, t: k.time, fin: k.finished, st: k.stat, got: k.got || 0, auto: k.auto })), openFull = (r, L) => L.forEach((o, i) => { const k = r.karts[i]; if (!k) return; k.laps = o.laps; k.lapStart = o.ls; k.time = o.t; k.finished = o.fin; k.stat = o.st; k.got = o.got; k.auto = o.auto; });

/* ---- 子機：時刻合わせ、先読み、補正 ---- */
export class Guest {
  constructor(race) { Object.assign(this, { r: race, hist: new Map(), snap: null, lastS: -1, acc: 0, rate: 1, m: null, age: 0, e: race.karts.map(() => ({ x: 0, y: 0, z: 0, a: 0 })), on: false, fixes: 0, maxE: 0, sumE: 0, nE: 0, jumps: 0, rtt: 6 }); }
  /* 届いた順番が前後しても、いちばん新しいものだけを使う */
  take(buf) { const n = snapTick(buf); if (n <= this.lastS) return; this.lastS = n; const m = new DataView(buf).getInt8(1); this.m = m === -128 ? null : m; /* 罠の一覧が入った回は取りこぼさない */ if (this.snap && new DataView(this.snap).byteLength && (this.flag(this.snap) & 16) && !(this.flag(buf) & 16)) this.fullB = this.snap; this.snap = buf; this.age = 0; }
  flag(b) { return new DataView(b).getUint8(10); }
  reset() { this.on = false; this.lastS = -1; this.snap = this.fullB = null; this.hist.clear(); this.m = null; }
  /* 表示のずれを、少しずつ消す */
  dress(dt) { const q = Math.exp(-9 * dt); this.r.karts.forEach((k, i) => { const e = this.e[i]; e.x *= q; e.y *= q; e.z *= q; e.a *= q; k.x += e.x; k.y += e.y; k.z += e.z; k.yaw += e.a; }); this.worn = true; }
  undress() { if (!this.worn) return; this.worn = false; this.r.karts.forEach((k, i) => { const e = this.e[i]; k.x -= e.x; k.y -= e.y; k.z -= e.z; k.yaw = wrapPi(k.yaw - e.a); }); }
  correct() {
    const r = this.r, b = this.snap; if (!b) return; this.snap = null; const S = snapTick(b), first = !this.on, T0 = first ? S + Math.min(LEAD, this.rtt + 3) : r.n, K = r.karts, old = K.map(k => [k.x, k.y, k.z, k.yaw, k.wheel, k.stat, k.trickT]), me = r.player;
    if (this.fullB) { const f = this.fullB; this.fullB = null; r.re = true; applySnap(r, f); r.re = false; } applySnap(r, b); if (r.stormNow) { r.stormNow = false; r.stormOn(); }
    let T1 = Math.max(S, T0); if (T1 - S > LEAD + 12) { T1 = S + LEAD; this.jumps++; } const dum = {}; r.re = true; for (const k of K) { k.stat = Object.assign(k._ds || (k._ds = {}), dum); for (const q in old[k.id][5]) k._ds[q] = 0; } let n = 0; while (r.n < T1) { guestStep(r, this.hist.get(r.n + 1) || this.last); n++; } r.re = false; this.on = true; this.steps = n;
    K.forEach((k, i) => { const o = old[i], e = this.e[i]; k.wheel = o[4]; k.stat = o[5]; if (first) return; const dx = o[0] - k.x, dy = o[1] - k.y, dz = o[2] - k.z, D = Math.hypot(dx, dz); if (i === me.id) { this.sumE += D; this.nE++; this.maxE = Math.max(this.maxE, D); } e.x += dx; e.y += dy; e.z += dz; e.a = wrapPi(e.a + o[3] - k.yaw); if (Math.hypot(e.x, e.z) > 9 || Math.abs(e.y) > 5) e.x = e.y = e.z = e.a = 0; }); for (const [t] of this.hist) if (t < S - 4) this.hist.delete(t);
  }
  /* 余裕が少なければ少し速く、多すぎれば少し遅く進める */
  pace(dt) { if (this.m != null) { const e = 4 - this.m; if (e > 14 || e < -20) { this.skip = e > 0 ? Math.min(LEAD, Math.round(e)) : 0; if (e < 0) this.wait = -e * DT * .8; this.m = null; this.jumps++; this.rate = 1; } else this.rate = 1 + clamp(e * .006, -.05, .05); } if (this.wait > 0) { const d = Math.min(this.wait, dt); this.wait -= d; dt -= d * .8; } this.acc += dt * this.rate; let n = Math.floor(this.acc / DT); this.acc -= n * DT; n += this.skip || 0; this.skip = 0; if (n > 12) n = 12; return n; }
  step(I) { if (this.r.spec) { guestStep(this.r, null); return; } const c = { ...I }; this.hist.set(this.r.n + 1, c); this.last = c; guestStep(this.r, c); }
  /* 直近の入力をまとめて送る（1つ落ちても次で届く） */
  inputs() { const n = this.r.n, a = new Uint8Array(6 + KEEP * 2), d = new DataView(a.buffer); a[0] = 1; d.setUint32(1, n); let c = 0; const o = [0, 0]; for (; c < KEEP; c++) { const I = this.hist.get(n - c); if (!I) break; packIn(o, I); a[6 + c * 2] = o[0]; a[7 + c * 2] = o[1]; } a[5] = c; return a.buffer.slice(0, 6 + c * 2); }
}
/* ---- ホスト：届いた入力を、決められたコマで使う ---- */
export class Seat {
  constructor(k) { this.k = k; this.q = new Map(); this.last = null; this.top = 0; this.mg = null; this.miss = 0; this.got = 0; }
  recv(buf, now) { const a = new Uint8Array(buf); if (a.length < 6) return; const d = new DataView(buf), n = d.getUint32(1), c = Math.min(a[5], a.length - 6 >> 1); for (let i = 0; i < c; i++) { const t = n - i; if (t > now && t < now + 200 && !this.q.has(t)) this.q.set(t, unpackIn(a[6 + i * 2], a[7 + i * 2])); } if (n > this.top) { this.top = n; const m = n - now; this.mg = this.mg == null ? m : Math.min(this.mg, m); } }
  use(t) { const I = this.q.get(t); if (I) { this.last = I; this.got++; } else this.miss++; for (const [q] of this.q) if (q <= t) this.q.delete(q); if (!this.k.auto && this.last) this.k.input = { ...this.last }; }
  margin() { const m = this.mg; this.mg = null; return m == null ? -128 : clamp(Math.round(m), -127, 127); }
}
