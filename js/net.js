// 部屋と通信：6桁の番号で集まり、端末どうしを直接つなぐ（WebRTC）。ホストが中心になる形
import { NET } from './netcfg.js';

export const PROTO = 2, MAXP = 4; const PRE = 'kazamijima-gp-v1-', now = () => performance.now(), rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const sleep = ms => new Promise(r => setTimeout(r, ms)), pid = (code, e) => PRE + code + (e ? '-' + e : '');
let lib = null; export function loadLib() { return lib ||= new Promise((ok, no) => { if (window.Peer) { ok(window.Peer); return; } const s = document.createElement('script'); s.src = NET.lib; if (NET.sri) { s.integrity = NET.sri; s.crossOrigin = 'anonymous'; } s.onload = () => window.Peer ? ok(window.Peer) : no(new Error('lib')); s.onerror = () => { lib = null; s.remove(); no(new Error('lib')); }; document.head.append(s); }); }
let ice = null; export async function iceList() { if (ice && ice.t > Date.now()) return ice.l; const l = NET.stun.map(urls => ({ urls })); if (NET.relay) try { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000), j = await (await fetch(NET.relay, { signal: c.signal })).json(); clearTimeout(t); l.push(...[].concat(j.iceServers || [])); } catch { } ice = { l, t: Date.now() + 36e5 }; return l; }
export const WHY = { lib: '通信の部品を読み込めませんでした。通信を確かめて、もう一度お試しください。', broker: '部屋を探すサーバーにつながりませんでした。少し待ってから、もう一度お試しください。', none: 'この番号の部屋が見つかりません。番号を確かめてください。', full: 'この部屋は満員です（4人まで）。', busy: 'この部屋はレース中です。終わってから参加してください。', ver: 'ゲームの版が違います。両方の端末でページを再読み込みしてください。', nat: '部屋は見つかりましたが、直接つなげませんでした。同じWi-Fiに入るか、別の回線でお試しください。', closed: 'ホストが部屋を閉じました。', lost: '部屋との接続が切れました。', kick: 'ホストにより部屋から外れました。' };
const fail = c => Object.assign(new Error(c), { code: c });
/* 相手から届いた文字から、表示を乱す文字を除く */
export const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n), int = (v, m) => Math.max(0, Math.min(m, Math.floor(+v) || 0));
const clean = p => { const s = txt, kit = {}; for (const [k, v] of Object.entries(p?.kit || {}).slice(0, 12)) if (typeof v === 'string' || typeof v === 'number') kit[s(k, 12)] = typeof v === 'string' ? s(v, 20) : v; return { name: s(p?.name, 10).trim() || 'ドライバー', char: s(p?.char, 12), veh: s(p?.veh, 12), paint: s(p?.paint, 16), kit, assist: !!p?.assist, lv: int(p?.lv, 9999), fc: /^\d{12}$/.test(p?.fc) ? p.fc : '', em: s(p?.em, 12), po: s(p?.po, 12) }; };

