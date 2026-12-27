"""Functional validation. The default check does not require a C compiler."""
from analysis14 import *
from extras14 import extras
import tempfile
def audit_files():
    d=summarize()
    assert len(d['rows'])==243
    r=[v for v in d['rows'] if v['k']=='compact' and v['n']==768 and v['batch']=='main'][0]
    assert r['hits84']==17 and r['globalFits']==1 and r['timesCorrected']==20
    x=raw_extra()
    for k,n in x:
        for r in x[k,n]:
            assert r['held']<=r['active'] and r['writes']<=r['active']-r['held']
            assert r['skipped']<=r['visits']
            assert 0<=r['avg']<=r['installed']+1.e-9
            if k in ['pure','tiny','free','always','clean7','memory0']:
                assert r['globalFits']==r['localSolves']==0
            if k in ['compact','guard','short','six','branch','memory']:
                assert r['globalFits']<=n//512 and r['localSolves']==0
    print('All raw scores, power identities, gate counts and V13 anchors verified')
def watch(k,X,Y,ends,s):
    solves=0;small=0;original=la.solve;inv=np.linalg.inv
    def monitor(a,b,*args,**kw):
        nonlocal solves
        solves+=1;return original(a,b,*args,**kw)
    def local_monitor(a,*args,**kw):
        nonlocal small
        small+=len(a) if a.ndim==3 else 1
        return inv(a,*args,**kw)
    la.solve=monitor;np.linalg.inv=local_monitor
    try:
        for n,m,r in iterate(k,X,Y,ends,s):yield n,m,r,solves,small
    finally:la.solve=original;np.linalg.inv=inv
def audit_training(complete=False,portion=None):
    activate14();exp=raw_extra();total=0;checked=0
    warm=[];origin={}
    for p in ['0','x0']:
        q0=json.loads(Path('results/hardware'+p+'.json').read_text())
        origin.update({key(r):r for r in q0})
    for s in (audit if portion is None else audit[portion::4]) if complete else audit[:1]:
        X,Y,T,t=source(s)
        for k in methods14+extras:
            if s==audit[0] and (k in routes or k in extras):
                X2=X.copy();Y2=Y.copy();X2[768:]=X2[768:][::-1];Y2[768:]=Y2[768:][::-1]
                alt=next(iterate(k,X2,Y2,[768],s))[1]
            for n,m,r,global_count,small in watch(k,X,Y,sizes12,s):
                old=exp[k,n][audit.index(s)]
                assert old['globalFits']==global_count and old['localSolves']==small,(k,n,global_count,small)
                if k in routes or k in extras:
                    a=fused(r.f,X[:n]);u=plain(r.f,X[:n])
                    assert np.allclose(a,u,atol=1e-10)
                    if k!='ridge7':
                        assert np.allclose(a@r.effective(),np.column_stack([L.S.base(L.S.transform(X[:n],m['s'])),a[:,15:20],
                           C.fast(L.S.transform(X[:n],m['s']).transpose(1,2,0),m['idx']).T*a[:,15:20][:,m['lanes']]])@m['reg'][0]+m['reg'][1],atol=1e-9)
                    if n==768 and s==audit[0]:
                        assert all(np.array_equal(a,b) for a,b in zip(m['reg'],alt['reg']))
                total+=1
                if not complete and n!=768:continue
                sample=s==audit[0] and n==768 and k in ('compact','guard','pure','moments','share','all','memory','ridge7','clean7')
                pred,raw,g,on,H,score=predict12(coding(k),m,T,teststarts(),sample,751+s)
                assert abs(metrics('har',t,pred)['ba']-old['ba'])<1.e-10 and abs(raw['avg']-old['avg'])<1.e-10,(k,n,s)
                checked+=1
                if sample:
                    raw.update(k=k,n=n,seed=s,ba=old['ba'])
                    warm.append(json.dumps(raw))
    if not warm:
        print(total,'solve-count comparisons,',checked,'Q18 held-out score checks')
        return
    with tempfile.TemporaryDirectory(dir='.') as z:
        file=Path(z)/'recheck14.json'
        subprocess.run(['node','hardware/energy12.js',str(file)],input=('\n'.join(warm)+'\n').encode(),check=True)
        for row in json.loads(file.read_text()):
            old=origin[key(row)]
            assert abs(row['nJ']-old['nJ'])<1.e-9 and abs(row['leak']-old['leak'])<1.e-9
    print(total,'solve-count comparisons,',checked,'Q18 held-out score checks,',len(warm),'gate replays passed')
if __name__=='__main__':
    audit_files()
    if '--runtime' in sys.argv:audit_training('--full' in sys.argv)

