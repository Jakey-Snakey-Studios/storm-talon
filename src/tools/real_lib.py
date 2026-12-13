# shared helpers for the Red Rock strip bake (Storm Talon): DEM mosaic and local metric coordinates
import json, math, numpy as np
from PIL import Image
Z=15
R=json.load(open('route.json')); LAT0,LON0,KX,KY=R['lat0'],R['lon0'],R['kx'],R['ky']
x0,x1,y0,y1=map(int,open('dem/range.txt').read().split())
def dem_mosaic():
    W=(x1-x0+1)*256; H=(y1-y0+1)*256; E=np.zeros((H,W),np.float32)
    for x in range(x0,x1+1):
        for y in range(y0,y1+1):
            a=np.asarray(Image.open(f'dem/{x}_{y}.png').convert('RGB')).astype(np.float32)
            E[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    return E
def ll_to_px(lat,lon):  # mosaic pixel coords (float)
    n=2**Z; fx=(lon+180)/360*n; r=np.radians(lat); fy=(1-np.log(np.tan(r)+1/np.cos(r))/np.pi)/2*n
    return (fx-x0)*256,(fy-y0)*256
def m_to_ll(e,nn): return nn/KY+LAT0, e/KX+LON0
def ll_to_m(lat,lon): return (lon-LON0)*KX,(lat-LAT0)*KY
def bilinear(A,px,py):
    px=np.clip(px,0,A.shape[1]-1.001); py=np.clip(py,0,A.shape[0]-1.001); ix=px.astype(int); iy=py.astype(int); fx=px-ix; fy=py-iy
    return (A[iy,ix]*(1-fx)*(1-fy)+A[iy,ix+1]*fx*(1-fy)+A[iy+1,ix]*(1-fx)*fy+A[iy+1,ix+1]*fx*fy)
