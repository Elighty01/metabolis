import sys,os,json,math,random; sys.path.insert(0,'studio')
import stage as st, bpy, numpy as np
from mathutils import Vector, Matrix, Euler, Quaternion
O='studio/out/'; C=O+'covers/'; os.makedirs(C,exist_ok=True)
BG=dict(proteins=('#1767b3','#04182e'),energy=('#a01560','#25041a'),lipids=('#c2471c','#2b0b04'),nitrogen=('#6a41bd','#150a2d'),genes=('#0f8f63','#032116'),patient=('#b98210','#2a1a02'),home=('#0e6a66','#032224'))
MOL={m['id']:m for m in json.load(open(O+'molecules.json'))}
def vmat(name='p',rough=.36,sss=.18,scale=.08,coat=.35):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; v=m.node_tree.nodes.new('ShaderNodeVertexColor'); v.name='VC'; m.node_tree.links.new(v.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12; b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Scale'].default_value=scale; b.inputs['Subsurface Radius'].default_value=(1,.35,.25); return m
def glb(path,hide=(),only=None,**k):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new=[o for o in bpy.data.objects if o not in before]; ms=[]
    for o in new:
        if o.type!='MESH': continue
        if any(o.name.startswith(h) for h in hide) or (only and not any(o.name.startswith(h) for h in only)): bpy.data.objects.remove(o); continue
        for p in o.data.polygons: p.use_smooth=True
        m=vmat(**k); m.node_tree.nodes['VC'].layer_name=o.data.color_attributes[0].name; o.data.materials.clear(); o.data.materials.append(m); ms.append(o)
    e=bpy.data.objects.new('g',None); bpy.context.scene.collection.objects.link(e)
    bpy.context.view_layer.update()
    for o in ms: w=o.matrix_world.copy(); o.parent=e; o.matrix_world=w
    return e,ms
P=O+'prot/'; RAW=O+'raw/'
def prot(n,**k): return glb((RAW if os.path.exists(RAW+n+'.glb') else P)+n+'.glb',**k)
def copy(ms,loc,rot=(0,0,0),s=1.):
    e=bpy.data.objects.new('c',None); bpy.context.scene.collection.objects.link(e)
    for o in ms: q=o.copy(); bpy.context.scene.collection.objects.link(q); q.parent=e; q.matrix_basis=o.matrix_world.copy()
    e.location=loc; e.rotation_euler=rot; e.scale=(s,)*3; return e
def solid(h,rough=.22,metal=0,sss=.0,coat=.6,em=0,trans=0):
    m=bpy.data.materials.new('s'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=st.lin(h); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Scale'].default_value=.15; b.inputs['Transmission Weight'].default_value=trans
    if em: b.inputs['Emission Color'].default_value=st.lin(h); b.inputs['Emission Strength'].default_value=em
    return m
EL={'C':'#39434a','O':'#e8323c','N':'#3b63f0','H':'#f2f4f3','P':'#ff9326','S':'#f2c21b','Fe':'#e2652a','I':'#8a3fd1','F':'#5fd068'}; RR={'C':.36,'O':.34,'N':.35,'H':.23,'P':.44,'S':.44,'Fe':.5,'I':.5,'F':.33}
_mm={}
def mol(id,loc=(0,0,0),rot=(0,0,0),s=1.,H=True,carb=None):
    m=MOL[id]; e=bpy.data.objects.new(id,None); bpy.context.scene.collection.objects.link(e); n=len(m['a']); X=[Vector(m['p'][i*3:i*3+3]) for i in range(n)]
    def mt(a): 
        k=carb if a=='C' and carb else EL.get(a,'#cccccc'); 
        if k not in _mm or _mm[k].name not in bpy.data.materials: _mm[k]=solid(k)
        return _mm[k]
    for i in range(n):
        if m['a'][i]=='H' and not H: continue
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=18,radius=RR.get(m['a'][i],.4),location=X[i]); o=bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(mt(m['a'][i])); o.parent=e
    b=m['b']
    for k in range(0,len(b),3):
        i,j,od=b[k:k+3]; 
        if not H and 'H' in(m['a'][i],m['a'][j]): continue
        d=X[j]-X[i]; pp=d.cross(Vector((.3,.5,.8))).normalized()
        for off in ([0] if od<2 else [-.13,.13]):
            for (p,q,a) in((X[i],(X[i]+X[j])/2,m['a'][i]),((X[i]+X[j])/2,X[j],m['a'][j])):
                bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.12 if od<2 else .085,depth=(q-p).length,location=(p+q)/2+pp*off); o=bpy.context.object; o.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler(); bpy.ops.object.shade_smooth(); o.data.materials.append(mt(a)); o.parent=e
    e.location=loc;e.rotation_euler=rot;e.scale=(s,)*3; return e
