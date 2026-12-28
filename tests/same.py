# the same figure on every page, and faults that were fixed: python3 same.py 777|737
import json as _j
from run import *
import run,mvt
R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else str(m)[:600],flush=True)
AP=mvt.airport(14.509,121.02,57,3737,1,'C')+mvt.airport(22.309,113.915,71,3800,-1,'J')
def rt(r):
    u=r.request.url
    if 'openfreemap' in u:
        H={'Access-Control-Allow-Origin':'*'}
        if u.endswith('/planet'): return r.fulfill(body='{"tiles":["https://tiles.openfreemap.org/planet/x/{z}/{x}/{y}.pbf"]}',headers=H)
        z,x,y=[int(q) for q in u.split('.pbf')[0].split('/')[-3:]]; return r.fulfill(body=mvt.tile(z,x,y,AP),headers=H)
    return route(r)
o=_j.loads(run.ofp)
for i,f in enumerate(o['navlog']['fix']): f['mora']=str([60,117,117,117,20,20,20,20,47,47][i]); f['wind_data']={'level':[dict(altitude=str(h),wind_dir='140',wind_spd='20',oat='-50') for h in(24000,34000,45000)]}
o['impacts']={}; run.ofp=_j.dumps(o)
with sync_playwright() as p:
    run.route=route; b=p.chromium.launch(); pg=b.new_page(viewport=dict(width=W,height=H)); log=[]; pg.on('pageerror',lambda e:log.append(str(e)[:300]) if 'SkySlate' in str(e.stack) else None); pg.on('console',lambda m:log.append(m.text[:400]) if 'SkySlate' in m.text and re.search('action|event|beat|failed',m.text) else None); pg.route('**/*',rt); pg.goto('http://t.local/')
    pg.set_default_timeout(3000); J=pg.evaluate; w=pg.wait_for_timeout; w(5500); J(open(T+'patch.js').read()); J("[['weight_unit','kg'],['pressure_unit','hpa'],['length_unit','m'],['simbrief_id','x']].forEach(k=>Settings.updateSetting(k[0],k[1]));0")
    txt=lambda s:J("s=>{const e=document.querySelector(s);return e?e.textContent:''}",s); pg.mouse.click(W/2,H/2); w(400); J("document.getElementById('sky-setup').style.display='none';SkySlate.open('flight')"); w(300); J("document.querySelector('[data-act=loadplan]').click()"); w(3000)
    N=lambda x:f'{round(x):,}'; q=J("(()=>{const p=SkySlate.Plan.p;return [p.wt.tow,p.wt.lw,p.wt.zfw,p.fuel.ramp,p.fuel.taxi,p.fuel.trip]})()"); tow,lw,zfw,ramp,taxi,trip=q
    # 1,500 kg more, asked for by the captain
    J("SkySlate.Store.set('fl-fin',{add:1500});0"); J("SkySlate.apps.flight.view='map';SkySlate.redraw?0:0;SkySlate.goHome();SkySlate.open('flight')"); w(900); t=txt('#app-flight'); ok('extra fuel: Flight',N(tow+1500) in t and N(lw+1500) in t and N(ramp+1500) in t,t[:700])
    J("SkySlate.open('briefing');SkySlate.apps.briefing.act.tab.call(SkySlate.apps.briefing,'sum')"); w(900); t=txt('#app-briefing'); ok('extra fuel: Briefing',N(tow+1500) in t and N(lw+1500) in t and N(ramp+1500) in t,t[:700])
    J("SkySlate.Store.set('fl-fin',{});0")
    # aboard, 700 kg more than planned
    ld=lambda z,f:J("a=>{const L=.453592;Object.assign(SV,{'L:ZFW_Lvar':a[0]/L,'L:GW_Lvar':(a[0]+a[1])/L,'TOTAL WEIGHT':(a[0]+a[1])/L,'FUEL TOTAL QUANTITY WEIGHT':a[1]/L});GS.weight_balance.fuel_total_lbs=a[1]/L;SkySlate.query(true)}",[z,f]); ld(zfw,ramp+700); w(3000); L=J("SkySlate.Plan.landWt()"); ok('landing weight follows the fuel aboard',abs(L-(zfw+ramp+700-taxi-trip))<3,L)
    J("SkySlate.open('ground');SkySlate.apps.ground.act.tab.call(SkySlate.apps.ground,'sheet')"); w(700); ok('load sheet: same landing weight',N(L) in txt('#gr-b'),txt('#gr-b')); J("SkySlate.apps.ground.act.tab.call(SkySlate.apps.ground,'load')"); w(700); ok('weight and balance: same landing weight',N(L) in txt('#gr-b'),txt('#gr-b')[-400:])
    J("SkySlate.open('briefing');SkySlate.apps.briefing.act.tab.call(SkySlate.apps.briefing,'card');SkySlate.Next.Card.side='a'"); w(1600); t=txt('#br-b'); ok('briefing card: same landing weight',N(L) in t,t)
    J("SkySlate.Next.Card.side=null"); w(1300); t=txt('#br-b'); ok('safe altitude near the airport counts the whole leg','11,700 ft' in t,t)
    # the runway changes after the taxi route was made
    J("SkySlate.Next.AMap.open('RPLL')"); w(2500); J("SkySlate.Next.AMap.save({i:'RPLL',r:['C'],d:[]});SkySlate.Next.AMap.tick()"); ok('taxi route to the plan runway','06' in txt('#am-s')); J("SkySlate.Plan.setRw(SkySlate.Plan.p.dep,'24')"); w(1300); ok('it follows the runway you choose',J("SkySlate.Next.AMap.T().rw")=='24' and 'C24' in txt('#am-s').replace(' ',''),txt('#am-s'))
    J("SkySlate.apps.airports.act.mvpen()"); J("SkySlate.goHome()"); w(300); ok('the pencil goes down when you leave',J("SkySlate.Next.AMap.pen===false&&SkySlate.Next.AMap.m.pen===null")); J("SkySlate.Next.AMap.open('RPLL')"); w(1500); ok('and the map is drawn again',J("!!SkySlate.Next.AMap.m.eL.querySelector('path')")); J("SkySlate.Plan.setRw(SkySlate.Plan.p.dep,null);SkySlate.goHome()")
    # weather
    J("window.oh=SkySlate.Wx.have;0"); now=lambda m:J("m=>{SkySlate.Wx.have=()=>m;return SkySlate.Next.Ice.now()}",m)
    for m,e in [('RPLL 220700Z 01009KT 9999 -RA BKN020 04/02 Q1002','Rain'),('RPLL 220700Z 01009KT 9999 BKN020 M02/M04 Q1002 TEMPO 1500 SN','Nothing is falling'),('KPLB 220700Z 01009KT 9999 BKN020 M02/M04 Q1002','Nothing is falling'),('METAR KPLB 220700Z 01009KT 9999 BKN020 M02/M04 Q1002','Nothing is falling'),('EGRR 220700Z 01009KT 3000 FZFG M02/M02 Q1002','Freezing fog'),('EGRR 220700Z 01009KT 3000 PL M02/M02 Q1002','Ice pellets')]: x=now(m); ok('de-icing reads '+m[:46],x and x[1].startswith(e),x)
    J("SkySlate.Wx.have=oh;0")
    # levels this aircraft can reach
    J("SkySlate.Plan.p.fl=37000;SkySlate.apps.flight.view='best';SkySlate.open('flight')"); w(900); H_=J("SkySlate.Next.Best.rows()"); mx=max(x['h'] for x in H_['l']); ok('no level above the ceiling',mx==(41000 if FAM=='737' else 43000),mx); J("SkySlate.Plan.p.fl=36000;0")
    # the exit
    J("SkySlate.open('performance');SkySlate.apps.performance.fill('landingenroute')"); w(5000); J("SkySlate.apps.performance.act.tab.call(SkySlate.apps.performance,'exit')"); w(2500)
    J("(()=>{const E=SkySlate.Next.Exit;E.R={k:E.key(),st:'',l:[['1',3100],['2',2500],['3',2050],['4',1700]].map(x=>({v:x[0],n:x[0],d:x[1],a:3800,r:140}))}})()"); v=J("(()=>{const P=SkySlate.apps.performance;P.choose('autobrakes','2','landingenroute');return SkySlate.Next.Exit.mine()})()"); J("SkySlate.apps.performance.out.landingenroute={vRef:141};SkySlate.open('briefing');SkySlate.Next.Card.side='a'"); w(1600); t=txt('#br-b'); ok('briefing card: the exit of Runway exit',v and 'Exit'+v in t,(v,t[:300])); ok('and the VREF of Performance','Vref141' in t,t[:200])
    J("SkySlate.Store.set('fl-rw',{});SkySlate.apps.performance.act.clr.call(Object.assign(SkySlate.apps.performance,{tab:'landingenroute'}))"); w(500); ok('no old exit once the landing is cleared',J("SkySlate.Next.Exit.mine()")=='' )
    # clear the flight while the exits are being calculated
    J("SkySlate.apps.performance.fill('landingenroute')"); w(5000); J("SkySlate.Next.Exit.run();0"); w(150); J("SkySlate.apps.performance.wipe();0"); w(1500); ok('clearing stops the calculation',J("SkySlate.apps.performance.busy")==None and J("SkySlate.Next.Exit.R")==None)
    # the load sheet is what you signed, also in the air
    ld(zfw,ramp); w(3000); J("(()=>{const N=SkySlate.Next,o=N.Sheet.get();SkySlate.Store.set('fl-lso',o);SkySlate.Store.set('fl-ls',{s:[[[10,10],[90,60]]],t:28000,z:o.z,f:SV['FUEL TOTAL QUANTITY WEIGHT']*.453592,e:1})})()"); J("SkySlate.open('ground');SkySlate.apps.ground.act.tab.call(SkySlate.apps.ground,'sheet')"); w(700); T0=txt('#gr-b'); ok('signed',N(zfw+ramp-taxi) in T0,T0)
    J("Object.assign(SV,{'GENERAL ENG COMBUSTION:1':1,'GENERAL ENG COMBUSTION:2':1,'BRAKE PARKING POSITION':0,'GROUND VELOCITY':14})"); w(1500); ld(zfw,ramp-taxi); J("Object.assign(SV,{'SIM ON GROUND':0,'GROUND VELOCITY':200,'PLANE ALTITUDE':3000,'PLANE ALT ABOVE GROUND':2900})"); w(2500); ld(zfw,ramp-taxi-2000); w(2500); t=txt('#gr-b'); ok('it does not change in the air',N(zfw+ramp-taxi) in t and 'you took off with' in t and 'have changed' not in t and 'Last minute' not in t,t); pg.screenshot(path=f'/tmp/w/s{FAM}_sheet.png')
    J("SkySlate.Store.set('fl-ls',{});SkySlate.Store.set('fl-lso',{})"); w(1500); ok('never signed: it says so','already taken off' in txt('#gr-b'),txt('#gr-b'))
    ok('no script errors',not log,log[:6]); print(sum(R),'of',len(R)); b.close()
