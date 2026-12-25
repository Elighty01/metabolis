import sys; sys.path.insert(0,'studio')
from proteins import *
from collections import Counter
from scipy.optimize import minimize
which=sys.argv[1:] 
def want(n): return not which or n in which
J={}
JF='studio/out/prot/meta.json'
if os.path.exists(JF): J=json.load(open(JF))
if want('hb'):
    a=load('4hhb.pdb.gz'); pr=~a.h
    ca=lambda c:a.x[(a.c==c)&pr&(a.n=='CA')]
    # molecular dyad: rotation taking A->C (alpha1->alpha2)
    PA,PC=ca('A'),ca('C'); PB,PD=ca('B'),ca('D')
    p=np.vstack([PA,PB]);q=np.vstack([PC,PD]);cp,cq=p.mean(0),q.mean(0);u,s,vt=np.linalg.svd((p-cp).T@(q-cq));Rm=(vt.T@np.diag([1,1,np.sign(np.linalg.det(vt.T@u.T))])@u.T)
    w,v=np.linalg.eig(Rm);ax=np.real(v[:,np.argmin(abs(w-1))]);ax/=np.linalg.norm(ax)
    fe={c:a.x[(a.c==c)&(a.e=='FE')][0] for c in 'ABCD'}
    ctr=np.mean(list(fe.values()),0)
    # frame: z=dyad (beta end down), x = towards alpha1beta1 dimer
    z=ax if ((fe['A']+fe['C'])/2-(fe['B']+fe['D'])/2)@ax>0 else -ax
    x=(fe['A']+fe['B'])/2-ctr;x-=x@z*z;x/=np.linalg.norm(x);y=np.cross(z,x);F=np.array([x,y,z])
    f={k:F@(v-ctr) for k,v in fe.items()}
    d=lambda g,i,j:np.linalg.norm(g[i]-g[j])
    print('T Fe-Fe a1a2 %.1f b1b2 %.1f a1b1 %.1f a1b2 %.1f'%(d(f,'A','C'),d(f,'B','D'),d(f,'A','B'),d(f,'A','D')))
    # each dimer turns by +-7.5 deg about an axis perpendicular to the dyad. find axis direction, height and radial shift that give the R-state iron distances
    def rot(ax,t):
        ax=ax/np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+math.sin(t)*K+(1-math.cos(t))*K@K
    C2=np.diag([-1,-1,1])
    def move(p,q):
        phi,h,dx,dy=p; R_=rot(np.array([math.cos(phi),math.sin(phi),0]),math.radians(7.5)); o=np.array([0,0,h]); return R_@(q-o)+o+np.array([dx,dy,0])
    def cost(p):
        A_=move(p,f['A']);B_=move(p,f['B']);C_=C2@A_;D_=C2@B_; n=np.linalg.norm
        return (n(A_-C_)-36.0)**2+(n(B_-D_)-33.4)**2+(n(A_-D_)-25.0)**2+.02*(p[2]**2+p[3]**2)*4
    best=min((minimize(cost,[ph,h,0,0],method='Nelder-Mead',options=dict(maxiter=4000)) for ph in np.linspace(0,2*math.pi,9)[:-1] for h in(-10,0,10)),key=lambda r:r.fun); p=best.x
    print('R fit',best.fun,p, [round(np.linalg.norm(move(p,f[i])-(C2@move(p,f[j]) if j in 'x' else move(p,f[j]))),1) for i,j in(('A','B'),)])
    J['hb']=dict(phi=float(p[0]),h=float(p[1]*.05),dx=float(p[2]*.05),dy=float(p[3]*.05),fe={k:[round(float(t)*.05,4) for t in v] for k,v in f.items()})
    a.x=(F@(a.x-ctr).T).T
    parts={}
    col={'A':dict(H='#e2465c',E='#e2465c',C='#c43850'),'B':dict(H='#f5ab92',E='#f5ab92',C='#e18f78')};col['C']=col['A'];col['D']=col['B']
    nm={'A':'a1','B':'b1','C':'a2','D':'b2'}
    for c in 'ABCD':
        parts['r_'+nm[c]]=ribbon(a,c,col[c]); h=sel(a,(a.c==c)&(a.t=='HEM')); parts['h_'+nm[c]]=sticks(h,carb='#ffcf7a',r=.28,ball=.45,sub=1)
        s=sel(a,(a.c==c)&~a.h); parts['s_'+nm[c]]=surface(s.x,rad(s),1.2,1.05,5200,col=col[c]['H'])
    save('hb',parts,center=[0,0,0]); json.dump(J,open(JF,'w'))
