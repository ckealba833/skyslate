# Joins src/ into the tablet code inside mgr/assets. Run: npm install && python build.py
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
js='window.SKYSLATE_ICONS='+json.dumps(ic,separators=(',',':'))+';\n(function(){\n"use strict";\nif(window.__SKYSLATE__){return;}window.__SKYSLATE__=true;\n'+src+'})();\n'
os.makedirs(R+'mgr/assets/wallpapers',exist_ok=True); os.makedirs(R+'mgr/assets/fonts',exist_ok=True)
os.makedirs(R+'mgr/assets/icons',exist_ok=True)
for f in glob.glob(R+'art/icons/*.jpg'): shutil.copy(f,R+'mgr/assets/icons/')
for f in glob.glob(R+'fonts/*.ttf'): shutil.copy(f,R+'mgr/assets/fonts/')
open(R+'mgr/assets/core.js','w').write(re.sub(r'[^\x00-\x7f]',lambda m:'\\u%04x'%ord(m.group()),js))
for f in glob.glob(R+'wall/*.jpg'): shutil.copy(f,R+'mgr/assets/wallpapers/')
for f in('737','777'): shutil.copy(R+f'src/lists/{f}.txt',R+'mgr/assets/')
json.dump(ic,open(R+'mgr/assets/icons.json','w'))
for fam in('737','777'):
    d=R+'dist/SkySlate'+fam; shutil.rmtree(d,ignore_errors=True); os.makedirs(d+'/wallpapers'); shutil.copytree(R+'fonts',d+'/fonts'); shutil.copytree(R+'art/icons',d+'/icons')
    cl=json.dumps([{'name':fam,'text':open(R+f'src/lists/{fam}.txt').read()}])
    open(d+'/config.js','w').write('window.SKYSLATE_CONFIG={family:"%s",base:"/Pages/VCockpit/Instruments/SkySlate%s"};\nwindow.SKYSLATE_CHECKLISTS=%s;\n'%(fam,fam,cl))
    open(d+'/user.js','w').write('window.SKYSLATE_USER={wallpapers:[],checklists:[],liveries:{}};\n')
    open(d+'/skyslate.js','w').write(re.sub(r'[^\x00-\x7f]',lambda m:'\\u%04x'%ord(m.group()),js))
    for f in glob.glob(R+'wall/*.jpg'): shutil.copy(f,d+'/wallpapers/')
print(len(js))
