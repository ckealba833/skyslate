# Joins src/ and dc6/ into the finished tablets inside tablets/. Run: npm install && python build.py
import re,os,json,base64,shutil,glob
R=os.path.dirname(os.path.abspath(__file__))+'/'; M=os.environ.get('NODE_MODULES',R+'node_modules')+'/'; I=M+'@material-symbols/svg-500/rounded/'
src=''.join(open(f).read()+'\n' for f in sorted(glob.glob(R+'src/*.js')))
N='row|card|col|body|grid'
src='\n'.join(re.sub(r'\.(%s)(?=[ .{>:,])'%N,r'.sk-\1',l) if '{' in l and re.match(r"^[.#@]|^.{0,40}'?#sky",l) else l for l in src.split('\n'))
while True:
    t=re.sub(r'(class="(?:[^"\'+]*\s)?)(%s)(?=[\s"\'])'%N,r'\1sk-\2',src)
    if t==src: break
    src=t
src=re.sub(r'="var\(--([a-z0-9]+)\)"',r'="'+"' + Look.v.\\1 + '"+'"',src)
names=set(re.findall(r"ic\('([a-z_0-9]+)'",src))|set(re.findall(r"i: '([a-z_0-9]+)'",src))|set(re.findall(r"(?:toast|notify|empty|once|box|f)\([^\n]*?'([a-z]+(?:_[a-z0-9]+)*)'",src))|set(re.findall(r"'([a-z]+_[a-z_]+)'",src))|{'lock','pause_circle','trending_up','bolt','mode_fan','group','luggage','local_shipping','arrow_back','chevron_left','chevron_right','cloud_download','restart_alt','fast_forward','close','check','visibility','verified'}|{'folder_open','folder','upload','download','flight_class','build','verified','error','image','label','close','computer','home','swap_horiz','check_circle'}|{'layers','rainy','route','add','remove','my_location','info','map','air','visibility','cloud','compress','check','edit','light_mode','dark_mode','palette','wallpaper','notifications','straighten','sync','bookmark','wifi','undo','delete','history','schedule','speed','balance','settings','flight','public','draw','warning','refresh','calculate','thermostat'}
ic={}
for n in sorted(names):
    p=I+n+'-fill.svg'
    if os.path.exists(p): ic[n]=re.search(r' d="([^"]+)"',open(p).read()).group(1)
miss=[n for n in re.findall(r"ic\('([a-z_0-9]+)'",src) if n not in ic]; print('icons',len(ic),'missing',set(miss))
font=''.join("@font-face{font-family:'SkySlate';font-weight:%d;src:url(data:font/ttf;base64,%s) format('truetype')}"%(w,base64.b64encode(open(R+'fonts/GoogleSans-%d.ttf'%w,'rb').read()).decode()) for w in(400,500,700))
V=json.load(open(R+'tablets/tablets.json'))
js='window.SKYSLATE_ICONS='+json.dumps(ic,separators=(',',':'))+';\n(function(){\n"use strict";\nif(window.__SKYSLATE__){return;}window.__SKYSLATE__=true;\n'+src+'})();\n'
# what the 777 and 737 share. pack.py puts it in both
S=R+'tablets/shared/'; shutil.rmtree(S,ignore_errors=True)
for d,g in(('icons','art/icons/*.*'),('fonts','fonts/*.ttf'),('wallpapers','wall/*.jpg')):
    os.makedirs(S+d)
    for f in glob.glob(R+g): shutil.copy(f,S+d)
open(S+'core.js','w').write(re.sub(r'[^\x00-\x7f]',lambda m:'\\u%04x'%ord(m.group()),js))
for f in('737','777'): os.makedirs(R+'tablets/'+f,exist_ok=True); shutil.copy(R+f'src/lists/{f}.txt',R+f'tablets/{f}/checklist.txt')
json.dump(ic,open(R+'mgr/assets/icons.json','w'))
for fam in('737','777'):
    d=R+'dist/SkySlate'+fam; shutil.rmtree(d,ignore_errors=True); os.makedirs(d+'/wallpapers'); shutil.copytree(R+'fonts',d+'/fonts'); shutil.copytree(R+'art/icons',d+'/icons')
    cl=json.dumps([{'name':fam,'text':open(R+f'src/lists/{fam}.txt').read()}])
    open(d+'/config.js','w').write('window.SKYSLATE_CONFIG={family:"%s",base:"/Pages/VCockpit/Instruments/SkySlate%s"};\nwindow.SKYSLATE_CHECKLISTS=%s;\n'%(fam,fam,cl))
    open(d+'/user.js','w').write('window.SKYSLATE_USER={wallpapers:[],checklists:[],liveries:{}};\nwindow.SKYSLATE_LINK={};\n')
    open(d+'/skyslate.js','w').write(re.sub(r'[^\x00-\x7f]',lambda m:'\\u%04x'%ord(m.group()),js))
    for f in glob.glob(R+'wall/*.jpg'): shutil.copy(f,d+'/wallpapers/')
