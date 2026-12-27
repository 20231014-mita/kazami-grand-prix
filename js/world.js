// コースの3D世界：地形・道・水・植物・建物
import * as THREE from 'three';
import { clamp, lerp, smooth, sat, mod, rng, TAU } from './util.js';
import { U, patch, Builder, M4, uber } from './engine.js';
import { makeSky } from './sky.js';
import { THEMES } from './themes.js';
import { SHOULDER } from './tracks.js';
import { decorate } from './props.js';

const V = a => new THREE.Vector3(...a), C = a => new THREE.Color(...a);
export const G = {}; // 読み込んだテクスチャ
export async function loadTextures(aniso, onP) {
  const L = new THREE.ImageBitmapLoader ? new THREE.TextureLoader() : null, names = ['asphalt_c', 'asphalt_n', 'grass_c', 'grass_n', 'rock_c', 'rock_n', 'dirt_c', 'dirt_n', 'conc_c', 'conc_n', 'wood_c', 'wood_n', 'snow_n', 'water_n', 'bark_c', 'bark_n', 'fur_n', 'leaves', 'tuft']; let n = 0;
  await Promise.all(names.map(async k => { const t = await L.loadAsync('tex/' + k + '.webp'); t.wrapS = t.wrapT = (k === 'leaves' || k === 'tuft') ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = aniso; if (k.endsWith('_c') || k === 'leaves' || k === 'tuft') t.colorSpace = THREE.SRGBColorSpace; G[k] = t; onP(++n / names.length); }));
  const w = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); w.colorSpace = THREE.SRGBColorSpace; w.needsUpdate = true; G.snow_c = w;
}

