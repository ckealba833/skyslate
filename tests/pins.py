# charts pinned by themselves, never twice: python3 pins.py 777|737
from run import *
R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else m,flush=True)
with sync_playwright() as p:
    b,pg=boot(p); J=pg.evaluate; w=pg.wait_for_timeout; w(5500); J(open(T+'patch.js').read()); J("Settings.updateSetting('simbrief_id','x')"); pg.mouse.click(W/2,H/2); w(500); J("document.getElementById('sky-setup').style.display='none';SkySlate.open('flight')"); w(300); J("document.querySelector('[data-act=loadplan]').click()"); w(3500)
    # the sim's list: a SID with a drawing and a text page of the same name, one chart listed twice, and new numbers at every request
    q=J("""()=>{const P=SkySlate.Plan.p,sid=P.sid.replace(/\\d[A-Z]?$/,''),r=SkySlate.Plan.rw(P.dep),o={number:+r.slice(0,2),designator:r.slice(2)};window.gn=0;const x=(n,R)=>({guid:'Z'+(++gn),name:n,runways:R||[]});
      window.chix=()=>({charts:[{name:'AGC',charts:[x('AFC AIRPORT GROUND'),x('AFC AIRPORT GROUND')]},{name:'SID',charts:[x(sid+' 1D',[o])]},{name:'SIDPT',charts:[x(sid+' 1D',[o])]},{name:'IAC',charts:[x('ILS 24',[{number:24,designator:''}])]}]});Object.defineProperty(window,'LIDOIX',{get:chix,configurable:true});return [sid,r,P.dep.icao]}"""); print(q)
    pins=lambda:J("SkySlate.Store.get('pins',[]).filter(x=>x.a===SkySlate.Plan.p.dep.icao).map(x=>x.c+' '+x.n)"); C="SkySlate.apps.charts"
    J("SkySlate.open('charts')"); w(1200); J(f"{C}.go('{q[2]}')"); w(2500); a=pins(); ok('each chart once, the drawing and not the text',len(a)==len(set(a))==2 and not any('text' in x for x in a),a)
    J("SkySlate.Store.set('pinned',[])"); J(f"{C}.go('{q[2]}')"); w(2500); ok('the same again: nothing doubles',pins()==a,pins())
    J(f"{C}.act.pin.call({C},{C}.list.filter(c=>/text/.test(c.n))[0].id)"); J("SkySlate.Store.set('pinned',[])"); J(f"{C}.go('{q[2]}')"); w(2500); z=pins(); ok('what you pin yourself stays',sum('text' in x for x in z)==1 and len(z)==3,z)
    J("SkySlate.Flow.clear()"); l=J("SkySlate.Store.get('pins',[]).map(x=>x.n)"); ok('clearing the plan takes its own pins off',len(l)==1 and 'text' in l[0],l)
    bad=[l for l in pg.log if 'PAGEERR' in l and 'innerText' not in l and 'PMDGTablet' not in l]; ok('no errors',not bad,bad[:3]); b.close()
print(sum(R),'of',len(R))
