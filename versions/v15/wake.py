"""Local, per-window wake-up. No global class score or other channel enters a gate.
All structural fitting remains training-only. The frozen route sparsifies inference."""
from bench11 import *
from quant import Sim,q,U
spec={'local':(15,3,'plus'),'wide':(10,5,'plus'),'lean':(24,2,'plus'),
      'expert':(15,3,'switch'),'leanx':(24,2,'switch'),'widex':(10,5,'switch'),
      'gateonly':(0,0,'router'),'bare':(0,0,'flags'),'trim':(15,3,'gate')}
oldnames=['light','v11','single','foldwide','v10','all','allgate']
versions=list(spec)+oldnames
sizes12=[128,192,224,256,384,512,768,1024,2048]
threshold=.18
def train(k,X,Y,w,seed,alpha=.03):
    if k not in spec:
        if alpha!=.03:
            if k=='all':return L.fast_all(X,Y,w,alpha)
            p,r=prices[k]
            return L.fit(X,Y,w,seed,p/1e4,r,rank_mode='net',alpha=alpha)
        if k=='allgate':
            m=L.fast_all(X,Y,w)
            m['base']=ridge(L.S.base(L.S.transform(X,m['s'])),Y,w)
            return m
        return build(optimized.get(k,k),X,Y,w,seed)
    p,r,mode=spec[k]
    if p:
        s,H,A,idx,meta=L.fit(X,Y,w,seed,p/1e4,r,rank_mode='net',return_features=True)
    else:
        s=standard(X);H=L.S.base(L.S.transform(X,s))
        idx=np.empty(0,int);meta=dict(lane=[],counts=[0]*5,visited=0)
        A=np.empty((len(H),0))
    lane=np.array(meta['lane'],int)
    flags=mode!='gate';expert=mode in ('switch','router')
    live=H[:,10:]>=threshold
    inputs=[H]
    if flags:inputs.append(live)
    if expert:inputs.append(H*np.tile(live,(1,3)))
    inputs.append(A*live[:,lane])
    reg=ridge(np.column_stack(inputs),Y,w,alpha)
    return dict(k=k,s=s,idx=idx,reg=reg,meta=meta,expert=expert,flags=flags,lanes=lane)
def local_decisions(H):
    return H[:,10:15]>=int(q(threshold))
def teststarts(fold=0):
    d=read('har')
    if fold:return None
    s=d['group'][d['test']]
    return np.r_[True,s[1:]!=s[:-1]]
class Meter(Sim):
    def __init__(self,n,sample,seed,starts):
        super().__init__(n,sample,seed)
        self.tag='';self.sigs=[];self.controls=[]
        self.starts=starts;self.muxes=[];self.zonemap=[]
    def op(self,k,x,b=None):
        return super().op(self.tag+k,x,b)
    def drive(self,mask,words):
        prev=np.roll(mask,1);prev[0]=False
        if self.starts is not None:prev[self.starts]=False
        up=int((mask&~prev).sum());down=int((~mask&prev).sum())
        self.controls.append(dict(share=float(mask.mean()),rise=up/len(mask),fall=down/len(mask),words=int(words)))
    def select(self,mask,A,bypass=None):
        # Held output of an idle branch is isolated by a six-word selector.
        if self.sample:
            held=A[np.maximum.accumulate(np.where(mask,np.arange(len(mask)),0))]
            held[~np.logical_or.accumulate(mask)]=0
            B=np.zeros_like(A) if bypass is None else bypass
            if len(mask)<256:raise ValueError('Need 256 windows for power sampling. For online predictions keep sample=False.')
            start=int(self.rng.integers(0,len(mask)-255))
            ix=slice(start,start+256)
            # The simulated selector emits its FIRST input when enabled.
            assert np.array_equal(np.where(mask[:,None],held,B),np.where(mask[:,None],A,B))
            self.muxes.extend([ [x.tolist(),y.tolist(),mask[ix].astype(int).tolist()] for x,y in zip(held[ix].T,B[ix].T)])
        self.count['select.mux']+=A.shape[1]
        self.width['select.mux']+=A.shape[1]
        return np.where(mask[:,None],A,0 if bypass is None else bypass)
    def export(self):
        d=dict(ops=dict(self.count),instances=dict(self.width),controls=self.controls,overflow=self.overflow,contacts=self.selected)
        if self.sample:
            d['samples']={kind:[v for _,v in pool] for kind,pool in self.top.items()}
            if self.muxes:d['samples']['select.mux']=self.muxes
        return d
