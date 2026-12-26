import sys, json, re, math
sys.path.insert(0,'studio')
from mols import M
from rdkit import Chem, RDLogger
from rdkit.Chem import AllChem, rdMolDescriptors, rdDepictor, Descriptors
RDLogger.DisableLog('rdApp.*')
rdDepictor.SetPreferCoordGen(True)
def ionise(m):
    m=Chem.RWMol(m)
    for smarts,idx,chg in (('[CX3](=O)[OX2H1]',2,-1),('P(=O)[OX2H1]',2,-1),('[NX3;H2;!$(N-C=[O,N,S]);!$(N-c);!$(N-P)]-[CX4]',0,1),('[NX3;H1;R;!$(N-C=[O,N,S]);!$(N-c);$(N(-[CX4])-[CX4])]',0,1),('[NX3;H1;!R;$(N(-[CX4])-[CX4])]',0,1)):
        for t in m.GetSubstructMatches(Chem.MolFromSmarts(smarts)):
            a=m.GetAtomWithIdx(t[idx]); 
            if a.GetFormalCharge(): continue
            a.SetFormalCharge(chg); a.SetNumExplicitHs(a.GetTotalNumHs()+chg); a.SetNoImplicit(True)
    m=m.GetMol(); Chem.SanitizeMol(m); return m
G={'phosphate':'[PX4](~[OX1,OX2])(~[OX1,OX2])(~[OX1,OX2])~[OX1,OX2,NX3]','carboxylate':'[CX3](=[OX1])[O-,OX2H1]','hydroxyl':'[OX2H1;!$(O-C=O);!$(O-P)]-[#6]','ketone':'[#6][CX3](=[OX1])[#6]','aldehyde':'[CX3H1](=O)[#6]','amine':'[N+;H3,H2]','amide':'[NX3][CX3](=[OX1])[#6]','ester':'[#6][CX3](=O)[OX2][#6]','thiol':'[SX2H1]','thioester':'[#6][CX3](=O)[SX2]','disulphide':'[SX2]-[SX2]','aromatic':'[a]','alkene':'[CX3;!$(C=O);!$(C=N)]=[CX3;!$(C=O)]'}
drug_neutral={'metformin'}
out=[]; bad=[]
for line in M.strip().split('\n'):
    id_,name,form,grp,smi,why=line.split('|'); smi=smi.replace('\\\\','\\')
    m=Chem.MolFromSmiles(smi)
    if m is None: bad.append((id_,'SMILES')); continue
    f=rdMolDescriptors.CalcMolFormula(m); chg=Chem.GetFormalCharge(m)
    # neutral formula
    fc=re.sub(r'[+-]\d*$','',f)
    if chg:
        h=int((re.search(r'H(\d*)(?![a-z])',fc) or [0,'0'])[1] or 1)-chg; fc=re.sub(r'H\d*(?![a-z])',f'H{h}' if h!=1 else 'H',fc)
    if id_ in('nad','tpp','ach') : fc=form if abs(chg)<=1 else fc
    if fc!=form: bad.append((id_,'got',f,'neutral',fc,'expected',form))
    un=[c for c in Chem.FindMolChiralCenters(m,includeUnassigned=True,useLegacyImplementation=False) if c[1]=='?']
    if un and id_ not in('tag','warfarin','primaquine'): bad.append((id_,'unassigned stereo',un))
    q=m if grp=='small' and id_!='nh4' and id_!='hco3' else ionise(m)
    if id_=='ach': q=m
    if id_=='nh4': q=Chem.MolFromSmiles('[NH4+]')
    if id_=='cyanide': q=Chem.MolFromSmiles('[C-]#N')
    h=Chem.AddHs(q); ps=AllChem.ETKDGv3(); ps.randomSeed=7; ps.useRandomCoords=True
    n=12 if h.GetNumAtoms()<90 else 4
    ids=list(AllChem.EmbedMultipleConfs(h,n,ps))
    if not ids: bad.append((id_,'embed')); continue
    best=0
    neutral=Chem.AddHs(m); 
    try:
        r=AllChem.MMFFOptimizeMoleculeConfs(h,maxIters=600)
        if all(x[1]==-1 or x[1]>9e9 for x in r): r=AllChem.UFFOptimizeMoleculeConfs(h,maxIters=600)
        best=min(range(len(r)),key=lambda i:r[i][1])
    except Exception as e: AllChem.UFFOptimizeMolecule(h,confId=0)
    cf=h.GetConformer(ids[best]); P=[list(cf.GetAtomPosition(i)) for i in range(h.GetNumAtoms())]
    c=[sum(p[k] for p in P)/len(P) for k in range(3)]; P=[[p[k]-c[k] for k in range(3)] for p in P]
    d=Chem.Mol(q); rdDepictor.Compute2DCoords(d); Chem.WedgeMolBonds(d,d.GetConformer()); dc=d.GetConformer()
    k=Chem.Mol(q); Chem.Kekulize(k,clearAromaticFlags=False)
    nh=q.GetNumAtoms()
    # 3D: heavy atoms first then H (AddHs appends)
    at=[a.GetSymbol() for a in h.GetAtoms()]
    kh=Chem.Mol(h); Chem.Kekulize(kh)
    bonds=[[b.GetBeginAtomIdx(),b.GetEndAtomIdx(),int(b.GetBondTypeAsDouble())] for b in kh.GetBonds()]
    dirs={}
    for b in d.GetBonds():
        x=str(b.GetBondDir()); 
        if x in('BEGINWEDGE','BEGINDASH'): dirs[b.GetIdx()]=(b.GetBeginAtomIdx(),1 if x=='BEGINWEDGE' else 2)
    b2=[]
    for b in d.GetBonds():
        i,j=b.GetBeginAtomIdx(),b.GetEndAtomIdx(); o=int(k.GetBondWithIdx(b.GetIdx()).GetBondTypeAsDouble()) if not b.GetIsAromatic() else int(kh.GetBondWithIdx(b.GetIdx()).GetBondTypeAsDouble())
        w=0
        if b.GetIdx() in dirs:
            s,w=dirs[b.GetIdx()]
            if s==j: i,j=j,i
        b2.append([i,j,o,w] if w else [i,j,o])
    lab=[]
    for a in q.GetAtoms(): lab.append([a.GetTotalNumHs(),a.GetFormalCharge()])
    gr={}
    for g,s in G.items():
        hit=sorted({i for t in q.GetSubstructMatches(Chem.MolFromSmarts(s)) for i in t})
        if hit: gr[g]=hit
    ring=[list(r) for r in q.GetRingInfo().AtomRings()]
    out.append(dict(id=id_,n=name,f=form,mw=round(Descriptors.MolWt(m),1),g=grp,w=why,c=Chem.GetFormalCharge(q),h=nh,
        a=at,p=[round(x,2) for p in P for x in p],b=[x for b in bonds for x in b],
        d=[round(v,2) for i in range(nh) for v in (dc.GetAtomPosition(i).x,dc.GetAtomPosition(i).y)],b2=b2,l=[x for y in lab for x in y],gr=gr,r=ring))
