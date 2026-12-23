# loading speeds on the 777 and 737: python3 load.py 777|737
import sys
from run import *
R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else m,flush=True)
with sync_playwright() as p:
    b,pg=boot(p); pg.set_default_timeout(3000); J=pg.evaluate; w=pg.wait_for_timeout; w(5500); J(open(T+'patch.js').read()); J("[['weight_unit','kg'],['pressure_unit','hpa'],['length_unit','m'],['simbrief_id','x']].forEach(k=>Settings.updateSetting(k[0],k[1]))"); er=[]; pg.on('pageerror',lambda e:er.append(str(e)[:200]))
    txt=lambda s:J("s=>{const e=document.querySelector(s);return e?e.textContent:''}",s); sh=lambda n:pg.screenshot(path=f'l{FAM}_{n}.png'); act=lambda a,x='':pg.locator('#gr-b [data-act=%s]%s'%(a,x)).first.click(); dlg=lambda a:(pg.locator('#sky-dlg '+a).first.click(),w(250))
    WB="SENT.filter(m=>m.message_tag==='wb_payload').map(m=>{const k=Object.keys(m.data)[0];return [k,m.data[k]]})"
    # when each request was made
    J("window.WT=[];const o_=SENT.push;SENT.push=function(m){if(m&&m.message_tag==='wb_payload')WT.push(Date.now());return o_.apply(this,arguments)};0")
    pg.mouse.click(W/2,H/2); w(500); J("document.getElementById('sky-setup').style.display='none';SkySlate.open('flight')"); w(400); J("document.querySelector('[data-act=loadplan]').click()"); w(3200)
    J("SENT.length=0;SkySlate.open('ground')"); w(1200); ok('starts with Instant','Speed: Instant' in txt('#gr-b')); sh('ready')
    plan=J("[Math.round(SkySlate.Load&&document&&0),0]"); act('spd'); w(300); sh('speeds'); dlg('[data-act=sfuel][data-a=real]'); dlg('[data-act=spax][data-a=fast]'); dlg('.btn[data-act=dlgclose]'); ok('one speed for each','Speed: Mixed' in txt('#gr-b') and J("['fuel','pax','cargo'].map(k=>SkySlate.Load.sp(k)).join()")=='real,fast,inst')
    act('all3'); w(1500); s=J(WB); ok('instant goes at once, the others do not',[k for k,_ in s if k!='cargo_weight_total']==[] or len(s)<=2,s); ok('cargo is done',any(k=='cargo_weight_total' for k,_ in s) and J("!SkySlate.Load.j.cargo&&!!SkySlate.Load.j.fuel&&!!SkySlate.Load.j.pax"),s)
    q=J("['fuel','pax'].map(k=>[SkySlate.Load.j[k].d,SkySlate.Load.j[k].p[0]])"); print('seconds',q); ok('realistic is longer than fast',q[0][0]>300 and q[1][0]<=300,q)
    w(9500); s=J(WB); t=J("WT"); print(s); ok('small steps up',len(s)>=3 and s[-1][1]!=round(q[0][1][2])); ok('never two within four seconds',all(y-x>=3900 for x,y in zip(t[1:],t[2:])),[y-x for x,y in zip(t,t[1:])]); x=txt('#gr-b'); ok('time left and percent','Loading, ' in x and 'min left' in x and 'Fuel ' in x and '%' in x,x[:200]); sh('loading')
    J("SkySlate.home()"); w(600); ok('the step on Home says so','Loading, ' in J("JSON.stringify(SkySlate.Flow.l||[])")); J("SkySlate.open('ground')"); w(500)
    act('lpause'); w(1200); n=len(J(WB)); w(5000); ok('pause',len(J(WB))==n and 'Loading is paused' in txt('#gr-b')); sh('paused'); act('lpause'); w(5500); ok('and on',len(J(WB))>n)
    J("SV['GENERAL ENG COMBUSTION:1']=1;0"); w(2500); n=len(J(WB)); w(5000); x=txt('#gr-b'); ok('stops with an engine running',len(J(WB))==n and 'An engine is running' in x,x[:150]); act('lpause'); w(500); ok('and not on again while it runs',J("!!SkySlate.Load.halt")); J("SV['GENERAL ENG COMBUSTION:1']=0;0"); w(1500); act('lpause'); w(1000); ok('goes on after',not J("!!SkySlate.Load.halt"))
    J("(()=>{const q=SkySlate.Load.j.pax;q.e=q.d-3})()"); w(14000); s=J(WB); px=[v for k,v in s if k=='pax_count_total']; ok('ends on the exact number',px and px[-1]==q[1][1][2] and J("!SkySlate.Load.j.pax"),px[-3:]); act('lfin'); w(1500); s=J(WB); ok('finish now loads the rest',s[-1]==['fuel_total_lbs',round(q[0][1][2])] and J("!SkySlate.Load.on()"),s[-2:])
    # by hand, one class at a time, and a speed that is changed on the way
    act('edit','[data-a=pax]'); w(300); pg.locator('#gr-0').evaluate("e=>e.value='4'"); dlg('[data-act=save]'); w(800); ok('a change by hand is slow too',J("!!SkySlate.Load.j.pax&&SkySlate.Load.j.pax.p[0][0]!=='pax_count_total'")); act('spd'); w(200); dlg('[data-act=sall][data-a=inst]'); dlg('.btn[data-act=dlgclose]'); ok('Instant finishes it',J("!SkySlate.Load.on()") and J(WB)[-1][1]==4,J(WB)[-1]); ok('one speed for all','Speed: Instant' in txt('#gr-b'))
    # a restart by hand goes on, a new flight does not
    act('spd'); w(200); dlg('[data-act=sall][data-a=real]'); dlg('.btn[data-act=dlgclose]'); act('edit','[data-a=fuel]'); w(300); pg.locator('#gr-0').evaluate("e=>e.value='9000'"); dlg('[data-act=save]'); w(1500); ok('kept for a restart',J("(()=>{const l=SkySlate.Load,o=l.j;l.save();l.j={};l.resume();return !!l.j.fuel&&l.j.fuel.p[0][2]===o.fuel.p[0][2]})()")); J("SkySlate.Load.finish()")
    ok('no errors',not er,er); b.close()
print(sum(R),'of',len(R))
