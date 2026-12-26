"""sprites.py [names...] : photographs the 3D models on a clear background -> assets/sprites/*.webp and content/sprites.json. Run it from the main folder while `node tools/serve.mjs 8090` is running (another port: PORT=8095 python3 ...). The list is sprites.txt: name | words for blind readers | scene | argument | view | own camera | what a tap opens. Names starting with m- are molecules."""
import sys, json, os, cv2, numpy as np, re, glob
from playwright.sync_api import sync_playwright
PORT=os.environ.get('PORT','8090'); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
R='./'; os.makedirs(R+'assets/sprites',exist_ok=True); J=[]
for l in open('studio/sprites.txt'):
    if l.strip(): a=(l.rstrip('\n').split('|')+['']*7)[:7]; J.append(a)
want=sys.argv[1:]; idx={}
for n,alt,sc,arg,cue,view,op in J:
    if not op: op=f'{sc}{":"+arg if arg else ""}{"#"+cue if cue and cue not in("whole","overview") else ""}'
    idx[n]=[alt,'' if sc=='prop' else op]
json.dump(idx,open(R+'content/sprites.json','w'),ensure_ascii=False,separators=(',',':'))
jobs=[j for j in J if (j[0] in want if want else not os.path.exists(f'{R}assets/sprites/{j[0]}.webp'))]
mols=set(w[2:] for w in want if w.startswith('m-'))
if not want:
    M={m['id'] for m in json.load(open(R+'assets/data/molecules.json'))}; used=set()
    for f in glob.glob(R+'content/*/*.md'):
        for b in re.findall(r'^%% figure.*?^%% end',open(f).read(),re.S|re.M): used|={p for q in re.findall(r'@([\w+-]+)',b) for p in q.split('+')}
    mols={u for u in used if u in M and u not in idx and not os.path.exists(f'{R}assets/sprites/m-{u}.webp')}; bad=[u for u in used if u not in M and u not in idx]; 
    if bad: print('UNKNOWN PICTURES',bad)
jobs+=[['m-'+m,'','mols',m,'','',''] for m in sorted(mols)]
HTML='''<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="css/app.css"><style>body{margin:0;background:none}#h{position:relative;overflow:hidden;width:240px;height:240px;background:none!important}.labels,.leaders,.busy{display:none!important}</style><div id="h"></div><script type="module">
import { boot } from './js/lib/content.js'; import { Stage, T } from './js/three/engine.js'; await boot(); const H=document.getElementById('h'); const S=window.S=new Stage(H); S.paused=true; S.resize=()=>{S.w=S.hh=240;S.cx=.5;S.r.setPixelRatio(2.5);S.r.setSize(240,240,false);S.cam.aspect=1;S.cam.clearViewOffset();S.cam.updateProjectionMatrix()}; S.resize(); window.ready=1; let last='';
window.shot=async(scene,arg,cue,view)=>{S.id='';const a=await S.show(scene,arg||undefined);if(!a)return null;if(scene==='mols'){S.clearLabels()}if(cue)S.cue(cue);await new Promise(r=>setTimeout(r,(scene==='atlas'||scene==='bone'||scene==='hero')?1500:120));const rr=S.r.render;S.r.render=()=>{};for(let t=0;t<3.2;t+=.05)S.step(.05);if(view){const v=JSON.parse(view),b={...S.lastView};if(v.r)delete b.box;if(v.k){if(b.box)b.box=b.box.map(x=>x*v.k);else b.r*=v.k}delete v.k;S.view({...b,...v},0);S.step(.02)}else if(S.lastView){const v={...S.lastView};if(v.box)v.box=v.box.map(x=>x*.96);else v.r*=.9;S.view(v,0);S.step(.02)}S.r.render=rr;const out=[];for(const c of ['#000000','#ffffff']){S.scene.background=new T.Color(c);S.r.render(S.scene,S.cam);out.push(S.r.domElement.toDataURL('image/png'))}return out};</script>'''
open(R+'_spr.html','w').write(HTML); import base64
try:
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking','--disable-component-update','--disable-sync']); pg=b.new_page(viewport={'width':400,'height':400}); pg.on('pageerror',lambda e:print('ERR',str(e)[:300])); pg.goto(f'http://localhost:{PORT}/_spr.html'); pg.wait_for_function('window.ready===1')
        for n,alt,sc,arg,cue,view,op in jobs:
            r=pg.evaluate('a=>shot(...a)',[sc,arg,cue,view]); 
            if not r: print('FAIL',n); continue
            K,W=[cv2.imdecode(np.frombuffer(base64.b64decode(x.split(',')[1]),np.uint8),1).astype(np.float32) for x in r]; al=np.clip(1-(W-K).max(2)/255,0,1); al[al<.02]=0; c=np.where(al[...,None]>0,K/np.maximum(al[...,None],.02),0); im=np.dstack([np.clip(c,0,255)*al[...,None],al*255]); im=cv2.resize(im,(240,240),interpolation=cv2.INTER_AREA); a=im[...,3:]/255; im[...,:3]=np.where(a>0,im[...,:3]/np.maximum(a,.004),0); cv2.imwrite(f'{R}assets/sprites/{n}.webp',np.clip(im,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,78])
        b.close()
finally: os.remove(R+'_spr.html')
F=glob.glob(R+'assets/sprites/*.webp'); print(len(jobs),'drawn,',len(F),'in all,',sum(map(os.path.getsize,F))//1024,'KB')
