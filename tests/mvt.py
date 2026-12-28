# makes vector tiles with a small airport, the way OpenMapTiles does, for the tests
import math
def vi(n):
    o=b''
    while n>127: o+=bytes([n&127|128]); n>>=7
    return o+bytes([n])
zz=lambda n:(n<<1)^(n>>63)
def ld(k,b): return vi(k<<3|2)+vi(len(b))+b
def tile(z,x,y,feats):
    """feats: (class, ref, type 1 point 2 line 3 area, [(lat,lon)...])"""
    N=2**z; keys=[b'class',b'ref']; vals=[]; F=b''
    def xy(la,lo): m=math.sin(math.radians(la)); return round(((lo+180)/360*N-x)*4096),round(((.5-math.log((1+m)/(1-m))/4/math.pi)*N-y)*4096)
    def val(v):
        if v not in vals: vals.append(v)
        return vals.index(v)
    for c,r,t,p in feats:
        q=[xy(*a) for a in p]
        if all(a<-300 or a>4396 or b<-300 or b>4396 for a,b in q) and not (min(a for a,b in q)<4096 and max(a for a,b in q)>0 and min(b for a,b in q)<4096 and max(b for a,b in q)>0): continue
        tg=vi(0)+vi(val(c)); tg+=vi(1)+vi(val(r)) if r else b''; px=py=0; g=b''
        if t==3 and q[0]==q[-1]: q=q[:-1]
        for i,(a,b) in enumerate(q):
            if i==0: g+=vi(1<<3|1)
            if i==1: g+=vi((len(q)-1)<<3|2)
            g+=vi(zz(a-px))+vi(zz(b-py)); px,py=a,b
        if t==3: g+=vi(1<<3|7)
        F+=ld(2,vi(1<<3)+vi(7)+ld(2,tg)+vi(3<<3)+vi(t)+ld(4,g))
    if not F: return ld(3,ld(1,b'water')+vi(15<<3)+vi(2))
    other=ld(3,ld(1,b'water')+ld(2,ld(4,vi(9)+vi(2)+vi(2)))+vi(5<<3)+vi(4096)+vi(15<<3)+vi(2))
    return other+ld(3,ld(1,b'aeroway')+F+b''.join(ld(3,k) for k in keys)+b''.join(ld(4,ld(1,v.encode())) for v in vals)+vi(5<<3)+vi(4096)+vi(15<<3)+vi(2))
def airport(la,lo,hdg,ln,side,nm):
    """a runway with a parallel taxiway, exits (some slanted), a crossing one and stands. side 1 = right of the runway"""
    h=math.radians(hdg); kx=111320*math.cos(math.radians(la))
    def P(al,ac): ac*=side; return (la+(al*math.cos(h)-ac*math.sin(h))/111132,lo+(al*math.sin(h)+ac*math.cos(h))/kx)
    H=ln/2; f=[('runway','',2,[P(-H,0),P(H,0)]),('taxiway',nm,2,[P(-H+20,190),P(-200,190)]),('taxiway',nm,2,[P(-200,190),P(H-20,190)]),('apron','',3,[P(-900,250),P(900,250),P(900,700),P(-900,700),P(-900,250)])]
    f+=[('taxiway',nm+'1',2,[P(-H+20,0),P(-H+20,190)]),('taxiway',nm+'9',2,[P(H-20,190),P(H-20,0)]),('taxiway',nm+'4',2,[P(-H+1500,0),P(-H+1500,190)]),('taxiway',nm+'6',2,[P(-H+1980,0),P(-H+2150,90),P(-H+2300,190)]),('taxiway',nm+'8',2,[P(-H+2460,0),P(-H+2630,90),P(-H+2780,190)]),('taxiway','',2,[P(-300,190),P(-300,420)]),('taxiway','L',2,[P(-900,420),P(900,420)]),('taxiway','E',2,[P(300,420),P(300,190)])]
    f+=[('gate',str(101+i),1,[P(-600+i*120,560)]) for i in range(10)]; return f
