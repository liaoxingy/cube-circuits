"""Causal local predictor, two timescales, a tree of contacts, and local correction."""
from bank15 import bank15,additional,extend
from fused14 import *
import online14 as old
import recursive14 as recursive
import extras14 as oldx
from functools import lru_cache
@lru_cache(None)
def tree(code):
    ids=bank15(code)
    available=set(ids);menu=len(ids)//5
    p=np.arange(len(ids),dtype='int32')
    for j,(roots,g) in enumerate(L.GRAPH):
        q0,q1,q2,q3,q4,q5,q6,q7=additional(j)
        graph={i:list(v) for i,v in g.items()}
        graph[roots[0]].extend([roots[1],q0])
        graph.update({q0:[q1,q2,q7],q1:[q3],q2:[q4],q3:[q5],q4:[q6]})
        for a,b in graph.items():
            if a not in available:continue
            for t in b:
                if t in available and np.flatnonzero(ids==t)[0]%menu>=8:
                    p[np.flatnonzero(ids==t)[0]]=np.flatnonzero(ids==a)[0]
    assert all(p[k]!=k and p[k]//menu==k//menu for k in range(len(ids)) if k%menu>=8)
    return ids,p
def prepare():
    global step15,split15,quick15
    recursive.init()
    extend()
    lib=Path('tmp')/('local15.dll' if sys.platform=='win32' else 'local15.so')
    if not lib.exists():
        if sys.platform=='win32':subprocess.run(['cmd.exe','/d','/c','compile15.cmd'],check=True)
        else:subprocess.run(['gcc','-O3','-std=c11','-ffp-contract=off','-shared','-fPIC','local15.c','-o',str(lib),'-lm'],check=True)
    step15=ct.CDLL(str(lib.resolve())).batch15
    step15.argtypes=[ct.c_int]*3+[ct.c_void_p]*10;step15.restype=None
    split15=ct.CDLL(str(lib.resolve())).branch15
    split15.argtypes=[ct.c_int]*2+[ct.c_void_p]*3;split15.restype=None
    quick15=ct.CDLL(str(lib.resolve())).classify15
    quick15.argtypes=[ct.c_int]*2+[ct.c_void_p]*4;quick15.restype=ct.c_int
    old.patterns=layout
orig=old.patterns
def layout(kind,cap):
    if kind=='menu':return tree(cap)[0]
    return orig(kind,cap)
@dataclass(frozen=True)
class Options:
    code:int=1
    extra:int=1
    budget:int=11
    predictor:int=1
    memory:int=1
    grow:int=1
    mode:int=1
    rounds:int=2
    rate:float=.60
    skip:float=.22
    gate:float=.32
    relax:float=.45
    pull:float=.12
    cost:float=.0018
    scale:float=1.
    average:int=0
    branch:int=0
    floor:float=.15
    amp:float=1.
    def config(self):
        return np.array([self.extra,self.budget,self.predictor,self.memory,self.grow,self.mode,self.rounds,self.rate,self.skip,self.gate,self.relax,self.pull,self.cost,self.average,self.branch],float)
names15='visits miss off forward silent need writes awake requested sent tested stored localPred localRows localWrites localStep kept scoreNodes compared dead born seen batches'.split()
def addr(x):return x.ctypes.data
class Local:
    def __init__(self,X,Y,o,f=None):
        self.o=o;self.x=o.config()
        self.f=Front(X,Y,'menu',o.code) if f is None else f
        b=self.f;idx,self.parents=tree(o.code);self.menu=len(idx)//5
        assert len(X)==len(Y)==128 and b.probe==5*self.menu and o.budget<=self.menu and self.menu<=20
        self.mean=np.zeros(10)
        if o.extra:
            z=np.abs(b.initial[:,:5])
            self.mean[:5]=z.mean(0);self.mean[5:]=o.scale/z.std(0).clip(.20)
        if o.branch:
            assert o.branch==3 and not o.extra
            self.menu+=3
            p=self.parents.reshape(5,-1)
            self.parents=np.column_stack([np.arange(5,dtype='i')[:,None]*self.menu+np.arange(3,dtype='i'),p+3*(1+np.arange(5,dtype='i')[:,None])]).flatten()
            A=b.initial;live=np.tile(A[:,15:20],(1,3))
            def moments(gate):
                num=gate.sum(0).clip(1);u=(A[:,:15]*gate).sum(0)/num
                sd=np.sqrt(((A[:,:15]-u)**2*gate).sum(0)/num).clip(o.floor)
                return u,sd/o.amp
            self.mu0,self.sd0=moments(1.-live)
            self.mu1,self.sd1=moments(live)
            self.calibration=np.concatenate((self.mu0,self.sd0,self.mu1,self.sd1))
        self.w=np.zeros((26+5*self.menu,6));self.slow=np.zeros_like(self.w)
        self.life=np.zeros((5*self.menu,5));self.zones=np.zeros((5,42));self.count=np.zeros(34)
        self.buffers=[addr(t) for t in [self.parents,self.x,self.mean,self.w,self.slow,self.life,self.zones,self.count]]
        self.n=0
    def fit(self,F,Y):
        if self.o.branch:F=self.expand(F)
        assert 0<len(F)==len(Y)<=128 and F.flags.c_contiguous and Y.flags.c_contiguous and F.dtype==Y.dtype==np.float64 and F.shape[1]==21+5*self.menu and Y.shape[1]==6
        step15(len(F),self.menu,self.n,addr(F),addr(Y),*self.buffers)
        self.n+=len(Y)
    def coeff(self):
        return self.slow if self.o.memory else self.w
    def expand(self,X):
        assert X.flags.c_contiguous and X.shape[1]==21+5*(self.menu-3) and X.dtype==np.float64
        A=np.empty((len(X),21+5*self.menu))
        split15(len(X),self.menu,addr(X),addr(self.calibration),addr(A))
        return A
    def reference(self,X):
        n=len(X);gate=np.tile(X[:,15:20],(1,3));b=X[:,:15]
        A=np.empty((n,21+5*self.menu))
        A[:,:15]=(b-self.mu0)/self.sd0*(1.-gate)
        A[:,15:20]=X[:,15:20];A[:,-1]=1
        a=A[:,20:-1].reshape(n,5,self.menu)
        a[:,:,:3]=((b-self.mu1)*gate/self.sd1).reshape(n,3,5).transpose(0,2,1)
        a[:,:,3:]=X[:,20:-1].reshape(n,5,-1)
        return A
    def scores(self,G):
        if self.o.branch:G=self.expand(G)
        v=G@self.coeff()[:-5]
        if self.o.extra:v+=((np.abs(G[:,:5])-self.mean[:5])*self.mean[5:])@self.coeff()[-5:]
        return v
    def used(self):
        return (self.life[:,0]>0)&(self.life[:,4]<self.n)
    def model(self):
        # Drop untrained newborns, fold all affine terms into the published predictor.
        f=self.f;B=self.coeff()
        if self.o.branch:return splitmodel(self,B)
        m=f.unpack(.90*B[:-5])
        use=self.used();W,b=m['reg']
        if self.o.extra:
            u=.90*B[-5:]*self.mean[5:,None]
            b-=self.mean[:5]@u
            m['abs']=(f.loc[:5].copy(),u/f.width[:5,None])
        m['reg']=(np.vstack((W[:20],W[20:][use])),b)
        m['idx']=f.idx[use];m['lanes']=f.lanes[use]
        m['meta']=dict(counts=np.bincount(m['lanes'],minlength=5).tolist(),visited=f.probe)
        return m
    def report(self):
        return dict(zip(names15,self.count.astype(int).tolist()))
def splitmodel(r,B):
    f=r.f
    u=.90*B[:-5];v=u[20:-1].reshape(5,r.menu,6)
    use=r.used().reshape(5,r.menu)[:,3:].flatten()
    core=v[:,3:].reshape(-1,6)
    t0=f.loc+r.mu0*f.width;t1=f.loc+r.mu1*f.width
    a=u[:15]/(r.sd0*f.width)[:,None]
    d=v[:,:3].transpose(1,0,2).reshape(15,6)/(r.sd1*f.width)[:,None]
    switch=u[15:20]+(a*t0[:,None]-d*t1[:,None]).reshape(3,5,6).sum(0)
    core=core/f.sd[:,None]
    np.add.at(switch,f.lanes,-core*f.mu[:,None])
    ids=f.idx[use];lanes=f.lanes[use]
    return dict(k='wide',s=f.s,idx=ids,reg=(np.vstack((a,switch,d-a,core[use])),u[-1]-t0@a),
        lanes=lanes,flags=True,expert=True,meta=dict(counts=np.bincount(lanes,minlength=5).tolist(),visited=f.probe))
def feed(X,Y,ends,cfg):
    r=Local(X[:128],Y[:128],cfg);a=0
    for n in batchend(len(X)):
        F=r.f.features(X[a:n]) if a else r.f.initial
        r.fit(F,Y[a:n])
        if n in ends:yield n,r.model(),r
        a=n
def testcv(options,tag,folds=range(1,6),samples=seeds[:3],budgets=(512,768)):
    prepare();out=[]
    for fold in folds:
        for s in samples:
            X,Y,T,t=source(s,fold);cache={}
            for i,o in enumerate(options):
                if o.code not in cache:
                    f=Front(X[:128],Y[:128],'menu',o.code)
                    cache[o.code]=(f,f.features(X),f.features(T))
                f,H,G=cache[o.code]
                r=Local(X[:128],Y[:128],o,f);a=0
                for n in batchend(max(budgets)):
                    r.fit(H[a:n],Y[a:n]);a=n
                    if n in budgets:
                        b=metrics('har',t,r.scores(G).argmax(1))['ba']
                        out.append(dict(i=i,n=n,fold=fold,seed=s,ba=b,live=int(r.used().sum()),**r.report()))
        print('fold',fold,flush=True)
    save(tag,out);save(tag+'_options',[dict(i=i,**asdict(c)) for i,c in enumerate(options)])
    stats=[]
    for i,o in enumerate(options):
        g=[r for r in out if r['i']==i]
        acc=[round(100*st.mean(a['ba'] for a in g if a['n']==n),3) for n in budgets]
        a=[r for r in g if r['n']==768]
        stats.append((round(.75*acc[budgets.index(768)]+.25*acc[0],3),i,acc,*[round(st.mean(x[k] for x in a),2) for k in ['live','dead','silent','stored']]))
    print(*sorted(stats,reverse=True)[:10],sep='\n')
pilot=[Options(code=k,budget=b,mode=mode,rounds=rounds,rate=lr,extra=u) for k,b in [(1,11),(3,13),(4,15),(10,14)]
    for u in [1,0] for mode,rounds,lr in [(1,2,.6),(1,1,.45),(1,2,.85),(1,2,1.1),(2,2,.6),(2,4,.8)]]
if __name__=='__main__':testcv(pilot,'pilot15')
