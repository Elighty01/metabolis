# Blender pipeline: HRA organs -> clean mesh -> procedural tissue material -> baked colour/normal -> GLB part
import bpy, sys, os, math, re, time
import numpy as np
from mathutils import Vector, Matrix
RAW='studio/raw/hra/'; OUT='studio/out/organs/'; os.makedirs(OUT,exist_ok=True)
S=10.0  # 1 unit = 10 cm

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=16
    sc.cycles.use_denoising=False
    w=bpy.data.worlds.new('w'); sc.world=w
    return sc
def load(files, keep=None, drop=None):
    obs=[]
    for f in files:
        before=set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=RAW+f+'.glb')
        for o in set(bpy.data.objects)-before:
            if o.type!='MESH': continue
            n=o.name
            if keep and not re.search(keep,n,re.I): bpy.data.objects.remove(o); continue
            if drop and re.search(drop,n,re.I): bpy.data.objects.remove(o); continue
            obs.append(o)
    return obs
def join(obs,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    if len(obs)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.name=name
    o.scale=(S,S,S); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.location=o.location*S; bpy.ops.object.transform_apply(location=True)
    o.data.materials.clear()
    return o
def act(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
def voxel(o,size,smooth=6,fac=.5):
    act(o); o.data.remesh_voxel_size=size; o.data.use_remesh_preserve_volume=True; bpy.ops.object.voxel_remesh()
    m=o.modifiers.new('s','SMOOTH'); m.iterations=smooth; m.factor=fac; bpy.ops.object.modifier_apply(modifier='s')
def decimate(o,tris):
    act(o); o.data.calc_loop_triangles(); n=len(o.data.loop_triangles)
    for _ in range(4):
        if n<=tris*1.05: break
        m=o.modifiers.new('d','DECIMATE'); m.ratio=tris/n; m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); o.data.calc_loop_triangles(); n2=len(o.data.loop_triangles)
        if n2>n*.9:
            act(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.mesh.remove_doubles(threshold=.004); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT'); o.data.calc_loop_triangles(); n2=len(o.data.loop_triangles)
        n=n2
def keep_big(o,frac=.02):
    act(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT')
    parts=list(bpy.context.selected_objects); mx=max(len(p.data.vertices) for p in parts)
    good=[p for p in parts if len(p.data.vertices)>=mx*frac]
    for p in parts:
        if p not in good: bpy.data.objects.remove(p)
    bpy.ops.object.select_all(action='DESELECT')
    for p in good: p.select_set(True)
    bpy.context.view_layer.objects.active=good[0]
    if len(good)>1: bpy.ops.object.join()
    return bpy.context.view_layer.objects.active

# ---------- tissue materials ----------
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple([x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1])
def tissue(name,base,dark,light,mottle=6.,cell=0.,cellw=.06,cellcol=None,vein=None,veinscale=2.2,fat=None,fatscale=1.6,fatamt=.0,bump=.25,bumpscale=9.,rough=.38,cellbump=0.):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear()
    out=N.new('ShaderNodeOutputMaterial'); b=N.new('ShaderNodeBsdfPrincipled'); L.new(b.outputs[0],out.inputs[0])
    tc=N.new('ShaderNodeTexCoord'); P=tc.outputs['Object']
    def noise(sc,det=6,rough_=.6,dist=0.):
        n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=det; n.inputs['Roughness'].default_value=rough_; n.inputs['Distortion'].default_value=dist; L.new(P,n.inputs['Vector']); return n
    def ramp(src,stops):
        r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
        while len(e)>1: e.remove(e[-1])
        e[0].position=stops[0][0]; e[0].color=stops[0][1]
        for p,c in stops[1:]:
            x=e.new(p); x.color=c
        L.new(src,r.inputs[0]); return r
    def mix(fac,a,bcol,mode='MIX'):
        x=N.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type=mode
        if hasattr(fac,'links') or not isinstance(fac,(int,float)): L.new(fac,x.inputs[0])
        else: x.inputs[0].default_value=fac
        for i,c in ((6,a),(7,bcol)):
            if isinstance(c,tuple): x.inputs[i].default_value=c
            else: L.new(c,x.inputs[i])
        return x.outputs[2]
    W=(1,1,1,1); K=(0,0,0,1)
    n1=noise(mottle,8,.62,.4)
    col=ramp(n1.outputs[0],[(.28,lin(dark)),(.52,lin(base)),(.78,lin(light))]).outputs[0]
    hts=[]
    if cell:
        v=N.new('ShaderNodeTexVoronoi'); v.feature='DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value=cell
        wn=noise(cell*.9,3); mx=N.new('ShaderNodeMix'); mx.data_type='VECTOR'; mx.inputs[0].default_value=.12; L.new(P,mx.inputs[4]); L.new(wn.outputs[1],mx.inputs[5]); L.new(mx.outputs[1],v.inputs['Vector'])
        edge=ramp(v.outputs[0],[(0,W),(cellw,K)])
        if cellcol: col=mix(edge.outputs[0],col,lin(cellcol))
        if cellbump: hts.append((ramp(v.outputs[0],[(0,K),(cellw*2.6,W)]).outputs[0],cellbump))
    if vein:
        w1=N.new('ShaderNodeTexVoronoi'); w1.feature='DISTANCE_TO_EDGE'; w1.inputs['Scale'].default_value=veinscale
        wn=noise(veinscale*1.7,5); mx=N.new('ShaderNodeMix'); mx.data_type='VECTOR'; mx.inputs[0].default_value=.32; L.new(P,mx.inputs[4]); L.new(wn.outputs[1],mx.inputs[5]); L.new(mx.outputs[1],w1.inputs['Vector'])
        ve=ramp(w1.outputs[0],[(0,W),(.014,(.75,.75,.75,1)),(.035,K)])
        mk=ramp(noise(veinscale*.8,2).outputs[0],[(.42,K),(.58,W)])
        f=N.new('ShaderNodeMath'); f.operation='MULTIPLY'; L.new(ve.outputs[0],f.inputs[0]); L.new(mk.outputs[0],f.inputs[1])
        col=mix(f.outputs[0],col,lin(vein)); hts.append((f.outputs[0],.35))
    if fat:
        fm=ramp(noise(fatscale,5,.55,.6).outputs[0],[(.60-fatamt,K),(.66-fatamt,W)])
        fc=ramp(noise(14,4).outputs[0],[(.3,lin(fat)),(.8,tuple(min(1,x*1.25) for x in lin(fat)[:3])+(1,))])
        col=mix(fm.outputs[0],col,fc.outputs[0]); hts.append((fm.outputs[0],.6))
    L.new(col,b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough
    # bump
    h=noise(bumpscale,8,.6).outputs[0]
    bm=N.new('ShaderNodeBump'); bm.inputs['Strength'].default_value=bump; bm.inputs['Distance'].default_value=.05; L.new(h,bm.inputs['Height']); last=bm
    for (src,st) in hts:
        b2=N.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=min(1,st); b2.inputs['Distance'].default_value=.06; L.new(src,b2.inputs['Height']); L.new(last.outputs[0],b2.inputs['Normal']); last=b2
    L.new(last.outputs[0],b.inputs['Normal'])
    return m
def img(name,size,noncolor=False,col=(0,0,0,1)):
    i=bpy.data.images.new(name,size,size,alpha=False,float_buffer=False); i.generated_color=col
    if noncolor: i.colorspace_settings.name='Non-Color'
    return i
def target(mat,image):
    nt=mat.node_tree; n=nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name='BAKE'; n.image=image
    for x in nt.nodes: x.select=False
    n.select=True; nt.nodes.active=n
def px(i): a=np.empty(i.size[0]*i.size[1]*4,np.float32); i.pixels.foreach_get(a); return a.reshape(i.size[1],i.size[0],4)
def bake(low,high,mat,size,aodist,name,aotint=(.30,.10,.10),aopow=1.15,ext=.05):
    sc=bpy.context.scene
    act(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.004,area_weight=.6,correct_aspect=True,scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=.004,rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
    lm=bpy.data.materials.new('lowbake'); lm.use_nodes=True; low.data.materials.clear(); low.data.materials.append(lm)
    high.data.materials.clear(); high.data.materials.append(mat)
    for o in (low,high): act(o); bpy.ops.object.shade_smooth()
    sc.render.bake.margin=10; sc.world.light_settings.distance=aodist
    res={}
    def go(tp,sm,nc=False,**kw):
        i=img(name+tp,size,nc,(.5,.5,1,1) if tp=='NORMAL' else (0,0,0,1)); target(lm,i); sc.cycles.samples=sm
        bpy.ops.object.select_all(action='DESELECT'); high.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active=low
        bpy.ops.object.bake(type=tp,use_selected_to_active=True,cage_extrusion=ext,max_ray_distance=ext*2.5,margin=10,**kw); return i
    c=px(go('DIFFUSE',4,pass_filter={'COLOR'}))
    a=px(go('AO',48))[:,:,:1]
    nimg=go('NORMAL',6,True)
    ao=np.clip(a,0,1)**aopow; t=np.array(aotint,np.float32)[None,None,:]
    rgb=c[:,:,:3]*(t+(1-t)*ao)
    # px() on an 8bit sRGB image returns display-referred values already; multiply is done there on purpose (softer)
    o=np.ones((size,size,4),np.float32); o[:,:,:3]=np.clip(rgb,0,1)
    ci=img(name+'_col',size); ci.pixels.foreach_set(o.ravel()); ci.update()
    fm=bpy.data.materials.new(name+'_mat'); fm.use_nodes=True; nt=fm.node_tree; b=nt.nodes.get('Principled BSDF')
    t1=nt.nodes.new('ShaderNodeTexImage'); t1.image=ci; nt.links.new(t1.outputs[0],b.inputs['Base Color'])
    t2=nt.nodes.new('ShaderNodeTexImage'); t2.image=nimg; nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t2.outputs[0],nm.inputs['Color']); nt.links.new(nm.outputs[0],b.inputs['Normal'])
    b.inputs['Roughness'].default_value=.42; b.inputs['Metallic'].default_value=0
    for i,suffix in ((ci,'_col.png'),(nimg,'_nrm.png')): i.filepath_raw=OUT+name+suffix; i.file_format='PNG'; i.save()
    low.data.materials.clear(); low.data.materials.append(fm)
def export(o,name):
    act(o); bpy.ops.export_scene.gltf(filepath=OUT+name+'.glb',use_selection=True,export_format='GLB',export_image_format='AUTO',export_yup=True,export_tangents=False,export_apply=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT+name+'.blend',compress=True)
def dup(o):
    act(o); bpy.ops.object.duplicate(); return bpy.context.view_layer.objects.active

SPEC={
 'liver':dict(files=['VH_M_Liver'],vox=.012,tris=9000,size=1024,ao=.9,mat=dict(base='#7a2c1f',dark='#561a14',light='#94402c',mottle=9,cell=34,cellw=.10,cellcol='#8d4433',bump=.16,bumpscale=22,cellbump=.10,rough=.3)),
 'heart':dict(files=['VH_M_Heart'],drop='valve|papillary|septum',vox=.010,tris=11000,size=1024,ao=.7,mat=dict(base='#8f2a27',dark='#641716',light='#b04a3d',mottle=5,vein='#4d1220',veinscale=2.4,fat='#dcae62',fatscale=1.5,fatamt=.055,bump=.3,bumpscale=10,rough=.35)),
 'lungs':dict(files=['VH_M_Lung'],keep='bronchopulmonary|right_posterior_basal$|hilum',weld=.02,vox=.02,smooth=4,tris=14000,size=1024,ao=1.1,mat=dict(base='#d58d85',dark='#b0635f',light='#eab4aa',mottle=5,cell=11,cellw=.055,cellcol='#9c5a5c',bump=.22,bumpscale=26,cellbump=.32,rough=.45)),
 'airway':dict(files=['VH_M_Lung'],keep='VH_M_(trachea|tracheal_cartilage|carina|left_main_bronchus|right_main_bronchus|cricoid_cartilage|thyroid_cartilage)',vox=.012,tris=7000,size=512,ao=.5,mat=dict(base='#e6cdbb',dark='#cfa693',light='#f5e6d8',mottle=8,bump=.25,bumpscale=14,rough=.4)),
 'brain':dict(files=['Allen_M_Brain'],vox=.0085,smooth=3,tris=24000,size=2048,ao=.22,aopow=1.5,mat=dict(base='#dcae9f',dark='#c48f83',light='#efd0c2',mottle=7,vein='#8e2f38',veinscale=3.2,bump=.18,bumpscale=20,rough=.36)),
 'kidneys':dict(files=['VH_M_Kidney_L','VH_M_Kidney_R'],keep='capsule|hilum|outer_cortex',vox=.009,tris=8000,size=1024,ao=.6,mat=dict(base='#83332a',dark='#5f1f1c',light='#9d4c3c',mottle=7,cell=26,cellw=.09,cellcol='#6a2524',bump=.16,bumpscale=20,cellbump=.08,rough=.3)),
 'pancreas':dict(files=['VH_M_Pancreas'],vox=.0055,smooth=9,tris=7000,size=1024,ao=.4,aopow=1.3,mat=dict(base='#dba878',dark='#cf9566',light='#e9bf92',mottle=5,cell=12,cellw=.16,cellcol='#c08358',bump=.10,bumpscale=26,cellbump=.85,rough=.4)),
 'spleen':dict(files=['VH_M_Spleen'],vox=.008,tris=5000,size=512,ao=.6,mat=dict(base='#5e2036',dark='#431425',light='#7c3448',mottle=9,cell=28,cellw=.09,cellcol='#4b1a2c',bump=.18,bumpscale=20,cellbump=.08,rough=.3)),
 'smallbowel':dict(files=['VH_M_Small_Intestine'],vox=.008,tris=15000,size=1024,ao=.55,mat=dict(base='#dd9688',dark='#c1706a',light='#f0bcab',mottle=5,vein='#a53a44',veinscale=5.5,bump=.28,bumpscale=9,rough=.33)),
 'colon':dict(files=['SBU_M_Intestine_Large'],vox=.009,tris=12000,size=1024,ao=.6,mat=dict(base='#c98f78',dark='#a96a5a',light='#e2b59b',mottle=5,vein='#933a40',veinscale=4.5,fat='#e2b766',fatscale=2.1,fatamt=.0,bump=.25,bumpscale=9,rough=.35)),
 'bladder':dict(files=['VH_M_Urinary_Bladder','VH_M_Ureter_L','VH_M_Ureter_R'],vox=.006,tris=5000,size=512,ao=.4,mat=dict(base='#e0b79a',dark='#c4937c',light='#f1d5bd',mottle=7,vein='#a85650',veinscale=6,bump=.2,bumpscale=14,rough=.38)),
 'bone':dict(files=['VH_M_Knee_L'],keep='femur_L$|patella_L|tibia|fibula|meniscus',drop='condyl|fossa|cartilage|enthe|point',weld=.01,vox=.018,tris=14000,size=1024,ao=.8,mat=dict(base='#e6d8bb',dark='#cbb68f',light='#f4ebd6',mottle=6,bump=.25,bumpscale=18,rough=.55)),
}
def do(name):
    t=time.time(); sp=SPEC[name]; reset()
    o=join(load(sp['files'],sp.get('keep'),sp.get('drop')),name)
    if sp.get('weld'):
        act(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=sp['weld']); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.fill_holes(sides=0); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    voxel(o,sp['vox'],sp.get('smooth',5)); o=keep_big(o,.015)
    high=dup(o); high.name='high'; low=o; decimate(low,sp['tris'])
    mat=tissue('t_'+name,**sp['mat'])
    bake(low,high,mat,sp['size'],sp['ao'],name,aopow=sp.get('aopow',1.15),ext=max(.03,sp['vox']*3))
    low.name=name; bpy.data.objects.remove(high); export(low,name)
    low.data.calc_loop_triangles(); print('DONE',name,'tris',len(low.data.loop_triangles),'%.0fs'%(time.time()-t),flush=True)
if __name__=='__main__':
    for n in (sys.argv[1:] or list(SPEC)): do(n)
