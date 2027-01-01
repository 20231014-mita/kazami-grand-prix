// アイテムのアイコン（線画 64x64、色は文字色に従う）
/* 種類ごとに色を変えた札。赤=攻撃 紫=罠 橙=加速 青=守り 緑=補助 */
const g = d => d, BG = { r: ['#ff7a66', '#d81f1f'], p: ['#c08aff', '#6a2cc8'], o: ['#ffc24a', '#f07800'], b: ['#6ac4ff', '#1668d8'], g: ['#7be89a', '#129a4e'] };
export const KIND = { ball: 'r', homing: 'r', storm: 'r', twister: 'r', tornado: 'r', gust: 'r', oil: 'p', slowf: 'p', boost: 'o', triple: 'o', rocket: 'o', tail: 'o', spring: 'o', shield: 'b', mirror: 'b', decoy: 'b', ghost: 'b', magnet: 'g', steal: 'g', rope: 'o', bomb: 'r', wsw: 'g', bell: 'b' };
export const KNAME = { r: '攻撃', p: '罠', o: '加速', b: '守り', g: '補助' };
const can = (x, k = 1) => `<g transform="translate(${x} ${32 - 32 * k}) scale(${k})"><path d="M22 16h20v38H22zM25 10h14v6H25zM34 23l-7 12h10l-7 12"/></g>`;
const RAW = {
  boost: g(can(0)), triple: g(can(-13, .78) + can(7, .78) + can(27, .78)),
  ball: g('<circle cx="32" cy="32" r="20"/><path d="M14 24q18 9 36 0M14 40q18-9 36 0"/>'),
  homing: g('<circle cx="14" cy="17" r="7"/><circle cx="50" cy="17" r="7"/><circle cx="14" cy="49" r="7"/><circle cx="50" cy="49" r="7"/><path d="M19 22l6 5M45 22l-6 5M19 44l6-5M45 44l-6-5M24 26h16v14H24z"/><circle cx="32" cy="33" r="2.500"/>'),
  oil: g('<path d="M20 9h24v30H20zM20 18h24M20 30h24M8 52q8-7 18-5 7-5 15 0 11-2 15 4-8 6-24 5T8 52z"/>'),
  shield: g('<path d="M32 8 52 15v15q0 17-20 26Q12 47 12 30V15z"/><path d="M22 28h15a4 4 0 1 0-4-4M22 36h19a4 4 0 1 1-4 4"/>'),
  storm: g('<path d="M18 38a11 11 0 0 1 1-22 14 14 0 0 1 26 3 9.500 9.500 0 0 1 2 19M35 28 25 43h12L28 57"/>'),
  twister: g('<path d="M10 13q22-7 44 0M15 23q17 6 34 0M21 33q12 5 22 0M27 42q8 4 13 0M31 51q4 2 5-1"/>'),
  rocket: g('<path d="M50 10q4 20-12 34l-9 4-13-13 4-9Q34 8 50 10zM29 48l2 9 9-8 1-8M16 35l-9-2 8-9 8-1M13 44q-6 4-6 13 9 0 13-6"/><circle cx="37" cy="24" r="4.500"/>'),
  tornado: g('<path d="M8 12h48M13 21h36M19 30h26M24 39h18M28 48h12M31 56h6M50 6l6 6-6 6"/>'),
  tail: g('<path d="M6 22h30a7 7 0 1 0-7-7M6 32h44M40 22l12 10-12 10M6 42h22"/>'),
  magnet: g('<path d="M14 10v22a18 18 0 0 0 36 0V10H38v22a6 6 0 0 1-12 0V10zM14 20h12M38 20h12"/>'),
  decoy: g('<path d="M24 46V28l5-8h6l5 8v18zM10 42V30l4-6M54 42V30l-4-6M28 30h8"/><circle cx="27" cy="50" r="3"/><circle cx="37" cy="50" r="3"/>'),
  ghost: g('<path d="M12 40V28l6-10h28l6 10v12z" stroke-dasharray="5 5"/><path d="M20 29h24" stroke-dasharray="4 4"/><circle cx="20" cy="46" r="5"/><circle cx="44" cy="46" r="5"/>'),
  mirror: g('<path d="M32 8 52 15v15q0 17-20 26Q12 47 12 30V15zM22 40l20-20M42 30V20H32"/>'),
  slowf: g('<circle cx="32" cy="34" r="20"/><path d="M32 22v12l8 6M26 8h12M32 8v6M10 14l5 5M54 14l-5 5"/>'),
  gust: g('<path d="M8 32h12M20 32 52 12M20 32l34-6M20 32l34 6M20 32l32 20M46 10l6 2-2 6M46 50l6 2 1-6"/>'),
  spring: g('<path d="M18 54h28M20 48l24-5M44 43l-24-6M20 37l24-6M44 31l-24-6M32 20V6M24 13l8-8 8 8"/>'),
  steal: g('<path d="M8 40V28l5-7h12l5 7v12zM36 26h18M46 17l9 9-9 9"/><circle cx="14" cy="45" r="4"/><circle cx="26" cy="45" r="4"/>'),
  rope: g('<path d="M10 44q0-9 9-9 8 0 8 8t8 8q9 0 9-10V22M36 30l8-10 8 10"/><circle cx="44" cy="12" r="6"/>'),
  bomb: g('<path d="M32 46q-17-9-17-24a17 15 0 0 1 34 0q0 15-17 24zM29 46h6l2 5H27zM32 51q-6 4 0 8M26 18q2-5 7-5"/>'),
  wsw: g('<path d="M14 24h26a7 7 0 1 0-7-7M50 40H24a7 7 0 1 0 7 7M44 16l8 8-8 8M20 32l-8 8 8 8"/>'),
  bell: g('<path d="M14 46q6-5 6-17a12 12 0 0 1 24 0q0 12 6 17zM27 51a5 5 0 0 0 10 0M32 17v-6"/>')
};

export const ICON = Object.fromEntries(Object.entries(RAW).map(([k, d]) => { const [a, b] = BG[KIND[k]], P = w => `fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="${w}"`; return [k, `<rect x="2" y="2" width="60" height="60" rx="17" fill="${b}"/><path d="M19 2h26a17 17 0 0 1 17 17v9Q32 40 2 28v-9A17 17 0 0 1 19 2z" fill="${a}"/><g transform="translate(32 32) scale(.76) translate(-32 -32)"><g ${P(12)} stroke="#141c48">${d}</g><g ${P(5.6)} stroke="#fff">${d}</g></g>`]; }));
