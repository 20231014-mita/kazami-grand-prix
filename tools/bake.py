import numpy as np, cv2, cairocffi as C, math, random
np.random.seed(4);random.seed(4)
O='tex/'
def fnoise(n,beta,lo=1,hi=1e9,seed=None):
    r=np.random.RandomState(seed); f=np.fft.fftfreq(n)*n; fx,fy=np.meshgrid(f,f); k=np.hypot(fx,fy); k[0,0]=1
    a=np.where((k>=lo)&(k<=hi),k**(-beta/2.),0); a[0,0]=0
    s=np.fft.ifft2(np.fft.fft2(r.randn(n,n))*a).real; return (s/s.std()).astype(np.float32)
def norm(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s
    l=np.sqrt(dx*dx+dy*dy+1); return -dx/l,dy/l
def u8(a):return np.clip(a*255+.5,0,255).astype(np.uint8)
def save(name,rgb,q=88):cv2.imwrite(O+name,cv2.cvtColor(u8(rgb),cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,q])
def saven(name,h,s,rough,q=92):
    x,y=norm(h,s);save(name,np.dstack([x*.5+.5,y*.5+.5,np.clip(rough,0,1)]),q)
def mix(a,b,t):return a+(b-a)*t[...,None]
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def vor(n,cnt,seed):
    r=np.random.RandomState(seed);p=(r.rand(cnt,2)*n).astype(np.float32);from scipy.spatial import cKDTree
    q=np.concatenate([p+[i*n,j*n] for i in(-1,0,1) for j in(-1,0,1)]);t=cKDTree(q);yy,xx=np.mgrid[0:n,0:n];d,i=t.query(np.stack([xx.ravel(),yy.ravel()],1),k=2,workers=-1)
    return d[:,0].reshape(n,n).astype(np.float32),d[:,1].reshape(n,n).astype(np.float32),(i[:,0]%cnt).reshape(n,n)
# --- アスファルト
n=1024;d0,d1,idx=vor(n,42000,1);r=np.random.RandomState(2);tone=r.rand(42000)[idx];e=ss(0,2.2,d1-d0)
lf=fnoise(n,2.4,1,30,3);hf=fnoise(n,.6,40,500,4);big=(tone>.88)
g=.20+.055*(tone-.5)*2*e+.02*hf+.014*lf;g=np.where(big,g+.10*e,g);g*=.72+.28*e
save('asphalt_c.webp',np.dstack([g*1.02,g*1.0,g*.985]),90)
h=e*(.5+tone*.8)+.15*hf;saven('asphalt_n.webp',h,.75,.80+.10*(1-e)-.05*tone+.03*lf)
# --- 草
def surf(n):s=C.ImageSurface(C.FORMAT_ARGB32,n,n);return s,C.Context(s)
def arr(s):n=s.get_width();a=np.frombuffer(s.get_data(),np.uint8).reshape(n,n,4)[...,[2,1,0,3]].astype(np.float32)/255;return a
n=1024;s,c=surf(n);c.set_source_rgb(.10,.13,.04);c.paint();s2,c2=surf(n);c2.set_source_rgb(0,0,0);c2.paint()
N=46000
for i in range(N):
    t=i/N;x=random.random()*n;y=random.random()*n;a=random.random()*6.283;L=random.uniform(16,42);w=random.uniform(1.5,3.6);b=random.uniform(-.9,.9)
    v=.42+.58*t;hue=random.random()
    col=(.30*v+.14*hue*v,.42*v+.03*hue,.13*v);
    if random.random()<.045:col=(.60*v,.52*v,.27*v)
    ex,ey=x+math.cos(a)*L,y+math.sin(a)*L;mx,my=(x+ex)/2-math.sin(a)*b*10,(y+ey)/2+math.cos(a)*b*10;px,py=-math.sin(a)*w/2,math.cos(a)*w/2
    m=46
    for ox in ([0]+([n] if x<m else [])+([-n] if x>n-m else [])):
        for oy in ([0]+([n] if y<m else [])+([-n] if y>n-m else [])):
            for cc,k in((c,col),(c2,(t,)*3)):
                cc.move_to(x+px+ox,y+py+oy);cc.curve_to(mx+px+ox,my+py+oy,mx+px+ox,my+py+oy,ex+ox,ey+oy);cc.curve_to(mx-px+ox,my-py+oy,mx-px+ox,my-py+oy,x-px+ox,y-py+oy);cc.close_path()
                if cc is c:
                    gr=C.LinearGradient(x+ox,y+oy,ex+ox,ey+oy);gr.add_color_stop_rgb(0,*[q*.5 for q in k]);gr.add_color_stop_rgb(1,*k);cc.set_source(gr)
                else:cc.set_source_rgb(*k)
                cc.fill()
g=arr(s)[...,:3];h=cv2.GaussianBlur(arr(s2)[...,0],(0,0),.8,borderType=cv2.BORDER_REFLECT)
g*=1+.10*fnoise(n,2.5,1,12,8)[...,None];save('grass_c.webp',g,84);saven('grass_n.webp',h,2.2,.86+0*h,86)
# --- 岩
n=1024
def ridged(s0):
    v=0;a=1
    for o in range(6):v=v+a*(1-np.abs(fnoise(n,1.2,2**(o+1),2**(o+2.2),s0+o))*.8);a*=.52
    return v
R=ridged(20);R=(R-R.min())/(R.max()-R.min());st=np.sin((np.mgrid[0:n,0:n][0]/n*2*np.pi*9)+fnoise(n,3,1,8,30)*1.3)*.5+.5
d0,d1,idx=vor(n,130,31);cr=ss(0,9,d1-d0+3*fnoise(n,1.5,8,60,32));tone=np.random.RandomState(33).rand(130)[idx]
h=.70*R+.24*st+.07*cr+.05*tone;hf=fnoise(n,.8,60,500,34)
col=mix(np.array([.30,.27,.24]),np.array([.58,.54,.49]),np.clip(h*1.1-.15,0,1));col=mix(col,np.array([.44,.36,.27]),ss(.3,1.6,fnoise(n,2.4,1,16,35))*.6);col*=(.95+.05*cr+.05*hf)[...,None]
save('rock_c.webp',col,86);saven('rock_n.webp',h+.02*hf,9,.88-.1*tone)
# --- 土・砂
n=512;lf=fnoise(n,2.2,1,20,40);hf=fnoise(n,.4,60,256,41);rp=np.sin(np.mgrid[0:n,0:n][0]/n*2*np.pi*14+fnoise(n,3,1,6,42)*1.4)
d0,d1,idx=vor(n,900,43);peb=(np.random.RandomState(44).rand(900)[idx]>.86)*ss(0,3,d1-d0)*ss(9,5,d0)
v=.56+.035*lf+.05*hf+.03*rp;col=np.dstack([v*1.0,v*.86,v*.66]);col=mix(col,np.array([.52,.48,.43]),peb*.8)
save('dirt_c.webp',col,86);saven('dirt_n.webp',.10*hf+.42*rp*.5+.7*peb+.2*lf,1.8,.92-.1*peb)
# --- 雪
sn=fnoise(n,2.6,1,60,50);saven('snow_n.webp',sn*.8+.06*fnoise(n,.2,80,256,51),1.3,.55+.12*fnoise(n,.3,90,256,52))
# --- 水面法線
w=fnoise(n,3.0,3,60,60);saven('water_n.webp',np.abs(w)*-.6+.4*fnoise(n,3,2,40,61),4.5,w*0+.5,92)
# --- コンクリート
lf=fnoise(n,2.1,1,40,70);hf=fnoise(n,.7,30,256,71);v=.60+.035*lf+.02*hf;yy,xx=np.mgrid[0:n,0:n];jl=np.minimum(xx%256,256-xx%256);jt=np.minimum(yy%256,256-yy%256);j=ss(0,3,np.minimum(jl,jt));v=v*(.6+.4*j)
stk=ss(.4,2.2,cv2.GaussianBlur(np.tile(np.random.RandomState(9).randn(1,n),(n,1)).astype(np.float32),(0,0),3)*4+lf*.6);v*=1-.16*stk
save('conc_c.webp',np.dstack([v,v*.985,v*.955]),86);saven('conc_n.webp',j*1.2+.12*hf,1.5,.82-.1*stk)
# --- 木目
gr=fnoise(n,1.4,1,200,80);gr=cv2.resize(gr[:, :64],(n,n),interpolation=cv2.INTER_CUBIC);xx=np.mgrid[0:n,0:n][1];
fib=np.sin(np.mgrid[0:n,0:n][0]/n*2*np.pi*46+gr*2.2);pl=np.mgrid[0:n,0:n][0]//64;yy=np.mgrid[0:n,0:n][0]%64;jt=ss(0,3,np.minimum(yy,64-yy));t=np.random.RandomState(81).rand(8)[pl]
v=(.42+.07*fib+.14*(t-.5))*(.4+.6*jt);save('wood_c.webp',np.dstack([v*1.12,v*.82,v*.58]),86);saven('wood_n.webp',jt*2+.18*fib,1.2,.72+.1*t)
# --- 葉のアトラス 2x2 (RGBA) 楓/広葉/針葉/椰子
n=1024;s=C.ImageSurface(C.FORMAT_ARGB32,n,n);c=C.Context(s)
def shade(v):return (v,v,v)
def maple(c,x,y,r,a,v):
    c.save();c.translate(x,y);c.rotate(a);c.scale(r,r*random.uniform(.55,1));pts=[]
    ln=[1,.92,.62,.34];an=[0,.82,1.62,2.35]
    tips=[(an[i]*sg,ln[i]) for sg in(-1,) for i in(3,2,1)]+[(0,1)]+[(an[i],ln[i]) for i in(1,2,3)]
    c.move_to(0,.18)
    for i,(t,l) in enumerate(tips):
        tx,ty=math.sin(t)*l,-math.cos(t)*l
        for q,wd in((.45,.17),(.75,.09)):c.line_to(math.sin(t)*l*q-math.cos(t)*wd,-math.cos(t)*l*q-math.sin(t)*wd)
        c.line_to(tx,ty)
        for q,wd in((.75,.09),(.45,.17)):c.line_to(math.sin(t)*l*q+math.cos(t)*wd,-math.cos(t)*l*q+math.sin(t)*wd)
        if i<6:m=(t+tips[i+1][0])/2;c.line_to(math.sin(m)*.26,-math.cos(m)*.26)
    c.close_path();c.set_source_rgb(*shade(v));c.fill_preserve();c.set_source_rgba(0,0,0,.18);c.set_line_width(.03);c.stroke()
    c.set_source_rgba(1,1,1,.22);c.set_line_width(.03)
    for t,l in tips:c.move_to(0,.1);c.line_to(math.sin(t)*l*.8,-math.cos(t)*l*.8);c.stroke()
    c.restore()
def leaf(c,x,y,r,a,v):
    c.save();c.translate(x,y);c.rotate(a);c.scale(r*random.uniform(.5,1),r);c.move_to(0,-1);c.curve_to(.62,-.5,.55,.45,0,1);c.curve_to(-.55,.45,-.62,-.5,0,-1);c.set_source_rgb(*shade(v));c.fill();c.set_source_rgba(1,1,1,.25);c.set_line_width(.07);c.move_to(0,-.9);c.line_to(0,.9);c.stroke();c.restore()
def cluster(fn,ox,oy,cnt,r0,r1):
    c.save();c.rectangle(ox,oy,512,512);c.clip();c.set_source_rgba(.22,.18,.15,1)
    for i in range(9):
        a=random.random()*6.28;c.set_line_width(random.uniform(2,5));c.move_to(ox+256,oy+256);c.curve_to(ox+256+math.cos(a)*80,oy+256+math.sin(a)*80,ox+256+math.cos(a+.3)*140,oy+256+math.sin(a+.3)*140,ox+256+math.cos(a+.2)*205,oy+256+math.sin(a+.2)*205);c.stroke()
    for i in range(cnt):
        t=i/cnt;a=random.random()*6.283;R=(random.random()**.62)*212*(1-.12*t);fn(c,ox+256+math.cos(a)*R,oy+256+math.sin(a)*R,random.uniform(r0,r1),random.random()*6.28,.34+.60*t+random.uniform(-.08,.06))
    c.restore()
cluster(maple,0,0,230,24,38);cluster(leaf,512,0,330,15,27)
# 針葉の枝 (左下): 根元=上中央
c.save();c.rectangle(0,512,512,512);c.clip();c.translate(256,520);c.set_line_cap(C.LINE_CAP_ROUND)
def twig(x,y,a,L,w,d):
    ex,ey=x+math.cos(a)*L,y+math.sin(a)*L;c.set_source_rgb(.25,.2,.16);c.set_line_width(w);c.move_to(x,y);c.line_to(ex,ey);c.stroke()
    for i in range(int(L*1.5)):
        t=i/(L*1.5);px,py=x+(ex-x)*t,y+(ey-y)*t;s_=random.choice((-1,1));b=a+s_*random.uniform(.5,1.15);l=random.uniform(15,27)*(1-.35*t);c.set_source_rgb(*shade(random.uniform(.34,.92)));c.set_line_width(random.uniform(1.8,3));c.move_to(px,py);c.line_to(px+math.cos(b)*l,py+math.sin(b)*l);c.stroke()
    if d:
        for i in range(12):t=(i+1)/13;sd=1 if i%2 else -1;twig(x+(ex-x)*t,y+(ey-y)*t,a+sd*random.uniform(.6,.95),L*.52*(1-t*.62),w*.55,d-1)
twig(0,0,math.pi/2,465,8,1);c.restore()
# 椰子の葉 (右下): 根元=上中央
c.save();c.rectangle(512,512,512,512);c.clip();c.translate(768,514)
for i in range(150):
    t=i/150;y=20+t*470;sd=1 if i%2 else -1;l=235*math.sin(min(1,t*1.5+.25)*math.pi/2)*(1-t**3*.75);dr=.42+t*.75+random.uniform(-.07,.07);v=random.uniform(.45,.95)
    ex,ey=sd*l*math.cos(dr),y+l*math.sin(dr);c.move_to(0,y-3);c.curve_to(ex*.4,y+(ey-y)*.25-5,ex*.8,y+(ey-y)*.7-3,ex,ey);c.curve_to(ex*.7,y+(ey-y)*.7+7,ex*.4,y+(ey-y)*.35+7,0,y+5);c.set_source_rgb(*shade(v));c.fill()
c.set_source_rgb(.85,.8,.6);c.set_line_width(6);c.move_to(0,0);c.line_to(0,480);c.stroke();c.restore()
def un(s):
    a=np.frombuffer(s.get_data(),np.uint8).reshape(s.get_height(),s.get_width(),4).astype(np.float32)/255;al=a[...,3];rgb=a[...,[2,1,0]]/np.maximum(al,1e-3)[...,None]
    m=al>.5;f=rgb*m[...,None];wt=m.astype(np.float32)
    for k in(3,9,27):
        bf=cv2.GaussianBlur(f,(0,0),k);bw=cv2.GaussianBlur(wt,(0,0),k);fill=bf/np.maximum(bw,1e-4)[...,None];emp=(wt<.01)&(bw>1e-3);f[emp]=fill[emp];wt[emp]=1
    return f,al
f,al=un(s);cv2.imwrite(O+'leaves.webp',np.dstack([u8(f)[...,::-1],u8(al)]),[cv2.IMWRITE_WEBP_QUALITY,86])
# --- 草むら (2枚横: 草/ススキ)
s=C.ImageSurface(C.FORMAT_ARGB32,1024,512);c=C.Context(s)
for k in range(2):
    c.save();c.rectangle(k*512,0,512,512);c.clip();c.translate(k*512,0)
    for i in range(210 if k==0 else 120):
        t=i/210;x=256+random.gauss(0,95 if k==0 else 60);L=random.uniform(150,400) if k==0 else random.uniform(260,480);b=(x-256)*.7+random.uniform(-90,90);w=random.uniform(6,13) if k==0 else random.uniform(4,8);v=random.uniform(.35,.6)+.38*t
        gr=C.LinearGradient(0,512,0,512-L);gr.add_color_stop_rgb(0,v*.42,v*.42,v*.42);gr.add_color_stop_rgb(1,v,v,v);c.set_source(gr);c.move_to(x-w/2,512);c.curve_to(x-w/2,512-L*.5,x+b*.4,512-L*.8,x+b,512-L);c.curve_to(x+b*.4+w*.6,512-L*.75,x+w/2,512-L*.5,x+w/2,512);c.fill()
        if k==1 and i%3==0:
            for q in range(46):
                u=q/46;px,py=x+b*(1-.25*u),512-L*(1.0-.24*u);c.set_source_rgb(.98,.95,.9);c.set_line_width(2);c.move_to(px,py);c.line_to(px+random.uniform(-15,15),py+random.uniform(4,20));c.stroke()
    c.restore()
f,al=un(s);cv2.imwrite(O+'tuft.webp',np.dstack([u8(f)[...,::-1],u8(al)]),[cv2.IMWRITE_WEBP_QUALITY,84])
# --- 毛並み / 樹皮 法線
fur=np.zeros((n:=512,n),np.float32);
for i in range(16000):
    x,y=random.random()*n,random.random()*n;a=random.gauss(1.57,.32);l=random.uniform(12,26);v=random.random();
    for ox in(0,n,-n):
        for oy in(0,n,-n):
            if -30<x+ox<n+30 and -30<y+oy<n+30:cv2.line(fur,(int((x+ox)*8),int((y+oy)*8)),(int((x+ox+math.cos(a)*l)*8),int((y+oy+math.sin(a)*l)*8)),v,1,cv2.LINE_AA,3)
saven('fur_n.webp',cv2.GaussianBlur(fur,(0,0),.7),1.1,fur,88)
b=cv2.resize(fnoise(n,1.3,2,90,90)[:96,:],(n,n),interpolation=cv2.INTER_CUBIC);b=np.concatenate([b[:256],b[:256][::-1]]);bh=-np.abs(b);v=.30+.13*np.clip(bh+1.1,0,1)+.02*fnoise(n,.7,30,250,91);save('bark_c.webp',np.dstack([v*1.1,v*.92,v*.76]),82);saven('bark_n.webp',bh,2.6,.92+0*b,86)
