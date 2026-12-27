# sim rate 1x, 2x, 4x and never more, the panel shows the real one, and tyres as PMDG means them
from run import *
R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else m,flush=True)
with sync_playwright() as p:
    b,pg=boot(p); J=pg.evaluate; w=pg.wait_for_timeout; w(5500); J(open(T+'patch.js').read()); pg.mouse.click(W/2,H/2); w(500); J("document.getElementById('sky-setup').style.display='none';SkySlate.nav()")
    # a sim that takes 0.7 s, with PMDG's steps up to 16x
    J("""window.HI=1;window.DEAD=false;window.n0=SENT.length;setInterval(()=>{for(;n0<SENT.length;n0++){const m=SENT[n0];if(m.message_tag!=='auto_cruise')continue;const d=m.data;if(d.time_compression_ratio)GS.autocruise.time_compression_ratio=d.time_compression_ratio;if(d.increment_sr)setTimeout(()=>{SV['E:SIMULATION RATE']=Math.min(16,SV['E:SIMULATION RATE']*2);HI=Math.max(HI,SV['E:SIMULATION RATE'])},700);if(d.reset)setTimeout(()=>{SV['E:SIMULATION RATE']=1},700)}},50);
      const o=SimVar.SetSimVarValue;SimVar.SetSimVarValue=(n,u,v)=>{if(/^K:SIM_RATE/.test(n)){if(!DEAD)setTimeout(()=>{SV['E:SIMULATION RATE']*=/INCR/.test(n)?2:.5},700);return Promise.resolve()}return o(n,u,v)};SV['E:SIMULATION RATE']=1;0""")
    rate=lambda:J("SV['E:SIMULATION RATE']"); on=lambda:J("[...document.querySelectorAll('#sky-quick .q3 .qb.on')].map(e=>e.textContent).join()"); bar=lambda:J("document.getElementById('sky-bar').textContent")
    pg.mouse.click(W/2,12); w(500); ok('three choices',J("[...document.querySelectorAll('#sky-quick .q3 .qb')].map(e=>e.textContent).join()")=='1x,2x,4x' and on()=='1x',on())
    def tap(v,ms=4200): pg.locator(f'#sky-quick [data-act=simrate][data-a="{v}"]').click(); w(ms)
    for v in (2,4,2,1,4,1): tap(v); ok(f'{v}x: sim, panel and bar agree',rate()==v and on()==f'{v}x' and ((f'Sim rate {v}x' in bar()) if v>1 else 'Sim rate' not in bar()),(rate(),on(),bar()))
    ok('never above 4x on the way',J('HI')==4,J('HI')); tap(4); pg.screenshot(path=f'/tmp/w/rate{FAM}.png')
    J("SV['E:SIMULATION RATE']=2;0"); w(1500); ok('changed elsewhere: the open panel follows',on()=='2x' and 'Sim rate 2x' in bar(),(on(),bar()))
    J("SV['E:SIMULATION RATE']=16;0"); w(6500); ok('faster from the keyboard goes back to 4x',rate()==4 and on()=='4x',rate())
    ok('PMDG time skip up to 4x at most',J("SENT.some(m=>m.message_tag==='auto_cruise'&&m.data.time_compression_ratio===2)"))
    J("DEAD=true;0"); tap(2,8500); ok('another way when a step does nothing',rate()==2,rate()); J("DEAD=false;0"); tap(1); J("SkySlate.quick(false)")
    # tyres
    def tyres(nose,main,flag,extra=None):
        J("([n,m,f,x])=>{const g=SkySlate.gs.ground_maint;['nose_tires_state','mlg_tires_state','nose_tires_nonnormal','mlg_tires_nonnormal','mlg_tires_inoperable'].forEach(k=>delete g[k]);if(n){g.nose_tires_state=n;g.mlg_tires_state=m;}if(f){g.nose_tires_nonnormal=[false,false];g.mlg_tires_nonnormal=f}if(x)g.mlg_tires_inoperable=x;SkySlate.apps.ground.tab='serv';SkySlate.open('ground');SkySlate.apps.ground.tick()}",[nose,main,flag,extra]); w(120); return J("(()=>{const m=/Tyres(.*?)(Good|Worn|Replace now)/.exec(document.getElementById('gr-b').textContent);return m?m[1]+'|'+m[2]:document.getElementById('gr-b').textContent.slice(0,200)})()")
    Z=[0]*12; F=[True]*5+[False]*7
    t=tyres([0,0],Z,F); ok('five flags, all tyres blue: good',t=='All good|Good',t); t=tyres([1,1],[1]*12,[False]*12); ok('green is good',t=='All good|Good',t); t=tyres([0,0],[2]+[0]*11,F); ok('orange is worn',t=='1 tyre getting worn|Worn',t); t=tyres([0,0],[3,4]+[0]*10,F); ok('red needs replacing',t=='2 tyres need replacing|Replace now',t)
    t=tyres(None,None,None,[False]*4); ok('737 good',t=='All good|Good',t); t=tyres(None,None,None,[True,False,False,False]); ok('737 burst',t=='1 tyre needs replacing|Replace now',t)
    bad=[l for l in pg.log if ('PAGEERR' in l and 'innerText' not in l and 'PMDGTablet' not in l) or ('[SkySlate]' in l and re.search('app |action|beat|event|failed|icon|nav',l))]; ok('no errors',not bad,bad[:5]); b.close()
print(sum(R),'of',len(R))
