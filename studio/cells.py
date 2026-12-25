# Cell-scale models sculpted as signed-distance fields / pseudo-atom clouds, same baked look as the proteins
import sys; sys.path.insert(0,'studio')
from proteins import *
rng=np.random.default_rng(5)
TARGET=[]
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def noise3(shape_pts,seed,freq,amp,oct=3):
    r=np.random.default_rng(seed); out=0; f=freq; a=amp
    for _ in range(oct):
        ph=r.uniform(0,6.28,(4,3)); d=r.normal(size=(4,3)); d/=np.linalg.norm(d,axis=1,keepdims=True)
        v=sum(np.sin(shape_pts@(d[i]*f)+ph[i,0])*np.cos(shape_pts@(np.roll(d[i],1)*f*1.3)+ph[i,1]) for i in range(4))/4; out=out+a*v; f*=2.1; a*=.5
    return out
def field(fn,lo,hi,h,color,tris=20000,ao=(.22,.2,.7),smooth=3,flat=None):
    """fn(P)->sdf (negative inside). color(P,N)->rgb"""
    lo=np.array(lo,float);hi=np.array(hi,float); n=np.ceil((hi-lo)/h).astype(int)+1; ax=[lo[i]+np.arange(n[i])*h for i in range(3)]
    G=np.empty(n,np.float32)
    yy,zz=np.meshgrid(ax[1],ax[2],indexing='ij'); yz=np.stack([yy,zz],-1).reshape(-1,2)
    for i,x in enumerate(ax[0]): G[i]=fn(np.concatenate([np.full((len(yz),1),x),yz],1)).reshape(n[1],n[2])
    v,f,_,_=marching_cubes(G,0.); occ=gaussian_filter((G<0).astype(np.float32),ao[0]/h)
    TARGET.append(tris)
    m=trimesh.Trimesh(v*h+lo,f,process=False)
    if smooth: trimesh.smoothing.filter_taubin(m,iterations=smooth)
    if m.volume<0:m.invert()
    N=m.vertex_normals; q=((m.vertices+N*ao[1]-lo)/h).T; o=np.clip(map_coordinates(occ,q,order=1,mode='nearest'),0,1); sh=1-ao[2]*np.clip(o*1.5-.18,0,1)
    c=color(np.asarray(m.vertices),np.asarray(N)); c=np.clip(c*np.stack([sh**.85,sh**1.1,sh**1.05],1),0,1); paint(m,c); return m
def paint(m,c):
    if isinstance(c,str): c=np.tile(hexc(c),(len(m.vertices),1))
    m.visual=trimesh.visual.ColorVisuals(m,vertex_colors=np.concatenate([(srgb2lin(c)*255).round(),np.full((len(c),1),255)],1).astype(np.uint8)); return m
def cat(ms): return trimesh.util.concatenate(ms)
def mixc(a,b,t): t=np.clip(t,0,1)[:,None]; return hexc(a)*(1-t)+hexc(b)*t
def cloud(shapes,sp=3.3,jit=.9,seed=1):
    """shapes: ('e',center,radii) ellipsoid or ('c',p,q,r) capsule -> pseudo atoms"""
    r=np.random.default_rng(seed); X=[]
    for s in shapes:
        if s[0]=='e': c=np.array(s[1],float);R_=np.array(s[2],float);lo,hi=c-R_,c+R_
        else: p,q,rr=np.array(s[1],float),np.array(s[2],float),s[3];lo,hi=np.minimum(p,q)-rr,np.maximum(p,q)+rr
        g=np.stack(np.meshgrid(*[np.arange(lo[i],hi[i]+sp,sp) for i in range(3)],indexing='ij'),-1).reshape(-1,3); g=g+r.normal(0,jit,g.shape)
        if s[0]=='e': k=(((g-c)/R_)**2).sum(1)<1
        else:
            d=q-p;t=np.clip(((g-p)@d)/max(1e-6,d@d),0,1);k=np.linalg.norm(g-(p+t[:,None]*d),axis=1)<rr
        X.append(g[k])
    return np.vstack(X)
