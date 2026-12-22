import sys
fam=sys.argv[1]
from run import *
R=[]
def ok(n,c): R.append((n,bool(c))); print('PASS' if c else 'FAIL',n)
import re,traceback
import playwright.sync_api
with sync_playwright() as p:
    b,pg=boot(p); pg.set_default_timeout(4000); pg.wait_for_timeout(5000); pg.evaluate(open(T+'patch.js').read())
    J=pg.evaluate; w=pg.wait_for_timeout; cur=lambda:J("SkySlate.cur"); sh=lambda n:pg.screenshot(path=f'u{fam}_{n}.png')
    for k in (['weight_unit','kg'],['pressure_unit','hpa'],['length_unit','m'],['simbrief_id','x']): J('k=>Settings.updateSetting(k[0],k[1])',k)
    tile=lambda n:(pg.locator(f'#sky-home [data-tile="{n}"]').click(),w(700))
    vis=lambda t:pg.get_by_text(t,exact=False).first.is_visible()
    ok('ETOPS tile only on 777',(pg.locator('[data-tile="etops"]').count()>0)==(fam=='777'))
    pg.get_by_text('Load from SimBrief').click(); w(3500); ok('SimBrief loads from home','VHHH' in J("document.getElementById('sky-wg').textContent")); ok('PMDG got the plan too',J("!!Dashboard.simbrief"))
    tile('flight'); ok('tile opens Flight',cur()=='flight'); ok('no other app reachable',J("document.querySelectorAll('#app-flight [data-tile]').length")==0)
    pg.locator('#sky-pill').click(); w(500); ok('home bar returns home',cur() is None)
    tile('checklists'); pg.locator('#app-checklists [data-act=tick]').first.click(); w(200); ok('checklist ticks',J("document.querySelectorAll('#ck-b .good').length")>=1)
    pg.mouse.move(W/2,H-8); pg.mouse.down(); pg.mouse.move(W/2,H-250,steps=6); pg.mouse.up(); w(600); ok('swipe up returns home',cur() is None)
    tile('performance'); w(6500); sh('perf1'); pg.locator('[data-act=fill]').click(); w(6000)
    print({k:J("k=>SkySlate.apps.performance.val(k[0],k[1])",[k,t]) for k,t in [('airport_icao','t'),('runway_id','s'),('runway_length','t'),('weight','t'),('cg','t'),('flaps','s'),('windspeed','t'),('oat','t'),('barometer','t')]})
    
    pg.locator('[data-act=calc]').click(); w(2500); sh('perf2'); print(J('JSON.stringify(SENT.filter(x=>/^opt/.test(x.message_tag)))')); ok('takeoff speeds shown','132' in J("document.getElementById('pf-o').textContent"))
    if J("document.getElementById('sky-dlg').style.display")=='flex': print(J("document.getElementById('sky-dlg').textContent")); J("document.querySelector('#sky-dlg [data-act=dlgclose]').click()")
    J("SkySlate.goHome()"); w(500); J("SkySlate.store?0:0"); tile('settings'); pg.get_by_text('Alerts and typing').click(); pg.get_by_text('On-screen keyboard').click(); J('SkySlate.goHome()'); w(400); tile('airports'); pg.locator('#ap-i').click(); w(400); ok('keyboard opens',J("getComputedStyle(document.getElementById('sky-kb')).display")!='none'); sh('kb')
    for c in 'VHHH': pg.locator('#sky-kb .key',has_text=re.compile('^%s$'%c)).click(); w(80)
    w(1500); ok('typed airport found',J("SkySlate.apps.airports.ic")=='VHHH'); ok('VATSIM and ATIS',vis('HONG KONG ATIS K')); sh('ap')
    J("SkySlate.goHome()"); w(400); tile('charts'); w(800); J("SkySlate.apps.charts.icao")
    ok('charts pinned from plan',J("SkySlate.apps.charts.pins().length")>=1); pg.locator('#ch-l [data-act=open]').first.click(); w(1500); ok('aircraft on chart',J("!!document.querySelector('#ch-m g')"))
    pg.locator('[data-act=pen]').click(); w(200); pg.get_by_text('Red pen').click(); w(200); bx=pg.locator('#ch-v').bounding_box(); pg.mouse.move(bx['x']+200,bx['y']+200); pg.mouse.down(); pg.mouse.move(bx['x']+300,bx['y']+260,steps=8); pg.mouse.up(); ok('drawing on chart',J("document.querySelectorAll('#ch-m path[stroke=\"#E53935\"]').length")==1)
    J("SV['PLANE LATITUDE']=30"); w(1300); ok('aircraft hidden off chart',not J("!!document.querySelector('#ch-m g')")); sh('chart'); J("SV['PLANE LATITUDE']=14.509")
    J("SkySlate.goHome()"); w(400); tile('notes'); bx=pg.locator('#nt').bounding_box(); pg.mouse.move(bx['x']+200,bx['y']+60); pg.mouse.down(); pg.mouse.move(bx['x']+400,bx['y']+100,steps=8); pg.mouse.up(); w(100); ok('notes ink',J("document.querySelectorAll('#nt path[fill=none]').length")==1)
    J("SkySlate.goHome()"); w(400); tile('settings'); pg.get_by_text('Wallpaper',exact=True).click(); w(500); sh('wall')
    pg.get_by_text('Display',exact=True).click(); pg.locator('#app-settings [data-a=day]').click(); w(500); sh('day'); 
    J("SkySlate.goHome()"); w(500); sh('homeday')
    pg.mouse.click(W/2,12); w(500); sh('quick'); J("document.getElementById('sky-shade').click()"); w(300)
    for t in ['pmdg:manuals','pmdg:weightbalance','pmdg:fs_actions']:
        if pg.locator(f'[data-tile="{t}"]').count(): tile(t); w(900); sh('pm_'+t[5:]); ok('PMDG '+t+' opens',J("document.getElementById('sky').classList.contains('pmdg')")); pg.locator('#sky-pill').click(); w(700); ok('back home',not J("document.getElementById('sky').classList.contains('pmdg')"))
    # fly: takeoff, cruise, landing
    J("""()=>{Object.assign(SV,{'GENERAL ENG COMBUSTION:1':1,'GENERAL ENG COMBUSTION:2':1,'ENG COMBUSTION:1':1,'ENG COMBUSTION:2':1,'GROUND VELOCITY':12,'BRAKE PARKING POSITION':0,'E:ZULU TIME':28600})}"""); w(2500)
    J("()=>{Object.assign(SV,{'SIM ON GROUND':0,'GROUND VELOCITY':180,'PLANE ALTITUDE':1500,'PLANE ALT ABOVE GROUND':1400,'E:ZULU TIME':29450,'FUEL TOTAL QUANTITY WEIGHT':18400/0.453592,'VERTICAL SPEED':2000})}"); w(2500)
    for la,lo,z,f in [(14.62,121.12,29700,17300),(15.47,121.02,30100,14900),(16.8,119.95,30700,13600),(17.0,119.76,30900,13100),(18.95,117.99,32250,10200),(20.6,116.3,33300,8100)]:
        J("a=>Object.assign(SV,{'PLANE LATITUDE':a[0],'PLANE LONGITUDE':a[1],'E:ZULU TIME':a[2],'FUEL TOTAL QUANTITY WEIGHT':a[3]/0.453592,'PLANE ALTITUDE':36000,'PLANE ALT ABOVE GROUND':36000,'GROUND VELOCITY':470,'PLANE HEADING DEGREES TRUE':318,'VERTICAL SPEED':0})",[la,lo,z,f]); w(1300)
    sh('homefly'); 
    for a in ['flight','log','divert']+(['etops'] if fam=='777' else []): tile(a); w(1800); sh('fly_'+a); J("SkySlate.goHome()"); w(400)
    print(J("JSON.stringify(ST)").count('log'), J("SkySlate.S"))
    J("()=>Object.assign(SV,{'PLANE LATITUDE':22.309,'PLANE LONGITUDE':113.915,'E:ZULU TIME':35000,'PLANE ALTITUDE':40,'PLANE ALT ABOVE GROUND':12,'GROUND VELOCITY':140,'VERTICAL SPEED':-180})"); w(1500)
    J("()=>Object.assign(SV,{'SIM ON GROUND':1,'PLANE TOUCHDOWN NORMAL VELOCITY':-168})"); w(1500); J("()=>Object.assign(SV,{'GROUND VELOCITY':0,'BRAKE PARKING POSITION':1,'GENERAL ENG COMBUSTION:1':0,'GENERAL ENG COMBUSTION:2':0,'ENG COMBUSTION:1':0,'ENG COMBUSTION:2':0,'E:ZULU TIME':35500})"); w(1500)
    tile('logbook'); sh('book'); ok('flight saved in logbook','168 ft' in J("document.getElementById('app-logbook').textContent"))
    ok('no SkySlate errors',not [l for l in pg.log if ('PAGEERR' in l or ('SkySlate' in l and 'Error' in l and 'terrain' not in l))]); print([l for l in pg.log if 'PAGEERR' in l or 'SkySlate' in l]); b.close()
print(sum(c for _,c in R),'of',len(R))
