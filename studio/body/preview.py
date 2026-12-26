import pickle,sys,numpy as np; from rt import Scene,save
R=[]
for a in sys.argv[2:]:
    n,yaw,pitch,cut,skip=(a.split(':')+['','','',''])[:5]; parts,paths=pickle.load(open(f'out/t_{n}.pkl','rb')); L=[]
    for p in parts:
        if p['group'] in skip.split(','): continue
        V,T=p['V'],p['T']; 
        if cut: k=V[T][:,:,2].mean(1)<float(cut); T=T[k]
        if not len(T): continue
        W=np.stack([V[:,0],-V[:,2],V[:,1]],1); L.append((W,T,(p['c']**2.0)*(.35+.65*p['ao'][:,None])))
    al=np.vstack([l[0] for l in L]); c=(al.min(0)+al.max(0))/2; w=np.ptp(al,axis=0).max()*1.05; R.append(Scene(L).shot(c,w,620,560,yaw=float(yaw or 0),pitch=float(pitch or 0)))
while len(R)%3: R.append(np.zeros_like(R[0]))
save(sys.argv[1],np.vstack([np.hstack(R[i:i+3]) for i in range(0,len(R),3)]))
