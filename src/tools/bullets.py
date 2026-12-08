# Renders fx/bullets.png: the projectile sheet (4 cells: orb, kunai, comet tracer, beam).
# Channels: R = brightness (dark outline ring for contrast), G = white-hot core, A = shape. The game tints per shot.
import numpy as np
from PIL import Image
N=128; SS=4; M=N*SS
yy,xx=np.mgrid[0:M,0:M]; u=(xx+.5)/M*2-1; v=(yy+.5)/M*2-1   # v<0 is the front of the shot
def cell(d, core, outline=.07, edge=.035):
    a=np.clip(.5-d/edge,0,1); rim=np.clip((d+outline)/outline,0,1)
    return 1-.72*np.clip((rim-.55)/.45,0,1), core*a, a
out=[]
r=np.hypot(u,v); out.append(cell(r-.82, np.clip(1-r/.42,0,1)**1.5))                                   # 0 orb
w=np.where(v<0,.62*(1+v)**.9,.62*np.sqrt(np.clip(1-(v/.92)**2,0,1)))
out.append(cell(np.maximum(np.abs(u)-w,np.abs(v)-.95), np.clip(1-np.hypot(u/.26,(v-.12)/.48),0,1)**1.4))  # 1 kunai
head=np.hypot(u/.8,(v+.6)/.36)-1; tw=.7*np.clip(1-(v+.6)/1.5,0,1); tail=np.where(v>-.6,np.abs(u)-tw,9)
l,c,a=cell(np.minimum(head*.4,tail),np.clip(1-np.hypot(u/.38,(v+.58)/.3),0,1),outline=1e-4)
a=a*np.where(v>-.6,np.clip(1-(v+.6)/1.5,0,1)**1.2,1); out.append((np.ones_like(l),c,a))             # 2 comet tracer
l,c,a=cell(np.maximum(np.abs(u)-.7,np.abs(v)-.93),np.clip(1-np.abs(u)/.4,0,1),outline=1e-4)
a=a*np.clip((.97-np.abs(v))/.25,0,1); out.append((np.ones_like(l),c*.9,a))                          # 3 beam
img=np.zeros((M,M*4,4))
for i,(l,c,a) in enumerate(out): img[:,i*M:(i+1)*M,0]=l; img[:,i*M:(i+1)*M,1]=c; img[:,i*M:(i+1)*M,3]=a
Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8),'RGBA').resize((N*4,N),Image.LANCZOS).save(__import__('os').path.join(__import__('os').path.dirname(__file__),'../../fx/bullets.png'))
