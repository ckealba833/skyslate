# pictures of every app: python3 shots.py 737 [night]
import sys
from run import *
N='night' in sys.argv; out='/tmp/sh'+FAM+('n' if N else '')
if N: sys.argv.remove('night')
with sync_playwright() as p:
    b,pg=boot(p); pg.set_default_timeout(3000); pg.wait_for_timeout(5500); J=pg.evaluate; w=pg.wait_for_timeout; J(open(T+'patch.js').read())
    J("[['weight_unit','kg'],['pressure_unit','hpa'],['length_unit','m'],['simbrief_id','x']].forEach(k=>Settings.updateSetting(k[0],k[1]))")
    sh=lambda n:pg.screenshot(path=f'{out}_{n}.png')
    pg.mouse.click(W/2,H/2); w(500)
    for t in ['Start','Next','Next','Next','Go to Home Screen']: pg.get_by_text(t,exact=True).click(); w(120)
    J("t=>{document.querySelector('#sky-bar').click();document.querySelector('[data-act=qtheme]').click();SkySlate.quick(false)}") if N and J("document.getElementById('sky').className.indexOf('day')>=0") or (not N and J("document.getElementById('sky').className.indexOf('night')>=0")) else None
    w(300); sh('home0'); pg.locator('[data-act=next]').click(); w(9000); sh('home')
    def go(a,ms=900): J("SkySlate.goHome()"); w(400); J("a=>SkySlate.open(a)",a); w(ms)
    go('briefing',1500); sh('briefing')
    go('ground'); sh('load0'); pg.locator('[data-act=all3]').click(); w(3000); sh('load')
    for t in ['conn','doors','cars','serv']+(['turn'] if FAM=='777' else []): pg.locator(f'#app-ground [data-act=tab][data-a={t}]').click(); w(700); sh('g_'+t)
    go('ready'); sh('ready'); go('airports',2500); sh('airports'); go('flight',1500); sh('flight'); pg.locator('[data-act=view][data-a=log]').click(); w(600); sh('log'); J("SkySlate.apps.flight.view='map'")
    go('checklists'); sh('checklists'); go('performance',9000); sh('performance'); go('hold',1200); sh('hold'); go('charts',2500); sh('charts'); go('settings'); sh('settings'); J("SkySlate.apps.settings.tab='home';SkySlate.redraw()"); w(300); sh('sethome'); go('logbook'); sh('logbook'); go('divert',2500); sh('divert'); go('notes'); sh('notes'); go('documents'); sh('documents')
    if FAM=='777': go('etops',1500); sh('etops')
    J("SkySlate.goHome()"); w(500); J("SkySlate.Home.edit=true;SkySlate.Home.draw()"); w(300); sh('edit'); J("SkySlate.goHome()"); w(300); J("SkySlate.quick(true)"); w(300); sh('quick'); print('\n'.join(pg.log[:30])); b.close()
