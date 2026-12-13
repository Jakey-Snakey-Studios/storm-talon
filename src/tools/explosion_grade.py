# Storm Talon explosion grade (adapted from major-invasion/tools/explosion_grade.py): heat-ramp the flame, smoothstep alpha, pack 6x6 atlases
import sys, numpy as np
from PIL import Image
D, OUT = sys.argv[1], sys.argv[2]
fr=[np.asarray(Image.open(D+f'/f_{f:04d}.png').convert('RGBA')).astype(np.float32)/255 for f in range(3,39)]
L=[0.3*f[...,0]+0.59*f[...,1]+0.11*f[...,2] for f in fr]
w=[np.clip((f[...,0]-f[...,2])*3,0,1) for f in fr]
gmax=max(float((l*ww).max()) for l,ww in zip(L,w))
stops=np.array([0,0.25,0.5,0.75,0.9,1.0]);cols=np.array([[0.07,0.065,0.06],[0.45,0.06,0.02],[0.95,0.32,0.05],[1,0.62,0.16],[1,0.85,0.45],[1,0.97,0.82]])
yy,xx=np.mgrid[0:256,0:256];rr=np.hypot(xx-127.5,yy-127.5)/128;vig=np.clip((1-rr)/0.22,0,1);vig=vig*vig*(3-2*vig)
out=[]
for f,l,ww in zip(fr,L,w):
    h=np.clip(l*ww/gmax,0,1)**2.4
    c=np.stack([np.interp(h,stops,cols[:,k]) for k in range(3)],-1)
    smoke=np.stack([np.full_like(l,0.13)+l*0.32]*3,-1)
    m=np.clip(ww*1.6,0,1)[...,None]
    rgb=smoke*(1-m)+c*m
    a0=np.clip((f[...,3]-0.05)/0.3,0,1);a0=a0*a0*(3-2*a0);a=np.clip(a0+h*0.3*a0,0,1)*vig
    out.append(np.dstack([rgb,a]))
N=6;S=256;atl=np.zeros((N*S,N*S,4),np.float32)
for i,o in enumerate(out):atl[(i//N)*S:(i//N+1)*S,(i%N)*S:(i%N+1)*S]=o
im=Image.fromarray((atl*255).astype(np.uint8),'RGBA')
im.resize((6*192,6*192),Image.LANCZOS).save(OUT+'/explflip.webp',quality=82,method=6)
im.resize((6*112,6*112),Image.LANCZOS).save(OUT+'/explflip_s.webp',quality=80,method=6)
bg=Image.new('RGBA',im.size,(92,104,70,255));bg.alpha_composite(im);bg.resize((768,768)).save(sys.argv[3])
print('ok', gmax)
