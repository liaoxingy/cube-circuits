"""V14. Per-channel memories with local conditional updates. The only target passed
to learners for a sample is that sample's label. Initial routing sees 128 rows only."""
import native13 as C
from run13 import *
import ctypes as ct
from dataclasses import dataclass,replace,asdict
import dynamic
start=128
def activate():
    global step
    path=Path('tmp')/('online14.dll' if sys.platform=='win32' else 'online14.so')
    path.parent.mkdir(exist_ok=True)
    if not path.exists():
        if sys.platform=='win32':subprocess.run(['cmd.exe','/d','/c','compile14.cmd'],check=True)
        else:subprocess.run(['gcc','-O3','-std=c11','-ffp-contract=off','-shared','-fPIC','contact13.c','stream14.c','-lm','-o',str(path)],check=True)
    lib=ct.CDLL(str(path.resolve()))
    C.fn=lib.evaluate13
    C.fn.argtypes=[ct.c_void_p,ct.c_int,ct.c_void_p,ct.c_void_p,ct.c_int,ct.c_void_p,ct.c_void_p];C.fn.restype=None
    L.activity=C.fast;dynamic.Routes.compute=C.compute
    step=lib.stream14
    step.argtypes=[ct.c_int,ct.c_int]+[ct.c_void_p]*8+[ct.c_int]+[ct.c_double]*3;step.restype=None
def neighbors(j):
    r,g=L.GRAPH[j];i,c=r
    return [i,i+1,i+2,i+3,120+j,c,g[c][0],g[c][1]]
allIds=np.array([i for _,g in L.GRAPH for i in g],int)
adj=np.array([neighbors(j) for j in range(5)])
def patterns(kind,cap):
    out=[]
    for j,(roots,g) in enumerate(L.GRAPH):
        a,c=roots
        if kind=='local':p=[a,a+1,a+2,120+j,115+j,110+j,c,g[c][0]]
        elif kind=='lean':p=[a,a+1,120+j,115+j,110+j,c,g[c][0],a+2]
        elif kind=='sprout':p=[a,a+1,a+2,a+3,120+j,115+j,110+j,c,g[c][0],g[c][1],g[c][2],g[115+j][0]]
        else:p=adj[j]
        out.extend(p if kind=='sprout' else p[:cap])
    return np.array(out,int)
def scatter(H,G):return np.maximum(np.einsum('ij,ij->j',H,H)/np.maximum(G.sum(0),1),.0001)**.5
class Front:
    """A feature's moments are local, frozen after the prefix. Off-zone signals stay zero.
    When a masked feature is centered, its offset folds into the local flag coefficient."""
    def __init__(self,X,Y,layout='rank',cap=8,cut=.18):
        assert len(X)==len(Y)==start
        self.cut=cut;self.s=standard(X)
        Z=L.S.transform(X,self.s);H=L.S.base(Z);on=H[:,10:]>=cut
        self.loc=H.mean(0);self.width=H.std(0).clip(.08)
        self.bootstrap=0;self.inverses=0
        if layout=='v13':
            router=dynamic.Routes('active')
            _,_,_,ids,meta=L.fit(X,Y,np.ones(len(X)),0,.001,3,rank_mode='net',return_features=True,duty=router)
            self.bootstrap=1;self.inverses=meta['steps']*5
        else:ids=allIds if layout in ('rank','free','thin') else patterns(layout,cap)
        lanes=np.array([L.laneof[i] for i in ids]);G=on[:,lanes]
        A=C.fast(Z.transpose(1,2,0),ids,np.ascontiguousarray(on.T,dtype='uint8')).T
        mu=A.sum(0)/np.maximum(G.sum(0),1)
        u=A-mu*G;sd=scatter(u,G).clip(.04)
        F=u/sd
        if layout in ('rank','free','thin','sprout'):
            # Each of the 5 lanes has its own 20 candidates. Score by squared
            # univariate covariance to labels on active rows. No inverse or solve.
            corr=(F.T@Y)/len(X)
            val=((corr*corr).sum(1)/L.prices[ids]**.45).reshape(5,-1)
            count=np.full(5,cap) if layout!='thin' else np.minimum(cap,np.maximum(1,(val>.0025).sum(1)))
            idx=[]
            for j in range(5):
                order=np.argsort(-val[j],kind='stable')
                idx.extend((val.shape[1]*j+order[:count[j]]).tolist())
            idx=np.array(idx,int)
        else:idx=np.arange(len(ids))
        self.probe=len(ids);self.idx=ids[idx];self.lanes=lanes[idx]
        self.mu=mu[idx];self.sd=sd[idx];self.layout=layout
        self.counts=np.bincount(self.lanes,minlength=5).tolist()
        self.initial=self.design(H,on,F[:,idx])
        self.owner=np.array([-1]*15+list(range(5))+self.lanes.tolist()+[-1],dtype='int32')
    def design(self,H,on,F):
        return np.ascontiguousarray(np.column_stack(((H-self.loc)/self.width,on,F,np.ones(len(H)))),dtype='d')
    def features(self,X):
        Z=L.S.transform(X,self.s);H=L.S.base(Z);on=H[:,10:]>=self.cut
        A=C.fast(Z.transpose(1,2,0),self.idx,np.ascontiguousarray(on.T,dtype='uint8')).T
        return self.design(H,on,(A-on[:,self.lanes]*self.mu)/self.sd)
    def unpack(self,B):
        W=B[:-1].copy()
        W[:15]/=self.width[:,None]
        bias=B[-1]-self.loc@W[:15]
        W[20:]/=self.sd[:,None]
        np.add.at(W,15+self.lanes,-self.mu[:,None]*W[20:])
        return dict(k='wide',s=self.s,idx=self.idx,reg=(W,bias),lanes=self.lanes,flags=True,expert=False,
               meta=dict(counts=self.counts,lane=self.lanes.tolist(),visited=self.probe))
