"""Every layer: decimate by area, keep the fine normals, bake soft shadow, find fibre directions, tag parts. Writes out/<layer>.bin + meta.json (app units: 1 = 10 cm, y up, z to the front)."""
import numpy as np,json,pickle,re,time,os,sys
import fast_simplification as fs, scipy.sparse as sp; from scipy.sparse.linalg import splu; from scipy.spatial import cKDTree
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
from groups import L,N
from vox import O,D,H
Z=np.load('parts.npz'); rng=np.random.default_rng(1); os.makedirs('out',exist_ok=True); T0=time.time()
BUD=dict(skin=40000,muscles=90000,bones=86000,organs=112000,vessels=43000,nerves=13000,fat=42000)
import re as _re
def boost(n,g,V):
    n=n.lower()
    if g in('arteries','veins','lymph','bile'): return 7 if _re.search('coronary|cardiac vein|veins of ventricle',n) else 2 if _re.search('portal|mesenteric|liver|hepatic|duct|lymph',n) else 1
    if g=='heart': return 3.4 if 'wall' in n else 1
    if n=='pancreatic duct': return 5
    if g in('liver','kidneys','stomach','gallbladder','spleen','pancreas','bladder'): return 2
    if g=='diaphragm': return .45
    if g=='brain' and _re.search('white matter|corpus callosum|thalamus|nucleus|putamen|fornix|ventric|capsule|pallidus',n): return .45
    if g=='bone' and _re.search('frontal bone|parietal bone|occipital bone|temporal bone|mandible|zygomatic|maxilla',n): return 3
    if g=='bone' and _re.search('femur|tibia|humerus|hip bone|sacrum',n): return 1.5
    return 1
GR=['skin','muscle','tendon','bone','cartilage','teeth','gum','arteries','veins','nerves','cord','subcut','omentum','brain','eyes','heart','lungs','airway','liver','gallbladder','stomach','spleen','pancreas','kidneys','adrenals','ureters','bladder','duodenum','smallbowel','colon','oesophagus','thymus','diaphragm','thyroid','parathyroid','bile','lymph']
def nice(n):
    n=n.replace(', nsn','').replace('set of ',''); n=re.sub(r'\bsecondary (?=\w+ tooth|molar|premolar|canine|incisor)','',n)
    m=re.match(r'(.*?)\b(left|right) (.*)',n); 
    if m and m.group(1): n=f'{m.group(2)} {m.group(1)}{m.group(3)}'
    n=n.replace(' of of ',' of ').strip(); return n[0].upper()+n[1:]
P=[]  # name, layer, group, V, F
s=np.load('skin_lo.npz'); P.append(('Skin','skin','skin',s['V'],s['F'][:,::-1]))
for i,l in L.items():
    if l and l[0]!='skin': P.append((nice(N[i]),l[0],l[1],Z['v_'+i],Z['f_'+i]))
for n,ly,g,V,F in pickle.load(open('extra.pkl','rb')): P.append((n,ly,g,V,F))
P=[(p[0],p[1],{'Pulmonary artery':'veins','Pulmonary vein':'arteries'}.get(p[0],p[2]),*p[3:]) for p in P]  # coloured by the blood they carry
def nrm(V,F): a=V[F]; n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); o=np.zeros_like(V); [np.add.at(o,F[:,k],n) for k in range(3)]; return o/(np.linalg.norm(o,axis=1,keepdims=True)+1e-12)
def area(V,F): a=V[F]; return np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1).sum()/2
def deci(V,F,t):
    if len(F)<=t: return V,F
    v,f=fs.simplify(V.astype(np.float32),F.astype(np.int32),target_reduction=1-t/len(F),agg=7); u,i=np.unique(f,return_inverse=True); return v[u],i.reshape(-1,3).astype(np.int32)
