# Draws the app icon and packs it as rsrc_windows_amd64.syso, which Go adds to the .exe by itself.
import struct,io,os
from PIL import Image,ImageDraw
D=os.path.dirname(os.path.abspath(__file__));S=1024
g=Image.linear_gradient('L').resize((S,S));im=Image.composite(Image.new('RGB',(S,S),(0,92,230)),Image.new('RGB',(S,S),(64,156,255)),g).convert('RGBA')
m=Image.new('L',(S,S),0);ImageDraw.Draw(m).rounded_rectangle((0,0,S-1,S-1),radius=int(S*.24),fill=255);im.putalpha(m)
o=Image.new('RGBA',(S,S),(255,255,255,0));d=ImageDraw.Draw(o);d.rounded_rectangle((170,250,854,774),radius=96,outline='white',width=62);im.alpha_composite(o)
p=Image.new('RGBA',(S,S),(255,255,255,0));d=ImageDraw.Draw(p);k=16
P=[(32,21),(33.5,22.3),(33.9,24),(33.9,29),(42.5,34),(42.5,36.2),(33.9,33.6),(33.9,38.3),(36.4,40.2),(36.4,41.7),(32,40.7),(27.6,41.7),(27.6,40.2),(30.1,38.3),(30.1,33.6),(21.5,36.2),(21.5,34),(30.1,29),(30.1,24),(30.5,22.3)]
d.polygon([(x*k,y*k) for x,y in P],fill='white');im.alpha_composite(p.rotate(-45,Image.BICUBIC))
imgs=[]
for s in(16,24,32,48,64,256):
    b=io.BytesIO();im.resize((s,s),Image.LANCZOS).save(b,'PNG');imgs.append((s,b.getvalue()))
grp=struct.pack('<HHH',0,1,len(imgs))+b''.join(struct.pack('<BBBBHHIH',s%256,s%256,0,0,1,32,len(b),i+1) for i,(s,b) in enumerate(imgs))
res=[(3,[(i+1,b) for i,(s,b) in enumerate(imgs)]),(14,[(1,grp)])]
n=sum(len(r[1]) for r in res);dirs=16+8*len(res)+sum(16+8*len(r[1]) for r in res)+24*n
top=struct.pack('<IIHHHH',0,0,0,0,0,len(res));l2=b'';l3=b'';ent=b'';data=b'';rel=[];o2=16+8*len(res);o3=o2+sum(16+8*len(r[1]) for r in res);oe=o3+24*n;od=oe+16*n
for t,it in res:
    top+=struct.pack('<II',t,0x80000000|(o2+len(l2)));l2+=struct.pack('<IIHHHH',0,0,0,0,0,len(it))
    for i,b in it:
        l2+=struct.pack('<II',i,0x80000000|(o3+len(l3)));l3+=struct.pack('<IIHHHHII',0,0,0,0,0,1,1033,oe+len(ent));rel.append(oe+len(ent));ent+=struct.pack('<IIII',od+len(data),len(b),0,0);data+=b+b'\0'*(-len(b)%8)
sec=top+l2+l3+ent+data;po=20+40+len(sec)
coff=struct.pack('<HHIIIHH',0x8664,1,0,po+10*len(rel),1,0,0)+struct.pack('<8sIIIIIIHHI',b'.rsrc',0,0,len(sec),60,po,0,len(rel),0,0x40000040)+sec+b''.join(struct.pack('<IIH',r,0,3) for r in rel)+struct.pack('<8sIhHBB',b'.rsrc',0,1,0,3,0)+struct.pack('<I',4)
open(D+'/rsrc_windows_amd64.syso','wb').write(coff);im.resize((256,256),Image.LANCZOS).save('/tmp/badge.png')
