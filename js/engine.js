// レンダラー、共通シェーダー、ポスト処理、ジオメトリ結合
import * as THREE from 'three';
export const U = {   // 全マテリアル共通ユニフォーム
  uTime: { value: 0 }, uWind: { value: new THREE.Vector3() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() },
  uFog: { value: new THREE.Vector4(.001, 0, .02, 1) }, uGMap: { value: null }, uGRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uGAmt: { value: 1 }, uShC: { value: new THREE.Vector3() }, uRefl: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uFlash: { value: 0 }
};
const FOG_PARS = `uniform float uTime,uGAmt,uFlash;uniform vec3 uSunDir,uSunCol,uFogCol,uFogSun,uShC;uniform vec4 uFog,uGRect;uniform sampler2D uGMap;varying vec3 vWp;
vec4 gmap(vec2 p){return texture2D(uGMap,(p-uGRect.xy)*uGRect.zw);}
vec3 applyFog(vec3 c){vec3 d=vWp-cameraPosition;float l=length(d);vec3 v=d/max(l,.01);float hh=exp(-max(.5*(vWp.y+cameraPosition.y)-uFog.y,0.)*uFog.z);float f=1.-exp(-pow(l*uFog.x,1.35)*mix(uFog.w,1.,hh));float s=max(dot(v,uSunDir),0.);return mix(c,mix(uFogCol,uFogSun,.25*s*s+.75*pow(s,9.)),f);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;
/* マテリアルに共通処理（霧・地面の光・任意の差し替え）を加える */
export function patch(mat, o = {}) {
  const key = JSON.stringify([o.key, o.gl]);
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;uniform float uTime;uniform vec3 uWind;\n${o.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 _w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n_w=instanceMatrix*_w;\n#endif\nvWp=(modelMatrix*_w).xyz;}`);
    if (o.vnorm) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vnorm}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${FOG_PARS}${o.fpars || ''}`);
    if (o.map) f = f.replace('#include <map_fragment>', o.map);
    if (o.color) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${o.color}`);
    if (o.rough) f = f.replace('#include <roughnessmap_fragment>', o.rough);
    if (o.metal) f = f.replace('#include <metalnessmap_fragment>', o.metal);
    if (o.norm) f = f.replace('#include <normal_fragment_maps>', o.norm);
    if (o.emis) f = f.replace('#include <emissivemap_fragment>', o.emis);
    if (o.lights) f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${o.lights}`);
    f = f.replace('#include <opaque_fragment>', `${o.gl ? `{vec4 g_=gmap(vWp.xz);outgoingLight+=diffuseColor.rgb*g_.rgb*g_.rgb*${o.gl === true ? '6.' : o.gl};}` : ''}\n${o.end || ''}\n#include <opaque_fragment>\n${o.nofog ? '' : 'gl_FragColor.rgb=applyFog(gl_FragColor.rgb);'}`);
    s.fragmentShader = f;
  };
  return mat;
}