/* 1本の接続。確実に届く通路と、遅れないことを優先する通路の2本を持つ */
class Link {
  constructor(conn, o) { this.c = conn; this.o = o; this.seen = now(); this.rtt = null; this.dead = false; conn.on('data', d => { this.seen = now(); if (typeof d === 'string') { let m; if (d.length > 2e5) return; try { m = JSON.parse(d); } catch { return; } if (m && typeof m.t === 'string') o.msg(this, m); } else this.bin(d); }); conn.on('close', () => this.kill()); conn.on('error', () => this.kill()); }
  ready() { const pc = this.c.peerConnection; try { const f = this.f = pc.createDataChannel('fast', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); f.binaryType = 'arraybuffer'; f.onmessage = e => { this.seen = now(); this.bin(e.data); }; f.onerror = () => { }; } catch { } pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed') this.kill(); }); }
  bin(d) { if (!(d instanceof ArrayBuffer) || d.byteLength < 1 || d.byteLength > 65536) return; const v = new DataView(d), k = v.getUint8(0); if (k === 3 && d.byteLength >= 9) { v.setUint8(0, 4); this.fast(d); } else if (k === 4 && d.byteLength >= 9) { const r = now() - v.getFloat64(1); if (r >= 0 && r < 2e4) this.rtt = this.rtt == null ? r : this.rtt * .7 + r * .3; } else this.o.bin?.(this, d); }
  send(m) { if (this.dead) return; try { this.c.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch { } }
  fast(b) { if (this.dead) return; try { if (this.f?.readyState === 'open') { if (this.f.bufferedAmount < 65536) this.f.send(b); } else if (this.c.open) this.c.send(b); } catch { } }
  ping() { const b = new ArrayBuffer(9), v = new DataView(b); v.setUint8(0, 3); v.setFloat64(1, now()); this.fast(b); }
  kill() { if (this.dead) return; this.dead = true; try { this.f?.close(); this.c.close(); } catch { } this.o.close?.(this); }
}

/* on：{ room, msg, bin, seat, host, guest, wait, end } を受け取る側（online.js）が用意する */
export class Room {
  constructor(prof, on) { Object.assign(this, { prof: clean(prof), on, role: null, code: '', ep: 0, seat: 0, seats: Array(MAXP).fill(null), opts: {}, phase: 'lobby', links: [], up: null, peer: null, token: Array.from({ length: 4 }, () => rnd(4294967296).toString(36)).join(''), over: false, busy: 0, rk: null, soft: 0 }); this.tm = setInterval(() => this.beat(), 1000); }
  get host() { return this.role === 'host'; }
  me() { return this.seats[this.seat]; }
  /* 仲介役につなぐ */
  async mk(id) {
    let P; try { P = await loadLib(); } catch { throw fail('lib'); } const cfg = { debug: 0, ...NET.broker, ...(window.__net || {}), config: { iceServers: window.__net ? [] : await iceList(), sdpSemantics: 'unified-plan' } };
    return new Promise((ok, no) => { const p = id ? new P(id, cfg) : new P(cfg); let done = 0; const t = setTimeout(() => { if (!done) { done = 1; p.destroy(); no(fail('broker')); } }, 12000); p.on('open', () => { clearTimeout(t); if (done) return; done = 1; ok(p); }); p.on('error', e => { if (!done) { done = 1; clearTimeout(t); p.destroy(); no(fail(e.type === 'unavailable-id' ? 'taken' : 'broker')); } }); p.on('disconnected', () => { if (p.destroyed || this.peer !== p) return; clearTimeout(p._r); p._n = Math.min(6, (p._n || 0) + 1); p._r = setTimeout(() => { if (!p.destroyed && p.disconnected && this.peer === p) try { p.reconnect(); } catch { } }, 1000 * p._n); }); p.on('open', () => { p._n = 0; }); });
  }
  /* ---- 部屋を作る ---- */
  async create(opts) { this.opts = opts; this.rk = Array.from({ length: 3 }, () => rnd(4294967296).toString(36)).join(''); for (let n = 0; n < 8; n++) { const code = String(rnd(1e6)).padStart(6, '0'); try { await this.claim(code, 0); this.seat = 0; this.seats[0] = { ...this.prof, token: this.token, on: true, ready: true, host: true }; this.sync(); return code; } catch (e) { if (e.code !== 'taken') throw e; } } throw fail('broker'); }
  async claim(code, ep) { const p = await this.mk(pid(code, ep)); if (this.over) { p.destroy(); throw fail('lost'); } this.peer?.destroy(); this.peer = p; this.role = 'host'; this.code = code; this.ep = ep; this.links = []; this.up = null; p.on('connection', c => this.accept(c)); }
  accept(c) { const l = new Link(c, { msg: (l, m) => this.hostMsg(l, m), bin: (l, d) => { if (l.seat != null) this.on.bin(d, l.seat); }, close: l => this.gone(l) }); c.on('open', () => { l.ready(); setTimeout(() => { if (l.seat == null) l.kill(); }, 8000); }); }
  hostMsg(l, m) {
    if (m.t === 'hi') { if (l.seat != null) return; const no = w => { l.send({ t: 'no', w }); setTimeout(() => l.kill(), 600); }; if (m.v !== PROTO) { no('ver'); return; } let s = this.seats.findIndex(q => q && q.token === m.token); if (s < 0 && m.rk && m.rk === this.rk && Number.isInteger(m.seat) && this.seats[m.seat]?.token === '?') s = m.seat; /* 引き継いだ部屋では、部屋の合い札と席番号で本人とみなす */ const back = s >= 0; if (s < 0) { if (this.phase !== 'lobby') { no('busy'); return; } s = this.seats.findIndex(q => !q); if (s < 0) { no('full'); return; } }
      if (this.links[s] && this.links[s] !== l) { const o = this.links[s]; o.seat = null; o.kill(); } l.seat = s; this.links[s] = l; this.seats[s] = { ...clean(m.prof), token: String(m.token).slice(0, 64), team: back ? this.seats[s].team : this.seats.filter((q, i) => q && i !== s && !q.team).length > this.seats.filter((q, i) => q && i !== s && q.team).length ? 1 : 0, on: true, ready: back ? this.seats[s].ready : false }; l.send({ t: 'welcome', seat: s, ep: this.ep, code: this.code, phase: this.phase, rk: this.rk }); this.sync(); this.on.seat(s, back ? 'back' : 'join'); return; }
    const s = l.seat, q = this.seats[s]; if (s == null || !q) return; if (m.t === 'prof') { if (this.phase === 'lobby') { Object.assign(q, clean(m.prof)); this.sync(); } } else if (m.t === 'ready') { q.ready = !!m.v; this.sync(); } else if (m.t === 'team') { if (this.phase === 'lobby') { q.team = m.v ? 1 : 0; this.sync(); } } else if (m.t === 'leave') { l.seat = null; this.links[s] = null; l.kill(); this.drop(s); } else this.on.msg(m, s);
  }
  gone(l) { const s = l.seat; if (s == null || this.links[s] !== l) return; this.links[s] = null; const q = this.seats[s]; if (!q) return; q.on = false; q.offAt = now(); this.sync(); this.on.seat(s, 'off'); }
  drop(s) { if (!this.seats[s]) return; this.on.seat(s, 'leave'); this.seats[s] = null; this.sync(); }
  kick(s) { if (!this.host || s === this.seat) return; const l = this.links[s]; if (l) { l.send({ t: 'no', w: 'kick' }); l.seat = null; this.links[s] = null; setTimeout(() => l.kill(), 500); } this.drop(s); }
  pub() { return this.seats.map((s, i) => s && { name: s.name, char: s.char, veh: s.veh, paint: s.paint, kit: s.kit, assist: s.assist, lv: s.lv, fc: s.fc, em: s.em, po: s.po, team: s.team || 0, on: s.on, ready: s.ready, host: i === this.seat, ms: i === this.seat ? 0 : Math.round(this.links[i]?.rtt ?? -1) }); }
  sync() { if (!this.host) return; for (const l of this.links) l?.send({ t: 'room', seats: this.pub(), opts: this.opts, phase: this.phase, ep: this.ep }); this.on.room(); }
  setPhase(p) { this.phase = p; if (p === 'lobby') this.seats.forEach((s, i) => { if (s && i !== this.seat && !s.on && now() - (s.offAt || 0) > 2e4) this.seats[i] = null; }); this.sync(); }
  all(m) { const s = JSON.stringify(m); for (const l of this.links) l?.send(s); }
  to(s, m) { this.links[s]?.send(m); }

  /* ---- 部屋に入る ---- */
  async join(code, ep = null) { this.code = code; const L = ep == null ? [0, 1, 2, 3] : [ep, ep + 1, ep + 2]; let err = fail('none'); for (const e of L) { try { await this.dial(code, e); return; } catch (x) { err = x; if (x.code !== 'none') throw x; } } throw err; }
  async dial(code, ep, ms = 14000) {
    const p = this.peer && !this.peer.destroyed && !this.peer.disconnected && this.role !== 'host' ? this.peer : await this.mk(); if (this.over) { p.destroy(); throw fail('lost'); } if (this.peer !== p) { this.peer?.destroy(); this.peer = p; } this.role ||= 'guest';
    return new Promise((ok, no) => { let done = 0; const c = p.connect(pid(code, ep), { reliable: true, serialization: 'raw' }), end = e => { if (done) return; done = 1; clearTimeout(t); p.off('error', er); if (e) { l.o.close = null; l.kill(); no(e); } else ok(); }, er = e => { if (e.type === 'peer-unavailable') end(fail('none')); else if (e.type !== 'webrtc') end(fail('broker')); }, t = setTimeout(() => end(fail('nat')), ms); p.on('error', er);
      const l = new Link(c, { msg: (l, m) => { if (m.t === 'welcome') { this.role = 'guest'; this.up = l; this.seat = m.seat; this.ep = m.ep; this.code = m.code; this.phase = m.phase; this.rk = m.rk; l.o.close = l => this.cut(l); end(); this.keep(); } else if (m.t === 'no') { if (!done) end(fail(m.w)); else this.finish(m.w); } else this.guestMsg(m); }, bin: (l, d) => this.on.bin(d, null), close: () => end(fail('nat')) }); c.on('open', () => { l.ready(); l.send({ t: 'hi', v: PROTO, token: this.token, rk: this.rk, seat: this.seat, prof: this.prof }); });
    });
  }
  guestMsg(m) { if (m.t === 'room') { this.seats = Array.from({ length: MAXP }, (_, i) => m.seats[i] || null); this.opts = m.opts; this.phase = m.phase; this.ep = m.ep; this.on.room(); } else if (m.t === 'bye') { this.hostLeft = true; const l = this.up; this.up = null; if (l) { l.o.close = null; l.kill(); } if (this.phase === 'lobby') this.finish('closed'); else this.seek(); } else this.on.msg(m, null); }
  cut(l) { if (this.up !== l) return; this.up = null; this.seek(); }
  /* ホストとつながらないとき：同じ部屋へつなぎ直し、だめなら順番に引き継ぐ */
  async seek() {
    if (this.over || this.busy || this.host) return; this.busy = 1; const t0 = now(), ep = this.ep; this.on.wait('reconnect');
    if (!this.hostLeft) while (now() - t0 < (this.phase === 'lobby' ? 25000 : 7000) && !this.over) { try { await this.dial(this.code, ep, 6000); this.busy = 0; this.on.guest(); return; } catch (e) { if (['full', 'busy', 'kick', 'ver'].includes(e.code)) { this.finish('lost'); return; } if (e.code === 'none' && now() - t0 > 2500) break; await sleep(900); } }
    this.hostLeft = false; if (this.over) return; if (this.phase === 'lobby') { this.finish('lost'); return; }
    const L = this.seats.map((s, i) => s && !s.host && (s.on || i === this.seat) ? i : -1).filter(i => i >= 0), r = Math.max(0, L.indexOf(this.seat)); this.on.wait('handover');
    for (let e = 1; e <= 4 && !this.over; e++) { const id = ep + e; if (r <= e - 1) { try { await this.takeover(id); this.busy = 0; return; } catch (x) { if (x.code !== 'taken') { await sleep(1500); } } } const t1 = now(); while (now() - t1 < 11000 && !this.over) { try { await this.dial(this.code, id, 6000); this.busy = 0; this.on.guest(); return; } catch (x) { if (['full', 'busy', 'ver'].includes(x.code)) { this.finish('lost'); return; } await sleep(900); } } } this.finish('lost');
  }
  async takeover(ep) { const old = this.seats.findIndex(s => s?.host); await this.claim(this.code, ep); this.seats.forEach((s, i) => { if (!s) return; s.host = i === this.seat; if (i !== this.seat) { s.on = false; s.offAt = now(); s.token = '?'; } }); this.me().token = this.token; this.me().on = true; this.me().ready = true; this.anyBack = true; this.on.host(old); this.sync(); this.keep(); }
  /* しばらく止まっていた元ホストが、引き継がれた部屋へ戻る */
  async demote() { if (!this.host || this.busy || this.over) return false; this.busy = 1; const ep = this.ep, tries = [1, 2, 3]; const old = this.peer; for (const e of tries) { try { const p = await this.mk(); this.peer = p; this.role = 'guest'; await this.dial(this.code, ep + e, 6000); old?.destroy(); this.busy = 0; this.links = []; this.on.guest(); return true; } catch { } } this.peer?.destroy(); this.peer = old; this.role = 'host'; this.busy = 0; return false; }
  /* 1秒ごと：生きているかの確認と、往復時間の測定 */
  beat() { if (this.over) return; if (this.host) { let ch = 0; this.links.forEach((l, s) => { if (!l) return; l.ping(); const q = this.seats[s], off = now() - l.seen > (this.phase === 'race' ? 3000 : 3e4); if (q && q.on === off) { q.on = !off; q.offAt = now(); ch = 1; this.on.seat(s, off ? 'off' : 'wake'); } }); if (this.phase === 'lobby') this.seats.forEach((s, i) => { if (s && i !== this.seat && !s.on && now() - s.offAt > 25000) { this.seats[i] = null; ch = 1; } }); this.bt = (this.bt || 0) + 1; if (ch || this.phase === 'lobby' && this.bt % 3 === 0) this.sync(); } else if (this.up) { this.up.ping(); const q = now() - this.up.seen; if (q > (this.phase === 'race' ? 5000 : 4e4)) { const l = this.up; this.up = null; l.o.close = null; l.kill(); this.seek(); } } if (this.code && !this.over) this.keep(); }
  send(m) { this.up?.send(m); }
  setProf(p) { this.prof = clean(p); if (this.host) { Object.assign(this.me(), this.prof); this.sync(); } else this.send({ t: 'prof', prof: this.prof }); }
  team(v) { if (this.host) { this.me().team = v; this.sync(); } else this.send({ t: 'team', v }); }
  ready(v) { if (!this.host) this.send({ t: 'ready', v }); }
  /* 読み込み直しても同じ席へ戻れるように、部屋と合い札だけを控える */
  keep() { try { localStorage.setItem('kazami.net', JSON.stringify({ code: this.code, ep: this.ep, token: this.token, rk: this.rk, seat: this.seat, at: Date.now(), host: this.host })); } catch { } }
  static saved() { try { const j = JSON.parse(localStorage.getItem('kazami.net')); return j && /^\d{6}$/.test(j.code) && Date.now() - j.at < 12e4 ? j : null; } catch { return null; } }
  static forget() { try { localStorage.removeItem('kazami.net'); } catch { } }
  finish(why) { if (this.over) return; this.close(); this.on.end(why); }
  close(stay) { if (this.over) return; this.over = true; clearInterval(this.tm); if (this.host) this.all({ t: 'bye' }); else this.send({ t: 'leave' }); if (!stay) Room.forget(); const p = this.peer; setTimeout(() => { for (const l of this.links) if (l) { l.o.close = null; l.kill(); } if (this.up) { this.up.o.close = null; this.up.kill(); } p?.destroy(); }, stay ? 0 : 350); }
}
