"""18-bit inference, bit-exact arithmetic and workload traces. Input is the standardized bus."""
from core import *
import slices as old
from collections import defaultdict
U=1024;LIMIT=1<<17
def q(x):return np.floor(np.array(x,dtype=float)*U+.5).astype(np.int64)
class Sim:
    def __init__(self,n,sample,seed):
        self.total=n;self.sample=sample;self.overflow=0;self.rng=np.random.default_rng(seed)
        self.count=defaultdict(float);self.vectors=defaultdict(list);self.top=defaultdict(list)
        self.seq={};self.selected=0;self.width=defaultdict(int)
    def checked(self,x):
        if x.size and (x.min()< -LIMIT or x.max()>=LIMIT):
            self.overflow+=int(np.count_nonzero((x<-LIMIT)|(x>=LIMIT)))
            return ((x+LIMIT)%(2*LIMIT))-LIMIT
        return x
    def op(self,k,x,b=None):
        if not x.size:return
        self.count[k]+=x.size/self.total
        self.width[k]+=x.size//len(x)
        if not self.sample:return
        # Exponential priorities give probability proportional to active-window count.
        # An instance with fewer than 256 active rows is sampled with replacement.
        n=len(x);m=x.size//n;L=48 if k=='weight' else 20
        a=x.reshape(n,m)
        if b is not None:b=np.broadcast_to(b,x.shape).reshape(n,m)
        if n not in self.seq:self.seq[n]=self.rng.choice(n,256,replace=n<256)
        seq=self.seq[n];rank=self.rng.exponential(size=m)/n
        pool=self.top[k];lim=pool[-1][0] if len(pool)==L else np.inf
        ix=np.flatnonzero(rank<lim)
        if len(ix)>L:ix=ix[np.argsort(rank[ix])[:L]]
        for j in ix:
            if len(pool)==L and rank[j]>=pool[-1][0]:continue
            vec=[a[seq,j].tolist()]
            if b is not None:vec.append(b[seq,j].tolist())
            pool.append((rank[j],vec));pool.sort(key=lambda v:v[0])
            if len(pool)>L:pool.pop()
    def add(self,x,y):
        self.op('add',x,y);return self.checked(x+y)
    def sub(self,x,y):
        self.op('sub',x,y);return self.checked(x-y)
    def absolute(self,x):
        self.op('abs',x);return self.checked(abs(x))
    def avg(self,x,shift=0):
        # Conservative range bound after the right shift, before the reciprocal multiply.
        m=x.shape[-1];A=x>>shift
        vs=self.checked(np.cumsum(A,axis=-1))
        self.op('add',vs[...,:-1],A[...,1:])
        a=vs[...,-1];b=q((1<<shift)/m)
        self.op('weight',a,b)
        return self.checked((a*b+U//2)//U)
    def product(self,x,y):
        self.op('mul',x,y)
        return self.checked((x*y+U//2)//U)
    def extreme(self,z,k):
        f=np.maximum if k=='max' else np.minimum
        v=f.accumulate(z,axis=-1)
        self.op(k,v[...,:-1],z[...,1:]);return v[...,-1]
    def base(self,z,full=False):
        d=self.sub(z[:,:,1:],z[:,:,:-1])
        h=[self.avg(z),self.avg(self.absolute(z)),self.avg(self.absolute(d),1)]
        if full:
            dd=self.sub(d[:,:,1:],d[:,:,:-1])
            h.extend([self.extreme(z,'max'),self.extreme(z,'min'),self.avg(self.absolute(dd),2)])
        return np.column_stack(h)
    def bank(self,z,idx):
        self.selected+=len(idx)*len(z)/self.total
        # Group same-lag operations. No feature of an inactive window is generated.
        by=defaultdict(list)
        for j,v in enumerate(idx):
            k,a,b,l=old.bank[v];by[k,l].append((j,a,b))
        out=np.empty((len(z),len(idx)),np.int64)
        for (k,l),items in by.items():
            col,a,b=np.array(items).T
            x=z[:,a,:]
            if k=='lag':
                diff=self.sub(x[:,:,:20-l],z[:,b,l:]);h=self.avg(self.absolute(diff),1)
            elif k=='product':h=self.avg(self.product(x,z[:,b,:]),3)
            elif k=='curv':
                # First differences are already generated for the shared base.
                d=x[:,:,1:]-x[:,:,:-1]
                h=self.avg(self.absolute(self.sub(d[:,:,1:],d[:,:,:-1])),2)
            else:h=self.extreme(x,k)
            out[:,col]=h
        return out
    def expand(self,x,qs):
        features=[x]
        for t in qs:
            b=self.checked(q(t));self.op('offset',x,b)
            d=self.checked(x-b);self.op('relu',d);features.append(np.maximum(0,d))
        return np.column_stack(features)
    def dense(self,F,reg):
        W=self.checked(q(reg[0]));bias=self.checked(q(reg[1]))
        sc=np.broadcast_to(bias,(len(F),6))
        for i in range(0,len(W),24):
            w=W[i:i+24];f=F[:,i:i+24,None]
            self.op('weight',np.broadcast_to(f,(len(f),len(w),6)),w)
            p=self.checked((f*w+U//2)//U)
            s=self.checked(np.cumsum(p,axis=1)+sc[:,None,:])
            self.op('add',np.concatenate([sc[:,None,:],s[:,:-1,:]],axis=1),p)
            sc=s[:,-1,:]
        return sc
    def uncertain(self,score,gate):
        a=score[:,0];b=score[:,1]
        self.op('max',a,b);self.op('min',a,b)
        hi=np.maximum(a,b);lo=np.minimum(a,b)
        for j in range(2,6):
            v=score[:,j];self.op('max',hi,v);self.op('min',hi,v)
            mid=np.minimum(hi,v);hi=np.maximum(hi,v);self.op('max',lo,mid)
            lo=np.maximum(lo,mid)
        diff=self.sub(hi,lo);cut=int(q(gate));self.op('compare',diff,cut)
        return diff<cut
def evaluate(k,m,T,sample=False,seed=51029):
    from study10 import gate
    n=len(T);r=Sim(n,sample,seed)
    Z=q(old.transform(T,m['s']));H=r.base(Z,k=='v8')
    frac=1.
    if k=='base' or (m.get('k')=='v11' and len(m['idx'])==0):
        y=r.dense(H,m['reg']);frac=0.
    elif k=='v8':
        y=r.dense(r.expand(H,m['q']),m['reg']);r.selected=15.
    elif k=='v9joint':
        features=[r.expand(H,m['q'])]
        for stage in m['layers']:
            j,qr,b=stage[0]
            features.append(r.expand(r.bank(Z,j),qr))
        y=r.dense(np.column_stack(features),m['joint'])
    elif k=='v9early':
        y=r.dense(r.expand(H,m['q']),m['reg']);alive=np.arange(n)
        for stage in m['layers']:
            if len(alive):alive=alive[r.uncertain(y[alive],.50)]
            if not len(alive):break
            p=y[alive]
            a=r.add(r.add(p[:,0],p[:,1]),p[:,2]);r.op('compare',a,U//2)
            for j,(idx,knots,b) in enumerate(stage):
                group=alive[(a>=U//2)==j]
                if not len(group):continue
                z=r.expand(r.bank(Z[group],idx),knots)
                y[group]=r.add(y[group],r.dense(z,b))
        frac=len(alive)/n
    else:
        if k in ('fast_all','single') or gate(k) is None:
            G=r.bank(Z,m['idx']);y=r.dense(np.column_stack([H,G]),m['reg'])
        else:
            y=r.dense(H,m['base'])
            live=np.flatnonzero(r.uncertain(y,gate(k)));frac=len(live)/n
            if len(live):
                G=r.bank(Z[live],m['idx'])
                y[live]=r.dense(np.column_stack([H[live],G]),m['reg'])
    raw=dict(ops=dict(r.count),contacts=r.selected,fraction=frac,overflow=r.overflow)
    if sample:
        raw['instances']=dict(r.width)
        raw['samples']={kind:[v for _,v in pool] for kind,pool in r.top.items()}
    return y.argmax(1),raw
