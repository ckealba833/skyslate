# Packs each tablet as its own download, plus tablets.json, the list the app reads: python pack.py <folder> [the list that is on GitHub now]
# A tablet whose version is already on GitHub is not published again, so raise its version in tablets/tablets.json whenever it changes.
import sys,os,json,zipfile,hashlib,io
R=os.path.dirname(os.path.abspath(__file__))+'/tablets/'; O=sys.argv[1]+'/'; os.makedirs(O,exist_ok=True)
old=json.load(open(sys.argv[2]))['tablets'] if len(sys.argv)>2 and os.path.exists(sys.argv[2]) else {}
V=json.load(open(R+'tablets.json')); out={}
for fam in V:
    files={}
    for d in(['shared'] if fam!='dc6' else [])+[fam]:
        for p,_,fs in os.walk(R+d):
            for f in fs: files[os.path.relpath(os.path.join(p,f),R+d).replace(os.sep,'/')]=open(os.path.join(p,f),'rb').read()
    # text files may be checked out with Windows line ends
    files={n:(b.replace(b'\r\n',b'\n') if n.rsplit('.',1)[-1] in('js','css','html','txt','xml') else b) for n,b in files.items()}
    stamp=hashlib.sha256(''.join(n+hashlib.sha256(files[n]).hexdigest() for n in sorted(files)).encode()).hexdigest()
    v=V[fam]['version']; e=dict(V[fam],stamp=stamp,file='SkySlate-%s-%s.zip'%(fam.upper(),v)); o=old.get(fam)
    assert V[fam]['news'][0]['v']==v,fam+': write what is new in version '+v
    if o and o['version']==v:
        if o.get('stamp')!=stamp: sys.exit('The %s tablet changed, but its version is still %s. Raise it in tablets/tablets.json.'%(fam,v))
        e.update(size=o['size'],sha256=o['sha256']); print(fam,v,'is already published')
    else:
        b=io.BytesIO()
        with zipfile.ZipFile(b,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
            for n in sorted(files):
                i=zipfile.ZipInfo(n,(2026,1,1,0,0,0)); i.compress_type=zipfile.ZIP_DEFLATED; i.external_attr=0o644<<16; z.writestr(i,files[n])
        b=b.getvalue(); e.update(size=len(b),sha256=hashlib.sha256(b).hexdigest()); open(O+e['file'],'wb').write(b); print(fam,v,len(b),'bytes')
    out[fam]=e
json.dump({'tablets':out},open(O+'tablets.json','w'),indent=1)