/* ---- 結合ビルダー：色・粗さ・金属・発光を頂点に持たせて1メッシュにまとめる ---- */
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _c = new THREE.Color(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
const cache = new Map(); const memo = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, g = f()); return g; };
export const DET = { f: 1 }; const dq = (n, m = 6) => Math.max(m, Math.round(n * DET.f / 2) * 2);
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; this.w = []; this.g = []; this.gi = 0; this.base = new THREE.Matrix4(); this.stack = []; }
  push(m) { if (!this.stack.length) this.gi++; this.stack.push(this.base.clone()); this.base.multiply(m); return this; }
  pop() { this.base = this.stack.pop(); return this; }
  add(geo, m, o = {}) {
    if (!this.stack.length) this.gi++; if (this.g.at(-1)?.[1] !== this.gi) this.g.push([this.i.length, this.gi]);
    const P = geo.attributes.position, N = geo.attributes.normal, b = this.p.length / 3; _m.copy(this.base); if (m) _m.multiply(m); _n.getNormalMatrix(_m); const flip = _m.determinant() < 0;
    _c.set(o.color ?? 0xffffff); const { r, g, b: B } = _c, ro = o.rough ?? .6, me = o.metal ?? 0, em = o.emit ?? 0, W = o.wave;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); const ly = _v.y, lx = _v.x, lz = _v.z; _v.applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      if (o.shade) { const k = o.shade(lx, ly, lz); if (typeof k === 'number' && k < 1.5) this.c.push(r * k, g * k, B * k); else { _c.set(k); this.c.push(_c.r, _c.g, _c.b); } } else this.c.push(r, g, B);
      this.a.push(ro, me, em, W ? W(lx, ly, lz) : 0);
    }
    if (geo.index) { const I = geo.index.array; for (let i = 0; i < I.length; i += 3) this.i.push(b + I[i], b + I[i + (flip ? 2 : 1)], b + I[i + (flip ? 1 : 2)]); }
    else for (let i = 0; i < P.count; i += 3) this.i.push(b + i, b + i + (flip ? 2 : 1), b + i + (flip ? 1 : 2));
    return this;
  }
  box(x, y, z, w, h, d, o = {}) { return this.add(memo('box', () => new THREE.BoxGeometry(1, 1, 1)), M4(x, y, z, o.rx, o.ry, o.rz, w, h, d), o); }
  rbox(x, y, z, w, h, d, r, o = {}) { return this.add(memo(`rb${w},${h},${d},${r},${DET.f < .8}`, () => roundBox(w, h, d, r, DET.f < .8 ? 1 : 3)), M4(x, y, z, o.rx, o.ry, o.rz), o); }
  cyl(x, y, z, r0, r1, h, o = {}) { const s = dq(o.seg || 16, Math.min(6, o.seg || 6)); return this.add(memo(`cy${(r0 / r1).toFixed(2)},${s},${o.open}`, () => new THREE.CylinderGeometry(r0 / r1, 1, 1, s, 1, !!o.open)), M4(x, y, z, o.rx, o.ry, o.rz, r1, h, r1), o); }
  sph(x, y, z, r, o = {}) { return this.add(memo('sp' + dq(o.seg || 20), () => new THREE.SphereGeometry(1, dq(o.seg || 20), Math.max(4, Math.round(dq(o.seg || 20) * .7)))), M4(x, y, z, o.rx, o.ry, o.rz, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1)), o); }
  tor(x, y, z, R, r, o = {}) { return this.add(memo(`to${(r / R).toFixed(3)},${o.arc || 0},${dq(o.seg || 32, 10)},${DET.f}`, () => new THREE.TorusGeometry(1, r / R, dq(10, 5), dq(o.seg || 32, 10), o.arc || Math.PI * 2)), M4(x, y, z, o.rx, o.ry, o.rz, R), o); }
  tube(pts, r, o = {}) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), !!o.closed); return this.add(new THREE.TubeGeometry(c, dq(o.n || pts.length * 5, 6), r, dq(o.seg || 8, 5), !!o.closed), null, o); }
  beam(a, b, w, h, o = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); const m = new THREE.Matrix4().lookAt(B, A, Math.abs(d.y) / L > .98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)); m.setPosition(A.add(B).multiplyScalar(.5)); m.scale(_s.set(w, h, L)); return this.add(memo('box', () => new THREE.BoxGeometry(1, 1, 1)), m, o); }
  get empty() { return !this.p.length; }
  build() {
    const g = new THREE.BufferGeometry(), nV = this.p.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aPbr', new THREE.Float32BufferAttribute(this.a, 4));
    g.setIndex(new THREE.BufferAttribute(nV > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}
export function roundBox(w, h, d, r, s = 3) {
  const g = new THREE.BoxGeometry(1, 1, 1, s * 2 + 1, s * 2 + 1, s * 2 + 1), P = g.attributes.position, N = g.attributes.normal, H = [w / 2 - r, h / 2 - r, d / 2 - r], S = s * 2 + 1, a = new THREE.Vector3(), c = new THREE.Vector3();
  const map = (t, half) => { const i = Math.round((t + .5) * S); if (i <= s) return [-half, -(1 - i / s)]; return [half, (i - s - 1) / s]; };
  for (let i = 0; i < P.count; i++) {
    const X = map(P.getX(i), H[0]), Y = map(P.getY(i), H[1]), Z = map(P.getZ(i), H[2]); c.set(X[0], Y[0], Z[0]); a.set(X[1], Y[1], Z[1]);
    if (a.lengthSq() < 1e-6) a.set(N.getX(i), N.getY(i), N.getZ(i)); a.normalize(); P.setXYZ(i, c.x + a.x * r, c.y + a.y * r, c.z + a.z * r); N.setXYZ(i, a.x, a.y, a.z);
  }
  return g;
}

/* ---- 頂点PBRマテリアル ---- */
export function uber({ phys = false, detail = null, fur = null, gl = true, wave = false, cc = 0, side = THREE.FrontSide, key = '' } = {}) {
  const m = phys ? new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: cc, clearcoatRoughness: .06, side }) : new THREE.MeshStandardMaterial({ vertexColors: true, side });
  return patch(m, {
    key: 'uber' + [phys, !!detail, !!fur, wave, key], gl: gl ? '3.' : null, uniforms: { ...(detail ? { tD: { value: detail } } : {}), ...(fur ? { tF: { value: fur } } : {}) },
    vpars: 'attribute vec4 aPbr;varying vec4 vPbr;varying vec3 vOp,vOn;', vert: `vPbr=aPbr;vOp=position;vOn=normal;${wave ? 'if(aPbr.w>0.){float q=aPbr.w;transformed.x+=sin(uTime*17.-q*3.2)*.10*q;transformed.y+=sin(uTime*13.-q*2.6)*.09*q;}' : ''}`,
    fpars: `varying vec4 vPbr;varying vec3 vOp,vOn;${detail ? 'uniform sampler2D tD;' : ''}${fur ? 'uniform sampler2D tF;vec3 fN;' : ''}`,
    color: detail ? 'float dt_;{vec3 w=abs(vOn);w/=w.x+w.y+w.z;vec3 q=vWp*.22;dt_=texture2D(tD,q.zy).g*w.x+texture2D(tD,q.xz).g*w.y+texture2D(tD,q.xy).g*w.z;diffuseColor.rgb*=mix(1.,dt_*1.75,.75*(1.-vPbr.y));}'
      : fur ? '{vec3 w=abs(vOn);w*=w;w/=w.x+w.y+w.z;vec3 q=vOp*2.6;fN=texture2D(tF,q.zy).xyz*w.x+texture2D(tF,q.xz).xyz*w.y+texture2D(tF,q.xy).xyz*w.z;float f_=step(.86,vPbr.x);diffuseColor.rgb*=mix(1.,.62+.62*fN.z,f_);}' : null,
    rough: 'float roughnessFactor=vPbr.x;', metal: 'float metalnessFactor=vPbr.y;', emis: 'totalEmissiveRadiance+=vColor.rgb*vPbr.z;',
    norm: fur ? 'normal=normalize(normal+(viewMatrix*vec4((fN.x-.5),0.,(fN.y-.5),0.)).xyz*.9*step(.86,vPbr.x));' : null,
    lights: fur ? '{float r_=pow(clamp(1.-dot(normal,normalize(vViewPosition)),0.,1.),3.)*step(.86,vPbr.x);reflectedLight.indirectDiffuse+=diffuseColor.rgb*r_*.9*(uSunCol*.10+uFogCol*.5);}' : null
  });
}

