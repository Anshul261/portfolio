import numpy as np, sys
from PIL import Image
from multiprocessing import Pool
N=220; SS=2; W=N*SS; F=8
# world: x -4.4..4.4, y -0.9..7.9
xs=(np.arange(W)+.5)/W*8.8-4.4; ys=7.95-(np.arange(W)+.5)/W*8.8
X,Y=np.meshgrid(xs,ys)
def cap(p,a,b,r1,r2):
    a=np.array(a,float);b=np.array(b,float);ba=b-a
    h=np.clip(((p-a)@ba)/(ba@ba),0,1)
    return np.linalg.norm(p-a-h[...,None]*ba,axis=-1)-(r1+(r2-r1)*h)
def ell(p,c,r):
    r=np.array(r,float);q=(p-np.array(c))/r;k=np.linalg.norm(q,axis=-1)
    return (k-1)*r.min()
def su(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def body(p):
    c=cap
    torso=su(ell(p,(0,4.15,0),(.92,.78,.52)),ell(p,(.02,3.2,0),(.55,.75,.42)),.3)
    torso=su(torso,ell(p,(.02,2.6,0),(.66,.42,.48)),.2)
    d=torso
    # legs: bent knee left, long leg right
    ll=su(c(p,(-.36,2.7,.05),(-1.02,1.62,.5),.45,.31),c(p,(-1.02,1.62,.5),(-1.36,.36,.05),.31,.18),.1)
    ll=su(ll,c(p,(-1.36,.2,.1),(-1.62,.06,.7),.2,.15),.1)
    lr=su(c(p,(.36,2.7,.05),(1.12,1.64,.5),.45,.31),c(p,(1.12,1.64,.5),(1.66,.36,.05),.31,.18),.1)
    lr=su(lr,c(p,(1.66,.2,.1),(1.98,.06,.68),.2,.15),.1)
    d=np.minimum(d,np.minimum(ll,lr))
    # arms
    al=su(c(p,(-1.1,4.5,0),(-1.95,3.55,.45),.27,.2),c(p,(-1.95,3.55,.45),(-1.62,4.12,.8),.26,.15),.06)
    al=su(al,ell(p,(-1.56,4.24,.84),(.2,.22,.2)),.05)
    ar=su(c(p,(1.1,4.5,0),(2.1,4.12,.35),.27,.2),c(p,(2.1,4.12,.35),(2.4,5.1,.5),.26,.14),.06)
    ar=su(ar,ell(p,(2.42,5.28,.5),(.19,.2,.13)),.06)
    d=np.minimum(d,np.minimum(al,ar))
    for a,b,e in [((2.27,5.38,.55),(2.05,5.62,.6),(2.1,5.86,.68)),((2.38,5.44,.55),(2.3,5.76,.58),(2.36,5.98,.68)),((2.5,5.44,.52),(2.58,5.76,.55),(2.55,5.98,.65)),((2.58,5.34,.5),(2.8,5.6,.52),(2.8,5.82,.6))]:
        d=np.minimum(d,np.minimum(c(p,a,b,.07,.055),c(p,b,e,.055,.018)))
    return d
def plates(p):
    c=cap;d=np.full(p.shape[:-1],9.)
    for s0 in(-1,1): # three overlapping shoulder plates
        for k,(x,y,w,h) in enumerate([(1.0,4.80,.60,.34),(1.17,4.56,.50,.28),(1.30,4.32,.41,.24)]):
            d=np.minimum(d,ell(p,(s0*x,y,.06),(w,h,.5-.05*k)))
        d=np.minimum(d,cap(p,(s0*1.2,4.95,.1),(s0*1.62,5.3,-.05),.13,.015))
    d=np.minimum(d,ell(p,(0,4.5,-.04),(.86,.52,.55)))           # breastplate, then stomach bands
    for k in range(4): d=np.minimum(d,ell(p,(0,3.98-.27*k,-.02),(.74-.055*k,.2,.53-.02*k)))
    d=np.minimum(d,ell(p,(0,2.86,.05),(.66,.15,.52)))            # belt
    d=np.minimum(d,ell(p,(0,2.86,.52),(.2,.21,.14)))             # buckle
    d=np.minimum(d,su(ell(p,(-1.04,1.68,.72),(.30,.36,.24)),c(p,(-1.04,1.9,.78),(-1.08,2.2,.86),.11,.015),.1))
    d=np.minimum(d,su(ell(p,(1.14,1.70,.72),(.30,.36,.24)),c(p,(1.14,1.92,.78),(1.18,2.22,.86),.11,.015),.1))
    d=np.minimum(d,c(p,(-1.08,1.40,.52),(-1.33,.52,.14),.27,.19)) # greaves
    d=np.minimum(d,c(p,(1.21,1.42,.52),(1.61,.52,.14),.27,.19))
    d=np.minimum(d,c(p,(-1.90,3.66,.55),(-1.68,4.0,.78),.29,.2)) # bracers
    d=np.minimum(d,c(p,(2.16,4.3,.42),(2.36,4.92,.52),.28,.18))
    return d
def hood(p):
    q=p.copy();
    d=su(ell(p,(0,5.5,.0),(.56,.72,.56)),cap(p,(0,5.9,-.1),(.16,6.42,-.35),.3,.05),.2)
    d=su(d,cap(p,(-.55,4.92,.12),(0,4.72,.32),.2,.2),.25);d=su(d,cap(p,(.55,4.92,.12),(0,4.72,.32),.2,.2),.25)
    d=d+.018*np.sin(p[...,0]*26+4*p[...,1])*(p[...,1]<5.2)
    return np.maximum(d,-ell(p,(-.02,5.42,.62),(.33,.52,.52)))
SA=np.array((-3.02,7.05,.55)); SB=np.array((.55,.35,1.15))
def spear(p):
    u=(SB-SA)/np.linalg.norm(SB-SA)
    d=cap(p,SA+u*1.3,SB,.06,.05)
    d=np.minimum(d,cap(p,SA+u*.62,SA+u*1.35,.2,.09))
    d=np.minimum(d,cap(p,SA,SA+u*.66,.015,.17))
    for t in (1.4,1.62,4.55,4.75): d=np.minimum(d,ell(p,SA+u*t,(.115,.115,.115)))
    n=np.array((u[1],-u[0],0))
    for s in(1,-1): d=np.minimum(d,cap(p,SA+u*1.2,SA+u*.72+n*s*.42,.1,.012))
    return d
OBJ=[body,hood,spear,plates]
def march():
    dep=np.full((W,W),-9.);nor=np.zeros((W,W,3));mat=np.zeros((W,W),int)
    for m,f in enumerate(OBJ,1):
        z=np.full((W,W),2.2);act=np.ones((W,W),bool);hit=np.zeros((W,W),bool)
        for _ in range(60):
            i=np.nonzero(act)
            if not len(i[0]):break
            p=np.stack([X[i],Y[i],z[i]],-1);d=f(p);z[i]-=np.maximum(d,.002)*.85
            h=d<.006;hit[i]|=h;act[i]=(~h)&(z[i]>-1.6)
        i=np.nonzero(hit);p=np.stack([X[i],Y[i],z[i]],-1);e=.012
        g=np.stack([f(p+np.eye(3)[k]*e)-f(p-np.eye(3)[k]*e) for k in range(3)],-1);g/=np.linalg.norm(g,axis=-1,keepdims=True)+1e-9
        zi=z[i];b=zi>dep[i];j=(i[0][b],i[1][b]);dep[j]=zi[b];nor[j]=g[b];mat[j]=6 if m==4 else m
    return dep,nor,mat
def tube(buf,pts,r0,r1,z,m,flat=1.):
    dep,nor,mat=buf;pts=np.array(pts);n=len(pts)
    for k in range(n-1):
        a,b=pts[k],pts[k+1];ra=r0+(r1-r0)*(k/(n-1))**1.1;rb=r0+(r1-r0)*((k+1)/(n-1))**1.1;R=max(ra,rb)+.03
        x0=np.searchsorted(xs,min(a[0],b[0])-R);x1=np.searchsorted(xs,max(a[0],b[0])+R)
        y0=np.searchsorted(-ys,-(max(a[1],b[1])+R));y1=np.searchsorted(-ys,-(min(a[1],b[1])-R))
        if x1<=x0 or y1<=y0:continue
        sl=(slice(y0,y1),slice(x0,x1));px=X[sl]-a[0];py=Y[sl]-a[1];d=b-a;L=d@d+1e-9
        h=np.clip((px*d[0]+py*d[1])/L,0,1);ox=px-h*d[0];oy=py-h*d[1];r=ra+(rb-ra)*h;q=np.hypot(ox,oy)/np.maximum(r,1e-4)
        zz=z+np.sqrt(np.clip(1-q*q,0,1))*r*flat
        ok=(q<1)&(zz>dep[sl]);
        dep[sl][ok]=zz[ok];mat[sl][ok]=m
        nor[sl][ok]=np.stack([ox/np.maximum(r,1e-4),oy/np.maximum(r,1e-4),np.sqrt(np.clip(1-q*q,0,1))],-1)[ok]
def flow(rng,ph,start,ang,length,curl,amp,n=16):
    s=np.linspace(0,1,n);w=rng.uniform(0,6.28);fr=rng.uniform(.8,1.3)
    a=ang+curl*s+amp*s*np.sin(2*np.pi*(fr*s*1.3)-ph+w)
    st=length/n;return np.stack([start[0]+np.cumsum(np.cos(a))*st,start[1]+np.cumsum(np.sin(a))*st],-1)
PAL=np.array([[0,0,0],[6,9,15],[14,19,29],[26,34,48],[45,56,75],[76,90,113],[122,138,162],[184,198,217],[238,244,252],
 [0,10,28],[0,24,60],[0,45,110],[0,72,168],[0,112,243],[72,156,255],[170,210,255]],float)
B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
def frame(f,base=[None]):
    if base[0] is None: base[0]=march()
    ph=2*np.pi*f/F;buf=[a.copy() for a in base[0]];rng=np.random.default_rng(11)
    # cloak folds stream to the right and down, behind the body
    for k in range(26):
        t=k/25;st=(-.75+1.75*rng.random(),4.75-1.9*t)
        ang=np.radians(-62+44*rng.random()+16*(1-t));L=2.5+1.15*rng.random()
        tube(buf,flow(rng,ph,st,ang,L,.75+.35*rng.random(),.26),.36,.015,-.75-.35*rng.random(),4)
    for k in range(15): # tattered robe over the hips
        tube(buf,flow(rng,ph,(-.56+k*.08,2.78),np.radians(-116+k*4.2),1.5+.75*rng.random(),.35,.16),.17,.012,.42+.14*rng.random(),4)
    for sx in(-1,1): # shredded sleeves
        for k in range(6):
            s0=(-1.95+.12*k,3.5) if sx<0 else (1.6+.16*k,4.1)
            tube(buf,flow(rng,ph,s0,np.radians(-88+rng.uniform(-8,14)),.5+.45*rng.random(),.35,.2,9),.1,.01,.2,4)
    for k in range(34): # hair, wind from the left
        side=1 if k%4 else -1
        st=(side*(.30+.14*rng.random()),5.55-.85*rng.random())
        ang=np.radians(18+30*rng.random()) if side>0 else np.radians(196-34*rng.random())
        L=(1.3+1.25*rng.random()) if side>0 else (.7+.6*rng.random())
        tube(buf,flow(rng,ph,st,ang,L,(-.75+1.1*rng.random())*side,.62),.075,.008,-.1+.62*rng.random(),5)
    dep,nor,mat=buf
    # backdrop: eclipse behind the head, swirl, ground
    cx,cy,R=.15,4.75,2.35;dx=X-cx;dy=Y-cy;rr=np.hypot(dx,dy);th=np.arctan2(dy,dx)
    out=np.clip(rr-R,0,None);streak=.5+.5*np.sin(th*7+rr*3.2+.8*np.sin(th*3+rr*1.7))
    glow=np.where(rr>R,np.exp(-out*2.3)*(.62+.38*streak)+.0,0)
    ring=np.exp(-((rr-R)/.055)**2)
    inner=np.where(rr<R,.10*np.exp(-(R-rr)*2.6),0)
    edge=np.clip((4.35-np.maximum(np.abs(X),np.abs(Y-3.5)))/.7,0,1)
    g=(glow*.72+inner)*edge
    col=np.stack([g*g*.35*255,g*(.38+.12*g)*255,g*255],-1)+(ring*edge)[...,None]*np.array([150,205,255])
    gy=.02+.16*np.sin(X*1.7+.6)+.09*np.sin(X*4.1)+.05*np.sin(X*9.3)-.012*X*X
    gr=(Y<gy)&(mat==0)
    dpt=np.clip((gy-Y)/.8,0,1);tex=.5+.5*np.sin(X*5+7*np.sin(Y*5+X*1.4))
    gc=(np.exp(-dpt*14)*1.0)[...,None]*np.array([40,110,205])+((1-dpt)*tex*.32)[...,None]*np.array([60,76,102])
    col=np.where(gr[...,None],gc*(np.clip(1.15-np.abs(X)/3.9,0,1)[...,None]),col)
    # shading: cool key from upper left, blue rim from the eclipse
    n=nor;key=np.clip(n@np.array((-.52,.62,.58)),0,1);fil=np.clip(n@np.array((.55,-.1,.6)),0,1)
    tx=np.stack([cx-X,cy+.2-Y],-1);tx/=np.linalg.norm(tx,axis=-1,keepdims=True)+.4
    rim=np.clip(1-n[...,2],0,1)**2.2
    outward=np.clip(-(n[...,0]*tx[...,0]+n[...,1]*tx[...,1]),0,1)
    v=.05+.62*key**1.5+.08*fil
    u=np.sin(7*X+2.6*np.sin(3.1*Y))+np.sin(8*Y+2.4*np.sin(3.7*X)); eng=np.abs(np.sin(3.1*u))
    v=np.where(mat==1,v*.34*(1+.25*np.sin(15*Y+5*np.sin(3*X))),v)
    v=np.where(mat==6,(.05+.95*key**1.7)*np.where(eng<.34,.42,1.)+.35*np.clip(key-.86,0,1)*4,v)
    v=np.where(mat==2,.03+.55*key**1.3,v);v=np.where(mat==3,.12+.9*key,v)
    v=np.where(mat==4,.03+.26*key**1.6,v);v=np.where(mat==5,.16+.8*key,v)
    steel=np.array([205,217,235.]);sc=v[...,None]*steel
    sc+=(rim*(.35+.65*(mat!=5)))[...,None]*np.array([0,78,170])*.62
    # orb light on the raised arm and hood side
    ox,oy=2.5,6.36+.07*np.sin(ph);od=np.hypot(X-ox,Y-oy)
    ol=np.clip((n[...,0]*(ox-X)+n[...,1]*(oy-Y))/(od+.2)+.35*n[...,2],0,1)/(1+1.1*od**2)
    sc+=ol[...,None]*np.array([60,170,300])*1.5
    for gx,gy2,gr2 in((0,4.32,.13),(0,2.86,.1)): # glowing core and buckle
        q=np.hypot(X-gx,Y-gy2);sc+=(np.exp(-np.clip(q-gr2,0,None)*7)*(mat>0)*(mat!=3))[...,None]*np.array([0,60,150]);sc[(q<gr2)&(mat==6)]=[72,156,255]
    # face cavity
    face=(((X+.02)/.35)**2+((Y-5.4)/.5)**2<1)&(mat==2)&(dep<.42)
    sc[face]=0
    col=np.where((mat>0)[...,None],sc,col)
    # orb
    pu=.85+.15*np.sin(ph);gl=np.exp(-np.clip(od-.3,0,None)*4.2)*pu
    col+=np.where(od>.3,gl,0)[...,None]*np.array([0,92,215])*(mat==0)[...,None]
    orb=od<.3;sh=np.clip(1-np.hypot(X-ox+.09,Y-oy-.1)/.36,0,1)
    col[orb]=(np.stack([sh**1.2*210,80+sh*175,215+sh*40],-1))[orb]
    # downsample, eyes, palette with ordered dither
    c=col.reshape(N,SS,N,SS,3).mean((1,3))
    px=lambda x:int((x+4.4)/8.8*N);py=lambda y:int((7.95-y)/8.8*N)
    # eyes: thin glints slanting down to the middle, with a soft glow in the dark of the hood
    ey=py(5.45);mid=px(-.02);gy_,gx_=np.mgrid[0:N,0:N]
    for sd in(-1,1):
        q=((gx_-(mid+sd*4.5))/4.)**2+((gy_-ey-.5)/2.6)**2;c+=np.exp(-q*1.3)[...,None]*np.array([0,30,82])*(c.max(-1,keepdims=True)<40)
        for dx_,dy_,cc in((2,1,(0,72,168)),(3,1,(72,156,255)),(4,0,(170,210,255)),(5,0,(0,113,243)),(6,-1,(0,72,168))): c[ey+dy_,mid+sd*dx_]=cc
    c=np.clip(c,0,255);c+=np.tile(B,(N//4,N//4))[...,None]*(8+c.max(-1,keepdims=True)*.2)*(c.max(-1,keepdims=True)>5)
    wt=np.array([.6,1.0,.8]);d=(((c[:,:,None]-PAL)*wt)**2).sum(-1);return d.argmin(-1).astype(np.uint8)
if __name__=='__main__':
    fs=[0] if len(sys.argv)>1 else range(F)
    with Pool(min(4,len(fs))) as p: fr=p.map(frame,fs)
    im=Image.fromarray(np.concatenate(fr,1),'P');im.putpalette(PAL.astype(np.uint8).ravel().tolist());im.save('keeper.png',optimize=True)
    im.crop((0,0,N,N)).convert('RGB').resize((880,880),0).save('look.png')
