import json,sys,os,re,io
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
FAM=sys.argv[1] if len(sys.argv)>1 else '777'; PK,VAR={'777':('pmdg-aircraft-77w','pmdg-777-300ER'),'737':('pmdg-aircraft-738','pmdg-737-800')}[FAM]; W,H=(int(sys.argv[2]),int(sys.argv[3])) if len(sys.argv)>3 else (1440,1080)
P=os.environ.get('PMDG_FILES','pmdg')+'/%s/html_ui'%PK; D=os.path.dirname(os.path.abspath(__file__))+'/../dist'; V='/Pages/VCockpit/Instruments/PMDGTablet/'+VAR; T=os.path.dirname(os.path.abspath(__file__))+'/'
html=f'''<!DOCTYPE html><html><head><style>html,body{{margin:0;height:100%}}pmdg-tablet{{display:block;width:{W}px;height:{H}px}}</style><script src="/shim.js"></script><link rel="stylesheet" href="{V}/PMDGTablet.css"></head><body><script type="text/html" id="PMDGTablet"><div class="container-flex" id="FullScreen" data-tablet-side="ca"><div id="StatusBar"></div><div id="AppContent"></div></div></script><script>window.pmdg_tablet_path="{V}";</script><pmdg-tablet></pmdg-tablet><script src="/ds.js"></script><script src="{V}/PMDGTablet.js"></script>{"".join(f'<script src="/Pages/VCockpit/Instruments/SkySlate{FAM}/{x}.js"></script>' for x in("config","user","skyslate"))}</body></html>'''
ofp=open(T+'ofp.json').read()
if FAM=='737': ofp=ofp.replace('B77W','B738')
def chart():
    im=Image.new('RGB',(1200,1700),'white');d=ImageDraw.Draw(im);d.rectangle((60,200,1140,1400),outline='black',width=4)
    for i in range(8): d.line((60+i*154,200,60+i*154,1400),fill='#ccc');d.line((60,200+i*171,1140,200+i*171),fill='#ccc')
    d.text((80,80),'TEST CHART',fill='black',font_size=60);b=io.BytesIO();im.save(b,'PNG');return b.getvalue()
CH=chart(); tile=Image.new('RGB',(1024,1024),'#232B33');ImageDraw.Draw(tile).rectangle((0,0,1023,1023),outline='#3a4550',width=3);b=io.BytesIO();tile.save(b,'JPEG');TL=b.getvalue()
def route(r):
    u=r.request.url; p=re.sub(r'^https?://[^/]+','',u).split('?')[0]
    if u.startswith('http://t.local'):
        if p=='/': return r.fulfill(body=html,content_type='text/html')
        if 'chart.png' in u: return r.fulfill(body=CH,content_type='image/png')
        if p=='/shim.js': return r.fulfill(body=open(T+'shim.js').read().replace('B77W','B77W' if FAM=='777' else 'B738'),content_type='text/javascript')
        if p=='/ds.js': return r.fulfill(body='',content_type='text/javascript')
        if p.endswith('_icon.png') or p.endswith('_outline.png'):
            im=Image.new('RGB',(128,128),'#0079C2');ImageDraw.Draw(im).ellipse((30,30,98,98),fill='white');b=io.BytesIO();im.save(b,'PNG');return r.fulfill(body=b.getvalue(),content_type='image/png')
        f=D+p.replace('/Pages/VCockpit/Instruments','') if 'SkySlate' in p else P+p
        return r.fulfill(path=f) if os.path.exists(f) else (print('',0) or r.fulfill(status=404))
    if 'fetcher' in u: return r.fulfill(body=ofp,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'})
    if 'metar.vatsim' in u:
        i=p[1:];m={'RPLL':'RPLL 220700Z 08008KT 9999 FEW020 29/23 Q1010 NOSIG','VHHH':'VHHH 220730Z 05012KT 9999 FEW018 SCT030 19/12 Q1021 NOSIG'}.get(i); return r.fulfill(body=m or '',headers={'Access-Control-Allow-Origin':'*'})
    if 'vatsim-data' in u: return r.fulfill(body=json.dumps({'controllers':[{'callsign':'VHHH_TWR','frequency':'118.200','facility':4}],'atis':[{'callsign':'VHHH_ATIS','text_atis':['HONG KONG ATIS K','RWY 07L']}]}),headers={'Access-Control-Allow-Origin':'*'})
    if 'maps.pmdg' in u: return r.fulfill(body=TL,content_type='image/jpeg')
    if False or '.gif' in u: return r.fulfill(body=CH,content_type='image/png')
    return r.abort()
def boot(p):
    b=p.chromium.launch(); pg=b.new_page(viewport=dict(width=W,height=H)); pg.log=[]
    pg.on('pageerror',lambda e:pg.log.append('PAGEERR '+str(e)[:300]+' '+str(e.stack)[:300])); pg.on('console',lambda m:pg.log.append(m.text[:400]) if ('SkySlate' in m.text or m.type=='error') else None)
    pg.route('**/*',route); pg.goto('http://t.local/'); return b,pg
if __name__=='__main__':
    with sync_playwright() as p:
        b,pg=boot(p); pg.wait_for_timeout(9000); print('\n'.join(pg.log[:40])); pg.screenshot(path='boot.png'); b.close()
