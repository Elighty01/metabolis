"""Parts that the dataset lacks, placed by the bones: limb vessels, cord and nerves, thyroid, parathyroids, fat under the skin, omentum."""
import numpy as np
from scipy import ndimage as nd; from scipy.interpolate import splprep,splev
from skimage import measure
from groups import L,N
Z=np.load('parts.npz'); ID={v:k for k,v in N.items()}
def P(n): return Z['v_'+ID[n]],Z['f_'+ID[n]]
def axis(n,f,ax=2,w=.05):
    V=P(n)[0]; a,b=V[:,ax].max(),V[:,ax].min(); t=a+(b-a)*f; h=(a-b)*w; s=V[np.abs(V[:,ax]-t)<h]; return (s.min(0)+s.max(0))/2
def tube(pts,r0,r1=None,seg=10,step=6.,wob=0):
    pts=np.array(pts,float); k=min(3,len(pts)-1); tck,_=splprep(pts.T,s=0,k=k); L_=np.linalg.norm(np.diff(pts,axis=0),axis=1).sum(); n=max(int(L_/step),4); u=np.linspace(0,1,n); C=np.array(splev(u,tck)).T; T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); r=np.linspace(r0,r1 or r0,n)
    a=np.cross(T[0],[0,1,.2]); a/=np.linalg.norm(a); V=[];
    for i in range(n): a=a-T[i]*(a@T[i]); a/=np.linalg.norm(a); b=np.cross(T[i],a); th=np.arange(seg)*2*np.pi/seg; V.append(C[i]+r[i]*(np.cos(th)[:,None]*a+np.sin(th)[:,None]*b))
    V=np.vstack(V+[C[:1],C[-1:]]); F=[]
    for i in range(n-1):
        for j in range(seg): p,q=i*seg+j,i*seg+(j+1)%seg; F+=[[p,p+seg,q],[q,p+seg,q+seg]]
    e=n*seg; F+=[[e,j,(j+1)%seg] for j in range(seg)]+[[e+1,(n-1)*seg+(j+1)%seg,(n-1)*seg+j] for j in range(seg)]; F=np.array(F); 
    a=V[F]; 
    if np.einsum('ij,ij->',np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),a.mean(1)-V.mean(0))<0: F=F[:,::-1]
    return V.astype(np.float32),F.astype(np.int32)
def ends(n,top=True):
    V=P(n)[0]; z=V[:,2]; s=V[z>z.max()-4] if top else V[z<z.min()+4]; return s.mean(0)
def blob(fn,lo,hi,h=1.):
    g=[np.arange(lo[k],hi[k],h) for k in range(3)]; G=np.stack(np.meshgrid(*g,indexing='ij'),-1); f=fn(G); V,F,_,_=measure.marching_cubes(np.pad(f,1,constant_values=-1),0.); return (np.array(lo)+(V-1)*h).astype(np.float32),F[:,::-1].astype(np.int32)
