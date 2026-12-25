import sys; sys.argv=[sys.argv[0],'__none__']+sys.argv[1:]
exec(open('studio/cells.py').read().split("# ------------------------------------------------------------------ mitochondrion")[0])
which=[a for a in sys.argv[2:]]; want=lambda n: not which or n in which; V=np.array
if want('blood'):
    parts={}
    def rbc(P):
        r=np.sqrt(P[:,0]**2+P[:,2]**2); q=np.clip(r/3.91,0,1); t=.5*np.sqrt(np.clip(1-q*q,0,1))*(.81+7.83*q**2-4.39*q**4); d=np.abs(P[:,1])-t; out=np.maximum(r-3.91,0); return np.where(r<3.9,d*.55,np.sqrt(out**2+P[:,1]**2)-.02)+noise3(P,3,.9,.05,2)
    def crb(P,N): r=np.sqrt(P[:,0]**2+P[:,2]**2)/3.9; return mixc('#a51d26','#e0483f',np.clip(r*1.05+noise3(P,2,2.5,.25,3),0,1))
    parts['rbc']=field(rbc,[-4.4,-1.8,-4.4],[4.4,1.8,4.4],.13,crb,2400,ao=(.8,.6,.35),smooth=4)
    def sick(P):
        R0=4.2; q=P.copy(); a=np.arctan2(q[:,2]+R0*.62,q[:,0]); rr=np.sqrt(q[:,0]**2+(q[:,2]+R0*.62)**2); s=(a-math.pi/2)/1.12; w=1.38*np.sqrt(np.clip(1-s*s,0,1))**1.25; d=np.sqrt(((rr-R0))**2+(q[:,1]*1.25)**2)-w; return np.where(np.abs(s)<1,d,np.maximum(d,(np.abs(s)-1)*R0))+noise3(P,6,1.1,.07,3)
    parts['sickle']=field(sick,[-5,-1.8,-4],[5,1.8,4],.13,lambda P,N:mixc('#8d1423','#cf3a38',noise3(P,2,2.0,1,3)*.5+.55),2600,ao=(.8,.6,.35),smooth=4)
    def wbc(P): return np.linalg.norm(P,axis=1)-5.4+noise3(P,8,1.5,.42,3)
    parts['wbc']=field(wbc,[-6.6]*3,[6.6]*3,.28,lambda P,N:mixc('#cdbdf2','#f3ecff',noise3(P,3,1.6,1,3)*.7+.5),5000,ao=(1.,.8,.75),smooth=2)
    def plt(P): return np.sqrt((P[:,0]/1.25)**2+(P[:,1]/.55)**2+(P[:,2]/1.25)**2)*.6-.6+noise3(P,5,3.4,.08,2)
    parts['platelet']=field(plt,[-1.9,-1.2,-1.9],[1.9,1.2,1.9],.09,lambda P,N:mixc('#e9a24a','#ffd899',noise3(P,3,3,1,2)*.6+.5),900,ao=(.4,.3,.5),smooth=2)
    save('blood',parts,scale=.13,center=[0,0,0])
