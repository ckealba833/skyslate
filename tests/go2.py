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
        ok('next step: briefing','briefing' in txt('#sky-nx')); pg.locator('#sky-nx [data-act=next]').click(); w(800); ok('opens Briefing',cur()=='briefing'); home(); ok('next step: load','Load fuel' in txt('#sky-nx')); pg.locator('#sky-nx [data-act=next]').click(); w(1200); sh('ground'); pg.get_by_text('Load now').click(); w(3300); sh('ground2'); ok('fuel and payload match',"matches your plan" in txt('#gr-b'))
        for t in ['Connections','Doors','Vehicles','Service']: pg.locator('#app-ground').get_by_text(t,exact=True).click(); w(700); sh('gr_'+t)
        pg.locator('#app-ground').get_by_text('Doors',exact=True).click(); w(500); pg.locator('#gr-b').get_by_text('Close all').click(); w(1200); ok('doors close','All doors are closed' in txt('#gr-b')); pg.locator('#app-ground').get_by_text('Fuel and payload',exact=True).click(); w(400); pg.locator('#gr-b [data-a=pax]').click(); w(300); sh('gr_edit'); pg.get_by_text('Cancel').click(); home()
    step('ground',flow1)
    def perf():
        ok('next step: performance','takeoff' in txt('#sky-nx')); pg.locator('#sky-nx [data-act=next]').click(); w(6500); pg.locator('[data-act=calc]').click(); w(2000); ok('speeds','132' in txt('#pf-o')); home(); ok('next step: checklist','Before start' in txt('#sky-nx')); pg.locator('#sky-nx [data-act=next]').click(); w(700); ok('right checklist section','Flight deck door' in txt('#ck-b')); sh('check')
        home(); pg.get_by_text('Skip',exact=True).click(); w(300); sh('home3'); tile('ready'); w(1000); sh('ready'); home()
    step('perf',perf)
    def org():
        g=pg.locator('#sky-home [data-tile="divert"]').bounding_box(); t=pg.locator('#sky-home [data-tile="logbook"]').bounding_box(); pg.mouse.move(g['x']+g['width']/2,g['y']+70); pg.mouse.down(); w(750); ok('hold starts editing',J("document.getElementById('sky-home').className")=='edit'); pg.mouse.up(); w(200)
        g=pg.locator('#sky-home [data-tile="divert"]').bounding_box(); t=pg.locator('#sky-home [data-tile="logbook"]').bounding_box(); pg.mouse.move(g['x']+g['width']/2,g['y']+70); pg.mouse.down(); pg.mouse.move(g['x']+80,g['y']+60,steps=3); pg.mouse.move(t['x']+t['width']/2,t['y']+70,steps=8); w(100); sh('dragging'); pg.mouse.up(); w(400); ok('folder made by dropping',J("SkySlate.Home.L.pages[0].some(i=>i.f==='Folder'&&i.a.length===2)")); sh('edit')
        pg.locator('#sky-home').get_by_text('Done').click(); w(300); pg.locator('#sky-home .tile',has_text='Folder').click(); w(400); sh('folder'); pg.locator('#sky-folder [data-tile="logbook"]').click(); w(700); ok('app opens from folder',cur()=='logbook'); pg.locator('#sky-pill').click(); w(500); ok('home bar',cur() is None); J("SkySlate.Home.reset();SkySlate.home()"); w(200)
    step('organise',org)
    def pm():
        pg.locator('#sky-home .tile',has_text='PMDG').click(); w(400); sh('pmdg'); pg.locator('#sky-folder [data-tile="pmdg:efb"]').click(); w(900); ok('stock app opens',J("document.getElementById('sky').classList.contains('pmdg')")); sh('stock'); pg.locator('#sky-pill').click(); w(500); ok('back home',J("document.getElementById('sky-home').style.display")=='block')
    step('pmdg',pm)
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
        for a in ['flight','log','divert']+(['etops'] if FAM=='777' else []): tile(a); w(1500); sh('f_'+a); home()
        J("SkySlate.apps.performance.out.landingenroute={vRef:149}"); D="Object.assign(SV,%s)"
        for s in ["{'PLANE LATITUDE':22.25,'PLANE LONGITUDE':113.8,'PLANE HEADING DEGREES TRUE':71,'E:ZULU TIME':34800,'PLANE ALTITUDE':1500,'PLANE ALT ABOVE GROUND':1450,'GROUND VELOCITY':150,'VERTICAL SPEED':-750,'AIRSPEED INDICATED':155,'GEAR HANDLE POSITION':1,'FLAPS HANDLE INDEX':6}","{'PLANE ALTITUDE':920,'PLANE ALT ABOVE GROUND':900,'E:ZULU TIME':34840}","{'PLANE ALTITUDE':460,'PLANE ALT ABOVE GROUND':440,'E:ZULU TIME':34880,'AIRSPEED INDICATED':181}","{'PLANE ALTITUDE':60,'PLANE ALT ABOVE GROUND':30,'E:ZULU TIME':34920,'VERTICAL SPEED':-300,'PLANE LATITUDE':22.3043,'PLANE LONGITUDE':113.9001,'PLANE TOUCHDOWN LATITUDE':22.3043,'PLANE TOUCHDOWN LONGITUDE':113.9001}"]: J(D%s); w(1300)
        J(D%"{'SIM ON GROUND':1,'PLANE TOUCHDOWN NORMAL VELOCITY':-212,'G FORCE':1.31}"); w(700); J("SV['SIM ON GROUND']=0"); w(400); J("SV['SIM ON GROUND']=1"); w(1500)
        J(D%"{'GROUND VELOCITY':12,'PLANE LATITUDE':22.309,'PLANE LONGITUDE':113.915}"); w(1500); home(); print('step:',txt('#sky-nx')[:60]); J(D%"{'GROUND VELOCITY':0,'BRAKE PARKING POSITION':1,'GENERAL ENG COMBUSTION:1':0,'GENERAL ENG COMBUSTION:2':0,'E:ZULU TIME':35500}"); w(2000); print('step:',txt('#sky-nx')[:60])
        tile('logbook'); w(300); ok('flight saved','212 ft/min' in txt('#app-logbook')); pg.locator('#app-logbook [data-act=see]').first.click(); w(400); t=txt('#sky-dlg'); sh('report'); print(t[:420]); ok('landing coach','bounced once' in t and 'fast' in t and 'runway 07' in t); J("document.querySelector('#sky-dlg [data-act=dlgclose]').click()"); home()
        pg.get_by_text('Skip',exact=True).click(); w(300); ok('turnaround offered','next flight' in txt('#sky-nx')); pg.locator('#sky-nx [data-act=next]').click(); w(300); pg.locator('#sky-dlg').get_by_text('Start next flight').click(); w(3500); ok('next flight starts clean','briefing' in txt('#sky-nx')); sh('turn')
    step('fly',fly)
    bad=[l for l in pg.log if ('PAGEERR' in l and 'innerText' not in l and 'PMDGTablet' not in l) or ('[SkySlate]' in l and re.search('app |action|beat|event|failed',l))]; ok('no SkySlate errors',not bad); print(bad[:6]); print(sum(R),'of',len(R)); b.close()
