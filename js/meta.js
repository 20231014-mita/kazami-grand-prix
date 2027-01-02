// 育成・ショップ・ミッション・実績・キャリア（画面に依存しない計算とデータ）
import { COURSES } from './tracks.js';
import { rng, fmtTime } from './util.js';

export const CUPS = [
  { name: '潮風カップ', sub: '島を代表する4コース', c: ['coast', 'maple', 'neon', 'aurora'] },
  { name: '疾風カップ', sub: '街と峠、氷と砂浜', c: ['sunset', 'city', 'sakura', 'frozen'] },
  { name: '嵐カップ', sub: '自然と機械の難所', c: ['aqua', 'volcano', 'clock', 'sky'] },
  { name: '極光カップ', sub: '宇宙と、逆走の名コース', c: ['dream', 'space', 'neon^r', 'maple^r'] }
];
export const cId = s => s.split('^')[0], cRev = s => s.endsWith('^r');

/* ---- パーツ。性能は必ず増減を組み合わせ、万能にならないようにする ----
   top最高速 acc加速 hand曲がり wt重さ drift溜まり off悪路 glide滑空 */
export const TUNE = [['top', '最高速'], ['acc', '加速'], ['hand', '曲がり'], ['wt', '重さ'], ['drift', 'ドリフト'], ['off', '悪路'], ['glide', '滑空']];
export const PARTS = [
  { k: 'body', name: '車体', items: [{ id: 'std', name: '標準' }, { id: 'light', name: '軽量フレーム', p: 900, s: { acc: 2, hand: 1, wt: -2, off: -1 } }, { id: 'heavy', name: '強化フレーム', p: 900, s: { wt: 3, off: 1, acc: -2, hand: -1 } }, { id: 'aero', name: '空力フレーム', p: 1600, s: { top: 2, glide: 1, off: -2, wt: -1 } }] },
  { k: 'tire', name: 'タイヤ', items: [{ id: 'std', name: '標準' }, { id: 'slick', name: 'スリック', p: 700, s: { top: 2, hand: 1, off: -3 } }, { id: 'mud', name: 'オフロード', p: 700, s: { off: 3, wt: 1, top: -2 } }, { id: 'drift', name: 'ドリフト用', p: 1100, s: { drift: 3, hand: -1, acc: -1 } }, { id: 'soft', name: 'ソフト', p: 1100, s: { hand: 3, acc: 1, top: -2, wt: -1 } }] },
  { k: 'wheel', name: 'ホイール', items: [{ id: 'std', name: '標準' }, { id: 'gold', name: '真鍮', p: 400, c: 0xc9a04a }, { id: 'black', name: '黒', p: 300, c: 0x17181b }, { id: 'white', name: '白', p: 300, c: 0xf0f0ec }, { id: 'red', name: '朱', p: 400, c: 0xb8321f }] },
  { k: 'wing', name: 'ウイング', items: [{ id: 'none', name: 'なし' }, { id: 'low', name: '小型', p: 600, s: { hand: 1, drift: 1, top: -1 } }, { id: 'gt', name: 'GT', p: 1300, s: { hand: 3, wt: 1, top: -2, glide: -1 } }, { id: 'glide', name: '滑空翼', p: 1500, s: { glide: 4, wt: -1, acc: -1, hand: -1 } }] },
  { k: 'muf', name: 'マフラー', items: [{ id: 'std', name: '標準' }, { id: 'sport', name: 'スポーツ', p: 800, s: { acc: 2, top: 1, drift: -2 } }, { id: 'turbo', name: 'ターボ', p: 1500, s: { top: 3, acc: -2, drift: -1 } }, { id: 'side', name: 'サイド出し', p: 500, s: { drift: 1, acc: 1, top: -1, glide: -1 } }] },
  { k: 'light', name: 'ライト', items: [{ id: 'std', name: '標準' }, { id: 'white', name: '白色', p: 200, c: 0xeaf4ff }, { id: 'yellow', name: '黄色', p: 200, c: 0xffc93a }, { id: 'blue', name: '青色', p: 300, c: 0x5ab4ff }, { id: 'red', name: '赤色', p: 300, c: 0xff4a3a }] },
  { k: 'stk', name: 'ステッカー', items: [{ id: 'none', name: 'なし' }, { id: 'line', name: '二本線', p: 300 }, { id: 'wind', name: '風', p: 400 }, { id: 'check', name: '市松', p: 400 }, { id: 'sun', name: '日輪', p: 500 }, { id: 'bolt', name: '稲妻', p: 500 }] },
  { k: 'boost', name: '加速の光', items: [{ id: 'std', name: '標準' }, { id: 'blue', name: '蒼', p: 600, f: [.4, 1.5, 4.5] }, { id: 'green', name: '翠', p: 600, f: [.5, 3.6, 1.3] }, { id: 'violet', name: '紫', p: 600, f: [2.6, .7, 4.2] }, { id: 'white', name: '白', p: 900, f: [3.4, 3.4, 3.6] }] },
  { k: 'spark', name: 'ドリフトの光', items: [{ id: 'std', name: '標準' }, { id: 'gold', name: '金', p: 600, f: [4, 2.6, .6] }, { id: 'pink', name: '紅', p: 600, f: [4, .8, 1.8] }, { id: 'mint', name: '薄荷', p: 600, f: [.7, 3.4, 2.4] }] }
];
export const XPAINT = [{ id: 'gun', name: '鉄紺', p1: 0x1c2733, p2: 0xb9c0c6, buy: 500 }, { id: 'wine', name: '葡萄', p1: 0x4a1424, p2: 0xd8b878, buy: 500 }, { id: 'sand', name: '砂', p1: 0xb9a583, p2: 0x3a2f24, buy: 500 }, { id: 'moss', name: '苔', p1: 0x3b4a2e, p2: 0xd9d2b4, buy: 500 }, { id: 'pearl', name: '真珠', p1: 0xe6e2da, p2: 0xb08a5a, buy: 900 }, { id: 'cobalt', name: '瑠璃', p1: 0x12347a, p2: 0xe0b040, buy: 900 }, { id: 'ember', name: '熾火', p1: 0x2a1210, p2: 0xf06a20, buy: 900 }, { id: 'jade', name: '翡翠', p1: 0x0f5a4a, p2: 0xe8f0e4, buy: 900 }];
export const VPRICE = { raicho: 3000, yamaneko: 3000 };
export const partOf = (k, id) => { const c = PARTS.find(p => p.k === k); return c.items.find(i => i.id === id) || c.items[0]; };
export const tuneOf = kit => { const t = {}; for (const c of PARTS) { const s = partOf(c.k, kit?.[c.k]).s; if (s) for (const q in s) t[q] = (t[q] || 0) + s[q]; } return t; };

