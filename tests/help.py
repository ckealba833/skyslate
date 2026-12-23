# Takes the pictures for the Help page: python3 help.py 777|737|dc6. The aircraft, the chart and the map tiles are made up.
import sys,os,io,math,json,re
F=sys.argv[1]; OUT=os.path.dirname(os.path.realpath(__file__))+'/../mgr/assets/help/' if not os.environ.get('HELP') else os.environ['HELP']+'/'
from PIL import Image,ImageDraw,ImageFont
def save(png,n,box=None,size=(640,400)):
    im=Image.open(io.BytesIO(png)).convert('RGB')
    if box: im=im.crop(box)
    k=size[0]/im.width; im=im.resize((size[0],round(im.height*k)),Image.LANCZOS); im=im.crop((0,0,size[0],min(im.height,size[1]))); im.save(OUT+f'{F}-{n}.jpg',quality=80,optimize=True,progressive=True)
def sample():
    im=Image.new('RGB',(1200,1700),'white');d=ImageDraw.Draw(im);f=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',s)
    d.rectangle((40,40,1160,1660),outline='#222',width=4);d.text((70,64),'SAMPLE CHART',fill='#222',font=f(46));d.text((70,124),'Airport, ground',fill='#555',font=f(28));d.line((40,180,1160,180),fill='#222',width=3)
    d.rectangle((40,182,1160,1658),fill='#eef0ea',outline='#222',width=3)
    import random;random.seed(3)
    for x0,y0,x1,y1,n in((190,520,1040,360,'07L 25R'),(150,1420,1050,1240,'07R 25L')):
        d.line((x0,y0,x1,y1),fill='#333',width=44);d.line((x0,y0,x1,y1),fill='#fff',width=3);d.text((x0-30,y0-86),n,fill='#222',font=f(26))
        d.line((x0,y0+110,x1,y1+110),fill='#9aa7b4',width=24);d.line((x0,y0-0+190,x1,y1+190),fill='#9aa7b4',width=20) if y0<900 else None
        for i in range(6): t=i/5;d.line((x0+(x1-x0)*t,y0+(y1-y0)*t,x0+(x1-x0)*t+20,y0+(y1-y0)*t+110),fill='#9aa7b4',width=18)
    d.polygon([(330,860),(900,760),(930,930),(360,1030)],fill='#cfd6dc',outline='#666');d.text((520,870),'TERMINAL 1',fill='#333',font=f(30))
    for i in range(9): x=370+i*62;d.line((x,1022-i*11,x+8,1066-i*11),fill='#666',width=8);d.text((x-6,1074-i*11),str(20+i),fill='#333',font=f(20))
    b=io.BytesIO();im.save(b,'PNG');return b.getvalue()