if want('collagen'):
    a=load('1CAG.mmtf'); a=sel(a,~a.h); T=frame(a.x); cols=['#f4e0b8','#e8a87c','#c96f78']; parts={}
    for i,c in enumerate('ABC'):
        s=sel(a,a.c==c); parts['s_'+c]=surface(s.x,rad(s),.55,.92,7000,col=cols[i],aos=3.2,aor=3.4); parts['r_'+c]=ribbon(a,c,dict(H=cols[i],E=cols[i],C=cols[i]),sub=6,scale=1.4)
    save('collagen',parts,rot=T)
if want('insulin'):
    a=load('1wav.cif'); parts={}; b=sel(a,~a.h); mono=sel(b,(b.c=='A')|(b.c=='B')); T=frame(mono.x); c=mono.x.mean(0)
    parts['r_A']=ribbon(a,'A',dict(H='#ffb63d',E='#ffb63d',C='#f09a1c')); parts['r_B']=ribbon(a,'B',dict(H='#5b8dff',E='#5b8dff',C='#3f6de0'))
    ss_=sel(b,((b.c=='A')|(b.c=='B'))&(b.t=='CYS')&np.isin(b.n,['CA','CB','SG'])); parts['disulphides']=sticks(ss_,carb='#ffe9a8',r=.3,ball=.5)
    parts['s_mono']=surface(mono.x,rad(mono),1.,1.0,5000,colf=np.array([hexc('#ffb63d' if k=='A' else '#5b8dff') for k in mono.c]))
    save('insulin',parts,center=c,rot=T)
if want('igg'):
    a=load('1IGT.mmtf'); parts={}; b=sel(a,~a.h); T=frame(b.x); c=b.x.mean(0)
    for ch,k,co in(('B','heavy1','#7f6fe0'),('D','heavy2','#a497f0'),('A','light1','#ff9fbf'),('C','light2','#ffc0d4')):
        s=sel(b,b.c==ch); parts[k]=surface(s.x,rad(s),1.5,1.05,8000 if 'h' in k[:1] else 4200,col=co)
    g=sel(a,a.h); parts['sugar']=surface(g.x,rad(g),1.3,1.05,1800,col='#ffd35a'); save('igg',parts,center=c,rot=T,scale=.035)
if want('gpcr'):
    a=load('3sn6.pdb'); parts={}; 
    keepR=(a.c=='R')&~a.h&(a.s>=29)&(a.s<=345); r=sel(a,keepR)
    rb=sel(a,((a.c=='R')&~a.h&(a.s>=29)&(a.s<=345)))
    # membrane normal ~ long axis of receptor bundle: use CA of TM region principal axis towards Galpha
    ga=sel(a,(a.c=='A')&~a.h); gb=sel(a,(a.c=='B')&~a.h); gg=sel(a,(a.c=='G')&~a.h); lig=sel(a,a.t=='P0G')
    up=r.x.mean(0)-np.vstack([ga.x,gb.x]).mean(0); up/=np.linalg.norm(up); up2=lig.x.mean(0)-r.x.mean(0); up=(up2/np.linalg.norm(up2)*.75+up*.25); up/=np.linalg.norm(up); side=gb.x.mean(0)-ga.x.mean(0); side-=side@up*up; side/=np.linalg.norm(side); T=np.eye(4); T[:3,:3]=np.array([side,up,np.cross(side,up)]); c=r.x.mean(0)
    parts['r_receptor']=ribbon(rb,'R',dict(H='#5f93ff',E='#5f93ff',C='#3f6de0'),scale=1.1)
    for k,s,co,t in(('receptor',r,'#6d9bff',9000),('galpha',ga,'#ffbe4d',9000),('gbeta',gb,'#43c596',7000),('ggamma',gg,'#ff7b95',2600)): parts[k]=surface(s.x,rad(s),1.4,1.05,t,col=co)
    parts['ligand']=sticks(lig,carb='#ff5fa2',r=.45,ball=.75); save('gpcr',parts,center=c,rot=T,scale=.04)
