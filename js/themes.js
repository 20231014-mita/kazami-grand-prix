// 各コースの光・空・霧・地面の設定（色はリニア値）
const D = Math.PI / 180, dir = (az, el) => [Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(az * D) * Math.cos(el * D)];
export const THEMES = {
  coast: { sun: dir(-52, 15), sunCol: [1, .60, .30], sunI: 8.5, envI: 1.5, exp: 1.12, fog: [.00062, 0, .012, .55], fogCol: [.66, .49, .38], fogSun: [1.5, .82, .42],
    sky: { zen: [.055, .20, .50], hor: [1.15, .66, .34], gnd: [.20, .17, .13], sunCol: [1.6, .92, .44], cLit: [1.9, 1.12, .66], cDark: [.60, .44, .42], cov: .36, disc: 40, cir: .55, seed: 3.1 },
    ground: { A: 'grass', B: 'rock', C: 'dirt', tA: [2.5, 2.15, 1.3], tC: [1.25, 1.18, 1.05], beach: 2.4 }, water: 0, wDeep: [.006, .050, .085], wShal: [.05, .26, .27], tint: [1.04, 1, .93], bloom: .15 },
  maple: { sun: dir(128, 31), sunCol: [1, .88, .70], sunI: 6.5, envI: 1.25, exp: 1.02, fog: [.0014, 16, .022, .28], fogCol: [.66, .73, .80], fogSun: [1.25, 1.08, .82],
    sky: { zen: [.10, .27, .66], hor: [.70, .80, .90], gnd: [.20, .17, .12], sunCol: [1.1, .95, .7], cLit: [1.25, 1.2, 1.12], cDark: [.48, .55, .66], cov: .42, disc: 60, cir: .35, seed: 8.4 },
    ground: { A: 'grass', B: 'rock', C: 'dirt', tA: [2.7, 2.0, 1.1], tC: [.80, .62, .48], leaves: 1 }, water: 4.2, wDeep: [.01, .05, .05], wShal: [.06, .17, .14], tint: [1.02, 1, .97], bloom: .11 },
  neon: { night: 1, sun: dir(150, 48), sunCol: [.45, .60, 1], sunI: .9, envI: 1.9, exp: 1.35, fog: [.0014, 3, .02, .5], fogCol: [.050, .044, .095], fogSun: [.05, .05, .10],
    sky: { zen: [.010, .014, .040], hor: [.075, .058, .13], gnd: [.02, .02, .03], sunCol: [.25, .3, .45], cLit: [.12, .10, .20], cDark: [.04, .035, .08], glow: [.12, .055, .11], cov: .52, stars: .5, disc: 9, moon: 1, seed: 5 },
    ground: { A: 'conc', B: 'conc', C: 'asphalt', tA: [.34, .35, .39], tC: [.8, .8, .85] }, water: 0, wDeep: [.004, .008, .016], wShal: [.01, .02, .03], tint: [1, 1, 1.03], bloom: .30, wet: 1 },
  aurora: { night: 1, sun: dir(-140, 34), sunCol: [.62, .78, 1], sunI: 1.9, envI: 1.25, exp: 1.25, fog: [.0011, 6, .015, .5], fogCol: [.075, .14, .22], fogSun: [.16, .24, .34],
    sky: { zen: [.012, .030, .085], hor: [.085, .16, .26], gnd: [.10, .14, .20], sunCol: [.5, .62, .8], cLit: [.20, .27, .36], cDark: [.05, .08, .13], cov: .24, stars: 1.6, disc: 14, moon: 1, seed: 11 },
    ground: { A: 'snow', B: 'rock', C: 'snow', tA: [.80, .86, .95], tC: [.40, .42, .46], ice: 6.0 }, water: null, tint: [.98, 1, 1.03], bloom: .24, snow: 1 }
};

/* ---- 追加10コース ----
   base: 地面や植生の作り方の系統 / sp: 木 / amb: 空中に舞うもの / road: 路面の種類 / kerb: 縁石の色 / bridge: 橋の色 */
