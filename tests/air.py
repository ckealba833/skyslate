# Fuel trend, descent with wind, diversion plan, holding, cold weather, battery saver and rest: python3 air.py 777
import sys,json
from run import *
import run
R=[];out=f'n{FAM}'
def ok(n,c,x=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,x)
with sync_playwright() as p:
    b,pg=boot(p); pg.set_default_timeout(3000)
    w=pg.wait_for_timeout; J=pg.evaluate; w(5500); J(open(T+'patch.js').read()); sh=lambda n:pg.screenshot(path=f'{out}_{n}.png'); txt=lambda s:J("s=>{const e=document.querySelector(s);return e?e.textContent:''}",s)
    J("[['weight_unit','kg'],['pressure_unit','hpa'],['length_unit','m'],['simbrief_id','x']].forEach(k=>Settings.updateSetting(k[0],k[1]))")
    pg.mouse.click(W/2,H/2); w(500)
    for t in ['Start','Next','Next','Next','Go to Home Screen']: pg.get_by_text(t,exact=True).click(); w(150)
    pg.get_by_text('Load plan',exact=True).click(); w(3500); sh('home')
    tap=lambda n:(J("n=>SkySlate.open(n)",n),w(900))
    fx=J("SkySlate.apps.flight&&JSON.parse(JSON.stringify((()=>{const h=SkySlate.apps.hold.calc();return h})()))"); print({k:fx[k] for k in('name','in_','e','alt','max')})
    # take off, then fly the plan's own points burning 8% too much
    J("Object.assign(SV,{'GENERAL ENG COMBUSTION:1':1,'GENERAL ENG COMBUSTION:2':1,'BRAKE PARKING POSITION':0,'E:ZULU TIME':29300,'FUEL TOTAL QUANTITY WEIGHT':19000/0.453592})"); w(1300)
    P=json.loads(run.ofp); N=[f for f in P['navlog']['fix']]; f0=float(P['fuel']['plan_takeoff']); u=1 if P['params']['units'].startswith('kg') else .453592
    J("Object.assign(SV,{'SIM ON GROUND':0,'GROUND VELOCITY':180,'PLANE ALTITUDE':1500,'PLANE ALT ABOVE GROUND':1400,'E:ZULU TIME':29450,'FUEL TOTAL QUANTITY WEIGHT':%f,'VERTICAL SPEED':2000,'GEAR HANDLE POSITION':0})"%(f0*u/0.453592)); w(1300)
    def at(i,k=1.08,alt=None):
        f=N[i]; used=(f0-float(f['fuel_plan_onboard']))*k
        J("a=>Object.assign(SV,{'PLANE LATITUDE':a[0],'PLANE LONGITUDE':a[1],'E:ZULU TIME':a[2],'FUEL TOTAL QUANTITY WEIGHT':a[3],'PLANE ALTITUDE':a[4],'PLANE ALT ABOVE GROUND':a[4],'GROUND VELOCITY':470,'VERTICAL SPEED':0,'AMBIENT WIND DIRECTION':140,'AMBIENT WIND VELOCITY':60,'MAGVAR':-3})",[float(f['pos_lat']),float(f['pos_long']),29450+float(f['time_total']),(f0-used)*u/0.453592,alt or float(f['altitude_feet'])]); w(1150)
    tod=[i for i,f in enumerate(N) if f['ident']=='TOD'][0]
    for i in range(0,tod-1): at(i)
    tap('flight'); w(1200); sh('cruise'); t=txt('#fl-side'); print(t[:330]); ok('trend sees the extra burn','more than planned' in t)
    tap('hold'); w(400); sh('hold'); h=J("SkySlate.apps.hold.calc()"); print({k:h[k] for k in('name','in_','trk','e','alt','hIn','hOut','sec','spare','wind')}); ok('hold fits the route',h['e']=='Direct' and 40<h['sec']<180)
    E=lambda R_,inn,hd:J("a=>{const s=SkySlate.apps.hold.st();s.turn=a[0];s.crs=a[1];s.hdg=a[2];return SkySlate.apps.hold.calc().e}",[R_,inn,hd])
    ok('entries, right turns',[E('R',360,x) for x in(360,90,150,110,109,185,280,289,300)]==['Direct','Direct','Teardrop','Teardrop','Direct','Parallel','Parallel','Parallel','Direct'],[E('R',360,x) for x in(360,90,150,110,109,185,280,289,300)])
    ok('entries, left turns',[E('L',360,x) for x in(360,270,210,175,80,60)]==['Direct','Direct','Teardrop','Parallel','Parallel','Direct'],[E('L',360,x) for x in(360,270,210,175,80,60)])
    E('R',74,250); J("SkySlate.apps.hold.tick()"); w(200); sh('hold2'); E('L',74,300); J("SkySlate.apps.hold.tick()"); w(200); sh('hold3'); pg.locator('#hd-i [data-act=crs]').click(); w(200); pg.locator('#hd-v').click(); w(150)
    for c in '120': pg.locator(f'#sky-kb [data-a="{c}"]').click()
    pg.locator('#sky-dlg [data-act=ok]').click(); w(300); ok('course typed',J("SkySlate.apps.hold.s.crs")==120)
    # descent, with the wind behind and then ahead
    tap('flight'); J("SV['AMBIENT WIND DIRECTION']=150"); w(6500); a=txt('#fl-side')[:170]; J("SV['AMBIENT WIND DIRECTION']=330"); w(6500); c=txt('#fl-side')[:170]; print(a,'|',c); nm=lambda s:int(re.search(r'min(\d+) nm',s).group(1)); ok('wind moves the descent','earlier' in a and nm(c)>nm(a)+2)
    at(tod+1 if tod+1<len(N) else tod,1.08,33000); J("SV['VERTICAL SPEED']=-2000"); w(6000); sh('descent'); print(txt('#fl-side')[:150])
    # divert
    tap('divert'); w(2500); sh('divert'); print(txt('#dv-t')[:120]); r=pg.locator('#dv-t [data-act=see]'); 
    if r.count(): r.first.click(); w(900); sh('plan'); t=txt('#app-divert'); ok('diversion plan','Fuel when you land' in t and 'final reserve' in t and 'Runways' in t); pg.locator('#app-divert [data-act=charts]').click(); w(1500); ok('opens its charts',J("SkySlate.cur")=='charts'); print(txt('#ch-n'))
    # cold
    tap('airports'); w(1200); J("SkySlate.apps.airports.cw=['RCTP',-20,0];SkySlate.apps.airports.act.cold.call(SkySlate.apps.airports)"); w(300)
    for i,v in((0,'200'),(1,'1000'),(2,'3000'),(3,'5000')):
        J("a=>{const e=document.getElementById('cw-'+a[0]);e.value=a[1];e.dispatchEvent(new Event('input',{bubbles:true}))}",[i,v])
    w(200); sh('cold'); v=[J(f"document.getElementById('cw-o{i}').textContent") for i in range(4)]; ok('ICAO table: +28 at 200, +140 at 1000, +420 at 3000, +710 at 5000, at -20 C',v==['230','1,200','3,500','5,800'],v); J("document.querySelector('#sky-dlg [data-act=dlgclose]').click()")
    # rest
    tap('flight'); J("(()=>{window.D=0;const m=SkySlate.apps.flight.m,o=m.over;m.over=function(){D++;return o.call(this)};SkySlate.apps.flight.m.follow=true})()"); w(3000); a=J("D"); J("window.SO=ScreenManager.isScreenOn;ScreenManager.isScreenOn=()=>false;0"); w(1500); J("D=0"); w(3000); ok('map rests when the screen is off',a>4 and J("D")==0,(a,J("D"))); J("ScreenManager.isScreenOn=SO;0"); w(1500); pg.mouse.click(W/2,H/2); w(1500); J("D=0"); w(2000); ok('and wakes up',J("D")>2 and J("SkySlate.apps.flight.m.on"))
    pg.mouse.click(W/2,12); w(300); pg.locator('#sky-quick').get_by_text('Battery saver').click(); w(300); sh('eco'); J("SkySlate.quick(false);D=0"); w(6000); ok('battery saver is slower',0<J("D")<=5 and J("document.getElementById('sky').classList.contains('eco')"),J("D"))
    # non-normal lists appear once there is one
    tap('checklists'); ok('no empty page','Non-normal' not in txt('#app-checklists')); J("SKYSLATE_CHECKLISTS.push({name:'x',text:'AIRCRAFT: %s\\nNAME: My non-normals\\nTYPE: NON-NORMAL\\n[Test light on]\\nSwitch | OFF\\nIf the light stays on\\n! Do not reset it\\nLand | Soon'})"%FAM); tap('checklists'); pg.locator('#app-checklists').get_by_text('Non-normal',exact=True).click(); w(400); pg.locator('#ck-b [data-act=tick]').first.click(); w(300); sh('nn'); t=txt('#app-checklists'); ok('non-normal page','If the light stays on' in t and '1/2' in t and 'Before start' not in t); pg.locator('#app-checklists').get_by_text('Normal',exact=True).click(); w(300); ok('normal lists unchanged','Before start' in txt('#app-checklists') and '1/2' not in txt('#app-checklists'))
    bad=[l for l in pg.log if ('PAGEERR' in l and 'innerText' not in l and 'PMDGTablet' not in l) or ('[SkySlate]' in l and re.search('app |action|beat|event|failed',l))]; ok('no SkySlate errors',not bad); print(bad[:6]); print(sum(R),'of',len(R)); b.close()
