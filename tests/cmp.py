from run import *
import run
from PIL import ImageChops
def go(p,sky):
    if not sky: run.html=re.sub(r'<script src="/Pages/VCockpit/Instruments/SkySlate.*?</script>','',html)
    else: run.html=html
    b,pg=boot(p); pg.wait_for_timeout(5000); out=[]
    if sky:
        pg.mouse.click(W/2,H/2); pg.wait_for_timeout(500)
        for t in ['Start','Next','Next','Next','Go to Home Screen']: pg.get_by_text(t,exact=True).click(); pg.wait_for_timeout(150)
        pg.wait_for_timeout(600)
    for a in ['manuals','weightbalance','fs_actions','efb']:
        if sky and a!='opt': pg.evaluate("SkySlate.goHome()"); pg.wait_for_timeout(500); pg.locator('#sky-home .tile',has_text='PMDG').click(); pg.wait_for_timeout(500); pg.locator('#sky-folder [data-tile="pmdg:'+a+'"]').click(); pg.wait_for_timeout(900)
        else: pg.evaluate("a=>document.querySelector('pmdg-tablet').eventBus.getPublisher().pub('current_app',a)",a); pg.wait_for_timeout(900)
        out.append(Image.open(io.BytesIO(pg.screenshot())).convert('RGB').crop((0,42,W,H-45)))
    b.close(); return out
with sync_playwright() as p:
    A=go(p,False);B=go(p,True)
for n,a,b in zip('manuals wb ground efb opt'.split(),A,B):
    d=ImageChops.difference(a,b).convert('L').point(lambda v:255 if v>24 else 0); print(n,d.getbbox(),sum(1 for v in d.getdata() if v)/(a.width*a.height)); a.save(f'c_{n}0.png'); b.save(f'c_{n}1.png')
