"""Tissue models sculpted from histology: python tissues.py [name ...] -> out/t_<name>.bin, out/tissues.json. Units are free (about 4 high)."""
import sys, json, time, os
from tk import *
mix=lambda a,b,t:a*(1-t)+b*t
def split(m,V,T,lab,info,pat=0,occ=True):
    """one surface, several parts: info[label] = (name, group, colour)"""
    tl=np.sort(lab[T],axis=1)[:,1]
    for k,(n,g,c) in info.items():
        t=T[tl==k]; 
        if not len(t): continue
        u,i=np.unique(t,return_inverse=True); v,f=V[u],i.reshape(-1,3).astype(np.int32); m.add(n,g,v,f,c,pat=pat,occ=occ); m.parts[-1]['N']=normals(V,T)[u]
def nephron():
    m=Model(); G=Grid((-2.5,-2.5,-.62),(1.8,2.2,.62),.0165); C=np.array([-1.3,1.2,0]); H=C+[-.4,0,0]
    seg=dict(p=spline([C+[.5,0,0],(-.6,1.2,.02),(-.36,1.5,.1),(-.06,1.76,.04),(.2,1.56,-.1),(.02,1.3,-.12),(-.24,1.13,.04),(-.32,.86,.12),(-.04,.76,.1),(.16,.96,-.02),(.29,.74,-.1),(.1,.5,-.04),(-.1,.28,0),(-.13,0,0)]),l=spline([(-.13,0,0),(-.14,-.4,0),(-.14,-1.6,0),(-.08,-1.95,0),(.06,-2.04,0),(.17,-1.9,0),(.19,-1.6,0),(.19,-.9,0)]),t=spline([(.19,-.9,0),(.2,-.7,0),(.22,0,0),(.3,.3,-.02),(.42,.55,-.05)]),d=spline([(.42,.55,-.05),(.62,.8,.05),(.48,1.08,.1),(.64,1.36,.04),(.9,1.42,-.06),(.98,1.15,-.08),(.84,.92,0),(1.02,.72,.08),(1.3,.82,.02),(1.48,.72,0)]),c=spline([(1.5,1.95,0),(1.5,1,0),(1.52,-2.42,0)]))
    ro=dict(p=.135,l=.062,t=.105,d=.112,c=.155); ri=dict(p=.066,l=.032,t=.055,d=.062,c=.088); O=G.full(); I=G.full()
    for k in seg: tube(G,O,seg[k],ro[k]*(1+.05*np.sin(np.arange(len(seg[k]))*.9))); tube(G,I,seg[k],ri[k])
    ball(G,O,C,.56); ball(G,I,C,.512); ball(G,I,C+[.02,.05,.66],.56); tube(G,I,np.array([H-[.3,0,0],H]),.13); tube(G,I,np.array([[1.5,1.8,0],[1.5,2.3,0]]),.088); tube(G,I,np.array([[1.52,-2.3,0],[1.52,-2.6,0]]),.088)
    V,T=mesh(G,np.maximum(O,-I),46000); keys='pltdc'; P=np.vstack([seg[k] for k in keys]); L=np.concatenate([[i]*len(seg[k]) for i,k in enumerate(keys)]); lab=L[cKDTree(P).query(V)[1]]; lab[np.linalg.norm(V-C,axis=1)<.585]=5
    J=lambda h:(lambda v,n:jitter(np.broadcast_to(hexc(h),v.shape),v)); split(m,V,T,lab,{0:('Proximal tubule','proximal',J('#dd9a68')),1:('Thin loop of Henle','loop',J('#f1d7ae')),2:('Thick ascending limb','thick',J('#cf7f9d')),3:('Distal tubule','distal',J('#8fb0dd')),4:('Collecting duct','collecting',J('#ecc65c')),5:('Bowman capsule','capsule',J('#f3dcc0'))},pat=1)
    r=np.random.default_rng(4); g=G.full(); loops=[]
    for i in range(10):
        a=i/10*2*np.pi; u=np.array([.35,np.cos(a),np.sin(a)]); u/=np.linalg.norm(u); w=np.cross(u,[1,0,0]); w/=np.linalg.norm(w); k=.30+.07*r.random(); p=spline([H,H+[.1,.05*np.cos(a),.05*np.sin(a)],C+u*k*.8-w*.12+[-.05,0,0],C+u*k+[.12,0,0],C+u*k*.55+w*.14+[.26,0,0],C+u*k*.75+w*.24+[.02,0,0],C-[.2,0,0]+w*.1,H+[.02,.03,0]],step=.04); loops.append(p); tube(G,g,p,.052)
    V,T=mesh(G,g,13000); m.add('Glomerulus','capillary',V,T,lambda v,n:jitter(np.broadcast_to(hexc('#cf2430'),v.shape),v,.1),pat=0)
    af=spline([(-2.42,.72,0),(-2.1,.9,0),(-1.88,1.1,0),H]); ef=spline([H+[0,.03,0],(-1.88,1.42,.02),(-1.74,1.76,.05),(-1.3,1.96,.1),(-.8,1.96,.16),(-.45,1.86,.22),(-.1,1.99,.2),(.36,1.8,.16),(.5,1.52,.2),(.2,1.22,.24),(-.1,1.42,.25),(-.47,1.1,.26),(-.16,.6,.27),(.26,.36,.22),(.03,.1,.2),(.02,-.5,.17),(.03,-1.5,.15),(.24,-1.8,.13),(.38,-1.5,.14),(.42,-.6,.15),(.62,.2,.16),(.78,.56,.2),(.8,1.22,.2),(1.18,1.32,.18),(1.22,.4,.2),(1.16,-.4,.15),(1.1,-1.3,.1),(1.05,-2.3,.1)],step=.06)
    f=G.full(); tube(G,f,af,np.linspace(.105,.085,len(af))); V,T=mesh(G,f,1600); m.add('Arteriole that brings blood in','arteriole',V,T,'#cf2430')
    n=len(ef); f=G.full(); tube(G,f,ef,np.interp(np.arange(n)/n,[0,.1,.14,.8,1],[.066,.066,.046,.046,.075])); V,T=mesh(G,f,11000); tr=cKDTree(ef); m.add('Capillaries round the tubules','peritubular',V,T,lambda v,nn:mix(hexc('#cf2430'),hexc('#3a57ad'),np.clip((tr.query(v)[1]/n-.15)/.6,0,1)[:,None]))
    m.paths=dict(filtrate=[C+[-.1,.1,.3],C+[.35,0,.1]]+[p for k in 'pltd' for p in seg[k][::4]]+list(seg['c'][len(seg['c'])//3::5]),blood=list(af[::4])+list(loops[2][::5])+list(ef[::5]),tuft=[p for l in loops[::3] for p in l[::5]]); m.bake(.4,.35); return m
def villus():
    m=Model(); G=Grid((-2.05,-1.2,-.8),(2.05,2.3,.8),.0185); X,Y,Z=np.meshgrid(*G.ax,indexing='ij',sparse=True)
    ax=[((0,0),2.12,.5),((-1.27,-.12),1.42,.42),((1.28,-.08),1.62,.44)]; S=G.full()
    for (x,z),top,r in ax: P=np.stack([np.full(24,x)+.05*np.sin(np.linspace(0,3,24)+x*3),np.linspace(-1.,top-r,24),np.full(24,z)],1); tube(G,S,P,r*(1+.06*np.sin(np.linspace(0,9,24)+x)))
    slab=np.maximum(Y+.62,-1e9)+0*X+0*Z; S=smin(S,slab.astype(F32),.22); pit=G.full(); [tube(G,pit,np.array([(x,-.5,z),(x*1.02,-1.02,z)]),.075) for x in (-.66,.67) for z in (-.3,.12)]; S=np.maximum(S,-pit); edge=np.maximum(np.maximum(np.abs(X)-1.98,np.abs(Z)-.74),-(Y+1.16)); S=np.maximum(S,edge+0*Y).astype(F32)
    gr=np.gradient(S,G.h); shell=np.maximum(S,-(S+.18)); r=np.random.default_rng(2); idx=np.argwhere(np.abs(S+.09)<.0093); pts=G.lo+idx*G.h; pts=pts[r.permutation(len(pts))]; keep=[]; 
    tr=None; sp=.148; cell=set(); q=np.floor(pts/(sp/1.0)).astype(int); 
    from collections import defaultdict
    H=defaultdict(list)
    for p,k in zip(pts,map(tuple,q)):
        ok=True
        for a in (-1,0,1):
            for b in (-1,0,1):
                for c in (-1,0,1):
                    for o in H.get((k[0]+a,k[1]+b,k[2]+c),()):
                        if ((o-p)**2).sum()<sp*sp: ok=False;break
                    if not ok:break
                if not ok:break
            if not ok:break
        if ok: H[k].append(p); keep.append(p)
    C=np.array(keep); f,cid=cells(G,C,.007,shell); V,T=mesh(G,f,62000); goblet=r.random(len(C))<.08; near=cKDTree(C).query(V)[1]; iv=tuple(np.clip(np.round((V-G.lo)/G.h).astype(int),0,G.n-1).T); dep=np.clip(-S[iv]/.18,0,1)[:,None]
    def col(v,n): c=mix(hexc('#ffd3bd'),hexc('#d98a76'),np.clip(dep*2.2-.1,0,1)); c=np.where(goblet[near][:,None],mix(hexc('#e8f1d4'),hexc('#bcd39a'),dep),c); return np.clip(c*(1+.12*(r.random(len(C))[near][:,None]-.5)),0,1)
    m.add('Lining cells','lining',V,T,col,pat=0)
    core=(S+.185).astype(F32); V,T=mesh(G,core,9000); m.add('Core of the villus','core',V,T,'#efc2ae',pat=1,occ=False)
    g3=np.stack([x[tuple(np.clip(np.round((C-G.lo)/G.h).astype(int),0,G.n-1).T)] for x in gr],1); g3/=np.linalg.norm(g3,axis=1,keepdims=True)+1e-9; w=(np.abs(C[:,0])<.62)&(C[:,1]>-.55)&(np.abs(C[:,2])<.32)&~goblet; NU=C[w]-g3[w]*.035; f=G.full(); [ball(G,f,p,.036) for p in NU]; V,T=mesh(G,f,len(NU)*34); m.add('Nuclei of the lining cells','nuclei',V,T,'#5b3f8f',occ=False)
    lac=spline([(.0,-1.15,0),(.02,0,0),(.0,1.0,0),(.01,1.5,0)]); f=G.full(); tube(G,f,lac,np.linspace(.1,.085,len(lac))); V,T=mesh(G,f,1500); m.add('Lacteal, a lymph vessel','lacteal',V,T,'#eef0b4')
    A=spline([(-.2,-1.15,-.02),(-.22,.2,-.02),(-.2,1.2,-.02),(-.12,1.62,-.04)]); W=spline([(.12,1.62,-.04),(.2,1.2,-.02),(.23,.2,-.02),(.22,-1.15,-.02)]); f=G.full(); tube(G,f,A,.042); V,T=mesh(G,f,1300); m.add('Arteriole','arteriole',V,T,'#cf2430'); f=G.full(); tube(G,f,W,.055); V,T=mesh(G,f,1500); m.add('Vein towards the liver','venule',V,T,'#3a57ad')
    f=G.full(); 
    for j,y in enumerate(np.linspace(-.45,1.45,10)):
        for s in (-1,1): th=np.linspace(np.pi,0,14); rr=.265*np.ones(14); P=np.stack([rr*np.cos(th),y+.09*np.sin(th*3+j)+.06*np.sin(th),s*rr*np.sin(th)*1.02-.0],1); P[0]=[-.215,y,-.02]; P[-1]=[.215,y,-.02]; tube(G,f,P,.021)
    top=[spline([(-.12,1.62,-.04),(-.05,1.78,z),(.05,1.78,z),(.12,1.62,-.04)]) for z in (-.14,0,.14)]; [tube(G,f,p,.024) for p in top]; V,T=mesh(G,f,16000); m.add('Capillaries','capillary',V,T,lambda v,n:mix(hexc('#cf2430'),hexc('#3a57ad'),np.clip(v[:,:1]/.42+.5,0,1)),occ=False)
    m.paths=dict(sugar=[(-1.05,2.2,.3),(-.75,1.6,.16),(-.52,1.05,.04),(-.36,.98,-.02),(-.27,.9,-.06),(-.1,.85,-.24),(.12,.82,-.22),(.22,.7,-.02),(.23,.2,-.02),(.22,-1.15,-.02)],fat=[(1.05,2.25,.3),(.8,1.8,.18),(.52,1.25,.04),(.36,1.15,0),(.18,1.05,0),(.02,.9,0),(.02,0,0),(0,-1.15,0)]); m.bake(.4,.25); return m
def gutcell():
    m=Model(); G=Grid((-1.75,-1.95,-.62),(1.75,1.75,.62),.0175); X,Y,Z=np.meshgrid(*G.ax,indexing='ij',sparse=True); W=1.08
    def box(cx,g=0.): q=np.stack(np.broadcast_arrays(np.abs(X-cx)-(W/2-.03-g)+.16,np.abs(Y-.05)-(1.15-g)+.16,np.abs(Z)-(.56-g)+.16)); return (np.linalg.norm(np.maximum(q,0),axis=0)+np.minimum(q.max(0),0)-.16).astype(F32)
    cx=(-1.1,0.,1.1); outer=np.minimum.reduce([box(c) for c in cx]); inner=np.minimum.reduce([box(c,.055) for c in cx]); fr=(Z-.2+0*X+0*Y).astype(F32); r=np.random.default_rng(5)
    mv=G.full(); xs=np.arange(-1.6,1.61,.105)
    for x in xs:
        if min(abs(x+.55),abs(x-.55))<.055: continue
        for z in np.arange(-.46,.2,.105): h=.25+.03*r.random(); tube(G,mv,np.array([(x+(r.random()-.5)*.02,1.14,z),(x+(r.random()-.5)*.03,1.2+h,z)]),.034)
    shell=np.maximum(np.maximum(outer,-inner),fr); f=smin(shell,mv,.03); V,T=mesh(G,f,42000); m.add('Cell membrane and brush border','membrane',V,T,lambda v,n:mix(hexc('#e9a48d'),hexc('#ffd9c4'),np.clip((v[:,1:2]-1.0)/.3,0,1)),pat=0)
    f=np.maximum(np.minimum.reduce([box(c,.056) for c in cx]),fr+.62); V,T=mesh(G,f,3000); m.add('Cell fluid','cytosol',V,T,'#f3c9b4',occ=False)
    f=G.full(); [ball(G,f,(c+.02,-.42,-.12),.29,sq=(1,1.12,1)) for c in cx]; V,T=mesh(G,f,5000); m.add('Nucleus','nucleus',V,T,'#7a57b0',pat=1)
    f=G.full(); 
    for c in cx:
        for k in range(9): a=r.random()*3.1; y=.1+.82*r.random() if k<6 else -.86-.08*r.random(); x=c+(r.random()-.5)*.66; z=-.1-.25*r.random(); d=np.array([np.cos(a)*.35,np.sin(a),0])*.11; tube(G,f,np.array([np.array([x,y,z])-d,np.array([x,y,z])+d]),.062)
    V,T=mesh(G,f,9000); m.add('Mitochondria','mito',V,T,'#e58a3c')
    f=G.full(); [tube(G,f,np.array([(x,1.0,z),(x,.93,z)]),.052) for x in (-.55,.55) for z in np.arange(-.5,.2,.1)]; V,T=mesh(G,f,2500); m.add('Tight junction','junction',V,T,'#4b6b8c')
    cap=np.maximum(np.maximum(np.abs(np.hypot(Y+1.58,Z*1.0)-.29)-.035,fr),np.abs(X)-1.72).astype(F32); V,T=mesh(G,np.broadcast_to(cap,G.n).copy(),7000); m.add('Capillary','capillary',V,T,'#d8707a',pat=1)
    def carrier(p,ax,h=.34,R=.105):
        f=G.full(); p=np.array(p); a=np.array(ax,float); b=np.array([0,0,1.]); c=np.cross(a,b)
        for k in range(8): t=k/8*2*np.pi; q=p+(b*np.cos(t)+c*np.sin(t))*R; tw=(b*np.cos(t+.5)+c*np.sin(t+.5))*R; tube(G,f,np.array([q-a*h/2,p+tw+a*h/2]),.047)
        return f
    up=np.minimum.reduce([carrier((x,1.2,.1),(0,1,0),.36) for x in (-.27,.3)]); V,T=mesh(G,up,5200); m.add('SGLT1, sodium and glucose together','sglt',V,T,lambda v,n:jitter(np.broadcast_to(hexc('#3f7fe0'),v.shape),v))
    dn=carrier((.27,-1.08,.1),(0,1,0),.32); V,T=mesh(G,dn,2600); m.add('GLUT2, lets glucose out','glut',V,T,'#2fae74'); pu=carrier((-.27,-1.08,.1),(0,1,0),.4,.12); V,T=mesh(G,pu,2800); m.add('Sodium pump, run by ATP','pump',V,T,'#ef5f86')
    m.paths=dict(glucose=[(.05,1.72,.22),(.3,1.45,.16),(.3,1.2,.1),(.3,.95,.1),(.18,.4,.16),(.34,-.2,.2),(.27,-.8,.12),(.27,-1.08,.1),(.27,-1.32,.08),(.5,-1.56,.1),(1.7,-1.58,.1)],sodium=[(.6,1.72,.22),(.36,1.45,.16),(.34,1.2,.1),(.34,.95,.1),(-.1,.55,.18),(-.38,.0,.2),(-.27,-.8,.12),(-.27,-1.08,.1),(-.27,-1.32,.08),(-.05,-1.6,.12),(1.7,-1.64,.12)]); m.bake(.45,.3); return m
def lobule():
    m=Model(); G=Grid((-2.15,-.62,-2.15),(2.15,.62,2.15),.0175); X,Y,Z=np.meshgrid(*G.ax,indexing='ij',sparse=True); r=np.random.default_rng(8); R=1.84; hexd=np.maximum.reduce([np.abs(X*np.cos(a)+Z*np.sin(a)) for a in (np.pi/6,np.pi/2,5*np.pi/6)])-R*np.cos(np.pi/6)
    ang=np.arctan2(X,Z); rad=np.hypot(X,Z); reg=np.maximum(hexd+0*Y,np.abs(Y)-.5); cutw=(np.minimum((np.radians(40)-np.abs(ang))*rad,Y+.16)+0*X).astype(F32); reg=np.maximum(np.maximum(reg,cutw),(.27-rad)+0*Y).astype(F32)  # hexagon, minus the front wedge, minus room for the central vein
    C=[]; ring=.36
    while ring<1.9:
        n=10 if ring<.66 else 20 if ring<1.2 else 38
        for k in range(n):
            a=(k+.5*(n==20)+.25*(n==38))/n*2*np.pi+.05*np.sin(ring*4+k)
            for y in np.arange(-.44,.5,.165): C.append((ring*np.sin(a)+(r.random()-.5)*.03,y+(r.random()-.5)*.03+.04*(k%2),ring*np.cos(a)+(r.random()-.5)*.03))
        ring+=.165
    C=np.array(C); f,_=cells(G,C,.006,reg,far=.098); V,T=mesh(G,f,88000); near=cKDTree(C).query(V)[1]; t=r.random(len(C)); d=np.hypot(C[:,0],C[:,2])
    m.add('Liver cells','hepatocyte',V,T,lambda v,n:np.clip(mix(hexc('#c98a63'),hexc('#a8503c'),np.clip((d[near]-.4)/1.4,0,1)[:,None])*(1+.22*(t[near][:,None]-.5)),0,1))
    cv=np.maximum(np.abs(np.hypot(X,Z)-.2)-.03,np.abs(Y)-.56).astype(F32); V,T=mesh(G,np.broadcast_to(cv,G.n).copy(),3500); m.add('Central vein','central',V,T,'#3a57ad',pat=1)
    pv,ha,bd=G.full(),G.full(),G.full(); tri=[]
    for k in range(6):
        a=k/6*2*np.pi; u=np.array([np.sin(a),0,np.cos(a)]); w=np.array([np.cos(a),0,-np.sin(a)]); P=u*1.86; tri.append(P)
        tube(G,pv,np.array([P-w*.07+[0,-.56,0],P-w*.07+[0,.56,0]]),.1); tube(G,ha,np.array([P+w*.08+u*.05+[0,-.56,0],P+w*.08+u*.05+[0,.58,0]]),.04); tube(G,bd,np.array([P+w*.1-u*.07+[0,-.56,0],P+w*.1-u*.07+[0,.58,0]]),.05)
    for n,g,f,c,k in (('Portal vein branch, from the gut','portal',pv,'#4a63b8',4000),('Hepatic artery branch','artery',ha,'#cf2430',2200),('Bile duct','bile',bd,'#6f9a35',2600)): V,T=mesh(G,f,k); m.add(n,g,V,T,c)
    def ray(a): return [np.array([np.sin(a)*q,.53,np.cos(a)*q]) for q in np.linspace(1.72,.2,12)]
    gaps=[(k+.5+.25)/38*2*np.pi for k in range(0,38)]; pick=sorted(gaps,key=lambda a:min(abs((a-k*np.pi/3+np.pi)%(2*np.pi)-np.pi) for k in range(6)))[:12]; m.paths={f'sinus{i}':ray(a) for i,a in enumerate(pick)}; m.bake(.35,.2); return m
def islet():
    m=Model(); G=Grid((-1.9,-1.6,-1.35),(1.9,1.6,1.25),.0195); r=np.random.default_rng(12); R=.86
    P=r.normal(size=(210,3)); P=P/np.linalg.norm(P,axis=1,keepdims=True)*(R*.93)*r.random((210,1))**(1/3); ins=lambda p:p*np.minimum(1,(R-.09)/np.maximum(np.linalg.norm(p,axis=1,keepdims=True),1e-9)); P=relax(P,ins,k=24,step=.5); S=G.full(); ball(G,S,(0,0,0),R); wob=.03*np.sin(3*G.pts()[...,0]+1)*np.cos(4*G.pts()[...,1]); S=(S+wob).astype(F32)
    d=np.linalg.norm(P,axis=1)/R; kind=np.where(r.random(210)<np.where(d>.72,.42,.1),1,0); kind[r.random(210)<.08]=2; f,_=cells(G,P,.008,S); V,T=mesh(G,f,34000); near=cKDTree(P).query(V)[1]; t=r.random(210); K=np.array([hexc('#4c9be0'),hexc('#f0745c'),hexc('#f4cf57')]); lab=kind[near]
    for k,(n,g) in enumerate([('Beta cells, insulin','beta'),('Alpha cells, glucagon','alpha'),('Delta cells, somatostatin','delta')]):
        tl=np.sort(lab[T],axis=1)[:,1]==k; u,i=np.unique(T[tl],return_inverse=True); m.add(n,g,V[u],i.reshape(-1,3).astype(np.int32),(lambda v,nn,q=np.clip(K[k]*(1+.22*(t[near[u]][:,None]-.5)),0,1):q)); m.parts[-1]['N']=normals(V,T)[u]
    A=[]; 
    for _ in range(4000):
        p=np.array([(r.random()-.5)*3.4,(r.random()-.5)*2.8,-1.05+r.random()*1.5]); q=np.linalg.norm(p)
        if q<R+.34 or (p[2]>-.05 and np.hypot(p[0],p[1])<1.12): continue
        if all(np.linalg.norm(p-a)>.6 for a in A): A.append(p)
    A=np.array(A); C=[];O=[]
    for i,a in enumerate(A): q=r.normal(size=(13,3)); q/=np.linalg.norm(q,axis=1,keepdims=True); q=relax(q,lambda z:z/np.linalg.norm(z,axis=1,keepdims=True),k=14,step=.5); C.append(a+q*.19); O+=[i]*13
    C=np.vstack(C); O=np.array(O); S=G.full(); [ball(G,S,a,.31) for a in A]; f,_=cells(G,C,.007,S); hole=G.full(); [ball(G,hole,a,.05) for a in A]; f=np.maximum(f,-hole); V,T=mesh(G,f,52000); near=cKDTree(C).query(V)[1]; dd=np.linalg.norm(V-A[O[near]],axis=1); t=r.random(len(C)); m.add('Acini, digestive enzymes','acini',V,T,lambda v,n:np.clip(mix(hexc('#f3a9bd'),hexc('#9a78b8'),np.clip((dd-.1)/.16,0,1)[:,None])*(1+.2*(t[near][:,None]-.5)),0,1))
    f=G.full(); cap=[spline([(-1.85,.35,.75),(-1.1,.42,.86),(-.7,.35,.72),(-.35,.1,.86),(.05,.25,.93),(.4,.05,.87),(.75,-.3,.72),(1.2,-.45,.82),(1.85,-.35,.75)]),spline([(-.35,.1,.86),(-.2,-.3,.86),(.1,-.5,.77),(.45,-.42,.76),(.75,-.3,.72)]),spline([(-.7,.35,.72),(-.35,.6,.62),(.1,.62,.68),(.45,.4,.73),(.4,.05,.87)])]; [tube(G,f,p,.058 if i==0 else .042) for i,p in enumerate(cap)]; V,T=mesh(G,f,7000); m.add('Capillary','capillary',V,T,lambda v,n:mix(hexc('#cf2430'),hexc('#7b3f7f'),np.clip(v[:,:1]/3.4+.5,0,1)))
    m.paths=dict(blood=list(cap[0][::3]),beta=[P[i] for i in np.flatnonzero((kind==0)&(P[:,2]>.45))],alpha=[P[i] for i in np.flatnonzero((kind==1)&(P[:,2]>.35))]); m.bake(.35,.2); return m
def alveolus():
    m=Model(); G=Grid((-1.55,-1.35,-1.1),(1.55,2.1,1.0),.0175); r=np.random.default_rng(3); c=[(0,.2,-.2),(-.62,.45,.05),(.62,.42,.02),(-.72,-.35,-.05),(.7,-.4,.0),(0,-.62,.1),(-.35,-.2,-.62),(.4,.05,-.62),(-.3,.95,-.3),(.36,.98,-.22),(.02,.35,.52),(-.32,-.85,-.35),(.42,-.85,-.38)]; R=[.55,.5,.5,.5,.52,.52,.46,.46,.42,.42,.44,.4,.42]
    U=G.full(); [ball(G,U,p,q,.05) for p,q in zip(c,R)]; tube(G,U,np.array([(0,2.4,-.1),(0,1.5,-.12),(0,.9,-.15)]),np.array([.3,.27,.34]),.12); duct=G.full(); tube(G,duct,np.array([(0,2.4,-.1),(0,1.2,-.12),(0,.2,-.15)]),np.array([.245,.23,.3]))
    septa=np.full(G.n,9.,F32); inside=np.minimum.reduce([ball(G,G.full(),p,q-.035) for p,q in zip(c,R)]); wall=np.maximum(U,-inside); wall=np.maximum(wall,-duct); X,Y,Z=np.meshgrid(*G.ax,indexing='ij',sparse=True); cut=(Z-.30+.10*np.sin(X*3)+.0*Y); wall=np.maximum(wall,cut.astype(F32)); V,T=mesh(G,wall,44000); m.add('Wall of the air sacs','wall',V,T,lambda v,n:jitter(np.broadcast_to(hexc('#f2b3b4'),v.shape),v),pat=1)
    idx=np.argwhere(np.abs(U-.004)<.009); pts=G.lo+idx*G.h; pts=pts[(pts[:,1]<1.25)]; pts=pts[r.choice(len(pts),900,replace=False)]; tr=cKDTree(pts); keep=[]; dead=np.zeros(900,bool)
    for i in range(900):
        if not dead[i]: keep.append(i); dead[tr.query_ball_point(pts[i],.175)]=True
    P=pts[keep]; Q=G.pts().reshape(-1,3); near=(np.abs(U.reshape(-1)-.01)<.06)&(Q[:,1]<1.3); d=np.full((len(Q),2),[0.,9.]); d[near]=cKDTree(P).query(Q[near],k=2,workers=2)[0]; e=((d[:,1]-d[:,0])*.5-.036).reshape(G.n); net=np.maximum(e,np.abs(U-.012)-.032).astype(F32); net=np.maximum(net,(cut-.035).astype(F32)); net=nd.gaussian_filter(net,1.0); V,T=mesh(G,net,46000); m.add('Capillary net','capillary',V,T,lambda v,n:mix(hexc('#3a57ad'),hexc('#d3222e'),np.clip(v[:,:1]/2.2+.5+.12*np.sin(v[:,1:2]*5),0,1)))
    f=G.full(); a=spline([(-.42,2.4,.1),(-.44,1.6,.12),(-.6,1.15,.16),(-1.0,.72,.2)]); tube(G,f,a,.075); V,T=mesh(G,f,1500); m.add('Artery, low in oxygen','artery',V,T,'#3a57ad'); f=G.full(); b=spline([(1.0,.72,.2),(.62,1.15,.16),(.44,1.6,.12),(.42,2.4,.1)]); tube(G,f,b,.08); V,T=mesh(G,f,1500); m.add('Vein, rich in oxygen','vein',V,T,'#d3222e')
    f=G.full(); [ball(G,f,p,.075) for p in ((-.3,.02,-.55),(.42,-.55,-.4),(-.95,.4,-.25),(.95,.62,-.2),(.05,-1.0,-.2))]; V,T=mesh(G,f,1800); m.add('Surfactant cells','type2',V,T,'#6cc7a0')
    m.paths=dict(air=[(0,2.3,0),(0,1.4,-.05),(0,.7,-.05),(.0,.2,.05)],sacs=[np.array(p)*.9 for p in c[:6]],blood=list(a[::3])+[(-1.05,.2,.25),(-.6,-.2,.42),(0,-.1,.5),(.6,-.1,.42),(1.05,.3,.25)]+list(b[::3])); m.bake(.45,.3); return m
def synapse():
    m=Model(); G=Grid((-1.35,-2.1,-1.0),(1.35,2.25,.95),.018); X,Y,Z=np.meshgrid(*G.ax,indexing='ij',sparse=True); r=np.random.default_rng(6)
    pre=G.full(); ball(G,pre,(0,.78,0),1.,sq=(1.02,.62,.82)); tube(G,pre,np.array([(0,2.5,0),(0,1.7,0),(0,1.1,0)]),np.array([.27,.29,.45]),.3); pre=smax(pre,(.2-Y+0*X+0*Z).astype(F32),.12); post=G.full(); ball(G,post,(0,-.68,0),1.,sq=(1.08,.6,.86)); tube(G,post,np.array([(0,-1.1,0),(0,-1.6,0),(0,-2.4,0)]),np.array([.4,.26,.3]),.3); post=smax(post,(Y+.04+0*X+0*Z).astype(F32),.12); fr=(Z-.1+0*X+0*Y).astype(F32)
    for n,g,S,c,t in (('Sending nerve ending','pre',pre,'#f0c66a',19000),('Receiving cell','post',post,'#8fb4e6',17000)): V,T=mesh(G,np.maximum(np.maximum(S,-(S+.05)),fr),t); m.add(n,g,V,T,lambda v,nn,c=c:jitter(np.broadcast_to(hexc(c),v.shape),v),pat=1)
    f=G.full(); [tube(G,f,np.array([np.array(p)-d,np.array(p)+d]),.1) for p,d in (((-.5,1.08,-.2),np.array([.13,.06,0])),((.45,1.2,-.25),np.array([.12,-.08,0])),((.0,1.62,-.05),np.array([0,.14,0])))]; V,T=mesh(G,f,2600); m.add('Mitochondria','mito',V,T,'#e2743a')
    rec=G.full()
    for x in (-.66,-.33,0,.33,.66):
        for z in (-.05,-.4):
            for k in range(5): t=k/5*2*np.pi; q=np.array([x+.062*np.cos(t),0,z+.062*np.sin(t)]); tube(G,rec,np.array([q+[0,-.2,0],q*[1,1,1]+[.02*np.cos(t),.05,.02*np.sin(t)]]),.034)
    V,T=mesh(G,rec,9000); m.add('Receptors','receptor',V,T,'#8a5bd0'); tr=G.full()
    for x,z in ((-.86,-.02),(.86,-.02)):
        for k in range(6): t=k/6*2*np.pi; q=np.array([x+.05*np.cos(t),.42,z+.05*np.sin(t)]); tube(G,tr,np.array([q+[0,-.13,0],q+[0,.13,0]]),.036)
    V,T=mesh(G,tr,3000); m.add('Re-uptake pumps','reuptake',V,T,'#2fae74'); m.bake(.5,.3)
    m.paths=dict(vesicles=[((r.random()-.5)*1.3,.42+.42*r.random(),-.12-.4*r.random()) for _ in range(26)],dock=[(x,.29,z) for x in (-.5,-.17,.17,.5) for z in (-.05,-.35)],receptors=[(x,.05,z) for x in (-.66,-.33,0,.33,.66) for z in (-.05,-.4)]); return m
def smax(a,b,k): return -smin(-a,-b,k)
def nerve():
    m=Model(); G=Grid((-2.45,-.62,-.62),(2.45,.75,.62),.0165); X,Y,Z=np.meshgrid(*G.ax,indexing='ij',sparse=True); rad=np.hypot(Y,Z); f=np.broadcast_to(np.maximum(rad-.15-.01*np.sin(X*9),np.abs(X)-2.42),G.n).astype(F32); V,T=mesh(G,f,3500); m.add('Axon','axon',V,T,'#f1d27a',pat=2)
    segs=[(-2.6,-.72),(-.56,1.0),(1.16,2.7)]; lay=G.full()
    for i in range(7):
        ro=.2+.042*i+.012; e=[-1.95+.17*i,None]; a,b=segs[0]; l=np.maximum(np.maximum(np.abs(rad-ro)-.0165,e[0]-X),X-b+.012*(6-i)); lay=np.minimum(lay,l+0*X)
    V,T=mesh(G,lay.astype(F32),20000); m.add('Myelin, peeled open','peeled',V,T,lambda v,n:mix(hexc('#fff3da'),hexc('#f0c9a0'),np.clip((np.hypot(v[:,1:2],v[:,2:])-.2)/.28,0,1)*.6))
    s=G.full(); 
    for a,b in segs[1:]: q=np.maximum(np.abs(X-(a+b)/2)-(b-a)/2+.16,0); s=np.minimum(s,np.hypot(q,np.maximum(rad-.31,0))-.16+0*X)
    s=np.maximum(s,-(rad-.168)+0*X); s=np.maximum(s,np.abs(X)-2.42).astype(F32); V,T=mesh(G,s,9000); m.add('Myelin','myelin',V,T,lambda v,n:jitter(np.broadcast_to(hexc('#f7e3bf'),v.shape),v,.04),pat=1)
    f=G.full(); ball(G,f,(.22,.46,.12),.12,sq=(1.6,.75,1)); V,T=mesh(G,f,900); m.add('Nucleus of the wrapping cell','nucleus',V,T,'#7a57b0'); f=G.full()
    for x in (-.64,1.08):
        for k in range(10): t=k/10*2*np.pi; [ball(G,f,(x+dx,.155*np.cos(t+dx*8),.155*np.sin(t+dx*8)),.026) for dx in (-.035,.035)]
    V,T=mesh(G,f,5000); m.add('Sodium channels at the gaps','channel',V,T,'#e2415f'); m.paths=dict(nodes=[(-.64,0,0),(1.08,0,0)]); m.bake(.4,.25); return m
ALL=dict(nephron=nephron,villus=villus,gutcell=gutcell,lobule=lobule,islet=islet,alveolus=alveolus,synapse=synapse,nerve=nerve)
def pack(n,m):
    J=json.load(open('out/tissues.json')) if os.path.exists('out/tissues.json') else dict(groups=[],layers={},paths={},bin={}); P=m.parts; off=np.cumsum([0]+[len(p['V']) for p in P]); V=np.vstack([p['V'] for p in P]); N=np.vstack([p['N'] for p in P]); T=np.vstack([p['T']+o for p,o in zip(P,off)]); c=np.vstack([np.c_[p['c'],p['ao']] for p in P]); tag=np.zeros((len(V),4),np.uint8); L=[]
    for i,p in enumerate(P):
        if p['group'] not in J['groups']: J['groups'].append(p['group'])
        g=J['groups'].index(p['group']); tag[off[i]:off[i+1]]=[i&255,i>>8,g,p['pat']]; lo,hi=p['V'].min(0),p['V'].max(0); q=p['V'][np.linalg.norm(p['V']-(lo+hi)/2,axis=1).argmin()]; L.append([p['name'],g,*[round(float(x),2) for x in q],round(float(np.linalg.norm(hi-lo)),2)])
    ex=dict(pos=V.astype('<f4'),nor=N.astype('<f4'),col=np.clip(np.round(c*255),0,255).astype(np.uint8),tag=tag,idx=T.astype('<u4')); a={}
    with open(f'out/t_{n}.bin','wb') as fh:
        for k,x in ex.items(): a[k]=[fh.tell(),str(x.dtype),list(x.shape)]; fh.write(x.tobytes()); fh.write(b'\0'*(-fh.tell()%4))
    J['layers'][n]=L; J['bin'][n]=a; J['paths'][n]={k:[[round(float(x),3) for x in p] for p in v] for k,v in m.paths.items()}; json.dump(J,open('out/tissues.json','w'))
if __name__=='__main__':
    from rt import Scene,save
    import pickle; want=sys.argv[1:] or list(ALL); os.makedirs('out',exist_ok=True)
    for n in want:
        t=time.time(); m=ALL[n](); pack(n,m); pickle.dump((m.parts,m.paths),open(f'out/t_{n}.pkl','wb')); tr=sum(len(p['T']) for p in m.parts); print(n,len(m.parts),'parts',tr,'tris',round(time.time()-t,1),'s',flush=True)