if want('rhodopsin'):
    a=load('1u19.pdb'); a=sel(a,a.c=='A'); r=sel(a,~a.h); ret=sel(a,a.t=='RET'); T=frame(r.x[r.n=='CA']); 
    M=np.eye(4); M[:3,:3]=np.array([T[1,:3],T[0,:3],-T[2,:3]]); 
    if np.linalg.det(M[:3,:3])<0:M[2,:3]*=-1
    parts={'ribbon':ribbon(a,'A',dict(H='#9d86f0',E='#ffc76a',C='#7c67cf')),'retinal':sticks(ret,carb='#ff8a3d',r=.45,ball=.75),'surface':surface(r.x,rad(r),1.5,1.05,8000,col='#a797ee')}; save('rhodopsin',parts,center=r.x.mean(0),rot=M)
if want('amylase'):
    a=load('4w93.mmtf'); r=sel(a,~a.h); l=sel(a,a.t=='3L9'); z=l.x.mean(0)-r.x.mean(0); z/=np.linalg.norm(z); T=frame(l.x)[:3,:3]; xx=T[0]-T[0]@z*z; xx/=np.linalg.norm(xx); M=np.eye(4); M[:3,:3]=np.array([xx,np.cross(z,xx),z])
    near=cKDTree(l.x).query(r.x)[0]; cf=np.array([hexc('#ffd0dc') if d<4.6 else hexc('#5f8ef0') for d in near])
    parts={'surface':surface(r.x,rad(r),1.05,.98,22000,colf=cf,aok=.85),'ligand':sticks(l,carb='#ffc94d',r=.36,ball=.6),'ribbon':ribbon(a,'A',dict(H='#5f8ef0',E='#ff9fb8',C='#a9c1f5'))}; save('amylase',parts,center=r.x.mean(0),rot=M)
if want('dhfr'):
    a=load('1rx1.pdb'); r=sel(a,~a.h); l=sel(a,a.t=='NAP'); parts={'ribbon':ribbon(a,'A',dict(H='#38b98a',E='#ffd06a',C='#8fd8bd')),'nadp':sticks(l,carb='#ff9a5a',r=.32,ball=.55),'surface':surface(r.x,rad(r),1.2,1.03,6000,col='#5fd0a5')}; save('dhfr',parts,center=r.x.mean(0))
if want('src'):
    a=load('2src.pdb'); k=(a.s>=248)&(a.s<=533); r=sel(a,~a.h&k); l=sel(a,a.t=='ANP'); parts={'ribbon':ribbon(r,'A',dict(H='#ff8a6b',E='#6d9bff',C='#f2cdb9')),'ligand':sticks(l,carb='#ffe08a',r=.4,ball=.7),'surface':surface(r.x,rad(r),1.4,1.05,8000,col='#f2a58d')}; save('src',parts,center=r.x.mean(0),rot=frame(r.x))
if want('groel'):
    a=load('1aon.pdb.gz'); r=sel(a,~a.h); g=lambda s:np.isin(r.c,list(s)); cis,tr,es=g('ABCDEFG'),g('HIJKLMN'),g('OPQRSTU')
    z=r.x[es].mean(0)-r.x[tr].mean(0); z/=np.linalg.norm(z); x=np.cross(z,[1,0,0]);x/=np.linalg.norm(x); M=np.eye(4); M[:3,:3]=np.array([x,z,np.cross(x,z)]); parts={}
    for k,m,c1,c2,t in(('cis',cis,'#6f9dff','#8fb4ff',14000),('trans',tr,'#3b62c8','#5179d8',14000),('cap',es,'#ffa3ba','#ffbfd0',5000)):
        s=sel(r,m); u=sorted(set(s.c)); cf=np.array([hexc(c1 if u.index(q)%2 else c2) for q in s.c]); parts[k]=surface(s.x,rad(s),2.1,1.1,t,colf=cf,aos=8,aor=9)
    save('groel',parts,center=r.x.mean(0),rot=M,scale=.018)
