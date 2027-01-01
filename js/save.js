// 保存：項目ごとの検証、控えからの復旧、書き出しと読み込み（従来の保存名をそのまま使う）
const P = 'kazami.', KEYS = ['set', 'sel', 'prog', 'best', 'gp', 'seen', 'aq', 'tracks', 'gst', 'fr', 'cup'], VER = 2, obj = v => v && typeof v === 'object' && !Array.isArray(v);
const OK = { set: obj, sel: obj, prog: v => obj(v) && (v.gp === undefined || obj(v.gp)) && (v.birds === undefined || obj(v.birds)), best: v => obj(v) && Object.values(v).every(r => r && isFinite(r.t)), gp: v => v === null || (obj(v) && Number.isInteger(v.i) && v.i >= 0 && v.i < 4 && obj(v.pts)), seen: v => isFinite(v), aq: v => typeof v === 'string' || obj(v), tracks: v => Array.isArray(v) && v.every(t => t && Array.isArray(t.pts) && Array.isArray(t.parts)), fr: v => obj(v) && /^\d{12}$/.test(v.code) && obj(v.key) && [v.L, v.R, v.B].every(Array.isArray), cup: v => obj(v) && typeof v.uid === 'string' && typeof v.rt === 'string', gst: v => Array.isArray(v) && v.every(g => g && typeof g.code === 'string' && isFinite(g.t)) };
const raw = k => { try { return localStorage.getItem(P + k); } catch { return null; } }, parse = (k, s) => { try { const v = JSON.parse(s); return OK[k] && !OK[k](v) ? undefined : v; } catch { return undefined; } };
export const recovered = [], health = { ok: true };
export const store = {
  get(k, d) { const s = raw(k); if (s == null) return d; const v = parse(k, s); return v === undefined ? d : v; },
  set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); return health.ok = true; } catch { return health.ok = false; } },
  del(k) { try { localStorage.removeItem(P + k); } catch { } },
  boot() { // 壊れた項目を控えから戻し、正常なら控えを更新
    let b = {}; try { b = JSON.parse(raw('bak') || '{}').data || {}; } catch { } const good = {};
    for (const k of KEYS) { const s = raw(k); if (s != null && parse(k, s) !== undefined) good[k] = parse(k, s); else if (s != null) { if (b[k] !== undefined) { this.set(k, b[k]); good[k] = b[k]; recovered.push(k); } else this.del(k); } }
    this.set('bak', { ver: VER, at: Date.now(), data: good }); this.set('ver', VER);
  },
  dump() { const o = {}; for (const k of ['set', 'sel', 'prog', 'best', 'gp', 'tracks', 'gst', 'fr', 'cup']) { const v = this.get(k); if (v !== undefined) o[k] = v; } return JSON.stringify({ app: 'kazami', ver: VER, data: o }); },
  load(t) { let j; try { j = JSON.parse(t); } catch { return '記録データとして読めませんでした。全部の文字が貼り付けられているか確かめてください。'; } if (j?.app !== 'kazami' || !obj(j.data)) return 'このゲームの記録データではありません。'; if (j.ver > VER) return '新しい版で書き出された記録です。ページを更新してから試してください。'; const ks = Object.keys(j.data).filter(k => KEYS.includes(k)); if (!ks.length || !ks.every(k => OK[k](j.data[k]))) return '記録データの中身が壊れています。いまの記録は変えていません。'; this.boot(); for (const k of ks) this.set(k, j.data[k]); return ''; },
  wipe() { for (const k of [...KEYS, 'bak', 'ver']) this.del(k); }
};
