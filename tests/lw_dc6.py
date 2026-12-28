# DC-6: the landing weight is a forecast in the air
import sys; sys.argv=sys.argv[:1]
from dc6 import *
R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else m,flush=True)
with sync_playwright() as p:
    b,pg,er=boot(p); w=pg.wait_for_timeout; J=pg.evaluate; pg.set_default_timeout(3000)
    tap=lambda a:(pg.locator(f'[data-act="{a}"]').first.click(),w(350)); kb=lambda t:([pg.locator(f'[data-act="key:{k}"]').click() for k in t],pg.locator('[data-act="key:OK"]').click(),w(250),J('!!(T.kb&&T.kb.at)') and pg.locator('[data-act="key:OK"]').click(),w(350)); txt=lambda:J("document.getElementById('xBody').textContent")
    w(6000); pg.mouse.click(1000,900); w(300); tap('tab:plan'); tap('wx:arr'); kb('RPVM'); kb('54'); kb('1620'); tap('tab:home')
    ok('on the ground as before',J("T.perfInputs('ld').lb[1]")=='now less trip fuel',J("T.perfInputs('ld').lb"))
    def fly(k,vs,ff,gs=215): J("""([k,vs,ff,gs])=>{const r=T.routePts().pts,a=r[0],b=r[r.length-1];Object.assign(S,{'SIM ON GROUND':0,'GROUND VELOCITY':gs,'VERTICAL SPEED':vs,'PLANE LATITUDE':a.lat+(b.lat-a.lat)*k,'PLANE LONGITUDE':a.lon+(b.lon-a.lon)*k,'INDICATED ALTITUDE':13000,'PRESSURE ALTITUDE':13000,'PLANE ALT ABOVE GROUND':12000,'GEAR HANDLE POSITION':0});for(let i=1;i<5;i++){S['GENERAL ENG RPM:'+i]=2000;S['ENG FUEL FLOW PPH:'+i]=ff}T.lwC=null}""",[k,vs,ff,gs]); w(1200)
    q=lambda:J("[T.landLb(),T.weights().gross,T.left().nm,T.perfInputs('ld').lb[1]]")
    fly(.5,0,600); J('T.lwK=0;T.lwC=null'); a=q(); want=a[1]-2400*a[2]/215; print(a,want); ok('cruise: what the engines burn on the way left',a[3]=='forecast' and abs(a[0]-want)<150,(a,want)); fly(.5,0,900); J('T.lwK=0;T.lwC=null'); c=q(); ok('burning more means landing lighter',c[0]<a[0]-300,(a,c))
    fly(.8,-800,250); d=q(); print(d); ok('no jump in the descent',0<=d[1]-d[0]<c[1]-c[0],d); fly(.999,-300,300); e=q(); ok('close in, it is your weight',abs(e[0]-e[1])<200,e)
    # fuel flow as the needles in the cockpit show it, and as the tanks lose it
    J("for(let i=1;i<5;i++){S['ENG FUEL FLOW PPH:'+i]=530;S['GENERAL ENG RPM:'+i]=2250}"); f=J("[T.gaugeFlow(1),T.flow()]"); ok('fuel flow follows the RPM',abs(f[0]-632)<1 and abs(f[1]-2528)<3,f)
    J("for(let i=1;i<5;i++){S['L:dc6_128'+i+'_obj']=1;S['L:dc6_'+(328+i)+'_obj']=61.5}"); f=J("[T.gaugeFlow(1),T.flow()]"); ok('the needle itself, and 5% more burnt in high supercharger',abs(f[0]-615)<1 and abs(f[1]-2654)<3,f)
    J("for(let i=1;i<5;i++){S['GENERAL ENG RPM:'+i]=2500}"); f=J("T.burn(1,true)"); ok('and above 2,425 RPM',abs(f-761.9)<1,f); J("for(let i=1;i<5;i++){S['L:dc6_128'+i+'_obj']=0;S['L:dc6_'+(328+i)+'_obj']=0}")
    fly(.5,0,600); tap('tab:land'); tap('tab:pld'); ok('on the Landing page','forecast' in txt(),txt()[:300]); pg.screenshot(path='/tmp/w/dc6land.png'); tap('tab:home'); tap('tab:load'); ok('and on the load sheet',J("T.wt(T.landLb())").split()[0] in txt()); ok('no errors',not er,er[:3]); b.close()
print(sum(R),'of',len(R))