print(len(js))

# ---------- DC-6: the paper tablet ----------
# core.js and paper.js name each colour by its old day value. These two tables turn them into the paper look, day and night.
DAY={'#ede4cc':'#e7e7e3','#f7f1e1':'#f3f3f0','#1f2d3a':'#212326','#97301c':'#b32f35','#1f4f7a':'#3b45b4','#80602a':'#3e4044','#4b5358':'#55585c','#a99d80':'#a9abaa','#5d6468':'#66696c','#dfe8d6':'#cfe0d2','#efd98a':'#ede36a','#e0a04e':'#dc9552','#b9cfe0':'#c3caee','#24603c':'#2c5f43','#cfc5a9':'#d6d6d1','#ddd2b4':'#9aa6d0','#6a5f45':'#3c4570','#4f6f7c':'#5e6b49','#a08e66':'#6f7550','#7a3b63':'#8a3b6b','#35485a':'#3a3d42','#f3ecd9':'#f2f2ee'}
NIGHT={'#161c22':'#1d1b17','#212a32':'#28251f','#3b4a57':'#4a4437','#77746a':'#6b6454','#3b4347':'#45403a','#8bbbe2':'#9aa3f0','#7fb0d8':'#9aa3f0','#5d95c4':'#7c86e0','#2d628f':'#4a52a6','#26313b':'#34302a','#0c1115':'#12110e','#2b5a80':'#4a52a6','#a8432c':'#9c3f38','#d9694c':'#d06a5c','#f08c70':'#e58a7c','#e07a5f':'#e58a7c','#d3b271':'#d9cdb2','#b3ab96':'#a39a84','#10161b':'#14130f','#2b343c':'#33406a','#8a8470':'#8f9bd0','#6f97a8':'#7d8a62','#434a4e':'#45403a','#d9cdae':'#d9cdb2','#e6dcc0':'#d9cdb2'}
PAL=re.compile('|'.join(list(DAY)+list(NIGHT)),re.I)
def paint(t): return PAL.sub(lambda m:{**DAY,**NIGHT}[m.group().lower()],t)
c=open(R+'dc6/core.js').read().replace('__VERSION__',V['dc6']['version'])
# colours that only the paper pages use, for the night page
c=c.replace('const DC6_DARK = {"FG": {','const DC6_DARK = {"FG": {"#24603c": "#8fc9a4", "#ffffff": "#ffffff", ').replace('"BD": {','"BD": {"#5d6468": "#8f8a78", "#24603c": "#2c7048", ').replace('"BG": {','"BG": {"#c9cdeb": "#2c2f4a", "#ffffff": "#ffffff", ')
c=c.replace('const DC6_NIGHT = {','const DC6_NIGHT = {')
c=paint(c.replace('/*PAPER*/',open(R+'dc6/paper.js').read()+open(R+'dc6/extra.js').read())).replace('Jost','Paper').replace('26px CourierPrime','500 25px Paper').replace('24px CourierPrime','500 24px Paper')
c=re.sub(r'(?<!\d)600 ','700 ',c)
D=R+'tablets/dc6'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D+'/fonts')
open(D+'/dc6.js','w').write(re.sub(r'[^\x00-\x7f]',lambda m:'\\u%04x'%ord(m.group()),c)); open(D+'/dc6.css','w').write(paint(open(R+'dc6/paper.css').read()))
shutil.copy(R+'dc6/page.html',D+'/dc6.html')
for f in('airports.js','mapdata.js','photo.jpg','grain.png','grain-night.png','LICENSE.txt','smoke.xml'): shutil.copy(R+'dc6/'+f,D)
for f in glob.glob(R+'dc6/fonts/*.ttf'): shutil.copy(f,D+'/fonts/')
print('dc6',os.path.getsize(D+'/dc6.js'))
