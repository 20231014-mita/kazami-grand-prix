// 練習コース：1つずつ操作して覚える
export const STEPS = touch => [
  { t: '走る', d: touch ? 'アクセルは自動です。まずはまっすぐ走ってみましょう' : '↑ または W を押して走ります', n: 1, f: (k, s) => s.dist > 45 ? 1 : s.dist / 45 },
  { t: '曲がる', d: touch ? '画面の左側に指を置き、左右に動かします' : '← → または A D で曲がります', hl: 'stk', f: (k, s) => (Math.min(.7, s.l) + Math.min(.7, s.r)) / 1.4 },
  { t: 'ドリフト', d: touch ? '曲がりながら「ドリフト」を押し続け、輪が青くなったら離します' : '曲がりながら Space を押し続け、輪が青くなったら離します', hl: 't-d', f: (k, s) => s.drift ? 1 : 0 },
  { t: 'ジャスト', d: '輪の色が変わって「今！」と出た瞬間に離すと、加速がのびます', hl: 't-d', f: (k, s) => s.just ? 1 : s.drift >= 6 ? 1 : 0, sk: 1 },
  { t: 'アイテム', d: touch ? '「アイテム」を押すとターボ缶を使います' : 'X を押すとターボ缶を使います', hl: 't-i', give: 'boost', f: (k, s) => s.use ? 1 : 0 },
  { t: '投げ分け', d: touch ? '押したまま指を上へずらして離すと前へ、下なら後ろへ投げます' : 'X で前へ、Q で後ろへ投げます。押している間は盾になります', hl: 't-i', give: 'ball', f: (k, s) => s.throw ? 1 : 0 },
  { t: '風の力・短押し', d: touch ? '「風」を短く押すと小さく加速します' : 'F を短く押すと小さく加速します', hl: 't-w', en: 30, f: (k, s) => s.mini ? 1 : 0 },
  { t: '風の力・長押し', d: touch ? '「風」を長く押すとバリアを張ります' : 'F を長く押すとバリアを張ります', hl: 't-w', en: 60, f: (k, s) => s.shield ? 1 : 0 },
  { t: 'テンペスト', d: '風が満タンのときに短く押すと必殺技です', hl: 't-w', en: 100, f: (k, s) => s.tempest ? 1 : 0 }
];
export class Practice {
  constructor(ui, touch) { this.S = STEPS(touch); this.i = 0; this.ui = ui; this.t = 0; this.ok = 0; this.reset(); ui.set(this.S[0], 0, this.S.length); }
  reset() { this.s = { dist: 0, l: 0, r: 0, drift: 0, just: 0, use: 0, throw: 0, mini: 0, shield: 0, tempest: 0 }; }
  ev(e, k) { if (e.k !== k || this.ok > 0) return; const s = this.s; if (e.type === 'driftout') { s.drift++; if (e.just) s.just++; } else if (e.type === 'use') { if (e.it === 'ball') s.throw++; else s.use++; } else if (e.type === 'cast') s[e.w === 'mini' ? 'mini' : e.w]++; }
  tick(dt, k) {
    if (this.i >= this.S.length) return; const q = this.S[this.i], s = this.s; if (this.ok > 0) { this.ok -= dt; if (this.ok <= 0) { this.i++; this.reset(); if (this.i < this.S.length) this.ui.set(this.S[this.i], this.i, this.S.length); else this.ui.done(); } return; }
    s.dist += Math.max(0, k.v) * dt; if (k.v > 8) { if (k.steer < -.3) s.l += dt; if (k.steer > .3) s.r += dt; } if (!k.hold && k.item !== (q.give || null)) { k.item = q.give || null; k.itemN = 1; k.roul = 0; } if (q.en != null && k.en < q.en) k.en = q.en; if (q.en === 100) k.en = 100; else if (q.en != null) k.en = Math.min(k.en, 95); const p = q.f(k, s); this.ui.prog(p); if (p >= 1) { this.ok = 1.1; this.ui.ok(q); }
  }
}