def build():
    out=[]  # (name, layer, group, V, F)
    for s,sg in(('left',1),('right',-1)):
        S=s.capitalize(); H=lambda f,m=0,a=0:axis(f'{s} humerus',f)+[-sg*m,-a,0]; Ra=lambda f,m=0,a=0:axis(f'{s} radius',f)+[-sg*m,-a,0]; U=lambda f,m=0,a=0:axis(f'{s} ulna',f)+[-sg*m,-a,0]; Fe=lambda f,m=0,a=0:axis(f'{s} femur',f)+[-sg*m,-a,0]; Ti=lambda f,m=0,a=0:axis(f'{s} tibia',f)+[-sg*m,-a,0]; Fi=lambda f,m=0,a=0:axis(f'{s} fibula',f)+[-sg*m,-a,0]
        hand=axis(f'{s} third metacarpal bone',.4); foot=axis(f'{s} second metatarsal bone',.5); subA=P(f'{s} subclavian artery')[0]; tipA=subA[(subA[:,0]*sg).argmax()]; subV=P(f'{s} subclavian vein')[0]; tipV=subV[(subV[:,0]*sg).argmax()]; ilA=ends(f'{s} external iliac artery',False); ilV=ends(f'{s} external iliac vein',False)
        el=H(.93,14,24); A=[]; V=[]
        A.append(('brachial artery',[tipA,tipA+[sg*22,4,-18],H(.12,32,2),H(.3,26,4),H(.5,21,6),H(.75,20,14),el],3.6,2.6)); A.append(('radial artery',[el,Ra(.12,8,14),Ra(.4,2,13),Ra(.75,-2,12),Ra(.97,-3,10),hand+[sg*8,-8,18],hand+[0,-12,0]],2.3,1.5)); A.append(('ulnar artery',[el,U(.22,4,16),U(.5,3,13),U(.8,2,12),U(.98,2,12),hand+[-sg*12,-10,16],hand+[0,-12,0]],2.3,1.5))
        kn=Fe(.985,2,-24); A.append(('femoral artery',[ilA,ilA+[0,-6,-24],Fe(.18,34,34),Fe(.4,34,24),Fe(.62,28,8),Fe(.82,16,-14),kn],4.4,3.2)); A.append(('posterior tibial artery',[kn,Ti(.08,0,-24),Ti(.3,2,-24),Ti(.6,10,-20),Ti(.9,14,-12),Ti(1.,16,-10),foot+[-sg*4,24,-14]],2.5,1.5)); A.append(('anterior tibial artery',[Ti(.06,0,-22),(Ti(.13)+Fi(.1))/2+[0,-6,0],(Ti(.3)+Fi(.3))/2+[0,-9,0],(Ti(.65)+Fi(.65))/2+[0,-12,0],Ti(.96,-2,16),foot+[0,30,12],foot+[0,0,9]],2.3,1.4))
        cc=ends(f'{s} common carotid artery'); jv=ends(f'{s} internal jugular vein'); br=axis('cerebellum',.5); A.append(('internal carotid artery',[cc,cc+[sg*1,5,22],cc+[-sg*2,6,48],[sg*14,br[1]-34,1498],[sg*10,br[1]-42,1512]],3,2.4)); A.append(('external carotid artery',[cc,cc+[sg*7,-3,18],cc+[sg*14,2,48],cc+[sg*20,4,84],cc+[sg*22,-4,112]],2.6,1.4))
        V.append(('basilic vein',[tipV,tipV+[sg*20,2,-18],H(.12,38,-2),H(.45,31,-2),H(.8,28,4),U(.12,16,12),U(.5,12,8),U(.97,10,2)],3.6,2)); V.append(('cephalic vein',[tipV+[0,-2,0],tipV+[sg*30,-14,6],H(.1,-4,34),H(.4,-6,31),H(.75,-6,28),Ra(.1,-10,18),Ra(.5,-12,10),Ra(.97,-12,2)],2.8,1.8)); V.append(('femoral vein',[ilV,ilV+[0,-4,-24],Fe(.18,42,30),Fe(.4,40,18),Fe(.62,32,2),Fe(.82,14,-20),Fe(.985,6,-30),Ti(.1,2,-30),Ti(.45,6,-30),Ti(.9,8,-22)],5,2.6)); V.append(('great saphenous vein',[ilV+[-sg*1,-10,-30],Fe(.25,58,32),Fe(.55,56,14),Fe(.9,44,-6),Ti(.1,40,-2),Ti(.5,28,2),Ti(.9,22,8),foot+[-sg*8,40,8]],2.6,1.6))
        out+=[(f'{S} {n}','vessels','arteries',*tube(p,a,b)) for n,p,a,b in A]+[(f'{S} {n}','vessels','veins',*tube(p,a,b)) for n,p,a,b in V]
        # nerves
        Q=[]; c5=axis('fifth cervical vertebra',.5); t1=axis('first thoracic vertebra',.5); root=[sg*30,c5[1]-6,(c5[2]+t1[2])/2]; ax=H(.1,30,-6); Q.append(('brachial plexus',[[sg*8,c5[1]+2,c5[2]],root,tipA+[sg*4,10,8],ax],2.6,2.6)); Q.append(('brachial plexus',[[sg*8,t1[1]+2,t1[2]+4],[sg*36,t1[1]-10,t1[2]],tipA+[sg*4,12,-2],ax],2.4,2.4))
        Q.append(('median nerve',[ax,H(.45,25,0),H(.92,18,22),(Ra(.3)+U(.3))/2+[0,-14,0],(Ra(.7)+U(.7))/2+[0,-13,0],(Ra(.97)+U(.97))/2+[0,-12,0],hand+[0,-13,8]],2.4,1.4)); Q.append(('ulnar nerve',[ax,H(.5,30,-10),H(.95,30,-16),U(.2,10,4),U(.6,8,8),U(.97,6,8),hand+[-sg*18,-8,6]],2.1,1.2)); Q.append(('radial nerve',[ax,H(.3,8,-20),H(.55,-12,-14),H(.85,-20,10),Ra(.2,-8,14),Ra(.6,-8,12),Ra(.95,-10,6)],2.2,1.2))
        l3=axis('third lumbar vertebra',.5); s1=axis('sacrum',.3); hip=Fe(.06,26,-24); Q.append(('femoral nerve',[[sg*9,l3[1]+4,l3[2]],[sg*42,l3[1]-14,l3[2]-46],[sg*64,-104,900],Fe(.12,22,40),Fe(.35,18,36),Fe(.6,20,30)],2.4,1.2)); Q.append(('sciatic nerve',[[sg*12,s1[1]+2,s1[2]],[sg*44,s1[1]+14,s1[2]-30],hip,Fe(.3,10,-34),Fe(.6,6,-36),Fe(.93,2,-34)],5,3.8)); Q.append(('tibial nerve',[Fe(.92,2,-34),Ti(.05,0,-36),Ti(.4,2,-32),Ti(.8,10,-20),Ti(1.,16,-14),foot+[-sg*4,30,-12]],2.8,1.5)); Q.append(('common fibular nerve',[Fe(.92,2,-34),Fi(.02,-6,-12),Fi(.1,-8,4),Fi(.45,-2,12),Fi(.85,2,12),foot+[sg*6,30,10]],2.3,1.2))
        out+=[(f'{S} {n}','nerves','nerves',*tube(p,a,b)) for n,p,a,b in Q]
    names=['axis','third cervical vertebra','fourth cervical vertebra','fifth cervical vertebra','sixth cervical vertebra','seventh cervical vertebra']+[f'{k} thoracic vertebra' for k in 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split()]+[f'{k} lumbar vertebra' for k in 'first second third fourth fifth'.split()]
    from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh; can=[]
    for n in names:
        V,F=P(n); sc=rs.EmbreeScene(); TriangleMesh(sc,V[F].astype(np.float32)); ys=np.arange(V[:,1].min()-1,V[:,1].max()+1,.5); o=np.stack([np.full_like(ys,.03),ys,np.full_like(ys,V[:,2].max()+5)],1).astype(np.float32); hit=sc.run(o,np.tile(np.float32([0,0,-1]),(len(ys),1)),query='INTERSECT')>=0; idx=np.flatnonzero(hit); best=None
        for p,q in zip(idx[:-1],idx[1:]):
            if q-p>12 and (best is None or q-p>best[1]-best[0]): best=(p,q)
        if best: can.append([0,(ys[best[0]]+ys[best[1]])/2,(V[:,2].max()+V[:,2].min())/2])
    print('canal found in',len(can),'of',len(names),'vertebrae'); br=P('medulla oblongata')[0]; top=br[br[:,2]<br[:,2].min()+6].mean(0); can=np.array([[0,top[1],top[2]+3]]+can); y=np.convolve(np.r_[can[0,1],can[:,1],can[-1,1]],[.25,.5,.25],'valid'); can[:,1]=y; tk=can[can[:,2]>1070]; C=np.stack([np.zeros(40),np.interp(np.linspace(-tk[0,2],-tk[-1,2],40),-tk[:,2],tk[:,1]),np.linspace(tk[0,2],tk[-1,2],40)],1); V,F=tube(C,5.8,4.4,seg=12); out.append(('Spinal cord','nerves','cord',V,F)); CAN=can
    low=C[-1]; sac=axis('sacrum',.55); [out.append(('Cauda equina','nerves','nerves',*tube([low+[k*1.2,0,4]]+[[k*(1.2+1.2*(q+1)),np.interp(-z,-CAN[:,2],CAN[:,1]),z] for q,z in enumerate(np.linspace(low[2]-25,sac[2]+30,4))]+[[k*6,sac[1]+3,sac[2]]],1.3,.9,seg=6))) for k in(-2,-1,0,1,2)]
    for i,n in enumerate(names):
        V=P(n)[0]; z=V[:,2].mean(); k=np.argmin(np.abs(C[:,2]-z)); c=np.array([0,np.interp(-z,-CAN[:,2],CAN[:,1]),z]); rib=6<=i<18
        for sg in(1,-1):
            if rib and i<17:
                r=P(f"{'left' if sg>0 else 'right'} {n.split()[0]} rib")[0]; an=np.arctan2(r[:,0]*sg,(r[:,1]+90)); th=np.linspace(np.percentile(an,4),np.percentile(an,88),8); pts=[c+[sg*4,0,0]]+[r[np.abs(an-t)<.09].mean(0)*[1,1,1]+[-sg*2,0,-7] for t in th if (np.abs(an-t)<.09).sum()>4]; out.append(('Intercostal nerve','nerves','nerves',*tube(pts,1.5,.8,seg=6,step=9)))
            else: out.append(('Spinal nerve','nerves','nerves',*tube([c+[sg*4,0,0],c+[sg*18,4,-5],c+[sg*34,2,-15]],1.8,1.,seg=6)))
    tc=P('thyroid cartilage')[0]; tr=P('trachea')[0]; z0=tc[:,2].min()-16; t=tr[np.abs(tr[:,2]-z0)<5]; yf=t[:,1].min(); rr=(t[:,0].max()-t[:,0].min())/2; cx=t[:,0].mean(); rng=np.random.default_rng(5); no=nd.gaussian_filter(rng.normal(size=(90,60,90)),2.2); no/=no.std()
    def th(G):
        x,y,z=G[...,0]-cx,G[...,1],G[...,2]; f=np.full(x.shape,-9.)
        for sg in(1,-1): q=((x-sg*(rr+5.5-.12*(z-z0)))/9.5)**2+((y-(yf+9))/10.5)**2+((z-z0-7)/25)**2; f=np.logaddexp(f*3,(1-q)*3)/3
        q=(x/20)**2+((y-(yf-2.5))/5)**2+((z-z0+5)/8)**2; f=np.logaddexp(f*3,(1-q)*3)/3; s=f.shape; return f+.05*no[:s[0],:s[1],:s[2]]-.12
    out.append(('Thyroid gland','organs','thyroid',*blob(th,[cx-34,yf-14,z0-26],[cx+34,yf+28,z0+40])))
    for sg in(1,-1):
        for dz in(18,-8): c=np.array([cx+sg*(rr+4),yf+18.5,z0+dz]); out.append(('Parathyroid gland','organs','parathyroid',*blob(lambda G:1-(((G-c)/[2.3,1.9,3.6])**2).sum(-1),c-6,c+6,.7)))
    # fat under the skin, and the omentum
    from vox import O,D,H as h; Sd=np.load('sdf.npy').astype(np.float32); inn=np.load('inner.npy')>110; far=nd.distance_transform_edt(~inn)*h; n1=nd.gaussian_filter(rng.normal(size=D),3.0).astype(np.float32); n1/=n1.std(); x=O[0]+(np.arange(D[0])+.5)*h; y=O[1]+(np.arange(D[1])+.5)*h; z=O[2]+(np.arange(D[2])+.5)*h
    f=np.minimum(np.minimum(-Sd-2.2,np.maximum(far-1.4,8.5+Sd)),nd.gaussian_filter(np.minimum(26+Sd,9.),1)).astype(np.float32); thick=nd.maximum_filter(f,5); f=np.where(thick>1.7,f,-2); f[:,:,z>1395]=-3; f[:,:,z<120]=-3; hx,hz=np.meshgrid(np.abs(x),z,indexing='ij'); f=np.where((hx>165)&(hz<835+.0*hx),-3,f.transpose(1,0,2)).transpose(1,0,2); f=nd.gaussian_filter(f,.8)+.33*n1; V,F,_,_=measure.marching_cubes(f,.35); V=(O+(V+.5)*h).astype(np.float32); out.append(('Fat under the skin','fat','subcut',V,F[:,::-1].astype(np.int32)))
    bow=np.zeros((D[0],D[2]),np.float32)+999; 
    for n in('jejunum','ileum','colon, nsn'):
        v,fc=P(n); t=v[fc].mean(1); i=((t[:,0]-O[0])/h).astype(int); k=((t[:,2]-O[2])/h).astype(int); np.minimum.at(bow,(i,k),t[:,1])
    m=bow<900; front=nd.gaussian_filter(np.where(m,bow,0),6)/(nd.gaussian_filter(m.astype(np.float32),6)+1e-3); X,Zz=np.meshgrid(x,z,indexing='ij'); edge=np.minimum(np.minimum((104-np.abs(X))/8,(Zz-(905+18*np.sin(X/17)+9*np.sin(X/7)))/8),(1086-Zz)/7); Y=y[None,:,None]; g=1-((Y-(front-7)[:,None,:])/5.6)**2; g=np.where(front[:,None,:]<-40,g,-9); g=np.minimum(g,np.clip(edge,-9,1)[:,None,:]*1.4)+.17*n1; k=(np.abs(x)<125),slice(None),(z>870)&(z<1100); gs=g[np.ix_(k[0],np.ones(D[1],bool),k[2])]; V,F,_,_=measure.marching_cubes(np.pad(nd.gaussian_filter(gs,.7),1,constant_values=-2),.1); V=np.array([x[k[0]][0],y[0],z[k[2]][0]])+(V-1)*h; out.append(('Greater omentum','fat','omentum',V.astype(np.float32),F[:,::-1].astype(np.int32)))
    # portal vein with its feeders and branches, liver veins, bile ducts, thoracic duct: coordinates in app units (x, y, z), read off the organs around them
    A=lambda pts:[[x*100,-z*100-90,(y+7.5)*100] for x,y,z in pts]
    def many(n,ly,g,L_):
        V=[];F=[];o=0
        for r0,r1,pts in L_: v,f=tube(A(pts),r0,r1,seg=9,step=5.); V.append(v);F.append(f+o);o+=len(v)
        out.append((n,ly,g,np.vstack(V),np.vstack(F)))
    C0=(-.05,3.24,.385); HI=(-.34,3.62,.37)
    many('Portal vein','vessels','veins',[(6.2,5.6,[C0,(-.13,3.36,.37),(-.24,3.5,.36),HI]),(4.6,2,[HI,(-.55,3.74,.31),(-.76,3.9,.24),(-.9,4.05,.16)]),(3,1.6,[(-.55,3.74,.31),(-.74,3.62,.24),(-.86,3.45,.16)]),(3,1.5,[(-.6,3.78,.29),(-.6,4.02,.42),(-.62,4.2,.5)]),(4,1.7,[HI,(-.18,3.76,.48),(.08,3.93,.6),(.34,4.03,.68)]),(2.6,1.3,[(-.1,3.82,.53),(-.14,3.98,.68),(-.2,4.12,.8)])])
    many('Superior mesenteric vein and branches','vessels','veins',[(4.6,2.4,[(-.01,2.96,.59),(.0,2.75,.65),(.02,2.42,.62),(-.08,2.02,.55),(-.3,1.72,.48),(-.55,1.62,.42)])]+[(2.4,1.2,p) for p in ([(.01,2.72,.65),(.3,2.62,.66),(.58,2.48,.6),(.74,2.3,.52)],[(.02,2.5,.63),(.3,2.32,.64),(.52,2.08,.58),(.6,1.86,.52)],[(0,2.26,.6),(.2,2.0,.6),(.34,1.68,.55),(.36,1.45,.5)],[(-.08,2.02,.55),(.02,1.72,.55),(.1,1.42,.5),(.08,1.2,.46)],[(.01,2.55,.63),(-.32,2.54,.55),(-.62,2.6,.42),(-.8,2.62,.3)],[(-.02,2.3,.6),(-.3,2.2,.55),(-.56,2.12,.45),(-.75,2.05,.33)])])
    many('Superior mesenteric artery and branches','vessels','arteries',[(3.6,1.9,[(.07,2.96,.6),(.09,2.72,.63),(.1,2.42,.59),(.0,2.0,.52),(-.22,1.75,.46),(-.5,1.67,.4)])]+[(1.9,.9,p) for p in ([(.09,2.7,.63),(.33,2.68,.64),(.62,2.55,.58),(.78,2.38,.5)],[(.1,2.46,.6),(.36,2.38,.62),(.6,2.15,.56),(.68,1.92,.5)],[(.07,2.22,.56),(.28,2.02,.58),(.42,1.72,.53),(.44,1.5,.48)],[(.0,2.0,.52),(.1,1.74,.53),(.17,1.46,.48),(.15,1.24,.44)],[(.1,2.5,.6),(-.28,2.48,.53),(-.6,2.53,.4),(-.78,2.55,.28)])])
    many('Liver veins','vessels','veins',[(4.4,1.8,[(-.17,4.32,.24),(-.42,4.24,.14),(-.68,4.08,.1),(-.92,3.86,.06)]),(4,1.7,[(-.17,4.34,.27),(-.28,4.24,.46),(-.38,4.05,.64),(-.44,3.84,.76)]),(3.8,1.6,[(-.15,4.34,.28),(.04,4.28,.44),(.24,4.2,.58),(.46,4.12,.7)])])
    many('Proper hepatic artery','vessels','arteries',[(2.4,1.9,[(-.13,3.58,.53),(-.2,3.6,.49),(-.27,3.64,.44)]),(1.8,.9,[(-.27,3.64,.44),(-.46,3.72,.38),(-.7,3.85,.31)]),(1.8,.9,[(-.27,3.64,.44),(-.14,3.76,.54),(.1,3.9,.66)])])
    many('Bile ducts of the liver','organs','bile',[(2.1,1.1,[(-.37,3.68,.46),(-.52,3.76,.42),(-.7,3.84,.36),(-.82,3.96,.28)]),(2.1,1.1,[(-.37,3.68,.46),(-.22,3.77,.56),(.02,3.9,.68),(.24,3.99,.76)]),(2.8,2.8,[(-.37,3.68,.46),(-.36,3.6,.455),(-.345,3.5,.445)])])
    many('Cystic duct','organs','bile',[(2.4,2.2,[(-.41,3.54,.445),(-.38,3.56,.47),(-.36,3.52,.46),(-.345,3.5,.445)])])
    many('Common bile duct','organs','bile',[(3.2,2.6,[(-.345,3.5,.445),(-.33,3.34,.42),(-.36,3.16,.35),(-.43,3.02,.33),(-.5,2.93,.36)])])
    front=[]
    for k in ['second lumbar vertebra','first lumbar vertebra']+[f'{q} thoracic vertebra' for q in 'twelfth eleventh tenth ninth eighth seventh sixth fifth fourth third second first'.split()]:
        v=P(k)[0]; m=v[np.abs(v[:,0])<12]; front.append([m[:,2].mean(),m[:,1].min()-3.2])
    front=np.array(front); xs=np.interp(np.arange(len(front)),[0,8,10,13],[-3,-3,5,12]); duct=[[x,y,z] for x,(z,y) in zip(xs,front)]; end=[24.,-90-26.,(6.06+7.5)*100]; top=duct[-1]; duct+=[[16,top[1]+2,top[2]+22],[25,top[1]-4,top[2]+26]]; e=np.array(end); duct+=[[29,(duct[-1][1]+e[1])/2,e[2]+8],end]
    V1,F1=tube(duct,2.3,2.1,seg=9,step=6.,wob=0); bulb=tube([duct[0]+np.array([0,0,-14]),duct[0],duct[1]],4.2,2.6,seg=9,step=4.); trunk=tube(A([(.0,2.42,.58),(.02,2.52,.5),(.01,2.6,.38)])+[(np.array(duct[0])+[0,0,-10]).tolist()],1.5,2.2,seg=8,step=5.); lac=[tube(A(p),1.,1.6,seg=7,step=5.) for p in ([(.5,2.2,.62),(.26,2.36,.62),(.0,2.42,.58)],[(.3,1.8,.6),(.14,2.12,.6),(.0,2.42,.58)],[(-.5,2.3,.5),(-.24,2.38,.56),(.0,2.42,.58)])]
    def join(L_): o=np.cumsum([0]+[len(v) for v,_ in L_]); return np.vstack([v for v,_ in L_]),np.vstack([f+k for (_,f),k in zip(L_,o)])
    out.append(('Thoracic duct','vessels','lymph',*join([(V1,F1),bulb]))); out.append(('Lymph vessels of the gut','vessels','lymph',*join([trunk]+lac)))
    return out
