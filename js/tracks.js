// コース定義と、路面・地形の高さ計算（描画に依存しない）
import { CatmullRomCurve3, Vector3 } from 'three';
import { clamp, lerp, smooth, mod, sat, wrapPi, makeNoise, rng } from './util.js';
import { COURSES2 } from './courses2.js';

export const STEP = 2;            // サンプル間隔 (m)
const CELL = 4, GRID = 288;       // 地形グリッド
export const SHOULDER = 5;

/* 座標は [x, z, 標高, 道幅の半分(省略可)]。割合(0-1)は1周の中の位置 */
export const COURSES = [
  {
    id: 'coast', water: 0, name: '夕凪コースト', sub: '潮風と崖の海岸道路', seed: 11, stars: 1, hw: 8.2,
    pts: [[-190, 150, 5], [-90, 168, 5], [20, 160, 5], [120, 150, 6], [205, 146, 8], [275, 108, 9], [302, 30, 13], [276, -48, 18], [212, -62, 21], [172, -14, 19], [118, 22, 15], [62, -14, 15], [66, -90, 19], [10, -152, 21], [-82, -142, 18], [-126, -72, 13], [-196, -58, 14], [-262, -108, 17], [-330, -70, 13], [-338, 28, 7], [-276, 116, 5]],
    bridges: [[.17, .262]], gallery: [[.285, .345]],
    walls: [[.265, .36, -1, 'rail'], [.265, .36, 1, 'rail'], [.80, .99, 1, 'rail'], [.0, .165, 1, 'rail'], [.44, .5, 1, 'tire'], [.55, .60, 1, 'tire']],
    pads: [[.145, 0], [.415, 3], [.60, -3], [.775, 0]], ramps: [[.565, 0, 6, 7, 1.7], [.93, -3, 4.5, 7, 1.8]],
    orbs: [.085, .305, .535, .72, .875], drafts: [[.618, 0]], haz: [{ type: 'wave', at: .112, s: 1, per: 11, ph: 0 }, { type: 'wave', at: .952, s: 1, per: 11, ph: 5 }],
    tornado: [.71, 0], scuts: [{ from: .52, to: .66, hw: 3.6, storm: 1 }], cuts: [{ from: .342, to: .432, hw: 3.6 }],
    natural(n) { return (x, z) => {
      const bay = 95 * Math.exp(-(((x - 225) / 52) ** 2)), zc = 186 + 14 * n.n2(x * .006, 3) - bay + (x > 280 ? (x - 280) * -.75 : 0) - (x < -250 ? (-250 - x) * .55 : 0);
      const d = zc - z, land = d > 0 ? Math.min(d * .16, 11) + smooth(50, 260, d) * 16 : Math.max(d * .3, -16);
      const hill = smooth(30, 170, d) * (n.fbm(x * .0065, z * .0065, 5) * 38 + 6) + smooth(230, 470, d) * 60 * n.ridge(x * .004, z * .004, 5);
      return land + hill + n.fbm(x * .03, z * .03, 3) * 1.2; }; }
  },
  {
    id: 'maple', water: 4.2, name: '紅葉ヶ峰', sub: '朝霧の峠と渓谷の大橋', seed: 23, stars: 2, hw: 7.4,
    pts: [[-150, 178, 8], [-60, 186, 8], [40, 176, 10], [130, 184, 14], [196, 146, 18], [186, 80, 23], [118, 66, 27], [72, 24, 30], [112, -26, 33], [196, -30, 37], [246, -78, 41], [208, -138, 45], [126, -146, 47], [40, -132, 46], [-50, -138, 44], [-134, -168, 41], [-206, -126, 37], [-196, -52, 32], [-132, -22, 27], [-104, 34, 22], [-160, 74, 17], [-232, 92, 12], [-238, 152, 9]],
    bridges: [[.545, .645]], gallery: [],
    walls: [[.15, .25, 1, 'wood'], [.28, .33, -1, 'wood'], [.40, .54, 1, 'wood'], [.65, .75, 1, 'wood'], [.80, .84, -1, 'wood'], [.90, .98, 1, 'wood']],
    pads: [[.12, 0], [.36, 0], [.60, 0], [.76, 2]], ramps: [[.71, 0, 6, 7, 1.9], [.865, 0, 5.5, 7, 1.7]],
    orbs: [.07, .275, .475, .67, .84], drafts: [[.735, 0]], haz: [{ type: 'log', at: .105, s: 1, per: 6.5, ph: 0 }, { type: 'log', at: .375, s: -1, per: 6, ph: 3 }],
    tornado: [.055, 0], scuts: [{ from: .392, to: .492, hw: 3.6, storm: 1 }], cuts: [{ from: .765, to: .868, hw: 3.4 }],
    natural(n) { return (x, z) => {
      const up = smooth(230, -210, z) * 48, gorge = Math.exp(-(((x + 8 + 26 * n.n2(z * .008, 7)) / 34) ** 2)) * smooth(40, -110, z) * smooth(-206, -190, z);
      const edge = smooth(270, 520, Math.hypot(x, z * 1.1));
      const h = 7 + up + n.fbm(x * .008, z * .008, 5) * 24 + edge * (90 * n.ridge(x * .0045, z * .0045, 5) - 8);
      return lerp(h, 4 + n.n2(x * .05, z * .05), gorge * .97); }; }
  },
  {
    id: 'neon', water: 0, name: 'ネオン埠頭', sub: '雨上がりの夜の港湾都市', seed: 37, stars: 2, hw: 8.6,
    pts: [[-150, 150, 3], [-40, 150, 3], [70, 150, 3], [170, 146, 3], [222, 100, 3], [214, 36, 3], [150, 8, 3.5], [70, 6, 8], [-10, 4, 12.5], [-90, 0, 12.5], [-160, -26, 8], [-200, -86, 4], [-170, -150, 3], [-96, -172, 3], [-34, -136, 3], [-26, -64, 3], [-30, 4, 3], [-34, 62, 3], [-86, 92, 3], [-158, 76, 3], [-226, 82, 3], [-240, 132, 3], [-205, 150, 3]],
    bridges: [[.335, .505]], gallery: [],
    walls: [[0, 1, -1, 'conc'], [0, 1, 1, 'conc']],
    pads: [[.13, 0], [.315, 0], [.40, -3], [.70, 0], [.735, -3]], ramps: [[.60, -3.4, 4.4, 7, 1.6], [.905, -3.4, 4.4, 7, 1.7]],
    orbs: [.09, .27, .47, .665, .85], drafts: [[.452, 0]], haz: [{ type: 'truck', n: 4, s: 1 }], tornado: [.06, 0], scuts: [{ from: .532, to: .65, hw: 3.6, wall: 1, storm: 1 }], cuts: [{ from: .176, to: .296, hw: 3.6, wall: 1 }],
    natural(n) { return (x, z) => { const d = 196 - z; return d > 0 ? 2.6 : Math.max(2.6 + d * 1.2, -12); }; }
  },
  {
    id: 'aurora', water: -50, name: 'オーロラ氷原', sub: '凍った湖と極光の夜', seed: 53, stars: 3, hw: 8,
    pts: [[-170, 160, 8], [-70, 172, 8], [40, 168, 9], [130, 186, 11], [212, 160, 14], [232, 88, 17], [176, 44, 16], [110, 60, 11], [52, 34, 6.5], [44, -40, 6.5], [92, -96, 6.5], [168, -92, 8], [240, -120, 14], [236, -190, 20], [150, -212, 24], [56, -186, 26], [-14, -206, 24], [-96, -196, 19], [-128, -132, 14], [-84, -76, 10], [-104, -16, 9], [-178, -20, 10], [-248, 16, 10], [-262, 92, 9], [-228, 146, 8]],
    bridges: [], gallery: [], ice: [[.345, .475]],
    walls: [[.13, .22, 1, 'ice'], [.50, .60, 1, 'ice'], [.69, .745, 1, 'ice'], [.79, .82, -1, 'ice'], [.89, .97, 1, 'ice']],
    pads: [[.115, 0], [.315, 0], [.56, 0], [.86, 0]], ramps: [[.655, 0, 6.5, 8, 2.1], [.885, 0, 5.5, 7, 1.8], [.255, 0, 5, 7, 1.6]],
    orbs: [.07, .235, .335, .60, .815], drafts: [[.676, 0]], haz: [{ type: 'ice', a: .36, b: .465, n: 5, s: 1 }],
    tornado: [.05, 0], scuts: [{ from: .138, to: .232, hw: 3.6, storm: 1 }], cuts: [{ from: .742, to: .858, hw: 3.5 }],
    natural(n) { return (x, z) => {
      const lake = Math.hypot((x - 60) / 105, (z + 46) / 78), edge = smooth(290, 540, Math.hypot(x, z));
      let h = 10 + n.fbm(x * .008, z * .008, 4) * 16 + smooth(-60, -260, z) * 14 + edge * (110 * n.ridge(x * .0042, z * .0042, 5) - 14);
      return lerp(5.2, h, smooth(.8, 1.35, lake)); }; }
  }, ...COURSES2
];
COURSES.forEach((c, i) => { c.cup ??= 0; c.no = i; });
/* 闘技場：周回せずに戦う円形の広場 */
export const ARENA = { id: 'arena', name: '風見闘技場', sub: '石造りの円形闘技場', seed: 7, stars: 2, hw: 27, water: -50, cup: -1, snd: 'final', pts: Array.from({ length: 12 }, (_, k) => [Math.sin(k / 12 * Math.PI * 2) * 46, Math.cos(k / 12 * Math.PI * 2) * 46, 5]), bridges: [], gallery: [], walls: [[0, 1, 1, 'brick'], [0, 1, -1, 'brick']], pads: [[.12, 12], [.62, -10]], ramps: [[.30, 8, 5, 7, 1.7], [.80, -6, 5, 7, 1.7]], orbs: [.05, .20, .37, .55, .72, .9], drafts: [], haz: [], cuts: [], natural: n => (x, z) => 4 + smooth(95, 160, Math.hypot(x, z)) * n.fbm(x * .01, z * .01, 4) * 14 };

