# Help pictures of the new pages, from what next.py, turn.py and dc6_fc.py drew: python3 next_pics.py
import os
from PIL import Image
O=os.path.dirname(os.path.abspath(__file__))+'/../mgr/assets/help/'
if not os.path.isdir(O): O='/home/claude/repo-skyslate/mgr/assets/help/'
def one(src,dst,y=.055):
    m=Image.open(src).convert('RGB'); h=round(m.width*400/640); t=round(m.height*y); m.crop((0,t,m.width,t+h)).resize((640,400),Image.LANCZOS).save(O+dst,quality=80,progressive=True)
for f in('777','737'):
    for a,b in(('card','card'),('route','airmap'),('ice','deice'),('sheet','sheet'),('safe_air','safe'),('best_air','best'),('exit','exit')): one(f'/tmp/w/n{f}_{a}.png',f'{f}-{b}.jpg')
    one(f'/tmp/w/turn{f}_2.png',f'{f}-gsxturn.jpg')
for a,b in(('fc','fchart'),('gs','gscheck'),('e6','e6b')): one(f'/tmp/d6f/{a}.png',f'dc6-{b}.jpg',.03)
