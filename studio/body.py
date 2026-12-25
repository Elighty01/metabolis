import sys; sys.path.insert(0,'studio')
import bpy, bmesh, math, re, numpy as np
from mathutils import Vector
from organs import RAW,S,reset,load,act,decimate,lin
import os
OUT='studio/out/'
reset(); parts=[]
def flat(o,h,rough=.4):
    m=bpy.data.materials.new(o.name+'_m'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=lin(h); b.inputs['Roughness'].default_value=rough; o.data.materials.clear(); o.data.materials.append(m)
from organs import join
# vessels
obs=load(['VH_M_Blood_Vasculature']); art=[o for o in obs if re.search('arter|aort|trunk|carotid|iliac_a',o.name,re.I)]; vein=[o for o in obs if o not in art]
print('art',len(art),'vein',len(vein))
A=join(art,'arteries'); decimate(A,8500); flat(A,'#c22a34',.35); V=join(vein,'veins'); decimate(V,6500); flat(V,'#3b5aa8',.35)
# skin
k=join(load(['VH_M_Skin']),'skin')
bm=bmesh.new(); bm.from_mesh(k.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,.02),plane_no=(0,0,-1),clear_outer=True); bm.to_mesh(k.data); bm.free()
act(k); m=k.modifiers.new('s','SMOOTH'); m.iterations=3; bpy.ops.object.modifier_apply(modifier='s')
# extra smoothing low on the trunk so that the figure stays a neutral anatomical shell
vg=k.vertex_groups.new(name='low'); 
for v in k.data.vertices:
    x,y,z=v.co; w=max(0,min(1,(.75-z)/.55))*max(0,min(1,(1.3-abs(x))/.4)); 
    if w>0: vg.add([v.index],w,'REPLACE')
m=k.modifiers.new('l','SMOOTH'); m.vertex_group='low'; m.iterations=220; m.factor=.9; bpy.ops.object.modifier_apply(modifier='l')
decimate(k,9000); flat(k,'#e8b9a0'); bpy.ops.object.shade_smooth()
for o in (A,V): act(o); bpy.ops.object.shade_smooth()
for n in ('liver','heart','lungs','airway','brain','kidneys','pancreas','spleen','smallbowel','colon','bladder'):
    b=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=OUT+f'organs/{n}.glb'); o=[x for x in set(bpy.data.objects)-b if x.type=='MESH'][0]; o.name=n; o.data.name=n
    t=dict(brain=13000,bone=7000,smallbowel=9500,colon=8000,lungs=9000,heart=8000,liver=6500,kidneys=5000,pancreas=4500,spleen=2600,bladder=2600).get(n)
    if t: decimate(o,t)
    if n=='airway':
        o.data.uv_layers.remove(o.data.uv_layers[0]) if o.data.uv_layers else None; flat(o,'#ead2c0',.4)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT+'body_raw.glb',export_format='GLB',export_yup=True,export_apply=True,export_image_format='AUTO')
bpy.ops.wm.save_as_mainfile(filepath=OUT+'body.blend',compress=True)
for o in bpy.data.objects:
    if o.type=='MESH': o.data.calc_loop_triangles(); print('BODY',o.name,len(o.data.loop_triangles))
