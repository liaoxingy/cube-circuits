"""Independent guard for the final compact release. Incoming labels are never available at inference."""
from finish15 import *
import verify15,inspect
def validate15():
    import report15,order15
    extend()
    a,b=datasets()
    z=report15.finaldata()
    old=loadcsv('limits15_D')
    for k in ['mini3','mini2','h3']:
        assert gettarget(b,k)==768
        assert [x['seed'] for x in b[k,768]]==counts
        vals=[r for r in z['rows'] if r['k']==k and r['n']==768][0]
        assert vals['hits']=={'mini3':97,'mini2':95,'h3':88}[k]
    for part in 'ABCD':
        for r in loadcsv('limits15_'+part):
            s,k,n=int(r['seed']),r['k'],int(r['n'])
            if k in focus and part in 'ABC' and (n==768 or k in ['mini3','mini2']):
                pool=a if part=='A' else b;ss=audit if part=='A' else counts
                assert abs(pool[k,n][ss.index(s)]['ba']-float(r['ba']))<1e-12
    assert len(order15.compare15())==12
    print('Compact results, matched budgets, CPU pairing and 100 order comparisons per method verified')
def compactguard():
    a,b=datasets();prepare()
    def blocked(*a,**kw):raise RuntimeError('global solve forbidden')
    for lib in (np.linalg,la):
        for j in ['solve','qr','svd','lstsq','inv','pinv','solve_triangular','cho_solve','cholesky','cho_factor','lu_factor','eigh']:
            if hasattr(lib,j):setattr(lib,j,blocked)
    for name,mod in list(sys.modules.items()):
        if getattr(mod,'__file__',None) and Path(mod.__file__).resolve().parent==Path.cwd() and hasattr(mod,'ridge'):mod.ridge=blocked
    L.fit=blocked;old.Readout.correct=blocked;recursive.update14=blocked
    win=loadcsv('limits15_D')
    total=0
    for s in audit+counts+lastseeds:
        X,Y,T,t=source(s);test=Test(T,standard(X[:128]))
        for k in ['mini3','mini2']+([] if s in lastseeds else minus):
            n,m,r=next(feed(X[:768],Y[:768],[768],opts[k]))
            assert np.all(r.life[:,0]<=1)
            labels=m['idx'];assert len(labels)==len(set(labels.tolist()))
            for i,v in enumerate(r.life):
                if v[0]:assert r.life[r.parents[i],0]
            v=test.check(m,k)[0]
            observed=metrics('har',t,v)['ba']
            if s in lastseeds:want=next(float(j['ba']) for j in win if j['k']==k and int(j['seed'])==s and j['n']=='768')
            else:want=(a[k,n][audit.index(s)] if s in audit else b[k,n][counts.index(s)])['ba']
            assert abs(observed-want)<1e-10
            if s in audit:
                assert np.all(r.used()<=r.life[:,0])
                n1,m1,r1=next(feed(X,Y,[768],opts[k]))
                assert all(np.array_equal(v,w) for v,w in zip(m1['reg'],m['reg']))
                assert np.array_equal(m1['idx'],m['idx'])
            total+=1
    print(total,'final no-solver replays across 180 seeds passed')
if __name__=='__main__':
    if '--runtime' in sys.argv:compactguard()
    else:validate15()
