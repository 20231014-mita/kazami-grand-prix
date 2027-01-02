// だれでも対戦とランク戦の相手さがし。専用のサーバーは使わず、決まった名前の「掲示板」を仲介役の上に置いて部屋を知らせる
export const SLOT = 10; const ID = (p, m, k) => `kazamijima-any-v${p}-${m}-${k}`, wait = ms => new Promise(r => setTimeout(r, ms));
/* 部屋のホストが持つ掲示板。聞かれたら、部屋の番号と人数だけを答える */
export class Beacon {
  constructor(mk, ver, mode, info) { Object.assign(this, { mk, ver, mode, info, p: null, slot: -1, over: false }); this.go(); }
  async go() { const a = Math.floor(Math.random() * SLOT); for (let n = 0; n < SLOT * 3 && !this.over; n++) { const k = (a + n) % SLOT; try { const p = await this.mk(ID(this.ver, this.mode, k)); if (this.over) { p.destroy(); return; } this.p = p; this.slot = k; p.on('connection', c => { c.on('open', () => { const i = this.info(); if (i) c.send(JSON.stringify(i)); setTimeout(() => c.close(), 2500); }); setTimeout(() => c.close(), 9000); }); p.on('disconnected', () => { if (!this.over && !p.destroyed) setTimeout(() => { if (!this.over && !p.destroyed) try { p.reconnect(); } catch { } }, 1500); }); p.on('close', () => { if (!this.over && this.p === p) { this.p = null; this.slot = -1; setTimeout(() => !this.over && this.go(), 2000); } }); return; } catch (e) { if (e.code !== 'taken') await wait(2500); } } }
  close() { this.over = true; this.p?.destroy(); this.p = null; }
}
/* 掲示板を全部見て、いま開いている部屋の一覧を返す */
export class Scout {
  constructor(mk, ver, mode) { Object.assign(this, { mk, ver, mode, p: null, over: false }); }
  async scan(skip = -1, ms = 6500) {
    if (!this.p || this.p.destroyed || this.p.disconnected) { this.p?.destroy(); this.p = await this.mk(); } if (this.over) { this.p.destroy(); return []; } const p = this.p, out = [], C = new Map(); let end; const all = new Promise(r => { end = r; }), settle = k => { C.delete(k); if (!C.size) end(); };
    const er = e => { if (e.type !== 'peer-unavailable') return; for (const k of [...C.keys()]) if (String(e.message).endsWith(ID(this.ver, this.mode, k))) { C.get(k).close(); settle(k); } }; p.on('error', er); for (let k = 0; k < SLOT; k++) { if (k === skip) continue; const c = p.connect(ID(this.ver, this.mode, k), { reliable: true, serialization: 'raw' }); if (!c) continue; C.set(k, c); c.on('data', d => { try { const j = JSON.parse(d); if (/^\d{6}$/.test(j.code)) out.push({ code: j.code, n: +j.n || 1, max: +j.max || 8, ph: String(j.ph || ''), rp: +j.rp || 0 }); } catch { } c.close(); settle(k); }); c.on('error', () => settle(k)); } if (!C.size) end();
    await Promise.race([all, wait(ms)]); p.off('error', er); for (const c of C.values()) c.close(); return out;
  }
  close() { this.over = true; this.p?.destroy(); this.p = null; }
}
/* 行き先を選ぶ：待っている部屋を先に、ランク戦では実力の近い部屋を先に */
export const pickRoom = (L, rp, rank) => L.filter(r => r.n < r.max).sort((a, b) => (a.ph === 'lobby' || a.ph === 'vote' ? 0 : 1) - (b.ph === 'lobby' || b.ph === 'vote' ? 0 : 1) || (rank ? Math.floor(Math.abs(a.rp - rp) / 250) - Math.floor(Math.abs(b.rp - rp) / 250) : 0) || b.n - a.n || a.code.localeCompare(b.code))[0] || null;
