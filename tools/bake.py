import os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1])
os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np
from embreex import rtcore_scene as rt
from embreex.mesh_construction import TriangleMesh
from scipy.ndimage import gaussian_filter
import time
t=time.time()
raw=np.fromfile('.cache/geometry.bin',dtype='f').reshape(-1,12)
raw=raw[np.isfinite(raw).all(1)]
print(len(raw),np.mean(raw[:,9:],axis=0))
s=rt.EmbreeScene()
m=TriangleMesh(s,raw[:,:9].reshape(-1,3,3).copy())
def unit(v):
 return v/np.maximum(1.e-8,np.sqrt((v*v).sum(axis=-1,keepdims=True)))
def dot(v,w):return (v*w).sum(axis=-1)
sun=unit(np.array([1,.343,-.364],'f'))
solar=np.array([17,8.07,2.52],'f')/np.pi
sky=np.array([1.1,1.48,2.1],'f')
land=np.array([.42,.33,.225],'f')
n=int(os.environ.get('MILL_SAMPLES','192'))
q=np.arange(n,dtype='f')+.5
a=q*2.399963
y=2*q/n-1
r=np.sqrt(1-y*y)
dirs=np.stack([r*np.cos(a),y,r*np.sin(a)],axis=1)
# 64 by 48 by 64 probes, across three levels, the roof and the stairwell.
grid=(64,48,64)
points=np.mgrid[0:grid[0],0:grid[1],0:grid[2]][::-1].reshape(3,-1).T.astype('f')
points[:,1]+=.40/(4.55/12)*np.floor(points[:,1]/12)
points=(points+.5)*np.array([.375,4.55/12,.375],'f')+np.array([-18,0,-14],'f')
rng=np.random.default_rng(77)
def integrate(pts):
 b=len(pts)
 rot=rng.random((b,1),dtype=np.float32)*2*np.pi
 c=np.cos(rot);ss=np.sin(rot)
 d=np.broadcast_to(dirs,(b,n,3)).copy()
 d[:,:,0]=dirs[:,0]*c-dirs[:,2]*ss
 d[:,:,2]=dirs[:,0]*ss+dirs[:,2]*c
 d=d.reshape(-1,3)
 p=pts.repeat(n,0)
 hit=s.run(p,d,output=1)
 distance=hit['tfar']
 ok=hit['primID']>=0
 normal=unit(hit['Ng'][ok])
 normal*=np.where(dot(normal,d[ok])[:,None]>0,-1.,1.).astype('f')
 rho=raw[hit['primID'][ok],9:]
 point=p[ok]+d[ok]*distance[ok,None]+normal*.003
 lit=s.run(point,np.broadcast_to(sun,point.shape).copy())==-1
 value=solar*(np.maximum(0,dot(sun,normal))*lit)[:,None]
 # Diffuse next-event sample toward the sky and an additional sun bounce
 r=unit(normal+dirs[rng.integers(n,size=len(normal))])
 hit2=s.run(point,r,output=1)
 ids=hit2['primID']
 h2=ids!=-1
 incoming=np.where(r[:,1:2] >0,sky,land)
 n2=unit(hit2['Ng'][h2])
 n2*=np.where(dot(n2,r[h2])[:,None]>0,-1.,1.).astype('f')
 p2=point[h2]+r[h2]*hit2['tfar'][h2,None]+n2*.003
 lit2=s.run(p2,np.broadcast_to(sun,p2.shape).copy())==-1
 incoming[h2]=raw[ids[h2],9:]*(.16+solar*(np.maximum(0,dot(n2,sun))*lit2)[:,None])
 value+=incoming
 rad=np.where(d[:,1:2]>0,sky,land)
 rad[ok]=rho*value
 weights=np.maximum(0,np.concatenate([d,-d],1)).reshape(b,n,6)
 return np.matmul(weights.transpose(0,2,1),rad.reshape(b,n,3))*(4./n)
cubes=[]
for i in range(0,len(points),256):
 cubes.append(integrate(points[i:i+256]))
 if i%2048==0: print('probes',i, 'time',int(time.time()-t),flush=True)
ir=np.concatenate(cubes).reshape((*grid,6,3))
ir=gaussian_filter(ir,(.64,.47,.64,0,0))
print('irradiance',ir.min(),ir.max(),ir.mean((0,1,2)))
packed=np.clip(np.sqrt(ir/2.3)*255,0,255).astype('u1')
packed.transpose(3,0,1,2,4).copy().tofile('assets/indirect.bin')
print('done',time.time()-t)