/* ---- 育成 ---- */
export const level = xp => Math.floor(Math.sqrt((xp || 0) / 70)) + 1, xpAt = l => (l - 1) ** 2 * 70;
export function ensure(p) { // 旧データに足りない項目を補う（既存の値は変えない）
  p.wal ??= Math.min(2000, (p.coins || 0) * 2 + (p.wins || 0) * 40); p.xp ??= (p.races || 0) * 60 + (p.wins || 0) * 80; p.name ??= ''; p.own ??= []; p.kit ??= {}; p.pre ??= []; p.hist ??= []; p.ach ??= {}; p.cw ??= {}; p.cr ??= {}; p.t ??= {}; p.car ??= {}; p.chal ??= {}; p.title ??= ''; p.num ??= '07'; p.md ??= {}; return p;
}
const add = (p, k, v) => { if (v) p.t[k] = (p.t[k] || 0) + v; }, mx = (p, k, v) => { p.t[k] = Math.max(p.t[k] || 0, v); };
/* 1レース分の結果を反映する。r = { mode, course, rev, wx, cls, n, place, win, k(stat など), time, solo } */
export function applyRace(p, r) {
  const s = r.s, d = { race: 1, fin: r.done ? 1 : 0, win: r.win ? 1 : 0, pod: !r.solo && r.place <= 3 ? 1 : 0, drift: s.drift, just: s.perfect, coin: r.coins, pass: s.pass, atk: s.atk || 0, ring: s.ring, glide: s.glide, dist: s.dist, time: r.time, cut: s.cut || 0, cast: s.cast || 0, nohit: r.done && !s.hits && !r.solo ? 1 : 0, nohitwin: r.win && !s.hits ? 1 : 0, storm: r.wx === 'storm' && r.done ? 1 : 0, stormwin: r.wx === 'storm' && r.win ? 1 : 0, back: r.back ? 1 : 0, rev: r.rev && r.done ? 1 : 0, noitwin: r.noit && r.win ? 1 : 0, hardwin: r.win && r.cls >= 2 ? 1 : 0, exwin: r.win && r.cls >= 3 ? 1 : 0, legwin: r.win && r.cls >= 4 ? 1 : 0, big: r.win && r.n >= 24 ? 1 : 0 };
  for (const k in d) add(p, k, d[k]); add(p, 'm_' + r.mode, 1); if (r.win || r.clear) add(p, 'w_' + r.mode, 1); mx(p, 'top', s.top * 3.9); mx(p, 'combo', s.combo); if (r.score) mx(p, 'score', r.score); if (r.sec) mx(p, 'sec', r.sec); if (!r.solo) { add(p, 'psum', r.place); add(p, 'pn', 1); }
  if (r.done && r.course) p.cr[r.course] = (p.cr[r.course] || 0) + 1; if (r.win && r.course) p.cw[r.course] = (p.cw[r.course] || 0) + 1;
  const xp = Math.round(30 + (r.solo ? 20 : Math.max(0, 14 - r.place) * 8) + s.drift * 2 + s.perfect * 2 + s.pass * 3 + (r.win ? 60 : 0) + r.cls * 10), coin = Math.round(r.coins * 4 + (r.solo ? 25 : [150, 110, 85][r.place - 1] || Math.max(20, 70 - r.place * 4)) * (1 + r.cls * .15)); const l0 = level(p.xp); p.xp += xp; p.wal += coin; p.hist.unshift({ d: Date.now(), m: r.mode, c: r.course || '', p: r.solo ? 0 : r.place, n: r.n, t: +(r.time || 0).toFixed(2) }); p.hist.length = Math.min(20, p.hist.length);
  roll(p); const ms = []; for (const g of ['day', 'week']) for (const q of p.md[g].l) { const v = d[q.k] ?? (q.k === 'course' ? 0 : 0); if (q.k === 'course') { if (r.done && r.course && !(q.set ??= []).includes(r.course)) q.set.push(r.course); q.v = q.set?.length || 0; } else q.v = (q.v || 0) + v; if (q.v >= q.n && !q.done) { q.done = 1; ms.push(q.t.replace('#', q.n)); } }
  return { xp, coin, up: level(p.xp) > l0 ? level(p.xp) : 0, ach: checkAch(p), ms };
}

