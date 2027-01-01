// スタートとゴールの演出：コースごとに色と動きが違う
import * as THREE from 'three';
import { TAU } from './util.js';
/* p=紙吹雪の色 k=吹き出すもの c=光の色（1より大きいと光る） */
const P = { coast: { k: 'spray', c: [1.1, 1.5, 1.7], p: [0x4ac0ff, 0xffffff, 0xffd62a] }, maple: { k: 'leaf', c: [1.9, .6, .15], p: [0xd8401a, 0xf08a1a, 0xf0c02a] }, neon: { k: 'beam', c: [3.6, .6, 2.6], p: [0xff3ab0, 0x2ae0ff, 0xffe23a] }, aurora: { k: 'snow', c: [1, 2.6, 2], p: [0x8affd0, 0xffffff, 0xb48aff] }, city: { k: 'work', c: [3.4, 1.2, 3], p: [0xff5ab4, 0x5ad0ff, 0xffe86a] }, sky: { k: 'cloud', c: [1.3, 1.4, 1.5], p: [0xffffff, 0x8fd0ff, 0xffe08a] }, sakura: { k: 'leaf', c: [1.8, .9, 1.1], p: [0xffb3c8, 0xffffff, 0xff8aa8] }, frozen: { k: 'snow', c: [1.4, 2, 2.6], p: [0xffffff, 0xa6dcff, 0x6ab4ff] }, volcano: { k: 'fire', c: [5, 1.9, .4], p: [0xff6a1a, 0xffc23a, 0x3a2a26] }, aqua: { k: 'bubble', c: [.9, 2.2, 2.6], p: [0x5fe0e0, 0xffffff, 0xffb46a] }, sunset: { k: 'work', c: [3.6, 1.6, .7], p: [0xff8a5a, 0xffd06a, 0xff5a8a] }, clock: { k: 'steam', c: [1, .95, .85], p: [0xd0a050, 0xf4e6c8, 0x8a5a2a] }, space: { k: 'beam', c: [1.4, 2.2, 4], p: [0x9cc0ff, 0xffffff, 0xffc86a] }, dream: { k: 'work', c: [2.8, 1.4, 3.8], p: [0xff8ad0, 0x8ad0ff, 0xfff08a] }, arena: { k: 'fire', c: [4, 2.2, .6], p: [0xffc23a, 0xff5a3a, 0xffffff] } };
export class Party {
  constructor(scene, tr, fx, look, calm) { this.s = scene; this.fx = fx; this.calm = calm; this.d = P[look] || P.coast; const hw = tr.def.hw; this.at = [-1, 1].map(s => { const p = tr.main.point(3, s * (hw + .9)); const c = tr.main.point(3, 0), dx = c.x - p.x, dz = c.z - p.z, l = Math.hypot(dx, dz) || 1; return [p.x, p.y + .5, p.z, p.yaw, dx / l, dz / l]; }); this.t = this.g = 0; this.L = []; }
  go() { if (!this.calm) this.t = 1.9; }
  /* 紙吹雪。力は順位が良いほど大きい */
  goal(win, k) {
    if (this.calm) return; if (!this.m) { const g = this.geo = new THREE.PlaneGeometry(.24, .16), t = this.mt = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), m = this.m = new THREE.InstancedMesh(g, t, 220); m.frustumCulled = false; const C = new THREE.Color(); for (let i = 0; i < 220; i++) m.setColorAt(i, C.set(this.d.p[i % 3])); this.s.add(m); this.O = new THREE.Object3D(); }
    const n = win ? 220 : 110, fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), V = Math.max(0, k.v) * .9; /* 走り抜けた車の前の両わきから吹き上げる */ this.L = Array.from({ length: n }, (_, i) => { const s = i % 2 ? 1 : -1, o = 7 + Math.random() * 10, w = 4.5 + Math.random() * 2, v = 3 + Math.random() * 8; return { x: k.x + fx * o + fz * s * w, y: k.y + .3, z: k.z + fz * o - fx * s * w, vx: fx * V - fz * s * v, vy: 8 + Math.random() * 9, vz: fz * V + fx * s * v, a: Math.random() * 7, w: 4 + Math.random() * 7, l: 5 + Math.random() * 2 }; }); this.m.count = 220; this.m.visible = true; this.g = 1;
  }
  update(dt, t) {
    const F = this.fx, r = Math.random, c = this.d.c, k = this.d.k; if (this.t > 0) { this.t -= dt; for (const [x, y, z, a, ix, iz] of this.at) { const N = (n, f) => { for (let q = Math.floor(n * dt * 60 + r()); q > 0; q--) f(); }, j = () => (r() - .5) * .8;
      if (k === 'spray' || k === 'snow' || k === 'bubble') N(5, () => F.emit(x + j(), y, z + j(), ix * (1 + r() * 7), 8 + r() * 8, iz * (1 + r() * 7), 1.5, k === 'spray' ? .2 : .3, k === 'spray' ? .08 : .2, c, .95, k === 'bubble' ? 0 : .7, k === 'bubble' ? -3 : -13, .4));
      else if (k === 'leaf') N(4, () => F.emit(x + j(), y + 1, z + j(), ix * (2 + r() * 8), 6 + r() * 8, iz * (2 + r() * 8), 2.2, .26, .2, c, 1, .5, -6, 1));
      else if (k === 'fire') N(5, () => F.emit(x + j(), y, z + j(), 0, 8 + r() * 9, 0, .7, .75, .12, c, .9, .3, 3, .8));
      else if (k === 'cloud' || k === 'steam') N(3, () => F.emit(x, y, z, ix * (2 + r() * 5), 3 + r() * 7, iz * (2 + r() * 5), 1.6, .7, 2.6, c, .6, 1, 0, 1.2));
      else if (k === 'beam') N(9, () => { const h = r() * 15, q = r() < .5; F.emit(x + ix * h * (q ? .5 : .15), y + h, z + iz * h * (q ? .5 : .15), 0, 2, 0, .3, .2, .04, q ? c : [.5, 2.6, 3.6], 1, 0, 0, 0); });
      else if (k === 'work') N(.1, () => { const o = 38 + r() * 34, w = r() * 12 - 9; F.burst(x + Math.sin(a) * o + ix * w, y + 13 + r() * 9, z + Math.cos(a) * o + iz * w, 60, 15, r() < .5 ? c : [1, 2.6, 3.4], 0, 1.3, .38); }); } }
    if (this.g) { let live = 0; const O = this.O; for (let i = 0; i < 220; i++) { const p = this.L[i]; if (p && p.l > 0) { live++; p.l -= dt; const q = Math.exp(-1.5 * dt); p.vx *= q; p.vz *= q; p.vy = Math.max(-2.2, p.vy - 13 * dt); p.x += p.vx * dt + Math.sin(t * 2 + p.a) * .8 * dt; p.y += p.vy * dt; p.z += p.vz * dt; O.position.set(p.x, p.y, p.z); O.rotation.set(t * p.w + p.a, p.a, t * p.w * .6); O.scale.setScalar(Math.min(1, p.l)); } else O.scale.setScalar(.0001); O.updateMatrix(); this.m.setMatrixAt(i, O.matrix); } this.m.instanceMatrix.needsUpdate = true; if (!live) { this.g = 0; this.m.visible = false; } }
  }
  dispose() { if (this.m) { this.s.remove(this.m); this.m.dispose(); this.geo.dispose(); this.mt.dispose(); } }
}
