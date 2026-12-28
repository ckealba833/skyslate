from run import *
import run,mvt
AP=[]
for k in range(18): AP+=mvt.airport(14.509+k*.0007,121.02+k*.0007,57,3737,1,'C')
def rt(r):
    u=r.request.url
    if 'openfreemap' in u:
        H_={'Access-Control-Allow-Origin':'*'}
        if u.endswith('/planet'): return r.fulfill(body='{"tiles":["https://tiles.openfreemap.org/planet/x/{z}/{x}/{y}.pbf"]}',headers=H_)
        z,x,y=[int(q) for q in u.split('.pbf')[0].split('/')[-3:]]; return r.fulfill(body=mvt.tile(z,x,y,AP),headers=H_)
    return route(r)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport=dict(width=W,height=H)); pg.route('**/*',rt); pg.goto('http://t.local/'); J=pg.evaluate; w=pg.wait_for_timeout; w(5500); J(open(T+'patch.js').read()); J("Settings.updateSetting('simbrief_id','x')"); pg.mouse.click(W/2,H/2); w(400); J("document.getElementById('sky-setup').style.display='none';SkySlate.open('flight')"); w(300); J("document.querySelector('[data-act=loadplan]').click()"); w(3000)
    tm=lambda f:J("f=>{const g=new Function(f);const t=performance.now();for(let i=0;i<60;i++){g()}return +((performance.now()-t)/60).toFixed(2)}",f)
    for v in('map','safe','best'): J(f"SkySlate.apps.flight.view='{v}';SkySlate.goHome();SkySlate.open('flight')"); w(700); print('flight',v,tm("SkySlate.apps.flight.tick()"),'ms')
    for v in('load','ice','sheet'): J(f"SkySlate.open('ground');SkySlate.apps.ground.act.tab.call(SkySlate.apps.ground,'{v}')"); w(700); print('ground',v,tm("SkySlate.apps.ground.tick()"),'ms')
    J("SkySlate.open('briefing');SkySlate.apps.briefing.act.tab.call(SkySlate.apps.briefing,'card')"); w(1000); print('card',tm("SkySlate.Next.Card.draw(document.getElementById('br-b'))"),'ms')
    J("SkySlate.Next.AMap.open('RPLL')"); w(5000); print('ways',J("SkySlate.Next.AMap.G.ways.length"),'airport map',tm("SkySlate.Next.AMap.tick()"),'ms; moving',tm("SkySlate.Next.AMap.m.z+=0.001;SkySlate.Next.AMap.m.draw()"),'ms'); print('route',J("(()=>{const A=SkySlate.Next.AMap;A.G.G=null;const t=performance.now();A.G.route(0,0,['L','C','C1'],A.G.rw[0]);return Math.round(performance.now()-t)})()"),'ms once'); print('background, each second',tm("SkySlate.Next.Ice.beat();SkySlate.Next.Best.beat()"),'ms')
    b.close()