/* ---- ミッション ---- */
const POOL = [['race', '#レースを走り切る', 3, 12, 'fin'], ['win', '#回優勝する', 1, 5], ['drift', 'ドリフトを#回決める', 20, 120], ['just', 'ジャストを#回決める', 5, 40], ['coin', 'コインを#枚集める', 30, 200], ['nohit', '被弾せずに#回完走する', 1, 4], ['pass', '#台追い抜く', 15, 90], ['atk', '攻撃を#回当てる', 4, 25], ['ring', '光の輪を#個くぐる', 8, 60], ['cast', '風の力を#回使う', 5, 40], ['course', '#種類のコースを走る', 2, 8], ['storm', 'ストームを#回完走する', 1, 4], ['pod', '3位以内に#回入る', 2, 10], ['glide', '合計#秒滑空する', 20, 180]];
const dayNo = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }, weekNo = () => Math.floor((Date.now() / 864e5 + 3 - new Date().getTimezoneOffset() / 1440) / 7);
export function roll(p) { const mk = (id, w) => { const r = rng(id * 13 + w * 7 + 5), L = [...POOL], o = []; while (o.length < 3) { const q = L.splice(r.int(L.length), 1)[0]; o.push({ k: q[4] || q[0], t: q[1], n: q[2 + w], v: 0, done: 0, got: 0, r: w ? 400 : 120 }); } return { id, l: o }; }; if (p.md.day?.id !== dayNo()) p.md.day = mk(dayNo(), 0); if (p.md.week?.id !== weekNo()) p.md.week = mk(weekNo(), 1); return p.md; }
export const claim = (p, q) => { if (!q.done || q.got) return 0; q.got = 1; p.wal += q.r; add(p, 'mis', 1); return q.r; };