if __name__=='__main__':
    import pickle,time; t=time.time(); o=build(); pickle.dump(o,open('extra.pkl','wb')); print(len(o),'parts',time.time()-t); [print(x[0],x[1],len(x[4])) for x in o if x[1] in('fat','organs')]
    from rt import Scene,save; import json
    col={'arteries':(.75,.08,.08),'veins':(.15,.25,.6),'nerves':(.9,.75,.25),'cord':(.95,.85,.5),'thyroid':(.65,.2,.16),'parathyroid':(.9,.6,.2),'subcut':(.95,.72,.25),'omentum':(.95,.75,.3)}; bone=[(Z['v_'+i],Z['f_'+i],(.5,.47,.4)) for i in N if L[i] and L[i][1]=='bone']; org=[(Z['v_'+i],Z['f_'+i],(.6,.35,.3)) for i in N if L[i] and L[i][0]=='organs' and L[i][1]!='diaphragm']; ves=[(Z['v_'+i],Z['f_'+i],col[L[i][1]]) for i in N if L[i] and L[i][0]=='vessels']
    X=lambda *g:[(x[3],x[4],col[x[2]]) for x in o if x[2] in g]
    save('preview_extra.jpg',np.hstack([Scene(bone+ves+X('arteries','veins')).shot((0,-90,815),720,380,880),Scene(bone+X('nerves','cord')).shot((0,-90,815),720,380,880,yaw=np.pi),Scene(X('subcut')).shot((0,-90,815),720,380,880),Scene(org+X('omentum','thyroid','parathyroid')).shot((0,-90,1100),340,380,880),Scene(org+X('thyroid','parathyroid')).shot((0,-90,1400),90,380,880)]))
