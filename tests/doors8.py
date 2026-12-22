# The door page of all eight variants, as pictures in the current folder
import run
from run import *
C='/tmp/ms/Files/Community/'
V={'pmdg-737-600':'736','pmdg-737-700':'737','pmdg-737-800':'738','pmdg-737-900':'739','pmdg-777-200ER':'77er','pmdg-777-200LR':'77l','pmdg-777-300ER':'77w','pmdg-777F':'77f'}
with sync_playwright() as p:
    for v,k in V.items():
        fam=v[5:8]; own=C+'skyslate-'+fam+'/html_ui'; run.FAM=fam; run.P=C+'pmdg-aircraft-'+k+'/html_ui'; d='/Pages/VCockpit/Instruments/PMDGTablet/'+v
        for side in('CA',):
            h=open(own+d+'/PMDGTablet%s.html'%side).read()
            h=re.sub(r'<script type="text/html" import-script="(/Pages[^"]+)"></script>',r'<script src="\1"></script>',h); h=re.sub(r'<script type="text/html" import-script="/JS[^>]*></script>','',h).replace('href="PMDGTablet.css"','href="%s/PMDGTablet.css"'%d)
            a,b_=h.split('<script src="',1)
            run.html='<!DOCTYPE html><html><head><style>html,body{margin:0;height:100%}pmdg-tablet{display:block;width:1440px;height:1080px}</style><script src="/shim.js"></script></head><body>'+a+'<pmdg-tablet></pmdg-tablet><script src="'+b_+'</body></html>'
            def rt(r):
                q=re.sub(r'^https?://[^/]+','',r.request.url).split('?')[0]
                if 'SkySlate' in q: return r.fulfill(path=own+q) if os.path.exists(own+q) else (print('MISSING',q),r.abort())
                return route(r)
            b=p.chromium.launch(); pg=b.new_page(viewport=dict(width=1440,height=1080)); L=[]; pg.on('pageerror',lambda e:L.append(str(e)[:200])); pg.on('console',lambda m:L.append(m.text[:200]) if 'SkySlate' in m.text else None); pg.route('**/*',rt); pg.goto('http://t.local/'); pg.wait_for_timeout(4500)
            J=pg.evaluate
            J("document.querySelectorAll('#sky-lock,#sky-setup').forEach(e=>e.style.display='none')")
            J("SkySlate.open('ground')"); pg.wait_for_timeout(1500)
            try:
                pg.locator('#app-ground').get_by_text('Doors',exact=True).first.click(timeout=4000); pg.wait_for_timeout(1500)
            except Exception as e: print(v,str(e)[:200])
            pg.screenshot(path=f'door_{k}.png'); b.close()
