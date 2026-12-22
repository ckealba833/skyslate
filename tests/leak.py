# Opens every page of a tablet over and over, with the aircraft moving, and checks that memory, page elements,
# listeners and timers stop growing: python3 leak.py 777|737|dc6 [rounds]
import sys,os
F=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 else 36
COUNT='''(()=>{window.LIVE=new Set();const s=window.setInterval,c=window.clearInterval;window.setInterval=(...a)=>{const i=s(...a);LIVE.add(i);return i};window.clearInterval=i=>{LIVE.delete(i);c(i)};
window.BLOBS=0;const m=URL.createObjectURL,r=URL.revokeObjectURL;URL.createObjectURL=b=>{BLOBS++;return m.call(URL,b)};URL.revokeObjectURL=u=>{BLOBS--;r.call(URL,u)}})()'''
def soak(pg,one,extra='0'):
    c=pg.context.new_cdp_session(pg);c.send('Performance.enable');c.send('HeapProfiler.enable');L=[]
    def look(i):
        pg.wait_for_timeout(1200)
        for _ in range(3): c.send('HeapProfiler.collectGarbage')
        m={x['name']:x['value'] for x in c.send('Performance.getMetrics')['metrics']}
        L.append([m['JSHeapUsedSize']/1048576,m['Nodes'],m['JSEventListeners'],pg.evaluate('LIVE.size'),pg.evaluate('BLOBS'),pg.evaluate(extra)]);print(i,'memory %.2f MB, elements %d, listeners %d, timers %d, pictures %d, terrain maps %s'%tuple(L[-1]),flush=True)
    for i in range(1,N+1):
        one(i)
        if i%(N//6)==0: look(i)
    a,b=L[2],L[-1]; ok=b[0]-a[0]<max(1,a[0]*.05) and b[1]-a[1]<max(400,a[1]*.06) and b[2]<=a[2]+15 and b[3]<=a[3] and b[4]<=a[4]+1 and b[5]==a[5]
    print('PASS' if ok else 'FAIL',F,'does not grow'); return ok
if F=='dc6':
    from dc6 import *
    with sync_playwright() as p:
        import dc6; dc6.SHIM=COUNT+';'+dc6.SHIM; b,pg,er=dc6.boot(p); J=pg.evaluate; pg.wait_for_timeout(6000); pg.mouse.click(1000,900); pg.wait_for_timeout(300)
        J("T.act('wx:arr')"); [pg.locator(f'[data-act="key:{k}"]').click() for k in ['R','P','V','M','OK']]; pg.wait_for_timeout(1500); J("window.C2D=0")
        pages=J("Object.keys(DC6_GROUPS).flatMap(g=>DC6_GROUPS[g].map(x=>x[0])).concat('home','options')")
        def one(i):
            J(f"Object.assign(S,{{'SIM ON GROUND':{int(i%6==0)},'GROUND VELOCITY':{0 if i%6==0 else 215},'PLANE LATITUDE':{14-(i%30)*.1},'PLANE LONGITUDE':{121+(i%30)*.1},'INDICATED ALTITUDE':12000,'PRESSURE ALTITUDE':12000,'E:ZULU TIME':{27660+i*60},'E:ABSOLUTE TIME':{63900000000+i*60}}})")
            for q in pages: J("q=>{T.go(q)}",q); pg.wait_for_timeout(60)
            J("T.go('map')"); [ (J(f"T.zoomMap({k})"),pg.wait_for_timeout(30)) for k in(1.3,1.3,.77,.77)]; J("T.go('nn')"); J("T.act('nn:open,engfire')"); J("T.act('nn:back')"); J("T.act('lock')"); J("T.act('unlock')"); J("T.themeCheck()")
        ok=soak(pg,one,'document.querySelectorAll("canvas").length'); print(er[:3]); b.close()
else:
    sys.argv=sys.argv[:2]
    from run import *
    import run
    run.html=run.html.replace('<script src="/shim.js">','<script>'+COUNT+'</script><script src="/shim.js">')
    with sync_playwright() as p:
        b,pg=run.boot(p); pg.wait_for_timeout(6000); J=pg.evaluate; J(open(T+'patch.js').read()); J("Settings.updateSetting('simbrief_id','x')"); pg.mouse.click(W/2,H/2); pg.wait_for_timeout(500)
        for t in ['Start','Next','Next','Next','Go to Home Screen']: pg.get_by_text(t,exact=True).click(); pg.wait_for_timeout(200)
        pg.wait_for_timeout(500); pg.get_by_text('Load plan',exact=True).click(); pg.wait_for_timeout(3500)
        J("window.TERRAIN=0;{const f=BingComponent.createEarthColorsArray;BingComponent.createEarthColorsArray=function(){TERRAIN++;return f.apply(this,arguments)}};SkySlate.apps.flight.m&&0"); print('plan',J("document.querySelector('#sky-wg').textContent").strip()[:40])
        apps=J("Object.keys(SkySlate.apps).filter(a=>!SkySlate.apps[a].pmdg&&(a!=='etops'||%d))"%(F=='777')); apps=os.environ['PAGES'].split(',') if 'PAGES' in os.environ else apps; print(apps)
        def one(i):
            J(f"Object.assign(SV,{{'SIM ON GROUND':{int(i%6==0)},'GROUND VELOCITY':{0 if i%6==0 else 470},'PLANE LATITUDE':{15+(i%40)*.12},'PLANE LONGITUDE':{121-(i%40)*.12},'PLANE ALTITUDE':36000,'PLANE ALT ABOVE GROUND':36000,'E:ZULU TIME':{29700+i*60}}})")
            for a in apps:
                J("a=>{SkySlate.open(a)}",a); pg.wait_for_timeout(45)
                if a=='flight': J("s=>{SkySlate.apps.flight.m.setStyle(s)}",['terrain','dark','light'][i%3]); J("SkySlate.apps.flight.m.zoom(1);SkySlate.apps.flight.m.zoom(-1)")
                if a=='divert': pg.wait_for_timeout(120); J("()=>{const d=SkySlate.apps.divert,l=d.l&&d.l[0];if(l){d.sel=l;SkySlate.redraw();d.sel=null;SkySlate.redraw()}}")
                if a=='etops': J("SkySlate.redraw();SkySlate.redraw()")
                if a=='charts': J("SkySlate.apps.charts.go('VHHH')"); pg.wait_for_timeout(150); J("()=>{const c=SkySlate.apps.charts;if(c.list&&c.list[0]){c.load(c.list[%d%%c.list.length])}}"%i); pg.wait_for_timeout(150)
            J("SkySlate.Home.L&&0;SkySlate.quick(true);SkySlate.quick(false);SkySlate.goHome()"); pg.wait_for_timeout(100)
        ok=soak(pg,one,"TERRAIN"); print([l for l in pg.log if 'innerText' not in l][:4]); b.close()
sys.exit(not ok)
