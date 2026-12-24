# the SimBrief username and weights typed in the app on the PC: taken once by each tablet, and still yours to change there
import sys
FAM=sys.argv[1]; R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else m,flush=True)
if FAM=='dc6':
    sys.argv=sys.argv[:1]; from dc6 import *
    with sync_playwright() as p:
        b,pg,er=boot(p); J=pg.evaluate; J("window.SKYSLATE_PILOT={sb:'Calvin',wt:'kg'}"); pg.wait_for_timeout(22000); q=J("[T.sbId,T.units,DC6Store.get('SIMBRIEF'),DC6Store.get('UNITS')]"); ok('taken',q==['Calvin','kg','Calvin','kg'],q)
        J("T.units='lb';T.save('UNITS','lb');T.kept={};T.restN=5;T.restAt=0"); pg.wait_for_timeout(5000); ok('yours to change',J("[T.units,DC6Store.get('UNITS')]")==['lb','lb'],J("T.units")); J("window.SKYSLATE_PILOT={sb:'Other',wt:'kg'};T.kept={};T.restN=5;T.restAt=0"); pg.wait_for_timeout(5000); q=J("[T.sbId,T.units]"); ok('a new name comes, weights stay',q==['Other','lb'],q); ok('no errors',not er,er[:3]); b.close()
else:
    from run import *
    with sync_playwright() as p:
        b,pg=boot(p); J=pg.evaluate; pg.wait_for_timeout(5500); g="[Settings.simbrief_id,Settings.weight_unit]"
        # Prefs is private, so start again with the line the app adds to the package
        pg.add_init_script("window.SKYSLATE_PILOT={sb:'Calvin',wt:'lb'};(()=>{const o=JSON.parse(sessionStorage.st||'{}'),p=new Proxy(o,{set(x,k,v){x[k]=v;sessionStorage.st=JSON.stringify(x);return true},deleteProperty(x,k){delete x[k];sessionStorage.st=JSON.stringify(x);return true}});Object.defineProperty(window,'ST',{get:()=>p,set(){}})})()"); pg.reload(); pg.wait_for_timeout(6500); q=J(g); ok('taken',q==['Calvin','lb'],q)
        pg.mouse.click(W/2,H/2); pg.wait_for_timeout(500); J("document.getElementById('sky-setup').style.display='none';SkySlate.apps.settings.act.unit('weight:kg')"); pg.wait_for_timeout(300); pg.reload(); pg.wait_for_timeout(6500); q=J(g); ok('yours to change',q[1]=='kg',q); b.close()
print(sum(R),'of',len(R))
