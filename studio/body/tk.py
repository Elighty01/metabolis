"""Small sculpting kit: distance fields on a grid -> light meshes with colour, shade and part numbers."""
import numpy as np, time
from scipy import ndimage as nd; from scipy.spatial import cKDTree
from skimage import measure
import fast_simplification as fs
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
F32=np.float32
def hexc(s): s=s.lstrip('#'); return np.array([int(s[i:i+2],16)/255 for i in (0,2,4)])
class Grid:
    def __init__(s,lo,hi,h): s.lo=np.array(lo,F32); s.h=h; s.n=(np.ceil((np.array(hi)-s.lo)/h)).astype(int)+1; s.ax=[s.lo[k]+np.arange(s.n[k],dtype=F32)*h for k in range(3)]
    def pts(s): return np.stack(np.meshgrid(*s.ax,indexing='ij'),-1)
    def full(s,v=9.): return np.full(s.n,v,F32)
    def box(s,a,b): i=np.clip(np.floor((np.array(a)-s.lo)/s.h).astype(int),0,s.n-1); j=np.clip(np.ceil((np.array(b)-s.lo)/s.h).astype(int)+1,1,s.n); return tuple(slice(p,q) for p,q in zip(i,j))
    def sub(s,sl): return np.meshgrid(*[a[q] for a,q in zip(s.ax,sl)],indexing='ij',sparse=True)
    def noise(s,scale,seed=0,rough=.5): 
        r=np.random.default_rng(seed); out=np.zeros(s.n,F32); amp=1.
        for o in range(3):
            c=np.maximum((s.n*s.h/scale).astype(int)+3,2); g=r.normal(size=c).astype(F32); z=[np.linspace(0,1,n)*(k-1.001) for n,k in zip(s.n,c)]; out+=amp*nd.map_coordinates(g,np.stack(np.meshgrid(*z,indexing='ij')),order=1,mode='nearest').astype(F32) if s.n.prod()<9e6 else 0; amp*=rough; scale/=2.1
        return nd.gaussian_filter(out,1.)
def spline(P,n=None,step=.05,closed=False):
    from scipy.interpolate import splprep,splev
    P=np.array(P,float); 
    if closed: P=np.vstack([P,P[:1]])
    k=min(3,len(P)-1); tck,_=splprep(P.T,s=0,k=k,per=closed); u=np.linspace(0,1,400); C=np.array(splev(u,tck)).T; L=np.linalg.norm(np.diff(C,axis=0),axis=1).sum(); n=n or max(int(L/step),4); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; q=np.interp(np.linspace(0,s[-1],n),s,u); return np.array(splev(q,tck)).T
def tube(G,F,P,r,smooth=0.):
    """union of a tube along points P (radius r, number or one per point) into field F"""
    P=np.asarray(P,float); r=np.broadcast_to(np.asarray(r,float),(len(P),))
    for a,b,ra,rb in zip(P[:-1],P[1:],r[:-1],r[1:]):
        m=max(ra,rb)+4*G.h+smooth; sl=G.box(np.minimum(a,b)-m,np.maximum(a,b)+m); X,Y,Z=G.sub(sl); d=b-a; L2=d@d+1e-12; t=np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1]+(Z-a[2])*d[2])/L2,0,1); q=np.sqrt((X-a[0]-t*d[0])**2+(Y-a[1]-t*d[1])**2+(Z-a[2]-t*d[2])**2)-(ra+(rb-ra)*t); F[sl]=smin(F[sl],q.astype(F32),smooth) if smooth else np.minimum(F[sl],q)
    return F
