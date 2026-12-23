# fits(): what sticks out of a DC-6 page, is cut off, or sits on top of something else. python3 fit_dc6.py
from playwright.sync_api import sync_playwright
import dc6 as D6,os
# anything that sticks out of the page or out of its own card, or two texts on top of each other
OV='''()=>{const R=document.querySelector('#xRoot').getBoundingClientRect(),k=2048/R.width,P=document.querySelector('.x-pad').getBoundingClientRect(),o=[];const T=[];
document.querySelectorAll('.x-pad *').forEach(e=>{if(e.closest('svg'))return;const b=e.getBoundingClientRect();if(!b.width||!b.height)return;const r=(b.right-P.right)*k,l=(P.left-b.left)*k;if((r>1.5||l>1.5)&&!e.closest('#xMap,#xView,.x-scroll'))o.push('OUT '+Math.round(r)+' '+(e.className||'')+' '+e.textContent.slice(0,22));
if((b.bottom-P.bottom)*k>3&&!e.closest('#xMap,#xView,.x-scroll'))o.push('LOW '+Math.round((b.bottom-P.bottom)*k)+' '+(e.className||'')+' '+e.textContent.slice(0,22));
const n=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim())[0];if(n){const g=document.createRange();g.selectNodeContents(e);const q=g.getBoundingClientRect();T.push([q,n.textContent.trim().slice(0,20),e]);const c=e.closest('.x-card,.x-btn')||e;const z=c.getBoundingClientRect();if((q.right-z.right)*k>2&&getComputedStyle(e).textAlign!=='center')o.push('CLIP '+Math.round((q.right-z.right)*k)+' '+n.textContent.slice(0,24))}});
for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const a=T[i][0],b=T[j][0];if(T[i][2].closest('#xMap,#xView')||T[i][2].contains(T[j][2]))continue;const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w*k>3&&h*k>14)o.push('HIT '+Math.round(w*k)+' '+T[i][1]+' / '+T[j][1])}return [...new Set(o)].slice(0,9)}'''
def run(tag):
  os.makedirs('/tmp/mm',exist_ok=True)
  with sync_playwright() as p:
    b,pg,er=D6.boot(p); w=pg.wait_for_timeout; J=pg.evaluate; pg.set_default_timeout(4000)
    tap=lambda a:(pg.locator(f'[data-act="{a}"]').first.click(),w(350)); key=lambda t:([pg.locator(f'[data-act="key:{k}"]').click() for k in t],pg.locator('[data-act="key:OK"]').click(),pg.evaluate('!!(T.kb&&T.kb.at)') and pg.locator('[data-act="key:OK"]').click(),w(400))
    def M(n): pg.screenshot(path=f'/tmp/mm/{tag}{n}.png'); print(f'{n:11}',J(OV))
    w(6000); pg.mouse.click(1000,900); w(300); M('home0'); J("T.go('summary')"); w(700); M('plan0')
    tap('wx:arr') if pg.locator('[data-act="wx:arr"]').count() else (tap('tab:plan'),tap('wx:arr')); key('RPVM'); key('54'); key('1620'); w(1200); J("T.go('load')"); w(800); M('load0'); tap('loadplan'); w(15000)
    for t in J("Object.keys(DC6_PAGES)"):
        J("t=>T.go(t)",t); w(1200); M(t)
    J("T.go('home')"); w(500); J("T.typeWish=false"); J("T.go('notes')"); w(400); tap('note:clear'); M('kb1'); tap('key:Cancel'); tap('note:squawk'); M('kb2'); tap('key:Cancel'); J("T.go('nn')"); w(500); tap('nn:open,engfire'); M('nn1'); J("T.go('map')"); w(1500); tap('pen:open'); tap('pen:red'); pg.mouse.move(700,600); pg.mouse.down(); [pg.mouse.move(700+i*9,600+(i%7)*9) for i in range(40)]; pg.mouse.up(); w(500); M('pens')
    J("T.act&&0"); print(er[:3]); b.close()
import sys; run(sys.argv[1] if len(sys.argv)>1 else '')