W,Hh,SA=1080,720,int(os.environ.get('SAMP','56'))
def begin(c): _mm.clear(); random.seed(4); st.new(W,Hh,SA,bg=BG[c][0],bg2=BG[c][1])
def bodyset(names):
    with bpy.data.libraries.load(O+'body.blend') as (a,b): b.objects=[n for n in a.objects if n in names]
    for o in b.objects:
        bpy.context.scene.collection.objects.link(o)
        if o.name.startswith('skin'): skinmat(o)
        else: st.wet(o)
    return {o.name:o for o in b.objects}
def skinmat(o,col='#ff9db4',k=.55):
    m=bpy.data.materials.new('sk'); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear(); out=N.new('ShaderNodeOutputMaterial'); mx=N.new('ShaderNodeMixShader'); t=N.new('ShaderNodeBsdfTransparent'); e=N.new('ShaderNodeEmission'); e.inputs[0].default_value=st.lin(col); e.inputs[1].default_value=.55; f=N.new('ShaderNodeLayerWeight'); f.inputs[0].default_value=.28; r=N.new('ShaderNodeMath'); r.operation='MULTIPLY'; r.inputs[1].default_value=k; L.new(f.outputs['Facing'],r.inputs[0]); L.new(r.outputs[0],mx.inputs[0]); L.new(t.outputs[0],mx.inputs[1]); L.new(e.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],out.inputs[0]); o.data.materials.clear(); o.data.materials.append(m); o.visible_shadow=False
def bilayer(nx,ny,sp=.62,hole=None,z=0):
    e,ms=prot('lipid'); L={o.name.split('.')[0]:o for o in ms}; sc=.62
    for o in ms: o.parent=None
    for i in range(-nx,nx+1):
        for j in range(-ny,ny+1):
            x=(i+.5*(j%2))*sp*.72;y=j*sp*.62
            if hole and any((x-hx)**2+(y-hy)**2<hr*hr for hx,hy,hr in hole): continue
            for s in(1,-1):
                o=L['chol' if random.random()<.16 else 'lipidk' if random.random()<.4 else 'lipid']; q=o.copy(); bpy.context.scene.collection.objects.link(q); q.rotation_mode='XYZ'; q.location=(x+random.uniform(-.05,.05),y+random.uniform(-.05,.05),z+random.uniform(-.04,.04)); q.rotation_euler=(math.pi/2+(0 if s>0 else math.pi)+random.uniform(-.1,.1),0,random.uniform(0,6.28)) if False else Euler((math.pi/2 if s>0 else -math.pi/2,random.uniform(-.09,.09),0),'XYZ'); q.scale=(sc,)*3
    for o in ms: o.hide_render=True
def rbcs(n,box,seed=2,sick=0,keep=None,s=.55):
    e,ms=prot('blood',sss=.35,scale=.12); D={o.name.split('.')[0]:o for o in ms}
    for o in ms: o.parent=None
    r=random.Random(seed); pts=[]
    tries=0
    while len(pts)<n and tries<4000:
        tries+=1; p=Vector([r.uniform(-b,b) for b in box])
        if any((p-q).length<1.0*s*2.3 for q in pts) or (keep and not keep(p)): continue
        pts.append(p)
    for i,p in enumerate(pts):
        o=D['sickle' if i<sick else 'rbc'].copy(); bpy.context.scene.collection.objects.link(o); o.rotation_mode='XYZ'; o.location=p; o.rotation_euler=[r.uniform(0,6.28) for _ in range(3)]; o.scale=(s*3.1,)*3
    for o in ms: o.hide_render=True
    return D