def prot(shapes,col,tris=6000,sp=3.3,jit=1.0,seed=1,spacing=1.5,blob=1.0,rr=2.5,col2=None,aos=6,aor=6.5):
    X=cloud(shapes,sp,jit,seed); r=np.random.default_rng(seed+9); R_=rr+r.normal(0,.35,len(X))
    cf=None
    if col2:
        t=np.clip(noise3(X,seed+3,.13,1.,2)*1.6+.5,0,1); cf=hexc(col)*(1-t[:,None])+hexc(col2)*t[:,None]
    return surface(X,np.round(R_,1),spacing,blob,tris,col=col,colf=cf,aos=aos,aor=aor)
which=sys.argv[1:]; want=lambda n: not which or n in which
# ------------------------------------------------------------------ mitochondrion
if want('mito'):
    L,Ro,Ri=2.0,1.0,.86
    def bend(P): Q=P.copy(); Q[:,2]=Q[:,2]-.06*np.cos(P[:,0]*1.1); return Q
    def caps(P,R_): 
        q=bend(P); d=q.copy(); d[:,0]=q[:,0]-np.clip(q[:,0],-L+.2,L-.2); w=noise3(P,2,2.2,.035,2); return np.linalg.norm(d,axis=1)-R_+w
    nc=11; xs=np.linspace(-2.35,2.35,nc)
    def cristae(P):
        out=np.full(len(P),9.)
        for i,x0 in enumerate(xs):
            s=1 if i%2 else -1; q=P.copy(); wav=.10*np.sin(P[:,2]*3.1+i*1.7)+.07*np.sin(P[:,1]*4.+i)
            dx=np.abs(P[:,0]-x0-wav)-.052; reach=(.50+.16*math.sin(i*2.3)); dz=(-s*P[:,2])-reach*(1.0) # slab open on one side
            dy=np.abs(P[:,1])-.92
            d=np.maximum(np.maximum(dx,dz),dy); d=np.minimum(np.maximum(dx,np.maximum(dz,dy)),0)+np.linalg.norm(np.maximum(np.stack([dx,dz,dy],1),0),axis=1)
            out=np.minimum(out,d-.03)
        return out
    cut=lambda P:np.maximum(-P[:,1]-.0+.10*0, -9)  # keep y>0 side
    matrix=lambda P:np.maximum(caps(P,Ri),-cristae(P))
    cutp=lambda P:(-(P[:,1]+.02))
    def f_in(P): return np.maximum(matrix(P),cutp(P))
    def c_in(P,N):
        d=-matrix(P); t=np.clip((d-.028)/.02,0,1); sp=noise3(P,8,9.,1.,3); mat=mixc('#f2a35c','#d97f3f',sp*.9+.5); mem=np.tile(hexc('#ffdf9e'),(len(P),1)); return mem*(1-t[:,None])+mat*t[:,None]
    inner=field(f_in,[-3.1,-.15,-1.15],[3.1,1.15,1.15],.020,c_in,60000,ao=(.12,.10,.62),smooth=2)
    f_out=lambda P:np.maximum(np.maximum(caps(P,Ro),-caps(P,Ro-.055)),cutp(P)-.0)
    def c_out(P,N): t=noise3(P,4,5.,1.,3)*.6+.5; e=np.clip((-N[:,1]-.8)/.15,0,1); c=mixc('#c9453a','#e0644d',t); return c*(1-e[:,None])+hexc('#ffc2a8')*e[:,None]
    outer=field(f_out,[-3.2,-.15,-1.25],[3.2,1.25,1.25],.028,c_out,24000,ao=(.2,.16,.4),smooth=2)
    # ATP synthase lollipops on the cristae near the cut
    P=np.asarray(inner.vertices);N=np.asarray(inner.vertex_normals); k=(P[:,1]>.02)&(P[:,1]<.62)&(np.abs(N[:,0])>.8)&(np.abs(P[:,2])<.78); idx=np.where(k)[0]; rng.shuffle(idx); pts=[];ms=[]
    for i in idx:
        if len(pts)>150: break
        if pts and np.min(np.linalg.norm(np.array(pts)-P[i],axis=1))<.105: continue
        pts.append(P[i]); s=trimesh.creation.icosphere(subdivisions=1,radius=.034); s.apply_translation(P[i]-N[i]*(-.062)); ms.append(paint(s,'#8c6bff')); cy=trimesh.creation.cylinder(radius=.011,segment=[P[i],P[i]+N[i]*.05],sections=5); ms.append(paint(cy,'#c9b8ff'))
    synth=cat(ms); 
    dna=[]; 
    for k_,(cx,cz) in enumerate(((-1.25,-.15),(.62,.2))):
        th=np.linspace(0,2*math.pi,60,endpoint=False); r_=.13+.03*np.sin(th*5); C=np.stack([cx+r_*np.cos(th),-.005+.02*np.sin(th*7),cz+r_*np.sin(th)*1.2],1)
        for a_,b_ in zip(C,np.roll(C,-1,0)): dna.append(paint(trimesh.creation.cylinder(radius=.014,segment=[a_,b_],sections=6),'#46c79a'))
    M=np.eye(4); M[:3,:3]=np.array([[1,0,0],[0,0,1],[0,-1,0]])
    save('mito',{'outer':outer,'inner':inner,'synthase':synth,'dna':cat(dna)},scale=.55,center=[0,0,0],rot=M)
