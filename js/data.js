// キャラクター・マシン・アイテムのデータ
export const CHARS = [
  { id: 'fox', name: 'アカネ', kind: 'キツネ', type: 'fox', fur: 0xc65a1e, fur2: 0xf3e6d4, ear: 0x2a1a14, suit: 0x17345c, acc: 0xf2c14e, st: [3, 4, 4, 2] },
  { id: 'tanuki', name: 'ポンタ', kind: 'タヌキ', type: 'tanuki', fur: 0x7a5a3e, fur2: 0xd9c3a0, ear: 0x2b2018, suit: 0x2f6b46, acc: 0xe8e2d0, st: [3, 3, 3, 4] },
  { id: 'cat', name: 'スミ', kind: 'クロネコ', type: 'cat', fur: 0x1d1d22, fur2: 0x34343c, ear: 0xa8606a, suit: 0xa3182c, acc: 0xf4f4f4, st: [3, 4, 5, 1] },
  { id: 'bear', name: 'ユキマル', kind: 'シロクマ', type: 'bear', fur: 0xeee8dc, fur2: 0xffffff, ear: 0xb9aea0, suit: 0x1f6f9c, acc: 0xff7a2f, st: [5, 1, 2, 5] },
  { id: 'frog', name: 'ケロ', kind: 'カエル', type: 'frog', fur: 0x4e9a35, fur2: 0xe4e8a8, ear: 0x2c5c1f, suit: 0xe0a51d, acc: 0x7a2f8f, st: [2, 5, 4, 1] },
  { id: 'penguin', name: 'ナギ', kind: 'ペンギン', type: 'penguin', fur: 0x20283a, fur2: 0xf6f4ee, ear: 0xf09a26, suit: 0x26a3a0, acc: 0xf3d64e, st: [4, 3, 3, 3] },
  { id: 'rabbit', name: 'ミミ', kind: 'ウサギ', type: 'rabbit', fur: 0xd8cbbd, fur2: 0xffffff, ear: 0xe2a3a3, suit: 0xc8447c, acc: 0xffffff, st: [2, 5, 5, 1] },
  { id: 'panda', name: 'タケゾウ', kind: 'パンダ', type: 'panda', fur: 0xf2efe8, fur2: 0xffffff, ear: 0x1c1b1d, suit: 0x3b7d3a, acc: 0xd9372c, st: [4, 2, 2, 5] },
  { id: 'shiba', name: 'コムギ', kind: 'シバイヌ', type: 'fox', fur: 0xc98a45, fur2: 0xf7ead6, ear: 0xa56a30, suit: 0x3a3f8f, acc: 0xe4572e, st: [3, 3, 4, 3] },
  { id: 'otter', name: 'ミオ', kind: 'カワウソ', type: 'otter', fur: 0x6b4a35, fur2: 0xcdb79a, ear: 0x4a3224, suit: 0x1c86c7, acc: 0xffd166, st: [3, 4, 3, 2] },
  { id: 'koala', name: 'ネム', kind: 'コアラ', type: 'koala', fur: 0x8d9299, fur2: 0xe9e9ea, ear: 0xd6c4c8, suit: 0x6a4fa3, acc: 0x9be36b, st: [4, 2, 3, 4] },
  { id: 'tiger', name: 'ライゾウ', kind: 'トラ', type: 'tiger', fur: 0xd9821f, fur2: 0xf6ecdc, ear: 0x1f1712, suit: 0x202226, acc: 0xe5b82a, st: [5, 2, 3, 4] }
];
const RIV = ['カエデ', 'モズク', 'クロベ', 'シロガネ', 'アオバ', 'ツララ', 'ハナビ', 'ゴマ', 'キナコ', 'シブキ', 'ウタタ', 'ハヤト'];
export const RIVALS = CHARS.map((c, i) => ({ ...c, id: c.id + '2', name: RIV[i], suit: CHARS[(i * 5 + 3) % 12].suit, acc: CHARS[(i * 7 + 5) % 12].acc, st: c.st.map(v => v) }));
export const ALL = [...CHARS, ...RIVALS];
export const charById = id => ALL.find(c => c.id === id) || CHARS[0];

// st: 最高速 加速 曲がりやすさ 重さ(悪路)
export const VEHICLES = [
  { id: 'tsubame', name: 'ツバメ', desc: '軽くて素直なカート', st: [0, 0, 0, 0] },
  { id: 'hayabusa', name: 'ハヤブサ', desc: '直線で伸びる流線型', st: [1, -1, -1, 0] },
  { id: 'inoshishi', name: 'イノシシ', desc: '悪路に強いバギー', st: [-1, 0, 0, 1] },
  { id: 'kamome', name: 'カモメ', desc: 'よく曲がる旧車', st: [-1, 1, 1, -1] },
  { id: 'raicho', name: 'ライチョウ', desc: '翼つき。滑空がよく伸びる', st: [0, 1, 0, -1], glide: 1, need: { birds: 20 } },
  { id: 'yamaneko', name: 'ヤマネコ', desc: '重くて速いラリーカー', st: [1, 0, -1, 1], need: { stars: 6 } }
];
// 塗装。p1=車体 p2=差し色（need を満たすと使える）
export const PAINTS = [
  { id: 'std', name: '標準' }, { id: 'ai', name: '藍', p1: 0x1b3f8f, p2: 0xf4f1e8, need: { birds: 5 } }, { id: 'sakura', name: '桜', p1: 0xf0a3b8, p2: 0xffffff, need: { birds: 10 } }, { id: 'matcha', name: '抹茶', p1: 0x7d9a3a, p2: 0xf3e6c8, need: { birds: 15 } },
  { id: 'shu', name: '朱', p1: 0xe0361a, p2: 0x1a1a1c, need: { stars: 2 } }, { id: 'yuki', name: '雪', p1: 0xf2f5f8, p2: 0x2a8fd0, need: { stars: 4 } }, { id: 'yoru', name: '夜', p1: 0x121318, p2: 0x18e0ff, need: { stars: 8 } }, { id: 'kin', name: '金', p1: 0xe0a21a, p2: 0x3a1c0a, need: { birds: 40 } }
];
export const STAT_NAMES = ['最高速', '加速', '曲がり', '重さ'];
export const ITEMS = {
  boost: { name: 'ターボ缶', hint: '一気に加速' },
  triple: { name: '三連ターボ', hint: '3回加速できる' },
  ball: { name: 'はずみ玉', hint: '前か後ろへまっすぐ飛ぶ' },
  homing: { name: '追尾ドローン', hint: '前の1台を追いかける' },
  oil: { name: 'オイル缶', hint: '後ろに落とすか、前へ投げる' },
  shield: { name: '風のバリア', hint: '攻撃を1回防ぐ' },
  storm: { name: 'かみなり雲', hint: '前にいる全員を減速' },
  rocket: { name: '流星ロケット', hint: '自動操縦で一気に追い上げ' },
  twister: { name: 'つむじ風', hint: '1位を追って巻き上げる。加速かバリアで防げる' }
};
export const CLASSES = [
  { id: 0, name: 'のんびり', mul: .84, ai: .93 },
  { id: 1, name: 'ふつう', mul: 1, ai: .985 },
  { id: 2, name: '本気', mul: 1.16, ai: 1.035 }
];
export const pointsFor = (place, n) => { const t = n > 16 ? [15, 13, 12, 11, 10, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 1, 0] : n > 8 ? [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] : [10, 8, 6, 5, 4, 3, 2, 1]; return t[place - 1] || 0; };
