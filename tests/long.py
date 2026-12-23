# A long flight, with the tablet's clock 30 times faster: python3 long.py 777|dc6. Shows per simulated half hour what stays in memory and what is done over and over
import sys,re,time
F=sys.argv[1]; K=30
WARP='''(()=>{const K=%d,D=Date,t0=D.now(),p0=performance.now.bind(performance),st=window.setTimeout,si=window.setInterval;const now=()=>t0+(D.now()-t0)*K;
class W extends D{constructor(...a){a.length?super(...a):super(now())}static now(){return now()}};window.Date=W;performance.now=()=>p0()*K;window.LIVE=new Set();const ci=window.clearInterval;
window.setTimeout=(f,m,...a)=>st(f,(m||0)/K,...a);window.setInterval=(f,m,...a)=>{const i=si(f,Math.max(4,(m||0)/K),...a);LIVE.add(i);return i};window.clearInterval=i=>{LIVE.delete(i);ci(i)};
window.N={};window.add_=(k,n)=>{N[k]=(N[k]||0)+(n||1)};
const d=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');Object.defineProperty(Element.prototype,'innerHTML',{get:d.get,set(v){add_('html writes');add_('html KB',(''+v).length/1024);let e=this,i='';while(e&&!i){i=e.id;e=e.parentElement}add_('w:'+i,(''+v).length/1024);d.set.call(this,v)}});
const o=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){add_('web requests');add_('x:'+String(u).split('/').slice(2,3));return o.apply(this,arguments)};
const c=Document.prototype.createElement;Document.prototype.createElement=function(t){add_('made '+String(t).toLowerCase());return c.apply(this,arguments)}})();'''%K
LATER='''(()=>{if(window.DataStoreWrapper){const a=DataStoreWrapper.add;DataStoreWrapper.add=function(k,v){add_('saves');add_('s:'+String(k).replace(/^skyslate-\\d*-?/,'').replace(/\\d+$/,'#'));return a.apply(this,arguments)}}
if(window.Coherent&&Coherent.call){const c=Coherent.call;Coherent.call=function(n){add_('c:'+n);return c.apply(this,arguments)}}
if(window.SimVar&&SimVar.GetSimVarValue){const g=SimVar.GetSimVarValue;SimVar.GetSimVarValue=function(){add_('sim reads');return g.apply(this,arguments)};if(SimVar.SetSimVarValue){const s=SimVar.SetSimVarValue;SimVar.SetSimVarValue=function(n){add_('sim writes');add_('v:'+n);return s.apply(this,arguments)}}}})()'''
def soak(pg,name,step,mins=30,n=4):
    c=pg.context.new_cdp_session(pg); c.send('Performance.enable'); c.send('HeapProfiler.enable'); print('==',F,name,flush=True); L=[]; cpu0=None
    for i in range(n+1):
        for _ in range(3): c.send('HeapProfiler.collectGarbage')
        m={x['name']:x['value'] for x in c.send('Performance.getMetrics')['metrics']}; L.append((m['JSHeapUsedSize']/1048576,m['Nodes'],m['JSEventListeners'],pg.evaluate('LIVE.size'))); cpu=m['TaskDuration']
        q=pg.evaluate("()=>{const n=N;N={};return n}")
        print('%3d min: %.2f MB, %d elements, %d listeners, %d timers%s'%((i*mins,)+L[-1]+((', busy %.1f%% of the time'%((cpu-cpu0)/(mins*60)*100)) if cpu0 is not None else '',)),flush=True); cpu0=cpu
        if i==n: print('   in the last half hour:',', '.join('%s %d'%(k,v) for k,v in sorted(q.items(),key=lambda x:-x[1]) if v>=20 and k[1]!=':')); print('   biggest:',', '.join('%s %d'%(k,v) for k,v in sorted(q.items(),key=lambda x:-x[1]) if k[1]==':' and v>=5)[:900])
        if i<n:
            e=time.time()+mins*60/K
            while time.time()<e: step(); pg.wait_for_timeout(400)
if F=='dc6':
    from dc6 import *; import dc6; dc6.SHIM=WARP+';'+dc6.SHIM
    with sync_playwright() as p:
        b,pg,er=dc6.boot(p); J=pg.evaluate; pg.wait_for_timeout(3000); pg.mouse.click(1000,900); J(LATER); k=[0]
        def step(): k[0]+=1; J(f"Object.assign(S,{{'SIM ON GROUND':0,'GROUND VELOCITY':215,'PLANE LATITUDE':{14-(k[0]%400)*.01},'PLANE LONGITUDE':{121+(k[0]%400)*.01},'INDICATED ALTITUDE':12000,'E:ZULU TIME':{27660+k[0]*12}}})")
        for t in ['home','map']: J("t=>T.go(t)",t); soak(pg,t,step)
        J("T.act('lock')"); soak(pg,'closed',step,n=2); b.close()
else:
    sys.argv=sys.argv[:2]
    from run import *; import run
    run.html=run.html.replace('<script src="/shim.js">','<script>'+WARP+'</script><script src="/shim.js">')
    with sync_playwright() as p:
        b,pg=run.boot(p); pg.wait_for_timeout(4000); J=pg.evaluate; J(open(T+'patch.js').read()); J("Settings.updateSetting('simbrief_id','x')"); pg.mouse.click(W/2,H/2); pg.wait_for_timeout(500); J("document.getElementById('sky-setup').style.display='none';0")
        J("SkySlate.open('flight')"); pg.wait_for_timeout(300); J("document.querySelector('[data-act=loadplan]').click()"); pg.wait_for_timeout(2500); J(LATER); k=[0]
        def step(): k[0]+=1; J(f"Object.assign(SV,{{'SIM ON GROUND':0,'GENERAL ENG COMBUSTION:1':1,'GENERAL ENG COMBUSTION:2':1,'GROUND VELOCITY':470,'PLANE LATITUDE':{15+(k[0]%600)*.01},'PLANE LONGITUDE':{121-(k[0]%600)*.01},'PLANE ALTITUDE':36000,'PLANE ALT ABOVE GROUND':36000,'E:ZULU TIME':{29700+k[0]*12}}})")
        J("Object.assign(SV,{'SIM ON GROUND':1,'GROUND VELOCITY':0});SkySlate.apps.ground.tab='conn';SkySlate.open('ground')"); soak(pg,'ground, connections',lambda:None,n=2)
        J("SkySlate.goHome()"); soak(pg,'home',step); J("SkySlate.apps.flight.view='map';SkySlate.open('flight')"); soak(pg,'map',step); J("SkySlate.apps.flight.m.setStyle('dark')"); soak(pg,'dark map',step,n=3)
        J("SkySlate.apps.flight.view='log';SkySlate.redraw()"); soak(pg,'navigation log',step,n=2); print([l for l in pg.log if 'innerText' not in l][:3]); b.close()