/* ---- ポスト処理 ---- */
const tri = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
const VS = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.q = new THREE.Mesh(tri(), null); this.q.frustumCulled = false; this.scene.add(this.q); this.mips = [];
    const S = (fs, u) => new THREE.ShaderMaterial({ vertexShader: fs.includes('vUv_') ? VS.replaceAll('vUv', 'vUv_') : VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.down = S('varying vec2 vUv;uniform sampler2D t;uniform vec2 p;uniform float th;vec3 s(vec2 o){vec3 c=min(texture2D(t,vUv+o*p).rgb,vec3(24.));if(!(c.r+c.g+c.b>=0.))c=vec3(0.);if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.75,th*1.6,l);}return c;}void main(){gl_FragColor=vec4(s(vec2(0))*.25+(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.125+(s(vec2(2,0))+s(vec2(-2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625,1.);}', { t: { value: null }, p: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.up = S('varying vec2 vUv;uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)c+=texture2D(t,vUv+vec2(x,y)*p).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(c/16.,1.);}', { t: { value: null }, p: { value: new THREE.Vector2() } }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.fin = S(`varying vec2 vUv_;uniform sampler2D t,b;uniform float flip,bl,blur,exp_,vig,sat,time,flash,asp;uniform vec2 sun;uniform vec3 tint,sunc;
vec3 aces(vec3 v){const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);v=a*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return clamp(b*v,0.,1.);}
void main(){vec2 vUv=vec2(mix(vUv_.x,1.-vUv_.x,flip),vUv_.y);vec2 c=vUv-vec2(.5,.46);float r=length(c*vec2(1.,1.));vec3 o;if(blur>.002){o=vec3(0);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);float k=blur*smoothstep(.12,.75,r);for(int i=0;i<8;i++){float s=(float(i)+j)/8.;o+=texture2D(t,vUv-c*k*s).rgb;}o/=8.;}else o=texture2D(t,vUv).rgb;
o+=texture2D(b,vUv).rgb*bl;o*=exp_;o*=tint;o=aces(o);float l=dot(o,vec3(.2126,.7152,.0722));o=mix(vec3(l),o,sat);o=mix(o,o*o*(3.-2.*o),.22);o*=1.-vig*smoothstep(.35,.95,r);o+=flash;
o=mix(o*12.92,1.055*pow(max(o,0.),vec3(1./2.4))-.055,step(.0031308,o));o+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;gl_FragColor=vec4(o,1.);}`,
      { t: { value: null }, b: { value: null }, bl: { value: .1 }, blur: { value: 0 }, exp_: { value: 1 }, flip: { value: 0 }, vig: { value: .35 }, sat: { value: 1.08 }, time: { value: 0 }, flash: { value: 0 }, asp: { value: 1 }, sun: { value: new THREE.Vector2() }, tint: { value: new THREE.Color(1, 1, 1) }, sunc: { value: new THREE.Color() } });
  }
  size(w, h, samples, bloom) {
    this.dispose(); this.w = w; this.h = h; this.bloom = bloom; this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }); U.uRes.value.set(w, h);
    let a = Math.round(w / 2), b = Math.round(h / 2); const n = bloom ? 5 : 0; for (let i = 0; i < n; i++) { this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, a), Math.max(2, b), { type: THREE.HalfFloatType, depthBuffer: false })); a = Math.round(a / 2); b = Math.round(b / 2); }
  }
  dispose() { this.rt?.dispose(); this.mips.forEach(m => m.dispose()); this.mips = []; }
  pass(mat, to, clear = true) { this.q.material = mat; this.r.setRenderTarget(to); const ac = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.scene, this.cam); this.r.autoClear = ac; }
  render(scene, cam, o = {}) {
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam);
    let src = this.rt; if (this.bloom) {
      this.mips.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.p.value.set(1 / src.width, 1 / src.height); this.down.uniforms.th.value = i ? 0 : (o.th || 1.1); this.pass(this.down, m); src = m; });
      for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i]; this.up.uniforms.t.value = m.texture; this.up.uniforms.p.value.set(1 / m.width, 1 / m.height); this.pass(this.up, this.mips[i - 1], false); }
    }
    const u = this.fin.uniforms; u.t.value = this.rt.texture; u.b.value = this.bloom ? this.mips[0].texture : null; u.bl.value = this.bloom ? (o.bloom ?? .12) : 0; u.blur.value = o.blur || 0; u.exp_.value = o.exp || 1; u.flash.value = o.flash || 0; u.flip.value = o.flip ? 1 : 0; u.time.value = (o.time || 0) % 10; if (o.view) { r.setViewport(...o.view); r.setScissor(...o.view); r.setScissorTest(true); } this.pass(this.fin, o.to || null); if (o.view) r.setScissorTest(false);
  }
}