/* ---- 実績と称号：[id, 名前, 条件, 進み具合, 目標] ---- */
const T = k => p => p.t[k] || 0, birds = p => Object.values(p.birds || {}).reduce((a, b) => a + b.length, 0), cups = p => new Set(Object.entries(p.gp || {}).filter(([, g]) => g.place === 1).map(([k]) => k.startsWith('c') ? k[1] : '0')).size;
export const ACH = [
  ['race1', '初出走', '1レース走る', p => Math.max(p.races || 0, p.t.race || 0), 1], ['race25', '常連', '25レース走る', T('race'), 25], ['race100', '百戦錬磨', '100レース走る', T('race'), 100], ['race300', '走る日々', '300レース走る', T('race'), 300],
  ['win1', '風の申し子', '初優勝', p => Math.max(p.wins || 0, p.t.win || 0), 1], ['win10', '勝負師', '10勝する', p => Math.max(p.wins || 0, p.t.win || 0), 10], ['win50', '名手', '50勝する', p => Math.max(p.wins || 0, p.t.win || 0), 50], ['win100', '伝説のレーサー', '100勝する', p => Math.max(p.wins || 0, p.t.win || 0), 100],
  ['dr100', 'ドリフト職人', 'ドリフト100回', T('drift'), 100], ['dr1000', '横滑りの達人', 'ドリフト1000回', T('drift'), 1000], ['ju50', '一瞬を読む者', 'ジャスト50回', T('just'), 50], ['ju300', '時計仕掛け', 'ジャスト300回', T('just'), 300], ['cb5', '五連', 'ドリフトを5連続で決める', T('combo'), 5], ['cb9', '途切れぬ円弧', 'ドリフトを9連続で決める', T('combo'), 9],
  ['gl60', '風乗り', '合計1分滑空する', T('glide'), 60], ['gl600', '空の支配者', '合計10分滑空する', T('glide'), 600], ['ri100', '輪をくぐる者', '光の輪を100個', T('ring'), 100], ['ca50', '風使い', '風の力を50回使う', T('cast'), 50], ['ca300', '嵐を呼ぶ者', '風の力を300回使う', T('cast'), 300],
  ['co500', '収集家', 'コインを500枚集める', T('coin'), 500], ['co3000', '風車長者', 'コインを3000枚集める', T('coin'), 3000], ['pa100', '追い越し車線', '100台追い抜く', T('pass'), 100], ['pa1000', '前だけを見る', '1000台追い抜く', T('pass'), 1000], ['at50', '狙撃手', '攻撃を50回当てる', T('atk'), 50], ['at300', '百発百中', '攻撃を300回当てる', T('atk'), 300],
  ['nh5', '見切り', '被弾せずに5回完走', T('nohit'), 5], ['nhw', '無傷の王者', '被弾せずに優勝', T('nohitwin'), 1], ['nhw10', '触れられぬ者', '被弾せずに10回優勝', T('nohitwin'), 10], ['back', '大逆転', '最終ラップに最下位から優勝', T('back'), 1], ['big', '群れを抜く', '24台のレースで優勝', T('big'), 1],
  ['st5', '嵐の旅人', 'ストームを5回完走', T('storm'), 5], ['stw10', '嵐の覇者', 'ストームで10勝', T('stormwin'), 10], ['cut50', '抜け道博士', '近道や分岐を50回抜ける', T('cut'), 50], ['rev10', '逆さの地図', '逆走コースを10回完走', T('rev'), 10], ['top250', '韋駄天', '時速250キロに達する', T('top'), 250], ['top300', '音の壁の手前', '時速300キロに達する', T('top'), 300],
  ['all', '島めぐり', '全コースを走る', p => Object.keys(p.cr).filter(c => COURSES.some(q => q.id === c)).length, COURSES.length], ['allw', '完全制覇', '全コースで優勝', p => Object.keys(p.cw).filter(c => COURSES.some(q => q.id === c)).length, COURSES.length],
  ['cup1', '杯を掲げる', 'カップで総合優勝', cups, 1], ['cup4', '四冠', '4つのカップで総合優勝', cups, 4], ['hard', '本物', 'ハードで優勝', T('hardwin'), 1], ['ex', '熟練の証', 'エキスパートで優勝', T('exwin'), 1], ['leg', '頂の景色', 'レジェンドで優勝', T('legwin'), 1], ['leg10', '生ける伝説', 'レジェンドで10勝', T('legwin'), 10],
  ['noit', '腕だけで', 'アイテムなしで優勝', T('noitwin'), 1], ['surv', '最後の1人', 'サバイバルで優勝', T('w_surv'), 1], ['aren', '闘技場の主', 'バトルアリーナで優勝', T('w_arena'), 1], ['drb', '魅せる走り', 'ドリフトバトルで優勝', T('w_drift'), 1], ['chk', '時を追い越す', 'チェックポイントを完走', T('w_check'), 1], ['end5', 'どこまでも', 'エンドレスで5区間', T('sec'), 5], ['end15', '地平の先へ', 'エンドレスで15区間', T('sec'), 15], ['team', '仲間とともに', 'チームグランプリで優勝', T('w_team'), 1],
  ['ch6', '腕試し', 'チャレンジを6個達成', p => Object.keys(p.chal).length, 6], ['ch12', '難題収集', 'チャレンジを全部達成', p => Object.keys(p.chal).length, 12], ['car1', '昇格', 'キャリアで1つ昇格', p => leagueOf(p), 1], ['car5', '世界王者', 'キャリアを制覇', p => leagueOf(p), 5],
  ['bd10', '風見鶏の友', '風見鶏を10羽見つける', birds, 10], ['bd40', '島の鳥類学者', '風見鶏を40羽見つける', birds, 40], ['bd140', '全羽確認', '風見鶏を140羽見つける', birds, 140], ['dist', '島十周', '合計100km走る', p => (p.t.dist || 0) / 1000, 100], ['time', '夜更かし', '合計5時間走る', p => (p.t.time || 0) / 3600, 5], ['own10', '工具箱', 'パーツや塗装を10個持つ', p => p.own.length, 10], ['mk', '設計者', '自作コースを完走', T('m_test'), 1], ['mis20', '勤勉', 'ミッションを20回達成', T('mis'), 20], ['tk1', '大会の選手', '週の大会に出る', p => Object.keys(p.cup?.e || {}).length + (p.cup?.best ? 1 : 0), 1], ['tk10', '全国区', '週の大会で10位以内', p => p.cup?.best <= 10 ? 1 : 0, 1], ['tkw', '大会王者', '週の大会で優勝', p => p.cup?.m?.[1] || 0, 1], ['ng1', '遠くの仲間', 'オンラインのグランプリを最後まで走る', T('netgp'), 1], ['ngw', '海を越えた王者', 'オンラインのグランプリで優勝', T('netgpw'), 1], ['any1', 'はじめまして', 'だれでも対戦かランク戦を走る', T('netany'), 1], ['any20', '旅の走り手', 'だれでも対戦かランク戦を20回走る', T('netany'), 20], ['rkg', '黄金の走り', 'ランク戦でゴールドに届く', p => (p.rank?.peak || 0) >= 1000 ? 1 : 0, 1], ['lv20', '熟練工', 'レベル20になる', p => level(p.xp), 20]
].map(([id, name, desc, f, n]) => ({ id, name, desc, f, n }));
export function checkAch(p) { const o = []; for (const a of ACH) if (!p.ach[a.id] && a.f(p) >= a.n) { p.ach[a.id] = Date.now(); p.wal += 100; o.push(a.name); } return o; }

