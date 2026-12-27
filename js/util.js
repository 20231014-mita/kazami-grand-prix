// 共通の数学・乱数・ノイズ
export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapPi = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const mod = (a, n) => ((a % n) + n) % n;

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = n => Math.floor(f() * n);
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}

export function makeNoise(seed) {
  const r = rng(seed), p = new Uint8Array(512), g = new Float32Array(512);
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = r.int(i + 1);[a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  for (let i = 0; i < 256; i++) { const t = r() * TAU; g[i * 2] = Math.cos(t); g[i * 2 + 1] = Math.sin(t); }
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const d = (h, a, b) => g[h * 2] * a + g[h * 2 + 1] * b;
    const A = p[X] + Y, B = p[X + 1] + Y;
    return 1.5 * lerp(lerp(d(p[A], xf, yf), d(p[B], xf - 1, yf), u), lerp(d(p[A + 1], xf, yf - 1), d(p[B + 1], xf - 1, yf - 1), u), v);
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * n2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= .5; } return s; };
  const ridge = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(n2(x, y)); s += a * v * v; x = x * 2.07 + 5.3; y = y * 2.07 + 11.9; a *= .5; } return s; };
  return { n2, fbm, ridge };
}
export const fmtTime = t => { if (!isFinite(t)) return '--:--.---'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(3).padStart(6, '0'); };