def shot(name,cam,tgt,lens=60,f=None,focus=None,r=3.,p=1.,lt=None): st.lights(lt or tgt,r,p); st.camera(cam,tgt,lens,f,focus); st.render(C+name+'.png'); print('COVER',name,flush=True)
V=Vector
def home():
    begin('home'); sc=bpy.context.scene; sc.render.resolution_x=1200; sc.render.resolution_y=1200; bodyset({'skin','brain','lungs','heart','liver','pancreas','spleen','kidneys','smallbowel','colon','airway','arteries','veins','bladder'}); shot('home',V((3.,-21,6.2)),V((0,0,4.75)),62,r=7.5)
def water():
    begin('proteins'); r=random.Random(3)
    for i in range(26): mol('water',(r.uniform(-5.5,5.5),r.uniform(-3,5),r.uniform(-3.4,3.4)),[r.uniform(0,6) for _ in range(3)],r.uniform(.8,1.15))
    mol('hco3',(-.4,-3.2,.1),(1.3,.3,.4),1.25); shot('water',V((0,-13,1)),V((0,0,0)),50,1.2,V((-.4,-3.4,.1)),r=6)
def protein():
    begin('proteins'); e,ms=prot('collagen',hide=['r_']); 
    for o in ms:o.parent=None
    for k,(y,z,x) in enumerate(((0,0,0),(1.0,.95,.5),(.9,-1.0,-.6),(2.1,.1,.9),(2.2,1.8,-.8),(2.1,-1.9,.3))): 
        for s_ in(-1,0,1): copy(ms,(x+s_*4.12,y,z),(k*1.1,0,0))
    for o in ms:o.hide_render=True
    shot('protein',V((-2.4,-6.2,2.2)),V((.1,.4,0)),52,1.6,V((-.2,-.3,.2)),r=3.6)
def haemoglobin():
    begin('proteins'); rbcs(30,(5.,4.,3.4),5,sick=5,s=.5); shot('haemoglobin',V((0,-9.5,1.2)),V((0,0,0)),46,1.3,V((0,-2.2,0)),r=5,p=.8)
def enzymes():
    begin('proteins'); e,ms=prot('amylase',hide=['ribbon']); shot('enzymes',V((.5,-5.6,1.3)),V((0,0,0)),66,2.2,V((0,-1.2,0)),r=3)
def mitochondria():
    begin('energy'); e,ms=prot('atps'); e.location=(0,0,.9); bilayer(13,9,hole=[(0,0,1.0),(.95,0,.62)],z=0); e.location=(0,0,1.03); shot('mitochondria',V((2.2,-7.4,2.5)),V((.1,0,1.15)),50,2.6,V((.1,-.5,1.2)),r=4)
def glycolysis():
    begin('energy'); mol('glucose',(0,0,0),(1.15,.2,.35),1.0,carb='#f4c2d8'); r=random.Random(2)
    for i in range(7): mol('pyruvate',(r.uniform(-7,7),r.uniform(4,8),r.uniform(-4,4)),[r.uniform(0,6) for _ in range(3)],1.,carb='#d98bb4')
    shot('glycolysis',V((0,-11.5,2.6)),V((0,0,0)),62,1.1,V((0,-1.,0)),r=5)
def tca():
    begin('energy'); e,ms=prot('mito'); e.rotation_euler=(-.34,0,.28); shot('tca',V((0,-5.2,2.0)),V((0,0,0)),62,r=2.4)
def glycogen():
    begin('energy'); o=st.organ('liver'); c,d=st.center(o); shot('glycogen',c+V((.9,-5.2,.8)),c,62,r=2.4)
def sugars():
    begin('energy'); mol('galactose',(-2.9,.6,-.9),(1.1,.1,.2),.95,carb='#ffd9a8'); mol('fructose',(3.,.2,.7),(1.0,.4,-.3),.95,carb='#c7e3ff'); mol('nadph',(0,5,2.6),(.9,.3,.3),.8,carb='#e79ac4'); shot('sugars',V((0,-13,2.4)),V((0,0,.1)),58,1.4,V((0,-.6,0)),r=5.5)