# ------------------------------------------------------------------ ATP synthase (angstrom units, y up = matrix side)
if want('atps'):
    parts={}; V=np.array
    ring=[]; n=8
    for i in range(n):
        a=2*math.pi*i/n; o=V([math.cos(a),0,math.sin(a)]); t=V([-math.sin(a),0,math.cos(a)])
        ring.append(prot([('c',o*17+V([0,-26,0]),o*17+V([0,20,0]),5.6),('c',o*24+t*3+V([0,-25,0]),o*23+t*3+V([0,18,0]),5.2)],'#ffb84d' if i%2 else '#ffcf7a',1500,seed=20+i,sp=3.0,rr=2.3))
    parts['cring']=cat(ring)
    parts['rotor']=cat([prot([('c',[-4,14,0],[3,60,3],7.5),('c',[5,14,2],[-3,118,-2],6.0),('c',[0,60,0],[0,120,0],6),('e',[9,28,8],[15,13,14])],'#ff7d6b',5200,seed=4,sp=3.1,col2='#e85c50')])
    ab=[]
    for i in range(6):
        a=2*math.pi*i/6+.2; o=V([math.cos(a),0,math.sin(a)]); a2=a+.35; o2=V([math.cos(a2),0,math.sin(a2)])
        al=i%2==0; m=prot([('e',o*30+V([0,80,0]),[17,21,17]),('e',o2*29+V([0,101,0]),[16,15,16]),('e',o*29+V([0,60,0]),[14,12,14])],'#5f93ff' if al else '#a9c6ff',5200,seed=40+i,sp=3.4,col2='#4778ea' if al else '#cfe0ff'); parts[('alpha' if al else 'beta')+str(i//2+1)]=m
    parts['asub']=prot([('e',[38,-3,4],[15,24,13]),('c',[30,-16,-10],[44,14,8],8)],'#46c79a',4200,seed=7,sp=3.2,col2='#2fae82')
    parts['stalk']=prot([('c',[50,-20,-4],[56,40,-2],6.2),('c',[56,40,-2],[54,92,0],6),('c',[46,-14,4],[62,46,6],5.4),('c',[62,46,6],[50,108,2],5.6),('e',[33,122,0],[27,12,15]),('e',[6,126,0],[16,10,14])],'#8fdcc0',6200,seed=8,sp=3.1,col2='#6bcaa8')
    save('atps',parts,scale=.022,center=[8,48,0])
# ------------------------------------------------------------------ respiratory complexes; membrane centred on y=0, matrix = -y
if want('etc'):
    parts={}
    parts['c1']=prot([('c',[-72,0,0],[34,4,0],21),('e',[36,-52,0],[24,46,24]),('e',[48,-96,4],[19,24,18]),('e',[10,-26,0],[24,18,20])],'#6f8cff',15000,sp=4.2,jit=1.3,rr=3.1,spacing=2.0,seed=3,col2='#4b69e8',aos=8,aor=9)
    parts['c2']=prot([('e',[0,-2,0],[16,20,16]),('e',[0,-34,0],[24,20,20]),('e',[4,-56,0],[20,15,17])],'#46c79a',6500,sp=3.8,jit=1.1,rr=2.9,spacing=1.8,seed=5,col2='#2fae82')
    parts['c3']=prot([('e',[-18,0,0],[18,25,22]),('e',[18,0,0],[18,25,22]),('e',[-22,-46,0],[22,28,24]),('e',[22,-46,0],[22,28,24]),('e',[-16,32,0],[13,16,14]),('e',[16,32,0],[13,16,14])],'#ffb84d',12000,sp=4.0,jit=1.2,rr=3.0,spacing=2.0,seed=6,col2='#f09a2a',aos=8,aor=9)
    parts['c4']=prot([('e',[0,0,0],[30,27,28]),('e',[-8,30,0],[17,15,16]),('e',[4,-30,0],[20,15,18])],'#ff7d8f',9000,sp=4.0,jit=1.2,rr=3.0,spacing=2.0,seed=8,col2='#e85a70',aos=8,aor=9)
    parts['cytc']=prot([('e',[0,0,0],[13,12,12])],'#ff5a4a',2200,sp=3.2,rr=2.5,seed=9,col2='#ff8a6b')
    parts['ndh']=prot([('e',[0,0,0],[12,16,12]),('e',[9,-9,2],[9,9,9])],'#c79bff',2000,sp=3.2,rr=2.5,seed=10)
    save_c={}
    sc=trimesh.Scene()
    for k,m in parts.items(): m=m.copy(); m.apply_scale(.022); _=m.vertex_normals; sc.add_geometry(m,node_name=k,geom_name=k)
    sc.export(O+'etc.glb'); print('PROT etc',{k:len(m.faces) for k,m in parts.items()},flush=True)
# ------------------------------------------------------------------ transporters and receptors
if want('gates'):
    parts={}; V=np.array
    for s,k in((-1,'glutL'),(1,'glutR')): parts[k]=prot([('c',[s*13,-24,-6],[s*10,24,-6],8),('c',[s*13,-24,8],[s*10,24,8],8),('c',[s*25,-22,2],[s*22,24,0],8),('e',[s*14,-30,0],[13,9,14])],'#5fd0a5' if s<0 else '#46b98e',4200,seed=30+s,sp=3.3,col2='#8fe3c4')
    parts['nak']=prot([('c',[-10,-22,0],[-8,24,0],12),('c',[10,-22,0],[8,24,0],12),('e',[0,-46,0],[24,20,20]),('e',[-20,-66,4],[18,18,17]),('e',[18,-70,-2],[19,20,18]),('e',[22,26,0],[14,18,14]),('c',[24,-18,0],[22,24,0],6)],'#ff9a5a',9000,seed=33,sp=3.6,rr=2.7,col2='#e87d3c')
    for s,k in((-1,'irL'),(1,'irR')):
        parts[k]=prot([('e',[s*40,112,0],[24,17,20]),('e',[s*58,84,4],[18,17,17]),('e',[s*44,56,0],[15,18,14]),('c',[s*34,44,0],[s*18,26,0],10),('c',[s*18,28,0],[s*15,-26,0],6.5),('e',[s*22,-46,0],[17,18,16]),('e',[s*26,-66,0],[15,13,14])],'#6d9bff' if s<0 else '#8fb4ff',9000,seed=36+s,sp=3.6,rr=2.7,col2='#4a78e6')
    for i in range(4):
        a=2*math.pi*i/4+.4;o=V([math.cos(a),0,math.sin(a)]); parts['chan%d'%i]=prot([('c',o*12+V([0,-22,0]),o*15+V([0,22,0]),7),('c',o*22+V([0,-20,0]),o*21+V([0,20,0]),7),('e',o*17+V([0,-34,0]),[11,12,11])],'#c79bff' if i%2 else '#a97bf0',2600,seed=50+i,sp=3.2)
    sc=trimesh.Scene()
    for k,m in parts.items(): m=m.copy(); m.apply_scale(.022); _=m.vertex_normals; sc.add_geometry(m,node_name=k,geom_name=k)
    sc.export(O+'gates.glb'); print('PROT gates',{k:len(m.faces) for k,m in parts.items()},flush=True)
# ------------------------------------------------------------------ hepatocyte, cut open
if want('cell'):
    parts={}; V=np.array
    B=V([2.6,1.7,2.1])
    def box(P,b,r): q=np.abs(P)-(b-r); return np.linalg.norm(np.maximum(q,0),axis=1)+np.minimum(q.max(1),0)-r
    def cell(P): return box(P,B,.85)+noise3(P,31,1.6,.07,3)
    cutc=lambda P:-(np.maximum(P[:,1]-.12+.25*np.sin(P[:,0]*.9)*.3, P[:,2]*0-9)) # remove upper part
    top=lambda P:(P[:,1]-(.02-.21*P[:,2]+.06*np.sin(P[:,0]*1.4+.4)))
    def f_m(P): d=cell(P); return np.maximum(np.maximum(d,-(d+.085)),top(P))
    def c_m(P,N): t=noise3(P,3,4,1,3)*.5+.5; e=np.clip((N[:,1]-.8)/.15,0,1)*(np.abs(top(P))<.05); c=mixc('#e58a96','#f3aab0',t); return c*(1-e[:,None])+hexc('#ffe0dc')*e[:,None]
    parts['membrane']=field(f_m,-B-.3,B+.3,.045,c_m,26000,ao=(.35,.3,.6),smooth=2)
    def f_cy(P): return np.maximum(cell(P)+.1,P[:,1]+.62+.03*np.sin(P[:,0]*3)*np.cos(P[:,2]*2.7))
    parts['cytosol']=field(f_cy,-B-.3,V([B[0]+.3,-.3,B[2]+.3]),.06,lambda P,N:mixc('#c96a78','#dc8790',noise3(P,12,3,1,3)*.6+.5),9000,ao=(.3,.25,.35))
    nc=V([-.35,-.28,-.15])
    def nuc(P): return np.linalg.norm(P-nc,axis=1)-.92+noise3(P,17,2.,.02,2)
    wedge=lambda P:np.maximum(-(P[:,1]-nc[1]-.12),-(P[:,2]-nc[2]-.1)) # keep where wedge>0 removed
    def f_n(P): return np.maximum(nuc(P),-np.maximum(-(P[:,1]-nc[1]-.10),-(P[:,2]-nc[2]-.05)))
    fib=np.stack([np.cos(np.arange(260)*2.399963)*np.sqrt(1-(1-2*(np.arange(260)+.5)/260)**2),1-2*(np.arange(260)+.5)/260,np.sin(np.arange(260)*2.399963)*np.sqrt(1-(1-2*(np.arange(260)+.5)/260)**2)],1); ft=cKDTree(fib)
    def c_n(P,N):
        d=nuc(P); surf=d>-.02; u=(P-nc)/np.linalg.norm(P-nc,axis=1,keepdims=True); pd=ft.query(u)[0]; pore=np.clip((.05-pd)/.02,0,1); s=mixc('#7a5bd1','#8f74e0',noise3(P,5,3,1,2)*.5+.5); s=s*(1-pore[:,None])+hexc('#3d2a86')*pore[:,None]
        ch=noise3(P,9,6.,1,4); i=mixc('#c9b7ff','#5a3fb0',np.clip(ch*1.6+.45,0,1)); nl=np.linalg.norm(P-(nc+V([.18,0.05,.12])),axis=1); q=np.clip((.30-nl)/.05,0,1); i=i*(1-q[:,None])+hexc('#ff7da3')*q[:,None]; rim=np.clip((d+.06)/.03,0,1); i=i*(1-rim[:,None])+hexc('#e6dcff')*rim[:,None]
        return np.where(surf[:,None],s,i)
    parts['nucleus']=field(f_n,nc-1.1,nc+1.1,.017,c_n,26000,ao=(.2,.18,.5),smooth=2)
    # rough ER: wavy concentric sheets hugging the nucleus on the right
    def er(P):
        q=P-nc; r=np.linalg.norm(q*V([1,1.15,1]),axis=1); ang=np.arctan2(q[:,2],q[:,0]); w=.05*np.sin(ang*7+q[:,1]*3)+.03*np.sin(q[:,1]*9+ang*3); d=np.full(len(P),9.)
        for k,rr in enumerate((1.12,1.30,1.48,1.66)):
            a0=-1.35+.12*k; a1=1.05-.1*k; lim=np.maximum(np.maximum(a0-ang,ang-a1)*rr,np.abs(q[:,1]+.12)-(.50-.05*k)); d=np.minimum(d,np.maximum(np.abs(r+w-rr)-.034,lim))
        return d
    parts['rer']=field(lambda P:np.maximum(er(P),-.0-9),V([-.4,-1.2,-2.1]),V([2.1,.75,1.9]),.030,lambda P,N:mixc('#4c7fe6','#86aef8',noise3(P,21,5,1,2)*.5+.5),30000,ao=(.12,.1,.6),smooth=2)
    ev=np.asarray(parts['rer'].vertices);en=np.asarray(parts['rer'].vertex_normals); id_=rng.permutation(len(ev))[:3000]; keep=[]; 
    for i in id_:
        if len(keep)>=430: break
        if keep and np.min(np.linalg.norm(ev[keep]-ev[i],axis=1))<.07: continue
        keep.append(i)
    rb=[]; 
    for i in keep: s=trimesh.creation.icosphere(subdivisions=0,radius=.026); s.apply_translation(ev[i]+en[i]*.016); rb.append(paint(s,'#ffd27a'))
    parts['ribosomes']=cat(rb)
    # smooth ER tubules
    def walk(p0,n_,step,seed,lim):
        r=np.random.default_rng(seed); p=V(p0,float) if False else np.array(p0,float); d=r.normal(size=3); out=[p.copy()]
        for _ in range(n_):
            d=d*.72+r.normal(size=3)*.55; d/=np.linalg.norm(d); p=p+d*step
            for a in range(3):
                if p[a]<lim[0][a] or p[a]>lim[1][a]: d[a]*=-1; p[a]=np.clip(p[a],lim[0][a],lim[1][a])
            out.append(p.copy())
        return np.array(out)
    lim=(V([.7,-.62,.75]),V([2.2,-.05,1.75])); paths=[walk([1.4,-.3,1.2],34,.13,s,lim) for s in(1,2,3,4)]
    segp=np.vstack([np.linspace(a,b,5) for w in paths for a,b in zip(w[:-1],w[1:])]); st_=cKDTree(segp)
    parts['ser']=field(lambda P:st_.query(P)[0]-.052,lim[0]-.15,lim[1]+.15,.026,lambda P,N:mixc('#38b0a8','#7fdcd2',noise3(P,2,6,1,2)*.5+.5),15000,ao=(.10,.09,.6),smooth=2)
    # Golgi: curved stack + vesicles
    gc=V([1.05,-.22,-1.45])
    def golgi(P):
        q=P-gc; d=np.full(len(P),9.)
        for k in range(5):
            y=-.26+.125*k; w=.62-.07*abs(k-2); bowl=.35*(q[:,0]**2+q[:,2]**2*1.6); r=np.sqrt((q[:,0]/w)**2+(q[:,2]/(w*.62))**2); e=.028+.03*np.clip(r,0,1)**4; d=np.minimum(d,np.maximum(np.abs(q[:,1]-y-bowl)-e,(r-1)*w*.6))
        return d-.012
    parts['golgi']=field(golgi,gc-.85,gc+.95,.022,lambda P,N:mixc('#f0a63a','#ffd287',noise3(P,2,5,1,2)*.5+.5),16000,ao=(.10,.09,.6),smooth=2)
    ms=[]; 
    for i in range(16):
        a=rng.uniform(0,6.28);r_=rng.uniform(.66,.95); s=trimesh.creation.icosphere(subdivisions=2,radius=rng.uniform(.045,.075)); s.apply_translation(gc+V([r_*math.cos(a),rng.uniform(-.25,.35),r_*.7*math.sin(a)])); ms.append(paint(s,'#ffcf80'))
    parts['vesicles']=cat(ms)
    # small mitochondria: sausages, some cut to show cristae
    def small(L_,R_,open_,seed):
        def cap(P,r): d=P.copy(); d[:,0]=P[:,0]-np.clip(P[:,0],-L_,L_); return np.linalg.norm(d,axis=1)-r+noise3(P,seed,5,.008,2)
        if not open_: return field(lambda P:cap(P,R_),[-L_-R_-.08]+[-R_-.08]*2,[L_+R_+.08]+[R_+.08]*2,.022,lambda P,N:mixc('#d9603f','#f08a5c',np.sin(P[:,0]*42)*.22+.4+noise3(P,3,9,1,2)*.3),1400,ao=(.1,.08,.25),smooth=2)
        def f(P):
            w=.03*np.sin(P[:,2]*22+P[:,0]*6); cr=np.abs(((P[:,0]+w+.045)%.09)-.045)-.012; reach=np.where((np.floor((P[:,0]+w+.045)/.09).astype(int)%2)==0,P[:,2],-P[:,2])-.05
            return np.maximum(np.maximum(cap(P,R_),-np.maximum(np.maximum(cr,reach),cap(P,R_-.03))),P[:,1]-.015)
        return field(f,[-L_-R_-.08]+[-R_-.08]*2,[L_+R_+.08]+[R_+.08]*2,.012,lambda P,N:np.where((cap(P,R_)>-.028)[:,None],mixc('#d9603f','#e8744d',noise3(P,3,9,1,2)*.4+.5),mixc('#ffcf8a','#f3a55c',noise3(P,6,14,1,2)*.6+.5)),5200,ao=(.05,.04,.5),smooth=1)
    spots=[(-1.75,-.30,1.15,.5,1),(-2.0,-.38,.05,1.4,0),(-1.6,-.34,-1.35,-.5,1),(.25,-.36,1.55,.1,1),(-.75,-.45,1.65,-.3,0),(2.15,-.40,.1,1.3,1),(2.05,-.36,-.95,.9,0),(-.4,-.42,-1.62,.15,1),(.25,-.55,-1.2,1.0,0)]
    ms=[]
    for i,(x,y,z,a,o) in enumerate(spots): m=small(.26+.05*(i%3),.15,o,60+i); m.apply_transform(trimesh.transformations.rotation_matrix(a,[0,1,0])); m.apply_translation([x,y+.05,z]); ms.append(m)
    parts['mitochondria']=cat(ms)
    def balls(items,sub=2): 
        ms=[]
        for (x,y,z,r,c) in items: s=trimesh.creation.icosphere(subdivisions=sub,radius=r); s.vertices+=s.vertex_normals*noise3(np.asarray(s.vertices)*8+x*7,int(abs(x*100)),2,.05*r,2)[:,None]; s.apply_translation([x,y,z]); g=np.clip(.55+.5*s.vertex_normals[:,1],0,1); ms.append(paint(s,np.clip(hexc(c)*(.62+.45*g[:,None]),0,1)))
        return cat(ms)
    parts['lysosomes']=balls([(-1.15,-.36,1.2,.15,'#b04fd0'),(-2.1,-.42,-.75,.13,'#b04fd0'),(1.75,-.42,-1.55,.14,'#b04fd0'),(.75,-.44,.95,.11,'#b04fd0')],3)
    parts['peroxisomes']=balls([(-1.2,-.4,-1.7,.12,'#3fae5d'),(-1.55,-.42,.62,.11,'#3fae5d'),(1.9,-.44,.95,.12,'#3fae5d'),(.0,-.46,-1.95+.6,.1,'#3fae5d')],3)
    parts['lipid']=balls([(-2.05,-.34,.62,.17,'#ffd24d'),(-1.72,-.42,.95-1.55,.12,'#ffd24d'),(.72,-.4,1.72,.15,'#ffd24d'),(2.2,-.42,-.42,.13,'#ffd24d')],3)
    gl=[]
    for (cx,cz) in((-.05,1.18),(.45,1.28),(-1.3,-.95),(-1.0,-1.25),(1.55,.35),(1.5,-.75),(.18,1.02)):
        for j in range(15): 
            v=rng.normal(size=3); v/=np.linalg.norm(v); s=trimesh.creation.icosphere(subdivisions=1,radius=.034); s.apply_translation(V([cx,-.44,cz])+v*.075*rng.uniform(.5,1)); gl.append(paint(s,'#ff6fb0' if j%2 else '#ff9ac8'))
    parts['glycogen']=cat(gl)
    save('cell',parts,scale=.5,center=[0,-.35,0])
# ------------------------------------------------------------------ artery with plaque
if want('artery'):
    V=np.array; Lh=1.9
    def polar(P): return np.sqrt(P[:,1]**2+P[:,2]**2),np.arctan2(P[:,2],P[:,1])
    def lum(P):
        r,a=polar(P); g=np.exp(-((P[:,0]-.1)/.85)**2); bump=g*.60*np.exp(-((np.angle(np.exp(1j*(a-math.pi))))/.95)**2); return .80-bump+.012*np.sin(a*9+P[:,0]*2)
    ro=lambda P:1.32+.03*noise3(P,3,3,1,2)
    def f(P): r,a=polar(P); w=np.maximum(r-ro(P),lum(P)-r); q=np.maximum(np.abs(P[:,0])-Lh,w); return np.maximum(q,np.minimum(P[:,1],-0*P[:,1]+(P[:,1]))-9) 
    def fcut(P): return np.maximum(f(P),P[:,2]-.02)
    def col(P,N):
        r,a=polar(P); l=lum(P); d=r-l; n=noise3(P,7,7,1,3); base0=.80+.012*np.sin(a*9+P[:,0]*2)
        endo=mixc('#ff9d95','#ffb7ab',n*.5+.5); media=mixc('#c4453f','#dd6a5c',np.sin(r*70+n*2)*.35+.5); adv=mixc('#f0cfa8','#e2b58a',np.sin(a*26+n*5)*.4+.5)
        c=np.where((r<1.13)[:,None],media,adv); thick=base0-l; pl=(thick>.05)&(r<base0+.015); capd=d
        core=mixc('#ffd257','#f0b52f',n*.7+.5); cap=mixc('#f3e3cf','#e6cdb1',n*.5+.5); foam=np.clip((noise3(P,11,16,1,2)-.25)*6,0,1); core=core*(1-foam[:,None])+hexc('#fff0b8')*foam[:,None]
        c=np.where(pl[:,None],np.where((capd<.10)[:,None],cap,core),c); el=np.abs(r-base0)<.016; c=np.where((el&(r>l+.03))[:,None],np.tile(hexc('#7a2d63'),(len(P),1)),c); c=np.where((d<.022)[:,None],endo,c); return c
    wall=field(fcut,[-2.05,-1.5,-1.5],[2.05,1.5,1.5],.020,col,70000,ao=(.3,.25,.55),smooth=1)
    save('artery',{'wall':wall},scale=.55,center=[0,0,0])
print('CELLSDONE',flush=True)
