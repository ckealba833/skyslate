import subprocess,os,json,urllib.request,shutil,sys
from playwright.sync_api import sync_playwright
R='/tmp/v3';shutil.rmtree(R,1);L=R+'/MSFS Library';C='/tmp/ms/Files/Community/'
for d in(L,R+'/r/MSFS Addon Manager',R+'/sd'):os.makedirs(d)
for x in os.listdir(C):
    if x.startswith(('skyslate-','ridgeback')): os.remove(C+x) if os.path.islink(C+x) else shutil.rmtree(C+x)
shutil.rmtree('/tmp/ms/Files/SkySlate old add-ons',1);f_=C+'ridgeback-dc6-efb/SimObjects/Airplanes/PMDG DC-6/attachments/pmdg/Function_Interior_DC6A/panel';os.makedirs(f_);open(f_+'/panel.cfg','w').write('x')
json.dump({'library_roots':[L]},open(R+'/r/MSFS Addon Manager/config.json','w'))
P=subprocess.Popen(['/tmp/ssm'],env=dict(os.environ,SKYSLATE_DATA=R+'/sd',SKYSLATE_PRINT='1',SKYSLATE_TABLETS='/tmp/gh',SKYSLATE_BACKUP='/tmp/skybackup',APPDATA=R+'/r',LOCALAPPDATA='/none'),stdout=subprocess.PIPE,text=True);url=P.stdout.readline().strip();N=[]
def ok(x,c):N.append(bool(c));print('PASS' if c else 'FAIL',x)
try:
  with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport=dict(width=1180,height=860));er=[];pg.on('pageerror',lambda e:er.append(str(e)));pg.on('console',lambda m:er.append(m.text) if m.type=='error' else None);w=pg.wait_for_timeout
    pg.goto(url);w(700);pg.locator('#p').fill('/tmp/ms/Files');pg.get_by_text('Save',exact=True).click();w(1500);pg.screenshot(path='v0.png',full_page=True);w(6000)
    ok('old DC-6 add-on noticed','replaces your older DC-6 EFB' in pg.locator('#m').inner_text())
    pg.get_by_text('Install on DC-6').click();w(6000);ok('DC-6 installed',os.path.isfile(C+'skyslate-dc6/html_ui/Pages/VCockpit/Instruments/SkySlateDC6/dc6.js') and not os.path.exists(C+'ridgeback-dc6-efb'));ok('old one kept aside',os.path.isdir('/tmp/ms/Files/SkySlate old add-ons/ridgeback-dc6-efb'))
    pg.get_by_text('Install on 777').click();w(4000)
    # an older tablet
    m=C+'skyslate-777/skyslate.json';j=json.load(open(m));j['core']='older';j['version']='2.0.0';json.dump(j,open(m,'w'));pg.reload();w(1200);pg.screenshot(path='v1.png');t=pg.locator('#m').inner_text();ok('tablet update shows on its card','Update available' in t and 'Version 2.2.0 adds' in t and 'fuel trend' in t);w(2500);ok('it waits for a click',json.load(open(m))['version']=='2.0.0')
    # moving folders does not update it either
    pg.get_by_text('Change',exact=True).click();pg.locator('.opt').nth(1).click();w(5000);ok('moving keeps the old version',json.load(open(L+'/skyslate-777/skyslate.json'))['version']=='2.0.0' and os.path.islink(C+'skyslate-dc6'))
    pg.locator('#nav').get_by_text('Aircraft').click();pg.get_by_text('Update to 2.2.0').click();w(4000);ok('update by click',json.load(open(L+'/skyslate-777/skyslate.json'))['version']=='2.2.0');pg.get_by_text("What's new",exact=True).first.click();w(300);pg.screenshot(path='v2.png');pg.get_by_text('Close',exact=True).click()
    pg.locator('#nav').get_by_text('Help').click();w(300);[pg.locator('summary').nth(i).click() for i in(0,4,8)];w(200);pg.screenshot(path='v3.png');pg.locator('#nav').get_by_text('Settings').click();w(300);pg.screenshot(path='v4.png')
    pg.locator('#nav').get_by_text('Aircraft').click();pg.locator('[data-a=un][data-v=dc6]').click();pg.locator('[data-a=un2]').click();w(1500);ok('DC-6 uninstalls',not os.path.lexists(C+'skyslate-dc6') and not os.path.exists(L+'/skyslate-dc6') and os.path.isdir(C+'pmdg-aircraft-dc6'))
    ok('no errors',not er);print(er)
finally:P.kill()
print(sum(N),'of',len(N))