def fatfuel():
    begin('lipids'); r=random.Random(8); m=solid('#ffc43a',.12,sss=.5,coat=1.); pts=[]
    for i in range(400):
        q=r.choice([1.25,.8,.55,.4,.3]) if i>6 else 1.45; p=V((r.uniform(-4.6,4.6),r.uniform(-1.2,3.8),r.uniform(-3.,3.)))
        if any((p-a).length<q+b*.98 for a,b in pts): continue
        pts.append((p,q)); bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=40,radius=q,location=p); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(m)
        if len(pts)>46: break
    shot('fatfuel',V((0,-10.5,2.4)),V((0,.5,0)),52,1.4,V((0,-1.,0)),r=5,p=.8)
def membranes(): begin('lipids'); bilayer(17,15); shot('membranes',V((1.6,-5.4,2.3)),V((.2,.4,-.05)),46,2.0,V((0,-1.6,.3)),r=3.6)
def cholesterol(): begin('lipids'); e,ms=prot('ldl'); e.rotation_euler=(.35,0,-.35); shot('cholesterol',V((1.4,-4.6,1.7)),V((0,0,0)),62,3.,V((0,-.9,.2)),r=2.4)
def urea(): begin('nitrogen'); o=st.organ('brain'); c,d=st.center(o); shot('urea',c+V((-3.3,-4.2,1.2)),c,62,r=2.2)
def special():
    begin('nitrogen'); mol('dopamine',(0,0,0),(1.2,.3,.3),1.,carb='#d9c6ff'); r=random.Random(5)
    for i,n in enumerate(('serotonin','adrenaline','histamine','gaba','melatonin')): mol(n,(r.uniform(-6,6),r.uniform(3.5,7),(-3.2,3.,2.2,-2.4,0.8)[i]),[r.uniform(0,6) for _ in range(3)],.95,carb=('#ffb3c4','#a9c7ff','#ffd99a','#b7f0d6','#e4b8ff')[i])
    shot('special',V((0,-12,2.4)),V((0,0,0)),60,1.2,V((0,-.6,0)),r=5)
def nucleotides():
    begin('nitrogen'); m=solid('#f4ecff',.08,trans=.55,coat=1.); r=random.Random(3)
    for i in range(70):
        a=r.uniform(0,6.28);L=r.uniform(1.4,3.6); p=V((r.gauss(0,1.7),r.uniform(-1.2,3.2),r.gauss(0,1.1))); bpy.ops.mesh.primitive_cone_add(vertices=6,radius1=.075,radius2=.0,depth=L/2,location=(0,0,L/4)); a1=bpy.context.object; bpy.ops.mesh.primitive_cone_add(vertices=6,radius1=.075,radius2=.0,depth=L/2,location=(0,0,-L/4),rotation=(math.pi,0,0)); b1=bpy.context.object; b1.select_set(True); a1.select_set(True); bpy.context.view_layer.objects.active=a1; bpy.ops.object.join(); o=bpy.context.object; o.location=p; o.rotation_euler=(r.uniform(0,3.1),r.uniform(0,3.1),a); o.data.materials.append(m)
    shot('nucleotides',V((0,-8.4,1.6)),V((0,.4,0)),52,1.6,V((0,-.6,0)),r=4.4,p=1.3)
def haem():
    begin('nitrogen'); mol('haem',(0,0,0),(1.1,.25,.5),1.,carb='#e7b9d6'); rbcs(10,(6.5,1.6,3.8),9,s=.45,keep=lambda p:True)
    for o in bpy.context.scene.objects:
        if o.name.startswith(('rbc','sickle')): o.location.y+=6.2
    shot('haem',V((0,-13.5,2.4)),V((0,0,0)),60,1.1,V((0,-.4,0)),r=5.5)
def dna(): begin('genes'); e,ms=prot('dna40'); e.rotation_euler=(.2,-.52,.35); shot('dna',V((0,-6.4,.6)),V((0,0,0)),50,1.3,V((0,-.5,0)),r=3.2)
def expression(): begin('genes'); e,ms=prot('ribosome'); shot('expression',V((1.6,-6.8,1.4)),V((0,0,0)),62,r=3)
def molmed():
    begin('genes'); e,ms=prot('igg'); e.location=(1.5,1.6,.3); e.rotation_euler=(.3,.2,-.4); e2,m2=prot('dna40'); e2.rotation_euler=(0,-.25,.2); e2.location=(-.4,-.3,-1.35); shot('molmed',V((0,-7.6,1.2)),V((0,.2,-.2)),52,1.7,V((0,-.3,-.6)),r=3.6)