if want('pdc'):
    a=A(); L=[l for l in open(P+'1B5S.pdb') if l.startswith(('ATOM','MODEL'))]; mo=0; X=[];C=[];N=[]
    for l in L:
        if l[0]=='M': mo+=1; continue
        if l[12:16].strip() in('CA','C','N','CB','O'): X.append((float(l[30:38]),float(l[38:46]),float(l[46:54]))); C.append(l[21]); N.append(mo)
    pal=[hexc(c) for c in('#e0559d','#f08ac0','#c93a86','#f7add2','#b52a74')]; u=sorted(set(C)); X=np.array(X); print('pdc',len(X),mo,u); C=np.array([pal[(u.index(c)+m)%5] for c,m in zip(C,N)])
    s=surface(X,np.full(len(X),1.9),2.3,1.15,36000,colf=C,aos=8,aor=9); save('pdc',{'core':s},scale=.016)
if want('dna'):
    a=load('1BNA.mmtf'); r=sel(a,~a.h); T=frame(r.x); bk=np.isin(r.n,['P','OP1','OP2',"O5'","C5'","C4'","O4'","C3'","O3'","C2'","C1'"]); parts={}
    cB={'DA':'#ff8f5c','DT':'#ffd25a','DG':'#4fb0ff','DC':'#b58cff'}
    for c,co in(('A','#23b98a'),('B','#ff7da3')): s=sel(r,(r.c==c)&bk); parts['back_'+c]=surface(s.x,rad(s),.6,.95,7000,col=co,aos=3.5,aor=3.6)
    s=sel(r,~bk); parts['bases']=surface(s.x,rad(s),.55,.88,12000,colf=np.array([hexc(cB[t]) for t in s.t]),aos=3.5,aor=3.4); save('dna',parts,rot=T)
