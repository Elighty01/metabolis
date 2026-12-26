"""Solid voxels from closed meshes (rays along y, exact depth), the smoothed skin, and the layer of fat between skin and muscle."""
import numpy as np,json,time
from scipy import ndimage as nd
from skimage import measure
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
from groups import L,N
Z=np.load('parts.npz'); H=2.0; O=np.array([-336.,-246.,-20.]); D=np.array([336,149,834])
def fill(V,F,h=H,pad=1):
    """coverage 0..1 of the voxels in the part's box, and the box"""
    lo=np.maximum(np.floor((V.min(0)-O)/h).astype(int)-pad,0); hi=np.minimum(np.ceil((V.max(0)-O)/h).astype(int)+pad+1,D); n=hi-lo; sc=rs.EmbreeScene(); TriangleMesh(sc,V[F].astype(np.float32))
    X=O[0]+(np.arange(lo[0],hi[0])+.5)*h+.0137; Zz=O[2]+(np.arange(lo[2],hi[2])+.5)*h+.0171; gx,gz=np.meshgrid(X,Zz,indexing='ij'); m=gx.size; o=np.stack([gx.ravel(),np.full(m,O[1]-50.),gz.ravel()],1).astype(np.float32); d=np.tile(np.float32([0,1,0]),(m,1)); cov=np.zeros((m,n[1]),np.float32); act=np.arange(m); sign=1.; base=o[:,1].copy(); y0=O[1]+lo[1]*h
    for it in range(60):
        if not len(act): break
        q=sc.run(o[act],d[act],query='INTERSECT',output=True); ok=q['primID']>=0; act=act[ok]; t=q['tfar'][ok]
        if not len(act): break
        y=o[act,1]+t; k=(y-y0)/h; i=np.arange(n[1])[None]; cov[act]+=sign*np.clip(i+1-k[:,None],0,1); o[act,1]=y+2e-3; sign=-sign
    cov=np.clip(cov,0,1); return cov.reshape(n[0],n[2],n[1]).transpose(0,2,1),lo,hi
def add(A,c,lo,hi): s=A[lo[0]:hi[0],lo[1]:hi[1],lo[2]:hi[2]]; np.maximum(s,c,out=s)
def mesh(A,level=.5): V,F,_,_=measure.marching_cubes(A,level); return (O+(V+.5)*H).astype(np.float32),F[:,::-1].astype(np.int32)
if __name__=='__main__':
    t=time.time(); id={v:k for k,v in N.items()}
    sk=np.zeros(D,np.float32); add(sk,*fill(Z['v_'+id['skin']],Z['f_'+id['skin']])); print('shell',sk.sum()*8e-6,'litres')
    out=nd.label(sk<.5)[0]; body=(out!=out[0,0,0]); print('solid',body.sum()*8e-6,'litres')
    solid=np.where(body&(sk<.5),1,sk) 
    x=O[0]+(np.arange(D[0])+.5)*H; y=O[1]+(np.arange(D[1])+.5)*H; z=O[2]+(np.arange(D[2])+.5)*H
    # smooth the groin: rebuild that box from the shape without it
    bx=(np.abs(x)<44)[:,None,None]&(y<-96)[None,:,None]&((z>640)&(z<812))[None,None]
    r=int(26/H); g=np.ogrid[-r:r+1,-r:r+1,-r:r+1]; ball=(g[0]**2+g[1]**2+g[2]**2)<=r*r; s=(slice((D[0]//2)-60,(D[0]//2)+60),slice(0,120),slice(310,440)); sub=solid[s]>.5; op=nd.distance_transform_edt(sub)>r; op=nd.distance_transform_edt(~op)<=r; b=bx[s]; sm=nd.gaussian_filter(np.where(b,op&sub,sub).astype(np.float32),3.2); w=nd.gaussian_filter(b.astype(np.float32),3); solid[s]=solid[s]*(1-w)+sm*w
    ear=id.get('ear'); 
    if ear: add(solid,*fill(Z['v_'+ear],Z['f_'+ear]))
    np.save('solid.npy',(solid*255).astype(np.uint8)); V,F=mesh(nd.gaussian_filter(solid,.75)); np.savez('skin.npz',V=V,F=F); print('skin mesh',len(F),time.time()-t)
    inner=np.zeros(D,np.float32); cav=np.zeros(D,bool)
    for i,l in L.items():
        if l and l[0]!='skin': add(inner,*fill(Z['v_'+i],Z['f_'+i]))
    np.save('inner.npy',(inner*255).astype(np.uint8)); print('inside',inner.sum()*8e-6,'litres',time.time()-t)