export class Path {
  constructor(pts, hw, closed) {
    const c = new CatmullRomCurve3(pts.map(p => new Vector3(p[0], p[2], p[1])), closed, 'centripetal');
    c.arcLengthDivisions = 1600;
    this.L = c.getLength(); this.closed = closed;
    const N = this.N = Math.round(this.L / STEP); this.ds = this.L / N; const M = this.M = closed ? N : N + 1;
    for (const k of ['x', 'y', 'z', 'tx', 'tz', 'nx', 'nz', 'k', 'bank', 'hw', 'slope']) this[k] = new Float32Array(M);
    const v = new Vector3();
    for (let i = 0; i < M; i++) { c.getPointAt(Math.min(1, i / N), v); this.x[i] = v.x; this.y[i] = v.y; this.z[i] = v.z; this.hw[i] = hw; }
    this.blur(this.y, closed ? 8 : 2);
    const at = i => closed ? mod(i, M) : clamp(i, 0, M - 1);
    for (let i = 0; i < M; i++) {
      const a = at(i - 1), b = at(i + 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l; this.tz[i] = dz / l; this.nx[i] = -dz / l; this.nz[i] = dx / l; this.slope[i] = (this.y[b] - this.y[a]) / l;
    }
    for (let i = 0; i < M; i++) { const a = at(i - 1), b = at(i + 1); this.k[i] = -wrapPi(Math.atan2(this.tx[b], this.tz[b]) - Math.atan2(this.tx[a], this.tz[a])) / (2 * this.ds); }
    this.blur(this.k, 3);
    for (let i = 0; i < M; i++) this.bank[i] = closed ? clamp(this.k[i] * 4.2, -.13, .13) : 0;
    this.blur(this.bank, 6);
  }
  blur(a, r) { const n = a.length, o = Float32Array.from(a); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = -r; j <= r; j++) { const q = this.closed ? mod(i + j, n) : i + j; if (q < 0 || q >= n) continue; const w = r + 1 - Math.abs(j); s += o[q] * w; c += w; } a[i] = s / c; } }
  /* 近い点を探す。out: i(小数), lat */
  locate(x, z, hint, win, out) {
    const M = this.M; let bi = 0, bd = 1e18;
    const a = hint == null ? 0 : Math.floor(hint) - win, b = hint == null ? M - 1 : Math.floor(hint) + win;
    for (let q = a; q <= b; q++) { const i = this.closed ? mod(q, M) : q; if (i < 0 || i >= M) continue; const dx = x - this.x[i], dz = z - this.z[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = i; } }
    const dx = x - this.x[bi], dz = z - this.z[bi], along = (dx * this.tx[bi] + dz * this.tz[bi]) / this.ds;
    let f = bi + clamp(along, -.75, .75); f = this.closed ? mod(f, M) : clamp(f, 0, M - 1);
    out.i = f; out.along = along;
    const i0 = Math.floor(f) % M, i1 = this.closed ? (i0 + 1) % M : Math.min(i0 + 1, M - 1), t = f - Math.floor(f);
    const cx = lerp(this.x[i0], this.x[i1], t), cz = lerp(this.z[i0], this.z[i1], t), nx = lerp(this.nx[i0], this.nx[i1], t), nz = lerp(this.nz[i0], this.nz[i1], t);
    out.lat = (x - cx) * nx + (z - cz) * nz; out.dist = Math.sqrt(bd);
    return out;
  }
  get(arr, f) { const M = this.M, i0 = Math.floor(f), t = f - i0; return this.closed ? lerp(arr[mod(i0, M)], arr[mod(i0 + 1, M)], t) : lerp(arr[clamp(i0, 0, M - 1)], arr[clamp(i0 + 1, 0, M - 1)], t); }
  point(f, lat, out = {}) { out.x = this.get(this.x, f) + this.get(this.nx, f) * lat; out.z = this.get(this.z, f) + this.get(this.nz, f) * lat; out.y = this.get(this.y, f) - this.get(this.bank, f) * lat; out.yaw = Math.atan2(this.get(this.tx, f), this.get(this.tz, f)); return out; }
}

