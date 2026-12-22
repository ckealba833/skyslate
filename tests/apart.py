# Only the DC-6 has an update, then a backup comes in and is put back. Needs the packed tablets in /tmp/gh and the app at /tmp/ssm
import subprocess,os,json,urllib.request,shutil,sys,hashlib
from playwright.sync_api import sync_playwright
R='/tmp/ap';shutil.rmtree(R,1);C='/tmp/ms/Files/Community/';G=R+'/gh';BK=R+'/tools/SkySlate backup';os.makedirs(R+'/sd');N=[]
def ok(x,c):N.append(bool(c));print('PASS' if c else 'FAIL',x)
for x in os.listdir(C):
    if x.startswith('skyslate-'): os.remove(C+x) if os.path.islink(C+x) else shutil.rmtree(C+x)
shutil.copytree('/tmp/gh',G);env=dict(os.environ,SKYSLATE_DATA=R+'/sd',SKYSLATE_PRINT='1',APPDATA='/none',LOCALAPPDATA='/none',SKYSLATE_TABLETS=G,SKYSLATE_BACKUP=BK)
P=subprocess.Popen(['/tmp/ssm'],env=env,stdout=subprocess.PIPE,text=True);url=P.stdout.readline().strip()
def tree(f):
    h=hashlib.sha256()
    for d,_,fs in sorted(os.walk(C+f)):
        for x in sorted(fs): p=os.path.join(d,x);h.update(p.encode()+open(p,'rb').read()+str(os.stat(p).st_mtime_ns).encode())
    return h.hexdigest()
try:
  with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport=dict(width=1180,height=1000));er=[];pg.on('pageerror',lambda e:er.append(str(e)));pg.on('console',lambda m:er.append(m.text) if m.type=='error' else None);w=pg.wait_for_timeout
    pg.goto(url);w(800);pg.locator('#p').fill('/tmp/ms/Files');pg.get_by_text('Save',exact=True).click();w(1500);pg.screenshot(path='s0.png')
    for f in('777','737','DC-6'): pg.get_by_text('Install on '+f).click();w(4500)
    j=json.load(open(G+'/tablets.json'));t=j['tablets']['dc6'];z=open(G+'/'+t['file'],'rb').read();t['version']='1.2.0';t['file']='SkySlate-DC6-1.2.0.zip';t['news'].insert(0,{'v':'1.2.0','items':['Made up for this test']});open(G+'/'+t['file'],'wb').write(z);json.dump(j,open(G+'/tablets.json','w'))
    was=tree('skyslate-777'),tree('skyslate-737'),open('/tmp/ssm','rb').read(1000)
    pg.locator('#nav').get_by_text('Settings').click();pg.get_by_text('Check now').click();w(4000);pg.locator('#nav').get_by_text('Aircraft').click();w(300);m=pg.locator('#m').inner_text();ok('only one card has an update',m.count('Update available')==1 and 'Made up for this test' in m and 'MB download' in m and 'Restart' not in m);pg.screenshot(path='s1.png',full_page=True);pg.locator('[data-a=upd]').scroll_into_view_if_needed();pg.screenshot(path='s2.png')
    pg.get_by_text('Update to 1.2.0').click();w(4500);ok('DC-6 updated',json.load(open(C+'skyslate-dc6/skyslate.json'))['version']=='1.2.0');ok('777 and 737 not touched',was[:2]==(tree('skyslate-777'),tree('skyslate-737')))
    # the tablet's side of the backup, over the real port
    import re;js=open(C+'skyslate-dc6/html_ui/Pages/VCockpit/Instruments/SkySlateDC6/link.js').read();L=json.loads(re.search(r'LINK=(.*);',js).group(1))
    def send(n,d): return urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d/backup'%L['ports'][0],json.dumps(dict(key=L['key'],family='dc6',flights=n,data=d)).encode())).read()
    send(12,{'LOG':'[["2026-12-01","RPLL","RPVM",1,1,1,120,300]]','UNITS':'kg'});send(0,{'UNITS':'lb'});ok('backup beside the app, good copy kept',os.path.isfile(BK+'/DC-6 tablet.json') and len(os.listdir(BK+'/Older copies'))==1)
    pg.reload();w(1200);pg.locator('#nav').get_by_text('Settings').click();w(300);pg.screenshot(path='s3.png');pg.get_by_text('Restore',exact=True).click();w(300);pg.screenshot(path='s4.png');pg.locator('#dlg .li',has_text='12 flights').get_by_text('Restore').click();w(4500);js=open(C+'skyslate-dc6/html_ui/Pages/VCockpit/Instruments/SkySlateDC6/link.js').read();ok('restore is in the tablet','RPVM' in js and json.load(open(C+'skyslate-dc6/skyslate.json'))['version']=='1.2.0')
    pg.locator('#nav').get_by_text('Help').click();w(200);pg.locator('summary').nth(3).click();pg.locator('summary').nth(4).click();w(200);pg.screenshot(path='s5.png');ok('no errors',not er);print(er)
finally:P.kill()
print(sum(N),'of',len(N))
