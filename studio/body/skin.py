"""One clean outer skin: triangles that see the outside -> signed distance on a grid -> groin smoothed -> marching cubes."""
import numpy as np,time,fast_simplification as fs
from scipy import ndimage as nd; from scipy.spatial import cKDTree
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
from groups import N; from vox import O,D,H,mesh; from rt import Scene,save
Z=np.load('parts.npz'); id={v:k for k,v in N.items()}; t=time.time(); rng=np.random.default_rng(3)
V,F=Z['v_'+id['skin']].astype(np.float64),Z['f_'+id['skin']]; e=id.get('ear')
if e: F=np.vstack([F,Z['f_'+e]+len(V)]); V=np.vstack([V,Z['v_'+e]])
T=V[F]; n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); ar=np.linalg.norm(n,axis=1)/2; n/=2*ar[:,None]+1e-12; c=T.mean(1); sc=rs.EmbreeScene(); TriangleMesh(sc,T.astype(np.float32)); see=np.zeros((2,len(F)),int)
for side in(0,1):
    m=n*(1-2*side)
    for k in range(20):
        d=rng.normal(size=m.shape); d/=np.linalg.norm(d,axis=1,keepdims=True); d=m*1.02+d; d/=np.linalg.norm(d,axis=1,keepdims=True); see[side]+=sc.run((c+m*.05).astype(np.float32),d.astype(np.float32),query='OCCLUDED')==-1 if False else (sc.run((c+m*.05).astype(np.float32),d.astype(np.float32),query='INTERSECT')<0)
flip=see[1]>see[0]; vis=np.maximum(see[0],see[1])>=2; print('outer',vis.mean(),'flipped',(flip&vis).sum(),time.time()-t); n[flip]*=-1
# dense samples of the outer surface
A=ar*vis; cnt=np.maximum(np.ceil(A/.9).astype(int),1)*vis; ix=np.repeat(np.arange(len(F)),cnt); u=rng.random((len(ix),2)); f=u.sum(1)>1; u[f]=1-u[f]; P=T[ix,0]+u[:,:1]*(T[ix,1]-T[ix,0])+u[:,1:]*(T[ix,2]-T[ix,0]); Nn=n[ix]; print(len(P),'samples'); tree=cKDTree(P)
ijk=np.floor((P-O)/H).astype(int); occ=np.zeros(D,bool); occ[tuple(np.clip(ijk,0,D-1).T)]=1; band=nd.binary_dilation(occ,iterations=3)
so=rs.EmbreeScene(); To=T[vis]; no=n[vis]; TriangleMesh(so,To.astype(np.float32))
st=3; ci=[np.arange(1,D[k],st) for k in range(3)]; G=np.stack(np.meshgrid(*ci,indexing='ij'),-1).reshape(-1,3); p=(O+(G+.5)*H+.013).astype(np.float32); vote=np.zeros(len(G))
for d in ([1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[.6,.6,.52],[-.6,.6,-.52]):
    d=np.tile(np.float32(d),(len(G),1)); h=so.run(p,d,query='INTERSECT'); k=h>=0; vote[k]+=np.where((no[h[k]]*d[k]).sum(1)>0,1,-1); vote[~k]-=1
vote=vote.reshape([len(c) for c in ci]); ins=np.repeat(np.repeat(np.repeat(vote>0,st,0),st,1),st,2)[:D[0],:D[1],:D[2]]; ins=np.pad(ins,[(0,D[k]-ins.shape[k]) for k in range(3)]); ins=nd.median_filter(ins.astype(np.uint8),3)>0; print('inside litres',ins.sum()*8e-6,time.time()-t)
S=np.where(ins,-9.,9.).astype(np.float32); q=np.argwhere(band); p=O+(q+.5)*H; dist,k=tree.query(p,k=12,workers=2); w=1/(dist+.5)**2; sgn=np.sign((np.einsum('ikj,ikj->ik',p[:,None]-P[k],Nn[k])*w).sum(1)); sgn[sgn==0]=1; far=dist[:,0]>3.4; sgn[far]=np.where(ins[tuple(q.T)][far],-1,1); S[tuple(q.T)]=sgn*np.minimum(dist[:,0],9); print('distance',time.time()-t)
S=nd.gaussian_filter(S,.6); solid=S<0; x=O[0]+(np.arange(D[0])+.5)*H; y=O[1]+(np.arange(D[1])+.5)*H; z=O[2]+(np.arange(D[2])+.5)*H
s=(slice(D[0]//2-75,D[0]//2+75),slice(0,130),slice(300,450)); X,Y,Zz=np.meshgrid(x[s[0]],y[s[1]],z[s[2]],indexing='ij'); sub=solid[s]; r=31.; op=nd.distance_transform_edt(sub)*H>r; op=nd.distance_transform_edt(~op)*H<=r; op=nd.distance_transform_edt(op)*H-nd.distance_transform_edt(~op)*H; op=-nd.gaussian_filter(op,2.8)
g=np.exp(-np.clip(np.abs(X)-34,0,None)**2/90)*np.exp(-np.clip(645-Zz,0,None)**2/200)*np.exp(-np.clip(Zz-800,0,None)**2/200)*np.exp(-np.clip(Y+92,0,None)**2/150); S[s]=S[s]*(1-g)+np.maximum(S[s],op)*g
gap=(4.5-np.abs(X))*1.; gap=np.where(Zz<752,gap,-9)+np.clip((752-Zz)/18,-9,0); S[s]=np.maximum(S[s],gap); S[s]=nd.gaussian_filter(S[s],.8)*np.clip(g*1.6,0,1)+S[s]*(1-np.clip(g*1.6,0,1))
np.save('sdf.npy',S.astype(np.float16)); V,F=mesh(-S,0.); lb,_=0,0
F=F[:,::-1]; import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components as cc; G=sp.coo_matrix((np.ones(len(F)),(F[:,0],F[:,1])),shape=(len(V),)*2); k,l=cc(G,directed=False); big=np.bincount(l).argmax(); F=F[l[F[:,0]]==big]; print('mesh',len(F),time.time()-t)
V,F=fs.simplify(V,F,target_reduction=1-90000/len(F),agg=4); u,inv=np.unique(F,return_inverse=True); V=V[u]; F=inv.reshape(-1,3); np.savez('skin_lo.npz',V=V.astype(np.float32),F=F.astype(np.int32)); print(len(F)); s=Scene([(V,F,(.8,.58,.47))])
save('preview_skin.jpg',np.hstack([s.shot((0,-90,815),720,380,880),s.shot((0,-90,1540),230,600,880),s.shot((0,-90,1540),230,440,880,yaw=.9),s.shot((0,-90,800),360,440,880)]))