/* ---- キャリア ---- */
export const LEAGUES = [
  { name: '新人リーグ', rival: 'shiba', ev: [['one', 'coast', 0, 8, { place: 4 }], ['one', 'sunset', 0, 8, { place: 3 }], ['check', 'maple', 0, 1, { done: 1 }], ['one', 'neon', 0, 8, { place: 2 }, { sp: '新人王決定戦' }]] },
  { name: '島内リーグ', rival: 'cat', ev: [['one', 'dream', 1, 12, { place: 5 }], ['drift', 'maple', 1, 8, { place: 3 }], ['one', 'sakura', 1, 12, { place: 3 }], ['one', 'aurora', 1, 12, { place: 2 }, { wx: 'storm', sp: '島内選手権・嵐の決勝' }]] },
  { name: '全国リーグ', rival: 'penguin', ev: [['surv', 'city', 1, 12, { place: 3 }], ['one', 'frozen', 2, 12, { place: 4 }], ['arena', 'arena', 2, 8, { place: 2 }], ['one', 'aqua', 2, 12, { place: 2 }, { sp: '全国グランプリ' }]] },
  { name: '大陸リーグ', rival: 'rabbit', ev: [['noitem', 'clock', 2, 12, { place: 3 }], ['one', 'volcano', 2, 24, { place: 4 }], ['one', 'sky', 3, 12, { place: 4 }], ['one', 'coast', 3, 12, { place: 2 }, { rev: 1, wx: 'storm', sp: '大陸横断・逆走決戦' }]] },
  { name: '世界リーグ', rival: 'tiger', ev: [['surv', 'volcano', 3, 24, { place: 3 }], ['one', 'city', 3, 24, { place: 3 }], ['one', 'sky', 4, 12, { place: 4 }], ['one', 'space', 4, 12, { place: 1 }, { sp: '世界王者決定戦' }]] }
].map((l, i) => ({ ...l, i, ev: l.ev.map(([mode, c, cls, num, goal, o = {}], q) => ({ id: i + '-' + q, mode, c, cls, num, goal, ...o })) }));
export const leagueOf = p => { let n = 0; for (const l of LEAGUES) { if (l.ev.every(e => p.car[e.id])) n++; else break; } return n; };