def predict12(k,m,T,starts=None,sample=False,seed=5020):
    N=len(T);r=Meter(N,sample,seed,starts);Z=q(L.S.transform(T,m['s']));H=r.base(Z)
    ids=m['idx'];mask=np.ones((N,5),bool)
    counts=np.zeros(N,int);regions=np.zeros(N,int);bonus=np.zeros(N,int)
    if k in spec:
        W,C=m['reg'];flags=m['flags'];expert=m['expert'];off=15+5*flags+15*expert
        y=r.dense(H,(W[:15],C));mask=local_decisions(H)
        if 'abs' in m:
            off0,w0=m['abs'];a0=r.checked(q(off0))
            r.tag='split.';r.op('offset',H[:,:5],a0);r.tag=''
            x0=r.absolute(r.checked(H[:,:5]-a0))
            y=r.add(y,r.dense(x0,(w0,np.zeros(6))))
        for j in range(5):
            loc=np.flatnonzero(m['lanes']==j)
            if not len(loc) and not flags:
                mask[:,j]=False;continue
            r.tag='detect.';r.op('compare',H[:,10+j],int(q(threshold)));r.tag=''
            active=mask[:,j];ix=np.flatnonzero(active)
            if not len(ix) and sample:raise ValueError('Power replay requires at least one active observation per installed group')
            M=sum(r.width.values());a=[];co=[];prev=dict(r.width)
            if expert:
                jj=np.array([j,j+5,j+10]);a.append(H[ix][:,jj]);co.append(W[20+jj])
                bonus[ix]+=3
            if len(loc):
                a.append(r.bank(Z[ix],ids[loc]));co.append(W[off+loc])
                counts[ix]+=len(loc);regions[ix]+=1
            sc=np.zeros((N,6),np.int64)
            if a:sc[ix]=r.dense(np.column_stack(a),(np.vstack(co),np.zeros(6)))
            if flags:
                shift=r.checked(q(W[15+j]))
                r.tag='flag.';r.op('offset',sc[ix],-shift);r.tag=''
                sc[ix]=r.checked(sc[ix]+shift)
            r.drive(active,sum(r.width.values())-M)
            r.zonemap.append({k:v-prev.get(k,0) for k,v in r.width.items() if v!=prev.get(k,0)})
            val=r.select(active,sc)
            r.tag='join.';y=r.add(y,val);r.tag=''
    elif k in ('single','all'):
        a=r.bank(Z,ids) if len(ids) else np.empty((N,0))
        y=r.dense(np.column_stack((H,a)),m['reg']);counts[:]=len(ids)
        regions[:]=5 if k=='all' else sum(int(z>0) for z in m['meta']['counts'])
    else:
        y=r.dense(H,m['base']);r.tag='detect.';active=r.uncertain(y,.45);r.tag=''
        ix=np.flatnonzero(active);mask[:]=active[:,None]
        counts[ix]=len(ids);regions[ix]=5 if k=='allgate' else sum(int(z>0) for z in m['meta']['counts'])
        M=sum(r.width.values());sc=np.zeros_like(y)
        a=r.bank(Z[ix],ids) if len(ids) else np.empty((len(ix),0))
        sc[ix]=r.dense(np.column_stack([H[ix],a]),m['reg'])
        r.drive(active,sum(r.width.values())-M)
        y=r.select(active,sc,y)
    rec=r.export();rec['zonemap']=r.zonemap
    rec.update(installed=len(ids),probes=m['meta']['visited'],avg=float(counts.mean()),p90=int(np.quantile(counts,.9)),
               idle=float((counts==0).mean()),zones=float(regions.mean()),bonus=float(bonus.mean()),
               wakes=sum(v['rise'] for v in r.controls),anygate=float(mask.any(1).mean()),mult=sum(v for name,v in r.count.items() if name in ('weight','mul')))
    assert abs(rec['contacts']-rec['avg'])<1e-8 and not rec['overflow']
    return y.argmax(1),rec,counts,mask,H,y

