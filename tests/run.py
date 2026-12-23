import json,sys,os,re,io
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
FAM=sys.argv[1] if len(sys.argv)>1 else '777'; PK,VAR={'777':('pmdg-aircraft-77w','pmdg-777-300ER'),'737':('pmdg-aircraft-738','pmdg-737-800')}[FAM]; W,H=(int(sys.argv[2]),int(sys.argv[3])) if len(sys.argv)>3 else (1440,1080)
P=os.environ.get('PMDG_FILES','pmdg')+'/%s/html_ui'%PK; D=os.path.dirname(os.path.abspath(__file__))+'/../dist'; V='/Pages/VCockpit/Instruments/PMDGTablet/'+VAR; T=os.path.dirname(os.path.abspath(__file__))+'/'
html=f'''<!DOCTYPE html><html><head><style>html,body{{margin:0;height:100%}}pmdg-tablet{{display:block;width:{W}px;height:{H}px}}</style><script src="/shim.js"></script><link rel="stylesheet" href="{V}/PMDGTablet.css"></head><body><script type="text/html" id="PMDGTablet"><div class="container-flex" id="FullScreen" data-tablet-side="ca"><div id="StatusBar"></div><div id="AppContent"></div></div></script><script>window.pmdg_tablet_path="{V}";</script><pmdg-tablet></pmdg-tablet><script src="/ds.js"></script><script src="{V}/PMDGTablet.js"></script>{"".join(f'<script src="/Pages/VCockpit/Instruments/SkySlate{FAM}/{x}.js"></script>' for x in("config","core"))}</body></html>'''
ofp=open(T+'ofp.json').read()
if FAM=='737': ofp=ofp.replace('B77W','B738')
def chart():
    im=Image.new('RGB',(1200,1700),'white');d=ImageDraw.Draw(im);d.rectangle((60,200,1140,1400),outline='black',width=4)
    for i in range(8): d.line((60+i*154,200,60+i*154,1400),fill='#ccc');d.line((60,200+i*171,1140,200+i*171),fill='#ccc')
    d.text((80,80),'TEST CHART',fill='black',font_size=60);b=io.BytesIO();im.save(b,'PNG');return b.getvalue()
CH=chart(); tile=Image.new('RGB',(1024,1024),'#232B33');ImageDraw.Draw(tile).rectangle((0,0,1023,1023),outline='#3a4550',width=3);b=io.BytesIO();tile.save(b,'JPEG');TL=b.getvalue()
tile=Image.new('RGB',(256,256),'#4F6F92');ImageDraw.Draw(tile).ellipse((40,60,220,200),fill='#5F7A41',outline='#8A8450',width=6);b=io.BytesIO();tile.save(b,'JPEG');TR=b.getvalue()
def meteo(u):
    # a made-up forecast: strong wind change with height in the middle, storms near the end
    from urllib.parse import urlparse,parse_qs
    from datetime import datetime,timedelta
    q={k:v[0] for k,v in parse_qs(urlparse(u).query).items()}; n=len(q['latitude'].split(',')); a,b=[datetime.fromisoformat(q[k]) for k in('start_hour','end_hour')]; T=[(a+timedelta(hours=i)).strftime('%Y-%m-%dT%H:%M') for i in range(int((b-a).total_seconds()//3600)+1)]; out=[]
    for i in range(n):
        H={'time':T}; mid=n>1 and 0.35<i/(n-1)<0.55; st=n>1 and i/(n-1)>0.82
        for v in q['hourly'].split(','):
            x=dict(cape=1500 if st else 100,showers=1.2 if st else 0,weather_code=95 if st else 2,wind_speed_10m=9,wind_direction_10m=60,wind_gusts_10m=14,visibility=24000,temperature_2m=21).get(v)
            if x is None:
                l=int(re.search(r'(\d+)hPa',v).group(1)); x=(20+(1000-l)*.03+(38 if mid and l<=250 else 0)) if 'speed' in v else 55 if 'direction' in v else 18-(1000-l)*.085 if 'temp' in v else (90 if st and l>=300 else 10)
            H[v]=[x]*len(T)
        out.append({'hourly':H})
    return json.dumps(out if n>1 else out[0])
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
    if 'open-meteo' in u: return r.fulfill(body=meteo(u),content_type='application/json',headers={'Access-Control-Allow-Origin':'*'})
    if 'vatsim-data' in u: return r.fulfill(body=json.dumps({'controllers':[{'callsign':'VHHH_TWR','frequency':'118.200','facility':4}],'atis':[{'callsign':'VHHH_ATIS','text_atis':['HONG KONG ATIS K','RWY 07L']}]}),headers={'Access-Control-Allow-Origin':'*'})
    if 'gibs.earthdata' in u: return r.fulfill(body=TR,content_type='image/jpeg')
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