def ball(G,F,c,r,smooth=0.,sq=(1,1,1)):
    c=np.asarray(c,float); sq=np.asarray(sq,float); m=r*max(sq)+4*G.h+smooth; sl=G.box(c-m,c+m); X,Y,Z=G.sub(sl); q=(np.sqrt(((X-c[0])/sq[0])**2+((Y-c[1])/sq[1])**2+((Z-c[2])/sq[2])**2)-r)*min(sq); F[sl]=smin(F[sl],q.astype(F32),smooth) if smooth else np.minimum(F[sl],q); return F
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def mesh(G,F,tris,level=0.,keep=None):
    """surface where F = level (inside is negative), thinned to about `tris` triangles"""
    tris=int(tris*.74) if tris else tris
    f=np.pad(F,1,constant_values=9.); V,T,_,_=measure.marching_cubes(f,level); V=(G.lo+(V-1)*G.h).astype(F32); T=T.astype(np.int32)
    if tris and len(T)>tris: V,T=fs.simplify(V,T,target_reduction=1-tris/len(T),agg=6); u,i=np.unique(T,return_inverse=True); V,T=V[u],i.reshape(-1,3).astype(np.int32)
    a=V[T]; vol=np.einsum('ij,ij->',a[:,0],np.cross(a[:,1],a[:,2]))/6; return V,(T if vol>0 else T[:,::-1])
def normals(V,T): a=V[T]; n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); o=np.zeros_like(V); [np.add.at(o,T[:,k],n) for k in range(3)]; return o/(np.linalg.norm(o,axis=1,keepdims=True)+1e-12)
def ao(V,N,occ,maxd,rays=48,seed=1):
    rng=np.random.default_rng(seed); sc=rs.EmbreeScene(); TriangleMesh(sc,np.vstack(occ).astype(F32)); a=np.zeros(len(V))
    for _ in range(rays): d=rng.normal(size=V.shape); d/=np.linalg.norm(d,axis=1,keepdims=True); d=N*1.001+d; d/=np.linalg.norm(d,axis=1,keepdims=True); h=sc.run((V+N*maxd*.01).astype(F32),d.astype(F32),query='INTERSECT',output=True); t=np.where(h['primID']>=0,h['tfar'],1e9); a+=np.clip(t/maxd,0,1)**.7
    return a/rays
def relax(P,inside,k=6,step=.35,near=8):
    """push points apart so that cells come out even; inside(P) moves them back into the region"""
    P=np.array(P,float)
    for _ in range(k): t=cKDTree(P); d,i=t.query(P,k=near+1); v=P[:,None]-P[i[:,1:]]; w=np.exp(-(d[:,1:]/(d[:,1:].mean()+1e-9))**2*1.2); P=P+step*(v*w[...,None]/(d[:,1:,None]+1e-9)).sum(1)*d[:,1:].mean()*.35; P=inside(P)
    return P
def cells(G,C,gap,region=None,far=9.,scale=(1,1,1)):
    """field whose surface is a pack of rounded cells around the points C; also gives the nearest cell of every voxel"""
    S=np.array(scale,F32); Q=(G.pts()*S).reshape(-1,3); m=np.ones(len(Q),bool) if region is None else (region.reshape(-1)<.06); d=np.full((len(Q),2),9.,F32); i=np.zeros(len(Q),np.int32); dd,ii=cKDTree(np.asarray(C)*S).query(Q[m],k=2,workers=2); d[m]=dd; i[m]=ii[:,0]; f=(gap-(d[:,1]-d[:,0])*.5).reshape(G.n).astype(F32); f=np.maximum(f,(d[:,0]-far).reshape(G.n))
    if region is not None: f=np.maximum(f,region)
    return f,i.reshape(G.n)
class Model:
    def __init__(s): s.parts=[]; s.paths={}
    def add(s,name,group,V,T,col,ids=None,pat=0,occ=True):
        """col: colour, or function (V, N) -> colours"""
        N=normals(V,T); c=col(V,N) if callable(col) else np.broadcast_to(hexc(col),V.shape); s.parts.append(dict(name=name,group=group,V=V,T=T,N=N,c=np.clip(c,0,1),pat=pat,occ=occ))
    def bake(s,maxd=.5,floor=.0,rays=48):
        tri=[p['V'][p['T']] for p in s.parts if p['occ']]
        for p in s.parts: p['ao']=floor+(1-floor)*ao(p['V'],p['N'],tri,maxd,rays)
        return s
def jitter(c,V,n=.06,seed=3,scale=7.):
    r=np.random.default_rng(seed); k=r.normal(size=(5,3))*scale; ph=r.random(5)*6; w=np.sin(V@k.T+ph).mean(1); return np.clip(c*(1+n*2*w[:,None]),0,1)
