"""BodyParts3D STL files -> welded, lighter meshes in parts.npz (mm; x right-to-left, y front-to-back, z up)."""
import os,numpy as np,fast_simplification as fs,sys
from multiprocessing import Pool
D='../raw/BodyParts3D_data'
names={}
for l in open(D+'/parts_list_e.txt',encoding='utf8',errors='replace').read().splitlines()[1:]:
    a=l.split('\t'); names[a[0].strip('"')]=a[1].strip('"') if len(a)>1 else ''
def one(f):
    i=f[:-4]; b=np.fromfile(f'{D}/stl/{f}',dtype=np.dtype([('n','<f4',3),('v','<f4',(3,3)),('a','<u2')]),offset=84); t=b['v'].reshape(-1,3); q=np.round(t*200).astype(np.int64); k=(q[:,0]+400000)*(1<<42)+(q[:,1]+400000)*(1<<21)+(q[:,2]+400000)
    u,ix,inv=np.unique(k,return_index=True,return_inverse=True); V=t[ix].astype(np.float32); F=inv.reshape(-1,3).astype(np.int32); F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]; n0=len(F)
    cap=260000 if names.get(i)=='skin' else 24000
    if len(F)>cap: V,F=fs.simplify(V,F,target_reduction=1-cap/len(F),agg=5)
    a=V[F]; area=.5*np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1).sum(); return i,names.get(i,'?'),V.astype(np.float32),F.astype(np.int32),n0,area
if __name__=='__main__':
    fl=sorted(os.listdir(D+'/stl')); out={}; meta=[]
    with Pool(2) as p:
        for i,n,V,F,n0,ar in p.imap_unordered(one,fl,chunksize=4): out['v_'+i]=V; out['f_'+i]=F; meta.append((i,n,n0,len(F),ar,*V.min(0),*V.max(0)))
    np.savez('parts.npz',**out); import json; json.dump(meta,open('parts.json','w'),default=float); print(len(meta),'parts',sum(m[2] for m in meta),'->',sum(m[3] for m in meta))
    M={m[1]:m for m in meta}
    for k in ('skin','cerebellum','liver','wall of heart','left femur','right femur','left humerus','body of sternum','left kidney','left calcaneus','left hip bone','stomach','urinary bladder'): m=M.get(k); print(k,m and [round(x) for x in m[4:]])
