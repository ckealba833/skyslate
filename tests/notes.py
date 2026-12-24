# Notes: write by hand or type, both on one page, and what comes from the PC app
import sys
from run import *
R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else m,flush=True)
with sync_playwright() as p:
    b,pg=boot(p); pg.set_default_timeout(3000); J=pg.evaluate; w=pg.wait_for_timeout; w(5500); J(open(T+'patch.js').read()); pg.mouse.click(W/2,H/2); w(500); J("document.getElementById('sky-setup').style.display='none';SkySlate.nav()"); sh=lambda n:pg.screenshot(path=f'o{FAM}_{n}.png'); big=lambda k:J("k=>SkySlate.apps.notes.%s()"%k,k)
    J("SkySlate.open('notes')"); w(800); r=J("(()=>{const r=document.getElementById('nt').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
    def line(x,y):
        pg.mouse.move(r[0]+x,r[1]+y); pg.mouse.down()
        for i in range(12): pg.mouse.move(r[0]+x+i*22,r[1]+y+(18 if i%2 else -18))
        pg.mouse.up(); w(100)
    line(420,90); ok('handwriting kept',len(big('ink'))==1); ok('no typing fields while writing',J("document.querySelectorAll('#nt input').length")==0); sh('write')
    pg.locator('[data-act=mode][data-a=type]').click(); w(500); ok('five lines to type on',J("document.querySelectorAll('#nt input').length")==5); ok('ink still there',J("document.querySelectorAll('#nt-s path[stroke-width]').length")>=5)
    def typ(i,t):
        pg.locator(f'#nt-f{i}').click(); w(300)
        for c in t: pg.locator(f'#sky-kb [data-a="{c}"]').click()
    typ(0,'hong'); typ(1,'a'); pg.locator('#sky-kb [data-a=BACK]').click(); typ(2,'5'); typ(3,'6'); [(pg.locator('#sky-kb [data-a=BACK]').click()) for _ in '6']; typ(4,'2417'); w(200); q=J("[document.getElementById('nt-f4').getBoundingClientRect().bottom,document.getElementById('sky-kb').getBoundingClientRect().top]"); ok('last line is above the keyboard',q[0]<=q[1],q); sh('type'); pg.locator('#sky-kb [data-a=DONE]').click(); w(300); ok('typed text kept',big('text')==['HONG','','5','','2417'],big('text')); ok('page moves back',J("document.getElementById('nt-l').style.top") in('0px','-0px'))
    line(420,300); ok('typing never draws',len(big('ink'))==1)
    pg.locator('[data-act=undo]').click(); w(400); ok('undo takes the last line back',big('text')[4]=='' and big('text')[0]=='HONG',big('text'))
    pg.locator('[data-act=mode][data-a=write]').click(); w(500); ok('typed text shows while writing','HONG' in J("document.getElementById('nt-s').textContent")); line(420,300); ok('and you can write next to it',len(big('ink'))==2); sh('both')
    pg.locator('[data-act=pg][data-a=blank]').click(); w(400); pg.locator('[data-act=mode][data-a=type]').click(); w(400); ok('blank page has lines',J("document.querySelectorAll('#nt input').length")==8); typ(4,'x'); typ(5,'y'); typ(6,'z'); typ(7,'ab'); w(200); ok('small letters there',J("document.getElementById('nt-f7').value")=='ab'); sh('blank'); pg.locator('[data-act=pg][data-a=craft]').click(); w(400); ok('each page its own',J("document.getElementById('nt-f0').value")=='HONG'); J("SkySlate.open('flight')"); w(600); J("SkySlate.open('notes')"); w(600); ok('still there later',J("document.getElementById('nt-f0').value")=='HONG')
    pg.locator('[data-act=clr]').click(); w(400); ok('cleared',not ''.join(big('text')) and not big('ink')); pg.locator('.sktoast .un').click(); w(400); ok('clear undone',big('text')[0]=='HONG' and len(big('ink'))==2)
    J("SkySlate.apps.settings.act.osk('0')"); J("SkySlate.open('notes')"); w(500); pg.locator('#nt-f1').click(); pg.keyboard.type('Albus 1a'); w(200); ok('PC keyboard',big('text')[1]=='Albus 1a' and J("getComputedStyle(document.getElementById('sky-kb')).display")=='none',big('text')); sh('pc')
    # a finished checklist stays until the pilot goes on
    J("SkySlate.apps.checklists.j=0;SkySlate.open('checklists')"); w(600); n=J("SkySlate.apps.checklists.L[0].s[0].i.length")
    for i in range(n):
        if not J("i=>!!SkySlate.apps.checklists.tk()['0.0.'+i]",i): pg.locator(f'#ck-b [data-act=tick][data-a="{i}"]').click(); w(80)
    t=J("document.getElementById('sky-toast').textContent"); w(3500); ok('list complete, and it stays','complete' in t and J("SkySlate.apps.checklists.j")==0,(t,J("SkySlate.apps.checklists.j"))); sh('list'); pg.locator('#app-checklists .btn.big').click(); w(400); ok('Next goes on',J("SkySlate.apps.checklists.j")==1)
    bad=[l for l in pg.log if ('PAGEERR' in l and 'innerText' not in l and 'PMDGTablet' not in l) or ('[SkySlate]' in l and re.search('app |action|beat|event|failed|icon|nav',l))]; ok('no errors',not bad,bad[:5]); b.close()
print(sum(R),'of',len(R))
