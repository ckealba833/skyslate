import dc6 as D
from playwright.sync_api import sync_playwright
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,x)
with sync_playwright() as p:
    b,pg,er=D.boot(p); J=pg.evaluate; w=pg.wait_for_timeout; w(6000); pg.mouse.click(1000,900); w(500)
    L=lambda m,lb,da=0,wi=0:J(f"dc6Landing({{mode:'{m}',lb:{lb},da:{da},wind:{wi}}})")
    ok('limits',J("[DC6_MZFW,DC6_MLW,DC6_MTOW]")==[83200,88200,102800])
    ok('80,000 lb still from the chart',abs(L('f50',80000)['dist']-2851)<1 and abs(L('f40',80000)['dist']-3205)<1)
    for m in('f50','f40'):
        for da in(0,2000,5000):
            r=[L(m,x,da)['dist'] for x in range(78000,88201,200)]; s=[b2-a for a,b2 in zip(r,r[1:])]; ok(f'{m} {da} ft grows evenly, no jump',min(s)>=0 and max(s)<60,(round(r[0]),round(r[-1]),round(min(s)),round(max(s))))
    ok('threshold speed',L('f50',88000)['vat']==106 and L('f40',88000)['vat']==111)
    ok('full flaps limited when it is high and hot',L('f50',88000,2500)['r']['heavy'] and not L('f40',88000,2500)['r']['heavy'],[round(L(m,88000,2500)['r']['cap']) for m in('f50','f40')])
    ok('not heavy at 82,000 at 2,500 ft',not L('f50',82000,2500)['r']['heavy']); ok('chart limit unchanged above 5,000 ft',L('f50',79500,6010)['r']['heavy'] and round(L('f50',79500,6010)['r']['cap'])==78000)
    for lb,ex in((79000,0),(85000,1),(89000,2)):
        J(f"T.fl={{dep:'RPLL',arr:'RPVM'}};T.pf.side='ld';T.pf.ld.lb={lb};T.pf.ld.mode='f40';T.pf.ld.len=11000;T.pf.ld.oat=15;T.pf.ld.elev=100;T.pf.ld.wind=5;T.go('pld')"); w(700)
        t=pg.evaluate("document.body.innerText"); ok(f'page at {lb}',('estimate at this weight' in t)==(ex==1) and ('Over landing weight' in t)==(ex==2)); pg.screenshot(path=f'/tmp/w/lim_pld{lb}.png')
    FIT="""()=>{const n=[...document.querySelectorAll('*')].filter(e=>!e.children.length&&/estimate at this|Strong crosswind|limit here|crosswind is above|Wet power|level runway|slush/.test(e.textContent)&&e.offsetParent),s=[...document.querySelectorAll('*')].filter(e=>!e.children.length&&/^(Runway is long|Runway too|Too |Over )/.test(e.textContent)&&/bottom/.test(e.getAttribute('style')||''))[0];return [n.length,!s||n.every(e=>e.getBoundingClientRect().bottom<=s.getBoundingClientRect().top+1)]}"""
    for side,set in (('ld',"T.pf.ld.lb=85000;T.pf.ld.mode='f40'"),('ld',"T.pf.ld.lb=88000;T.pf.ld.mode='f50';T.pf.ld.oat=35"),('ld',"T.pf.ld.lb=87000;T.pf.ld.mode='f50';T.pf.ld.oat=35;S['AMBIENT WIND VELOCITY']=30"),('to',"T.pf.to.lb=101000;T.pf.to.mode='wet';T.pf.to.len=11000"),('to',"T.pf.to.slush=true;T.pf.to.slope=1")):
        J(f"{set};T.pf.side='{side}';T.go('{'pld' if side=='ld' else 'pto'}')"); w(700); f=J(FIT); ok('notes are not hidden '+set[:44],f[0]>0 and f[1],f); pg.screenshot(path=f'/tmp/w/lim_{side}_{len(set)}.png')
    J("T.pf.ld={mode:'f50'};Object.assign(S,{});T.go('load')"); w(600); t=J("document.body.innerText"); ok('load sheet shows them','of 83,200' in t and 'of 88,200' in t); pg.screenshot(path='/tmp/w/lim_lim_load.png')
    ok('no errors',not er,er); b.close()
print('failed',bad)