/* ---- チャレンジ ---- */
export const CHAL = [
  { id: 'c1', name: '無傷の証明', mode: 'one', c: 'coast', cls: 1, num: 12, goal: { done: 1, nohit: 1 } }, { id: 'c2', name: '横滑りの宴', mode: 'one', c: 'maple', cls: 1, num: 8, goal: { drift: 15 } }, { id: 'c3', name: 'きっかり', mode: 'one', c: 'sakura', cls: 1, num: 8, goal: { just: 6 } }, { id: 'c4', name: '満載', mode: 'one', c: 'dream', cls: 1, num: 12, goal: { coin: 25, place: 6 } },
  { id: 'c5', name: '輪舞', mode: 'one', c: 'sky', cls: 1, num: 8, goal: { ring: 9 } }, { id: 'c6', name: '後方から', mode: 'one', c: 'neon', cls: 1, num: 24, goal: { pass: 18, place: 5 } }, { id: 'c7', name: '腕一本', mode: 'noitem', c: 'clock', cls: 2, num: 12, goal: { place: 1 } }, { id: 'c8', name: '嵐の中へ', mode: 'one', c: 'aurora', cls: 2, num: 12, wx: 'storm', goal: { place: 1 } },
  { id: 'c9', name: '凍てつく逆走', mode: 'one', c: 'frozen', cls: 2, num: 12, rev: 1, goal: { place: 2 } }, { id: 'c10', name: '射的', mode: 'arena', c: 'arena', cls: 1, num: 8, goal: { atk: 6 } }, { id: 'c11', name: '火の海', mode: 'surv', c: 'volcano', cls: 2, num: 12, goal: { place: 1 } }, { id: 'c12', name: '軌道上の頂点', mode: 'one', c: 'space', cls: 3, num: 24, goal: { place: 1, nohit: 0 } }
];
const GT = { place: v => v === 1 ? '優勝' : `${v}位以内`, done: () => '完走', nohit: v => v ? '被弾なし' : '', drift: v => `ドリフト${v}回`, just: v => `ジャスト${v}回`, coin: v => `コイン${v}枚`, ring: v => `光の輪${v}個`, pass: v => `${v}台追い抜き`, atk: v => `${v}回命中` };
export const goalText = g => Object.entries(g).map(([k, v]) => GT[k](v)).filter(Boolean).join('、');
export const goalOK = (g, r) => Object.entries(g).every(([k, v]) => k === 'place' ? r.place <= v : k === 'done' ? r.done : k === 'nohit' ? !v || !r.s.hits : k === 'coin' ? r.coins >= v : (k === 'just' ? r.s.perfect : k === 'atk' ? r.s.atk || 0 : r.s[k]) >= v);

