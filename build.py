# Builds the finished tablets from src/ (777 and 737) and dc6/ into tablets/. Run: npm install && python build.py
import re,os,json,base64,shutil,glob
R=os.path.dirname(os.path.abspath(__file__))+'/'; ICONS=os.environ.get('NODE_MODULES',R+'node_modules')+'/@material-symbols/svg-500/rounded/'
V=json.load(open(R+'tablets/tablets.json'))
read=lambda p: open(R+p,encoding='utf-8').read()
ascii_=lambda t: re.sub(r'[^\x00-\x7f]',lambda m:'\\u%04x'%ord(m.group()),t)
def fresh(d): shutil.rmtree(R+d,ignore_errors=True); os.makedirs(R+d); return R+d+'/'
def write(p,t): open(R+p,'w',encoding='utf-8').write(t)
def icons(t):
    """every icon named in a source, as {name: path}"""
    o={}
    for n in sorted(set(re.findall(r"'([a-z][a-z0-9_]*)'",t))):
        if os.path.exists(ICONS+n+'-fill.svg'): o[n]=re.search(r' d="([^"]+)"',open(ICONS+n+'-fill.svg').read()).group(1)
    miss=[n for n in re.findall(r"\bic\('([a-z_0-9]+)'",t) if n not in o]
    # names in tables count too: c.i, seg(..., 'icon'), KI and the like
    miss+=[n for n in re.findall(r"\b(?:i|icon): '([a-z_0-9]+)'",t)+re.findall(r"'([a-z_0-9]+)'",(re.search(r'var KI = \{(.*?)\};',t,re.S) or re.search('()','')).group(1)) if n not in o]
    if miss: raise SystemExit('No such icon: '+', '.join(miss))
    return json.dumps(o,separators=(',',':'))

# ---------- the 777 and 737 tablet: what both share, and each one's checklist ----------
src=''.join(open(f,encoding='utf-8').read()+'\n' for f in [R+'link/link.js',R+'link/qr.js',R+'link/words.js']+sorted(glob.glob(R+'src/*.js'))).replace('__VERSION__',V['777']['version'])
core='window.SKYSLATE_ICONS='+icons(src)+';\n(function(){\n"use strict";\nif(window.__SKYSLATE__){return;}window.__SKYSLATE__=true;\n'+src+'})();\n'
S=fresh('tablets/shared')
for d,g in(('icons','art/icons'),('fonts','fonts'),('wallpapers','wall')): shutil.copytree(R+g,S+d)
write('tablets/shared/core.js',ascii_(core))
for f in('737','777'):
    fresh('tablets/'+f); shutil.copy(R+f'src/lists/{f}.txt',R+f'tablets/{f}/checklist.txt')
    # the same, unpacked for the tests in tests/
    d='dist/SkySlate'+f; shutil.rmtree(R+d,ignore_errors=True); shutil.copytree(S,R+d)
    write(d+'/config.js','window.SKYSLATE_CONFIG={family:"%s",base:"/Pages/VCockpit/Instruments/SkySlate%s"};\nwindow.SKYSLATE_CHECKLISTS=%s;\nwindow.SKYSLATE_USER={wallpapers:[],checklists:[],liveries:{}};\n'%(f,f,json.dumps([{'name':f,'text':read(f'src/lists/{f}.txt')}])))

# ---------- the DC-6 tablet ----------
D=fresh('tablets/dc6')
write('tablets/dc6/dc6.js',ascii_(''.join(read(f)+'\n' for f in('dc6/core.js','dc6/nonnormal.js','dc6/paper.js','dc6/extra.js','link/words.js','dc6/more.js','dc6/next.js','link/link.js','link/qr.js','dc6/start.js')).replace('__VERSION__',V['dc6']['version'])))
for a,b in(('page.html','dc6.html'),('paper.css','dc6.css')): shutil.copy(R+'dc6/'+a,D+b)
for f in('airports.js','mapdata.js','cover-day.png','cover-night.png','home-day.png','home-night.png','grain.png','grain-night.png','LICENSE.txt','smoke.xml'): shutil.copy(R+'dc6/'+f,D)
shutil.copytree(R+'dc6/fonts',D+'fonts')

# ---------- the installer's own icons ----------
write('mgr/assets/icons.json',icons(read('mgr/ui.html')))
print('777 and 737',len(core),'DC-6',os.path.getsize(D+'dc6.js'))
