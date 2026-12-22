# Only the DC-6 has an update. Needs the packed tablets in /tmp/gh and the app at /tmp/ssm
import subprocess,os,json,urllib.request,shutil,sys,hashlib
from playwright.sync_api import sync_playwright
R='/tmp/ap';shutil.rmtree(R,1);C='/tmp/ms/Files/Community/';G=R+'/gh';os.makedirs(R+'/sd');N=[]
def ok(x,c):N.append(bool(c));print('PASS' if c else 'FAIL',x)
for x in os.listdir(C):
    if x.startswith('skyslate-'): os.remove(C+x) if os.path.islink(C+x) else shutil.rmtree(C+x)
shutil.copytree('/tmp/gh',G);env=dict(os.environ,SKYSLATE_DATA=R+'/sd',SKYSLATE_PRINT='1',APPDATA='/none',LOCALAPPDATA='/none',SKYSLATE_TABLETS=G)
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
    j=json.load(open(G+'/tablets.json'));t=j['tablets']['dc6'];z=open(G+'/'+t['file'],'rb').read();t['version']='9.0.0';t['file']='SkySlate-DC6-9.0.0.zip';t['news'].insert(0,{'v':'9.0.0','items':['Made up for this test']});open(G+'/'+t['file'],'wb').write(z);json.dump(j,open(G+'/tablets.json','w'))
    was=tree('skyslate-777'),tree('skyslate-737'),open('/tmp/ssm','rb').read(1000)
    pg.locator('#nav').get_by_text('Settings').click();pg.get_by_text('Check now').click();w(4000);pg.locator('#nav').get_by_text('Aircraft').click();w(300);m=pg.locator('#m').inner_text();ok('only one card has an update',m.count('Update available')==1 and 'Made up for this test' in m and 'MB download' in m and 'Restart' not in m);pg.screenshot(path='s1.png',full_page=True);pg.locator('[data-a=upd]').scroll_into_view_if_needed();pg.screenshot(path='s2.png')
    pg.get_by_text('Update to 9.0.0').click();w(4500);ok('DC-6 updated',json.load(open(C+'skyslate-dc6/skyslate.json'))['version']=='9.0.0');ok('777 and 737 not touched',was[:2]==(tree('skyslate-777'),tree('skyslate-737')))
    pg.locator('#nav').get_by_text('Help').click();w(200);pg.locator('summary').nth(3).click();pg.locator('summary').nth(4).click();w(200);pg.screenshot(path='s5.png');ok('no errors',not er);print(er)
finally:P.kill()
print(sum(N),'of',len(N))
