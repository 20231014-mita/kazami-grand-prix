// ゴーストを短い文字にして送り合う。道のりと横位置だけを差分で詰めるので、1周回分でも1000字ほどに収まる
import { COURSES } from './tracks.js';
import { ALL, VEHICLES } from './data.js';
import { clamp, wrapPi, mod } from './util.js';
const HZ = 3, A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', TAG = 'KZG1.';
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 3) { const n = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0); s += A64[n >> 18 & 63] + A64[n >> 12 & 63] + (i + 1 < b.length ? A64[n >> 6 & 63] : '') + (i + 2 < b.length ? A64[n & 63] : ''); } return s; };
const un64 = s => { const o = []; for (let i = 0; i < s.length; i += 4) { const v = [0, 1, 2, 3].map(k => A64.indexOf(s[i + k] ?? 'A')); if (v.some(x => x < 0)) return null; const n = v[0] << 18 | v[1] << 12 | v[2] << 6 | v[3]; o.push(n >> 16 & 255); if (i + 2 < s.length) o.push(n >> 8 & 255); if (i + 3 < s.length) o.push(n & 255); } return o; };
const sum = b => b.reduce((a, v) => (a * 31 + v) % 65521, 7);
/* path=本道の線、g=[[x,y,z,yaw]…] を hz で記録したもの */
export function encode(path, r) {
  const B = [], put = v => { let n = v < 0 ? -v * 2 - 1 : v * 2; do { B.push(n & 127 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); }, nm = [...new TextEncoder().encode((r.name || '').slice(0, 10))].slice(0, 30), ms = Math.round(r.t * 1000), o = {}; B.push(COURSES.findIndex(c => c.id === r.course), (r.rev ? 1 : 0) | (r.mir ? 2 : 0) | r.cls << 2, Math.max(0, ALL.findIndex(c => c.id === r.c)), Math.max(0, VEHICLES.findIndex(v => v.id === r.v)), ms & 255, ms >> 8 & 255, ms >> 16 & 255, nm.length, ...nm);
  const N = path.N, n = Math.floor((r.g.length - 1) / r.hz * HZ) + 1; put(n); let pi = 0, pd = 0, pl = 0; for (let q = 0; q < n; q++) { const f = q / HZ * r.hz, i = Math.min(r.g.length - 2, Math.floor(f)), u = f - i, a = r.g[i], b = r.g[i + 1], x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u; path.locate(x, z, null, 0, o); const I = Math.round(o.i * 10), L = Math.round(o.lat * 8); let d = q ? I - pi : I; if (q) { const M = N * 10; d = mod(d + M / 2, M) - M / 2; d = Math.round(d); } put(d - pd); put(L - pl); pi = I; pd = q ? d : 0; pl = L; }
  const c = sum(B); B.push(c & 255, c >> 8 & 255); return TAG + b64(B);
}
export function decode(t) {
  const m = String(t).replace(/\s+/g, '').match(/KZG1\.([A-Za-z0-9_-]+)/); if (!m) return { e: 'ゴーストの文字が見つかりません。「KZG1.」から最後まで貼り付けてください。' }; const B = un64(m[1]); if (!B || B.length < 14) return { e: '文字が途中で切れているようです。' }; const c = B.at(-2) | B.at(-1) << 8, D = B.slice(0, -2); if (sum(D) !== c) return { e: '文字が途中で切れているか、変わっています。もう一度コピーしてください。' };
  let p = 0; const get = () => { let n = 0, k = 1, v; do { v = D[p++]; if (v === undefined) throw 0; n += (v & 127) * k; k *= 128; } while (v & 128); return n % 2 ? -(n + 1) / 2 : n / 2; };
  try { const C = COURSES[D[0]], f = D[1], ch = ALL[D[2]], v = VEHICLES[D[3]], t = (D[4] | D[5] << 8 | D[6] << 16) / 1000, l = D[7]; if (!C || !ch || !v || l > 30) throw 0; const name = new TextDecoder().decode(new Uint8Array(D.slice(8, 8 + l))).replace(/[\u0000-\u001f<>&"]/g, '').slice(0, 10); p = 8 + l; const n = get(); if (n < 5 || n > 3000) throw 0; const P = []; let i = 0, d = 0, L = 0; for (let q = 0; q < n; q++) { if (!q) { i = get(); L = get(); } else { d += get(); i += d; L += get(); } P.push([i / 10, L / 8]); } return { course: C.id, rev: !!(f & 1), mir: !!(f & 2), cls: Math.min(4, f >> 2 & 7), c: ch.id, v: v.id, t, name: name || '名前なし', P, code: m[0] }; } catch { return { e: 'この版では読めないゴーストです。' }; }
}
/* 走らせるための位置の列へ戻す（12Hz に補間） */
export function rebuild(tr, d) {
  const N = tr.N, o = {}, K = d.P.map(([i, l]) => { const f = mod(i, N), p = tr.main.point(f, l), q = { i: f }; tr.surface(p.x, p.z, q, o); return [p.x, o.y ?? p.y, p.z]; }), S = 4, G = []; for (let q = 0; q < K.length - 1; q++) { const a = K[Math.max(0, q - 1)], b = K[q], c = K[q + 1], e = K[Math.min(K.length - 1, q + 2)]; for (let s = 0; s < S; s++) { const t = s / S, t2 = t * t, t3 = t2 * t; G.push([0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t3))); } } let y = 0; for (let q = 0; q < G.length; q++) { const a = G[q], b = G[Math.min(G.length - 1, q + 1)], dx = b[0] - a[0], dz = b[2] - a[2]; if (dx * dx + dz * dz > .02) y = Math.atan2(dx, dz); a.push(y); } return { hz: HZ * S, g: G };
}