/* ---- 今日の1本 ---- */
const DM = [['one', 'シングルレース'], ['one', 'シングルレース'], ['noitem', 'ノーアイテム'], ['surv', 'サバイバル'], ['drift', 'ドリフトバトル']];
export const MEDAL = ['', '銅', '銀', '金'], medalOf = p => p === 1 ? 3 : p <= 3 ? 2 : p <= 6 ? 1 : 0;
export function daily(id = dayNo()) { const r = rng(id * 31 + 11); for (let i = 0; i < 5; i++) r(); const m = DM[r.int(DM.length)], c = COURSES[r.int(COURSES.length)], w = r(), wx = m[0] === 'drift' ? 'n' : w < .28 ? 'storm' : w < .42 && !['space', 'aqua'].includes(c.id) ? 'rain' : 'n'; return { id: 'd' + id, day: id, kind: 'day', mode: m[0], c: c.id, cls: 1, num: r() < .2 ? 24 : 12, rev: r() < .3 ? 1 : 0, mir: r() < .2 ? 1 : 0, wx, goal: { place: 6 } }; }
export const dayState = p => { const d = dayNo(); p.day ??= { id: 0, m: 0, st: 0 }; return { today: p.day.id === d, m: p.day.id === d ? p.day.m : 0, st: p.day.id === d || isYesterday(p.day.id, d) ? p.day.st : 0, n: { 3: p.t.md3 || 0, 2: p.t.md2 || 0, 1: p.t.md1 || 0 } }; };
const toD = d => new Date(Math.floor(d / 1e4), Math.floor(d / 100) % 100 - 1, d % 100), isYesterday = (a, b) => a && Math.round((toD(b) - toD(a)) / 864e5) === 1;
export function dayDone(p, e, place, ok) { const s = dayState(p), m = ok ? medalOf(place) : 0, pay = [0, 120, 250, 400]; let got = 0; if (p.day.id !== e.day) p.day = { id: e.day, m: 0, st: s.st + 1 }; if (m > p.day.m) { got = pay[m] - pay[p.day.m]; if (p.day.m) p.t['md' + p.day.m]--; p.t['md' + m] = (p.t['md' + m] || 0) + 1; p.day.m = m; p.wal += got; } return { m, got, st: p.day.st }; }

