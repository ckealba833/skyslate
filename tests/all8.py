import run
from run import *
C='/tmp/ms/Files/Community/'
V={'pmdg-737-600':'736','pmdg-737-700':'737','pmdg-737-800':'738','pmdg-737-900':'739','pmdg-777-200ER':'77er','pmdg-777-200LR':'77l','pmdg-777-300ER':'77w','pmdg-777F':'77f'}
with sync_playwright() as p:
    for v,k in V.items():
        fam=v[5:8]; own=C+'skyslate-'+fam+'/html_ui'; run.FAM=fam; run.P=C+'pmdg-aircraft-'+k+'/html_ui'; d='/Pages/VCockpit/Instruments/PMDGTablet/'+v
        for side in('CA','FO'):
            h=open(own+d+'/PMDGTablet%s.html'%side).read()
            h=re.sub(r'<script type="text/html" import-script="(/Pages[^"]+)"></script>',r'<script src="\1"></script>',h); h=re.sub(r'<script type="text/html" import-script="/JS[^>]*></script>','',h).replace('href="PMDGTablet.css"','href="%s/PMDGTablet.css"'%d)
            a,b_=h.split('<script src="',1)
            run.html='<!DOCTYPE html><html><head><style>html,body{margin:0;height:100%}pmdg-tablet{display:block;width:1440px;height:1080px}</style><script src="/shim.js"></script></head><body>'+a+'<pmdg-tablet></pmdg-tablet><script src="'+b_+'</body></html>'
            def rt(r):
                q=re.sub(r'^https?://[^/]+','',r.request.url).split('?')[0]
                if 'SkySlate' in q: return r.fulfill(path=own+q) if os.path.exists(own+q) else (print('MISSING',q),r.abort())
                return route(r)
            b=p.chromium.launch(); pg=b.new_page(viewport=dict(width=1440,height=1080)); L=[]; pg.on('pageerror',lambda e:L.append(str(e)[:200])); pg.on('console',lambda m:L.append(m.text[:200]) if 'SkySlate' in m.text else None); pg.route('**/*',rt); pg.goto('http://t.local/'); pg.wait_for_timeout(4500)
            im=pg.evaluate("(document.querySelector('#sky-wall img')||{}).src"); print(v,side,[x for x in L],(im or '').split('/')[-1], 'ETOPS' if pg.locator('[data-tile=etops]').count() else '-'); pg.screenshot(path=f'i_{k}{side}.png'); b.close()
