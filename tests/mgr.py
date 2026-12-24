import shutil,subprocess,os,json,urllib.request,io,re,hashlib,time
from PIL import Image
from playwright.sync_api import sync_playwright
from ui import *
env=dict(os.environ,SKYSLATE_DATA='/tmp/sd',SKYSLATE_PRINT='1',SKYSLATE_BROWSE='/tmp/ms/Files/Community',SKYSLATE_TABLETS='/tmp/gh',APPDATA='/none',LOCALAPPDATA='/none')
P=subprocess.Popen(['/tmp/ssm'],env=env,stdout=subprocess.PIPE,text=True); url=P.stdout.readline().strip(); base,t=url.split('/?t=')
def api(a,**q):
    r=urllib.request.Request(base+'/api/'+a,json.dumps(q).encode(),{'X-SkySlate':t}); return json.load(urllib.request.urlopen(r))
n=[0,0]
def ok(x,c): n[0]+=bool(c);n[1]+=1;print('PASS' if c else 'FAIL',x)
C='/tmp/ms/Files/Community/'
for x in os.listdir(C):
    if x.startswith('skyslate-'): os.remove(C+x) if os.path.islink(C+x) else shutil.rmtree(C+x)
try:
    with sync_playwright() as p:
        b=p.chromium.launch(); pg=b.new_page(viewport=dict(width=1180,height=820),color_scheme='dark'); er=[]; pg.on('pageerror',lambda e:er.append(str(e))); pg.on('console',lambda m:er.append(m.text) if m.type=='error' else None)
        pg.goto(url); pg.wait_for_timeout(700); pg.screenshot(path='m0.png')
        ok('first launch asks',pg.locator('#hello').is_visible() and pg.locator('[data-a=wgo]').is_disabled()); pg.keyboard.press('Escape'); ok('and stays until it is answered',pg.locator('#hello').is_visible()); pg.locator('[data-a=wms]').click(); pg.wait_for_timeout(900); pg.locator('#ws').fill(' Cap"tain é '); pg.locator('[data-a=wwt][data-v=lb]').click(); ok('name stays while choosing',pg.locator('#ws').input_value()==' Cap"tain é '); pg.screenshot(path='m0b.png'); pg.locator('[data-a=wgo]').click(); pg.wait_for_timeout(1500); st=api('state')['data']; ok('answers kept',st['simbrief']=='Cap"tain é' and st['weight']=='lb' and st['welcomed'] and not pg.locator('#hello').count()); pg.reload(); pg.wait_for_timeout(1200); ok('asked only once',not pg.locator('#hello').count()); pg.screenshot(path='m1.png'); ok('8 airliners and 2 DC-6 found',sum(len(f['variants']) for f in api('state')['data']['families'])==10)
        big(pg,'777'); pg.wait_for_timeout(2500); pg.screenshot(path='m2.png'); ok('777 installed',os.path.exists(C+'skyslate-777/manifest.json')); jf=lambda f:open(C+f'skyslate-{f}/html_ui/Pages/VCockpit/Instruments/SkySlate{f.upper()}/'+('dc6.js' if f=='dc6' else 'skyslate.js'),encoding='utf-8').read(); P0='window.SKYSLATE_PILOT={"sb":"Cap\\"tain \\u00e9","wt":"lb"};'; ok('SimBrief name and weights go to the tablet',P0 in jf('777')); ok('and to the DC-6',api('install',family='dc6')['ok'] and P0 in jf('dc6')); ok('737 untouched',not os.path.exists(C+'skyslate-737'))
        lay=json.load(open(C+'skyslate-777/layout.json'))['content']; ok('layout lists right files',all(os.path.getsize(C+'skyslate-777/'+e['path'])==e['size'] for e in lay) and {e['path'] for e in lay}|{'layout.json','manifest.json','skyslate.json'}=={os.path.relpath(os.path.join(d,f),C+'skyslate-777') for d,_,fs in os.walk(C+'skyslate-777') for f in fs})
        ok('no BOM',all(open(C+'skyslate-777/'+f,'rb').read(1)==b'{' for f in('manifest.json','layout.json'))); ok('only 777 tablets',set(os.listdir(C+'skyslate-777/html_ui/Pages/VCockpit/Instruments/PMDGTablet'))=={'pmdg-777-200ER','pmdg-777-200LR','pmdg-777-300ER','pmdg-777F'})
        h=open(C+'skyslate-777/html_ui/Pages/VCockpit/Instruments/PMDGTablet/pmdg-777-300ER/PMDGTabletCA.html').read(); ok('loader line after PMDG',h.index('SkySlate777/skyslate.js')>h.index('PMDGTablet.js"'))
        im=Image.effect_noise((3000,2000),40).convert('RGB'); im=Image.blend(im,Image.new('RGB',(3000,2000),(200,30,40)),.8); im.save('/tmp/PAL.png'); im.save('/tmp/My photo é.jpg'); open('/tmp/fake.png','w').write('x')
        go(pg,'Wallpapers'); pg.set_input_files('#f',[]) if 0 else None
        with pg.expect_file_chooser() as fc: pg.locator('[data-d=air]').click()
        fc.value.set_files('/tmp/PAL.png'); pg.wait_for_timeout(2000)
        with pg.expect_file_chooser() as fc: pg.locator('[data-d=cust]').click()
        fc.value.set_files(['/tmp/My photo é.jpg','/tmp/fake.png']); pg.wait_for_timeout(1500); pg.screenshot(path='m3.png'); ok('pictures saved',os.path.exists('/tmp/sd/Wallpapers/Airline/PAL.png'))
        go(pg,'Airline codes'); pg.wait_for_timeout(700); pg.screenshot(path='m4.png'); l=api('liveries')['data']; print(l); ok('livery code read',any(x['code']=='PAL' for x in l)); ok('livery guessed',any(x['code']=='AFR' for x in l))
        i=pg.locator('[data-l="Mystery Jet"]'); i.fill('zzz'); i.press('Tab'); pg.wait_for_timeout(700)
        go(pg,'Checklists'); open('/tmp/mine.txt','w').write('AIRCRAFT: 777\nNAME: Mine\n[A]\nBeacon | ON | @beacon\n')
        with pg.expect_file_chooser() as fc: pg.locator('[data-d=list]').click()
        fc.value.set_files('/tmp/mine.txt'); pg.wait_for_timeout(700); pg.screenshot(path='m5.png')
        go(pg,'Documents'); pdf=b.new_page(); pdf.set_content('<h1>QRH test</h1><p>Page one</p><div style="page-break-before:always">Page two</div><div style="page-break-before:always">Page three</div>'); pdf.pdf(path='/tmp/777 QRH.pdf'); pdf.close(); open('/tmp/Tips.txt','w').write('Remember\nthe tips')
        with pg.expect_file_chooser() as fc: pg.locator('[data-d=docs]').click()
        fc.value.set_files(['/tmp/777 QRH.pdf','/tmp/Tips.txt','/tmp/PAL.png','/tmp/fake.png']); pg.wait_for_timeout(5000); ds=api('state')['data']['docs']; print(ds); ok('PDF, text and picture added',sorted(d['pages'] for d in ds)==[0,1,3]); pg.screenshot(path='m7.png')
        pg.get_by_text('Apply',exact=True).click(); pg.wait_for_timeout(5000); ok('bad picture reported',pg.locator('#toast').is_visible() and 'fake.png' in pg.locator('#toast').inner_text()); js=open(C+'skyslate-777/html_ui/Pages/VCockpit/Instruments/SkySlate777/skyslate.js').read(); u=json.loads(re.search(r'SKYSLATE_USER=(.*?);\n',js).group(1)); ok('documents in package',len(u['documents'])==3 and all(os.path.exists(C+'skyslate-777/html_ui/Pages/VCockpit/Instruments/SkySlate777/docs/%s/%03d.jpg'%(d['id'],i+1)) for d in u['documents'] for i in range(d.get('pages',0)))); ok('user data in package',len(u['wallpapers'])==2 and u['checklists'][0]['name']=='mine' and u['liveries']['mystery jet']=='ZZZ' and u['liveries']['philippine airlines rp-c7777']=='PAL'); ok('hue is red',u['wallpapers'][0]['hue']<15 or u['wallpapers'][0]['hue']>345)
        f=C+'pmdg-aircraft-77w/html_ui/Pages/VCockpit/Instruments/PMDGTablet/pmdg-777-300ER/PMDGTabletCA.html'; o=open(f,'rb').read(); open(f,'ab').write(b'\n<!-- -->'); ok('PMDG update noticed',api('state')['data']['families'][0]['status']=='update'); open(f,'wb').write(o)
        g=C+'skyslate-777/html_ui/Pages/VCockpit/Instruments/SkySlate777/wallpapers/lake.jpg'; os.remove(g); ok('damage noticed',api('state')['data']['families'][0]['status']=='damaged'); api('install',family='777'); ok('repair works',os.path.exists(g))
        d=C+'efb-plus-for-pmdg/html_ui/Pages/VCockpit/Instruments/PMDGTablet/pmdg-737-800'; os.makedirs(d); open(d+'/PMDGTabletCA.html','w').write('x'); r=api('install',family='737'); ok('EFB+ blocks install',not r['ok']); print(r['error']); subprocess.run(['rm','-rf',C+'efb-plus-for-pmdg'])
        ok('737 installs',api('install',family='737')['ok']); api('pilot',sb='x',wt='kg'); s=api('state')['data']['families']; ok('a new choice waits for Apply',s[1]['apply'] and s[2]['apply']); api('apply'); ok('and is applied everywhere','"wt":"kg"' in jf('737') and '"wt":"kg"' in jf('dc6')); ok('uninstall 777 only',api('uninstall',family='777')['ok'] and not os.path.exists(C+'skyslate-777') and os.path.exists(C+'skyslate-737')); 
        os.makedirs(C+'skyslate-777'); ok('foreign folder kept',not api('install',family='777')['ok'] and not api('uninstall',family='777')['ok']); os.rmdir(C+'skyslate-777'); api('install',family='777')
        try: urllib.request.urlopen(urllib.request.Request(base+'/api/state',b'{}',{'X-SkySlate':'bad'})); ok('needs its key',0)
        except urllib.error.HTTPError as e: ok('needs its key',e.code==403)
        ac(pg,'777'); pg.evaluate('load()'); pg.wait_for_timeout(800); pg.screenshot(path='m6.png'); go(pg,'Settings'); pg.wait_for_timeout(300); pg.screenshot(path='m8.png'); ok('no leftovers',not [x for x in os.listdir('/tmp/ms/Files') if x.startswith('.')]); print(er); b.close()
finally: P.kill()
print(n)