/* ---- ライバル：先着された相手が、次のレースで名指しで挑んでくる ---- */
export const SAY = {
  attack: ['次は遠慮しない。覚悟しておけ', '今日は狙いが甘かったな', 'これが実力だ。また来い'], guard: ['崩せるものなら崩してみろ', '守りを抜かれたのは久しぶりだ', '焦りが見えたぞ'], tech: ['今度はラインの精度で差をつける', '……計算より速い', '詰めが甘い。映像を見直すといい'], speed: ['直線で並んだら、そこで終わりだ', 'まだ踏めたのか、そこで', '風を切る音、聞こえたか？'], dare: ['無茶をするのは、こっちの役目だ', '面白い！ もう一度だ', '賭けに勝ったのはこっちだな']
};
export function rivalPick(p, order, me) { const i = order.indexOf(me); const o = order[i + 1] || order[i - 1]; if (!o) return; p.rv = { id: o.char.id.replace(/2$/, '') === o.char.id ? o.char.id : o.char.id, lv: 1 }; }
export function rivalDone(p, win) { const r = p.rv, L = r.lv; let coin = 0, up = 0, fin = 0; if (win) { coin = 60 * L; p.wal += coin; p.t.rvw = (p.t.rvw || 0) + 1; if (L >= 5) { (p.rvd ??= {})[r.id] = 1; fin = 1; p.rv = null; } else { r.lv++; up = 1; } } return { win, lv: L, id: r.id, coin, up, fin }; }
ACH.push({ id: 'rv1', name: '受けて立つ', desc: '挑戦状のライバルに先着する', f: T('rvw'), n: 1 }, { id: 'rv5', name: '好敵手', desc: 'ライバル1人にレベル5まで勝ち切る', f: p => Object.keys(p.rvd || {}).length, n: 1 }, { id: 'day7', name: '一週間の約束', desc: '今日の1本を7日続ける', f: p => p.day?.st || 0, n: 7 }, { id: 'gold10', name: '金の棚', desc: '今日の1本で金を10個', f: T('md3'), n: 10 }, { id: 'prac', name: '基本のキ', desc: '練習コースを終える', f: p => p.prac ? 1 : 0, n: 1 }, { id: 'gho', name: '挑戦状の送り主', desc: '友だちのゴーストに勝つ', f: T('gho'), n: 1 });
/* いちばん近い目標を1つ */
export function nextGoal(p) { const L = []; for (const a of ACH) if (!p.ach[a.id] && a.n > 1) { const v = a.f(p); if (v > 0) L.push([v / a.n, `「${a.name}」まで`, a.desc, v, a.n]); } for (const g of ['day', 'week']) for (const q of p.md[g]?.l || []) if (!q.done && q.v) L.push([q.v / q.n + .05, g === 'day' ? 'デイリーミッション' : 'ウィークリーミッション', q.t.replace('#', q.n), q.v, q.n]); L.sort((a, b) => b[0] - a[0]); return L[0]; }

ACH.push({ id: 'sc1', name: '島の目撃者', desc: 'コースの見せ場を1つ見る', f: p => Object.keys(p.sc || {}).length, n: 1 }, { id: 'sc14', name: '13の絶景', desc: '見せ場のある13コースをすべて見る', f: p => Object.keys(p.sc || {}).filter(c => c !== 'coast').length, n: 13 });