@dataclass(frozen=True)
class Rule:
    loss:int=0
    rate:float=.04
    skip:float=.12
    freeze:float=.12
    warm:int=2
    layout:str='rank'
    cap:int=8
    backup:bool=False
    blend:float=.65
    epochs:int=1
    def scale(self):
        return (.10,.35,.9)[self.loss]
class Readout:
    def __init__(self,front,cfg):
        self.f=front;self.cfg=cfg
        d=len(front.owner)
        self.w=np.zeros((d,6));self.total=np.zeros_like(self.w)
        self.mem=np.zeros((5,5));self.log=np.zeros(11)
        self.solves=0;self.strikes=0;self.best=1.;self.samples=0
        self.cache=[];self.history=[];self.last=0
    def fit(self,F,Y,trace=False):
        cfg=self.cfg
        assert F.shape==(len(Y),len(self.w)) and Y.shape[1]==6 and F.flags.c_contiguous and Y.flags.c_contiguous and F.dtype==Y.dtype==np.float64
        out=np.empty((len(F),3)) if trace else None
        misses=self.log[1]
        for rep in range(cfg.warm if self.samples==0 else cfg.epochs):
            step(len(F),F.shape[1],F.ctypes.data,Y.ctypes.data,self.f.owner.ctypes.data,self.w.ctypes.data,
                self.total.ctypes.data,self.mem.ctypes.data,self.log.ctypes.data,
                out.ctypes.data if trace and not rep else None,cfg.loss,cfg.rate,cfg.skip,cfg.freeze)
            if rep==0:risk=(self.log[1]-misses)/len(F)
        self.samples+=len(F)
        if cfg.backup:
            self.cache.append((F,Y))
            if len(self.cache)>8:self.cache.pop(0)
            if self.samples>=256:
                if risk<self.best-.01:self.strikes=0;self.best=risk
                else:self.strikes+=1
                if self.strikes>=2 and risk>=.14 and self.samples-self.last>=512:
                    self.correct()
                    self.strikes=0;self.best=1.;self.last=self.samples
        if trace:self.history.append((self.samples,risk,self.log.tolist(),self.mem.tolist(),self.solves))
        return out
    def effective(self):return (self.cfg.scale()/self.log[0])*self.total
    def correct(self):
        # Central ridge residual correction on eight most recent blocks only.
        # Triggered after stalls, never based on validation/test data.
        F=np.vstack([f for f,y in self.cache]);Y=np.vstack([y for f,y in self.cache])
        E=Y-F@self.effective()
        C0,offset=ridge(F[:,:-1],E,np.ones(len(Y)),.01)
        delta=np.vstack([C0,offset])*(self.cfg.blend/self.cfg.scale())
        self.w+=delta;self.total+=delta*self.log[0];self.solves+=1
    def model(self):return self.f.unpack(self.effective())
def batchend(limit=2048):
    return sorted(set([n for n in (128,224,limit) if n<=limit]+list(range(192,limit+1,64))))
def runonline(X,Y,cfg,trace=False):
    f=Front(X[:start],Y[:start],cfg.layout,cfg.cap);m=Readout(f,cfg)
    last=0
    for end in batchend(len(Y)):
        F=f.initial if not last else f.features(X[last:end])
        m.fit(F,Y[last:end],trace)
        last=end
        yield end,m

