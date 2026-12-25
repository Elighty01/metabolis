# Real PDB structures -> ribbons + soft surfaces with baked occlusion -> GLB
import numpy as np, sys, os, gzip, math, warnings, json, time
warnings.filterwarnings('ignore')
from Bio.PDB import PDBParser, MMCIFParser
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import trimesh, fast_simplification
P='studio/raw/pdb/'; O='studio/out/prot/'; os.makedirs(O,exist_ok=True)
R={'C':1.75,'N':1.6,'O':1.5,'S':1.85,'P':1.85,'FE':1.5}
def hexc(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
def srgb2lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
class A: pass
def load(f):
    a=A(); X=[];E=[];C=[];S=[];N=[];T=[];H=[]
    if f.endswith('mmtf'):
        import mmtf; d=mmtf.parse(P+f); ai=0; gi=0; ci=0
        for ch in range(d.chains_per_model[0]):
            cn=d.chain_name_list[ch]
            for _ in range(d.groups_per_chain[ch]):
                g=d.group_list[d.group_type_list[gi]]; rid=d.group_id_list[gi]
                for k,nm in enumerate(g['atomNameList']):
                    alt=d.alt_loc_list[ai] if len(d.alt_loc_list) else ''
                    if alt in('','\0','A'):
                        X.append((d.x_coord_list[ai],d.y_coord_list[ai],d.z_coord_list[ai]));E.append(g['elementList'][k].upper());C.append(cn);S.append(rid);N.append(nm);T.append(g['groupName']);H.append(g['chemCompType'].upper().find('PEPTIDE')<0 and g['chemCompType'].upper().find('RNA')<0 and g['chemCompType'].upper().find('DNA')<0)
                    ai+=1
                gi+=1
    else:
        op=gzip.open if f.endswith('.gz') else open; ps=(MMCIFParser if '.cif' in f else PDBParser)(QUIET=True)
        with op(P+f,'rt') as fh: st=ps.get_structure('x',fh)
        ms=list(st)
        for ch in ms[0]:
            for r in ch:
                for at in r:
                    X.append(at.coord);E.append((at.element or at.id[0]).upper());C.append(ch.id);S.append(r.id[1]);N.append(at.id);T.append(r.resname.strip());H.append(r.id[0].strip()!='')
    a.x=np.array(X,float);a.e=np.array(E);a.c=np.array(C);a.s=np.array(S);a.n=np.array(N);a.t=np.array(T);a.h=np.array(H,bool)
    k=(a.e!='H')&(a.e!='D')&(a.t!='HOH')
    for f_ in 'xecsnth': setattr(a,f_,getattr(a,f_)[k])
    return a
def sel(a,m):
    b=A()
    for f_ in 'xecsnth': setattr(b,f_,getattr(a,f_)[m])
    return b
def surface(x,rad,spacing=1.1,blob=1.0,tris=16000,col=None,colf=None,aos=5.,aor=5.5,aok=.75,level=.5):
    lo=x.min(0)-8;hi=x.max(0)+8; n=np.ceil((hi-lo)/spacing).astype(int)+1; g=np.zeros(n,np.float32); occ=np.zeros(n,np.float32)
    # splat gaussians
    for r in np.unique(np.round(rad,2)):
        xi=x[np.round(rad,2)==r]; s=r*blob; k=int(math.ceil(2.6*s/spacing)); off=np.stack(np.meshgrid(*[np.arange(-k,k+1)]*3,indexing='ij'),-1).reshape(-1,3)
        base=np.round((xi-lo)/spacing).astype(int)
        for o in off:
            idx=base+o; d2=((lo+idx*spacing-xi)**2).sum(1); v=np.exp(-(d2/(s*s)-1)*1.15).astype(np.float32)
            ok=((idx>=0)&(idx<n)).all(1); np.add.at(g,tuple(idx[ok].T),v[ok])
    b=np.round((x-lo)/spacing).astype(int); np.add.at(occ,tuple(b.T),1.); occ=gaussian_filter(occ,aos/spacing); occ/=np.percentile(occ[occ>occ.max()*.05],92)
    v,f,_,_=marching_cubes(g,level=1.0*level*2)
    if len(f)>tris: v,f=fast_simplification.simplify(v.astype(np.float32),f.astype(np.int32),target_reduction=1-tris/len(f),agg=5)
    v=v*spacing+lo; m=trimesh.Trimesh(v,f,process=False)
    trimesh.smoothing.filter_taubin(m,iterations=6)
    if m.volume<0: m.invert()
    nrm=m.vertex_normals; q=((m.vertices+nrm*aor-lo)/spacing).T; ao=np.clip(map_coordinates(occ,q,order=1),0,1.2)
    shade=1-aok*np.clip(ao*1.15-.08,0,1)
    if colf is not None:
        d,i=cKDTree(x).query(m.vertices,k=3); w=1/(d+.5); w/=w.sum(1,keepdims=True); c=(colf[i]*w[...,None]).sum(1)
    else: c=np.tile(hexc(col),(len(m.vertices),1))
    warm=np.stack([shade**.85,shade**1.1,shade**1.05],1); c=np.clip(c*warm,0,1)
    m.visual=trimesh.visual.ColorVisuals(m,vertex_colors=np.concatenate([(srgb2lin(c)*255).round(),np.full((len(c),1),255)],1).astype(np.uint8))
    return m
def dih(p):
    b0=p[0]-p[1];b1=p[2]-p[1];b2=p[3]-p[2];b1=b1/np.linalg.norm(b1);v=b0-b0.dot(b1)*b1;w=b2-b2.dot(b1)*b1
    return math.degrees(math.atan2(np.cross(b1,v).dot(w),v.dot(w)))
def backbone(a,ch):
    res={}
    for i in np.where((a.c==ch)&~a.h)[0]: res.setdefault(a.s[i],{})[a.n[i]]=a.x[i]
    return [(s,r) for s,r in sorted(res.items()) if all(k in r for k in('N','CA','C','O'))]
def ss(bb):
    n=len(bb); s=['C']*n; ph=[None]*n; ps=[None]*n
    for i in range(n):
        if i and np.linalg.norm(bb[i][1]['N']-bb[i-1][1]['C'])<1.8: ph[i]=dih([bb[i-1][1]['C'],bb[i][1]['N'],bb[i][1]['CA'],bb[i][1]['C']])
        if i<n-1 and np.linalg.norm(bb[i+1][1]['N']-bb[i][1]['C'])<1.8: ps[i]=dih([bb[i][1]['N'],bb[i][1]['CA'],bb[i][1]['C'],bb[i+1][1]['N']])
    h=[ph[i] is not None and ps[i] is not None and -110<ph[i]<-30 and -85<ps[i]<10 for i in range(n)]
    e=[ph[i] is not None and ps[i] is not None and -180<=ph[i]<-50 and (ps[i]>85 or ps[i]<-160) for i in range(n)]
    ca=np.array([r['CA'] for _,r in bb]); t=cKDTree(ca)
    # strands need a neighbour strand
    e2=[]
    for i in range(n):
        ok=e[i] and any(abs(j-i)>3 and e[j] for j in t.query_ball_point(ca[i],5.6)); e2.append(ok)
    def runs(m,mn,l):
        i=0
        while i<n:
            if m[i]:
                j=i
                while j<n and m[j]: j+=1
                if j-i>=mn:
                    for k in range(i,j): s[k]=l
                i=j
            else: i+=1
    runs(h,5,'H')
    for i in range(1,n-1):
        if e[i] and not e2[i] and e2[i-1] and e2[i+1]: e2[i]=True
    runs(e2,3,'E'); return s
def ribbon(a,ch,cols,sub=5,sides=8,scale=1.):
    """cols: dict H,E,C -> hex"""
    bb=backbone(a,ch); out=[]
    segs=[];cur=[0]
    for i in range(1,len(bb)):
        if np.linalg.norm(bb[i][1]['CA']-bb[i-1][1]['CA'])>4.4: segs.append(cur);cur=[]
        cur.append(i)
    segs.append(cur); S=ss(bb)
    for sg in segs:
        if len(sg)<4: continue
        ca=np.array([bb[i][1]['CA'] for i in sg]); o=np.array([bb[i][1]['O']-bb[i][1]['C'] for i in sg]); s=[S[i] for i in sg]; n=len(sg)
        for i in range(n): o[i]/=np.linalg.norm(o[i])
        for i in range(1,n):
            if o[i].dot(o[i-1])<0:o[i]=-o[i]
        p=ca.copy()
        for i in range(1,n-1):
            if s[i]=='E': p[i]=ca[i]*.5+(ca[i-1]+ca[i+1])*.25
        o2=o.copy()
        for i in range(1,n-1): o2[i]=o[i-1]+2*o[i]+o[i+1]; o2[i]/=np.linalg.norm(o2[i])
        # Catmull-Rom
        def cr(q,t):
            i=min(int(t),n-2);f=t-i;g=lambda k:q[max(0,min(n-1,k))]
            a0,a1,a2,a3=g(i-1),g(i),g(i+1),g(i+2); return .5*((2*a1)+(-a0+a2)*f+(2*a0-5*a1+4*a2-a3)*f*f+(-a0+3*a1-3*a2+a3)*f**3)
        T=np.linspace(0,n-1,(n-1)*sub+1); pts=np.array([cr(p,t) for t in T]); up=np.array([cr(o2,t) for t in T])
        tan=np.gradient(pts,axis=0); tan/=np.linalg.norm(tan,axis=1,keepdims=True); wd=up-(up*tan).sum(1,keepdims=True)*tan; wd/=np.linalg.norm(wd,axis=1,keepdims=True); nr=np.cross(tan,wd)
        W=[];Hh=[];C=[]
        for t in T:
            i=int(round(t)); i=min(i,n-1); k=s[i]
            if k=='H': w,hh=1.35,.28
            elif k=='E':
                j=i
                while j+1<n and s[j+1]=='E': j+=1
                r=(j+.5)-t
                if r<1.6: w,hh=max(.25,2.1*r/1.6),.3
                else: w,hh=1.15,.3
            else: w,hh=.34,.34
            W.append(w);Hh.append(hh);C.append(hexc(cols[k]))
        W=np.array(W);Hh=np.array(Hh)
        ker=np.array([1,2,1])/4
        isE=np.array([s[min(int(round(t)),n-1)]=='E' for t in T])
        for _ in range(2):
            w2=np.convolve(np.pad(W,1,'edge'),ker,'valid'); W=np.where(isE,W,w2); Hh=np.convolve(np.pad(Hh,1,'edge'),ker,'valid')
        C=np.array(C); th=np.linspace(0,2*math.pi,sides,endpoint=False)
        ring=[]
        for i in range(len(T)):
            e=2.6 # superellipse for a crisp ribbon edge
            cx=np.sign(np.cos(th))*np.abs(np.cos(th))**(2/e); sy=np.sign(np.sin(th))*np.abs(np.sin(th))**(2/e)
            ring.append(pts[i]+(cx[:,None]*W[i]*scale)*wd[i]+(sy[:,None]*Hh[i]*scale)*nr[i])
        V=np.concatenate(ring); F=[]
        for i in range(len(T)-1):
            for j in range(sides):
                a0=i*sides+j;b0=i*sides+(j+1)%sides;F+= [[a0,b0,a0+sides],[b0,b0+sides,a0+sides]]
        V=np.vstack([V,pts[0],pts[-1]]); k0=len(V)-2;k1=len(V)-1;L=(len(T)-1)*sides
        for j in range(sides): F+=[[k0,(j+1)%sides,j],[k1,L+j,L+(j+1)%sides]]
        CC=np.vstack([np.repeat(C,sides,0),C[:1],C[-1:]])
        m=trimesh.Trimesh(V,np.array(F),process=False)
        if m.volume<0:m.invert()
        m.visual=trimesh.visual.ColorVisuals(m,vertex_colors=np.concatenate([(srgb2lin(CC)*255).round(),np.full((len(CC),1),255)],1).astype(np.uint8)); out.append(m)
    return trimesh.util.concatenate(out)
CPK={'C':'#c9d3cf','N':'#4f7fff','O':'#ff4a4a','S':'#f5c12f','P':'#ff9a2e','FE':'#e0672a','I':'#8a3fd1','ZN':'#8f9bd8','MG':'#5fd068'}
def sticks(a,carb='#ffd1a8',r=.32,ball=.55,sub=1):
    ms=[]; t=cKDTree(a.x)
    for i in range(len(a.x)):
        s=trimesh.creation.icosphere(subdivisions=2 if ball>1 else sub,radius=(1.15 if a.e[i]=='FE' else ball)); s.apply_translation(a.x[i]); c=hexc(carb if a.e[i]=='C' else CPK.get(a.e[i],'#cccccc')); s.visual=trimesh.visual.ColorVisuals(s,vertex_colors=np.tile(np.append(srgb2lin(c)*255,255).astype(np.uint8),(len(s.vertices),1))); ms.append(s)
        for j in t.query_ball_point(a.x[i],2.3 if a.e[i]=='FE' else 1.95):
            if j<=i: continue
            d=np.linalg.norm(a.x[i]-a.x[j]); 
            if d>1.95 and 'FE' not in(a.e[i],a.e[j]) or d>1.75 and not({'S','P','FE'}&{a.e[i],a.e[j]}): continue
            mid=(a.x[i]+a.x[j])/2
            for p,q,k in((a.x[i],mid,i),(mid,a.x[j],j)):
                cy=trimesh.creation.cylinder(radius=r,segment=[p,q],sections=6); c=hexc(carb if a.e[k]=='C' else CPK.get(a.e[k],'#cccccc')); cy.visual=trimesh.visual.ColorVisuals(cy,vertex_colors=np.tile(np.append(srgb2lin(c)*255,255).astype(np.uint8),(len(cy.vertices),1))); ms.append(cy)
    return trimesh.util.concatenate(ms)
def rad(a): return np.array([R.get(e,1.7) for e in a.e])
def save(name,parts,scale=.05,center=None,rot=None):
    sc=trimesh.Scene(); allv=np.vstack([m.vertices for m in parts.values()]); c=(allv.max(0)+allv.min(0))/2 if center is None else np.array(center)
    for k,m in parts.items():
        m=m.copy(); m.apply_translation(-c)
        if rot is not None: m.apply_transform(rot)
        m.apply_scale(scale); _=m.vertex_normals; sc.add_geometry(m,node_name=k,geom_name=k)
    sc.export(O+name+'.glb'); print('PROT',name,{k:len(m.faces) for k,m in parts.items()},os.path.getsize(O+name+'.glb')//1024,'KB',flush=True)
    return c
def frame(x):
    c=x.mean(0); u,s,vt=np.linalg.svd(x-c,full_matrices=False); M=np.eye(4); r=vt[[0,1,2]]
    if np.linalg.det(r)<0:r[2]*=-1
    M[:3,:3]=r; return M
