"""pictures.py <folder> : draws cover pictures with the app's own 3D scenes, one for each line on standard input:
name | course colour | width | height | scene | argument | view | seconds to run | a line of script for the camera (S is the stage)
Run it from the main folder while `node tools/serve.mjs 8090` is running (another port: PORT=8095 python3 ...), for example:
echo "liver|amber|600|600|organ|liver|inside|3|" | python3 studio/pictures.py assets/img"""
import sys, cv2, numpy as np, subprocess, os
from playwright.sync_api import sync_playwright
PORT=os.environ.get('PORT','8090'); CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
HTML='''<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="css/app.css"><style>body{margin:0}#h{position:relative;overflow:hidden}.labels,.leaders,.busy{display:none!important}</style><div id="h"></div><script type="module">
import { boot } from './js/lib/content.js'; import { Stage } from './js/three/engine.js'; await boot(); window.ready=1;
window.cover=async(c,w,h,scene,arg,cue,secs,js)=>{const H=document.getElementById('h');H.dataset.c=c;H.style.width=w+'px';H.style.height=h+'px';window.S?.release();const S=window.S=new Stage(H);S.paused=true;const a=await S.show(scene,arg||undefined);if(!a)return 'FAIL';if(cue)S.cue(cue);await new Promise(r=>setTimeout(r,900));const r=S.r.render;S.r.render=()=>{};for(let t=0;t<secs;t+=.05)S.step(.05);if(js){new Function('S','a',js)(S,a);for(let t=0;t<2;t+=.05)S.step(.05);}S.r.render=r;S.step(.016);return 'ok'};</script>'''
open('_cover.html','w').write(HTML); jobs=[l.split('|') for l in sys.stdin.read().strip().split('\n')]; out=sys.argv[1]
try:
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking','--disable-component-update','--disable-sync']); pg=b.new_page(viewport={'width':1200,'height':1100},device_scale_factor=2); pg.on('pageerror',lambda e:print('ERR',str(e)[:300])); pg.goto(f'http://localhost:{PORT}/_cover.html'); pg.wait_for_function('window.ready===1')
        for j in jobs:
            n,c,w,h,sc,arg,cue,secs,js=(j+['']*9)[:9]; r=pg.evaluate('a=>cover(...a)',[c,int(w),int(h),sc,arg,cue,float(secs or 3),js]); im=cv2.imdecode(np.frombuffer(pg.locator('#h').screenshot(type='png'),np.uint8),1); im=cv2.resize(im,(int(w),int(h)),interpolation=cv2.INTER_AREA); cv2.imwrite(f'{out}/{n}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,80]); print(n,r,os.path.getsize(f'{out}/{n}.webp')//1024,'KB')
        b.close()
finally: os.remove('_cover.html')