/* コースごとの見せ場：[場所, 手前で始まる距離m, 名前, 続く秒数]。2周目に、選手が近づくと始まる */
export const SCENES = { maple: [.565, 95, '大鉄橋を蒸気機関車が並んで走る', 13], neon: [.075, 110, '光の編隊が夜空に絵を描く', 17], aurora: [.055, 90, '光のトナカイが並んで駆ける', 13], city: [.05, 110, '巨大旅客機が頭上をかすめる', 9], sky: [.60, 110, '雲海の龍が回廊を舞う', 14], sakura: [.055, 100, '大空のこいのぼりが峠を泳ぐ', 15], frozen: [.045, 80, '大雪崩が横を駆け下りる', 11], volcano: [.055, 100, '大噴火。溶岩の近道が開いた', 16], aqua: [.03, 70, 'クジラが並んで泳ぐ', 15], sunset: [.055, 128, '島ほどの大亀が浮かび上がる', 16], clock: [.065, 95, '大時計の鐘が時を遅くする', 13], space: [.135, 66, '大彗星が頭上を通り過ぎる', 11], dream: [.045, 108, '巨大びっくり箱が飛び出す', 15] };
/* 左右反転したコース定義 */
export const mirrorDef = d => ({ ...d, _t: null, mirror: true, pts: d.pts.map(p => [-p[0], p[1], p[2]]), walls: d.walls.map(([a, b, s, t]) => [a, b, -s, t]), pads: d.pads.map(([a, l]) => [a, -l]), ramps: d.ramps.map(([a, l, ...r]) => [a, -l, ...r]), drafts: d.drafts.map(([a, l]) => [a, -l]), haz: d.haz.map(h => ({ ...h, s: -(h.s || 1) })), natural: n => { const f = d.natural(n); return (x, z) => f(-x, z); } });
/* 逆走：進む向きを反対にする。位置は 1-f、左右は反転 */
const inv = f => +(1 - f).toFixed(4);
export const reverseDef = d => ({ ...d, _t: null, reverse: !d.reverse, pts: [d.pts[0], ...d.pts.slice(1).reverse()], bridges: d.bridges.map(([a, b]) => [inv(b), inv(a)]), gallery: (d.gallery || []).map(([a, b]) => [inv(b), inv(a)]), ice: (d.ice || []).map(([a, b]) => [inv(b), inv(a)]), walls: d.walls.map(([a, b, s, t]) => [inv(b), inv(a), -s, t]), pads: d.pads.map(([a, l]) => [inv(a), -l]), ramps: d.ramps.map(([a, l, ...r]) => [inv(a), -l, ...r]), drafts: d.drafts.map(([a, l]) => [inv(a + .035), -l]), orbs: d.orbs.map(inv).reverse(), tornado: d.tornado && [inv(d.tornado[0]), 0],
  haz: d.haz.map(h => h.type === 'ice' ? { ...h, a: inv(h.b), b: inv(h.a), s: -(h.s || 1) } : { ...h, s: -(h.s || 1), ...(h.at != null ? { at: inv(h.at + (h.type === 'wave' ? .02 : 0)) } : {}) }), cuts: d.cuts.map(c => ({ ...c, from: inv(c.to), to: inv(c.from) })), scuts: (d.scuts || []).map(c => ({ ...c, from: inv(c.to), to: inv(c.from) })) });
