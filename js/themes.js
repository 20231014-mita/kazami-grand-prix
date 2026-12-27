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
