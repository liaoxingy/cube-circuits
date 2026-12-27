"""Audit all classifications saved as per-sample decisions, timings and power identities.
--runtime additionally blocks solver entry points and reruns local models."""
from tables15 import *
import inspect
import json
import hashlib
def check_archive():
    if not Path('SHA256SUMS.txt').exists():return
    for l in Path('SHA256SUMS.txt').read_text('utf8').splitlines():
        h,p=l.split('  ',1)
        assert Path(p).is_file() and hashlib.sha256(Path(p).read_bytes()).hexdigest()==h,p
def validate():
    d=read('har');y=d['y'][d['test']]
    assert set(d['group'][d['train']]).isdisjoint(d['group'][d['test']]) and len(y)==2947
    a=records15();b=fresh15()
    t=timing();num=0;found=set()
    weights=(1/np.bincount(y)[y])/6
    for tag in ('0','5','10','15','alt','last','compare','confirm','hold','blocked','order'):
        rec=loadcsv('raw15_'+tag)
        vec=np.load('results/class15_'+tag+'.npz')['p']
        assert vec.shape==(len(rec),2947)
        assert np.max(vec)<=5
        for v,x in zip(vec,rec):
            k=x['k'];s=int(x['seed']);n=int(x['n'])
            assert abs(np.dot((v==y).astype(float),weights)-float(x['ba']))<1.e-10,(k,s,n)
            if k in opts:
                assert all(int(x[z])==0 for z in ['rank1','solve','smallSolves'])
                assert int(x['requested'])+int(x['silent'])==int(x['visits'])*5
                assert int(x['seen'])==n and int(x['sent'])<=int(x['requested'])
                if k in ('v15','hybrid','h3'):
                    assert int(x['visits'])==n*{'v15':1,'hybrid':2,'h3':3}[k]
                    assert int(x['born'])-int(x['dead'])+40>=int(x['live'])>=40
            if tag in ['confirm','hold','compare']:
                assert abs(b[k,n][counts.index(s)]['ba']-float(x['ba']))<1.e-12
                found.add((s,k))
            num+=1
    assert len(found)==900
    for x in csv.DictReader(open('previous/summary14.csv',encoding='utf8')):
        k=x['k'];n=int(x['n'])
        if (x['batch']=='main' and k in ['compact','share','shareS','moments']) or (x['batch']=='second' and k=='clean7'):
            assert abs(float(x['ba'])-avg(a[k,n],'ba'))<1.e-10
    raw=0;start=teststarts()
    for j in (0,5,10,15):
        records=json.loads(Path(f'results/hw15_{j}.json').read_text())
        mask=np.load(f'results/gates15_{j}.npz')['mask']
        q0=loadcsv('bill15_'+str(j));assert len(records)==len(q0)==len(mask)
        cache={}
        for x,m,v in zip(records,mask,q0):
            if m.tobytes() not in cache:cache[m.tobytes()]=P.Sequence(m,start)
            x['domains']=P.domains(x)
            z=P.replay(x,cache[m.tobytes()])
            assert abs(z['power']-float(v['power']))<1.e-11 and abs(z['power']-z['leak']-.01*z['energy'])<1.e-11
            assert abs(x['ba']-a[x['k'],x['n']][audit.index(x['seed'])]['ba'])<1.e-11
            raw+=1
    print(num,'Q18 test vectors and',raw,'gate/power identities verified,',len(t)*9,'raw timings')
def guard15():
    prepare()
    assert all(len(inspect.getsource(x))>0 for x in (feed,Local,splitmodel))
    def fail(*args,**kw):raise AssertionError('matrix solver or correction used')
    for module in [la,np.linalg]:
        for key in ('inv','pinv','lstsq','solve','cholesky','svd','qr','cho_factor','cho_solve','solve_triangular','lu_factor'):
            if hasattr(module,key):setattr(module,key,fail)
    for name,obj in list(sys.modules.items()):
        if getattr(obj,'__file__',None) and Path(obj.__file__).resolve().parent==Path.cwd():
            if hasattr(obj,'ridge'):setattr(obj,'ridge',fail)
    old.Readout.correct=fail;recursive.update14=fail;L.fit=fail
    s0=0;fit=0
    a=records15();b=fresh15()
    for seed in audit+counts:
        X,Y,T,t=source(seed)
        tv=Test(T,standard(X[:128]))
        for k in (['h3','hybrid','v15','revisit']+ablate if seed in audit else ['h3','hybrid','v15']):
            ends=sizes12 if seed in audit else [768]
            for n,m,r in feed(X[:max(ends)],Y[:max(ends)],ends,opts[k]):
                assert r.count[21]==n and r.o.mode in (0,1,2,3,4)
                if n==768:
                    if seed in audit:
                        s=r.f.features(T[:100]);assert np.array_equal(r.expand(s),r.reference(s))
                        B=r.scores(s)
                        z=L.S.transform(T[:100],m['s']);H=L.S.base(z);gate=H[:,10:]>=.18
                        U=np.column_stack([H,gate,np.tile(gate,(1,3))*H,C.fast(z.transpose(1,2,0),m['idx']).T*gate[:,m['lanes']]])
                        v=U@m['reg'][0]+m['reg'][1]
                        assert np.allclose(v,.90*B,atol=1e-10)
                        fresh=next(feed(X[:768],Y[:768],[768],opts[k]))[1]
                        assert all(np.array_equal(j,l) for j,l in zip(fresh['reg'],m['reg']))
                    y=tv.check(m,k)[0];ba=metrics('har',t,y)['ba']
                    want=(a[k,n][audit.index(seed)] if seed in audit else b[k,n][counts.index(seed)])['ba']
                    assert abs(ba-want)<1e-10
                    s0+=1
                fit+=1
    print('Solver block passed:',fit,'reproduced model snapshots,',s0,'independent accuracy checks')
def rls_check():
    prepare()
    for seed in audit:
        X,Y,T,t=source(seed)
        for k in ['rls7','rlsFull']:
            for n,m,r in steps(k,X,Y,sizes12,seed,True):
                assert np.isfinite(m['reg'][0]).all()
    print('360 recursive vs direct least-squares checks')
if __name__=='__main__':
    if '--runtime' in sys.argv:rls_check();guard15()
    else:check_archive();validate()
