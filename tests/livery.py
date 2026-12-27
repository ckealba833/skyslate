# records for each livery, and an empty tablet at every load: python3 livery.py 777|737
from run import *
R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else m,flush=True)
V='777-300ER' if FAM=='777' else '737-800'
with sync_playwright() as p:
    b,pg=boot(p); pg.set_default_timeout(3000); J=pg.evaluate; w=pg.wait_for_timeout; ST=None
    def load(name,air='',keep=None):
        # a new load of the aircraft: a new page, with the sim's store as it was
        global ST
        ST=J("JSON.stringify(ST)") if ST is not None else None
        pg.unroute('**/*'); add=";Object.assign(SV,%s);"%json.dumps({'LIVERY NAME':name,'ATC AIRLINE':air,'TITLE':'PMDG '+V})+(";Object.assign(ST,%s);"%ST if ST else '')+(keep or '')
        def r2(r):
            if r.request.url.endswith('/shim.js'): return r.fulfill(body=open(T+'shim.js').read().replace('B77W','B77W' if FAM=='777' else 'B738')+add,content_type='text/javascript')
            return route(r)
        pg.route('**/*',r2); pg.goto('http://t.local/'); w(5500); J(open(T+'patch.js').read()); J("[['weight_unit','kg'],['simbrief_id','x']].forEach(k=>Settings.updateSetting(k[0],k[1]));document.getElementById('sky-setup').style.display='none'"); ST=ST or '{}'; pg.mouse.click(W/2,H/2); w(500)
    fl=lambda no:J("n=>{const l=SkySlate.Liv.book();l.unshift({out:1,off:2,on:3,inn:4,a:'RPLL',to:'VHHH',no:n,fpm:150,day:[2026,12,27],ac:(window.pmdg_tablet_path||'').replace(/^.*pmdg-/,'')});SkySlate.Liv.setBook(l)}",no); n=lambda:J("SkySlate.Liv.book().map(c=>c.no)"); logb=lambda t='fl':(J("SkySlate.open('logbook')"),w(300),J("t=>SkySlate.apps.logbook.act.tab.call(SkySlate.apps.logbook,t)",t),w(400),J("document.getElementById('sky-app').textContent"))[-1]
    load('PMDG House'); J("a=>{const s=JSON.stringify(a);for(let i=0;i*2000<s.length;i++)SetStoredData(PF()+'book-'+i,JSON.stringify(s.substr(i*2000,2000)));}",[]) if 0 else None
    # flights from the shared logbook of older versions
    J("""()=>{const v=(window.pmdg_tablet_path||'').replace(/^.*pmdg-/,'');window.old=[['PAL306',v],['SIA12',v],['PAL9','777-200ER']].map(x=>({out:1,off:2,on:3,inn:4,a:'RPLL',to:'VHHH',no:x[0],ac:x[1],fpm:200,day:[2026,12,20]}))}"""); J("SkySlate.Store.setBig('book',old)")
    ok('the house livery starts with an empty logbook',n()==[] and 'PMDG House' in logb(),n()); fl('HOUSE1')
    load('Philippine Airlines','PAL'); ok('the old PAL flight goes to the PAL livery, only of this type',n()==['PAL306'],n()); fl('PAL1')
    J("SkySlate.open('flight')"); w(300); J("document.querySelector('[data-act=loadplan]').click()"); w(3200); J("""()=>{const S=SkySlate.Store;S.setBig('ink-craft',[[[1,1],[9,9]]]);S.set('fl-fin',{add:500,s:[[[1,1],[5,5]]],t:1});S.set('aprec',['RPLL']);S.set('ticks',{a:1});const T=SkySlate.Tech,o=T.get();o.d.unshift({t:'Reading light',by:'You',d:'27 Dec',s:0});o.ac={s:[[[1,1],[9,9]]],ld:SkySlate.Fresh.id,t:'By you'};T.put(o);S.set('lspd',{fuel:'fast'})}"""); t=logb('tech'); ok('signed on this flight','Signed' in t and 'Reading light' in t)
    state="()=>{const S=SkySlate.Store;return [!!SkySlate.Plan.p,(S.getBig('ink-craft')||[]).length,Object.keys(S.get('fl-fin',{})).length,S.get('aprec',[]).length,S.get('recent',[]).length,Object.keys(S.get('ticks',{})).length]}"
    J("SkySlate.Store.set('load',SkySlate.Fresh.id-60000)"); load('Philippine Airlines','PAL'); ok('the same livery again: nothing of the last flight',J(state)==[False,0,0,0,0,0],J(state)); t=logb('tech'); ok('its log is there, and not signed',n()==['PAL1','PAL306'] and 'Reading light' in t and 'Signed' not in t and 'Accept the aircraft' in t,(n(),t[:300])); ok('settings stay',J("SkySlate.Store.get('lspd',{}).fuel")=='fast')
    load('Singapore Airlines','SIA'); t=logb('tech'); ok('another livery sees none of it',n()==['SIA12'] and 'Reading light' not in t and 'Signed' not in t,(n(),t[:200])); J("SkySlate.Store.set('setup',true);document.getElementById('sky-setup').style.display='none'"); logb(); pg.screenshot(path=f'/tmp/w/liv{FAM}.png')
    load('PMDG House'); ok('the house livery has its own',n()==['HOUSE1'],n())
    # restarted by hand: the flight goes on
    J("SkySlate.open('flight')"); w(300); J("document.querySelector('[data-act=loadplan]').click()"); w(3200); J("SkySlate.Store.set('keep',Date.now())"); load('PMDG House'); ok('Restart tablet keeps the flight',J("!!SkySlate.Plan.p"))
    J("SkySlate.Store.set('keep',Date.now())"); load('Philippine Airlines','PAL'); ok('but not into another livery',not J("!!SkySlate.Plan.p"))
    # the livery is changed without a new page, and a name that comes late
    J("SkySlate.open('flight')"); w(300); J("document.querySelector('[data-act=loadplan]').click()"); w(3200); J("Object.assign(SV,{'LIVERY NAME':'Singapore Airlines','ATC AIRLINE':'SIA'})"); w(12500); ok('livery changed while running: empty, with its own log',not J("!!SkySlate.Plan.p") and n()==['SIA12'],n())
    J("SkySlate.open('flight')"); w(300); J("document.querySelector('[data-act=loadplan]').click()"); w(3200); J("SV['LIVERY FOLDER']='sia-late'"); w(12500); ok('a detail that comes late does not clear anything',J("!!SkySlate.Plan.p"))
    bad=[l for l in pg.log if ('PAGEERR' in l and 'innerText' not in l and 'PMDGTablet' not in l) or ('[SkySlate]' in l and re.search('app |action|beat|event|failed|icon|nav',l))]; ok('no errors',not bad,bad[:5]); b.close()
print(sum(R),'of',len(R))