# haem from the haemoglobin crystal structure
import gzip, urllib.request
def pdb_hem():
    L=[l for l in gzip.open('studio/raw/pdb/4hhb.pdb.gz','rt') if l.startswith('HETATM') and l[17:20]=='HEM' and l[21]=='A']
    A=[(re.sub('[^A-Z]','',l[76:78].strip()) or l[12:14].strip(),[float(l[30+8*i:38+8*i]) for i in range(3)]) for l in L]
    return A
try:
    A=pdb_hem(); c=[sum(a[1][k] for a in A)/len(A) for k in range(3)]
    sym=[a[0].capitalize() for a in A]; P=[[a[1][k]-c[k] for k in range(3)] for a in A]
    B=[]
    for i in range(len(A)):
        for j in range(i):
            r=math.dist(P[i],P[j]); lim=2.3 if 'Fe' in(sym[i],sym[j]) else 1.75
            if r<lim: B+=[j,i,1]
    out.append(dict(id='haem',n='Haem b',f='C34H32FeN4O4',mw=616.5,g='haem',w='Iron held flat in a ring of four nitrogens. These atoms are taken from a real human haemoglobin crystal (PDB 4HHB).',c=0,h=len(A),a=sym,p=[round(x,2) for p in P for x in p],b=B,d=None,b2=None,l=None,gr={},r=[]))
except Exception as e: bad.append(('haem',str(e)))
print(len(out),'molecules'); [print('CHECK',b) for b in bad]
def cip(i):
    s=[l.split('|') for l in M.strip().split('\n') if l.split('|')[0]==i][0][4].replace('\\\\','\\'); m=Chem.MolFromSmiles(s)
    from rdkit.Chem import rdCIPLabeler; rdCIPLabeler.AssignCIPLabels(m)
    return [(a.GetIdx(),a.GetProp('_CIPCode')) for a in m.GetAtoms() if a.HasProp('_CIPCode')]+[(b.GetIdx(),str(b.GetStereo())[6:]) for b in m.GetBonds() if str(b.GetStereo())!='STEREONONE']
for i in ('glucose','galactose','fructose','lactate','malate','isocitrate','bhb','carnitine','adrenaline','noradrenaline','isoleucine','threonine','proline','cysteine','retinal','amp','mevalonate','gap'): print(i,cip(i))
json.dump(out,open('studio/out/molecules.json','w'),separators=(',',':'))
import os; print(os.path.getsize('studio/out/molecules.json'))
