# the pages for pilots who want more: cross-check, navigation log, compare, route weather, NOTAMs, threats, technical log, report
import sys
from run import *
R=[]
def ok(n,c): R.append(bool(c)); print('PASS' if c else 'FAIL',n)
OVER="(a)=>{const o=[],r=document.querySelector(a).getBoundingClientRect(),S=SkySlate.S;document.querySelectorAll(a+' *').forEach(e=>{const b=e.getBoundingClientRect();if(!b.width||e.closest('svg'))return;let sc=false,p=e.parentElement;while(p){if(p.classList&&(p.classList.contains('scroll')||p.classList.contains('tb')))sc=true;p=p.parentElement}if(!sc&&(b.right>r.right-40*S+1||b.bottom>r.bottom-40*S+1)&&!/sk-body/.test(e.className)&&b.width<r.width-80*S)o.push('OUT '+(e.textContent||'').slice(0,30));if(!e.classList.contains('scroll')&&e.scrollWidth>e.clientWidth+3&&e.clientWidth>0&&getComputedStyle(e).display!=='inline'&&getComputedStyle(e).overflowX!=='hidden'&&![...e.querySelectorAll('*')].some(x=>parseFloat(getComputedStyle(x).marginRight)<0)&&!(parseFloat(getComputedStyle(e).marginRight)<0))o.push('WIDE '+(e.textContent||'').slice(0,40))});return [...new Set(o)].slice(0,6)}"
with sync_playwright() as p:
    b,pg=boot(p); pg.set_default_timeout(3000); pg.wait_for_timeout(5500); J=pg.evaluate; w=pg.wait_for_timeout; J(open(T+'patch.js').read())
    J("[['weight_unit','kg'],['pressure_unit','hpa'],['length_unit','m'],['simbrief_id','x']].forEach(k=>Settings.updateSetting(k[0],k[1]))"); J("SV['E:TIME OF DAY']=1")
    pg.mouse.click(W/2,H/2); w(400); J("document.getElementById('sky-setup').style.display='none';0")
    txt=lambda s:J("s=>{const e=document.querySelector(s);return e?e.textContent:''}",s)
    def sh(n,a=None):
        pg.screenshot(path=f'p{FAM}_{n}.png')
        if a: o=J(OVER,'#app-'+a); ok(n+' fits '+(str(o) if o else ''),not o)
    act=lambda a,k,v=None:(pg.locator(f'#app-{a} [data-act={k}]'+(f'[data-a="{v}"]' if v is not None else '')).first.click(),w(500))
    def dlg(sel): pg.locator('#sky-dlg '+sel).first.click(); w(400)
    def sign():
        q=pg.locator('#sg').bounding_box(); pg.mouse.move(q['x']+60,q['y']+120); pg.mouse.down()
        for i in range(24): pg.mouse.move(q['x']+60+i*18,q['y']+100+(40 if i%4<2 else -30))
        pg.mouse.up(); w(600); dlg('[data-act=signok]')
    J("SkySlate.open('flight')"); w(300); J("document.querySelector('[data-act=loadplan]').click()"); w(3000)
    def step(n,f):
        try: f()
        except Exception as e: ok(n+' '+str(e)[:200].replace('\n',' '),0); pg.screenshot(path=f'p{FAM}_err_{n}.png'); J("document.getElementById('sky-dlg').style.display='none'")
    def xc():
        J("SkySlate.open('ground')"); w(600); pg.get_by_text('Load now').click(); w(3500); J("SkySlate.open('ready');SkySlate.apps.ready.act.tab.call(SkySlate.apps.ready,'xc')"); w(800); sh('xc0','ready'); t=txt('#xc-b'); ok('cross-check says takeoff is missing','Not worked out' in t); 
        J("SkySlate.open('performance')"); w(9000); act('performance','calc'); w(2500); J("SkySlate.open('ready')"); w(900); t=txt('#xc-b'); print(t[:700]); ok('weights agree',t.count('Agrees')>=4); n=pg.locator('#xc-b [data-act=xc]').count(); ok('lines to compare yourself',n==3)
        for i in ['trim','spd','crz']: act('ready','xc',i)
        ok('you tick what the tablet cannot see',txt('#xc-b').count('Checked by you')==3); J("SV['L:GW_Lvar']+=12000;0"); w(1500); ok('a heavier aircraft is noticed','too light' in txt('#xc-b')); sh('xc','ready'); act('ready','tab','chk'); ok('and in Ready Check','than you weigh' in txt('#rd-l')); sh('chk','ready'); J("SV['L:GW_Lvar']-=12000;0")
    step('xc',xc)
    def log():
        J("SkySlate.apps.flight.view='map';SkySlate.open('flight')"); w(800); sh('map'); act('flight','view','log'); act('flight','fadd'); pg.locator('#fa-i').evaluate("e=>e.value='50'"); dlg('[data-act=fsave]'); ok('captain adds fuel','19,250 kg' in txt('#lg-r')); act('flight','fsign'); sh('sign'); sign(); ok('final fuel signed','Signed at' in txt('#lg-r')); sh('log0','flight')
    step('log',log)
    def notam():
        J("SkySlate.open('briefing')"); w(500); act('briefing','tab','ntm'); t=txt('#br-b'); print(t[:600]); ok('plain words','Runway 13/31 closed because of maintenance' in t); ok('sorted, yours first',t.index('Glide')<t.index('Crane') if 'Glide' in t else 'glide path' in t); sh('ntm','briefing'); act('briefing','nread'); ok('marked as read','1 of' in txt('#br-b') or 'All important' in txt('#br-b')); act('briefing','nraw'); ok('original text','CLOSED DUE MAINT' in txt('#br-b')); act('briefing','nraw')
        act('briefing','tab','thr'); w(1500); t=txt('#br-b'); print(t[:500]); ok('threats found','Storms near' in t and 'Turbulence' in t); act('briefing','tplan'); pg.locator('#th-i').evaluate("e=>e.value='Watch the radar'"); dlg('[data-act=tsave]'); ok('plan kept','Watch the radar' in txt('#br-b')); act('briefing','tadd'); pg.locator('#th-n').evaluate("e=>e.value='Tired crew'"); sh('tadd'); dlg('[data-act=tnew]'); ok('own threat','Tired crew' in txt('#br-b')); sh('thr','briefing')
    step('notam',notam)
    def cmp_():
        J("SkySlate.open('performance')"); w(500); act('performance','tab','compare'); w(6500); t=txt('#app-performance'); print(t[:500]); ok('three runways worked out',t.count('V1')==3 and 'No answer' not in t); sh('cmp','performance'); act('performance','cuse'); w(700); ok('one is in use','In use' in txt('#app-performance')); act('performance','cchg'); pg.locator('#cm-l').evaluate("e=>e.value='2600'"); sh('cchg'); dlg('.btn[data-act=cset]'); w(2500); ok('intersection','Intersection, 2,600 m left' in txt('#app-performance')); act('performance','cland'); w(7000); ok('landing with margin','With 15% margin' in txt('#app-performance')); sh('cmp2','performance'); act('performance','tab','takeoff'); ok('takeoff still there','V1' in txt('#pf-o')); act('performance','tab','landingenroute'); w(400); t=txt('#pf-o'); ok('no strange numbers','453' not in t and 'Runway needed' in t); print(t); sh('lde')
    step('cmp',cmp_)
    def tech():
        J("SkySlate.open('ground')"); w(400); J("SkySlate.apps.ground.act.tab.call(SkySlate.apps.ground,'serv')"); w(400); act('ground','serv'); w(5600); J("SkySlate.open('logbook')"); w(400); act('logbook','tab','tech'); act('logbook','dnew'); pg.locator('#df-i').evaluate("e=>e.value='Reading light at 12A does not switch off'"); dlg('[data-act=dsave]'); ok('defect kept','Reading light' in txt('#lb-b') and '1 open defect' in txt('#lb-b')); act('logbook','dacc'); sign(); ok('accepted','By you on' in txt('#lb-b')); ok('service history','Engine oil' in txt('#lb-b') and 'Ninoy' in txt('#lb-b')); sh('tech','logbook')
    step('tech',tech)
    def fly():
        J("Object.assign(SV,{'GENERAL ENG COMBUSTION:1':1,'GENERAL ENG COMBUSTION:2':1,'BRAKE PARKING POSITION':0,'E:ZULU TIME':28600,'GROUND VELOCITY':14})"); w(1600); J("Object.assign(SV,{'SIM ON GROUND':0,'GROUND VELOCITY':180,'PLANE ALTITUDE':1500,'PLANE ALT ABOVE GROUND':1400,'E:ZULU TIME':29450,'FUEL TOTAL QUANTITY WEIGHT':18400/0.453592,'VERTICAL SPEED':2000,'AIRSPEED INDICATED':160,'INDICATED ALTITUDE:1':36010,'INDICATED ALTITUDE:2':36000,'INDICATED ALTITUDE:3':35940})"); w(1500)
        for la,lo,z,f in [(14.62,121.12,29700,17300),(15.47,121.02,30100,14900),(16.8,119.95,30700,13600),(17.0,119.76,30900,13100),(18.95,117.99,32250,10200)]:
            J("a=>Object.assign(SV,{'PLANE LATITUDE':a[0],'PLANE LONGITUDE':a[1],'E:ZULU TIME':a[2],'FUEL TOTAL QUANTITY WEIGHT':a[3]/0.453592,'PLANE ALTITUDE':36000,'PLANE ALT ABOVE GROUND':36000,'GROUND VELOCITY':470,'AIRSPEED TRUE':480,'AMBIENT WIND DIRECTION':320,'AMBIENT WIND VELOCITY':60,'PLANE HEADING DEGREES TRUE':318,'VERTICAL SPEED':0,'GEAR HANDLE POSITION':0})",[la,lo,z,f]); w(1200)
        J("SkySlate.apps.flight.view='log';SkySlate.open('flight')"); w(900); t=txt('#lg-t'); ok('minutes and kilos against plan','+' in t); a=txt('#lg-s'); J("SV['GROUND VELOCITY']=340"); w(26000); c=txt('#lg-s'); print(a,'|',c); ok('a slower aircraft lands later',a!=c and 'late' in c); J("SV['GROUND VELOCITY']=470;0")
        act('flight','acheck'); sh('acheck'); dlg('[data-act=asave]'); ok('altimeters saved','10 ft apart' in txt('#lg-r')); sh('log','flight'); act('flight','view','wx'); w(1500); t=txt('#lg-box'); print(t[-420:]); ok('route weather','Storms' in t and 'Turbulence' in t); sh('wx','flight')
        J("SkySlate.open('divert')"); w(2500); J("SkySlate.apps.divert.act.see.call(SkySlate.apps.divert,SkySlate.apps.divert.l[0].icao)"); w(900); t=txt('#dp-t'); print(t); ok('divert counts the wind','Wind on the way' in t); sh('div')
        J("Object.assign(SV,{'PLANE LATITUDE':21.1,'PLANE LONGITUDE':115.8,'E:ZULU TIME':33400})"); w(16000); ok('landing worked out by itself',J("!!SkySlate.apps.performance.out.landingenroute&&SkySlate.apps.performance.auto_.lt>0"))
        D="Object.assign(SV,%s)"
        for s in ["{'SEA LEVEL PRESSURE':1020.6,'AMBIENT TEMPERATURE':19,'PLANE LATITUDE':22.25,'PLANE LONGITUDE':113.8,'PLANE HEADING DEGREES TRUE':71,'E:ZULU TIME':34800,'PLANE ALTITUDE':1500,'PLANE ALT ABOVE GROUND':1450,'GROUND VELOCITY':150,'VERTICAL SPEED':-750,'AIRSPEED INDICATED':152,'GEAR HANDLE POSITION':1,'FLAPS HANDLE INDEX':6}","{'PLANE ALT ABOVE GROUND':900,'PLANE ALTITUDE':920,'E:ZULU TIME':34840}","{'PLANE ALT ABOVE GROUND':440,'PLANE ALTITUDE':460,'E:ZULU TIME':34880}","{'PLANE ALT ABOVE GROUND':30,'PLANE ALTITUDE':60,'E:ZULU TIME':34920,'VERTICAL SPEED':-300,'PLANE LATITUDE':22.3043,'PLANE LONGITUDE':113.9001,'PLANE TOUCHDOWN LATITUDE':22.3043,'PLANE TOUCHDOWN LONGITUDE':113.9001,'FUEL TOTAL QUANTITY WEIGHT':6250/0.453592}"]: J(D%s); w(1200)
        J(D%"{'SIM ON GROUND':1,'PLANE TOUCHDOWN NORMAL VELOCITY':-650,'GROUND VELOCITY':130}"); w(1500); J(D%"{'GROUND VELOCITY':0,'BRAKE PARKING POSITION':1,'GENERAL ENG COMBUSTION:1':0,'GENERAL ENG COMBUSTION:2':0,'E:ZULU TIME':35500}"); w(2500)
        J("SkySlate.open('logbook')"); w(300); J("SkySlate.apps.logbook.act.tab.call(SkySlate.apps.logbook,'fl')"); w(400); sh('book','logbook'); act('logbook','tab','rep'); t=txt('#lb-b'); print(t[:500]); ok('report filled in','Plan 08:' in t and 'Against plan' in t and '650 ft/min' in t); act('logbook','rnote'); pg.locator('#rp-i').evaluate("e=>e.value='Turbulence near NOMAN as forecast.'"); dlg('[data-act=rsave]'); act('logbook','rsign'); sign(); t=txt('#lb-b'); ok('note and signature kept','NOMAN as forecast' in t and 'Signed' in t); sh('rep','logbook'); act('logbook','tab','tech'); ok('a hard landing is a defect','Hard landing, 650' in txt('#lb-b'))
    step('fly',fly)
    def own():
        J("window.oc=Coherent.call;Coherent.call=(n,i)=>n==='GET_METAR_BY_IDENT'&&i==='RPVM'?Promise.resolve({icao:i,metarString:'RPVM 220800Z 11013KT 9999 FEW020 27/22 Q1006'}):oc(n,i);0"); J("SkySlate.apps.airports.ic='RPVM';SkySlate.open('airports')"); w(1500); ok('the sim is asked first','1006 hPa' in txt('#ap-b')); J("SV['SEA LEVEL PRESSURE']=1022.4;SkySlate.Wx.lk=0;SkySlate.Wx.ln=0;SkySlate.apps.airports.ic='VHHH';0"); w(1500); J('SkySlate.redraw()'); w(1200); t=txt('#ap-b'); ok('measured where you stand','1022 hPa' in t and 'from your sim' in t); print(txt('#ap-g')); J("SkySlate.goHome()"); w(300)
        J("Object.assign(SV,{'SEA LEVEL PRESSURE':992,'AMBIENT TEMPERATURE':4,'AMBIENT WIND DIRECTION':250,'AMBIENT WIND VELOCITY':22,'GROUND VELOCITY':0});SkySlate.Wx.lk=0;SkySlate.Wx.ln=0;0"); w(2500); ok('sim weather noticed',J("SkySlate.Wx.mode()")=='sim'); print(J("SkySlate.Wx.mine('VHHH')")); J("SkySlate.apps.airports.ic='VHHH';SkySlate.open('airports')"); w(1500); t=txt('#ap-b'); ok('Airports uses it','992 hPa' in t); sh('own'); J("SkySlate.apps.airports.ic='RPVM';SkySlate.redraw()"); w(1800); ok('a forecast when there is no TAF','Open-Meteo' in txt('#ap-f') or 'No official' in txt('#ap-f')); print(txt('#ap-f')); J("SkySlate.apps.settings.tab='app';SkySlate.open('settings')"); w(400); sh('sets')
    step('own',own)
    bad=[l for l in pg.log if ('PAGEERR' in l and 'innerText' not in l and 'PMDGTablet' not in l) or ('[SkySlate]' in l and re.search('app |action|beat|event|failed|icon',l))]; ok('no SkySlate errors',not bad); print(bad[:6]); print(sum(R),'of',len(R)); b.close()
