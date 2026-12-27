# the bar at the bottom is centred at the very first launch, before and after the start screens: python3 dock.py 777|737
from run import *
R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else m,flush=True)
with sync_playwright() as p:
    b,pg=boot(p); J=pg.evaluate; w=pg.wait_for_timeout; pos=lambda:J("(()=>{const r=document.getElementById('sky-dock').getBoundingClientRect();return [r.left,innerWidth-r.right,r.width]})()")
    w(5500); a=pos(); ok('centred when it can be seen',a[2]==0 or abs(a[0]-a[1])<2,a)
    # drawn while hidden, as at a first launch
    J("(()=>{const h=document.getElementById('sky-home');h.style.display='none';SkySlate.Home.draw();h.style.display='block'})()"); pg.mouse.click(W/2,H/2); w(500); J("document.getElementById('sky-setup').style.display='none';0"); w(300); a=pos(); ok('centred after it was drawn unseen',a[2]>400 and abs(a[0]-a[1])<2,a)
    ok('every icon is inside the bar',J("(()=>{const d=document.getElementById('sky-dock').getBoundingClientRect();return [...document.querySelectorAll('#sky-dock .o')].every(e=>{const r=e.getBoundingClientRect();return r.left>=d.left&&r.right<=d.right})})()")); pg.screenshot(path=f'/tmp/w/dock{FAM}.png'); b.close()
print(sum(R),'of',len(R))
