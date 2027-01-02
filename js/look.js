// 見た目の選択：名前の横のエンブレム、勝利ポーズ、キャラクターの顔の絵
import * as THREE from 'three';
import { CHARS, charById } from './data.js';
import { headMesh } from './models.js';
import { U } from './engine.js';

const w = p => Math.max(p.wins || 0, p.t?.win || 0), c = (k, n) => p => (p.cup?.m?.[k] || 0) >= n;
/* 24×24 の塗り絵。f=手に入る条件 */
export const EMB = [
  { id: 'wind', name: '風', col: '#7fe6d2', how: '最初から使えます', f: () => true, d: 'M2 9h11a3.500 3.500 0 1 0-3.500-3.500h2.300A1.300 1.300 0 1 1 13 6.800H2zM2 13.600h15a2.700 2.700 0 1 1-2.700 2.700H12a5 5 0 1 0 5-5H2zM2 16.500h7.500v2.200H2z' },
  { id: 'leaf', name: '若葉', col: '#8be06a', how: '最初から使えます', f: () => true, d: 'M3 4c8 0 9.500 5 9 9.500C12.500 8 15.500 4 21.500 4c.5 8-3 12-8.300 12.300V21h-2.400v-4.700C5.500 16 2.500 12 3 4z' },
  { id: 'paw', name: '足あと', col: '#ffb98a', how: '10レース走る', f: p => Math.max(p.races || 0, p.t?.race || 0) >= 10, d: 'M12 11.500c3 0 6 3.300 6 6 0 3.500-3.500 2.300-6 2.300s-6 1.200-6-2.300c0-2.700 3-6 6-6zM5 8.300a2 2.700 0 1 0 .1 0zM9.500 3.500a2 2.800 0 1 0 .1 0zM14.500 3.500a2 2.800 0 1 0 .1 0zM19 8.300a2 2.700 0 1 0 .1 0z' },
  { id: 'star', name: '星', col: '#ffd62a', how: '10勝する', f: p => w(p) >= 10, d: 'M12 2l3 6.600 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z' },
  { id: 'moon', name: '月', col: '#c8b8ff', how: 'レベル10になる', f: p => Math.floor(Math.sqrt((p.xp || 0) / 70)) + 1 >= 10, d: 'M14.500 2.500A10 10 0 1 0 21.500 16 8.500 8.500 0 0 1 14.500 2.500z' },
  { id: 'bolt', name: '稲妻', col: '#ffe86a', how: 'ストームで3勝する', f: p => (p.t?.stormwin || 0) >= 3, d: 'M14 1.500 4 13.500h6.500L8.500 22.500 20 9.500h-7z' },
  { id: 'flame', name: '炎', col: '#ff8a3a', how: 'ドリフトを300回決める', f: p => (p.t?.drift || 0) >= 300, d: 'M12.500 1.500c1 4.500 6.500 6.500 6.500 13a7 7 0 0 1-14 0c0-3.500 2-5 3-7.500 1 1 1.500 2 1.800 3.200 2-2 3-5 2.700-8.700z' },
  { id: 'snow', name: '雪', col: '#bfeaff', how: 'オーロラとフローズンで1勝ずつ', f: p => !!(p.cw?.aurora && p.cw?.frozen), d: 'M11 2h2v5l3-2 1.100 1.600L13 9.400v1l.9-.5.300-4.800 2 .1-.1 3.300 4.300-2.500 1 1.700-4.300 2.500 2.800 1.700-1.100 1.600L14.900 11.600l-.9.400.9.500 3.900-2 1.100 1.600-2.800 1.700 4.300 2.500-1 1.700-4.300-2.500.1 3.300-2 .1-.3-4.800-.9-.5v1l4.100 2.800L16 19l-3-2v5h-2v-5l-3 2-1.100-1.600L11 14.600v-1l-.9.500-.3 4.800-2-.1.1-3.300-4.300 2.500-1-1.700 4.300-2.500-2.800-1.700 1.100-1.600 3.900 2 .9-.5-.9-.4-3.900 1.900-1.100-1.600 2.800-1.700-4.300-2.500 1-1.700 4.300 2.500-.1-3.300 2-.1.300 4.800.9.500v-1L6.900 6.600 8 5l3 2z' },
  { id: 'crown', name: '冠', col: '#ffcf3a', how: '50勝する', f: p => w(p) >= 50, d: 'M2.500 6.500l5 4L12 3.500l4.500 7 5-4L19.500 17h-15zM4.500 18.500h15v2.300h-15z' },
  ...[['rk3', 'ゴールド', '#ffd62a', 1000], ['rk5', 'ダイヤ', '#8fc4ff', 1800], ['rk6', 'マスター', '#ff9ae0', 2300]].map(([id, name, col, n]) => ({ id, name, col, how: `ランク戦で${name}に届く`, f: p => (p.rank?.peak || 0) >= n, d: 'M12 1.500l9 3.200v6.800c0 5.500-3.800 9.300-9 11-5.200-1.700-9-5.500-9-11V4.700zM12 6.200l-1.800 3.700-4 .5 3 2.800-.8 4L12 15.300l3.600 1.900-.8-4 3-2.800-4-.5z' })),
  { id: 'cup3', name: '大会の銅', col: '#e0935a', how: '週の大会で3位になる', f: p => c(3, 1)(p) || c(2, 1)(p) || c(1, 1)(p), d: 'M6 2.500h12v2h3c0 4-1.500 6.500-4.500 7-1 1.500-2 2.300-3.300 2.700V17H16v3.500H8V17h2.800v-2.800C9.500 13.800 8.500 13 7.500 11.500 4.500 11 3 8.500 3 4.500h3zM5 6.500c.2 1.300.7 2.200 1.500 2.600C6.200 8.300 6 7.500 6 6.500zM19 6.500h-1c0 1-.2 1.800-.5 2.600.8-.4 1.300-1.300 1.500-2.600z' },
  { id: 'cup2', name: '大会の銀', col: '#dfe6ee', how: '週の大会で2位以内に入る', f: p => c(2, 1)(p) || c(1, 1)(p) },
  { id: 'cup1', name: '大会の金', col: '#ffd62a', how: '週の大会で優勝する', f: c(1, 1) }
]; for (const e of EMB) e.d ||= EMB.find(q => q.id === 'cup3').d;
export const embOf = id => EMB.find(e => e.id === id) || null;
export function embEl(id, size = 20) { const e = embOf(id); if (!e) return null; const s = document.createElement('span'); s.className = 'emb'; s.style.width = s.style.height = size + 'px'; s.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" role="img" aria-label="${e.name}"><path d="${e.d}" fill="${e.col}" fill-rule="evenodd"/></svg>`; return s; }

/* 勝利ポーズ。own=そのキャラ本来の喜び方 */
export const POSE = [['own', 'キャラ本来'], ['fox', '片手を上げて跳ねる'], ['tanuki', '腹つづみ'], ['cat', '腕組みと手招き'], ['bear', '両手を大きく振る'], ['frog', '大ジャンプ'], ['penguin', 'ぱたぱた'], ['rabbit', '跳んでひとまわり'], ['panda', '座ってゆらゆら'], ['shiba', '大回転'], ['otter', '拍手で踊る'], ['koala', '大きく伸びる'], ['tiger', '力こぶ']];

/* キャラの顔を3Dのモデルから描いて、絵にしておく */
const faces = {}; let env = null; export const setFaceEnv = e => { env = e; };
export function faceUrl(R, id) {
  const ch = charById(id), k = ch.id.replace(/2$/, ''); if (faces[k] !== undefined) return faces[k]; if (!R) return ''; try { const n = 128, rt = new THREE.WebGLRenderTarget(n, n, { samples: 4 }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 20); sc.add(new THREE.HemisphereLight(0xffffff, 0x9aa4b8, 2.6)); const l = new THREE.DirectionalLight(0xfff2dd, 3.2); l.position.set(2.5, 3, 4); sc.add(l); if (env) sc.environment = env;
    const m = headMesh(charById(k)); m.rotation.y = -.35; sc.add(m); const big = { rabbit: [.24, 4.2], fox: [.12, 3.5], shiba: [.12, 3.5], cat: [.1, 3.4] }[k] || [.05, 3.1]; cam.position.set(0, big[0] + .1, big[1]); cam.lookAt(0, big[0], 0); const f = U.uFog.value.x, a = R.getClearAlpha(), cc = R.getClearColor(new THREE.Color()), old = R.getRenderTarget(); U.uFog.value.x = 0; R.setClearColor(0, 0); R.setRenderTarget(rt); R.clear(); R.render(sc, cam); const px = new Uint8Array(n * n * 4); R.readRenderTargetPixels(rt, 0, 0, n, n, px); R.setRenderTarget(old); R.setClearColor(cc, a); U.uFog.value.x = f;
    const o = document.createElement('canvas'); o.width = o.height = n; const x = o.getContext('2d'), im = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = (j * n + i) * 4, q = ((n - 1 - j) * n + i) * 4, al = px[q + 3] / 255 || 1; for (let z = 0; z < 3; z++) im.data[p + z] = 255 * Math.pow(Math.min(1, px[q + z] / 255 / al), 1 / 2.2); im.data[p + 3] = px[q + 3]; } x.putImageData(im, 0, 0); m.geometry.dispose(); rt.dispose(); return faces[k] = o.toDataURL('image/png'); } catch { return faces[k] = ''; }
}
