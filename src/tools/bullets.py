# Renders fx/bullets.png: the projectile sheet (4 cells: tracer slug, heavy shell, comet tracer, beam).
# Channels: R = brightness (dark outline ring for contrast), G = white-hot core, A = shape. The game tints per shot.
import numpy as np
from PIL import Image
N=128; SS=4; M=N*SS
yy,xx=np.mgrid[0:M,0:M]; u=(xx+.5)/M*2-1; v=(yy+.5)/M*2-1   # v<0 is the front of the shot
def cell(d, core, outline=.07, edge=.035):
    a=np.clip(.5-d/edge,0,1); rim=np.clip((d+outline)/outline,0,1)
    return 1-.72*np.clip((rim-.55)/.45,0,1), core*a, a
out=[]
seg=np.clip(v,-.62,.62); d0=np.hypot(u,v-seg)-.3
out.append(cell(d0, np.clip(1-np.hypot(u/.16,(v+.25)/.62),0,1)**1.3, outline=.12))                     # 0 tracer slug (capsule, hot front)
d1=np.hypot(u/.5,(v+.05)/.85)-1
out.append(cell(d1*.45, np.clip(1-np.hypot(u/.24,(v+.3)/.42),0,1)**1.3, outline=.12))                  # 1 heavy shell
head=np.hypot(u/.8,(v+.6)/.36)-1; tw=.7*np.clip(1-(v+.6)/1.5,0,1); tail=np.where(v>-.6,np.abs(u)-tw,9)
l,c,a=cell(np.minimum(head*.4,tail),np.clip(1-np.hypot(u/.38,(v+.58)/.3),0,1),outline=1e-4)
a=a*np.where(v>-.6,np.clip(1-(v+.6)/1.5,0,1)**1.2,1); out.append((np.ones_like(l),c,a))             # 2 comet tracer
l,c,a=cell(np.maximum(np.abs(u)-.7,np.abs(v)-.93),np.clip(1-np.abs(u)/.4,0,1),outline=1e-4)
a=a*np.clip((.97-np.abs(v))/.25,0,1); out.append((np.ones_like(l),c*.9,a))                          # 3 beam
img=np.zeros((M,M*4,4))
for i,(l,c,a) in enumerate(out): img[:,i*M:(i+1)*M,0]=l; img[:,i*M:(i+1)*M,1]=c; img[:,i*M:(i+1)*M,3]=a
Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8),'RGBA').resize((N*4,N),Image.LANCZOS).save(__import__('os').path.join(__import__('os').path.dirname(__file__),'../../fx/bullets.png'))
