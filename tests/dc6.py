# Runs the DC-6 tablet on a made-up aircraft: python3 dc6.py [folder for pictures]
import sys,os,json,re
from playwright.sync_api import sync_playwright
H=os.path.dirname(os.path.abspath(__file__));D=os.environ.get('DC6',H+'/../tablets/dc6');O=(sys.argv[1] if len(sys.argv)>1 else '/tmp/dc6')+'/';os.makedirs(O,exist_ok=True)
SHIM=r'''
window.S={'L:DC6Variant':0,'L:TabletOnOff':1,'L:TabletPower':0,'L:DC6EFB_LINK':1,'L:TabletMode':4,'L:GPSandRadioOptions':2,'L:TabletSensor':0.8,'SIM ON GROUND':1,'E:ZULU TIME':27660,'E:LOCAL TIME':56460,'E:TIME OF DAY':1,'E:ABSOLUTE TIME':63900000000,'E:SIMULATION RATE':1,
'PLANE LATITUDE':14.509,'PLANE LONGITUDE':121.02,'PLANE HEADING DEGREES TRUE':61,'GROUND VELOCITY':0,'MAGVAR':-1,'EMPTY WEIGHT':57730,'MAX GROSS WEIGHT':102800,'PAYLOAD STATION COUNT':12,'FUEL WEIGHT PER GALLON':6,'PRESSURE ALTITUDE':75,'INDICATED ALTITUDE':75,'GROUND ALTITUDE':75,'AMBIENT TEMPERATURE':29,'SEA LEVEL PRESSURE':1010,'GEAR HANDLE POSITION':1,'GEAR TOTAL PCT EXTENDED':100,'BRAKE PARKING INDICATOR':1,'L:WheelChocks':1,'L:CockpitLighting':1};
const caps={'LEFT TIP':700,'LEFT MAIN':700,'RIGHT MAIN':700,'RIGHT TIP':700,'LEFT AUX':530,'CENTER':400,'CENTER2':400,'RIGHT AUX':530};
for(const t in caps){S['FUEL TANK '+t+' CAPACITY']=caps[t];S['FUEL TANK '+t+' QUANTITY']=/LEFT TIP|LEFT MAIN|RIGHT/.test(t)&&!/AUX/.test(t)?370:35;}
[170,170,0,0,0,0,0,0,0,250,0,0].forEach((v,i)=>S['PAYLOAD STATION WEIGHT:'+(i+1)]=v);
window.SENT=[];window.K=[];
const fuel=()=>Object.keys(caps).reduce((a,t)=>a+S['FUEL TANK '+t+' QUANTITY'],0)*6,pay=()=>{let a=0;for(let i=1;i<13;i++)a+=S['PAYLOAD STATION WEIGHT:'+i];return a};
const T8=['LEFT TIP','LEFT MAIN','RIGHT MAIN','RIGHT TIP','LEFT AUX','CENTER','CENTER2','RIGHT AUX'],add=(i,lb)=>{const k='FUEL TANK '+T8[i]+' QUANTITY';S[k]=Math.max(0,Math.min(caps[T8[i]],S[k]+lb/6))};
function pmdg(c){const t={123:1000,124:-1000,48:100,49:-100,141:10,142:-10}[c];if(t){T8.forEach((x,i)=>add(i,t/8));return}if(c===122){T8.forEach((x,i)=>add(i,-1e5))}if(c===121){T8.forEach((x,i)=>add(i,1e5))}
if(c>=91&&c<=122&&c<121){const i=(c-91)>>2;add(i,(c-91)%4?-500:500)}if(c>=32&&c<=47)add((c-32)>>1,(c-32)%2?-100:100);if(c>=125&&c<=140)add((c-125)>>1,(c-125)%2?-10:10)}
window.SimVar={GetSimVarValue(n,u){if(n==='FUEL TOTAL QUANTITY WEIGHT')return fuel();if(n==='TOTAL WEIGHT')return S['EMPTY WEIGHT']+fuel()+pay();if(/^NAV IDENT|STATION NAME/.test(n))return'';const v=S[n];return v===undefined?(/^(L:|ENG|GENERAL|EXIT|NAV)/.test(n)?0:NaN):v},SetSimVarValue(n,u,v){SENT.push([n,v]);if(n==='K:ROTOR_BRAKE'){K.push(v);pmdg(v)}else S[n]=v;return Promise.resolve()}};
const st={};window.GetStoredData=k=>st[k]||'';window.SetStoredData=(k,v)=>{st[k]=v};
window.BaseInstrument=class extends HTMLElement{connectedCallback(){this.appendChild(document.importNode(new DOMParser().parseFromString('<body>'+document.getElementById(this.templateID).textContent+'</body>','text/html').body.firstElementChild,true));setInterval(()=>this.Update(),50)}Update(){}};
window.registerInstrument=(n,c)=>{customElements.define(n,class extends c{constructor(){super();window.T=this}})};
'''
W,Hh=2048,1502
METAR={'RPLL':'RPLL 220700Z 08008KT 9999 FEW020 SCT100 29/23 Q1010 NOSIG','RPVM':'RPVM 220700Z 04010KT 9999 SCT022 28/24 Q1009'}
def boot(p,store=None,setup=''):
    b=p.chromium.launch();pg=b.new_page(viewport=dict(width=W,height=Hh));er=[];pg.on('pageerror',lambda e:er.append(str(e)));pg.on('console',lambda m:er.append(m.text) if m.type=='error' and '404' not in m.text else None)
    h=open(D+'/dc6.html').read();h=re.sub(r'<script type="text/html" import-script="/JS[^>]*></script>','',h);h=re.sub(r'<script type="text/html" import-script="([^"]+)"></script>',r'<script src="\1"></script>',h)
    doc='<!DOCTYPE html><html><body style="margin:0"><script>'+SHIM+setup+'</script>'+h.replace('<link',' <link')+'<dc6-efb-app></dc6-efb-app></body></html>'
    def route(r):
        u=r.request.url
        if u=='http://t.local/':return r.fulfill(body=doc,content_type='text/html')
        if 'metar.vatsim' in u:
            i=u.split('/')[-1];return r.fulfill(body=METAR.get(i,''),headers={'access-control-allow-origin':'*'})
        if 'open-meteo' in u:return r.fulfill(body=json.dumps({'hourly':{'time':['2026-12-23T%02d:00'%((7+i)%24) for i in range(13)],'wind_speed_10m':[8+i for i in range(13)],'wind_direction_10m':[80]*13,'wind_gusts_10m':[12+i*2 for i in range(13)],'visibility':[24000,20000,9000,8000,5000,4000,1200]+[24000]*6,'temperature_2m':[29]*13,'weather_code':[1,1,2,3,61,61,95,95,80,80,3,2,0]}}),headers={'access-control-allow-origin':'*'})
        if 'SkySlateDC6' in u:
            f=D+u.split('SkySlateDC6')[1]
            if os.path.exists(f):return r.fulfill(path=f)
        if 'vatsim-data' in u:return r.fulfill(body=json.dumps({'controllers':[{'callsign':'RPLL_TWR','frequency':'118.100','facility':4},{'callsign':'RPLL_GND','frequency':'121.800','facility':3}],'atis':[{'callsign':'RPLL_ATIS','text_atis':['MANILA ATIS K','RUNWAY 06 IN USE']}]}),headers={'access-control-allow-origin':'*'})
        er.append('missing '+u);r.abort()
    pg.route('**/*',route);pg.goto('http://t.local/');return b,pg,er

