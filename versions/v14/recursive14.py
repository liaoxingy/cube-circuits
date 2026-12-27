"""Supplementary high-frequency test with a dense inverse update at each arrival.
The prior precision matrix is fixed from the 128-example prefix, not renormalized
at output checkpoints. Check agreement with a direct solve of this same objective."""
from cadence14 import *
def init():
    activate14()
    path=Path('tmp')/('recursive14.dll' if sys.platform=='win32' else 'recursive14.so')
    if not path.exists():
        if sys.platform=='win32':subprocess.run(['cmd.exe','/d','/c','recursive14.cmd'],check=True)
        else:subprocess.run(['gcc','-O3','-std=c11','-ffp-contract=off','-shared','-fPIC','recursive14.c','-o',str(path)],check=True)
    global update14
    update14=ct.CDLL(str(path.resolve())).rls14
    update14.argtypes=[ct.c_int,ct.c_int]+[ct.c_void_p]*4;update14.restype=None
def recursion(X,Y,pts,full=False,check=False):
    f=MoreRidge(X) if full else Front(X[:128],Y[:128],mini.layout,mini.cap)
    def make(x):return extract(f.s,x) if full else f.features(x)
    x=make(X[:128]) if full else f.initial
    n,d=x.shape
    scale=x[:,:-1].var(0);scale[scale<1.e-16]=1.
    prior=.01*n*np.diag(np.r_[scale,0.])
    p=mat(la.solve(x.T@x+prior,np.eye(d),assume_a='pos',check_finite=False))
    w=mat(p@(x.T@Y[:128]))
    for end in range(128,769,8):
        if end>128:
            a,b=make(X[end-8:end]),Y[end-8:end]
            update14(8,d,a.ctypes.data,b.ctypes.data,p.ctypes.data,w.ctypes.data)
        if end in pts:
            if full:m=dict(s=f.s,k='all',idx=np.arange(140),reg=(w[:-1].copy(),w[-1].copy()),meta=dict(visited=140))
            else:m=f.unpack(w)
    if check:
        F=make(X[:768]);q0=la.solve(F.T@F+prior,F.T@Y[:768],assume_a='pos')
        assert np.allclose(q0,w,atol=1e-8)
    return m
def execute():
    init()
    out=[];rng=np.random.default_rng(15041)
    keys=['compact','ridge7','rls7','moments','rlsFull']
    for seed in audit:
        X,Y,T,t=source(seed);X=X[:768];Y=Y[:768]
        refs={};ba={}
        for k in keys:
            m=recursion(X,Y,schedules['once'],k=='rlsFull',True) if k.startswith('rls') else learn(k,X,Y,schedules['once'])[0]
            refs[k]=[q(a) for a in m['reg']]
            tag='all' if k in ('moments','rlsFull') else 'wide'
            p,rec,*_=predict12(tag,m,T,teststarts())
            ba[k]=metrics('har',t,p)['ba']
        options=[(k,w) for w in schedules for k in keys]
        for rep in range(-1,5):
            for j in rng.permutation(len(options)):
                k,h=options[j];pts=schedules[h]
                t0=tick()
                if k.startswith('rls'):m=recursion(X,Y,pts,k=='rlsFull');solves=1
                else:m,solves=learn(k,X,Y,pts)
                dt=tick()-t0
                if rep<0:assert all(np.array_equal(q(a),b) for a,b in zip(m['reg'],refs[k]))
                else:out.append(dict(k=k,mode=h,pubs=len(pts),seed=seed,rep=rep,ms=dt,solves=solves,ba=ba[k]))
        print(seed,flush=True)
    save('recursive_times14',out)
def aggregate2():
    rows=loadcsv('recursive_times14');out=[]
    for mode,pts in schedules.items():
        for k in ['compact','ridge7','rls7','moments','rlsFull']:
            g=[r for r in rows if r['mode']==mode and r['k']==k]
            assert len(g)==100
            t=[st.median(float(r['ms']) for r in g if int(r['seed'])==s) for s in audit]
            out.append(dict(k=k,mode=mode,pubs=len(pts),ms=st.median(t),solves=st.mean(int(r['solves']) for r in g),
                    ba=st.mean(float(r['ba']) for r in g),hits=sum(float(x['ba'])>=.84 for x in g)//5))
    save('recursive14',out);return out
if __name__=='__main__':execute();aggregate2()