/* 静的な物を区画ごとにまとめる */
export class Statics {
  constructor() { this.m = new Map(); }
  at(x, z) { const k = Math.floor(x / 150) + ',' + Math.floor(z / 150); let b = this.m.get(k); if (!b) this.m.set(k, b = new Builder()); return b; }
  /* コースに沿って断面を押し出す。prof: [[lat,y],...] */
  sweep(tr, i0, i1, prof, o = {}) {
    const m = o.path || tr.main, step = o.step || 1; if (i1 < i0) i1 += tr.N;
    for (let s = i0; s < i1; s += 24) {
      const e = Math.min(i1, s + 24), P0 = m.point(s, prof[0][0]), b = this.at(P0.x, P0.z); const c = new THREE.Color(), col = o.color ?? 0x888888;
      for (let q = 0; q < prof.length - 1; q++) {
        const A = prof[q], B = prof[q + 1], dl = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dl, dy) || 1, nl = -dy / L, ny = dl / L, sg = o.flip ? -1 : 1; let base = b.p.length / 3, cnt = 0;
        for (let i = s; i <= e; i += step) {
          for (const Q of [A, B]) { const p = m.point(i, Q[0]); b.p.push(p.x, (o.level ? m.get(m.y, i) : p.y) + Q[1], p.z); const nx = m.get(m.nx, i), nz = m.get(m.nz, i); b.n.push(nx * nl * sg, ny * sg, nz * nl * sg); c.set(typeof col === 'function' ? col(i, q) : col); b.c.push(c.r, c.g, c.b); b.a.push(o.rough ?? .7, o.metal ?? 0, typeof o.emit === 'function' ? o.emit(i, q) : (o.emit ?? 0), 0); }
          cnt++;
        }
        for (let i = 0; i < cnt - 1; i++) { const a = base + i * 2; if (o.flip) b.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else b.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
    }
  }
}

export class World {
  constructor(renderer, tr, q) {
    this.r = renderer; this.tr = tr; this.q = q; this.th = THEMES[tr.def.id]; this.scene = new THREE.Scene(); this.up = []; this.lod = []; this.disp = []; this.R = rng(tr.def.seed * 77); this.id = tr.def.id;
    this.S = new Statics(); this.lights = []; this.occ = [];
  }
  *build() {
    const { th, tr, scene } = this; const sd = V(th.sun).normalize(); this.sunDir = sd;
    U.uSunDir.value.copy(sd); U.uSunCol.value.copy(C(th.sunCol)).multiplyScalar(th.sunI); U.uFogCol.value.copy(C(th.fogCol)); U.uFogSun.value.copy(C(th.fogSun)); U.uFog.value.set(...th.fog);
    this.sky = makeSky(this.r, { ...th.sky, sunDir: sd }, this.q.sky); scene.background = this.sky.bg; scene.environment = this.sky.env; scene.environmentIntensity = th.envI;
    const sun = this.sun = new THREE.DirectionalLight(C(th.sunCol), th.sunI); sun.castShadow = this.q.shadow > 0; if (sun.castShadow) { sun.shadow.mapSize.set(this.q.shadow, this.q.shadow); const s = sun.shadow.camera, e = this.shE = 46; s.left = -e; s.right = e; s.top = e; s.bottom = -e; s.near = 1; s.far = 330; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.radius = 2; } scene.add(sun, sun.target);
    yield '地形をつくっています'; this.shadowField(); this.terrain();
    yield '道を舗装しています'; this.road();
    yield '建物を建てています'; decorate(this);
    yield '木を植えています'; this.plants(); this.wallsMesh();
    this.finishStatics(); this.groundMap(); if (th.water != null) this.water(); this.far(); this.ambience();
    if (this.tr.storm) this.prepStorm(); yield '光を整えています';
  }
  shadowField() { // 低い太陽で山が落とす影
    const { tr, sunDir: s } = this, Gd = tr.G, o = this.sh = new Float32Array(Gd * Gd), hl = Math.hypot(s.x, s.z), dx = s.x / hl, dz = s.z / hl, tan = s.y / hl;
    for (let j = 0; j < Gd; j++) for (let i = 0; i < Gd; i++) { const x = tr.ox + i * 4, z = tr.oz + j * 4, y = tr.h[j * Gd + i] + .6; let v = 1; for (let d = 8; d < 260; d *= 1.22) { const t = tr.terrain(x + dx * d, z + dz * d) - (y + d * tan); if (t > 0) v = Math.min(v, sat(1 - t / (d * .06))); if (v <= 0) break; } o[j * Gd + i] = v; }
  }
  shAt(x, z) { const { tr } = this, Gd = tr.G, fx = clamp((x - tr.ox) / 4, 0, Gd - 1.01), fz = clamp((z - tr.oz) / 4, 0, Gd - 1.01), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, g = j * Gd + i, h = this.sh; return lerp(lerp(h[g], h[g + 1], u), lerp(h[g + Gd], h[g + Gd + 1], u), v); }
  groundMat() {
    const g = this.th.ground, T = k => ({ value: G[k] || G.snow_c }), nm = k => ({ value: G[k + '_n'] });
    return patch(new THREE.MeshStandardMaterial({ roughness: 1 }), {
      key: 'ground' + this.id, gl: true,
      uniforms: { aC: T(g.A + '_c'), aN: nm(g.A), bC: T(g.B + '_c'), bN: nm(g.B), cC: T(g.C + '_c'), cN: nm(g.C), tA: { value: C(g.tA) }, tC: { value: C(g.tC) } },
      vpars: 'attribute vec2 aG;varying vec2 vG;varying vec3 vNw;', vert: 'vG=aG;vNw=normal;',
      fpars: `varying vec2 vG;varying vec3 vNw;uniform sampler2D aC,aN,bC,bN,cC,cN;uniform vec3 tA,tC;vec3 gN;float gR;`,
      map: `{vec3 N=normalize(vNw);vec2 u=vWp.xz;float far=smoothstep(30.,140.,distance(vWp,cameraPosition));float mac=vn(u*.021)*.6+vn(u*.09)*.4;
vec3 a=texture2D(aC,u*.21).rgb;a=mix(a,texture2D(aC,u*.047).rgb,mix(.35,.75,far));a*=tA*mix(.70,1.28,mac);vec3 an=texture2D(aN,u*.21).xyz;
${g.leaves ? 'float lf=smoothstep(.42,.70,vn(u*.13)+.25*vn(u*.9)-.12);a=mix(a,mix(vec3(.36,.10,.025),vec3(.42,.22,.04),vn(u*1.7))*mix(.5,1.15,vn(u*6.)),lf*.8);' : ''}
vec3 c=texture2D(cC,u*.19).rgb*tC*mix(.8,1.12,mac);vec3 cn=texture2D(cN,u*.19).xyz;
vec3 w=abs(N);w=pow(w,vec3(4.));w/=w.x+w.y+w.z;vec3 q=vWp*.075;vec3 b=texture2D(bC,q.zy*vec2(1,1.2)).rgb*w.x+texture2D(bC,q.xy*vec2(1,1.2)).rgb*w.z+texture2D(bC,q.xz).rgb*w.y;vec3 b2=texture2D(bC,q.zy*.23).rgb*w.x+texture2D(bC,q.xy*.23).rgb*w.z+texture2D(bC,q.xz*.23).rgb*w.y;b=mix(b,b2,.5)*1.05*mix(.75,1.1,mac);vec3 bn=texture2D(bN,q.zy).xyz*w.x+texture2D(bN,q.xy).xyz*w.z+texture2D(bN,q.xz).xyz*w.y;
float sl=1.-N.y;float kb=smoothstep(.20,.34,sl+(b.r-.3)*.22+(mac-.5)*.12);float kc=smoothstep(2.6,.2,vG.x+(vn(u*.8)-.5)*3.2)*.9;${g.beach ? `kc=max(kc,smoothstep(${g.beach.toFixed(1)}+1.4,${g.beach.toFixed(1)}-.4,vWp.y+(mac-.5)*2.));` : ''}
${this.id === 'aurora' ? 'kb=smoothstep(.34,.52,sl+(b.r-.3)*.3+(mac-.5)*.15);kc*=.5;' : ''}${this.id === 'neon' ? 'kb=0.;kc=smoothstep(.45,.55,vn(u*.02));' : ''}
vec3 col=mix(a,c,kc);vec3 nn=mix(an,cn,kc);col=mix(col,b,kb);nn=mix(nn,bn,kb);gR=nn.z;
${g.beach ? 'float wet=smoothstep(1.1,.15,vWp.y)*(1.-kb);col*=mix(1.,.45,wet);gR=mix(gR,.25,wet);' : ''}
${g.ice ? `float ic=smoothstep(${(g.ice).toFixed(1)},${(g.ice - .35).toFixed(1)},vWp.y+(vn(u*.25)-.5)*.5);float cr=smoothstep(.03,.0,abs(vn(u*.16+vn(u*.4))-.5))+.6*smoothstep(.03,.0,abs(vn(u*.45+9.)-.5));vec3 icol=mix(vec3(.02,.09,.14),vec3(.10,.26,.34),vn(u*.05))+cr*.22;col=mix(col,icol,ic);gR=mix(gR,.10+.25*vn(u*.7)*vn(u*.13),ic);nn.xy=mix(nn.xy,vec2(.5),ic*.85);` : ''}
diffuseColor.rgb*=col;vec2 dn=(nn.xy-.5)*2.*mix(1.,.45,far);gN=normalize(N+vec3(dn.x,0.,dn.y)*(1.-w.y*0.)*.9);}`,
      rough: 'float roughnessFactor=clamp(gR,.05,1.);', norm: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
      lights: '{float oc=gmap(vWp.xz).a;float nr=smoothstep(34.,44.,distance(vWp.xz,uShC.xz));reflectedLight.directDiffuse*=vG.y*(1.-oc*nr*.9);reflectedLight.directSpecular*=vG.y*(1.-oc*nr);reflectedLight.indirectDiffuse*=1.-oc*.42;}'
    });
  }
  mesh(g, m, o = {}) { const x = new THREE.Mesh(g, m); x.castShadow = !!o.cast; x.receiveShadow = o.recv !== false; if (o.layer) x.layers.enable(o.layer); this.scene.add(x); return x; }
  terrain() {
    const { tr } = this, Gd = tr.G, T = 32, mat = this.gmat = this.groundMat(), h = (i, j) => tr.h[clamp(j, 0, Gd - 1) * Gd + clamp(i, 0, Gd - 1)];
    for (let cj = 0; cj < Gd - 1; cj += T) for (let ci = 0; ci < Gd - 1; ci += T) {
      const g = new THREE.BufferGeometry(), S = T + 1, p = new Float32Array(S * S * 3), n = new Float32Array(S * S * 3), a = new Float32Array(S * S * 2), id = new Uint16Array(T * T * 6); let q = 0;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const I = ci + i, J = cj + j, k = j * S + i; p[k * 3] = tr.ox + I * 4; p[k * 3 + 1] = h(I, J); p[k * 3 + 2] = tr.oz + J * 4; const nx = h(I - 1, J) - h(I + 1, J), nz = h(I, J - 1) - h(I, J + 1), l = Math.hypot(nx, 8, nz); n[k * 3] = nx / l; n[k * 3 + 1] = 8 / l; n[k * 3 + 2] = nz / l; a[k * 2] = tr.roadDist[Math.min(J, Gd - 1) * Gd + Math.min(I, Gd - 1)]; a[k * 2 + 1] = this.sh[Math.min(J, Gd - 1) * Gd + Math.min(I, Gd - 1)]; }
      for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const k = j * S + i; id.set([k, k + S, k + 1, k + 1, k + S, k + S + 1], q); q += 6; }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('aG', new THREE.BufferAttribute(a, 2)); g.setIndex(new THREE.BufferAttribute(id, 1)); this.mesh(g, mat);
    }
    const f = new Float32Array(Gd * Gd); f.set(tr.h); const ht = new Uint16Array(Gd * Gd); for (let i = 0; i < ht.length; i++) ht[i] = THREE.DataUtils.toHalfFloat(f[i]);
    this.hTex = new THREE.DataTexture(ht, Gd, Gd, THREE.RedFormat, THREE.HalfFloatType); this.hTex.minFilter = this.hTex.magFilter = THREE.LinearFilter; this.hTex.needsUpdate = true;
  }
  ribbon(path, lats, fn, i0, i1) { // 汎用リボン
    const n = i1 - i0 + 1, w = lats.length, p = [], nn = [], a = [], u = [], id = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) { const r = fn(i0 + i, lats[j], j); p.push(r[0], r[1], r[2]); a.push(r[3], r[4]); u.push(r[5] ?? lats[j], (i0 + i) * path.ds); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < w - 1; j++) { const k = i * w + j; id.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(a, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(id); g.computeVertexNormals();
    const N = g.attributes.normal; let s = 0; for (let i = 0; i < N.count; i++) s += N.getY(i); if (s < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); } return g;
  }
  road() {
    const { tr, th } = this, m = tr.main, hw = tr.def.hw, N = tr.N;
    const mat = this.rmat = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), {
      key: 'road' + this.id, gl: true, uniforms: { rC: { value: G.asphalt_c }, rN: { value: G.asphalt_n }, wC: { value: G.wood_c }, wN: { value: G.wood_n }, sN: { value: G.snow_n }, uHw: { value: hw }, uLen: { value: tr.L }, uRM: { value: this.reflM = new THREE.Matrix4() } },
      vpars: 'attribute vec2 aG;attribute vec3 aK;varying vec2 vG,vRu;varying vec3 vNw,vK,vTg;varying vec4 vR;uniform mat4 uRM;attribute vec2 aT;', vert: 'vG=aG;vK=aK;vNw=normal;vRu=uv;vTg=vec3(aT.x,0.,aT.y);vR=uRM*vec4(position,1.);',
      fpars: 'varying vec2 vG,vRu;varying vec3 vNw,vK,vTg;varying vec4 vR;uniform sampler2D rC,rN,wC,wN,sN,uRefl;uniform float uHw,uLen;vec3 gN;float gR,gPud,gIce;',
      map: `{vec2 u=vRu;float al=abs(u.x);float dst=distance(vWp,cameraPosition);float far=smoothstep(18.,90.,dst);vec3 N=normalize(vNw),T=normalize(vTg),B=vec3(-T.z,0.,T.x);
vec2 q=u*.42;vec3 c=texture2D(rC,q).rgb;c=mix(c,texture2D(rC,u*.071).rgb,mix(.3,.7,far));vec3 n=texture2D(rN,q).xyz;float mac=vn(u*vec2(.35,.05))*.6+vn(u*.6)*.4;c*=mix(.82,1.35,mac)*2.3;gR=n.z;
float rub=exp(-pow((u.x-vK.z-1.)*.9,2.))+exp(-pow((u.x-vK.z+1.)*.9,2.));c*=1.-.30*rub*(.55+.45*vn(u*vec2(2.,.08)));
float pa=vn(floor(u*vec2(.22,.035))+7.);if(pa>.80){vec2 f=fract(u*vec2(.22,.035));float e=min(min(f.x,1.-f.x)/.22,min(f.y,1.-f.y)/.035);c*=mix(.72,.82,smoothstep(0.,.12,e));}
float ck=abs(vn(u*vec2(.5,.33)+vn(u*1.3)*.9)-.5);c*=1.-.45*smoothstep(.018,.0,ck)*step(.55,vn(u*.11))*(1.-far);
float wear=smoothstep(.25,.65,vn(u*3.1)*.5+vn(u*.7)*.5+.18);float aw=fwidth(al)+.01;
float ln=smoothstep(.09+aw,.09,abs(al-(uHw-1.0)));float ce=smoothstep(.08+aw,.08,abs(u.x))*step(fract(u.y/12.),.42);float pt=max(ln,ce*.9)*mix(.35,.95,wear);vec3 pc=vec3(.80,.79,.74);
c=mix(c,pc,pt);gR=mix(gR,.55,pt);
float cb=smoothstep(uHw-.72,uHw-.70,al)*vK.x;float st=step(.5,fract(u.y/3.2));vec3 cc=mix(vec3(.78,.76,.72),${this.id === 'aurora' ? 'vec3(.05,.22,.50)' : this.id === 'neon' ? 'vec3(.85,.50,.03)' : 'vec3(.62,.045,.03)'},st)*mix(.75,1.,wear);c=mix(c,cc,cb);gR=mix(gR,.5,cb);
float sy=min(u.y,uLen-u.y)*sign(uLen*.5-u.y);if(abs(sy)<1.6&&al<uHw-.8){float ch=mod(floor(u.x/.8)+floor((sy+1.6)/.8),2.);c=mix(vec3(.02),vec3(.85),ch)*mix(.8,1.,wear);gR=.45;}
n.xy=(n.xy-.5)*2.*mix(.75,.15,far);
float wd=vK.y>.5&&vK.y<1.5?1.:0.;if(wd>.5){vec2 w=vec2(u.y*.25,u.x*.25).yx;vec3 wc=texture2D(wC,w).rgb,wn=texture2D(wN,w).xyz;c=wc*1.05*mix(.8,1.1,mac);n.xy=(wn.xy-.5)*1.6;gR=wn.z;float e2=smoothstep(.09+aw,.09,abs(al-(uHw-.9)));c=mix(c,vec3(.75,.72,.65),e2*wear*.6);}
gIce=smoothstep(1.5,2.,vK.y);if(gIce>0.){float cr=smoothstep(.022,.0,abs(vn(u*.42+vn(u*.9)*.7)-.5))+.5*smoothstep(.02,.0,abs(vn(u*1.3+4.)-.5));vec3 ic=mix(vec3(.03,.13,.19),vec3(.14,.34,.42),vn(u*vec2(.12,.05)))+cr*.25;ic=mix(ic,vec3(.7,.78,.86),smoothstep(.55,.8,vn(u*vec2(.5,.09)))*.35);ic=mix(ic,vec3(.75,.2,.1),ln*.7);c=mix(c,ic,gIce);gR=mix(gR,.09+.28*vn(u*vec2(1.,.2)),gIce);n.xy*=1.-.8*gIce;}
${th.snow ? 'float sn=smoothstep(.35,.75,smoothstep(uHw-4.5,uHw,al)*.75+vn(u*vec2(.4,.12))*.55+vn(u*2.3)*.18-.12-.35*min(1.,rub))*(1.-gIce*.8)*(1.-cb*.7);vec3 sm=texture2D(sN,u*.3).xyz;c=mix(c,vec3(.74,.80,.89),sn);gR=mix(gR,.62,sn);n.xy=mix(n.xy,(sm.xy-.5)*1.4,sn);' : ''}
${this.id === 'maple' ? 'float lf=smoothstep(uHw-3.2,uHw+.4,al)*smoothstep(.45,.7,vn(u*.5)+.35*vn(u*5.)-.1);c=mix(c,mix(vec3(.40,.09,.02),vec3(.5,.27,.05),vn(u*3.))*mix(.5,1.1,vn(u*11.)),lf*.85);' : ''}
gPud=0.;${th.wet ? 'gPud=smoothstep(.38,.62,vn(u*vec2(.16,.07))*.75+vn(u*.6)*.25);c*=mix(.62,.34,gPud);gR=mix(gR*.52,.035,gPud);n.xy*=mix(.55,.03,gPud);' : ''}
diffuseColor.rgb*=c;gN=normalize(N+B*n.x+T*n.y);}`,
      rough: 'float roughnessFactor=clamp(gR,.035,1.);', norm: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
      lights: '{float oc=gmap(vWp.xz).a*(1.-vK.y*.0);float nr=smoothstep(34.,44.,distance(vWp.xz,uShC.xz));reflectedLight.directDiffuse*=vG.y*(1.-oc*nr*.9);reflectedLight.directSpecular*=vG.y*(1.-oc*nr);reflectedLight.indirectDiffuse*=1.-oc*.4;}',
      end: this.q.refl && th.wet ? '{vec3 vv=normalize(cameraPosition-vWp);float fr=pow(1.-max(dot(vv,gN),0.),4.);vec2 ru=vR.xy/vR.w+gN.xz*mix(.09,.012,gPud);float lv=mix(3.6,.6,gPud);vec3 rf=texture2D(uRefl,ru,lv).rgb;float vis=smoothstep(1.4,.4,abs(vWp.y-3.));outgoingLight+=rf*vis*mix(.10+.40*fr,.24+.75*fr,gPud);}' : null
    });
    const K = i => Math.abs(m.k[mod(i, N)]), curb = new Float32Array(N); for (let i = 0; i < N; i++) { let v = 0; for (let j = -5; j <= 5; j++) v = Math.max(v, K(i + j)); curb[i] = v > 1 / 78 && !(tr.flag[i] & 5) ? 1 : 0; }
    for (const c of tr.cuts) for (const e of [c.from, c.to]) tr.each(e / N - .012, e / N + .014, i => { curb[i] = 0; });
    const lats = []; for (let j = 0; j <= 8; j++) lats.push(lerp(-hw, hw, j / 8));
    const terr = (x, z) => tr.terrain(x, z);
    for (let s = 0; s < N; s += 40) {
      const e = Math.min(N, s + 40), g = this.ribbon(m, lats, (i, l) => { const p = m.point(i, l), k = i % N; return [p.x, p.y, p.z, 0, (tr.flag[k] & 1) ? 1 : this.shAt(p.x, p.z), l]; }, s, e), n = g.attributes.position.count, aK = [], aT = [];
      for (let i = s; i <= e; i++) for (let j = 0; j < lats.length; j++) { const k = i % N; aK.push(curb[k], tr.flag[k] & 4 ? 2 : (tr.flag[k] & 1 && this.id === 'maple' ? 1 : 0), tr.line[k]); aT.push(m.tx[k], m.tz[k]); }
      g.setAttribute('aK', new THREE.Float32BufferAttribute(aK, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 2)); this.mesh(g, mat);
      for (const sd of [-1, 1]) { // 路肩
        const L = [0, .7, 2, SHOULDER * .75, SHOULDER + .4, SHOULDER + 2.4]; let a = null; const flush = b => { if (a != null && b - a >= 1) { const g2 = this.ribbon(m, L, (i, d) => { const l = sd * (hw + d - .06), p = m.point(i, l), b0 = m.point(i, sd * hw), ty = terr(p.x, p.z); let y = lerp(b0.y - .03, ty, sat(d / (SHOULDER + .4))); if (d > SHOULDER) y = ty - (d > SHOULDER + 1 ? .5 : .02); else if (d > 0) y = Math.max(y, Math.min(ty, b0.y) + .02); return [p.x, y, p.z, d, this.shAt(p.x, p.z), l]; }, a, b); this.mesh(g2, this.gmat); } a = null; };
        for (let i = s; i <= e; i++) { const br = tr.flag[i % N] & 1; if (!br && a == null) a = i; if (br) flush(i); } flush(e);
      }
    }
    for (const c of tr.cuts) { const L = [-c.w - 2.2, -c.w - .4, -c.w * .5, 0, c.w * .5, c.w + .4, c.w + 2.2]; const g = this.ribbon(c, L, (i, l) => { const p = c.point(i, l), e = Math.abs(l) > c.w + 1, q = tr._cq || (tr._cq = {}); let y = p.y + .02; m.locate(p.x, p.z, null, 0, q); const near = Math.abs(q.lat) < hw + .3; if (near) y = m.point(q.i, q.lat).y - .25; if (e) y = Math.min(y - .1, terr(p.x, p.z) - .15); return [p.x, y, p.z, 0, this.shAt(p.x, p.z), l]; }, 0, c.M - 1); this.mesh(g, this.gmat); }
    // ジャンプ台と加速板
    const b = new Builder(), pad = [];
    for (const r of tr.ramps) { const n = 8, P = [], I = [], cs = []; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const p = m.point(r.i + r.len * i / n, r.lat + s * r.w); P.push(p.x, p.y + r.h * (i / n) ** 1.25 + .03, p.z, p.x, p.y - .1, p.z); }
      for (let i = 0; i < n; i++) { const k = i * 4; I.push(k, k + 2, k + 4, k + 2, k + 6, k + 4, k + 1, k, k + 5, k, k + 4, k + 5, k + 2, k + 3, k + 6, k + 3, k + 7, k + 6); } const k = n * 4; I.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
      let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals(); const A = m.point(r.i, r.lat); let tri = 0; const cnt = g.attributes.position.count;
      g.computeVertexNormals(); const t0 = b.p.length / 3; b.add(g, null, { color: 0x2b3038, rough: .55, metal: .5 });
      for (let v = 0; v < cnt; v++) { const seg = Math.floor(v / 18), up = v % 18 < 6; if (up && v < n * 18) { const c = new THREE.Color(seg % 2 ? 0xf2a51a : 0x1c1f24); b.c.splice((t0 + v) * 3, 3, c.r, c.g, c.b); if (seg % 2) { b.a[(t0 + v) * 4 + 1] = 0; b.a[(t0 + v) * 4 + 2] = th.night ? .6 : .12; } } } }
    const rm = uber({ key: 'r', side: THREE.DoubleSide }); if (!b.empty) this.mesh(b.build(), rm, { cast: true });
    const pm = patch(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }), { key: 'pad', nofog: true, vpars: 'varying vec2 vQ;', vert: 'vQ=uv;', fpars: 'varying vec2 vQ;', end: 'float v=fract(vQ.y*2.-abs(vQ.x-.5)*1.1-uTime*2.2);float e=smoothstep(0.,.1,vQ.x)*smoothstep(1.,.9,vQ.x)*smoothstep(0.,.05,vQ.y)*smoothstep(1.,.95,vQ.y);outgoingLight=mix(vec3(.02,.25,.5),vec3(.6,2.2,3.4),smoothstep(.45,.6,v)*smoothstep(1.,.8,v))*e;' });
    const PD = [...tr.pads.map(r => ({ ...r, q: m })), ...tr.cuts.map(c => ({ i: c.pad * c.M, lat: 0, w: 2.2, len: .06 * c.M, q: c }))];
    for (const r of PD) { const P = [], Q = [], I = [], n = 6; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const p = r.q.point(r.i + r.len * i / n, r.lat + s * r.w); P.push(p.x, p.y + (r.q === m ? .05 : .09), p.z); Q.push(s * .5 + .5, i / n); if (i < n && s < 0) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); pm.side = THREE.DoubleSide; const x = this.mesh(g, pm, { recv: false }); x.renderOrder = 2; const c = r.q.point(r.i + r.len / 2, r.lat); this.lights.push([c.x, c.z, 6, .1, .45, .8]); }
  }
  wallsMesh() {
    const { tr, S, th } = this, hw = tr.def.hw, N = tr.N, m = tr.main;
    for (const s of [-1, 1]) { const W = s > 0 ? tr.wallR : tr.wallL; let i = 0; while (i < N) {
      const t = W[i]; if (!t) { i++; continue; } let j = i; while (j < N && W[j] === t) j++; const f = s < 0, L = v => s * (hw + v), a = i, b = Math.min(j, N); i = j;
      const sw = (p, o) => S.sweep(tr, a, b, p.map(q => [L(q[0]), q[1]]), { flip: !f, ...o }), posts = (n, fn) => { for (let k = a; k < b; k += n) { const p = m.point(k, L(.62)); fn(S.at(p.x, p.z), p, k); } };
      if (t === 'rail') { sw([[.5, .46], [.44, .52], [.44, .58], [.52, .64], [.44, .70], [.44, .77], [.5, .82], [.56, .78], [.56, .5], [.5, .46]], { color: 0xb9bec4, rough: .34, metal: .85 }); posts(2, (B, p) => B.box(p.x, p.y + .3, p.z, .12, .95, .12, { ry: p.yaw, color: 0x9aa0a6, rough: .45, metal: .8 })); }
      else if (t === 'wood') { for (const y of [.42, .82]) sw([[.45, y - .08], [.42, y + .08], [.6, y + .1], [.62, y - .08], [.45, y - .08]], { color: 0x6e4a30, rough: .85 }); posts(2, (B, p) => B.cyl(p.x, p.y + .45, p.z, .1, .11, 1.25, { color: 0x5b3c27, rough: .9, seg: 8 })); }
      else if (t === 'conc') { sw([[.25, 0], [.30, .12], [.5, .4], [.6, 1.0], [.8, 1.0], [.9, .4], [1.0, -.1]], { color: k => (Math.floor(k / 3) % 2 ? 0x8d8f94 : 0x9d9fa3), rough: .8 }); sw([[.56, .78], [.575, .86]], { color: 0xff5a1f, emit: k => (Math.floor(k / 2) % 2 ? 3.2 : .05), rough: .4 }); }
      else if (t === 'bridge') { sw([[.1, 0], [.1, .22], [.35, .24], [.4, .85], [.62, .85], [.66, -.9]], { color: this.id === 'maple' ? 0xa8281a : 0xb5b0a6, rough: this.id === 'maple' ? .42 : .8 }); sw([[.44, 1.12], [.5, 1.2], [.58, 1.12], [.5, 1.06], [.44, 1.12]], { color: this.id === 'maple' ? 0x1d1a18 : 0xd8dade, rough: .35, metal: .7 }); posts(3, (B, p) => { B.box(p.x, p.y + .95, p.z, .1, .42, .1, { ry: p.yaw, color: this.id === 'maple' ? 0xa8281a : 0xd0d2d6, rough: .4, metal: .3 }); if (this.id === 'maple') B.sph(p.x, p.y + 1.24, p.z, .11, { seg: 8, color: 0xd8a93a, rough: .3, metal: 1 }); }); }
      else if (t === 'ice') { sw([[.1, -.1], [.3, .5], [.65, .95], [1.1, 1.1], [1.7, .95], [2.6, .3], [3.4, -.7]], { color: k => (Math.floor(k * .37) % 3 ? 0xdfe8f2 : 0xcddae8), rough: .7 }); posts(8, (B, p) => { B.cyl(p.x, p.y + 1, p.z, .05, .06, 2, { color: 0xd64123, rough: .5, seg: 8 }); B.box(p.x, p.y + 1.9, p.z, .12, .22, .12, { color: 0xffb15a, emit: 5 }); }); }
      else if (t === 'tire') { sw([[.3, 0], [.3, .85], [.95, .85], [.95, -.2]], { color: k => (Math.floor(k / 2) % 2 ? 0xb3221a : 0xe6e2da), rough: .55 }); }
    } }
    for (const c of tr.cuts) if (c.wall) for (const s of [-1, 1]) { const L = v => s * (c.w + v), a = 9, b = c.M - 10; const sw = (p, o) => S.sweep(tr, a, b, p.map(q => [L(q[0]), q[1]]), { path: c, flip: s > 0, ...o }); sw([[-.05, -.2], [0, 1.5], [.35, 1.5], [.4, -.4]], { color: k => (Math.floor(k / 4) % 2 ? 0x6b3a2c : 0x7a4634), rough: .85 }); sw([[-.02, 1.22], [-.01, 1.34]], { color: 0x18e0ff, emit: 3.4 }); }
  }
  finishStatics() { const mat = uber({ detail: G.conc_c, key: 's' }); this.smat = mat; for (const b of this.S.m.values()) if (!b.empty) this.mesh(b.build(), mat, { cast: true, layer: this.th.wet ? 2 : 0 }); }
  /* 地面の明かり(RGB)と木陰(A) */
  groundMap() {
    const { tr } = this, n = 1024, mk = () => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.globalCompositeOperation = 'lighter'; return x; }, k = n / tr.size, a = mk(), b = mk();
    for (const [x, z, r, R, Gg, B] of this.lights) { const X = (x - tr.ox) * k, Z = (z - tr.oz) * k, q = r * k, g = a.createRadialGradient(X, Z, 0, X, Z, q); const c = f => `rgb(${Math.min(255, R * f * 255) | 0},${Math.min(255, Gg * f * 255) | 0},${Math.min(255, B * f * 255) | 0})`; g.addColorStop(0, c(1)); g.addColorStop(.35, c(.62)); g.addColorStop(.7, c(.2)); g.addColorStop(1, '#000'); a.fillStyle = g; a.fillRect(X - q, Z - q, q * 2, q * 2); }
    const s = this.sunDir, hl = Math.hypot(s.x, s.z), st = Math.min(3.2, hl / s.y);
    for (const [x, z, r, h, d] of this.occ) { const X = (x - tr.ox) * k, Z = (z - tr.oz) * k, L = h * st * k; b.save(); b.translate(X - s.x / hl * L * .55, Z - s.z / hl * L * .55); b.rotate(Math.atan2(s.z, s.x)); b.scale(Math.max(1, (r * k + L * .45) / (r * k)), 1); const g = b.createRadialGradient(0, 0, 0, 0, 0, r * k * 1.25); const v = (d ?? .8) * 230 | 0; g.addColorStop(0, `rgb(${v},${v},${v})`); g.addColorStop(.6, `rgb(${v * .7 | 0},${v * .7 | 0},${v * .7 | 0})`); g.addColorStop(1, '#000'); b.fillStyle = g; b.beginPath(); b.arc(0, 0, r * k * 1.25, 0, 7); b.fill(); b.restore(); }
    const A = a.getImageData(0, 0, n, n).data, B = b.getImageData(0, 0, n, n).data, o = new Uint8Array(n * n * 4); for (let i = 0; i < o.length; i += 4) { o[i] = A[i]; o[i + 1] = A[i + 1]; o[i + 2] = A[i + 2]; o[i + 3] = B[i]; }
    const t = new THREE.DataTexture(o, n, n); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.gm = t; U.uGMap.value = t; U.uGRect.value.set(tr.ox, tr.oz, 1 / tr.size, 1 / tr.size);
  }
  water() {
    const { th, tr } = this, W = th.water, g = new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2);
    const mat = patch(new THREE.MeshStandardMaterial({ roughness: .06, metalness: 0, envMapIntensity: 1.15 }), {
      key: 'water' + this.id, uniforms: { wN: { value: G.water_n }, hT: { value: this.hTex }, deep: { value: C(th.wDeep) }, shal: { value: C(th.wShal) } }, fpars: 'uniform sampler2D wN,hT;uniform vec3 deep,shal;vec3 gN;float gR;',
      map: `{vec2 u=vWp.xz;float ds=distance(vWp,cameraPosition);vec2 hu=(u-uGRect.xy)*uGRect.zw;float ins=step(0.,hu.x)*step(hu.x,1.)*step(0.,hu.y)*step(hu.y,1.);float h=texture2D(hT,hu).r;float dep=mix(14.,${W.toFixed(2)}-h,ins);
vec2 a=texture2D(wN,u*.055+uTime*vec2(.012,.018)).xy+texture2D(wN,u*.13+uTime*vec2(-.026,.014)).xy-1.;vec2 b=texture2D(wN,u*.011+uTime*vec2(.004,-.006)).xy-.5;float fd=1./(1.+ds*.006);vec2 n=(a*.55+b*1.1)*mix(.12,1.,fd)*${this.id === 'coast' ? '.62' : '.4'};gN=normalize(vec3(n.x,1.,n.y));
vec3 c=mix(shal,deep,1.-exp(-max(dep,0.)*.42));float wv=sin(dep*3.4-uTime*1.1+vn(u*.09)*7.);float fo=smoothstep(.95,.0,dep)*.85+smoothstep(.86,1.,wv)*smoothstep(3.6,.4,dep)*.8;fo*=smoothstep(.30,.68,vn(u*1.4+uTime*.18)*.55+vn(u*3.9-uTime*.25)*.45);fo+=smoothstep(.80,.95,vn(u*.05+uTime*.05)*vn(u*.6+uTime*.15)*1.8)*.18*step(4.,dep);c=mix(c,vec3(.82,.85,.86),clamp(fo,0.,.92));diffuseColor.rgb=c;gR=mix(mix(.055,.20,smoothstep(40.,600.,ds)),.7,clamp(fo,0.,1.));}`,
      rough: 'float roughnessFactor=gR;', norm: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);'
    }); const w = this.mesh(g, mat, { recv: false }); w.position.set(tr.ox + tr.size / 2, W, tr.oz + tr.size / 2); this.waterMesh = w;
  }
  far() { // 遠景の山
    const { tr } = this, nat = tr.def.natural(tr.noise), n = 72, S = 4600, c = S / n, cx = tr.ox + tr.size / 2, cz = tr.oz + tr.size / 2, H = tr.size / 2, p = [], a = [], id = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n - .5) * S, z = (j / n - .5) * S, r = Math.max(Math.abs(x), Math.abs(z)); let y = nat(cx + x, cz + z); if (this.id === 'neon') y = z > 0 ? -6 : 2; else if (this.id === 'coast' && z > 100) { y = -8 + 90 * sat(tr.noise.ridge(x * .0016 + 4, z * .0016, 4) - .52) * smooth(900, 1700, z); } if (r < H + c) y -= 5; p.push(cx + x, y, cz + z); a.push(50, 1); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x0 = (i / n - .5) * S, z0 = (j / n - .5) * S; if (x0 > -H + 10 && x0 + c < H - 10 && z0 > -H + 10 && z0 + c < H - 10) continue; const k = j * (n + 1) + i; id.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(a, 2)); g.setIndex(id); g.computeVertexNormals(); this.mesh(g, this.gmat, { recv: false });
  }
  /* ---- 植物 ---- */
  leafMat(tintAttr = true, tuft = false, two = true) {
    const m = new THREE.MeshStandardMaterial({ map: tuft ? G.tuft : G.leaves, alphaTest: tuft ? .35 : .42, side: THREE.DoubleSide, roughness: .72 });
    return patch(m, { key: 'leaf' + tuft + this.id, gl: '2.5', vpars: 'attribute float aL;varying float vL;varying vec3 vLn;', vert: `vL=aL;vLn=normalize((modelMatrix*instanceMatrix*vec4(normal,0.)).xyz);{vec3 iw=vec3(instanceMatrix[3]);float ph=uTime*1.4+iw.x*.13+iw.z*.17;float am=${tuft ? 'aL*.10' : 'position.y*.006+aL*.03'};transformed.x+=sin(ph+position.y*.5)*am;transformed.z+=cos(ph*.8+position.x)*am;{vec2 wl=(vec3(uWind.x,0.,uWind.y)*mat3(instanceMatrix)).xz;float sc=length(instanceMatrix[0].xyz);transformed.xz+=wl/(sc*sc)*uWind.z*${tuft ? 'aL*.30' : '(position.y*position.y*.0042+aL*.10)'}*(1.+.35*sin(uTime*2.3+iw.x*.2+iw.z*.15));}${tuft ? '' : 'transformed+=normal*sin(uTime*3.1+position.x*2.+position.z*3.+iw.x)*.035;'}}`, fpars: 'varying float vL;varying vec3 vLn;',
      color: tuft ? 'diffuseColor.rgb*=mix(.55,1.1,vL);' : 'diffuseColor.rgb*=mix(.42,1.08,vL);diffuseColor.a*=1.+.35*smoothstep(20.,120.,distance(vWp,cameraPosition));' + (this.th.snow ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.85,.94),smoothstep(.62,1.02,vLn.y*.72+vL*.38));' : ''),
      norm: 'if(!gl_FrontFacing)normal=-normal;{vec3 q=normalize((viewMatrix*vec4(vLn,0.)).xyz);normal=normalize(mix(normal,q,.96));}',
      lights: `{float oc=gmap(vWp.xz).a;float tr_=pow(max(dot(normalize(vWp-cameraPosition),uSunDir),0.),2.);reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*(.03+${tuft ? '.03' : '.13'}*tr_)*mix(.4,1.,vL);reflectedLight.indirectDiffuse*=mix(.55,1.,vL);}` });
  }
  treeGeo(type, seed) {
    const R = rng(seed), P = [], N = [], UV = [], L = [], I = [], bk = new Builder(); const v = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion();
    const quad = (c, right, up, w, h, cell, nrm, l, bend = 0) => { const b = P.length / 3, u0 = (cell % 2) * .5 + .004, v1 = 1 - Math.floor(cell / 2) * .5 - .004, seg = bend ? 4 : 1; for (let j = 0; j <= seg; j++) for (const s of [-.5, .5]) { const t = j / seg; v.copy(c).addScaledVector(right, s * w).addScaledVector(up, -t * h); if (bend) v.y -= bend * t * t; P.push(v.x, v.y, v.z); N.push(nrm.x, nrm.y, nrm.z); UV.push(u0 + (s + .5) * .492, v1 - t * .492); L.push(l); } for (let j = 0; j < seg; j++) { const k = b + j * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } };
    let H = 8, rad = 3;
    if (type === 'broad' || type === 'maple') {
      H = type === 'maple' ? 7.6 : 9; rad = type === 'maple' ? 4 : 4.2; const lean = [R.range(-.5, .5), R.range(-.5, .5)], T = [[0, -.6, 0], [lean[0] * .3, H * .25, lean[1] * .3], [lean[0], H * .5, lean[1]], [lean[0] * 1.3, H * .82, lean[1] * 1.3]]; bk.tube(T, .20, { n: 7, seg: 7, color: 0xffffff }); bk.cyl(0, .1, 0, .2, .36, 1.6, { seg: 7 });
      const blobs = [], nb = 9; for (let i = 0; i < nb; i++) { const a = i / nb * TAU + R.range(-.3, .3), rr = i < 3 ? rad * .28 : rad * R.range(.45, .72), y = H * (i < 3 ? R.range(.78, .92) : R.range(.46, .76)); blobs.push([lean[0] + Math.cos(a) * rr, y, lean[1] + Math.sin(a) * rr, R.range(1.3, 2.0)]); bk.tube([[lean[0] * .6, H * .36, lean[1] * .6], [lean[0] + Math.cos(a) * rr * .5, y - .7, lean[1] + Math.sin(a) * rr * .5], [lean[0] + Math.cos(a) * rr, y, lean[1] + Math.sin(a) * rr]], .075, { n: 4, seg: 5 }); }
      const cc = new THREE.Vector3(lean[0], H * .58, lean[1]), n = 104; for (let i = 0; i < n; i++) { const B = blobs[i % nb], a = R() * TAU, u = R.range(-1, 1), r = Math.cbrt(R()) * B[3], s = Math.sqrt(1 - u * u), c = new THREE.Vector3(B[0] + Math.cos(a) * s * r * 1.15, B[1] + u * r * .72, B[2] + Math.sin(a) * s * r * 1.15), nr = c.clone().sub(cc); const d = nr.length() / rad; nr.y += 1.1; nr.normalize(); e.set(R.range(-1.1, 1.1), R() * TAU, R() * TAU); q.setFromEuler(e); const sz = R.range(1.9, 2.8), rt = new THREE.Vector3(1, 0, 0).applyQuaternion(q), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q); c.addScaledVector(up, sz / 2); quad(c, rt, up, sz, sz, type === 'maple' ? 0 : 1, nr, sat(.25 + d * .55 + (c.y - H * .55) * .10)); }
    } else if (type === 'conif') {
      H = 11; rad = 2.9; bk.cyl(0, H * .46, 0, .05, .26, H * .98, { seg: 7 }); const lv = 15; for (let k = 0; k < lv; k++) { const t = k / (lv - 1), y = lerp(1.5, H * .96, t), len = lerp(3.5, .75, Math.pow(t, .85)), n = Math.round(lerp(9, 5, t)); for (let i = 0; i < n; i++) { const a = i / n * TAU + k * 1.3 + R.range(-.2, .2), dr = lerp(.42, .12, t) + R.range(-.1, .1), o = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), up = new THREE.Vector3(-o.x * Math.cos(dr), Math.sin(dr), -o.z * Math.cos(dr)), rt = new THREE.Vector3(-o.z, 0, o.x), nr = new THREE.Vector3(o.x * .55, .85, o.z * .55).normalize(); quad(new THREE.Vector3(0, y, 0), rt, up, len * .95, len, 2, nr, lerp(.35, 1, t) * R.range(.85, 1.1), len * .10); } }
    } else if (type === 'palm') {
      H = 8.5; rad = 3; const lx = R.range(.6, 1.7); const pts = [[0, -.5, 0], [lx * .15, H * .33, 0], [lx * .5, H * .7, 0], [lx, H, 0]]; bk.tube(pts, .17, { n: 12, seg: 8 }); bk.cyl(.02, .2, 0, .19, .33, 1.4, { seg: 8 }); for (let i = 0; i < 6; i++) bk.sph(lx + Math.cos(i) * .3, H - .25, Math.sin(i) * .3, .17, { seg: 7 });
      for (let i = 0; i < 17; i++) { const a = i * 2.4, el = i < 6 ? R.range(.7, 1.0) : i < 12 ? R.range(.15, .5) : R.range(-.45, -.1), o = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), rt = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), len = R.range(3.3, 4.1), nr = new THREE.Vector3(o.x * .5, 1, o.z * .5).normalize(); quad(new THREE.Vector3(lx, H, 0), rt, o.clone().negate(), len * .62, len, 3, nr, i < 12 ? .95 : .6, len * .52); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('aL', new THREE.Float32BufferAttribute(L, 1)); g.setIndex(I); return { leaf: g, bark: bk.build(), H, rad };
  }
  impostor(T, tint) { // 木を1枚絵に焼く
    const w = 256, rt = new THREE.WebGLRenderTarget(w, w, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace }); const sc = new THREE.Scene(), S = T.H * 1.16, cam = new THREE.OrthographicCamera(-S / 2, S / 2, S, 0, -30, 30);
    const lm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: G.leaves }, t: { value: tint } }, vertexShader: 'attribute float aL;varying float l;varying vec2 u;varying float ny;void main(){l=aL;u=uv;ny=normal.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D map;uniform vec3 t;varying float l,ny;varying vec2 u;void main(){vec4 c=texture2D(map,u);if(c.a<.4)discard;c.rgb*=t*mix(.42,1.08,l);${this.th.snow ? 'c.rgb=mix(c.rgb,vec3(.78,.85,.94),smoothstep(.62,1.02,ny*.72+l*.38));' : ''}gl_FragColor=vec4(sqrt(c.rgb),1.);}` }), bm = new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(sqrt(vec3(.09,.065,.05)),1.);}' });
    sc.add(new THREE.Mesh(T.leaf, lm), new THREE.Mesh(T.bark, bm)); const r = this.r, cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(); const avg = tint.clone().multiplyScalar(.72); r.setClearColor(new THREE.Color(Math.sqrt(avg.r), Math.sqrt(avg.g), Math.sqrt(avg.b)), 0); r.setRenderTarget(rt); r.clear(); r.render(sc, cam); r.setRenderTarget(null); r.setClearColor(cc, ca); this.disp.push(rt); return { tex: rt.texture, S };
  }
  plants() {
    const { tr, R, q, id, th } = this, sc = this.scene, n = tr.noise; const near = (x, z) => { let d = 1e9; const m = tr.main; for (let i = 0; i < m.M; i += 3) { const a = x - m.x[i], b = z - m.z[i]; d = Math.min(d, a * a + b * b); } return Math.sqrt(d) - tr.def.hw; }; this.near = near;
    const sp = []; // [type, seed, tint範囲]
    if (id === 'coast') sp.push({ t: 'palm', s: 1, n: 150, tint: [[.30, .42, .10], [.42, .46, .13]] }, { t: 'palm', s: 9, n: 110, tint: [[.30, .42, .10], [.42, .46, .13]] }, { t: 'broad', s: 3, n: 560, tint: [[.13, .24, .055], [.28, .34, .08]] });
    if (id === 'maple') sp.push({ t: 'maple', s: 2, n: 620, tint: [[.62, .055, .02], [.85, .30, .03]] }, { t: 'maple', s: 7, n: 420, tint: [[.80, .22, .02], [.90, .56, .07]] }, { t: 'conif', s: 5, n: 380, tint: [[.07, .14, .055], [.13, .22, .08]] });
    if (id === 'aurora') sp.push({ t: 'conif', s: 5, n: 620, tint: [[.05, .10, .06], [.09, .16, .10]] }, { t: 'conif', s: 11, n: 460, tint: [[.05, .10, .06], [.09, .16, .10]] });
    if (id === 'neon') sp.push({ t: 'broad', s: 3, n: 60, tint: [[.10, .20, .06], [.16, .26, .08]] });
    const barkM = this.barkM = patch(new THREE.MeshStandardMaterial({ map: null, roughness: .95, color: id === 'coast' ? 0x9a8468 : 0x6d5644 }), { key: 'bark', gl: '2.5', vpars: '', fpars: 'uniform sampler2D bC;', uniforms: { bC: { value: G.bark_c } }, map: '{vec2 u=vec2(atan(vWp.x*3.,vWp.z*3.)+vWp.x+vWp.z,vWp.y*.35);diffuseColor.rgb*=texture2D(bC,u).rgb*2.6;}' });
    const lm = this.leafMat(), bnd = tr.bounds, cells = new Map(), CS = 72;
    for (const s of sp) {
      s.g = this.treeGeo(s.t, s.s); const mid = C(s.tint[0]).lerp(C(s.tint[1]), .5); s.im = this.impostor(s.g, new THREE.Color(1, 1, 1).lerp(mid, 1)); s.mid = mid; let made = 0, tries = 0;
      while (made < s.n && tries++ < s.n * 30) {
        const x = R.range(bnd.x0 - 130, bnd.x1 + 130), z = R.range(bnd.z0 - 130, bnd.z1 + 130), y = tr.terrain(x, z); let d = tr.distRoad(x, z); if (d < 200) d = Math.min(d, near(x, z)); if (d < (s.t === 'palm' ? 6.5 : 8) || (this.blocked && this.blocked(x, z, 3))) continue; if (d > 60 && R() < .55) continue;
        const sl = Math.abs(tr.terrain(x + 3, z) - y) + Math.abs(tr.terrain(x, z + 3) - y); if (sl > 4.2) continue; const wl = th.water ?? -99; if (y < wl + 1) continue;
        if (s.t === 'palm' && (y > 12 || y < 1.2)) continue; if (id === 'coast' && s.t === 'broad' && (y < 7 || n.n2(x * .02, z * .02) < -.15)) continue; if (id === 'aurora' && (y < 6.6 || n.n2(x * .016, z * .016) < -.12)) continue; if (id === 'maple' && s.t === 'conif' && n.n2(x * .02 + 5, z * .02) < .02 && y < 45) continue; if (id === 'neon' && (d > 14 || z > 185)) continue;
        const k = Math.floor(x / CS) + ',' + Math.floor(z / CS); let c = cells.get(k); if (!c) cells.set(k, c = []); const sca = R.range(.72, 1.35); c.push({ s, x, y: y - .15, z, r: R() * TAU, sc: sca, t: R() }); made++; if (d < 46) tr.addCollider(x, z, .42 * sca); this.occ.push([x, z, s.g.rad * sca * .95, s.g.H * sca * .8, .8]);
      }
    }
    const mt = new THREE.Matrix4(), cl = new THREE.Color(), ig = this.crossGeo();
    for (const L of cells.values()) for (const s of sp) {
      const A = L.filter(o => o.s === s); if (!A.length) continue; const hi = new THREE.InstancedMesh(s.g.leaf, lm, A.length), bk = new THREE.InstancedMesh(s.g.bark, barkM, A.length); if (!s.imat) { s.imat = this.impMat(s.im.tex); } const lo = new THREE.InstancedMesh(ig, s.imat, A.length); let cx = 0, cz = 0;
      A.forEach((o, i) => { mt.copy(M4(o.x, o.y, o.z, 0, o.r, 0, o.sc)); hi.setMatrixAt(i, mt); bk.setMatrixAt(i, mt); cl.setRGB(...s.tint[0]).lerp(C(s.tint[1]), o.t); hi.setColorAt(i, cl); lo.setMatrixAt(i, M4(o.x, o.y, o.z, 0, o.r, 0, o.sc * s.im.S)); lo.setColorAt(i, new THREE.Color(cl.r / s.mid.r, cl.g / s.mid.g, cl.b / s.mid.b)); cx += o.x; cz += o.z; });
      for (const x of [hi, bk, lo]) { x.computeBoundingSphere(); sc.add(x); } hi.castShadow = bk.castShadow = true; hi.receiveShadow = true; bk.receiveShadow = true; this.lod.push({ x: cx / A.length, z: cz / A.length, hi: [hi, bk], lo: [lo], d: q.treeD });
    }
    if (q.grass && id !== 'neon') this.tufts(); if (id !== 'neon') this.rocks();
  }
  crossGeo() { const P = [], N = [], UV = [], I = []; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, c = Math.cos(a) * .5, s = Math.sin(a) * .5, b = P.length / 3; P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); for (let i = 0; i < 4; i++) N.push(0, .8, .6); UV.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); return g; }
  impMat(tex) { return patch(new THREE.MeshStandardMaterial({ map: tex, alphaTest: .36, side: THREE.DoubleSide, roughness: .8 }), { key: 'imp', gl: '2.5', color: 'diffuseColor.rgb=(diffuseColor.rgb/max(vColor.rgb,vec3(1e-3)));diffuseColor.rgb*=diffuseColor.rgb;diffuseColor.rgb*=vColor.rgb;', norm: 'normal=normalize((viewMatrix*vec4(normalize(vec3(vWp.x*.0,0.,0.)+normalize(vec3(cameraPosition.x-vWp.x,0.,cameraPosition.z-vWp.z))*.5+vec3(0.,.8,0.)),0.)).xyz);', lights: '{float tr_=pow(max(dot(normalize(vWp-cameraPosition),uSunDir),0.),2.);reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*(.03+.11*tr_);}' }); }
  tufts() {
    const { tr, R, id, th } = this, m = tr.main, P = [], N = [], UV = [], L = [], I = []; const sus = id === 'maple';
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + .2, c = Math.cos(a) * .5, s = Math.sin(a) * .5, b = P.length / 3; P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); for (let i = 0; i < 4; i++) N.push(0, 1, 0); UV.push(.01, .01, .49, .01, .49, .98, .01, .98); L.push(0, 0, 1, 1); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const mk = off => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV.map((u, i) => i % 2 ? u : u + off), 2)); g.setAttribute('aL', new THREE.Float32BufferAttribute(L, 1)); g.setIndex(I); return g; }, G0 = mk(0), G1 = mk(.5), mat = this.leafMat(true, true), cells = new Map();
    const cnt = Math.round(tr.N * this.q.grass); for (let k = 0; k < cnt; k++) { const i = R() * tr.N, s = R() < .5 ? -1 : 1, d = tr.def.hw + 1.4 + Math.pow(R(), 1.6) * 20, p = m.point(i, s * d); if (tr.flag[i | 0] & 1) continue; if ((s > 0 ? tr.wallR : tr.wallL)[i | 0] === 'ice' && d < tr.def.hw + 4) continue; if (tr.distRoad(p.x, p.z) < .3 && this.near(p.x, p.z) < 1.2) continue; if (this.blocked && this.blocked(p.x, p.z, .5)) continue; const lat = d - tr.def.hw, ty = tr.terrain(p.x, p.z), y = lerp(p.y, ty, sat((lat - .3) / SHOULDER)); if (y < (th.water ?? -99) + 2.2) continue; if (th.snow && y < 6.6) continue; const t2 = R() < (sus ? .22 : .05); if (th.snow && R() < .55) continue; const c = Math.floor(p.x / 48) + ',' + Math.floor(p.z / 48); let a = cells.get(c); if (!a) cells.set(c, a = [[], []]); a[t2 ? 1 : 0].push([p.x, y - .06, p.z, R() * TAU, t2 ? R.range(1.1, 1.9) : R.range(.45, 1.0), R()]); }
    const cl = new THREE.Color(); for (const c of cells.values()) c.forEach((A, k) => { if (!A.length) return; const x = new THREE.InstancedMesh(k ? G1 : G0, mat, A.length); let X = 0, Z = 0; A.forEach((o, i) => { x.setMatrixAt(i, M4(o[0], o[1], o[2], 0, o[3], 0, o[4] * 1.15, o[4], o[4] * 1.15)); if (th.snow) cl.setRGB(.55, .50, .40); else if (id === 'maple') cl.setRGB(lerp(.32, .55, o[5]), lerp(.34, .36, o[5]), .09); else cl.setRGB(lerp(.24, .42, o[5]), lerp(.36, .40, o[5]), .10); if (k) cl.setRGB(.62, .52, .34); x.setColorAt(i, cl); X += o[0]; Z += o[2]; }); x.receiveShadow = true; x.computeBoundingSphere(); this.scene.add(x); this.lod.push({ x: X / A.length, z: Z / A.length, hi: [x], lo: [], d: k ? 130 : 78 }); });
  }
  rocks() {
    const { tr, R, th } = this, n = tr.noise, gs = [1, 2].map(s => { const g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = 1 + .32 * n.n2(v.x * 1.3 + s * 9, v.y * 1.3 + v.z) + .16 * n.n2(v.z * 3 + s, v.x * 3 + v.y * 2); v.multiplyScalar(k); v.y *= .72; const t = .5; v.y = v.y > .45 ? .45 + (v.y - .45) * t : v.y; P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; });
    const mat = patch(new THREE.MeshStandardMaterial({ roughness: .9 }), { key: 'rock' + !!th.snow, gl: '2.5', uniforms: { bC: { value: G.rock_c }, bN: { value: G.rock_n } }, vpars: 'varying vec3 vNw;', vert: 'vNw=normalize((instanceMatrix*vec4(normal,0.)).xyz);', fpars: 'uniform sampler2D bC,bN;varying vec3 vNw;vec3 gN;', map: `{vec3 w=abs(normalize(vNw));w=pow(w,vec3(4.));w/=w.x+w.y+w.z;vec3 q=vWp*.32;vec3 c=texture2D(bC,q.zy).rgb*w.x+texture2D(bC,q.xz).rgb*w.y+texture2D(bC,q.xy).rgb*w.z;vec3 n=texture2D(bN,q.zy).xyz*w.x+texture2D(bN,q.xz).xyz*w.y+texture2D(bN,q.xy).xyz*w.z;gN=normalize(vNw+vec3(n.x-.5,0.,n.y-.5)*1.6);${th.snow ? 'c=mix(c,vec3(.78,.85,.94),smoothstep(.45,.7,vNw.y));' : 'c=mix(c,c*vec3(.7,.9,.45),smoothstep(.5,.9,vNw.y)*.5);'}diffuseColor.rgb*=c;}`, norm: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);' });
    const L = [[], []], b = tr.bounds; let t = 0; while (L[0].length + L[1].length < 260 && t++ < 9000) { const x = R.range(b.x0 - 60, b.x1 + 60), z = R.range(b.z0 - 60, b.z1 + 60); let d = tr.distRoad(x, z); if (d < 100) d = Math.min(d, this.near(x, z)); const s = R() < .8 ? R.range(.4, 1.5) : R.range(1.5, 4); if (d < 6 + s * 1.4 || (this.blocked && this.blocked(x, z, s + 1))) continue; const y = tr.terrain(x, z); if (this.id === 'coast' && y > 4 && R() < .6) continue; L[R.int(2)].push([x, y - s * .12, z, s]); if (d < 46) tr.addCollider(x, z, s * .9); this.occ.push([x, z, s, s * .5, .5]); }
    L.forEach((A, k) => { const x = new THREE.InstancedMesh(gs[k], mat, A.length); A.forEach((o, i) => x.setMatrixAt(i, M4(o[0], o[1], o[2], R.range(-.3, .3), R() * TAU, R.range(-.3, .3), o[3] * R.range(.8, 1.3), o[3], o[3] * R.range(.8, 1.3)))); x.castShadow = x.receiveShadow = true; x.computeBoundingSphere(); this.scene.add(x); });
  }
  ambience() { // 落ち葉・雪・蛍
    const id = this.id, n = id === 'aurora' ? 2600 : id === 'maple' ? 420 : id === 'neon' ? 260 : 160; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4), R = this.R; for (let i = 0; i < a.length; i++) a[i] = R(); g.setAttribute('aO', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const snow = id === 'aurora', leaf = id === 'maple', col = snow ? 'vec3(.55,.68,.85)' : leaf ? 'mix(vec3(.75,.12,.03),vec3(.9,.45,.05),vS)*1.1' : id === 'neon' ? 'vec3(.25,.3,.45)' : 'vec3(1.5,1.1,.6)';
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uVel: this.ambV = { value: new THREE.Vector3() } }, side: THREE.DoubleSide, vertexShader: `attribute vec4 aO;uniform float uTime;varying vec2 q;varying float vS,vA;void main(){vec3 B=vec3(${snow ? '56.,30.,56.' : '64.,26.,64.'});vec3 p=aO.xyz*B;p.y-=uTime*${snow ? '(2.2+aO.w*1.6)' : leaf ? '(.9+aO.w*.8)' : id === 'neon' ? '.15' : '.1'};p.x+=uTime*${snow ? '1.6' : '1.1'}+sin(uTime*(.8+aO.w)+aO.x*40.)*${leaf ? '1.6' : '.5'};p.z+=cos(uTime*.7+aO.z*40.)*${leaf ? '1.3' : '.5'};p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition;q=position.xy;vS=aO.w;float s=${snow ? '.022+.03*aO.w' : leaf ? '.10+.05*aO.w' : '.02+.015*aO.w'};vec4 v=viewMatrix*vec4(p,1.);vec2 o=position.xy*s;${leaf ? 'float r=uTime*(1.+aO.w*2.)+aO.x*20.;o=mat2(cos(r),-sin(r),sin(r),cos(r))*(o*vec2(1.,.35+.65*abs(sin(uTime*2.+aO.z*30.))));' : ''}v.xy+=o;vA=smoothstep(1.2,4.,-v.z)*smoothstep(${snow ? '28.' : '32.'},12.,-v.z);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec2 q;varying float vS,vA;void main(){float r=length(q);${leaf ? 'float a=atan(q.y,q.x);float k=smoothstep(1.,.9,r/(.45+.5*abs(cos(a*2.5))));' : 'float k=smoothstep(1.,.2,r);'}if(k<.05)discard;gl_FragColor=vec4(${col},k*vA*${snow ? '.9' : leaf ? '1.' : '.55'});}` });
    const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = 5; this.scene.add(x);
  }
  update(dt, cam, focus) {
    U.uTime.value += dt; const s = this.sun; const f = this._f || (this._f = new THREE.Vector3()), F = this._d || (this._d = new THREE.Vector3()); cam.getWorldDirection(F); F.y = 0; F.normalize(); f.copy(focus).addScaledVector(F, 22);
    if (s.castShadow) { const tx = this.shE * 2 / this.q.shadow, sd = this.sunDir, r = this._r || (this._r = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), sd).normalize()), u = this._u || (this._u = new THREE.Vector3().crossVectors(sd, r)); const a = Math.round(f.dot(r) / tx) * tx, b = Math.round(f.dot(u) / tx) * tx, c = f.dot(sd); f.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(sd, c); }
    s.target.position.copy(f); s.position.copy(f).addScaledVector(this.sunDir, 170); U.uShC.value.copy(f);
    if (this.waterMesh) { }
    for (const l of this.lod) { const d = Math.hypot(cam.position.x - l.x, cam.position.z - l.z), h = d < l.d; if (l.v !== h) { l.v = h; for (const x of l.hi) x.visible = h; for (const x of l.lo) x.visible = !h; } }
    if (dt > 0) this.stormTick(dt); for (const u of this.up) u(dt, U.uTime.value, cam);
  }
  renderReflection(cam) { // 濡れた路面に映る街
    if (!this.q.refl || !this.th.wet) return; const h = 3.0, W = Math.round(U.uRes.value.x * .4), Hh = Math.round(U.uRes.value.y * .4); if (!this.rr || this.rr.width !== W || this.rr.height !== Hh) { this.rr?.dispose(); this.rr = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.rc = new THREE.PerspectiveCamera(); this.rc.layers.set(2); U.uRefl.value = this.rr.texture; }
    const c = this.rc, p = cam.position, d = this._rd || (this._rd = new THREE.Vector3()); cam.getWorldDirection(d); c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = 900; c.position.set(p.x, 2 * h - p.y, p.z); c.up.set(0, 1, 0); c.lookAt(p.x + d.x, 2 * h - p.y - d.y, p.z + d.z); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.reflM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); const bg = this.scene.background, sh = this.r.shadowMap.autoUpdate; this.r.shadowMap.autoUpdate = false; U.uRefl.value = null; this.r.setRenderTarget(this.rr); this.r.render(this.scene, c); this.r.setRenderTarget(null); this.r.shadowMap.autoUpdate = sh; U.uRefl.value = this.rr.texture;
  }
  /* 嵐の空と雨。レース前に用意しておき、最終ラップで切り替える */
  prepStorm() {
    const s = this.th.sky, k = this.th.night ? .3 : 1; this.sky2 = makeSky(this.r, { ...s, sunDir: this.sunDir, zen: [.075 * k, .092 * k, .12 * k], hor: [.27 * k, .30 * k, .34 * k], gnd: [.05, .055, .06], sunCol: [.05, .055, .06], cLit: [.40 * k, .44 * k, .50 * k], cDark: [.055 * k, .066 * k, .085 * k], glow: this.th.night ? s.glow : [0, 0, 0], cov: .92, stars: 0, disc: 0, cir: .8, seed: (s.seed || 0) + 4 }, Math.min(512, this.q.sky));
    const n = Math.round(this.q.parts * 2.4), snow = this.id === 'aurora', g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = this.R(); g.setAttribute('aO', new THREE.InstancedBufferAttribute(a, 3)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uWind: U.uWind, k: this.rainK = { value: 0 } }, vertexShader: `attribute vec3 aO;uniform float uTime;uniform vec3 uWind;varying float a;void main(){vec3 B=vec3(44.,24.,44.);vec3 v=vec3(uWind.x*uWind.z*${snow ? '16.' : '11.'},-${snow ? '7.' : '26.'},uWind.y*uWind.z*${snow ? '16.' : '11.'});vec3 p=aO*B+v*uTime;p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition;vec3 d=normalize(v),e=normalize(cameraPosition-p),r=normalize(cross(d,e));vec3 w=p+r*position.x*${snow ? '.03' : '.012'}+d*position.y*${snow ? '.10' : '.95'};a=smoothstep(22.,6.,distance(p,cameraPosition))*smoothstep(1.,3.,distance(p,cameraPosition));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `uniform float k;varying float a;void main(){gl_FragColor=vec4(${snow ? 'vec3(.75,.82,.9)' : 'vec3(.55,.62,.70)'},a*k*${snow ? '.8' : '.24'});}` });
    this.rain = new THREE.Mesh(g, m); this.rain.frustumCulled = false; this.rain.renderOrder = 7; this.rain.visible = false; this.scene.add(this.rain); this.sK = 0;
  }
  startStorm() { if (!this.sky2 || this.stormed) return; this.stormed = true; this.scene.background = this.sky2.bg; this.scene.environment = this.sky2.env; this.rain.visible = true; this.s0 = { sun: this.sun.intensity, col: U.uSunCol.value.clone(), fog: U.uFogCol.value.clone(), fs: U.uFogSun.value.clone(), d: U.uFog.value.x, w: U.uFog.value.w }; }
  stormTick(dt) { if (!this.stormed || this.sK >= 1) { if (this.stormed) this.scene.backgroundRotation.y += dt * .02; return; } this.sK = Math.min(1, this.sK + dt * .7); const k = this.sK, o = this.s0, n = this.th.night ? .3 : 1, c = this._sc || (this._sc = new THREE.Color(.25 * n, .28 * n, .32 * n)); this.sun.intensity = lerp(o.sun, o.sun * .3, k); U.uSunCol.value.copy(o.col).multiplyScalar(lerp(1, .25, k)); U.uFogCol.value.copy(o.fog).lerp(c, k); U.uFogSun.value.copy(o.fs).lerp(c, k); U.uFog.value.x = lerp(o.d, Math.max(o.d * 1.9, .0021), k); U.uFog.value.w = lerp(o.w, .9, k); this.rainK.value = k; this.scene.environmentIntensity = lerp(this.th.envI, this.th.night ? this.th.envI * 1.1 : 1.9, k); this.scene.backgroundRotation.y += dt * .02; }
  dispose() { this.sky2?.dispose(); this.rr?.dispose(); this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) for (const m of [].concat(o.material)) if (!m.userData.keep) m.dispose(); }); this.sky?.dispose(); this.hTex?.dispose(); this.gm?.dispose(); this.disp.forEach(d => d.dispose()); this.sun?.shadow?.map?.dispose(); }
}
