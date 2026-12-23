# The real tablet from end to end: python3 real.py [folder for pictures]. Needs the app (/tmp/ssm), packed tablets (/tmp/gh) and a made-up MSFS folder (/tmp/ms/Files)
import subprocess,os,sys,json,time,urllib.request,re,shutil,socket
import cv2
from playwright.sync_api import sync_playwright
O=(sys.argv[1] if len(sys.argv)>1 else '/tmp/real')+'/'; os.makedirs(O,exist_ok=True); A='/tmp/real_app'; shutil.rmtree(A,ignore_errors=True); shutil.rmtree('/tmp/real_sd',ignore_errors=True)
M=A+'/Microsoft Flight Simulator 2024'; os.makedirs(M); open(M+'/UserCfg.opt','w').write('InstalledPackagesPath "/tmp/ms/Files"\n')
X='<?xml version="1.0" encoding="Windows-1252"?>\r\n<SimBase.Document Type="Launch" version="1,0">\r\n  <Descr>Launch</Descr>\r\n  <Launch.Addon>\r\n    <Name>Fenix</Name>\r\n    <Path>C:\\f.exe</Path>\r\n  </Launch.Addon>\r\n</SimBase.Document>\r\n'; open(M+'/exe.xml','w',newline='').write(X); xml=lambda:open(M+'/exe.xml',newline='').read()
env=dict(os.environ,SKYSLATE_DATA='/tmp/real_sd',SKYSLATE_PRINT='1',SKYSLATE_TABLETS='/tmp/gh',APPDATA=A,LOCALAPPDATA='/none',SKYSLATE_LAN='127.0.0.1'); n=[0,0]
def ok(x,c,m=''): n[0]+=bool(c);n[1]+=1;print('PASS' if c else 'FAIL',x,m if not c else '')
def port(p,h='127.0.0.1'):
    s=socket.socket(); s.settimeout(.5); r=s.connect_ex((h,p))==0; s.close(); return r
def app():
    global P,base,t; P=subprocess.Popen(['/tmp/ssm'],env=env,stdout=subprocess.PIPE,text=True); url=P.stdout.readline().strip(); base,t=url.split('/?t='); return url
