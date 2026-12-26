"""Quick ray-traced previews with embree."""
import numpy as np
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
class Scene:
    def __init__(s,meshes):  # [(V,F,color per part or per vertex)]
        s.V=np.vstack([m[0] for m in meshes]).astype(np.float32); o=np.cumsum([0]+[len(m[0]) for m in meshes]); s.F=np.vstack([m[1]+k for m,k in zip(meshes,o)]).astype(np.int32); s.C=np.vstack([np.broadcast_to(np.asarray(m[2],np.float32),(len(m[0]),3)) for m in meshes]); s.sc=rs.EmbreeScene(); TriangleMesh(s.sc,s.V[s.F])
        a=s.V[s.F]; n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); vn=np.zeros_like(s.V); [np.add.at(vn,s.F[:,k],n) for k in range(3)]; s.N=vn/(np.linalg.norm(vn,axis=1,keepdims=True)+1e-9)
    def hit(s,o,d): return s.sc.run(o.astype(np.float32),d.astype(np.float32),query='INTERSECT',output=True)
    def shot(s,center,width,W,H,yaw=0,pitch=0,bg=(.03,.16,.17)):
        cy,sy,cp,sp=np.cos(yaw),np.sin(yaw),np.cos(pitch),np.sin(pitch); f=np.array([-sy*cp,cy*cp,-sp]); r=np.array([cy,sy,0.]); u=np.cross(r,f); u*=np.sign(u[2]) or 1
        X,Y=np.meshgrid((np.arange(W)+.5)/W-.5,(.5-(np.arange(H)+.5)/H)*H/W); P=np.asarray(center)+width*(X[...,None]*r+Y[...,None]*u)-f*3000; o=P.reshape(-1,3); d=np.broadcast_to(f,o.shape); q=s.hit(o,d); g=q['primID']; ok=g>=0; img=np.tile(np.array(bg,np.float32),(W*H,1))
        fc=s.F[g[ok]]; uu,vv=q['u'][ok][:,None],q['v'][ok][:,None]; w=1-uu-vv; n=s.N[fc[:,0]]*w+s.N[fc[:,1]]*uu+s.N[fc[:,2]]*vv; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; n*=-np.sign((n*f).sum(1,keepdims=True)); c=s.C[fc[:,0]]*w+s.C[fc[:,1]]*uu+s.C[fc[:,2]]*vv
        L=(-f*.75+u*.55-r*.4); L/=np.linalg.norm(L); k=.3+.75*np.clip((n*L).sum(1),0,1)+.25*np.clip((n*(r*.8-f*.2)).sum(1),0,1)*.6; h=L-f; h/=np.linalg.norm(h); sp_=np.clip((n*h).sum(1),0,1)**40*.25; img[ok]=c*k[:,None]+sp_[:,None]; return (np.clip(img,0,1)**(1/1.9)*255).astype(np.uint8).reshape(H,W,3)
def save(p,im):
    import imageio.v3 as iio; iio.imwrite(p,im,quality=85)
