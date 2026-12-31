import {COURSES,Track,mirrorDef,reverseDef} from '../js/tracks.js';
for(const d0 of COURSES)for(const v of ['n','r','m','s']){const d=v==='r'?reverseDef(d0):v==='m'?mirrorDef(d0):d0,t=new Track(d,v==='s'),m=t.main,N=t.N,B=[];
 for(let i=0;i<N;i++){let h=0;for(let l=-1;l<=1;l+=.2){const p=m.point(i,l*m.hw[i]);h=Math.max(h,t.terrain(p.x,p.z)-p.y)}if(h>.05)B.push([i,h])}
 const run=[];for(const [i,h] of B){const L=run.at(-1);if(L&&i-L[1]<4){L[1]=i;L[2]=Math.max(L[2],h)}else run.push([i,i,h])}
 const C=t.cuts.map((c,q)=>{let h=0,at=0;for(let i=2;i<c.M-2;i++)for(const l of [-.8,-.4,0,.4,.8]){const p=c.point(i,l*c.w);const e=t.terrain(p.x,p.z)-p.y;if(e>h){h=e;at=i}}return h>.05?`cut${q}:${h.toFixed(1)}@${at}`:''}).join('');
 // 交差：上下の道の高低差
 const X=[];for(let i=0;i<N;i+=2)for(let j=i+40;j<N-(i<40?40:0);j+=2){const dx=m.x[i]-m.x[j],dz=m.z[i]-m.z[j];if(dx*dx+dz*dz<9){const L=X.at(-1);if(!L||Math.abs(L[0]-i)>12)X.push([i,j,Math.abs(m.y[i]-m.y[j]).toFixed(1),t.flag[i]&1,t.flag[j]&1])}}
 console.log(d.id,v,run.map(([a,b,h])=>`${(a/N).toFixed(3)}-${(b/N).toFixed(3)} h${h.toFixed(1)}`).join('  ')||'-',C,X.length?'交差'+JSON.stringify(X.map(x=>[(x[0]/N).toFixed(3),(x[1]/N).toFixed(3),...x.slice(2)])):'')}
