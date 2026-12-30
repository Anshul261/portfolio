"""Original loop: A minor, 100 BPM, 16 bars. Everything is computed circularly so the loop has no seam."""
import numpy as np
from scipy.signal import butter,sosfilt,lfilter
from scipy.io import wavfile
SR=44100;BPM=100;beat=60/BPM;BARS=16;L=int(round(BARS*4*beat*SR));T=np.arange(L)/SR;rng=np.random.default_rng(4)
hz=lambda m:440*2**((m-69)/12)
def saw(f,n,ph=0):  # polyBLEP saw, no harsh aliasing
    f=np.broadcast_to(f,(n,)).astype(float);dt=f/SR;p=(ph+np.cumsum(dt))%1;y=2*p-1
    a=p<dt;t=p[a]/dt[a];y[a]-=t+t-t*t-1;b=p>1-dt;t=(p[b]-1)/dt[b];y[b]-=t*t+t+t+1;return y
def add(buf,at,y): buf[(int(round(at*SR))+np.arange(len(y)))%L]+=y
def circ(fn,x): return fn(np.concatenate([x,x]))[L:]
def lp(x,f,o=2): return circ(lambda s:sosfilt(butter(o,f,'low',fs=SR,output='sos'),s),x)
def hp(x,f): return circ(lambda s:sosfilt(butter(2,f,'high',fs=SR,output='sos'),s),x)
def ladder(x,cut,res):  # resonant filter with a moving cutoff, processed in short blocks
    def run(s):
        c=np.concatenate([cut,cut]);out=np.empty_like(s);z=np.zeros((2,2));B=64
        for i in range(0,len(s),B):
            w=2*np.pi*c[i]/SR;al=np.sin(w)/(2*res);cw=np.cos(w);a0=1+al
            b=np.array([(1-cw)/2,1-cw,(1-cw)/2])/a0;a=np.array([1,-2*cw/a0,(1-al)/a0]);y=s[i:i+B]
            for k in(0,1): y,z[k]=lfilter(b,a,y,zi=z[k])
            out[i:i+B]=y
        return out
    return run(np.concatenate([x,x]))[L:]
def env(n,a,r):
    e=np.ones(n);A=int(a*SR);R=int(r*SR);e[:A]=.5-.5*np.cos(np.pi*np.arange(A)/A);e[-R:]*=.5+.5*np.cos(np.pi*np.arange(R)/R);return e
# two bars per chord:  Am  F  Dm  Em | Am  F  C  G
CH=[(33,[57,60,64,71]),(29,[57,60,65,69]),(26,[57,62,65,72]),(28,[55,59,64,71]),(33,[57,60,64,71]),(29,[57,60,65,69]),(36,[55,60,64,71]),(31,[55,59,62,69])]
bass=np.zeros(L);arp=np.zeros(L);pad=np.zeros((2,L));lead=np.zeros(L);kick=np.zeros(L);snr=np.zeros(L);sub=np.zeros(L)
for c,(root,ns) in enumerate(CH):
    t0=c*8*beat
    for k in range(16):  # pulsing eighth-note bass
        m=root+(12 if k%8==6 else 0);n=int(.27*SR);y=sum(saw(hz(m)*d,n,rng.random()) for d in(.996,1.004))*env(n,.004,.09)*(1 if k%2==0 else .72);add(bass,t0+k*beat/2,y)
    n=int(8*beat*SR);add(sub,t0,np.sin(2*np.pi*hz(root+(12 if root<28 else 0))*np.arange(n)/SR)*env(n,.03,.08))
    pat=[0,2,1,3,2,1,3,2, 0,3,1,2,3,1,2,1]
    for k in range(32):
        m=ns[pat[k%16]]+(12 if k%16 in(3,11,14) else 0);n=int(.15*SR);t=np.arange(n)/SR
        add(arp,t0+k*beat/4,(saw(hz(m),n,rng.random())+.6*saw(hz(m)*1.006,n,rng.random()))*np.exp(-t*15)*env(n,.003,.03)*(1 if k%4==0 else .7))
    for m in ns:
        n=int(8.8*beat*SR)
        for ch in(0,1):
            y=sum(saw(hz(m)*(1+d+.0012*np.sin(2*np.pi*(.19+.07*i)*np.arange(n)/SR+i+ch*2)),n,rng.random()) for i,d in enumerate((-.006,-.002,.003,.007)))
            add(pad[ch],t0,y*env(n,1.3*beat,1.5*beat))