def fibres(V,F,Nh,v,n):
    """direction of the muscle fibres at the light mesh's vertices, from the grooves of the fine mesh"""
    e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); d=V[e[:,1]]-V[e[:,0]]; m=(V[e[:,0]]+V[e[:,1]])/2; l=np.linalg.norm(d,axis=1)+1e-6; dn=np.linalg.norm(Nh[e[:,1]]-Nh[e[:,0]],axis=1)/l; dn=np.minimum(dn,np.percentile(dn,95)); u=d/l[:,None]; c=V.mean(0); w,E=np.linalg.eigh(np.cov((V-c).T)); ax=E[:,2]
    T=(dn**2)[:,None,None]*u[:,:,None]*u[:,None,:]; tr=cKDTree(m); r=np.clip(np.sqrt(area(V,F))/9,5,11); k=min(90,len(m)); dist,ix=tr.query(v,k=k); wt=np.exp(-(dist/r)**2); A=(T[ix]*wt[...,None,None]).sum(1)/(wt.sum(1)[:,None,None]+1e-9); q=np.cross(n,ax); q/=np.linalg.norm(q,axis=1,keepdims=True)+1e-9
    A=A/(np.trace(A,axis1=1,axis2=2)[:,None,None]+1e-12)+.35*q[:,:,None]*q[:,None,:]; t2=cKDTree(v); dd,jj=t2.query(v,k=min(14,len(v))); 
    for _ in range(3): A=A[jj].mean(1)
    Pn=np.eye(3)-n[:,:,None]*n[:,None,:]; A=Pn@A@Pn; w2,E2=np.linalg.eigh(A); f=np.cross(n,E2[:,:,2]); f*=np.sign(f@ax)[:,None]+(f@ax==0)[:,None]; return f/(np.linalg.norm(f,axis=1,keepdims=True)+1e-9),ax
def unroll(v,f,fib):
    """coordinates in which the fibres are squeezed to almost nothing, so that noise drawn in them comes out as long threads"""
    e=np.unique(np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1),axis=0); d=v[e[:,1]]-v[e[:,0]]; g=fib[e[:,0]]+fib[e[:,1]]*np.sign((fib[e[:,0]]*fib[e[:,1]]).sum(1))[:,None]; g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9; b=d-.95*g*(d*g).sum(1)[:,None]; n=len(v); w=1/(np.linalg.norm(d,axis=1)+.5); G=sp.coo_matrix((np.r_[-np.ones(len(e)),np.ones(len(e))],(np.r_[np.arange(len(e))]*1 if False else np.r_[np.arange(len(e)),np.arange(len(e))],np.r_[e[:,0],e[:,1]])),shape=(len(e),n)).tocsr(); W=sp.diags(w); A=(G.T@W@G+1e-6*sp.eye(n)).tocsc(); return splu(A).solve(np.asarray(G.T@(W@b))+1e-6*(v-v.mean(0)))
Sd=np.load('sdf.npy').astype(np.float32)
def depth(v): i=np.clip(((v-O)/H).astype(int),0,D-1); return -Sd[tuple(i.T)]
meta=dict(groups=GR,layers={}); LAY={}
for ly in BUD:
    Q=[p for p in P if p[1]==ly]; ar=np.array([area(p[3],p[4]) for p in Q]); w=ar**(.72 if ly in('muscles','bones') else .8)*np.array([boost(p[0],p[2],p[3]) for p in Q]); lo=44 if ly!='nerves' else 60
    t=np.clip(w/w.sum()*BUD[ly],lo,60000); t*=BUD[ly]/max(t.sum(),1); t=np.maximum(t,lo); R=[]
    for (nm,_,g,V,F),k in zip(Q,t):
        v,f=deci(V,F,int(k)); Nh=nrm(V,F); n0=nrm(v,f); d,ix=cKDTree(V).query(v,k=4); n=(Nh[ix]/(d[...,None]+.3)).sum(1); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; bad=(n*n0).sum(1)<.35; n[bad]=n0[bad]; ten=np.zeros(len(v)); q=v-v.mean(0)
        if g=='muscle' and len(v)>12:
            fib,ax=fibres(V,F,Nh,v,n); q=unroll(v,f,fib); sc=rs.EmbreeScene(); TriangleMesh(sc,V[F].astype(np.float32)); o=(v-n*.15).astype(np.float32); h=sc.run(o,(-n).astype(np.float32),query='INTERSECT',output=True); th=np.where(h['primID']>=0,h['tfar'],0); th=np.minimum(th,60); ref=np.percentile(th,85)+1e-3; x=(v-v.mean(0))@ax; x=np.abs(x/(np.abs(x).max()+1e-6)); rel=th/ref; t2=cKDTree(v); j=t2.query(v,k=min(9,len(v)))[1]; rel=np.median(rel[j],axis=1); ten=np.clip((.4-rel)/.25,0,1)*np.clip((x-.45)/.3,0,1); ten=ten[j].mean(1)
        if nm=='Wall of heart':
            cor=np.vstack([p[3] for p in P if p[2] in('arteries','veins') and _re.search('coronary|cardiac vein|veins of ventricle|coronary sinus',p[0].lower())]); ten=np.clip(1-cKDTree(cor).query(v)[0]/8.5,0,1)*np.clip(((v-v.mean(0))*n).sum(1)/6,0,1)
        if g=='brain' and _re.search('white matter|corpus callosum|fornix|peduncle|commissure|optic|tract|septum pellucidum',nm.lower()): ten=np.ones(len(v))
        if ly=='vessels' and _re.search('coronary|cardiac vein|veins of ventricle',nm.lower()): v=v+n*.5
        R.append((nm,g,v,f,n,ten,q))
    off=np.cumsum([0]+[len(r[2]) for r in R]); V=np.vstack([r[2] for r in R]); F=np.vstack([r[3]+o for r,o in zip(R,off)]); Nn=np.vstack([r[4] for r in R]); LAY[ly]=(R,off,V,F,Nn); print(ly,len(R),'parts',len(F),'tris',len(V),'verts',round(time.time()-T0))
