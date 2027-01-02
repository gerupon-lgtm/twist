# Draws the title background: python3 tools/draw-title-mountains.py (numpy, Pillow)
import numpy as np
from PIL import Image,ImageFilter
N=2048;rng=np.random.default_rng(21)
def noise(f):
    g=rng.random((f+1,f+1));g[-1]=g[0];g[:,-1]=g[:,0];x=np.linspace(0,f,N,endpoint=False);i=x.astype(int);t=x-i;t=t*t*t*(t*(t*6-15)+10)
    a=g[i][:,i]*(1-t)+g[i][:,i+1]*t;b=g[i+1][:,i]*(1-t)+g[i+1][:,i+1]*t;return a*(1-t[:,None])+b*t[:,None]
h=np.zeros((N,N));amp=1;w=np.ones((N,N))
for f in (5,10,20,40,80,160,320):
    r=(1-np.sqrt((2*noise(f)-1)**2+.004))**2;h+=amp*r*w;w=np.clip(r*1.5,0,1);amp*=.43
h=(h-h.min())/(h.max()-h.min());y=np.arange(N)/N
# a low foreground valley rising to a high range
h=h**1.35*(60+270*np.clip((y-.08)/.42,0,1)**1.1)[:,None]
gy,gx=np.gradient(h);n=np.stack([-gx,-gy,np.full_like(h,1.0)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
sun=np.array([.78,-.30,.52]);sun/=np.linalg.norm(sun);lit=np.clip((n*sun).sum(-1),0,1)
slope=n[...,2];line=52+40*noise(24);snow=np.clip((h-line)/38,0,1)*np.clip((slope-.40)/.20,0,1)
rock=np.array([92,104,122]);low=np.array([58,86,78]);k=np.clip((h-30)/90,0,1)[...,None];base=low*(1-k)*(.72+.5*noise(300)*noise(150)*2)[...,None]+rock*k;base=base*(1-snow[...,None])+np.array([244,249,255])*snow[...,None]
amb=np.array([.42,.54,.72]);warm=np.array([.95,.74,.48]);col=base*(amb+warm*lit[...,None])
W,H=1800,1400;hor=800;img=np.zeros((H,W,3));v=np.linspace(0,1,H)[:,None]
stops=[(0,(120,186,219)),(.25,(172,214,231)),(.42,(231,233,224)),(.57,(255,214,166)),(1,(255,208,160))]
for c in range(3):img[...,c]=np.interp(v,[s[0] for s in stops],[s[1][c] for s in stops])
yy,xx=np.mgrid[0:H,0:W];d=np.hypot(xx-1150,yy-690);glow=np.exp(-(d/260)**2)*.55+np.exp(-(d/70)**2)*.5;img=img*(1-np.clip(glow,0,1)[...,None])+np.array([255,246,220])*np.clip(glow,0,1)[...,None]
ybuf=np.full(W,H);cam=190;fog=np.array([244,224,196]);X=np.arange(W);z=70.;scale=1000
while z<1950:
    px=(1024+(X-W/2)/scale*z*1.0);ix=np.mod(px,N).astype(int);iz=int(z)%N
    hh=h[iz,ix];sy=(cam-hh)/z*scale*1.55+hor;sy=np.clip(sy,0,H).astype(int);f=1-np.exp(-(max(z-250,0)/1500)**1.4);c=col[iz,ix]*(1-f)+fog*f
    vis=np.where(sy<ybuf)[0]
    for x in vis:img[sy[x]:ybuf[x],x]=c[x]
    ybuf=np.minimum(ybuf,sy);z+=max(.7,z*.0016)
im=Image.fromarray(np.clip(img,0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(.7));im.save('public/title-mountains.webp',quality=82,method=6)
