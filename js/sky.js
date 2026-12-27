// 空：雲・太陽・星を計算してキューブに焼き込み、環境光にも使う
import * as THREE from 'three';
const FS = `varying vec3 vD;uniform vec3 zen,hor,gnd,sunD,sunC,cLit,cDark,glow;uniform float cov,stars,disc,cir,moon,seed;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<7;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.);float sd=max(dot(d,sunD),0.);
vec3 c=mix(hor,zen,pow(y,.42));c=mix(c,hor*1.08,exp(-y*9.)*.6);
float lowS=1.-smoothstep(0.,.6,y);c+=sunC*(pow(sd,5.)*.10*lowS+pow(sd,28.)*.16+pow(sd,220.)*.5);
c+=glow*exp(-y*6.);
if(stars>0.){vec3 q=d*220.;vec2 s=abs(d.y)>.7?q.xz/abs(d.y):vec2(atan(d.z,d.x)*70.,d.y*110.);vec2 i=floor(s);float r=h(i+3.);vec2 o=fract(s)-.5-.6*(vec2(h(i+9.),h(i+17.))-.5);c+=stars*smoothstep(.10,.0,length(o))*step(.90,r)*pow(h(i+31.),3.)*3.*mix(vec3(1.,.85,.7),vec3(.75,.88,1.),h(i+5.))*smoothstep(0.,.25,y);float mw=fbm(d.xz*3.+d.y*2.)*smoothstep(.5,0.,abs(dot(d,normalize(vec3(.6,.35,-.7)))));c+=stars*mw*vec3(.05,.06,.10)*.9;}
float k=0.;
if(d.y>.005){vec2 p=d.xz/(d.y+.10)*.62+seed;float w=fbm(p*.9+3.);float a=fbm(p+w*.7);float den=smoothstep(1.-cov,1.-cov+.34,a);vec2 sp=normalize(sunD.xz+1e-4)*.11;float a2=fbm(p+sp+w*.7);float li=clamp(.55+(a-a2)*3.2,0.,1.);
 vec3 cc=mix(cDark,cLit,li*(1.-.45*smoothstep(.0,.6,a-(1.-cov))));cc+=sunC*pow(sd,10.)*.30*(1.-den*.7);k=den*smoothstep(.01,.16,d.y);c=mix(c,cc,k*.94);
 vec2 q=d.xz/(d.y+.25);float ci=fbm(vec2(q.x*1.1+q.y*.5,q.y*4.2-q.x)*1.1+seed*2.);c=mix(c,mix(cLit,hor,.3),cir*smoothstep(.48,.95,ci)*smoothstep(.05,.3,d.y)*(1.-k));}
if(disc>0.){float s_=moon>0.?smoothstep(.99955,.99972,sd):smoothstep(.99965,.99985,sd);c+=s_*disc*sunC*(1.-k*.9)*(moon>0.?(.7+.5*n(d.xy*90.)):1.);}
if(d.y<0.)c=mix(hor,gnd,smoothstep(0.,-.25,d.y));gl_FragColor=vec4(c,1.);}`;
export function makeSky(renderer, S, size) {
  const C = v => new THREE.Color(...v), u = { zen: { value: C(S.zen) }, hor: { value: C(S.hor) }, gnd: { value: C(S.gnd) }, sunD: { value: S.sunDir }, sunC: { value: C(S.sunCol) }, cLit: { value: C(S.cLit) }, cDark: { value: C(S.cDark) }, glow: { value: C(S.glow || [0, 0, 0]) }, cov: { value: S.cov }, stars: { value: S.stars || 0 }, disc: { value: S.disc }, cir: { value: S.cir || 0 }, moon: { value: S.moon ? 1 : 0 }, seed: { value: S.seed || 0 } };
  const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*20.,1.);}', fragmentShader: FS }));
  const sc = new THREE.Scene(); sc.add(m); const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }); const cc = new THREE.CubeCamera(.1, 100, rt); cc.update(renderer, sc);
  u.disc.value = 0; const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(sc, 0, .1, 100); pm.dispose(); m.geometry.dispose(); m.material.dispose();
  return { bg: rt.texture, env: env.texture, dispose() { rt.dispose(); env.dispose(); } };
}