const P2 = {
  city: { night: 1, base: 'city', wet: 0, sun: dir(160, 46), sunCol: [.50, .58, 1], sunI: 1.0, envI: 2.1, exp: 1.35, fog: [.0013, 4, .015, .4], fogCol: [.075, .045, .12], fogSun: [.10, .05, .14],
    sky: { zen: [.012, .010, .045], hor: [.17, .07, .21], gnd: [.02, .02, .03], sunCol: [.3, .3, .5], cLit: [.20, .10, .26], cDark: [.05, .03, .09], glow: [.20, .06, .20], cov: .38, stars: .35, disc: 12, moon: 1, seed: 21 },
    ground: { A: 'conc', B: 'conc', C: 'asphalt', tA: [.26, .27, .32], tC: [.6, .6, .68] }, water: 0, wDeep: [.006, .008, .020], wShal: [.015, .02, .04], tint: [1.02, .99, 1.05], bloom: .32, kerb: '.95,.10,.55', bridge: [0x3c4048, 0x8d95a4], amb: 'none' },
  sky: { base: 'sky', sun: dir(-70, 42), sunCol: [1, .93, .80], sunI: 7.6, envI: 1.5, exp: 1.0, fog: [.00035, -20, .03, .35], fogCol: [.72, .82, .95], fogSun: [1.3, 1.15, .92],
    sky: { zen: [.045, .17, .62], hor: [.62, .78, 1.0], gnd: [.75, .82, .92], sunCol: [1.2, 1.05, .8], cLit: [1.4, 1.35, 1.3], cDark: [.62, .70, .84], cov: .30, disc: 70, cir: .5, seed: 31 },
    ground: { A: 'grass', B: 'rock', C: 'dirt', tA: [1.8, 2.5, 1.1], tC: [1.4, 1.3, 1.1] }, water: null, clouds: -26, tint: [1, 1, 1.02], bloom: .13, kerb: '.75,.55,.12', bridge: [0xe9e6de, 0xc9a04a], amb: 'none', plantMin: 6,
    sp: [{ t: 'broad', s: 3, n: 420, tint: [[.16, .34, .07], [.34, .46, .10]] }, { t: 'conif', s: 5, n: 90, tint: [[.10, .24, .10], [.16, .32, .13]] }] },
  sakura: { base: 'maple', sun: dir(-38, 36), sunCol: [1, .92, .82], sunI: 6.2, envI: 1.35, exp: 1.02, fog: [.0011, 8, .016, .3], fogCol: [.82, .74, .82], fogSun: [1.25, 1.02, .95],
    sky: { zen: [.14, .30, .68], hor: [.92, .78, .84], gnd: [.24, .20, .17], sunCol: [1.1, .95, .85], cLit: [1.3, 1.15, 1.2], cDark: [.60, .54, .68], cov: .34, disc: 50, cir: .6, seed: 41 },
    ground: { A: 'grass', B: 'rock', C: 'dirt', tA: [2.0, 2.4, 1.2], tC: [.95, .78, .66], petals: 1 }, water: .5, wDeep: [.02, .06, .07], wShal: [.08, .20, .19], tint: [1.02, .99, 1.01], bloom: .13, amb: 'petal', bridge: [0xa8281a, 0x1d1a18],
    sp: [{ t: 'maple', s: 2, n: 720, tint: [[.90, .42, .52], [1.0, .68, .74]] }, { t: 'maple', s: 7, n: 420, tint: [[.95, .60, .68], [1.0, .82, .86]] }, { t: 'conif', s: 5, n: 300, tint: [[.06, .15, .06], [.12, .24, .09]] }] },
  frozen: { base: 'aurora', sun: dir(62, 13), sunCol: [1, .70, .52], sunI: 6.0, envI: 1.45, exp: 1.02, fog: [.0010, 6, .02, .45], fogCol: [.72, .74, .90], fogSun: [1.4, .92, .72],
    sky: { zen: [.08, .20, .52], hor: [1.05, .74, .70], gnd: [.45, .50, .62], sunCol: [1.4, .85, .55], cLit: [1.5, 1.0, .85], cDark: [.50, .50, .68], cov: .28, disc: 40, cir: .7, seed: 51 },
    ground: { A: 'snow', B: 'rock', C: 'snow', tA: [1.0, 1.02, 1.08], tC: [.62, .62, .66], ice: 6.0 }, water: null, tint: [1.0, 1, 1.03], bloom: .14, snow: 1, amb: 'snow', kerb: '.62,.12,.05',
    sp: [{ t: 'conif', s: 5, n: 560, tint: [[.06, .13, .07], [.11, .20, .11]] }, { t: 'conif', s: 11, n: 380, tint: [[.06, .13, .07], [.11, .20, .11]] }] },
  volcano: { base: 'volcano', night: 1, sun: dir(140, 24), sunCol: [1, .42, .20], sunI: 4.6, envI: 2.1, exp: 1.3, fog: [.0016, 4, .012, .4], fogCol: [.24, .10, .065], fogSun: [.62, .24, .09],
    sky: { zen: [.045, .028, .035], hor: [.42, .13, .05], gnd: [.08, .03, .02], sunCol: [.9, .35, .12], cLit: [.50, .20, .10], cDark: [.06, .035, .035], glow: [.30, .07, .01], cov: .72, disc: 10, cir: .3, seed: 61 },
    ground: { A: 'rock', B: 'rock', C: 'dirt', tA: [.42, .38, .37], tC: [.42, .34, .31] }, water: 2, lava: 1, tint: [1.05, .98, .94], bloom: .30, amb: 'ember', kerb: '.85,.28,.02', bridge: [0x3a3432, 0x7a4632], sp: [], noTuft: 1 },
  aqua: { base: 'aqua', night: 1, sun: dir(20, 68), sunCol: [.35, .80, 1], sunI: 2.6, envI: 1.9, exp: 1.22, fog: [.0060, 60, .0, .0], fogCol: [.022, .15, .24], fogSun: [.05, .28, .38],
    sky: { zen: [.10, .46, .60], hor: [.022, .15, .24], gnd: [.01, .05, .09], sunCol: [.4, .8, .9], cLit: [.10, .40, .50], cDark: [.03, .16, .24], cov: 0, disc: 0, cir: 0, seed: 71 },
    ground: { A: 'dirt', B: 'rock', C: 'dirt', tA: [1.25, 1.35, 1.2], tC: [1.5, 1.5, 1.35] }, water: null, tint: [.96, 1.0, 1.03], bloom: .24, amb: 'bubble', road: 'tile', kerb: '.05,.55,.55', bridge: [0x9fb2b4, 0x7fd8e0], sp: [], noTuft: 1 },
  sunset: { base: 'coast', sun: dir(8, 7), sunCol: [1, .40, .24], sunI: 7.2, envI: 1.5, exp: 1.14, fog: [.0008, 0, .012, .6], fogCol: [.62, .34, .42], fogSun: [1.7, .70, .42],
    sky: { zen: [.075, .085, .34], hor: [1.25, .42, .34], gnd: [.20, .13, .15], sunCol: [2.0, .72, .32], cLit: [1.9, .74, .66], cDark: [.42, .22, .38], cov: .32, disc: 46, cir: .85, seed: 81 },
    ground: { A: 'grass', B: 'dirt', C: 'dirt', tA: [2.0, 2.0, 1.1], tC: [1.7, 1.5, 1.25], beach: 3.2 }, water: 0, wDeep: [.020, .045, .10], wShal: [.09, .24, .28], tint: [1.04, .98, .98], bloom: .19, amb: 'none', kerb: '.10,.45,.50', bridge: [0x8a6a4a, 0xe9dcc6],
    sp: [{ t: 'palm', s: 1, n: 330, tint: [[.24, .40, .10], [.40, .46, .13]] }, { t: 'palm', s: 9, n: 260, tint: [[.24, .40, .10], [.40, .46, .13]] }, { t: 'broad', s: 3, n: 160, tint: [[.13, .26, .06], [.28, .34, .08]] }] },
  clock: { base: 'clock', sun: dir(-105, 20), sunCol: [1, .80, .58], sunI: 4.6, envI: 1.35, exp: 1.06, fog: [.0030, 14, .030, .45], fogCol: [.52, .47, .42], fogSun: [1.05, .78, .50],
    sky: { zen: [.20, .22, .27], hor: [.72, .60, .47], gnd: [.18, .15, .12], sunCol: [1.0, .75, .45], cLit: [1.0, .84, .66], cDark: [.34, .31, .30], cov: .66, disc: 20, cir: .3, seed: 91 },
    ground: { A: 'grass', B: 'rock', C: 'dirt', tA: [1.5, 1.45, .85], tC: [.8, .72, .62] }, water: null, tint: [1.03, 1, .95], bloom: .14, amb: 'none', road: 'stone', kerb: '.42,.24,.06', bridge: [0x6a5a48, 0xb08a48],
    sp: [{ t: 'broad', s: 3, n: 300, tint: [[.20, .20, .06], [.40, .30, .09]] }, { t: 'conif', s: 5, n: 120, tint: [[.08, .13, .06], [.14, .19, .08]] }] },
  space: { base: 'space', night: 1, sun: dir(-60, 28), sunCol: [1, .97, .92], sunI: 7.5, envI: .8, exp: 1.12, fog: [0, 0, .01, 0], fogCol: [.004, .005, .010], fogSun: [.004, .005, .010],
    sky: { zen: [.002, .003, .008], hor: [.006, .008, .018], gnd: [.02, .02, .025], sunCol: [.3, .3, .3], cLit: [.03, .02, .06], cDark: [.004, .004, .01], cov: .22, stars: 2.6, disc: 60, moon: 0, seed: 101 },
    ground: { A: 'rock', B: 'rock', C: 'dirt', tA: [.80, .80, .82], tC: [.7, .7, .72] }, water: null, tint: [1, 1, 1.02], bloom: .26, amb: 'none', road: 'metal', kerb: '.05,.45,.95', bridge: [0x5a626e, 0x5fd0ff], sp: [], noTuft: 1 },
  dream: { base: 'dream', night: 1, sun: dir(-30, 40), sunCol: [.60, .62, 1], sunI: 1.5, envI: 1.9, exp: 1.32, fog: [.0011, 4, .02, .4], fogCol: [.085, .055, .15], fogSun: [.14, .08, .20],
    sky: { zen: [.016, .014, .070], hor: [.16, .085, .26], gnd: [.04, .03, .06], sunCol: [.4, .4, .6], cLit: [.22, .15, .34], cDark: [.05, .035, .11], glow: [.12, .05, .12], cov: .26, stars: 1.2, disc: 14, moon: 1, seed: 111 },
    ground: { A: 'grass', B: 'dirt', C: 'dirt', tA: [.9, 1.3, .8], tC: [.9, .75, .7] }, water: 0, wDeep: [.01, .015, .04], wShal: [.03, .05, .09], tint: [1.03, .99, 1.03], bloom: .34, amb: 'spark', kerb: '.95,.62,.05', bridge: [0x6a4a8a, 0xffd06a],
    sp: [{ t: 'broad', s: 3, n: 260, tint: [[.10, .24, .09], [.20, .34, .12]] }] }
};
Object.assign(THEMES, P2); THEMES.arena = { ...THEMES.sunset, base: 'clock', sun: dir(-60, 34), sunCol: [1, .86, .70], sunI: 6, water: null, sky: { ...THEMES.sakura.sky, seed: 5 }, fogCol: [.72, .66, .62], fogSun: [1.2, .95, .75], fog: [.0009, 0, .01, .4], ground: { A: 'grass', B: 'rock', C: 'dirt', tA: [1.8, 1.9, 1.0], tC: [1.2, 1.1, .95] }, road: 'stone', sp: [{ t: 'broad', s: 3, n: 200, tint: [[.14, .26, .06], [.30, .36, .09]] }], bridge: undefined };