if want('ldl'):
    parts={}; n=620; i=np.arange(n)+.5; ph=np.arccos(1-2*i/n); th=math.pi*(1+5**.5)*i; U=np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],1); cutm=~((U[:,0]>.02)&(U[:,1]>.02)&(U[:,2]>.02)); hd=[];tl=[]
    for u in U[cutm]:
        s=trimesh.creation.icosphere(subdivisions=1,radius=.058); s.apply_translation(u*1.0); ch=rng.random()<.22; hd.append(paint(s,'#ffcf5a' if ch else '#ff8f7a'))
        t=np.cross(u,[.3,.5,.8]);t/=np.linalg.norm(t)
        for s_ in(-1,1): a_=u*.955+t*.018*s_; tl.append(paint(trimesh.creation.cylinder(radius=.0125,segment=[a_,u*.80+t*.026*s_],sections=5),'#ffe6cf'))
    parts['heads']=cat(hd);parts['tails']=cat(tl); co=[]
    g=np.stack(np.meshgrid(*[np.arange(-.8,.81,.135)]*3,indexing='ij'),-1).reshape(-1,3); g=g+rng.normal(0,.02,g.shape); r=np.linalg.norm(g,axis=1); g=g[(r<.74)&~((g[:,0]>.05)&(g[:,1]>.05)&(g[:,2]>.05))]
    for p in g:
        d=rng.normal(size=3);d/=np.linalg.norm(d); c=trimesh.creation.capsule(height=.085,radius=.034,count=[6,4]); c.apply_transform(trimesh.geometry.align_vectors([0,0,1],d)); c.apply_translation(p-d*.04); co.append(paint(c,'#ffd34d' if rng.random()<.78 else '#fff0b0'))
    parts['core']=cat(co)
    # apoB-100 belt: a thick wandering ribbon around the particle
    t=np.linspace(0,1,260); an=t*2*math.pi*1.42; la=.42*np.sin(t*2*math.pi*2.2+.4); B=np.stack([np.cos(an+2.4)*np.cos(la),np.sin(la),np.sin(an+2.4)*np.cos(la)],1)*1.045; X=[]
    for k,b in enumerate(B):
        u=b/np.linalg.norm(b); tn=B[min(k+1,259)]-B[max(k-1,0)]; tn/=np.linalg.norm(tn); bi=np.cross(u,tn); w=.10+.035*math.sin(k*.33)+(.06 if 60<k<85 else 0)
        for s_ in np.arange(-w,w+.01,.045): X.append(b+bi*s_+rng.normal(0,.012,3))
    X=np.array(X)*40; parts['apob']=surface(X,np.full(len(X),2.3),1.0,1.05,9000,col='#7a5cf0',aos=3.5,aor=4); parts['apob'].apply_scale(1/40)
    save('ldl',parts,scale=1.0,center=[0,0,0])
if want('lipid'):
    parts={}
    def lipid(kink,col):
        ms=[]; h=trimesh.creation.icosphere(subdivisions=2,radius=.235); h.apply_translation([0,1.18,0]); ms.append(paint(h,col)); g=trimesh.creation.icosphere(subdivisions=1,radius=.15); g.apply_translation([0,.93,0]); ms.append(paint(g,'#ffb35a'))
        for s in(-1,1):
            pts=[np.array([s*.10,.86,0])]; 
            for k in range(7):
                y=.86-(k+1)*.118; x=s*(.115+.012*k)+.018*math.sin(k*2.); 
                if kink and s>0 and k>=3: x+=.045*(k-2)
                pts.append(np.array([x,y,.02*math.cos(k*2.1)]))
            for a_,b_ in zip(pts[:-1],pts[1:]): ms.append(paint(trimesh.creation.cylinder(radius=.052,segment=[a_,b_],sections=6),'#ffe3c2'))
            e=trimesh.creation.icosphere(subdivisions=0,radius=.055); e.apply_translation(pts[-1]); ms.append(paint(e,'#ffe3c2'))
        return cat(ms)
    parts['lipid']=lipid(False,'#ff7f8f'); parts['lipidk']=lipid(True,'#ff97a3')
    ms=[]; 
    for (x,y,z) in((0,.62,0),(0,.47,.02),(.03,.32,0),(.02,.18,.02)): 
        e=trimesh.creation.icosphere(subdivisions=1,radius=.115); e.vertices*=[1.1,.8,.6]; e.apply_translation([x,y,z]); ms.append(paint(e,'#ffd24d'))
    o=trimesh.creation.icosphere(subdivisions=1,radius=.08); o.apply_translation([0,.79,0]); ms.append(paint(o,'#ff5a4a')); ms.append(paint(trimesh.creation.cylinder(radius=.04,segment=[[.02,.12,0],[.06,-.06,.02]],sections=6),'#ffe08a')); parts['chol']=cat(ms)
    sc=trimesh.Scene()
    for k,m in parts.items(): sc.add_geometry(m,node_name=k,geom_name=k)
    sc.export(O+'lipid.glb'); print('PROT lipid',{k:len(m.faces) for k,m in parts.items()})
