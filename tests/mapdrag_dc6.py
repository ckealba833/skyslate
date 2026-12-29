# Dragging and zooming the DC-6 map: the drawing slides or grows with the hand, and is drawn anew once it rests
import dc6 as D
from playwright.sync_api import sync_playwright
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,x)
with sync_playwright() as p:
    b,pg,er=D.boot(p); J=pg.evaluate; w=pg.wait_for_timeout; w(6000); pg.mouse.click(1000,900); w(500)
    J("()=>{T.fl={dep:'RPLL',arr:'VHHH'};T.fp={p:'1100'};S['PLANE LATITUDE']=15.5;S['PLANE LONGITUDE']=119.5;T.go('map')}"); w(3500)
    J("()=>{window.N=0;window.G=0;const f=T.paintBase.bind(T);T.paintBase=(...a)=>{N++;return f(...a)}}")
    # where the aircraft sits on the screen against where it belongs
    J("window.off=()=>{const r=document.getElementById('xMe').getBoundingClientRect(),v=document.getElementById('xMap').getBoundingClientRect(),m=T.map,a=T.me();return [r.left-v.left-(964+(a.lon-m.cx)*m.k),r.top-v.top-(604-(T.merc(a.lat)-m.cy)*m.k)].map(x=>Math.round(x))}")
    ok('aircraft in place',max(map(abs,J('off()')))<3,J('off()'))
    pg.mouse.move(1000,800); pg.mouse.down(); [ (pg.mouse.move(1000-i*8,800+i*3),w(8)) for i in range(1,31) ]; w(30); o=J('off()'); n=J('N'); pg.mouse.up()
    ok('a drag of 240 px draws nothing new',n==0,n); ok('and the map follows the hand',max(map(abs,o))<4,o); w(500); ok('one drawing after letting go',J('N')==1,J('N'))
    J('N=0'); pg.mouse.move(1500,700); pg.mouse.down(); SZ=[]; [ (pg.mouse.move(1500-i*10,700),w(8),SZ.append(J("(()=>{const c=document.querySelector('#xMapC canvas');return c.width+'x'+c.height+'|'+c.style.width+c.style.height})()"))) for i in range(1,101) ]; ok('every drawing on the way is full size',set(SZ)=={'2528x1808|'},set(SZ)); pg.mouse.up(); n=J('N'); ok('a drag of 1,000 px draws only a few times',n<=4,n); ok('aircraft still in place',max(map(abs,J('off()')))<4,J('off()')); w(600); ok('sharp again at rest',J("document.querySelector('#xMapC canvas').width")==2528)
    J('N=0'); k=J('T.map.k'); pg.mouse.move(1000,800); [ (pg.mouse.wheel(0,-100),w(25)) for i in range(5) ]; w(40); n=J('N'); o=J('off()'); pg.screenshot(path='/tmp/w/map_zooming.png')
    ok('five zoom steps draw nothing yet',n==0,n); ok('zoomed at once',abs(J('T.map.k')/k-1.2**5)<.01); ok('aircraft in place while zooming',max(map(abs,o))<5,o); w(500); ok('one sharp drawing after it',J('N')==1 and 'scale' not in J("document.getElementById('xMapC').firstChild.style.transform"),J('N')); ok('in place',max(map(abs,J('off()')))<4)
    pg.screenshot(path='/tmp/w/map_after.png')
    J('N=0'); [ (pg.mouse.wheel(0,100),w(25)) for i in range(3) ]; w(40); pg.screenshot(path='/tmp/w/map_zoomout.png'); w(500); ok('zooming out',J('N')<=2,J('N'))
    J("()=>{window.I=0;window.LT=0;const L=CanvasRenderingContext2D.prototype.lineTo;CanvasRenderingContext2D.prototype.lineTo=function(){LT++;return L.apply(this,arguments)};new MutationObserver(l=>I+=l.length).observe(document.getElementById('xInk'),{attributes:true,childList:true,subtree:true})}")
    J("T.dragMap(20,0)"); w(60); J("T.dragMap(20,0)"); w(400); ok('an empty pen layer is left alone',J('I')==0,J('I')); J("LT=0;T.map.k=94;T.paintMap(true)"); ok('few points in a drawing',J('LT')<9000,J('LT'))
    J("()=>{T.strokes.map=[{c:'red',z:1,p:[[119,T.merc(16)],[120,T.merc(17)]]}];T.paintInk(true)}"); a=J("document.querySelector('#xInk path').getBoundingClientRect().left"); J('T.dragMap(100,0)'); w(60); ok('pen marks move with the map',abs(J("document.querySelector('#xInk path').getBoundingClientRect().left")-a-100)<4)
    J("T.dragMap(50,0);T.go('home')"); w(500); ok('leaving the page during a drag',True); ok('no errors',not er,er); b.close()
print('failed',bad)