def signals(): begin('patient'); e,ms=prot('gpcr',hide=['r_']); e.location=(0,0,.0); bilayer(13,7,hole=[(0,0,1.0)],z=0.0); shot('signals',V((1.2,-8.6,2.6)),V((.1,0,-.8)),50,2.8,V((0,-.8,-.6)),r=3.8)
def fedfast(): begin('patient'); e,ms=prot('insulin',hide=['s_']); e.scale=(1.5,)*3; shot('fedfast',V((.4,-5.4,1.2)),V((0,0,0)),62,1.6,V((0,-.4,0)),r=2.6)
def vitamins(): begin('patient'); e,ms=prot('rhodopsin',hide=['surface']); shot('vitamins',V((.8,-5.4,.6)),V((0,0,0)),56,1.8,V((0,-.5,0)),r=2.8)
def labs(): begin('patient'); o=st.organ('heart'); c,d=st.center(o); shot('labs',c+V((.5,-3.8,.5)),c,62,r=1.8)
def g_run():
    begin('proteins'); rbcs(20,(2.6,6,2.2),12,keep=lambda p:p.x**2+p.z**2>1.6 and p.y>-3.5,s=.36); bpy.ops.mesh.primitive_cylinder_add(vertices=160,radius=3.7,depth=60,end_fill_type='NOTHING',location=(0,22,0),rotation=(math.pi/2,0,0)); o=bpy.context.object; bpy.ops.object.shade_smooth(); m=solid('#8e1f2b',.45,sss=.25,coat=.3); o.data.materials.append(m); nt=m.node_tree; b=nt.nodes['Principled BSDF']; tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,.35); tx=nt.nodes.new('ShaderNodeTexNoise'); tx.inputs['Scale'].default_value=1.1; tx.inputs['Detail'].default_value=3.0; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.5; nt.links.new(tc.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],tx.inputs['Vector']); nt.links.new(tx.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
    mol('glucose',(0,-3.4,-.35),(1.1,.2,.3),.3,carb='#ffe0a6'); st.area((-1.5,-8,2.4),(0,-2,0),2.2,120); st.area((1.5,1,2.6),(0,6,0),2,90,'#ffd0c0'); st.area((0,24,0),(0,0,0),6,1500,'#ff9d8a'); st.camera(V((0,-9.6,.9)),V((0,0,0)),34,2.,V((0,-3.4,-.2))); st.render(C+'g_run.png'); print('COVER g_run',flush=True)
def g_home():
    begin('patient'); d=bodyset({'liver','pancreas','smallbowel','colon','kidneys','spleen','arteries','veins'}); shot('g_home',V((3.5,-13.5,4.6)),V((.1,0,2.9)),62,r=5)
def g_quiz(): begin('nitrogen'); e,ms=prot('groel'); e.rotation_euler=(.25,.15,0); shot('g_quiz',V((0,-7.4,1.8)),V((0,0,.1)),60,r=3.2)
def g_ward(): begin('home'); bodyset({'skin','lungs','heart','liver','airway','arteries','veins','pancreas','spleen','smallbowel','colon'}); shot('g_ward',V((5.,-15,6.2)),V((0,0,4.5)),58,r=5.5)
def g_acid(): begin('home'); o=st.organ('lungs'); c,d=st.center(o); shot('g_acid',c+V((.8,-7.6,.8)),c,58,r=3.2)
def room(): begin('genes'); e,ms=prot('pdc'); shot('room',V((0,-7.,1.6)),V((0,0,0)),62,r=3.2)
if __name__=='__main__':
    for n in sys.argv[1:]:
        if os.path.exists(C+n+'.png') and not os.environ.get('FORCE'): continue
        try: globals()[n]()
        except Exception as ex: import traceback; traceback.print_exc(); print('COVERFAIL',n,ex,flush=True)