# slow melody over the second half
mel=[(32,3,76),(35,1,74),(36,3,72),(39,1,71),(40,4,69),(44,2,72),(46,2,76),(48,3,79),(51,1,76),(52,4,74),(56,3,71),(59,1,67),(60,4,71)]
for b,d,m in mel:
    n=int((d*beat+.25)*SR);t=np.arange(n)/SR;f=hz(m)*(1+.0035*np.sin(2*np.pi*4.8*t)*np.clip(t-.35,0,.5)*2)*(1-.02*np.exp(-t*28))
    add(lead,b*beat,(saw(f,n)+saw(f*1.005,n,.3)+.5*saw(f/2,n,.6))*env(n,.07,.24))
for b in range(64):
    t=np.arange(int(.38*SR))/SR;add(kick,b*beat,np.sin(2*np.pi*(46*t+4.2*(1-np.exp(-t*34))))*np.exp(-t*9.5)*(.75 if b<16 else 1))
    if b>=32 and b%4==2:
        t=np.arange(int(.3*SR))/SR;add(snr,b*beat,rng.normal(size=len(t))*np.exp(-t*17)*.5+np.sin(2*np.pi*185*t)*np.exp(-t*24)*.6)
pos=T/T[-1]
side=1-.55*np.exp(-((T%beat))/.13)*(1-np.exp(-(T%beat)/.004))      # everything breathes with the kick
bass=ladder(bass,190+330*(.5-.5*np.cos(2*np.pi*pos*2))+260*np.exp(-(T%(beat/2))/.07),1.5)
arp=ladder(arp,650+1900*(.5-.5*np.cos(2*np.pi*(pos-.06))),1.7)
pad=np.stack([hp(lp(p,1500),170) for p in pad]);lead=hp(lp(lead,1900),220);snr=hp(lp(snr,4200),160)
rms=lambda x:x/np.sqrt((x**2).mean())
build=.55+.45*np.clip((.5-.5*np.cos(2*np.pi*(pos-.1)))*1.4,0,1)
kick/=abs(kick).max();lead/=abs(lead).max();snr/=abs(snr).max()
arp=rms(arp)*.052*build
d=int(.75*beat*SR);al,ar=arp.copy(),arp*.75
for k in range(1,6): (ar if k%2 else al)[:]+=np.roll(arp,d*k)*.5**k
dry=np.stack([al,ar])+rms(pad.mean(0))*0+pad/np.sqrt((pad**2).mean())*.062*build
mono=rms(bass)*.105*side+rms(sub)*.05*side+kick*.34+lead*.13+snr*.09
n=int(3.2*SR);t=np.arange(n)/SR
wet=[]
for ch in(0,1):
    ir=rng.normal(size=n)*np.exp(-t*2.1)*np.clip(t/.02,0,1);ir=sosfilt(butter(1,[220,3600],'band',fs=SR,output='sos'),ir);ir/=np.sqrt((ir**2).sum())
    send=dry[ch]*.8+lead*.15+snr*.16;wet.append(np.fft.irfft(np.fft.rfft(send)*np.fft.rfft(ir,L),L))
mix=dry*side+mono+np.stack(wet)*.42*(.4+.6*side)
mix=np.tanh(mix*1.25)/1.25;mix*=.7/abs(mix).max()
pre=int(.25*SR);out=np.concatenate([mix[:,-pre:],mix,mix[:,:pre]],1).T   # padding hides encoder gaps
wavfile.write('loop.wav',SR,(out*32767).astype(np.int16))
print('loop seconds',L/SR,'seam jump',abs(mix[:,0]-mix[:,-1]).max(),'typical step',np.abs(np.diff(mix)).mean(),'dc',mix.mean())
f=np.fft.rfftfreq(L,1/SR);P=(np.abs(np.fft.rfft(mix.mean(0)))**2);
for a,b in((20,120),(120,400),(400,2000),(2000,6000),(6000,20000)):print(a,b,round(10*np.log10(P[(f>=a)&(f<b)].sum()/P.sum()),1),'dB')