if want('fold'):
    a=load('1ubq.cif'); bb=backbone(a,'A')[:76]; S=ss(bb); n=len(bb); print(''.join(S))
    def place(a_,b_,c_,r,th,t):
        bc=c_-b_;bc/=np.linalg.norm(bc);nn=np.cross(b_-a_,bc);nn/=np.linalg.norm(nn);m=np.cross(nn,bc); return c_+r*(-math.cos(th)*bc+math.sin(th)*math.cos(t)*m+math.sin(th)*math.sin(t)*nn)
    g=lambda i,k:bb[i][1][k]
    def ang(p,q,r_): u=p-q;v=r_-q;return math.acos(u@v/np.linalg.norm(u)/np.linalg.norm(v))
    phi=[-120.]+[dih([g(i-1,'C'),g(i,'N'),g(i,'CA'),g(i,'C')]) for i in range(1,n)]; psi=[dih([g(i,'N'),g(i,'CA'),g(i,'C'),g(i+1,'N')]) for i in range(n-1)]+[130.]; om=[dih([g(i,'CA'),g(i,'C'),g(i+1,'N'),g(i+1,'CA')]) for i in range(n-1)]+[180.]
    def build(ph,ps,oo):
        N_=np.array([0,0,0.]);A_=np.array([1.46,0,0]);C_=place(np.array([0,1.,0]),N_,A_,1.52,math.radians(111),math.radians(60)); out=[A_]; pts=[(N_,A_,C_)]
        for i in range(1,n):
            N2=place(N_,A_,C_,1.33,math.radians(117),math.radians(ps[i-1])) ; b1=np.linalg.norm(g(i,'N')-g(i-1,'C')); 
            N2=place(N_,A_,C_,b1,ang(g(i-1,'CA'),g(i-1,'C'),g(i,'N')),math.radians(ps[i-1])); A2=place(A_,C_,N2,np.linalg.norm(g(i,'CA')-g(i,'N')),ang(g(i-1,'C'),g(i,'N'),g(i,'CA')),math.radians(oo[i-1])); C2=place(C_,N2,A2,np.linalg.norm(g(i,'C')-g(i,'CA')),ang(g(i,'N'),g(i,'CA'),g(i,'C')),math.radians(ph[i])); out.append(A2);N_,A_,C_=N2,A2,C2
        return np.array(out)
    lerp=lambda a_,b_,t:a_+(((b_-a_+180)%360)-180)*t
    E=(-115.,140.); fr=[];K=30
    sm=lambda t:max(0,min(1,t))**2*(3-2*max(0,min(1,t)))
    rng=np.random.default_rng(3); wob=rng.normal(0,14,(n,2))
    for k in range(K):
        t=k/(K-1); ph=[];ps_=[];oo=[]
        for i in range(n):
            q=sm(t/.45) if S[i]=='H' else sm((t-.12)/.5) if S[i]=='E' else sm((t-.38)/.62)
            w=math.sin(math.pi*min(1,t*1.1))*(1-q); ph.append(lerp(E[0]+wob[i,0]*w,phi[i],q));ps_.append(lerp(E[1]+wob[i,1]*w,psi[i],q));oo.append(lerp(180.,om[i],q))
        X=build(ph,ps_,oo); fr.append(X)
    nat=np.array([r['CA'] for _,r in bb]); 
    def sup(p,q):
        cp,cq=p.mean(0),q.mean(0);u,s_,vt=np.linalg.svd((p-cp).T@(q-cq));D=np.diag([1,1,np.sign(np.linalg.det(vt.T@u.T))]);R_=vt.T@D@u.T;return (p-cp)@R_.T
    T=frame(nat)[:3,:3]; ref=(nat-nat.mean(0))@T.T; prev=ref; out=[None]*K
    for k in range(K-1,-1,-1): out[k]=sup(fr[k],prev); prev=out[k]
    print('fold rmsd end',np.sqrt(((out[-1]-ref)**2).sum(1).mean()))
    J['fold']=dict(n=n,k=K,ss=''.join(S),xyz=[round(float(v),1) for f_ in out for v in f_.ravel()]); json.dump(J,open(JF,'w'))
if want('ribosome'):
    t0=time.time(); a=load('4UJD.cif.gz'); rna=np.isin(a.t,['A','U','G','C','OMG','PSU','5MC','OMC','OMU','OMA','1MA','2MG','7MG','M2G','H2U','5MU','YG']); ch=Counter(a.c[rna].tolist()).most_common(8); print('ribosome atoms',len(a.x),'rna chains',ch,time.time()-t0)
    big,small=ch[0][0],ch[1][0]; tb,ts=cKDTree(a.x[a.c==big][::4]),cKDTree(a.x[a.c==small][::4]); side={}
    for c in set(a.c.tolist()):
        x=a.x[a.c==c][::5]; side[c]='L' if tb.query(x)[0].mean()<ts.query(x)[0].mean() else 'S'
    sd=np.array([side[c] for c in a.c]); others=[c for c,_ in ch[2:]]; print(others)
    cen=lambda m:a.x[m].mean(0); up=cen(sd=='L')-cen(sd=='S'); up/=np.linalg.norm(up); xx=np.cross(up,[0,0,1.]);xx/=np.linalg.norm(xx); M=np.eye(4); M[:3,:3]=np.array([xx,up,np.cross(xx,up)]); parts={}
    k=np.arange(len(a.x))%2==0
    for nm_,m,co,t in(('lsu_rna',(sd=='L')&rna,'#8fb4f7',17000),('lsu_protein',(sd=='L')&~rna,'#4a74d6',13000),('ssu_rna',(sd=='S')&rna,'#ffcf86',11000),('ssu_protein',(sd=='S')&~rna,'#e39236',9000)):
        s=sel(a,m&k); parts[nm_]=surface(s.x,np.full(len(s.x),2.4),3.4,1.25,t,col=co,aos=11,aor=12)
    save('ribosome',parts,center=a.x.mean(0),rot=M,scale=.0105)
print('ALLDONE',flush=True)
