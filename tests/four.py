# the margin on all four sides, from the picture: python3 four.py folder prefix scale
import sys,glob,os
from PIL import Image
import numpy as np
def four(f,skip=()):
    a=np.asarray(Image.open(f).convert('RGB')).astype(int); h,w,_=a.shape; bg=np.median(a.reshape(-1,3),0) if 0 else a[h//2+0,3]; m=abs(a-bg).sum(2)>70
    for x0,y0,x1,y1 in skip: m[y0:y1,x0:x1]=0
    ys=np.where(m.sum(1)>4)[0]; xs=np.where(m.sum(0)>4)[0]; return xs[0],ys[0],w-1-xs[-1],h-1-ys[-1]
if __name__=='__main__':
    for f in sorted(glob.glob(sys.argv[1])): print(os.path.basename(f)[:-4].ljust(16),'left %d  top %d  right %d  bottom %d'%four(f,((0,0,96,96),(1960,690,2048,1400))))