def main():
    R=[]
    def ok(n,c):R.append(bool(c));print('PASS' if c else 'FAIL',n)
    with sync_playwright() as p:
        for kind in(0,1):
            b,pg,er=boot(p,setup="S['L:DC6Variant']=%d;"%kind);w=pg.wait_for_timeout;J=pg.evaluate;N='A' if kind else 'B';s=lambda n:pg.screenshot(path=O+N+'_'+n+'.png');pg.set_default_timeout(3000)
            tap=lambda a,i=0:(pg.locator(f'[data-act="{a}"]').nth(i).click(),w(350));key=lambda t:([pg.locator(f'[data-act="key:{k}"]').click() for k in t],pg.locator('[data-act="key:OK"]').click(),pg.evaluate('!!(T.kb&&T.kb.at)') and pg.locator('[data-act="key:OK"]').click(),w(300));home=lambda:tap('tab:home');txt=lambda:J("document.getElementById('xBody').textContent")
            w(6000);ok(N+' cover waits for a tap',J("T.locked"));pg.mouse.click(1000,900);w(300);ok('opens the front page',not J("T.locked") and 'No flight' in txt())
            tap('tab:plan');tap('wx:arr');[pg.locator(f'[data-act="key:{k}"]').click() for k in 'RPVM'];pg.locator('[data-act="key:OK"]').click();w(700);K=lambda:J("document.getElementById('xKb').textContent");s('sure');ok('waits for Confirm','Mactan' in K() and 'Confirm' in K() and 'Next: '+('cargo' if kind else 'passengers') in K() and not J("T.arr()"));tap('key:Change');ok('Change goes back to the letters','QWERTY' in K().replace(' ','') and 'RPVM' in K());tap('key:OK');tap('key:OK');w(400);ok('asks who and what comes along','on this flight' in J("document.getElementById('xKb').textContent"));key('9000' if kind else '54');w(400);(None if kind else ([pg.locator(f'[data-act="key:{k}"]').click() for k in '1620'],tap('key:OK'),s('sure2'),ok('cargo waits too','1,620' in K() and not J('isFinite(T.fp.cargo)')),tap('key:OK')));w(1200);ok('no more questions',K()=='');s('plan');ok('plan has the load',J("T.planLoad().low")>=(5230 if kind else 1600));home();ok('flight set',"to RPVM" in txt() and 'VOR to VOR' in txt())
            tap('tab:load');tap('cargo:0,set');key('1620');tap('cargo:1,set') if kind else tap('pax:set');key('9000' if kind else '54');w(1500);tap('fuel:set');key('3000');w(9000);home();ok('short fuel is flagged','short' in txt());s('home')
            tap('tab:load');tap('loadplan');w(9000);ok('plan loads',J("T.matched()"));s('load');home();ok('next step is takeoff',J("T.stage()")==2);tap('tab:perf');ok('takeoff speeds','Runway is long enough' in txt());home();tap('tab:eng');s('power');home()
            tap('tab:lists')
            for i in range(11):
                if J(f"!(T.ck.done['0.{i}']>0)"):tap(f'tick:{i}')
            ok('list completes','List complete' in txt());tap('tab:nn');tap('nn:open,engfire');tap('nn:tick,0');tap('nn:back');tap('nn:open,tofail');tap('nn:open,feather');tap('nn:back');ok('non-normal lists',J("T.nn.id==='tofail'&&T.nn.done.engfire[0]"));home()
            tap('tab:maps');w(400);tap('pen:open');tap('pen:red');s('pens');pg.mouse.move(700,700);pg.mouse.down();[pg.mouse.move(700+i*10,700+i*4) for i in range(30)];pg.mouse.up();w(200);a=J("document.querySelector('#xInk path').getAttribute('d')");tap('pen:open');tap('mzoom:in');w(300);ok('map marks move with the map',J("document.querySelector('#xInk path').getAttribute('d')")!=a);tap('tab:charts');home()
            tap('tab:note');tap('note:squawk');key('4521');ok('notes','4521' in txt());home();tap('tab:ground');tap('ramp:chocks');w(300);ok('chocks command',J("SENT.length>5"));tap('tab:upkeep');s('upkeep');home();tap('tab:eng');tap('tab:engines');s('engines');home()
            # fly
            J("for(let i=1;i<5;i++){S['GENERAL ENG RPM:'+i]=1000;S['ENG FUEL FLOW PPH:'+i]=430;S['RECIP ENG CYLINDER HEAD TEMPERATURE:'+i]=200}S['L:WheelChocks']=0;S['GROUND VELOCITY']=12;S['BRAKE PARKING INDICATOR']=0");w(1500)
            J("Object.assign(S,{'SIM ON GROUND':0,'GROUND VELOCITY':215,'PLANE LATITUDE':12.9,'PLANE LONGITUDE':121.86,'PLANE HEADING DEGREES TRUE':146,'INDICATED ALTITUDE':13000,'PRESSURE ALTITUDE':13000,'PLANE ALT ABOVE GROUND':12000,'VERTICAL SPEED':0,'GEAR HANDLE POSITION':0,'GEAR TOTAL PCT EXTENDED':0,'E:ABSOLUTE TIME':63900003000});for(let i=1;i<5;i++)S['GENERAL ENG RPM:'+i]=2000;[520,521,522,523].forEach(n=>S['L:dc6_'+n+'_obj']=2);S['L:dc6_539_obj']=S['L:dc6_540_obj']=2");w(1800);s('fly_home');ok('flying step',J("T.stage()")==4 and 'to go' in txt())
            tap('tab:fly');s('fuelf');ok('Fly says when to start down','Start down' in txt());tap('tab:descent');s('descent');ok('descent sits in Landing',J("T.group()")=='land');ok('no page in two apps',J("(()=>{const a=[].concat(...Object.values(DC6_GROUPS)).map(x=>x[0]);return a.length===new Set(a).size})()"));home();tap('tab:maps');tap('tab:map');w(400);s('map');home();tap('tab:plan');tap('tab:route');s('route');home();tap('tab:land');tap('tab:pld');ok('landing figures','Over the threshold' in txt());home()
            J("Object.assign(S,{'SIM ON GROUND':1,'GROUND VELOCITY':100,'PLANE LATITUDE':10.307,'PLANE LONGITUDE':123.979,'PLANE TOUCHDOWN NORMAL VELOCITY':3,'E:ABSOLUTE TIME':63900008000})");w(700);J("Object.assign(S,{'GROUND VELOCITY':0,'BRAKE PARKING INDICATOR':1})");w(4500);s('done');ok('flight is logged',J("T.logs.length")==1 and 'Flight finished' in txt());tap('sum:close');tap('tab:book');s('log');home()
            for z in('SMALL','LARGE'):tap('tab:options');tap('text:'+z);tap('units:kg');home();tap('tab:load');s('load_'+z);home()
            if er:print(er[:5])
            ok('no errors',not er);b.close()
    print(sum(R),'of',len(R))
if __name__=='__main__':main()