def api(a,**q): return json.load(urllib.request.urlopen(urllib.request.Request(base+'/api/'+a,json.dumps(q).encode(),{'X-SkySlate':t})))
C='/tmp/ms/Files/Community/'; H=None; url=app()
try:
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights']); # the sim's own browser has no such prompts
        pg=b.new_page(viewport=dict(width=1400,height=900),device_scale_factor=2); er=[]; pg.on('pageerror',lambda e:er.append(str(e))); pg.goto(url); pg.wait_for_timeout(800)
        for f in('777','dc6'): api('uninstall',family=f); r=api('install',family=f); ok(f+' installed',r['ok'],r)
        js=C+'skyslate-777/html_ui/Pages/VCockpit/Instruments/SkySlate777/skyslate.js'; dc=[os.path.join(d,f) for d,_,fs in os.walk(C) for f in fs if f=='dc6.js'][0]
        ok('off: no link in the tablets, no open ports',b'SKYSLATE_LINK=' not in open(js,'rb').read() and b'SKYSLATE_LINK={"' not in open(dc,'rb').read() and not port(47831) and not port(47840)); ok('off: start list untouched',xml()==X)
        pg.locator('#nav').get_by_text('Settings').click(); pg.wait_for_timeout(300); pg.locator('[data-a=real]').click(); pg.wait_for_timeout(4000); pg.locator('#real').scroll_into_view_if_needed(); pg.screenshot(path=O+'settings.png')
        ok('start list: ours added, Fenix kept','--wait' in xml() and xml().replace(re.search(r'  <Launch.Addon>\r\n    <Name>SkySlate EFB.*?</Launch.Addon>\r\n',xml(),re.S).group(0),'')==X); ok('copy of the list kept',os.path.exists(M+'/exe.xml.before SkySlate'))
        ok('link in the 777 and DC-6',b'SKYSLATE_LINK={"' in open(js,'rb').read() and b'SKYSLATE_LINK={"' in open(dc,'rb').read()); st=api('state')['data']; ok('tablets still in order',all(f['status'] in('ok','none','new') and not f['apply'] for f in st['families']),st['families'])
        pg.locator('#qr').screenshot(path=O+'qr.png'); im=cv2.imread(O+'qr.png'); q,_,_=cv2.QRCodeDetector().detectAndDecode(cv2.resize(im,None,fx=2,fy=2)); u=st['real']['url']; ok('QR code opens the right address',q==u,(q,u)); print(re.sub(r'[0-9a-f]{32}','(key)',u)); ok('nothing open but ours',port(47831) and port(47840,u.split('/')[2].split(':')[0]))
        P.kill(); P.wait(); time.sleep(.5); ok('app closed: all closed',not port(47831) and not port(47840))
        # MSFS starts the helper
        env['SKYSLATE_RUNNING']='1'; H=subprocess.Popen(['/tmp/ssm','--wait'],env=env); time.sleep(1.5); ok('helper waits, home network closed',port(47831) and not port(47840)); rss=int(re.search(r'VmRSS:\s+(\d+)',open(f'/proc/{H.pid}/status').read()).group(1)); print('helper memory',rss//1024,'MB')
        c0=sum(map(int,open(f'/proc/{H.pid}/stat').read().split()[13:15])); time.sleep(10); print('helper processor time in 10 s:',(sum(map(int,open(f'/proc/{H.pid}/stat').read().split()[13:15]))-c0)*10,'ms')
        L=json.loads(re.search(rb'SKYSLATE_LINK=(\{.*?\});',open(js,'rb').read()).group(1)); json.dump(L,open(O+'link.json','w')); link=open(os.path.dirname(os.path.realpath(__file__))+'/../link/link.js' if os.path.exists(os.path.dirname(os.path.realpath(__file__))+'/../link/link.js') else '/home/claude/repo-skyslate/link/link.js').read()
        def cockpit(path='/cockpit',**q): return json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:47831'+path,json.dumps(dict(q,key=L['key'],family='777',boot='t')).encode())))
        ok('nobody looks yet',cockpit()['watching'] is False); time.sleep(.3); ok('aircraft loaded: page opens',port(47840)); tb=b.new_page(viewport=dict(width=1180,height=820)); te=[]; tb.on('pageerror',lambda e:te.append(str(e))); tb.goto(u); tb.wait_for_timeout(900); ok('waits for the cockpit','Getting the tablet' in tb.inner_text('body') or 'connected' in tb.inner_text('body')); ok('cockpit hears that someone looks',cockpit()['watching'])
        cockpit('/push',full=True,meta=dict(v=2,w=1440,h=1080,pen=False,css=[]),parts=[['0',1,'<div id="FullScreen">',1],['0.0',2,'<button data-act="x" style="width:400px;height:200px">Hello</button>',0]],pics={},scroll=[]); tb.wait_for_timeout(700); ok('screen arrives','Hello' in tb.inner_text('#far')); r=tb.locator('#far button').bounding_box(); tb.mouse.click(r['x']+50,r['y']+50); ev=cockpit('/wait')['events']; ok('touch arrives',ev[0][0]=='down' and ev[0][1]=='0.0' and ev[-1][0]=='up' or len(ev)==1,ev)
        # the app opened meanwhile sees the same
        del env['SKYSLATE_RUNNING']; url=app(); pg.goto(url); pg.wait_for_timeout(800); pg.locator('#nav').get_by_text('Settings').click(); pg.wait_for_timeout(3500); pg.locator('#real').scroll_into_view_if_needed(); cockpit(); s=api('real')['data']; ok('app shows all four connections',s['cockpit'] and s['tablet'] and s['both'] and s['listed'],s); pg.screenshot(path=O+'connected.png'); P.kill(); P.wait()
        cockpit(); print('aircraft gone'); time.sleep(50); ok('stays a little while',port(47840)); tb.wait_for_timeout(18000); ok('then closes by itself',not port(47840) and port(47831)); tb.wait_for_timeout(8000); ok('page says so','not answering' in tb.inner_text('body')); tb.screenshot(path=O+'away.png')
        H.kill(); H.wait(); url=app(); r=api('setreal',on='0'); ok('off again: start list exactly as before',r['ok'] and xml()==X); ok('off again: links gone',b'SKYSLATE_LINK={"' not in open(js,'rb').read() and b'SKYSLATE_LINK={"' not in open(dc,'rb').read()); time.sleep(.3); ok('off again: closed to the network',not port(47840)); ok('no page errors',not er and not te,(er,te)); b.close()
finally:
    P.kill(); H and H.kill()
print(*n)
