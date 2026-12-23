# The whole tablet on a real one: python3 far.py 777|737|dc6 <folder for pictures>. Drives an iPad page and checks what happens in the cockpit
import sys,os,subprocess,json,time,re,shutil,urllib.request
F=sys.argv[1]; O=sys.argv[2]+'/'; os.makedirs(O,exist_ok=True); sys.argv=[sys.argv[0]]+([F] if F!='dc6' else [])
A='/tmp/far_app_'+F; SD='/tmp/far_sd_'+F; shutil.rmtree(A,ignore_errors=True); shutil.rmtree(SD,ignore_errors=True); M=A+'/Microsoft Flight Simulator 2024'; os.makedirs(M); COM=A+'/Files/Community'; os.makedirs(COM)
for f in os.listdir('/home/claude/pmdg/PMDG'): os.symlink('/home/claude/pmdg/PMDG/'+f,COM+'/'+f)
if F=='dc6':
    for f in os.listdir('/tmp/ms/Files/Community'):
        if 'dc6' in f and not f.startswith('skyslate'): shutil.copytree('/tmp/ms/Files/Community/'+f,COM+'/'+f)
open(M+'/UserCfg.opt','w').write('InstalledPackagesPath "%s/Files"\n'%A); open(M+'/exe.xml','w').write('<SimBase.Document></SimBase.Document>')
env=dict(os.environ,SKYSLATE_DATA=SD,SKYSLATE_PRINT='1',SKYSLATE_TABLETS='/tmp/gh',APPDATA=A,LOCALAPPDATA='/none',SKYSLATE_LAN='127.0.0.1'); P=subprocess.Popen(['/tmp/ssm'],env=env,stdout=subprocess.PIPE,text=True); base,t=P.stdout.readline().strip().split('/?t=')
api=lambda a,**q: json.load(urllib.request.urlopen(urllib.request.Request(base+'/api/'+a,json.dumps(q).encode(),{'X-SkySlate':t})))
n=[0,0]
def ok(x,c,m=''): n[0]+=bool(c);n[1]+=1;print('PASS' if c else 'FAIL',x,'' if c else m,flush=True)
r=api('install',family=F); ok('installed',r['ok'],r); r=api('setreal',on='1'); ok('switched on',r['ok'],r); u=api('state')['data']['real']['url']
js=[os.path.join(d,f) for d,_,fs in os.walk(COM+'/skyslate-'+F) for f in fs if f==('dc6.js' if F=='dc6' else 'skyslate.js')][0]; L=re.search(rb'window\.SKYSLATE_LINK=\{.*?\};',open(js,'rb').read()).group(0).decode()
from playwright.sync_api import sync_playwright
ARGS=['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights']
def pic(a,b,name):
    from PIL import Image,ImageChops; import io
    x,y=[Image.open(io.BytesIO(q)).convert('RGB').resize((720,540)) for q in(a,b)]; d=ImageChops.difference(x,y).convert('L').point(lambda v:255 if v>40 else 0); s=sum(1 for v in d.tobytes() if v)/(720*540); Image.open(io.BytesIO(b)).save(O+F+'_'+name+'.png'); Image.open(io.BytesIO(a)).save(O+F+'_'+name+'_cockpit.png'); return s
import threading
def keepalive():
    while P.poll() is None:
        try: api('state')
        except Exception: pass
        time.sleep(20)
threading.Thread(target=keepalive,daemon=True).start() # as the open window of the app does
class Fake: pass
try:
    with sync_playwright() as p:
        real=p.chromium.launch; Q=Fake(); Q.chromium=Fake(); Q.chromium.launch=lambda **k:real(args=ARGS)
        if F=='dc6': import dc6; dc6.D=os.path.dirname(js); b,ck,er=dc6.boot(Q); W,H=2048,1502; ck.route(re.compile('^http://127'),lambda r:r.continue_())
        else: import run; from run import T; o=run.route; run.route=lambda r:r.continue_() if '127.0.0.1' in r.request.url else o(r); b,ck=run.boot(Q); W,H=1440,1080
        J=ck.evaluate; J(L+'0'); ck.wait_for_timeout(6000); cx=b.new_context(viewport=dict(width=1180,height=820),has_touch=True,device_scale_factor=1); ip=cx.new_page(); pe=[]; (cx.route(re.compile('gibs.earthdata|maps.pmdg'),lambda r:r.fulfill(body=run.TR if 'gibs' in r.request.url else run.TL,content_type='image/jpeg')) if F!='dc6' else None); ip.on('pageerror',lambda e:pe.append(str(e))); ip.on('console',lambda m:pe.append(m.text+' '+str(m.location.get('url'))[-90:]) if m.type=='error' else None)
        w=lambda ms:(ck.wait_for_timeout(ms//2),ip.wait_for_timeout(ms//2)); ip.goto(u); w(11000)
        far=lambda s,**k:ip.locator('#far '+s,**k); see=lambda t:t in ip.inner_text('#far')
        def shots(name,most=.03):
            w(900); a=ck.screenshot(); r=ip.evaluate("(()=>{const r=document.getElementById('far').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()"); s=pic(a,ip.screenshot(clip=r),name); ok('looks the same: '+name,s<most,'%.3f'%s)
        def drag(x0,y0,x1,y1,steps=12,hold=0):
            c=cx.new_cdp_session(ip); T_=lambda t,q:c.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':q}); T_('touchStart',[{'x':x0,'y':y0}]); ip.wait_for_timeout(hold)
            for i in range(1,steps+1): T_('touchMove',[{'x':x0+(x1-x0)*i/steps,'y':y0+(y1-y0)*i/steps}]); ip.wait_for_timeout(16)
            T_('touchEnd',[]); c.detach(); w(700)
        def tapT(t,exact=True): far('').page.get_by_text(t,exact=exact).last.tap(); w(900)
        def soak(go,rounds=30):
            cs=[(k,q.context.new_cdp_session(q)) for k,q in(('cockpit',ck),('iPad',ip))]; [c.send('Performance.enable') or c.send('HeapProfiler.enable') for _,c in cs]; res=[]
            for i in range(rounds+1):
                for g in go: J(g+';0'); w(260)
                if i%10==0:
                    row=[]
                    for k,c in cs: [c.send('HeapProfiler.collectGarbage') for _ in range(3)]; m={x['name']:x['value'] for x in c.send('Performance.getMetrics')['metrics']}; row+=[m['JSHeapUsedSize']/1048576,m['Nodes'],m['JSEventListeners']]
                    res.append(row); print('after',i,'rounds: cockpit %.1f MB, %d elements, %d listeners. iPad %.1f MB, %d elements, %d listeners'%tuple(row),flush=True)
            a,z=res[1],res[-1]; ok('no memory leak while the real tablet is on',z[0]-a[0]<1.2 and z[3]-a[3]<1.2 and z[4]-a[4]<400 and z[5]<=a[5]+5 and z[2]<=a[2]+30,res)
        exec(open(os.path.dirname(os.path.abspath(__file__))+'/far_'+('dc6' if F=='dc6' else 'jet')+'.py').read())
        pe=[e for e in pe if not re.search('favicon|_icon|_outline|Assets|ERR_TUNNEL|maps.pmdg',e)]; ok('no errors on the iPad page',not pe,pe[:5]); b.close()
finally: P.kill()
print(*n)