def ao(V,Nn,occ,maxd,rays=72):
    sc=rs.EmbreeScene(); TriangleMesh(sc,np.vstack(occ).astype(np.float32)); a=np.zeros(len(V))
    for k in range(rays):
        d=rng.normal(size=V.shape); d/=np.linalg.norm(d,axis=1,keepdims=True); d=Nn*1.001+d; d/=np.linalg.norm(d,axis=1,keepdims=True); h=sc.run((V+Nn*.5).astype(np.float32),d.astype(np.float32),query='INTERSECT',output=True); t=np.where(h['primID']>=0,h['tfar'],1e9); a+=np.clip(t/maxd,0,1)**.7
    return a/rays
tri={k:LAY[k][2][LAY[k][3]] for k in LAY}; OCC=dict(skin=['skin'],muscles=['muscles','bones'],bones=['bones'],organs=['organs'],vessels=['vessels'],nerves=['nerves','bones'],fat=['fat'])
for ly,(R,off,V,F,Nn) in LAY.items():
    a=ao(V,Nn,[tri[k] for k in OCC[ly]],dict(skin=120,organs=70,bones=60,fat=70).get(ly,38)); dp=[np.percentile(depth(r[2]),20) for r in R]; rk=np.argsort(np.argsort(dp))/max(len(R)-1,1); parts=[]; tag=np.zeros((len(V),4),np.uint8); col=np.zeros((len(V),4),np.uint8); qq=np.zeros((len(V),3))
    for i,r in enumerate(R):
        if r[0]=='Wall of heart': a[off[i]:off[i+1]]=.55+.45*a[off[i]:off[i+1]]
        s=slice(off[i],off[i+1]); tag[s]=[i&255,i>>8,GR.index(r[1]),int(rk[i]*255)]; col[s,0]=np.clip(a[s]*255,0,255); col[s,1]=int(rng.random()*255); col[s,2]=np.clip(r[5]*255,0,255); col[s,3]=255; qq[s]=r[6]
        c=(r[2].min(0)+r[2].max(0))/2; c=r[2][np.linalg.norm(r[2]-c,axis=1).argmin()]; parts.append([r[0],GR.index(r[1]),*[round(float(x),2) for x in (c[0]/100,c[2]/100-7.5,-(c[1]+90)/100)],round(float(np.linalg.norm(np.ptp(r[2],axis=0)))/100,2)])
    S=lambda A:np.stack([A[:,0],A[:,2],-A[:,1]],1); pos=S(V)/100+[0,-7.5,-.9]; ex=dict(pos=pos.astype('<f4'),nor=S(Nn).astype('<f4'),col=col,tag=tag,idx=F.astype('<u4'))
    if ly=='muscles': ex['q']=np.clip(np.round(qq/100*4000),-32767,32767).astype('<i2')
    m={}
    with open(f'out/{ly}.bin','wb') as fh:
        for k,x in ex.items(): m[k]=[fh.tell(),str(x.dtype),list(x.shape)]; fh.write(x.tobytes()); fh.write(b'\0'*(-fh.tell()%4))
    meta['layers'][ly]=dict(arrays=m,parts=parts)
json.dump(meta,open('out/meta.json','w')); print('done',round(time.time()-T0))
