// アイテムのアイコン（線画 64x64、色は文字色に従う）
const g = d => `<g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
const can = (x, k = 1) => `<g transform="translate(${x} ${32 - 32 * k}) scale(${k})"><path d="M22 16h20v38H22zM25 10h14v6H25zM34 23l-7 12h10l-7 12"/></g>`;
export const ICON = {
  boost: g(can(0)), triple: g(can(-13, .78) + can(7, .78) + can(27, .78)),
  ball: g('<circle cx="32" cy="32" r="20"/><path d="M14 24q18 9 36 0M14 40q18-9 36 0"/>'),
  homing: g('<circle cx="14" cy="17" r="7"/><circle cx="50" cy="17" r="7"/><circle cx="14" cy="49" r="7"/><circle cx="50" cy="49" r="7"/><path d="M19 22l6 5M45 22l-6 5M19 44l6-5M45 44l-6-5M24 26h16v14H24z"/><circle cx="32" cy="33" r="2.500"/>'),
  oil: g('<path d="M20 9h24v30H20zM20 18h24M20 30h24M8 52q8-7 18-5 7-5 15 0 11-2 15 4-8 6-24 5T8 52z"/>'),
  shield: g('<path d="M32 8 52 15v15q0 17-20 26Q12 47 12 30V15z"/><path d="M22 28h15a4 4 0 1 0-4-4M22 36h19a4 4 0 1 1-4 4"/>'),
  storm: g('<path d="M18 38a11 11 0 0 1 1-22 14 14 0 0 1 26 3 9.500 9.500 0 0 1 2 19M35 28 25 43h12L28 57"/>'),
  twister: g('<path d="M10 13q22-7 44 0M15 23q17 6 34 0M21 33q12 5 22 0M27 42q8 4 13 0M31 51q4 2 5-1"/>'),
  rocket: g('<path d="M50 10q4 20-12 34l-9 4-13-13 4-9Q34 8 50 10zM29 48l2 9 9-8 1-8M16 35l-9-2 8-9 8-1M13 44q-6 4-6 13 9 0 13-6"/><circle cx="37" cy="24" r="4.500"/>')
};
