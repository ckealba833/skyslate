# faults seen in the real sim on 28 December 2026: python3 sim.py 777|737
import json as _j
from run import *
import run,mvt
R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else str(m)[:700],flush=True)
AP=mvt.airport(14.509,121.02,57,3737,1,'C')+mvt.airport(22.309,113.915,71,3800,-1,'J')+[('taxiway','General Aviation',2,[(14.52,121.03),(14.521,121.031)]),('taxiway','Taxiway K',2,[(14.522,121.03),(14.523,121.031)])]
def rt(r):
    u=r.request.url
    if 'openfreemap' in u:
        H={'Access-Control-Allow-Origin':'*'}
        if u.endswith('/planet'): return r.fulfill(body='{"tiles":["https://tiles.openfreemap.org/planet/x/{z}/{x}/{y}.pbf"]}',headers=H)
        z,x,y=[int(q) for q in u.split('.pbf')[0].split('/')[-3:]]; return r.fulfill(body=mvt.tile(z,x,y,AP),headers=H)
    return route(r)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport=dict(width=W,height=H)); log=[]; pg.on('pageerror',lambda e:log.append(str(e)[:300]) if 'SkySlate' in str(e.stack) else None); pg.on('console',lambda m:log.append(m.text[:400]) if 'SkySlate' in m.text and re.search('action|event|beat|failed',m.text) else None); pg.route('**/*',rt); pg.goto('http://t.local/')
    pg.set_default_timeout(3000); J=pg.evaluate; w=pg.wait_for_timeout; w(5500); J(open(T+'patch.js').read()); J("[['weight_unit','kg'],['pressure_unit','hpa'],['length_unit','m'],['simbrief_id','x']].forEach(k=>Settings.updateSetting(k[0],k[1]));0")
    txt=lambda s:J("s=>{const e=document.querySelector(s);return e?e.textContent:''}",s); pg.mouse.click(W/2,H/2); w(400); J("document.getElementById('sky-setup').style.display='none';SkySlate.open('flight')"); w(300); J("document.querySelector('[data-act=loadplan]').click()"); w(3000)
    N=lambda x:f'{round(x):,}'; tow,lw,zfw,ramp,taxi,trip=J("(()=>{const p=SkySlate.Plan.p;return [p.wt.tow,p.wt.lw,p.wt.zfw,p.fuel.ramp,p.fuel.taxi,p.fuel.trip]})()")
    ld=lambda z,f:J("a=>{const L=.453592;Object.assign(SV,{'L:ZFW_Lvar':a[0]/L,'L:GW_Lvar':(a[0]+a[1])/L,'TOTAL WEIGHT':(a[0]+a[1])/L,'FUEL TOTAL QUANTITY WEIGHT':a[1]/L});GS.weight_balance.fuel_total_lbs=a[1]/L;SkySlate.query(true)}",[z,f])
    tabs=lambda a:J("a=>[].map.call(document.querySelectorAll('#app-'+a+' .hdr .seg')[0].querySelectorAll('button'),x=>x.textContent)",a); tab=lambda a,t:J("a=>{SkySlate.open(a[0]);const A=SkySlate.apps[a[0]];A.act.tab.call(A,a[1])}",[a,t])
    # tabs
    xs=[]
    for v in('map','log','wx','safe','best'): J("v=>{const A=SkySlate.apps.flight;A.act.view.call(A,v)}",v); w(500); xs.append(J("Math.round(document.querySelector('#app-flight .hdr .seg').getBoundingClientRect().left)"))
    ok('Flight: the tabs do not move',max(xs)-min(xs)<2,xs); ok('Flight: the header fits',J("(()=>{const h=document.querySelector('#app-flight .hdr');return h.scrollWidth<=h.clientWidth+1&&h.getBoundingClientRect().height<130})()"),J("document.querySelector('#app-flight .hdr').getBoundingClientRect().height")); pg.screenshot(path=f'/tmp/w/m{FAM}_best.png')
    J("(()=>{const A=SkySlate.apps.flight;A.act.view.call(A,'map')})()"); w(900); ok('Flight map: Airport map button on the ground','Airport map' in txt('#fl-styles'),txt('#fl-styles')); ok('average wind in words',re.search(r'\d{3} at \d+ kt',txt('#app-flight')),txt('#app-flight')[-300:]); pg.screenshot(path=f'/tmp/w/m{FAM}_map.png')
    J("document.querySelector('#fl-styles [data-act=amap]').click()"); w(3000); ok('and it opens your airport','RPLL' in txt('#app-airports') and 'Airport map' in txt('#app-airports'))
    # the whole taxi route
    end=lambda refs:J("""r=>{const A=SkySlate.Next.AMap;A.save({i:'RPLL',r:r,d:[]});A.tick();const L=A.L,q=A.G.rw.filter(x=>x.a.id===A.rwy()||(x.b&&x.b.id===A.rwy()))[0],e=L&&L[L.length-1],o=e&&A.G.on(q,e[0],e[1]),al=o&&(q.a.id===A.rwy()?o.al:-o.al);let s=0;for(let i=1;L&&i<L.length;i++)s+=Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]);return e?[Math.round(al+q.len/2),Math.round(Math.abs(o.ac)),Math.round(s)]:null}""",refs)
    e=end(['C']); ok('taxi route C goes to the start of the runway',e and e[0]<120 and e[2]>600,e); pg.screenshot(path=f'/tmp/w/m{FAM}_taxi.png'); e=end(['C','C4']); ok('an exit you name yourself is used',e and 1350<e[0]<1650,e); J("SkySlate.Plan.setRw(SkySlate.Plan.p.dep,'24')"); e=end(['C']); ok('also for the other direction',e and e[0]<120,e); J("SkySlate.Plan.setRw(SkySlate.Plan.p.dep,null)"); end([])
    g=J("SkySlate.Next.AMap.G.ways.map(x=>x.r)"); ok('short taxiway names','K' in g and not [x for x in g if len(x)>4],set(g))
    # empty aircraft
    ld(zfw*.8,ramp*.8); w(3000); tab('ground','sheet'); w(700); s=txt('#gr-b'); lb=zfw*.8+ramp*.8-taxi-trip; ok('load sheet: as it stands',N(lb) in s,(N(lb),s)); tab('ground','load'); w(900); g=txt('#gr-b'); ok('weight and balance shows the same',N(lb) in g and N(zfw*.8+ramp*.8-taxi) in g,g[-300:]); fu=N(ramp*.8); ok('one figure for the fuel aboard',fu in g,(fu,g[:300]))
    tab('ground','sheet'); w(500); J("document.querySelector('#app-ground [data-act=lssign]').click()"); w(400); ok('asks before an empty aircraft is signed','Not loaded like your plan' in txt('#sky-dlg'),txt('#sky-dlg')); J("document.querySelector('#sky-dlg [data-act=dlgclose]').click()")
    J("(()=>{const P=SkySlate.apps.performance;SkySlate.open('performance');P.out={};P.act.tab.call(P,'takeoff');P.fill('takeoff')})()"); w(5000); t=txt('#app-performance'); ok('takeoff: the planned weight, and it says so',(N(tow) in t or N(tow*2.20462) in t) and 'Planned' in t and 'Not loaded yet' in t,t); ok('and in clear words','OPTIMUM' not in t and 'hpa' not in t,t); pg.screenshot(path=f'/tmp/w/m{FAM}_perf.png')
    J("SkySlate.apps.performance.act.calc.call(SkySlate.apps.performance)"); w(2500); J("(()=>{const P=SkySlate.apps.performance;P.out.takeoff=P.out.takeoff||{v1:150,vR:153,v2:159,flaps:5,rtg:3,n1:89.9,trim:4.25,selTemp:45,accelHeight:1500,weightLb:%f/.453592};P.busy=null;P.show()})()"%tow); w(500); t=txt('#app-performance'); ok('no trim for an empty aircraft','After loading' in t and J("SkySlate.apps.performance.trim()")==None,t); pg.screenshot(path=f'/tmp/w/m{FAM}_perf2.png')
    J("SkySlate.open('ready')"); J("(()=>{const A=SkySlate.apps.ready;A.act.tab.call(A,'xc')})()"); w(900); t=txt('#xc-b'); ok('cross-check does not say it agrees','Not loaded yet' in t,t)
    tab('briefing','card'); J("SkySlate.Next.Card.side='t'"); w(1500); t=txt('#br-b'); ok('briefing card: thrust with its rating',re.search(r'Thrust(TO|Full)',t),t[:300]); pg.screenshot(path=f'/tmp/w/m{FAM}_card.png')
    # loaded
    ld(zfw,ramp); w(3000); J("(()=>{const P=SkySlate.apps.performance;SkySlate.open('performance');P.act.tab.call(P,'takeoff')})()"); w(900); ok('it asks for a new calculation','the aircraft is loaded now' in txt('#pf-w'),txt('#pf-w'))
    J("SkySlate.apps.performance.out={};SkySlate.apps.performance.fill('takeoff')"); w(5000); t=txt('#app-performance'); v=J("SkySlate.apps.performance.val('weight','t','takeoff')"); ok('takeoff weight without the taxi fuel',(N(tow) in t or N(tow*2.20462) in t) and 'Planned' not in t,(v,N(tow),t[:500])); tab('ground','sheet'); w(700); ok('the same as the load sheet',N(tow) in txt('#gr-b'),txt('#gr-b'))
    # threats, words, names
    J("(()=>{const N=SkySlate.Plan.ofp;const a=SkySlate.Next.AMap;a.sh={};a.sf=null})()"); r=J("(()=>{const o=SkySlate.Next.AMap.shutAt('RPLL');return Object.keys(o).map(k=>[k,!!o[k].part])})()"); th=J("SkySlate.Next.Thr?SkySlate.Next.Thr.list()[0].map(x=>x[3]):null"); print('   closed',r,th)
    P=J("""['PORTION OF TWY L (ABM REMOTE PRKG APN T2) CLSD DUE WIP. RMK: PRESENCE OF MEN AND EQPT.','EXER CAUTION WHEN TAX TWY Y DUE TO PRESENCE OF POTHOLES.','TWY P3 CLSD DUE WIP (CONST OF TWY).'].map(x=>SkySlate.Next.words(x))"""); print('  ',P); ok('NOTAMs without codes',not re.search(r'\b(exer|tax|eqpt|abm|rmk|const|apn)\b',' '.join(P)),P)
    ok('doors and vehicles have their own names',J("[SkySlate.Next.Ground.name('bulk_cargo'),SkySlate.Next.Ground.name('bulk_cargo',1)].join()")=='Bulk cargo,Bulk cargo loader')
    tab('ground','doors'); w(1200); pg.screenshot(path=f'/tmp/w/m{FAM}_doors.png'); print('  ',tabs('ground')); tab('briefing','sum'); w(900); print('  ',tabs('briefing')); J("SkySlate.open('logbook')"); w(400); print('  ',tabs('logbook')); J("SkySlate.open('airports')"); w(400); J("SkySlate.Next.AMap.off();SkySlate.goHome();SkySlate.open('airports')"); w(1500); pg.screenshot(path=f'/tmp/w/m{FAM}_ap.png'); J("SkySlate.goHome()"); w(800); pg.screenshot(path=f'/tmp/w/m{FAM}_home.png')
    ok('no script errors',not log,log[:6]); print(sum(R),'of',len(R)); b.close()
