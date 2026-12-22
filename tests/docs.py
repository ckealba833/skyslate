import run
from run import *
C='/tmp/ms/Files/Community/';fam='777';v='pmdg-777-300ER';own=C+'skyslate-777/html_ui';run.FAM=fam;run.P=C+'pmdg-aircraft-77w/html_ui';d='/Pages/VCockpit/Instruments/PMDGTablet/'+v
h=open(own+d+'/PMDGTabletCA.html').read();h=re.sub(r'<script type="text/html" import-script="(/Pages[^"]+)"></script>',r'<script src="\1"></script>',h);h=re.sub(r'<script type="text/html" import-script="/JS[^>]*></script>','',h).replace('href="PMDGTablet.css"','href="%s/PMDGTablet.css"'%d);a,b_=h.split('<script src="',1)
run.html='<!DOCTYPE html><html><head><style>html,body{margin:0;height:100%}pmdg-tablet{display:block;width:1440px;height:1080px}</style><script src="/shim.js"></script></head><body>'+a+'<pmdg-tablet></pmdg-tablet><script src="'+b_+'</body></html>'
M=[]
def rt(r):
    q=re.sub(r'^https?://[^/]+','',r.request.url).split('?')[0]
    if 'SkySlate' in q:
        if os.path.exists(own+q): return r.fulfill(path=own+q)
        M.append(q);return r.abort()
    return route(r)
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport=dict(width=1440,height=1080));pg.route('**/*',rt);pg.goto('http://t.local/');pg.wait_for_timeout(5000);w=pg.wait_for_timeout;pg.set_default_timeout(3000)
    pg.mouse.click(720,540);w(500)
    for t in ['Start','Next','Next','Next','Go to Home Screen']: pg.get_by_text(t,exact=True).click();w(150)
    w(500);pg.locator('[data-tile=documents]').click();w(900);pg.screenshot(path='d0.png')
    pg.get_by_text('777 QRH').click();w(900);pg.screenshot(path='d1.png');pg.locator('[data-act=np]').first.click();w(600);pg.screenshot(path='d2.png');print('missing',M);b.close()
