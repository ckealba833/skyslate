import subprocess,os,json,urllib.request,shutil
from playwright.sync_api import sync_playwright
R='/tmp/pl';shutil.rmtree(R,1);L=R+'/MSFS Library';C='/tmp/ms/Files/Community/'
for d in(L+'/Aircraft',R+'/Other add-ons',R+'/r/MSFS Addon Manager'):os.makedirs(d)
json.dump({'library_roots':[L]},open(R+'/r/MSFS Addon Manager/config.json','w'))
for f in('skyslate-777','skyslate-737'):
    p=C+f; os.path.islink(p) and os.remove(p); shutil.rmtree(p,1)
os.makedirs(R+'/sd');env=dict(os.environ,SKYSLATE_DATA=R+'/sd',SKYSLATE_PRINT='1',SKYSLATE_TABLETS='/tmp/gh',SKYSLATE_BACKUP='/tmp/skybackup',APPDATA=R+'/r',LOCALAPPDATA='/none',SKYSLATE_BROWSE=R+'/Other add-ons')
P=subprocess.Popen(['/tmp/ssm'],env=env,stdout=subprocess.PIPE,text=True);url=P.stdout.readline().strip()
def ok(x,c):print('PASS' if c else 'FAIL',x)
try:
  with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport=dict(width=1180,height=820));er=[];pg.on('pageerror',lambda e:er.append(str(e)));pg.on('console',lambda m:er.append(m.text) if m.type=='error' else None)
    pg.goto(url);pg.wait_for_timeout(700);pg.locator('#p').fill('/tmp/ms/Files');pg.get_by_text('Save',exact=True).click();pg.wait_for_timeout(1200);pg.wait_for_timeout(6000);pg.screenshot(path='p0.png')
    pg.get_by_text('Install on 777').click();pg.wait_for_timeout(2500);ok('real folder first',not os.path.islink(C+'skyslate-777'))
    pg.get_by_text('Change',exact=True).click();pg.get_by_text(L,exact=False).first.click();pg.wait_for_timeout(3000);pg.screenshot(path='p1.png')
    ok('moved into library, linked',os.path.realpath(C+'skyslate-777')==L+'/skyslate-777' and os.path.islink(C+'skyslate-777'))
    pg.locator('#nav').get_by_text('Aircraft').click();pg.get_by_text('Install on 737').click();pg.wait_for_timeout(2500);ok('737 goes there too',os.path.isdir(L+'/skyslate-737/html_ui'))
    os.remove(C+'skyslate-777');pg.reload();pg.wait_for_timeout(1000);pg.screenshot(path='p2.png');pg.get_by_text('Switch on',exact=True).click();pg.wait_for_timeout(1000);ok('switch on',os.path.isdir(C+'skyslate-777/html_ui'))
    pg.locator('#nav').get_by_text('Settings').click();pg.get_by_text('Choose another folder').click();pg.wait_for_timeout(3500);ok('browse and move',os.path.realpath(C+'skyslate-777')==R+'/Other add-ons/skyslate-777' and not os.path.exists(L+'/skyslate-777'));pg.screenshot(path='p3.png')
    pg.locator('.opt').first.click();pg.wait_for_timeout(3500);ok('back to Community',not os.path.islink(C+'skyslate-777') and os.path.isdir(C+'skyslate-777') and os.listdir(R+'/Other add-ons')==[])
    ok('manager settings untouched',json.load(open(R+'/r/MSFS Addon Manager/config.json'))=={'library_roots':[L]});print(er)
finally:P.kill()