/* 時間帯と天候。元の設定を下地に、空・光・霧だけを差し替える */
const T_ = {
  day: { sun: dir(-40, 48), sunCol: [1, .95, .86], sunI: 7, envI: 1.4, exp: 1.0, night: 0, fogCol: [.68, .78, .90], fogSun: [1.2, 1.1, .92], sky: { zen: [.07, .22, .62], hor: [.66, .80, .96], gnd: [.20, .20, .18], sunCol: [1.1, 1, .8], cLit: [1.3, 1.28, 1.22], cDark: [.52, .60, .72], cov: .36, disc: 60, stars: 0, moon: 0, cir: .4, glow: [0, 0, 0] } },
  dusk: { sun: dir(-60, 9), sunCol: [1, .46, .22], sunI: 7, envI: 1.45, exp: 1.12, night: 0, fogCol: [.62, .38, .34], fogSun: [1.6, .75, .38], sky: { zen: [.06, .11, .36], hor: [1.2, .52, .28], gnd: [.18, .13, .12], sunCol: [1.8, .8, .36], cLit: [1.8, .86, .56], cDark: [.46, .28, .36], cov: .36, disc: 44, stars: 0, moon: 0, cir: .7, glow: [0, 0, 0] } },
  night: { sun: dir(140, 42), sunCol: [.52, .66, 1], sunI: 1.5, envI: 1.7, exp: 1.32, night: 1, fogCol: [.055, .075, .14], fogSun: [.08, .11, .19], sky: { zen: [.010, .018, .055], hor: [.075, .10, .19], gnd: [.03, .035, .05], sunCol: [.4, .5, .7], cLit: [.16, .19, .28], cDark: [.04, .055, .10], cov: .30, disc: 14, stars: 1.2, moon: 1, cir: .2, glow: [.02, .02, .03] } }
};
export function themeOf(id, time = 'std', wx = 'std') {
  let t = THEMES[id]; if (T_[time] && id !== 'space' && id !== 'aqua') { const q = T_[time]; t = { ...t, ...q, sky: { ...t.sky, ...q.sky }, bloom: q.night ? Math.max(.24, t.bloom) : Math.min(.17, t.bloom), fog: [t.fog[0], t.fog[1], t.fog[2], t.fog[3]] }; }
  if (id === 'space' || id === 'aqua') return t; if (wx === 'rain' || wx === 'snow') { const n = t.night ? .35 : 1, s = wx === 'snow'; t = { ...t, wx, wet: wx === 'rain' ? 1 : 0, snow: s ? 1 : t.snow, sunI: t.sunI * .35, sunCol: [.8, .88, 1], envI: t.envI * 1.1, fog: [Math.max(.0016, t.fog[0] * 1.5), t.fog[1], t.fog[2], .4], fogCol: [.36 * n, .41 * n, .47 * n], fogSun: [.42 * n, .46 * n, .50 * n], sky: { ...t.sky, zen: [.13 * n, .16 * n, .21 * n], hor: [.38 * n, .43 * n, .49 * n], cLit: [.55 * n, .60 * n, .66 * n], cDark: [.12 * n, .14 * n, .18 * n], cov: .86, disc: 0, cir: .4, stars: 0 } }; if (s && !['snow'].includes(t.ground.A)) t.ground = { ...t.ground, A: 'snow', tA: [.92, .96, 1.04], leaves: 0, petals: 0, beach: 0 }; }
  return t;
}
