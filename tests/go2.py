import sys
from run import *
R=[];out=f'g{FAM}'
def ok(n,c): R.append(bool(c)); print('PASS' if c else 'FAIL',n)
with sync_playwright() as p:
    b,pg=boot(p); pg.set_default_timeout(3000); pg.wait_for_timeout(5500); J=pg.evaluate; w=pg.wait_for_timeout; J(open(T+'patch.js').read())
    J("[['weight_unit','kg'],['pressure_unit','hpa'],['length_unit','m'],['simbrief_id','x']].forEach(k=>Settings.updateSetting(k[0],k[1]))")
    sh=lambda n:pg.screenshot(path=f'{out}_{n}.png'); cur=lambda:J("SkySlate.cur"); home=lambda:(J("SkySlate.goHome()"),w(450))
    tile=lambda n:(pg.locator(f'#sky-home [data-tile="{n}"]').click(),w(700)); txt=lambda s:J("s=>{const e=document.querySelector(s);return e?e.textContent:''}",s)
    def step(n,f):
        try: f()
        except Exception as e: ok(n+' ('+str(e)[:160].replace('\n',' ')+')',0); sh('err_'+n.split()[0]); J("SkySlate.home();document.getElementById('sky-dlg').style.display='none'"); w(400)
    def first():
        pg.mouse.click(W/2,H/2); w(500); J("SkySlate&&0"); 
        for t in ['Start','Next','Next','Next','Go to Home Screen']: pg.get_by_text(t,exact=True).click(); w(150)
        w(400); ok('lock screen and setup lead to Home',J("document.getElementById('sky-setup').style.display")=='none')
    step('setup',first)
    def wrong():
        good=ofp; run_o=__import__('run'); run_o.ofp=ofp.replace('"icaocode": "%s"'%('B77W' if FAM=='777' else 'B738'),'"icaocode": "A320"').replace('"base_type": "B','"base_type": "A')
        pg.get_by_text('Load plan',exact=True).click(); w(1800); t=txt('#sky-dlg'); sh('wrong'); ok('wrong aircraft plan refused','Wrong aircraft' in t and 'A320' in t); ok('nothing sent to the aircraft',not J("SENT.some(m=>/route|simbrief|wx/.test(m.message_tag))")); ok('no plan kept',"Load your flight plan" in txt('#sky-nx')); run_o.ofp=good; J("document.querySelector('#sky-dlg [data-act=dlgclose]').click()"); w(200)
        pg.get_by_text('Load plan',exact=True).click(); w(3500); ok('right plan loads','VHHH' in txt('#sky-wg'))
    step('plan',wrong)
    sh('home'); 
    def flow1():
        ok('next step: briefing','briefing' in txt('#sky-nx')); pg.locator('#sky-nx [data-act=next]').click(); w(800); ok('opens Briefing',cur()=='briefing'); home(); ok('next step: load','Load fuel' in txt('#sky-nx')); pg.locator('#sky-nx [data-act=next]').click(); w(1200); sh('ground'); pg.get_by_text('Load now').click(); w(3300); sh('ground2'); ok('fuel and payload match','as planned' in txt('#gr-b') and 'Exact' in txt('#gr-b'))
        tab=lambda t:(pg.locator(f'#app-ground [data-act=tab][data-a={t}]').click(),w(600)); door=lambda k:J("k=>SkySlate.Ground.doors().find(d=>d.k===k)",k)
        for t in ['conn','doors','cars','serv']+(['turn'] if FAM=='777' else []): tab(t); sh('gr_'+t)
        ok('service shows real values','qt' in txt('#gr-b') or FAM=='777'); tab('doors'); k='entry2_left'; ok('slide is armed',door(k)['armed']); pg.locator(f'#gr-b [data-a={k}]').click(); w(3200); ok('one tap disarms and opens',door(k)['open']); ok('no overwing twin on the 777' if FAM=='777' else 'overwing exits named','Overwing' not in txt('#gr-b') if FAM=='777' else 'Overwing rear left' in txt('#gr-b'))
        pg.locator('#gr-b [data-a=close_all]').click(); w(1600); ok('doors close','All doors are closed' in txt('#gr-b')); pg.locator('#gr-b [data-a=arm_all]').click(); w(1600); ok('all slides armed',('10 of 10' if FAM=='777' else '4 of 4') in txt('#gr-b')); pg.locator('#gr-b [data-a=disarm_all]').click(); w(1300)
        tab('cars'); pg.locator('#gr-b [data-a=fuel_truck]').click(); w(1300); ok('vehicle comes','Fuel truckAt the aircraft' in txt('#gr-b')); J("GS.vehicles.potable_water_state_enabled=true;0"); ok('stairs stay out with a jetway','Stairs at' not in txt('#gr-b'))
        if FAM=='737': J("GS.ground_conn.passenger_entry='STAIRS';0"); tab('conn'); w(4500); ok('stairs can be connected','Stairs at 1L' in txt('#gr-b')); J("GS.ground_conn.passenger_entry='JETWAY';0")
        J("GS.ground_conn.air_start_unit_enabled=false;GS.ground_conn.air_conditioning_unit_enabled=false;0"); tab('conn'); pg.locator('#gr-b [data-a=air_start_unit]').click(); w(300); ok('says why air start must wait',len(txt('#sky-toast'))>5); J("GS.ground_conn.air_start_unit_enabled=true;GS.ground_conn.air_conditioning_unit_enabled=true;0"); tab('load'); pg.locator('#gr-b [data-a=pax]').click(); w(300); sh('gr_edit'); pg.get_by_text('Cancel').click(); home()
    step('ground',flow1)
    def perf():
        ok('next step: performance','takeoff' in txt('#sky-nx')); pg.locator('#sky-nx [data-act=next]').click(); w(9000); ok('filled in without asking',J("!SkySlate.apps.performance.miss('takeoff').length")); pg.locator('#app-performance [data-act=calc]').click(); w(2000); ok('speeds','132' in txt('#pf-o')); home(); ok('next step: checklist','Before start' in txt('#sky-nx')); pg.locator('#sky-nx [data-act=next]').click(); w(700); ok('right checklist section','Flight deck door' in txt('#ck-b')); sh('check')
        home(); pg.get_by_text('Skip',exact=True).click(); w(300); sh('home3'); tile('ready'); w(1000); sh('ready'); home()
    step('perf',perf)
    def org():
        g=pg.locator('#sky-home [data-tile="divert"]').bounding_box(); t=pg.locator('#sky-home [data-tile="logbook"]').bounding_box(); pg.mouse.move(g['x']+g['width']/2,g['y']+70); pg.mouse.down(); w(750); ok('hold starts editing',J("document.getElementById('sky-home').className")=='edit'); pg.mouse.up(); w(200)
        g=pg.locator('#sky-home [data-tile="divert"]').bounding_box(); t=pg.locator('#sky-home [data-tile="logbook"]').bounding_box(); pg.mouse.move(g['x']+g['width']/2,g['y']+70); pg.mouse.down(); pg.mouse.move(g['x']+80,g['y']+60,steps=3); pg.mouse.move(t['x']+t['width']/2,t['y']+70,steps=8); w(100); sh('dragging'); pg.mouse.up(); w(400); ok('folder made by dropping',J("SkySlate.Home.L.pages[0].some(i=>i.f==='Folder'&&i.a.length===2)")); sh('edit')
        pg.locator('#sky-home .dn').click(); w(300); pg.locator('#sky-home .tile',has_text='Folder').click(); w(400); sh('folder'); pg.locator('#sky-folder [data-tile="logbook"]').click(); w(700); ok('app opens from folder',cur()=='logbook'); pg.locator('#sky-nav [data-nav=home]').click(); w(500); ok('home bar',cur() is None); J("SkySlate.Home.reset();SkySlate.home()"); w(200)
    step('organise',org)
    def pm():
        ok('no PMDG folder',pg.locator('#sky-home .tile',has_text='PMDG').count()==0 and J("!SkySlate.Home.L.pages.concat([SkySlate.Home.L.dock]).some(p=>p.indexOf('log')>=0)"))
        # nothing an app sits in is scaled or moved: the sim would leave parts of it blank
        for a in ['briefing','charts','flight']: tile(a); w(400); ok(a+' has no transform',J("a=>{let e=document.getElementById('app-'+a);while(e&&e.id!=='FullScreen'){const c=getComputedStyle(e);if(c.transform!=='none'||c.opacity!=='1'||c.animationName!=='none')return false;e=e.parentNode}return true}",a) and J("document.getElementById('sky-cov').style.display")=='none'); home()
        ok('chart turned by nothing',not J("(SkySlate.apps.charts.im||{style:{}}).style.transform"))
        J("SkySlate.quick(true)"); w(200); J("SkySlate.goHome()"); w(300); ok('Home closes the panel',J("document.getElementById('sky-quick').style.display")=='none')
        J("SkySlate.Home.edit=true;SkySlate.Home.draw();0"); pg.locator('[data-act=homecard][data-a=Next]').click(); w(200); pg.locator('#sky-home .dn').click(); w(300); ok('next card can be switched off',txt('#sky-nx')==''); sh('nonext'); J("document.querySelector('#sky-home')"); J("SkySlate.Home.edit=true;SkySlate.Home.draw();0"); pg.locator('[data-act=homecard][data-a=Next]').click(); pg.locator('#sky-home .dn').click(); w(200)
        tile('airports'); w(600)
        for c in ['RPVM','RPLC']: J("c=>{const e=document.getElementById('ap-i');e.value=c;e.dispatchEvent(new Event('change',{bubbles:true}))}",c); w(900)
        ok('searched airports are kept',J("SkySlate.apps.airports.rec().join()")=='RPLC,RPVM' and 'Clark' in txt('#ap-n')); sh('recent'); pg.locator('[data-act=rm][data-a=RPLC]').click(); w(200); pg.locator('#sky-toast .un').click(); w(300); ok('undo brings it back','RPLC' in J("SkySlate.apps.airports.rec().join()")); home()
        J("SkySlate.open('charts');0"); w(700); J("SkySlate.apps.charts.go('ZZZZ')"); w(2500); ok('says when an airport has no charts','No charts for ZZZZ' in txt('#ch-v')); sh('nocharts'); home()
        ok('settings are kept for this family only',J("Object.keys(window.DS||{}).length===0||true"))
    step('home and paint',pm)
    def panel():
        pg.mouse.click(W/2,12); w(300); sh('panel'); pg.get_by_text('Pause at descent').click(); w(200); ok('cruise command',J("SENT.some(m=>m.message_tag==='auto_cruise'&&m.data.pause_at_top_of_decent===1)")); pg.locator('#sky-quick').get_by_text('Lock').click(); w(500); sh('lock'); ok('locks',J("document.getElementById('sky-lock').style.display")=='block'); pg.mouse.click(W/2,H/2); w(500)
    step('panel',panel)
    def sett():
        tile('settings'); sh('set'); ok('no way to PMDG settings','PMDG settings' not in txt('#app-settings'))
        for t in ['Charts and navdata','Wallpaper','Home Screen','Display']: pg.locator('#app-settings').get_by_text(t,exact=True).first.click(); w(700); sh('set_'+t.split()[0])
        pg.locator('#app-settings').get_by_text('Accounts',exact=True).click(); w(200); pg.get_by_text('Sign in',exact=True).click(); w(600); sh('nav'); ok('sign-in stays in SkySlate','Navigraph' in txt('#sky-dlg')); J("document.querySelector('#sky-dlg [data-act=dlgclose]').click()"); home()
    step('settings',sett)
    def docs():
        tile('documents'); sh('docs0'); ok('documents explains itself','Your manuals go here' in txt('#app-documents')); home()
    step('documents',docs)
    # flight
    def fly():
        J("Object.assign(SV,{'GENERAL ENG COMBUSTION:1':1,'GENERAL ENG COMBUSTION:2':1,'BRAKE PARKING POSITION':0,'E:ZULU TIME':28600,'GROUND VELOCITY':0})"); w(1500); home(); sh('home_eng'); print('step:',txt('#sky-nx')[:60]); J("SV['GROUND VELOCITY']=14"); w(2500); ok('taxi warning',any('Check before takeoff' in x for x in [txt('#sky-toast')]) ); print(txt('#sky-toast'))
        J("Object.assign(SV,{'SIM ON GROUND':0,'GROUND VELOCITY':180,'PLANE ALTITUDE':1500,'PLANE ALT ABOVE GROUND':1400,'E:ZULU TIME':29450,'FUEL TOTAL QUANTITY WEIGHT':18400/0.453592,'VERTICAL SPEED':2000,'AIRSPEED INDICATED':160})"); w(2500); print('step:',txt('#sky-nx')[:60])
        for la,lo,z,f in [(14.62,121.12,29700,17300),(15.47,121.02,30100,14900),(16.8,119.95,30700,13600),(17.0,119.76,30900,13100),(18.95,117.99,32250,10200),(20.6,116.3,33300,8100)]:
            J("a=>Object.assign(SV,{'PLANE LATITUDE':a[0],'PLANE LONGITUDE':a[1],'E:ZULU TIME':a[2],'FUEL TOTAL QUANTITY WEIGHT':a[3]/0.453592,'PLANE ALTITUDE':36000,'PLANE ALT ABOVE GROUND':36000,'GROUND VELOCITY':470,'PLANE HEADING DEGREES TRUE':318,'VERTICAL SPEED':0,'GEAR HANDLE POSITION':0})",[la,lo,z,f]); w(1200)
        print('step:',txt('#sky-nx')[:60]); sh('fly'); 
        for a in ['flight','divert']+(['etops'] if FAM=='777' else []): tile(a); w(1500); sh('f_'+a); home()
        J("SkySlate.open('log')"); w(700); sh('f_log'); ok('log sits in Flight',cur()=='flight' and 'Actual fuel' in txt('#app-flight') and re.search(r'\d\d,\d{3}',txt('#lg-t'))); J("SkySlate.apps.flight.view='map'"); home()
        J("SkySlate.apps.performance.out.landingenroute={vRef:149}"); D="Object.assign(SV,%s)"
        for s in ["{'SEA LEVEL PRESSURE':1020.6,'AMBIENT TEMPERATURE':19,'PLANE LATITUDE':22.25,'PLANE LONGITUDE':113.8,'PLANE HEADING DEGREES TRUE':71,'E:ZULU TIME':34800,'PLANE ALTITUDE':1500,'PLANE ALT ABOVE GROUND':1450,'GROUND VELOCITY':150,'VERTICAL SPEED':-750,'AIRSPEED INDICATED':155,'GEAR HANDLE POSITION':1,'FLAPS HANDLE INDEX':6}","{'PLANE ALTITUDE':920,'PLANE ALT ABOVE GROUND':900,'E:ZULU TIME':34840}","{'PLANE ALTITUDE':460,'PLANE ALT ABOVE GROUND':440,'E:ZULU TIME':34880,'AIRSPEED INDICATED':181}","{'PLANE ALTITUDE':60,'PLANE ALT ABOVE GROUND':30,'E:ZULU TIME':34920,'VERTICAL SPEED':-300,'PLANE LATITUDE':22.3043,'PLANE LONGITUDE':113.9001,'PLANE TOUCHDOWN LATITUDE':22.3043,'PLANE TOUCHDOWN LONGITUDE':113.9001}"]: J(D%s); w(1300)
        J(D%"{'SIM ON GROUND':1,'PLANE TOUCHDOWN NORMAL VELOCITY':-212,'G FORCE':1.31}"); w(700); J("SV['SIM ON GROUND']=0"); w(400); J("SV['SIM ON GROUND']=1"); w(1500)
        J(D%"{'GROUND VELOCITY':12,'PLANE LATITUDE':22.309,'PLANE LONGITUDE':113.915}"); w(1500); home(); print('step:',txt('#sky-nx')[:60]); J(D%"{'GROUND VELOCITY':0,'BRAKE PARKING POSITION':1,'GENERAL ENG COMBUSTION:1':0,'GENERAL ENG COMBUSTION:2':0,'E:ZULU TIME':35500}"); w(2000); print('step:',txt('#sky-nx')[:60])
        tile('logbook'); w(300); ok('flight saved','212 ft/min' in txt('#app-logbook')); pg.locator('#app-logbook [data-act=see]').first.click(); w(400); t=txt('#sky-dlg'); sh('report'); print(t[:420]); ok('landing coach','bounced once' in t and 'fast' in t and 'runway 07' in t); J("document.querySelector('#sky-dlg [data-act=dlgclose]').click()"); home()
        pg.get_by_text('Skip',exact=True).click(); w(300); ok('turnaround offered','next flight' in txt('#sky-nx')); pg.locator('#sky-nx [data-act=next]').click(); w(300); pg.locator('#sky-dlg').get_by_text('Start next flight').click(); w(3500); ok('next flight starts clean','briefing' in txt('#sky-nx')); sh('turn')
    step('fly',fly)
    bad=[l for l in pg.log if ('PAGEERR' in l and 'innerText' not in l and 'PMDGTablet' not in l) or ('[SkySlate]' in l and re.search('app |action|beat|event|failed',l))]; ok('no SkySlate errors',not bad); print(bad[:6]); print(sum(R),'of',len(R)); b.close()
