# DC-6: each livery has its own flight log, and a load starts empty
from dc6 import *
R=[]
def ok(n,c,m=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,'' if c else m,flush=True)
with sync_playwright() as p:
    def go(liv,st='{}'):
        b,pg,er=boot(p,setup=";S['LIVERY NAME']=%s;Object.assign(st,%s);window.st=st;"%(json.dumps(liv),st)); pg.wait_for_timeout(6500); return b,pg,er
    b,pg,er=go('PMDG House'); J=pg.evaluate; ok('starts empty',J("T.logs.length")==0); J("T.logs=[['2026-12-27','RPLL','RPVM',3600,3000,2000,120,300]];DC6Store.set(T.logKey(),JSON.stringify(T.logs));T.cops={a:20};DC6Store.set('UNITS','kg')"); st=J("JSON.stringify(st)"); ok('no errors 1',not er,er[:3]); b.close()
    b,pg,er=go('United Mainliner',st); J=pg.evaluate; ok('another livery has its own log',J("T.logs.length")==0); ok('settings stay',J("T.units")=='kg'); b.close()
    b,pg,er=go('PMDG House',st); J=pg.evaluate; ok('the log is back with its livery',J("T.logs.length")==1); ok('changeover points start empty',J("JSON.stringify(T.cops)")=='{}')
    J("S['LIVERY NAME']='United Mainliner';window.old=1;0"); pg.wait_for_timeout(17000); ok('another livery while running: starts again',J("window.old===undefined")); ok('no errors',not er,er[:3]); b.close()
print(sum(R),'of',len(R))