if F=='dc6':
    import dc6
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        exec(open(os.path.dirname(os.path.abspath(__file__))+'/help_dc6.py').read())
else:
    sys.argv=[sys.argv[0],F]; import run; from run import *
    def dec(s):
        i=la=lo=0;o=[]
        while i<len(s):
            v=[]
            for _ in(0,1):
                r=sh=0
                while True:
                    c=ord(s[i])-63;i+=1;r|=(c&31)<<sh;sh+=5
                    if c<32: break
                v.append(~(r>>1) if r&1 else r>>1)
            la+=v[0];lo+=v[1];o.append((la,lo))
        return o
    M=open(os.path.dirname(os.path.realpath(__file__))+'/../dc6/mapdata.js',encoding='utf-8').read() if os.path.exists(os.path.dirname(os.path.realpath(__file__))+'/../dc6/mapdata.js') else open('/home/claude/repo-skyslate/dc6/mapdata.js').read()
    J0={'coast':json.JSONDecoder().raw_decode(M[M.index('"coast":')+8:])[0]}; C=[dec(x if isinstance(x,str) else x[0]) for x in J0['coast']]; m=max(abs(v) for c in C for q in c for v in q); K=180/m if m>1000 else 1; swap=max(abs(q[0]) for c in C for q in c)>max(abs(q[1]) for c in C for q in c)
    C=[[(q[0]*K,q[1]*K) if swap else (q[1]*K,q[0]*K) for q in c] for c in C]; print('coast',len(C),K,swap)
    def tilepic(z,x,y):
        im=Image.new('RGB',(512,512),'#1b2a38');d=ImageDraw.Draw(im);n=2**z*512
        for c in C:
            q=[((lo+180)/360*n-x*512,(.5-math.log(math.tan(math.pi/4+math.radians(max(-84,min(84,la)))/2))/(2*math.pi))*n-y*512) for lo,la in c]
            if len(q)>2 and max(a for a,_ in q)>=0 and min(a for a,_ in q)<=512 and max(b for _,b in q)>=0 and min(b for _,b in q)<=512: d.polygon(q,fill='#33414a',outline='#566773')
        b=io.BytesIO();im.save(b,'JPEG',quality=88);return b.getvalue()
    run.CH=sample(); o_route=run.route
    def route2(r):
        u=r.request.url;g=re.search(r'maps\.pmdg\.com/styles/[^/]+/(\d+)/(\d+)/(\d+)',u)
        if g: return r.fulfill(body=tilepic(*map(int,g.groups())),content_type='image/jpeg')
        if 'metar.vatsim' in u and 'RCTP' in u: return r.fulfill(body='RCTP 220700Z 03014KT 9999 FEW020 M04/M09 Q1026',headers={'Access-Control-Allow-Origin':'*'})
        if 'vatsim-data' in u: return r.fulfill(body=json.dumps({'controllers':[{'callsign':'VHHH_'+a,'frequency':b,'facility':4} for a,b in(('DEL','122.150'),('GND','121.600'),('TWR','118.200'),('APP','119.100'))],'atis':[{'callsign':'VHHH_ATIS','text_atis':['HONG KONG INFORMATION KILO. RUNWAY 07L FOR LANDING, 07R FOR DEPARTURE. WIND 050 AT 12.']}]}),headers={'Access-Control-Allow-Origin':'*'})
        g=re.search(r'/docs/(d\d)/',u)
        if g:
            im=Image.new('RGB',(600,800),'white');d=ImageDraw.Draw(im);ft=lambda z:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',z);c={'d1':('#0b3a6e','Aircraft\nmanual'),'d2':('#7a2e2e','My\nprocedures'),'d3':('#2f5d3a','Airport\nnotes')}[g.group(1)]
            d.rectangle((0,0,600,250),fill=c[0]);d.multiline_text((46,60),c[1],fill='white',font=ft(56));[d.rectangle((46,320+i*44,46+(500 if i%4<3 else 300),334+i*44),fill='#d5d9de') for i in range(10)]
            b=io.BytesIO();im.save(b,'JPEG');return r.fulfill(body=b.getvalue(),content_type='image/jpeg')
        return o_route(r)
    run.route=route2
    with sync_playwright() as p:
        b,pg=run.boot(p); pg.set_default_timeout(4000); w=pg.wait_for_timeout; J=pg.evaluate; w(5500); J(open(T+'patch.js').read()); S=lambda n,box=None:(J("document.getElementById('sky-toast').innerHTML=''"),w(60),save(pg.screenshot(),n,box)); op=lambda n,t=900:(J("n=>SkySlate.open(n)",n),w(t)); home=lambda:(J("SkySlate.goHome()"),w(500)); close=lambda:J("document.getElementById('sky-dlg').style.display='none'")
        J("[['weight_unit','kg'],['pressure_unit','hpa'],['length_unit','m'],['simbrief_id','x']].forEach(k=>Settings.updateSetting(k[0],k[1]))"); J("SV['E:TIME OF DAY']=1"); w(1200); pg.mouse.click(W/2,H/2); w(500)
        for t in ['Start','Next','Next','Next','Go to Home Screen']: pg.get_by_text(t,exact=True).click(); w(150)
        good=run.ofp; run.ofp=good.replace('"icaocode": "%s"'%('B77W' if F=='777' else 'B738'),'"icaocode": "A320"').replace('"base_type": "B','"base_type": "A')
        pg.get_by_text('Load plan',exact=True).click(); w(1800); S('plan',(240,320,1200,920)); run.ofp=good; close(); w(300)
        pg.get_by_text('Load plan',exact=True).click(); w(3500); w(4000); S('home'); 
        op('briefing',1200); S('briefing'); pg.locator('#app-briefing [data-act=tab][data-a=ntm]').click(); w(600); pg.locator('#app-briefing [data-act=ns]').nth(1).click(); w(400); pg.locator('#app-briefing [data-act=nread]').first.click(); w(300); S('notams'); pg.locator('#app-briefing [data-act=tab][data-a=thr]').click(); w(2500); J("(()=>{const L=document.querySelectorAll('#app-briefing [data-act=tplan]');L[0]&&L[0].click()})()"); w(300); J("(()=>{const e=document.getElementById('th-i');if(e){e.value='Seat belt sign on early';document.querySelector('#sky-dlg [data-act=tsave]').click()}})()"); w(400); S('threats'); J("SkySlate.apps.briefing.tab='sum'"); op('ground',1500); S('ground'); pg.locator('#gr-b [data-act=spd]').click(); w(300); pg.locator('#sky-dlg [data-act=sall][data-a=real]').click(); w(200); pg.locator('#sky-dlg [data-act=sfuel][data-a=fast]').click(); w(300); S('speed',(330,200,1110,687)); pg.locator('#sky-dlg [data-act=sall][data-a=inst]').click(); w(200); close(); w(300); pg.get_by_text('Load now').click(); w(3500); S('ground')
        for t,n in [('doors','doors'),('cars','vehicles'),('serv','service')]+([('turn','turnaround')] if F=='777' else []): pg.locator(f'#app-ground [data-act=tab][data-a={t}]').click(); w(900); S(n)
        op('performance',9500); pg.locator('#app-performance [data-act=calc]').click(); w(2000); S('performance'); pg.locator('#app-performance [data-act=tab][data-a=compare]').click(); w(2000); pg.locator('#app-performance [data-act=crun]').click(); w(8000); pg.locator('#app-performance [data-act=cland]').click(); w(8000); S('compare'); J("SkySlate.apps.performance.tab='takeoff'"); op('checklists',900); S('checklists'); op('ready',1200); S('ready'); pg.locator('#app-ready [data-act=tab][data-a=xc]').click(); w(800); [pg.locator(f'#app-ready [data-act=xc][data-a={k}]').click() for k in('trim','spd')]; w(400); S('crosscheck'); J("SkySlate.apps.ready.tab='chk'")
        J("SkySlate.apps.airports.ic='VHHH'"); op('airports',2500); S('airports'); S('atc'); J("(()=>{const e=document.getElementById('ap-o');let s=e;while(s&&!(s.classList&&s.classList.contains('scroll')))s=s.parentNode;if(s)s.scrollTop=9999})()"); w(300); r=J("(()=>{const r=document.getElementById('ap-o').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()"); print('atc',r); x0=max(0,int(r[0]-30)); wd=min(1440-x0,int(r[2]+60)); y0=max(0,int(r[1]-80)); S('atc',(x0,y0,x0+wd,min(1080,y0+int(wd*.625))))
        # fly
        J("Object.assign(SV,{'GENERAL ENG COMBUSTION:1':1,'GENERAL ENG COMBUSTION:2':1,'BRAKE PARKING POSITION':0,'E:ZULU TIME':29300,'FUEL TOTAL QUANTITY WEIGHT':19000/0.453592})"); w(1300)
        P=json.loads(run.ofp); N=P['navlog']['fix']; f0=float(P['fuel']['plan_takeoff']); u=1 if P['params']['units'].startswith('kg') else .453592
        J("Object.assign(SV,{'SIM ON GROUND':0,'GROUND VELOCITY':180,'PLANE ALTITUDE':1500,'PLANE ALT ABOVE GROUND':1400,'E:ZULU TIME':29450,'FUEL TOTAL QUANTITY WEIGHT':%f,'VERTICAL SPEED':2000,'GEAR HANDLE POSITION':0})"%(f0*u/0.453592)); w(1300)
        def at(i,k=1.05,alt=None,vs=0):
            f=N[i]; used=(f0-float(f['fuel_plan_onboard']))*k
            J("a=>Object.assign(SV,{'PLANE LATITUDE':a[0],'PLANE LONGITUDE':a[1],'E:ZULU TIME':a[2],'FUEL TOTAL QUANTITY WEIGHT':a[3],'PLANE ALTITUDE':a[4],'PLANE ALT ABOVE GROUND':a[4],'GROUND VELOCITY':470,'VERTICAL SPEED':a[5],'AMBIENT WIND DIRECTION':140,'AMBIENT WIND VELOCITY':60,'MAGVAR':-3,'PLANE HEADING DEGREES TRUE':322})",[float(f['pos_lat']),float(f['pos_long']),29450+float(f['time_total']),(f0-used)*u/0.453592,alt or float(f['altitude_feet']),vs]); w(1250)
        tod=[i for i,f in enumerate(N) if f['ident']=='TOD'][0]
        for i in range(0,tod-1): at(i)
        J("SkySlate.apps.flight.m&&0"); op('flight',900); J("(()=>{const m=SkySlate.apps.flight.m;m.setStyle('dark');SkySlate.redraw();SkySlate.apps.flight.m.fit(SkySlate.apps.log?[{lat:13.5,lon:122.5},{lat:23.5,lon:112.5}]:[])})()"); w(1500); J("SkySlate.apps.flight.tick()"); w(1200); S('flight')
        side=lambda n,ix:(J("i=>{const s=document.getElementById('fl-side');s.scrollTop=0;const c=s.querySelectorAll('.sk-card')[i];if(c)s.scrollTop=c.offsetTop-s.offsetTop-12}",ix),w(200),S(n,(0,112,560,462)))
        print(J("[...document.querySelectorAll('#fl-side .sk-card')].map(c=>c.textContent.slice(0,80))")); FL=J("[...document.querySelectorAll('#fl-side .sk-card')].map(c=>c.textContent)")
        fi=[i for i,t in enumerate(FL) if 'planned' in t.lower() or 'uel at' in t.lower() or 'and with' in t.lower()]; side('trend',fi[0] if fi else 1)
        op('log'); S('log'); pg.locator('#app-flight [data-act=view][data-a=wx]').click(); w(2500); S('routewx'); J("SkySlate.apps.flight.view='map'"); op('hold',900); S('hold'); op('divert',2600); S('divert'); pg.locator('#dv-t [data-act=see]').first.click(); w(1800); S('divert')
        if F=='777': op('etops',2200); S('etops')
        J("SkySlate.apps.charts.icao='VHHH'"); op('charts',800); J("SkySlate.apps.charts.go('VHHH')"); w(1500); J("(()=>{const c=SkySlate.apps.charts;const x=c.list.filter(q=>q.c==='APT')[0]||c.list[0];c.load(x)})()"); w(1500); J("(()=>{const c=SkySlate.apps.charts;c.ink[c.key()]=[{c:'#E53935',p:[{x:430,y:1120},{x:470,y:1180},{x:640,y:1160},{x:820,y:1110},{x:1000,y:1090}]}];c.over()})()"); w(300); S('charts')
        at(tod+1,1.05,20800,-2000); op('flight',900); w(5500); FL=J("[...document.querySelectorAll('#fl-side .sk-card')].map(c=>c.textContent)"); print(FL); di=[i for i,t in enumerate(FL) if 'escent' in t]; side('descent',di[0] if di else 0)
        op('airports',900); J("SkySlate.apps.airports.cw=['RCTP',-4,106];SkySlate.apps.airports.act.cold.call(SkySlate.apps.airports)"); w(300)
        for i,v in((0,'500'),(1,'1700'),(2,'3000'),(3,'5000')): J("a=>{const e=document.getElementById('cw-'+a[0]);if(e){e.value=a[1];e.dispatchEvent(new Event('input',{bubbles:true}))}}",[i,v])
        w(200); r=J("(()=>{const r=document.querySelector('#sky-dlg>div').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()"); S('cold',(int(r[0])-60,int(r[1])-40,int(r[0]+r[2])+60,int(r[1]-40+(r[2]+120)*.625))); close()
        # land
        D="Object.assign(SV,%s)"; J("SkySlate.apps.performance.out.landingenroute={vRef:149}")
        for s in ["{'SEA LEVEL PRESSURE':1020.6,'AMBIENT TEMPERATURE':19,'PLANE LATITUDE':22.25,'PLANE LONGITUDE':113.8,'PLANE HEADING DEGREES TRUE':71,'E:ZULU TIME':34800,'PLANE ALTITUDE':1500,'PLANE ALT ABOVE GROUND':1450,'GROUND VELOCITY':150,'VERTICAL SPEED':-750,'AIRSPEED INDICATED':152,'GEAR HANDLE POSITION':1,'FLAPS HANDLE INDEX':6}","{'PLANE ALTITUDE':920,'PLANE ALT ABOVE GROUND':900,'E:ZULU TIME':34840}","{'PLANE ALTITUDE':460,'PLANE ALT ABOVE GROUND':440,'E:ZULU TIME':34880,'AIRSPEED INDICATED':151}","{'PLANE ALTITUDE':60,'PLANE ALT ABOVE GROUND':30,'E:ZULU TIME':34920,'VERTICAL SPEED':-300,'PLANE LATITUDE':22.3043,'PLANE LONGITUDE':113.9001,'PLANE TOUCHDOWN LATITUDE':22.3043,'PLANE TOUCHDOWN LONGITUDE':113.9001}"]: J(D%s); w(1300)
        J(D%"{'SIM ON GROUND':1,'PLANE TOUCHDOWN NORMAL VELOCITY':-168,'G FORCE':1.18}"); w(1500); J(D%"{'GROUND VELOCITY':12,'PLANE LATITUDE':22.309,'PLANE LONGITUDE':113.915}"); w(1500); home(); w(600); S('next',(10,30,1430,918)); J(D%"{'GROUND VELOCITY':0,'BRAKE PARKING POSITION':1,'GENERAL ENG COMBUSTION:1':0,'GENERAL ENG COMBUSTION:2':0,'E:ZULU TIME':35500}"); w(2000)
        op('logbook'); pg.locator('#app-logbook [data-act=see]').first.click(); w(400); r=J("(()=>{const r=document.querySelector('#sky-dlg>div').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()"); S('report',(int(r[0])-60,max(0,int(r[1])-30),int(r[0]+r[2])+60,1080)); close(); pg.locator('#app-logbook [data-act=tab][data-a=rep]').click(); w(600); S('freport'); pg.locator('#app-logbook [data-act=tab][data-a=tech]').click(); w(500); pg.locator('#app-logbook [data-act=dnew]').click(); w(200); J("document.getElementById('df-i').value='Reading light at 12A stays on'"); pg.locator('#sky-dlg [data-act=dsave]').click(); w(400); S('techlog'); J("SkySlate.apps.logbook.tab='fl'")
        # yours
        op('settings'); pg.locator('#app-settings').get_by_text('Wallpaper',exact=True).first.click(); w(1500); S('wallpaper'); J("window.SKYSLATE_USER&&0"); J("window.SKYSLATE_USER.documents=[{id:'d1',name:'Aircraft manual',pages:212},{id:'d2',name:'My procedures',pages:14},{id:'d3',name:'Airport notes',pages:6}]"); op('documents',1000); S('documents')
        op('notes',700); r=J("(()=>{const r=document.getElementById('nt').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        import random; random.seed(5)
        for row in range(3):
            x=r[0]+260; y=r[1]+[80,250,400][row]
            for word in range(4):
                pg.mouse.move(x,y); pg.mouse.down()
                for i in range(1,26): pg.mouse.move(x+i*7,y+math.sin(i*.9+row)*22*random.uniform(.6,1.1))
                pg.mouse.up(); x+=230
        w(300); S('notes'); home(); J("SkySlate.recent(true)"); w(500); S('recent'); J("SkySlate.recent(false)"); w(200); J("SkySlate.quick(true)"); w(300); S('quick',(0,0,1440,900)); J("document.querySelectorAll('#sky-quick .qb').forEach(b=>{if(/Battery/.test(b.textContent))b.click()})"); w(400); r=J("(()=>{const c=[...document.querySelectorAll('#sky-quick .qc')].pop().getBoundingClientRect();return [c.left,c.top,c.width]})()"); S('eco',(int(r[0]),int(r[1]),int(r[0]+r[2]),int(r[1]+r[2]*.625))); b.close()