/* 大波が道のどこまで来ているか（海側を正とする横位置） */
export function waveAt(h, t, hw) { const p = mod(t + h.ph, h.per), far = hw + 9; if (p < 1.6) return { edge: far - 1.5 * smooth(0, 1.6, p), k: .35 * p / 1.6, warn: true }; if (p < 2.5) return { edge: lerp(far - 1.5, -hw * .3, smooth(1.6, 2.5, p)), k: 1 }; if (p < 4.6) return { edge: lerp(-hw * .3, far, smooth(2.9, 4.6, p)), k: 1 - smooth(2.7, 4.6, p) }; return { edge: far, k: 0 }; }

export class Track {
  constructor(def, storm = false) {
    this.storm = storm; this.open = false; // 嵐の近道は最終ラップまで閉じている
    this.def = def; this.noise = makeNoise(def.seed);
    const m = this.main = new Path(def.pts, def.hw, true); this.N = m.N; this.L = m.L;
    const N = m.N;
    { // 立体交差で上を通る道は必ず橋にする（盛り土と路肩が下の道をふさがないように）
      const up = new Uint8Array(N); let any = 0; for (let i = 0; i < N; i += 2) for (let j = 0; j < N; j += 2) { if (m.y[i] - m.y[j] < 4.5) continue; const e = Math.abs(i - j); if (Math.min(e, N - e) < 40) continue; if ((m.x[i] - m.x[j]) ** 2 + (m.z[i] - m.z[j]) ** 2 < (def.hw * 2 + 5) ** 2) up[i] = up[(i + 1) % N] = 1; }
      const has = i => def.bridges.some(([a, b]) => mod(i / N - a, 1) <= mod(b - a, 1)), add = []; for (let i = 0; i < N; i++) if (up[i] && !has(i)) { any = 1; let j = i; while (j < N - 1 && up[j + 1]) j++; add.push([Math.max(0, i / N - .006), Math.min(.999, j / N + .006)]); i = j; } if (any) def = this.def = { ...def, bridges: [...def.bridges, ...add] };
    }
    this.flag = new Uint8Array(N);                      // 1=橋 2=洞門 4=氷
    this.wallR = new Array(N).fill(null); this.wallL = new Array(N).fill(null);
    const each = (a, b, f) => { let i0 = Math.round(a * N), i1 = Math.round(b * N); if (i1 < i0) i1 += N; for (let i = i0; i <= i1; i++) f(mod(i, N)); };
    this.each = each;
    for (const [a, b, s, t] of def.walls) each(a, b, i => { (s > 0 ? this.wallR : this.wallL)[i] = t; });
    for (const [a, b] of def.bridges) each(a, b, i => { this.flag[i] |= 1; this.wallL[i] = this.wallR[i] = def.id === 'neon' || def.id === 'city' ? 'conc' : 'bridge'; });
    for (const [a, b] of def.gallery || []) each(a, b, i => { this.flag[i] |= 2; });
    for (const [a, b] of def.ice || []) each(a, b, i => { this.flag[i] |= 4; });
    this.mx = def.mirror ? -1 : 1; this.sx = this.mx * (def.reverse ? -1 : 1); this.grav = def.grav || 1;
    if (def.autoWall) for (let i = 0; i < N; i++) { const k = m.k[i]; if (Math.abs(k) > 1 / 62 && !(this.flag[i] & 3)) for (let q = -8; q <= 8; q++) { const j = mod(i + q, N); if (this.flag[j] & 3) continue; (k > 0 ? this.wallL : this.wallR)[j] = def.autoWall; } }
    if (def.autoWall) for (let i = 0; i < N; i++) if (this.flag[i] & 2) this.wallL[i] = this.wallR[i] = def.autoWall; this.windOn = false; this.windAt = { a: 0, s: 0 }; this.cuts = [...(def.cuts || []), ...(def.scuts || [])].map(c => {
      const A = m.point(c.from * N, 0), B = m.point(c.to * N, 0);
      const D = Math.hypot(B.x - A.x, B.z - A.z) * .8, q = [], Q = 7; for (let i = 0; i <= Q; i++) { const t = i / Q, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 1 - h0, h3 = t3 - t2; q.push([h0 * A.x + h1 * D * Math.sin(A.yaw) + h2 * B.x + h3 * D * Math.sin(B.yaw), h0 * A.z + h1 * D * Math.cos(A.yaw) + h2 * B.z + h3 * D * Math.cos(B.yaw), lerp(A.y, B.y, t) - .02]); }
      const p = new Path(q, c.hw + .9, false);
      { // 本道との継ぎ目で段差ができないよう、入口と出口の高さを本道に合わせる
        const o = {}, O = Float32Array.from(p.y); for (const d of [1, -1]) { let i = d > 0 ? 0 : p.M - 1, n = 0, df = 0; for (; n < p.M * .4; n++, i += d) { m.locate(p.x[i], p.z[i], (d > 0 ? c.from : c.to) * N + n * d, 24, o); if (Math.abs(o.lat) > def.hw + c.hw + 1.4) break; p.y[i] = m.get(m.y, o.i) - m.get(m.bank, o.i) * clamp(o.lat, -def.hw, def.hw) - .02; df = p.y[i] - O[i]; } for (let k = 1; k <= 16 && n < p.M / 2; k++, n++, i += d) p.y[i] = O[i] + df * (1 - smooth(0, 1, k / 17)); }
        p.blur(p.y, 2); for (let i = 0; i < p.M; i++) { const a = Math.max(0, i - 1), b = Math.min(p.M - 1, i + 1); p.slope[i] = (p.y[b] - p.y[a]) / (Math.hypot(p.x[b] - p.x[a], p.z[b] - p.z[a]) || 1); }
      } p.pad = .34; p.wall = !!c.wall; p.storm = !!c.storm; p.branch = !!c.branch; p.w = c.hw + .9; p.from = c.from * N; p.to = c.to * N;
      each(c.from - .012, c.from + .03, i => { this.wallL[i] = this.wallR[i] = null; }); each(c.to - .03, c.to + .012, i => { this.wallL[i] = this.wallR[i] = null; });
      return p;
    });
    for (const c of this.cuts) { // 近道が本道をまたぐ所は橋にする
      const f = new Uint8Array(c.M); for (let i = 0; i < c.M; i++) for (let j = 0; j < N; j++) if (c.y[i] - m.y[j] > 4.5 && (c.x[i] - m.x[j]) ** 2 + (c.z[i] - m.z[j]) ** 2 < (def.hw + c.w + 7) ** 2) { f[i] = 1; break; }
      { const o = {}, far = i => { m.locate(c.x[i], c.z[i], c.from + (c.to - c.from) * i / (c.M - 1), 60, o); return Math.abs(o.lat) > def.hw + c.w + .5; }; let a = 7, b = c.M - 8; while (a < c.M / 2 && !far(a)) a++; while (b > c.M / 2 && !far(b)) b--; c.wa = a; c.wb = b; } // 壁は本道から離れきった所だけに立てる
      const any = f.some(v => v), nt = def.natural(this.noise); c.br = f.map((v, i) => { for (let q = -4; q <= 4; q++) if (f[i + q]) return 1; return any && i > 5 && i < c.M - 6 && c.y[i] > nt(c.x[i], c.z[i]) + 4 ? 1 : 0; });
    }
    this.ramps = def.ramps.map(([at, lat, w, len, h, osc]) => ({ i: at * N, lat, w, len: len / m.ds, h, h0: h, osc }));
    { const r = this.ramps.find(r => r.osc == null); if (r) { r.wind = 1; const p = m.point(r.i, r.lat); r.yaw = p.yaw; const q = m.point(r.i + r.len + 36 / m.ds, r.lat); this.sky = { x: q.x, y: q.y + 8.4, z: q.z, i: r.i + r.len + 36 / m.ds, lat: r.lat, yaw: q.yaw }; } }
    for (const c of this.cuts) if (c.storm) { const a = c.point(6, 0), b = c.point(c.M - 7, 0); c.yaw = Math.atan2(b.x - a.x, b.z - a.z); }
    this.pads = def.pads.map(([at, lat]) => ({ i: at * N, lat, w: 2.6, len: 7 / m.ds }));
    this.orbs = [];
    for (const at of def.orbs) { const n = 5, hw = def.hw; for (let k = 0; k < n; k++) { const lat = (k - (n - 1) / 2) * (hw * 1.55 / (n - 1)); const p = m.point(at * N, lat); this.orbs.push({ x: p.x, y: p.y + 1.25, z: p.z, i: at * N, lat, t: 0 }); } }
    { // 頭上の限界。屋根や上の道の手前から、なめらかに低くなる
      const C = this.ceil = new Float32Array(N).fill(99); for (let i = 0; i < N; i++) { if (this.flag[i] & 2) C[i] = 4.2; for (const [p, w] of [[m, def.hw], ...this.cuts.map(c => [c, c.w])]) for (let j = 0; j < p.M; j++) { const h = p.y[j] - m.y[i]; if (h > 4.5 && h < 30 && (p.x[j] - m.x[i]) ** 2 + (p.z[j] - m.z[i]) ** 2 < (w + def.hw + 1) ** 2) C[i] = Math.min(C[i], h - 4.4); } }
      for (let q = 0; q < 2; q++) for (let i = N - 1; i >= 0; i--) C[i] = Math.min(C[i], C[(i + 1) % N] + .5 * m.ds); for (let q = 0; q < 2; q++) for (let i = 0; i < N; i++) C[i] = Math.min(C[i], C[mod(i - 1, N)] + .5 * m.ds);
    }
    this.sea = (def.look || def.id) === 'aqua'; if (this.sea) { this.sky = null; this.ceil.fill(3.6); } if (this.sky) this.sky.y = Math.min(this.sky.y, m.get(m.y, this.sky.i) + this.ceil[Math.floor(this.sky.i) % N] + .6); this.foot(); this.buildTerrain(); this.buildLine();
    this.drafts = def.drafts.map(([at, lat]) => ({ i: at * N, lat, w: 3.2 })); this.haz = this.makeHaz(def); this.makeWind(); this.makeCoins();
    this.colliders = new Map();
    this._o = {}; this._c = {};
  }
  /* 走れる場所の足あと。置き物や壁が道にはみ出さないかを、ここで確かめる */
  foot() {
    const H = this.fg = new Map(), put = (p, c) => { for (let i = 0; i < p.M; i++) { const k = Math.floor(p.x[i] / 14) * 8192 + Math.floor(p.z[i] / 14); let a = H.get(k); if (!a) H.set(k, a = []); a.push(c, i); } };
    put(this.main, -1); this.cuts.forEach((c, q) => put(c, q));
  }
  /* (x,z) が、高さ y の近く(上下 dy)を通る道の中なら、その道の高さを返す。r は余白。own は自分の道（番号と位置）で、近い所は数えない */
  over(x, z, r = 0, y = null, dy = 6, own = null, oi = 0) {
    const cx = Math.floor(x / 14), cz = Math.floor(z / 14); let best = null; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const L = this.fg.get((cx + a) * 8192 + cz + b); if (!L) continue; for (let q = 0; q < L.length; q += 2) { const c = L[q], i = L[q + 1], p = c < 0 ? this.main : this.cuts[c]; if (own === c && (c >= 0 || Math.abs(this.delta(oi, i)) < 40)) continue; const dx = x - p.x[i], dz = z - p.z[i]; if (Math.abs(dx * p.tx[i] + dz * p.tz[i]) > p.ds * .5 + .5) continue; const l = dx * p.nx[i] + dz * p.nz[i], w = c < 0 ? this.def.hw : p.w - .4; if (Math.abs(l) > w + r) continue; const h = p.y[i] - p.bank[i] * l; if (y != null && (h > y + dy || h < y - dy)) continue; if (best == null || h < best) best = h; } } return best;
  }
  makeHaz(def) {
    const N = this.N, L = []; for (const h of def.haz) {
      if (h.type === 'wave') L.push({ ...h, i0: h.at * N, len: 44 / this.main.ds }); else if (h.type === 'log') L.push({ ...h, i: h.at * N }); else if (h.type === 'gate' || h.type === 'spin' || h.type === 'fall') L.push({ ...h, i: h.at * N, ...this.main.point(h.at * N, 0) });
      else if (h.type === 'truck') for (let k = 0; k < h.n; k++) L.push({ type: 'truck', skin: h.skin, s: h.s, lat: 5 * h.s, i0: N * (.16 + .68 * k / (h.n - 1)), v: 15, col: k });
      else if (h.type === 'ice') for (let k = 0; k < h.n; k++) { const i = N * lerp(h.a, h.b, k / (h.n - 1)), lat = (k % 2 ? 1 : -1) * 4.7 * h.s, p = this.main.point(i, lat); L.push({ type: 'ice', i, lat, x: p.x, y: p.y, z: p.z, r: 2.1 }); }
    } return L;
  }
  /* 風のリング・風の道・風見鶏の位置 */
  makeWind() {
    const N = this.N, m = this.main, hw = this.def.hw; const busy = [...this.orbs.map(o => [o.i, 8]), ...this.pads.map(p => [p.i, 8]), ...this.ramps.map(r => [r.i, 12]), ...this.drafts.map(d => [d.i + 20, 34]), ...this.haz.filter(h => h.i0 == null || h.type === 'wave').map(h => [h.i ?? h.i0 + 11, 16])];
    const free = (i, r) => !busy.some(([b, q]) => Math.abs(this.delta(b, i)) < q + r), ok = i => Math.abs(m.k[mod(i, N)]) < 1 / 70;
    this.rings = []; this.lanes = []; this.vanes = [];
    for (let i = 60; i < N - 40 && this.lanes.length < 4; i += 7) { if (![0, 8, 16, 24, 32].every(q => ok(i + q))) continue; if (this.lanes.some(l => Math.abs(this.delta(l.i, i)) < N / 7)) continue; this.lanes.push({ i, len: 34 }); }
    for (let i = 40; i < N - 20 && this.rings.length < 5; i += 5) { if (!free(i, 5) || !ok(i) || this.flag[i] & 2 || this.rings.some(r => Math.abs(this.delta(r.i, i)) < N / 7)) continue; const lat = (this.rings.length % 2 ? 1 : -1) * hw * .42, p = m.point(i, lat); this.rings.push({ i, lat, x: p.x, y: p.y + 1.7, z: p.z, yaw: p.yaw }); }
    for (let q = 0; q < 14; q++) { const i = Math.floor((q + .5) / 14 * N), s = m.k[i] > 0 ? -1 : 1, lat = s * (hw + 3.4), p = m.point(i, lat); if (this.flag[i] & 3) continue; if (this.cuts.some(c => { const o = {}; c.locate(p.x, p.z, null, 0, o); return o.dist < c.w + 3; })) continue; this.vanes.push({ x: p.x, z: p.z, y: Math.max(lerp(p.y, this.terrain(p.x, p.z), .7), this.terrain(p.x, p.z)) }); }
    const t = this.def.tornado; this.tornado = this.storm && t ? { i: t[0] * N, lat: t[1] * this.mx, w: 3.8, tor: true } : null;
  }
  /* 風の門：近道の向きに風が吹いている間だけ開く。嵐の最終ラップは開いたまま */
  gateOpen(c) { return this.open || this.erupt || this.windOn && Math.cos(this.windAt.a - c.yaw) * this.windAt.s > .22; }
  /* 風向き a のとき、風の道が道のどちら側にできるか */
  laneLat(l, a) { const yaw = Math.atan2(this.main.tx[mod(l.i + 12, this.N)], this.main.tz[mod(l.i + 12, this.N)]); return (Math.sin(a - yaw) > 0 ? -1 : 1) * this.def.hw * .55; }
  makeCoins() { // 風車コイン：走行ライン沿いと、上昇気流の先の空中
    const N = this.N, m = this.main, C = this.coins = [], hw = this.def.hw, busy = [...this.orbs.map(o => [o.i, 9]), ...this.pads.map(p => [p.i, 9]), ...this.ramps.map(r => [r.i, 14]), ...this.drafts.map(d => [d.i + 34, 46]), ...this.haz.filter(h => h.i0 == null || h.type === 'wave').map(h => [h.i ?? h.i0 + 11, 16])]; let q = 0;
    for (let i = 26; i < N - 30; i += 12) { if (busy.some(([b, r]) => Math.abs(this.delta(b, i + 6)) < r + 6)) continue; if (q++ % 3 === 2) { i += 20; continue; } const base = [0, .45, -.45, .2, -.6][q % 5] * hw; for (let k = 0; k < 5; k++) { const f = i + k * 3, lat = clamp(this.line[mod(f, N)] * .7 + base * .8, -hw + 1.4, hw - 1.4), p = m.point(f, lat); C.push({ x: p.x, y: p.y + .85, z: p.z, i: mod(f, N) }); } i += 26; }
    for (const d of this.drafts) { const y0 = m.get(m.y, d.i); for (let k = 0; k < 7; k++) { const t = .7 + k * .36, f = d.i + 41 * t / m.ds, p = m.point(f, d.lat * .5 + Math.sin(k * .9) * 2.4 * this.mx); if (this.sea) { C.push({ x: p.x, y: p.y + .85, z: p.z, i: mod(f, N) }); continue; } const h = 10.5 * t - 3.5 * t * t, y = t < 2.1 ? h : 10.5 * 2.1 - 3.5 * 4.41 - 4.2 * (t - 2.1); C.push({ x: p.x, y: Math.max(p.y + 1, y0 + y + .9), z: p.z, i: mod(f, N), air: true }); } }
  }
  buildTerrain() {
    const G = GRID + 1, m = this.main, nat = this.def.natural(this.noise);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < m.M; i++) { x0 = Math.min(x0, m.x[i]); x1 = Math.max(x1, m.x[i]); z0 = Math.min(z0, m.z[i]); z1 = Math.max(z1, m.z[i]); }
    const ox = this.ox = (x0 + x1) / 2 - GRID * CELL / 2, oz = this.oz = (z0 + z1) / 2 - GRID * CELL / 2;
    this.G = G; this.cell = CELL; this.size = GRID * CELL; this.bounds = { x0, x1, z0, z1 };
    const sw = new Float64Array(G * G), sy = new Float64Array(G * G), md = new Float32Array(G * G).fill(999), ny = new Float32Array(G * G), R = 64;
    const stamp = (p, i, extra) => {
      const gx0 = Math.max(0, Math.ceil((p.x[i] - R - ox) / CELL)), gx1 = Math.min(G - 1, Math.floor((p.x[i] + R - ox) / CELL)), gz0 = Math.max(0, Math.ceil((p.z[i] - R - oz) / CELL)), gz1 = Math.min(G - 1, Math.floor((p.z[i] + R - oz) / CELL));
      for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
        const dx = ox + gx * CELL - p.x[i], dz = oz + gz * CELL - p.z[i], d2 = dx * dx + dz * dz; if (d2 > R * R) continue;
        const g = gz * G + gx, d = Math.max(0, Math.sqrt(d2) - p.hw[i]), lat = clamp(dx * p.nx[i] + dz * p.nz[i], -p.hw[i], p.hw[i]), y = p.y[i] - p.bank[i] * lat, w = 1 / Math.pow(d2 + 2, 4);
        sw[g] += w; sy[g] += w * y; if (d < md[g]) { md[g] = d; ny[g] = y; }
      }
    };
    for (let i = 0; i < m.M; i++) if (!(this.flag[i] & 1)) stamp(m, i);
    for (const c of this.cuts) for (let i = 0; i < c.M; i++) if (!c.br[i]) stamp(c, i);
    const h = this.h = new Float32Array(G * G), rd = this.roadDist = md;
    for (let gz = 0; gz < G; gz++) for (let gx = 0; gx < G; gx++) {
      const g = gz * G + gx, x = ox + gx * CELL, z = oz + gz * CELL; let n = nat(x, z);
      if (sw[g] > 0) {
        const ry = sy[g] / sw[g], d = md[g], bw = clamp(14 + Math.abs(n - ry) * 1.1, 14, 52);
        n = lerp(ry - lerp(.75, .1, smooth(2, 6, d)), n, smooth(SHOULDER, SHOULDER + bw, d));
        if (d < 3.2) n = Math.min(n, ny[g] - .5);
      }
      h[g] = n;
    }
    for (let i = 0; i < m.M; i++) if (this.flag[i] & 1) { // 橋の下は必ず路面より低く
      const r = m.hw[i] + 26; for (let gz = Math.max(0, Math.ceil((m.z[i] - r - oz) / CELL)); gz <= Math.min(G - 1, (m.z[i] + r - oz) / CELL); gz++) for (let gx = Math.max(0, Math.ceil((m.x[i] - r - ox) / CELL)); gx <= Math.min(G - 1, (m.x[i] + r - ox) / CELL); gx++) {
        const d = Math.max(0, Math.hypot(ox + gx * CELL - m.x[i], oz + gz * CELL - m.z[i]) - m.hw[i] - 4), g = gz * G + gx; h[g] = Math.min(h[g], m.y[i] - 1.1 + d * .9 + (d > 0 ? d * d * .03 : 0));
      }
    }
    // 仕上げ：どの道でも、地面が路面より上に顔を出さないようにする
    const low = (x, z, y) => { const i = Math.floor((x - ox) / CELL), j = Math.floor((z - oz) / CELL); if (i < 0 || j < 0 || i > G - 2 || j > G - 2) return; const g = j * G + i; for (const q of [g, g + 1, g + G, g + G + 1]) if (h[q] > y) h[q] = y; };
    for (const p of [m, ...this.cuts]) for (let i = 0; i < p.M; i++) for (let l = -1; l <= 1.01; l += .125) { const a = l * (p.hw[i] + .3); low(p.x[i] + p.nx[i] * a, p.z[i] + p.nz[i] * a, p.y[i] - p.bank[i] * a - .18); }
  }
  terrain(x, z) {
    const G = this.G, fx = clamp((x - this.ox) / CELL, 0, G - 1.001), fz = clamp((z - this.oz) / CELL, 0, G - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, g = j * G + i, h = this.h;
    return lerp(lerp(h[g], h[g + 1], u), lerp(h[g + G], h[g + G + 1], u), v);
  }
  distRoad(x, z) { const G = this.G, i = clamp(Math.round((x - this.ox) / CELL), 0, G - 1), j = clamp(Math.round((z - this.oz) / CELL), 0, G - 1); return this.roadDist[j * G + i]; }
  /* AI用の走行ライン：曲がりの内側をなめらかに */
  buildLine() {
    const m = this.main, N = m.N, l = this.line = new Float32Array(N);
    for (let it = 0; it < 500; it++) for (let i = 0; i < N; i++) {
      const s = 5, a = mod(i - s, N), b = mod(i + s, N);
      const mx = (m.x[a] + m.nx[a] * l[a] + m.x[b] + m.nx[b] * l[b]) / 2, mz = (m.z[a] + m.nz[a] * l[a] + m.z[b] + m.nz[b] * l[b]) / 2;
      const t = (mx - m.x[i]) * m.nx[i] + (mz - m.z[i]) * m.nz[i]; l[i] = clamp(lerp(l[i], t, .6), -(m.hw[i] - 2.6), m.hw[i] - 2.6);
    }
    m.blur(l, 6);
  }
  /* 位置から路面情報を求める。k: { i } を更新 */
  surface(x, z, k, out) {
    const m = this.main, N = this.N, o = this._o; let onCut = null, cutF = 0;
    m.locate(x, z, k.i, 24, o); let mi = o.i, lat = o.lat; const hw = this.def.hw, al = Math.abs(lat), i = Math.floor(mi) % N;
    const was = out.cut; out.cut = null; out.wall = 0;
    if (al > hw - .2 && (!(this.flag[i] & 1) || al > hw + 1.2)) for (const c of this.cuts) {
      if (c.storm && was !== c && !this.gateOpen(c)) continue; if (was !== c && (this.delta(c.from, mi) < -30 || this.delta(mi, c.to) < -30)) continue; /* 立体交差で、上の近道へ飛び移らない */ c.locate(x, z, null, 0, this._c); const ex = c.wall && this._c.i > c.wa && this._c.i < c.wb ? 2.2 : .3; if (Math.abs(this._c.lat) <= c.w + ex && this._c.dist < c.w + ex + 1.3) { onCut = c; cutF = this._c.i; break; }
    }
    if (onCut && (al > hw)) {
      const t = cutF / (onCut.M - 1); out.cut = onCut; out.cutI = cutF; out.prog = lerp(onCut.from, onCut.to, t); out.surf = onCut.branch ? 'road' : 'dirt';
      out.y = onCut.get(onCut.y, cutF); out.lat = this._c.lat; k.i = out.prog; out.road = true; out.mainLat = lat;
      return out;
    }
    k.i = mi; out.prog = mi; out.lat = lat; out.mainLat = lat;
    const fl = this.flag[i], ry = m.get(m.y, mi) - m.get(m.bank, mi) * clamp(lat, -hw - 1, hw + 1);
    if (al <= hw + .4 || (fl & 1)) { out.y = ry; out.road = true; out.surf = fl & 4 ? 'ice' : 'road'; }
    else { const ty = this.terrain(x, z); out.y = lerp(ry, ty, sat((al - hw - .4) / SHOULDER)); if (al - hw < SHOULDER) out.y = Math.max(out.y, Math.min(ry, ty)); out.road = false; out.surf = 'off'; }
    for (const r of this.ramps) { const d = this.delta(r.i, mi); if (d >= 0 && d <= r.len && Math.abs(lat - r.lat) <= r.w) { out.y += r.h * (d / r.len) ** 1.25; out.ramp = true; } }
    return out;
  }
  delta(a, b) { let d = b - a; const N = this.N; if (d > N / 2) d -= N; if (d < -N / 2) d += N; return d; }
  addCollider(x, z, r) { if (this.over(x, z, -.2) != null) return; const k = Math.floor(x / 12) + ',' + Math.floor(z / 12); let a = this.colliders.get(k); if (!a) this.colliders.set(k, a = []); a.push({ x, z, r }); }
}
