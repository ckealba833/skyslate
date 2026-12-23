# every page, full size, for the gallery: python3 gallery.py 777|737|dc6
import os,re,sys
F=sys.argv[1]; H=os.path.dirname(os.path.abspath(__file__))+'/'; os.makedirs('/tmp/gal',exist_ok=True)
s=open(H+'help.py').read(); d=open(H+'help_dc6.py').read()
s=re.sub(r"def save\(.*?\n(?=def sample)","""def save(png,n,box=None,size=None):
    im=Image.open(io.BytesIO(png)).convert('RGB'); im=im.resize((1100,round(im.height*1100/im.width)),Image.LANCZOS); im.save(f'/tmp/gal/{F}-{n}.jpg',quality=80,progressive=True)
""",s,flags=re.S)
def ins(s,a,x,after=True):
    assert s.count(a)>=1,a; return s.replace(a,a+x if after else x+a,1)
R='''
        def tabs(app,L,pre,ms=900,sel='tab'):
            for t in L:
                try: pg.locator(f'#app-{app} [data-act={sel}][data-a="{t}"]').first.click(); w(ms); S(pre+(t or 'normal'))
                except Exception as e: print('TAB',app,t,str(e)[:120])
'''
s=ins(s,"        for t in ['Start','Next','Next','Next','Go to Home Screen']",R.lstrip('\n')+"        S('welcome')\n",False)
s=s.replace("pg.get_by_text(t,exact=True).click(); w(150)","pg.get_by_text(t,exact=True).click(); w(150); w(400); S('setup-'+str(len(os.listdir('/tmp/gal'))))",1)
s=ins(s,"op('briefing',1200); S('briefing');"," tabs('briefing',['ofp','ntm','wx','fmc'],'briefing-',1500);")
s=ins(s,"        for t,n in [('doors','doors')","        tabs('ground',['conn'],'ground-')\n",False)
s=ins(s,"w(2000); S('performance');"," tabs('performance',['landingdispatch','landingenroute'],'perf-',1500);")
s=ins(s,"        op('settings'); pg.locator","        op('settings'); tabs('settings',['acc','ch','unit','look','home','app','info'],'set-',900); J(\"SkySlate.Home.edit=true;SkySlate.goHome()\"); w(500); J(\"SkySlate.Home.edit=true;SkySlate.Home.draw()\"); w(500); S('homeedit'); J(\"SkySlate.Home.edit=false;SkySlate.goHome()\"); w(500)\n",False)
s=ins(s,"        op('notes',700);","        op('notes',700); tabs('notes',['craft','atis','blank'],'notes-',500); tabs('notes',['craft'],'notes-',300,'pg')\n",False)
s=s.replace("tabs('notes',['craft','atis','blank'],'notes-',500); tabs('notes',['craft'],'notes-',300,'pg')","tabs('notes',['atis','blank','craft'],'notes-',500,'pg')")
s=ins(s,"        op('logbook');"," S('arrived'); op('logbook'); S('logbook');\n       ",False) if 0 else s.replace("        op('logbook'); pg.locator","        op('logbook'); S('logbook'); pg.locator",1)
s=s.replace("w(400); r=J(\"(()=>{const c=[...document.querySelectorAll('#sky-quick","w(400); J(\"SkySlate.quick(false)\"); w(300); J(\"SkySlate.quick(true)\"); w(300); J(\"[...document.querySelectorAll('#sky-quick .qb')].forEach(b=>{if(/Battery/.test(b.textContent))b.click()})\"); r=J(\"(()=>{const c=[...document.querySelectorAll('#sky-quick",1)
i=s.rindex("b.close()"); s=s[:i]+'''J("SkySlate.quick(false)"); w(300); was=J("document.getElementById('sky').className"); print(was)
        J("()=>{document.querySelector('#sky-bar').click();document.querySelector('[data-act=qtheme]').click();SkySlate.quick(false)}"); w(700); print(J("document.getElementById('sky').className")); home(); S('alt-home')
        for a in ['ground','performance','airports','checklists']: op(a,1500); S('alt-'+a)
        b.close()'''+s[i+9:]
s=s.replace("open(os.path.dirname(os.path.abspath(__file__))+'/help_dc6.py').read()","D6SRC")
d=d.replace("J(\"T.act('theme:NIGHT')\")","EXTRA()\nJ(\"T.act('theme:NIGHT')\")"); d=d.replace("S('night');","S('night'); NIGHT();")
D6='''
def EXTRA():
    L=J("[...new Set(Object.keys(DC6_PAGES))]"); print('PAGES',L)
    for t in L:
        try: go(t,1500); S('all-'+t)
        except Exception as e: print('P',t,str(e)[:100])
def NIGHT():
    for t in ['load','ramp','engines','map']:
        go(t,1500); S('night-'+t)
'''
s=s.replace('def sample','OVJ=None\ndef sample',1)
ov=open(H+'fit_dc6.py').read(); ov=ov[ov.index("OV='''"):]; ov=ov[:ov.index("'''",8)+3]
d=ov+"\nsave0=save\ndef save(png,n,box=None,size=None):\n    save0(png,n); r=pg.evaluate(OV) if n!='cover' else []; r=[x for x in r if x[:3] in('LOW','HIT','CLI')]; r and print('FIT',n,r)\n"+d
exec(compile(s,'gallery','exec'),{'__name__':'g','__file__':H+'help.py','D6SRC':d.replace("import dc6 as D6",D6+"\nimport dc6 as D6",1),'sys':sys,'os':os})
