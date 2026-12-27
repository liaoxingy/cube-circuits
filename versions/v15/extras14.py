"""Secondary tests motivated by a drop on the subject-ordered stream. No retuning.
Hardware and split match main study. Extra variants use exactly the same seven-contact front per lane
except six, which uses the six-contact front from tiny."""
from fused14 import *
import online14
extras=['clean7','memory','memory0','ridge7','six']
all_extra=['compact','clean7','memory','memory0','ridge7','six','share','moments','all']
mini=routes['compact']
class History:
    """Keep a uniform sample of at most 128 past rows via independent priority keys.
    Feature columns can be stored separately per lane. They share row IDs and labels."""
    def __init__(self,s):
        self.rng=np.random.default_rng(7331+s);self.keys=np.empty(0);self.mem=None
    def train(self,r,F,Y):
        if self.mem is not None:
            x,y=self.mem;cfg=r.cfg
            # Replay one pass through the bounded cache, no additional global solve.
            online14.step(len(x),x.shape[1],x.ctypes.data,y.ctypes.data,r.f.owner.ctypes.data,
                r.w.ctypes.data,r.total.ctypes.data,r.mem.ctypes.data,r.log.ctypes.data,
                None,cfg.loss,cfg.rate,cfg.skip,cfg.freeze)
        ranks=np.r_[self.keys,self.rng.random(len(F))]
        if self.mem is None:self.mem=(F.copy(),Y.copy());self.keys=ranks
        else:
            pos=np.argpartition(ranks,127)[:128]
            self.mem=(np.vstack((x,F))[pos],np.vstack((y,Y))[pos])
            self.keys=ranks[pos]
class SharedRidge:
    def __init__(self,f):
        self.f=f
        d=len(f.owner);self.G=np.zeros((d,d));self.B=np.zeros((d,6));self.n=0
    def fit(self,F,Y):
        self.G+=F.T@F;self.B+=F.T@Y;self.n+=len(Y)
    def model(self):
        p=self.G/self.n;q=self.B/self.n
        mu=p[-1,:-1];target=q[-1];A=p[:-1,:-1]-np.outer(mu,mu)
        var=A.diagonal().copy();var[var<1.e-16]=1.
        A.flat[::len(p)]+=.01*var
        w=la.solve(A,q[:-1]-np.outer(mu,target),assume_a='pos',check_finite=False)
        return self.f.unpack(np.vstack([w,target-mu@w]))
def iterate(k,X,Y,ends,s):
    if k not in extras:yield from learner(k,X,Y,ends,s);return
    cfg=replace(mini,backup=k in ('memory','six'),cap=6 if k=='six' else 7)
    f=Front(X[:128],Y[:128],cfg.layout,cfg.cap)
    r=SharedRidge(f) if k=='ridge7' else Readout(f,cfg)
    cache=History(s) if k in ('memory','memory0') else None
    b=0
    for n in batchend(len(X)):
        F=f.initial if not b else f.features(X[b:n])
        r.fit(F,Y[b:n])
        if cache is not None:cache.train(r,F,Y[b:n])
        if n in ends:yield n,r.model(),r
        b=n
def record(k,r,m,n,j):
    if k=='ridge7':return dict(globalFits=j,localSolves=0,emergency=0,visits=0,skipped=0,active=0,writes=0,freeze=0,reactivate=0,held=0,coeffRows=0,probes=r.f.probe)
    return iteration('compact',r,m,n,j)
def batch(a,b):
    activate14()
    tt='x'+str(a);name='tmp/hardware'+tt+'.json';out=[];ps=[];masks=[]
    child=Popen(['node','hardware/energy12.js',name],stdin=PIPE)
    for s in audit[a:b]:
        X,Y,T,t=source(s)
        for k in extras:
            for j,(n,m,r) in enumerate(iterate(k,X,Y,sizes12,s)):
                p,raw,g,on,H,score=predict12('wide',m,T,teststarts(),True,751+s)
                ba=metrics('har',t,p)['ba']
                assert not raw['overflow']
                out.append(dict(k=k,n=n,seed=s,ba=ba,avg=raw['avg'],installed=raw['installed'],**record(k,r,m,n,j+1)))
                raw.update(k=k,n=n,seed=s,ba=ba,counts=m['meta']['counts'])
                child.stdin.write((json.dumps(raw,separators=(',',':'))+'\n').encode())
                masks.append(on.astype('uint8')@np.array([1,2,4,8,16],dtype='uint8'));ps.append(p.astype('uint8'))
        print(s,len(out),flush=True)
    child.stdin.close();assert child.wait()==0
    path=Path(name)
    assert len(json.loads(path.read_text()))==len(masks)==len(ps)==(b-a)*len(extras)*len(sizes12)
    path.replace('results/hardware'+tt+'.json')
    save('raw'+tt,out);np.savez_compressed('results/windows'+tt+'.npz',mask=np.array(masks),pred=np.array(ps))
def stress():
    import stress14
    activate14()
    stress14.learner=iterate;stress14.iteration=record;stress14.checks=extras
    save('shiftExtra',stress14.trial(0)+stress14.trial(1))
if __name__=='__main__':
    if sys.argv[1]=='stress':stress()
    else:batch(*map(int,sys.argv[1:]))