if want('dna40'):
    a=load('1BNA.mmtf'); a=sel(a,~a.h); bk=['P','OP1','OP2',"O5'","C5'","C4'","O4'","C3'","O3'","C2'","C1'"]
    def bp(i): return [sel(a,(a.c=='A')&(a.s==i)),sel(a,(a.c=='B')&(a.s==25-i))]
    def bb_(p): return np.vstack([[q.x[q.n==n][0] for n in ("C1'","C2'","C3'","C4'","O4'","C5'","O3'")] for q in p])
    def sup(p,q): cp,cq=p.mean(0),q.mean(0);u,s_,vt=np.linalg.svd((p-cp).T@(q-cq));D=np.diag([1,1,np.sign(np.linalg.det(vt.T@u.T))]);R_=vt.T@D@u.T;return R_,cq-R_@cp
    # average screw axis from steps 4..8
    axs=[];cs=[]
    for i in range(4,9):
        R_,t=sup(bb_(bp(i)),bb_(bp(i+1))); w,v=np.linalg.eig(R_); ax=np.real(v[:,np.argmin(abs(w-1))]); ax=ax if ax@t>0 else -ax; axs.append(ax); tp=t-ax*(ax@t); cs.append(np.linalg.pinv(np.eye(3)-R_)@tp)
    ax=np.mean(axs,0);ax/=np.linalg.norm(ax); c=np.mean([x-ax*(x@ax) for x in cs],0)
    z=ax;x=np.cross(z,[1,0,0]);x/=np.linalg.norm(x);F=np.array([x,np.cross(z,x),z])
    tm={}
    for nm,i in(('GC',4),('AT',6)): p=bp(i); tm[nm]=[(q,(F@(q.x-c).T).T) for q in p]
    ref=np.vstack([X[np.isin(q.n,["C1'","C3'","C4'"])] for q,X in tm['GC']]); alt=np.vstack([X[np.isin(q.n,["C1'","C3'","C4'"])] for q,X in tm['AT']]); 
    # align AT template to the GC frame using rotation about z and shift along z only
    best=None
    for th in np.linspace(-1.6,1.6,641):
        Rz=np.array([[math.cos(th),-math.sin(th),0],[math.sin(th),math.cos(th),0],[0,0,1]]); q=alt@Rz.T; dz=(ref-q)[:,2].mean(); e=((q+[0,0,dz]-ref)**2).sum()
        if best is None or e<best[0]: best=(e,Rz,dz)
    tm['AT']=[(q,X@best[1].T+[0,0,best[2]]) for q,X in tm['AT']]; print('AT fit',best[0]/len(ref),[t for q,_ in tm['AT'] for t in set(q.t)],[t for q,_ in tm['GC'] for t in set(q.t)])
    n=42; seq=rng.integers(0,4,n); parts={}; BA=[];BB=[];bx=[];bc=[]; cB={'DA':'#ff8f5c','DT':'#ffd25a','DG':'#4fb0ff','DC':'#b58cff'}
    for k in range(n):
        t=tm['GC' if seq[k]<2 else 'AT']; th=math.radians(36*k); fl=seq[k]%2
        Rz=np.array([[math.cos(th),-math.sin(th),0],[math.sin(th),math.cos(th),0],[0,0,1]])
        for s_,(q,X) in enumerate(t):
            Y=X@Rz.T+[0,0,3.38*(k-n/2)]; m=np.isin(q.n,bk); (BA if s_==0 else BB).append(Y[m]); nm=q.t[0]; nm={'DG':'DC','DC':'DG','DA':'DT','DT':'DA'}[nm] if fl else nm; bx.append(Y[~m]); bc+= [hexc(cB[nm])]*int((~m).sum())
    R90=np.eye(4); R90[:3,:3]=np.array([[0,0,1],[1,0,0],[0,1,0]])
    for k,X,co in(('back_A',BA,'#23b98a'),('back_B',BB,'#ff7da3')): X=np.vstack(X); parts[k]=surface(X,np.full(len(X),1.7),1.0,1.02,13000,col=co,aos=3.5,aor=3.6)
    X=np.vstack(bx); parts['bases']=surface(X,np.full(len(X),1.62),.8,.92,20000,colf=np.array(bc),aos=3.5,aor=3.4); save('dna40',parts,scale=.05,rot=R90,center=[0,0,0])
print('CELLS2DONE')
