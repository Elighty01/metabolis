# shared render stage for previews and cover art
import bpy, math
from mathutils import Vector
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple([x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1])
def new(w=900,h=600,samples=48,bg='#0a4a49',bg2='#04282b',bgstr=1.0,film=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=samples
    sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.03
    sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'
    sc.cycles.max_bounces=6; sc.cycles.diffuse_bounces=3; sc.cycles.glossy_bounces=3; sc.cycles.transmission_bounces=6; sc.cycles.volume_bounces=0
    sc.cycles.caustics_reflective=False; sc.cycles.caustics_refractive=False
    sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.film_transparent=film
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
    W=bpy.data.worlds.new('W'); sc.world=W; W.use_nodes=True; nt=W.node_tree; N=nt.nodes; L=nt.links; N.clear()
    out=N.new('ShaderNodeOutputWorld'); mixs=N.new('ShaderNodeMixShader'); lp=N.new('ShaderNodeLightPath')
    amb=N.new('ShaderNodeBackground'); amb.inputs[0].default_value=lin('#9fc7c4'); amb.inputs[1].default_value=.28*bgstr
    cam=N.new('ShaderNodeBackground'); cam.inputs[1].default_value=1.
    tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Location'].default_value=(-.5,-.5,0); gr=N.new('ShaderNodeTexGradient'); gr.gradient_type='SPHERICAL'; mp.inputs['Scale'].default_value=(1.25,1.25,1)
    mp.vector_type='POINT'; mp.inputs['Location'].default_value=(-.62,-.68,0)
    rp=N.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color=lin(bg2); rp.color_ramp.elements[1].color=lin(bg); rp.color_ramp.interpolation='EASE'
    L.new(tc.outputs['Window'],mp.inputs[0]); L.new(mp.outputs[0],gr.inputs[0]); L.new(gr.outputs[0],rp.inputs[0]); L.new(rp.outputs[0],cam.inputs[0])
    L.new(lp.outputs['Is Camera Ray'],mixs.inputs[0]); L.new(amb.outputs[0],mixs.inputs[1]); L.new(cam.outputs[0],mixs.inputs[2]); L.new(mixs.outputs[0],out.inputs[0])
    return sc
def area(loc,target,size,power,col='#ffffff'):
    l=bpy.data.lights.new('a','AREA'); l.energy=power; l.color=lin(col)[:3]; l.shape='DISK'; l.size=size
    o=bpy.data.objects.new('a',l); bpy.context.scene.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def lights(t=(0,0,0),r=3.,p=1.,rim='#ffd9e2',key='#fff4ea',fill='#8fd6d2'):
    t=Vector(t); k=r*r
    area(t+Vector((-r*1.2,-r*1.5,r*1.7)),t,r*1.1,70*k*p,key)
    area(t+Vector((r*1.7,-r*.6,r*.3)),t,r*1.5,18*k*p,fill)
    area(t+Vector((r*.7,r*1.7,r*1.1)),t,r*.9,95*k*p,rim)
    area(t+Vector((-r*1.5,r*1.2,-r*.4)),t,r*1.2,25*k*p,'#7fc9ff')
def camera(loc,target,lens=60,fstop=None,focus=None):
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); bpy.context.scene.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.camera=o
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=(Vector(focus or target)-Vector(loc)).length
    return o
def wet(o,sss=.12,radius=(1.,.25,.12),scale=.06,rough=.32,coat=.5,coatr=.12):
    for m in o.data.materials:
        b=m.node_tree.nodes.get('Principled BSDF')
        if not b: continue
        b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=radius; b.inputs['Subsurface Scale'].default_value=scale
        b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=coatr
def organ(name,**k):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'studio/out/organs/{name}.glb')
    o=[x for x in set(bpy.data.objects)-before if x.type=='MESH'][0]; o.name=name; wet(o,**k); return o
def center(o):
    cs=[o.matrix_world@Vector(c) for c in o.bound_box]; mn=Vector([min(c[i] for c in cs) for i in range(3)]); mx=Vector([max(c[i] for c in cs) for i in range(3)])
    return (mn+mx)/2,(mx-mn)
def render(path,q=88):
    sc=bpy.context.scene; sc.render.image_settings.file_format='PNG' if path.endswith('png') else 'JPEG'; sc.render.image_settings.quality=q; sc.render.filepath=path; bpy.ops.render.render(write_still=True)
