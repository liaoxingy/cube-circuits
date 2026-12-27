"""Model-specific integer replay and operation sampling. Standardized input bus to class logits.
Run from repository root. The JS step replays samples through 18-bit SKY130 gate graphs.
"""
from subjects import *
from collections import Counter
U=1024;H=1<<17
def q(x):return np.floor(np.array(x,dtype=np.float64)*U+.5).astype('int64')
def wrap(x):return ((x+H)%(2*H))-H
def mul(x,w):return wrap((x*w+U//2)//U)
class Probe:
    def __init__(self,seed,N):
        self.rng=np.random.default_rng(56781+seed)
        self.idx=self.rng.choice(N,256,replace=False);self.ops=Counter()
        self.bag={};self.overflow=0
    def check(self,v):
        if np.max(v)>=H or np.min(v)<-H:
            self.overflow+=np.count_nonzero((v>=H)|(v< -H))
            return wrap(v)
        return v
    def op(self,kind,a,b=None,sel=None):
        a=a.reshape(len(a),-1)
        if b is not None:b=np.broadcast_to(b,a.shape)
        if sel is not None:sel=sel.reshape(a.shape)
        # Stream a simple uniform reservoir of operator instances. Each instance has
        # the same 256 held-out input windows, sampled without labels.
        pool=self.bag.setdefault(kind,[])
        tot=self.ops[kind];limit=48 if kind=='weight' else 20
        for j in range(a.shape[1]):
            pos=tot+j if tot+j<limit else self.rng.integers(tot+j+1)
            if pos>=limit:continue
            vec=[a[self.idx,j].tolist()]
            if b is not None:vec.append(b[self.idx,j].tolist())
            if sel is not None:vec.append(sel[self.idx,j].astype(int).tolist())
            if pos==len(pool):pool.append(vec)
            else:pool[pos]=vec
        self.ops[kind]+=a.shape[1]
    def sums(self,Z,shift=0):
        Z=Z>>shift
        A=Z[:,:,0]
        for i in range(1,Z.shape[2]):
            t=Z[:,:,i];self.op('add',A,t);A=self.check(A+t)
        c=q((1<<shift)/Z.shape[2]);self.op('weight',A,c)
        return mul(A,c)
    def bank(self,X,P,small):
        Z=X[:,P]
        res=[self.sums(Z)]
        self.op('abs',Z);res.append(self.sums(np.abs(Z)))
        for k in (() if small else ('max','min')):
            A=Z[:,:,0]
            for i in range(1,Z.shape[2]):
                b=Z[:,:,i];self.op(k,A,b)
                A=(np.maximum if k=='max' else np.minimum)(A,b)
            res.append(A)
        for j in range(1 if small else 2):
            self.op('sub',Z[:,:,1:],Z[:,:,:-1].reshape(len(Z),-1));Z=self.check(np.diff(Z,axis=2))
            self.op('abs',Z);res.append(self.sums(np.abs(Z),j+1))
        return np.hstack(res)
    def norm(self,A,s):
        b=q(s[0]);w=q(1/s[1])
        self.op('offset',A,b);A=self.check(A-b)
        self.op('weight',A,w);A=mul(A,self.check(w))
        self.op('min',A,6*U);A=np.minimum(6*U,A)
        self.op('max',A,-6*U);return np.maximum(-6*U,A)
    def dense(self,A,w,b):
        w=self.check(q(w));B=np.broadcast_to(self.check(q(b)),(len(A),len(b)))
        for j in range(len(w)):
            a=np.broadcast_to(A[:,j,None],B.shape)
            self.op('weight',a,w[j]);t=self.check((a*w[j]+U//2)//U)
            self.op('add',B,t);B=self.check(B+t)
        return B
    def trees(self,model,A,original):
        trees=[json.loads(t) for t in model.get_booster().get_dump(dump_format='json')]
        s=np.zeros((len(A),6),dtype=np.int64);sf=np.zeros_like(s,dtype='f')
        self.path=0
        def visit(t):
            if 'leaf' in t:
                return np.full(len(A),int(q(t['leaf']))),np.full(len(A),t['leaf'],dtype='f'),np.zeros(len(A),int)
            i=int(t['split'][1:]);a=A[:,i];lim=self.check(q(t['split_condition']))
            self.op('compare',a,lim);f=a<lim;ff=original[:,i]<np.float32(t['split_condition'])
            sub={c['nodeid']:visit(c) for c in t['children']}
            y,yf,yd=sub[t['yes']];n,nf,nd=sub[t['no']]
            self.op('mux',y,n[:,None],f)
            return np.where(f,y,n),np.where(ff,yf,nf),1+np.where(f,yd,nd)
        for j,tree in enumerate(trees):
            v,vf,depth=visit(tree);c=j%6
            self.op('add',s[:,c],v[:,None]);s[:,c]=self.check(s[:,c]+v);sf[:,c]+=vf
            self.path+=float(depth.mean())
        assert np.all(model.predict(original)==sf.argmax(1))
        return s
def evaluate(k,seed,n=128):
    a=read('har',100);X,y,T=a['X'],a['y'],a['test']
    i=order(a,seed)[:n];fit,use=get(k);m=fit(X[i],y[i],k,a['shape'],seed)
    gold=use(m,X[T]);r=Probe(seed,len(T))
    z=scale(X[T],m[1]);A=q(z);P=m[2]
    if k=='cube':
        r.op('square',A)
        Z=A[:,P];F=[A,mul(A,A)]
        for left,right in [(Z[:,:,:-1],Z[:,:,1:]),(Z[:,:-1],Z[:,1:])]:
            r.op('mul',left,right.reshape(len(T),-1));F.append(mul(left,right).reshape(len(T),-1))
        B=r.dense(np.hstack(F),*m[3])
    else:
        if k not in ('mlp','xgb'):
            A=r.bank(A,P,k in eco);z=bank(z,k,P)
            if k in ('local','local_linear','eco'):
                ff=[A]
                for v in m[3]:
                    b=r.check(q(v));r.op('offset',A,b);t=r.check(A-b);r.op('relu',t);ff.append(np.maximum(0,t))
                B=r.dense(np.hstack(ff),*m[4])
            elif k=='tiny':mod=m[4]
            else:
                A=r.norm(A,m[4][1]);z=scale(z,m[4][1]);mod=m[4][3]
        else:mod=m[3]
        if k in ('mlp','local_mlp','tiny','eco_mlp'):
            norm,net=mod
            A=r.norm(A,norm)
            for j,(w,b) in enumerate(zip(net.coefs_,net.intercepts_)):
                A=r.dense(A,w,b)
                if not j:r.op('relu',A);A=np.maximum(0,A)
            B=A
        if k in ('xgb','local_xgb','eco_xgb'):B=r.trees(mod,A,z)
    labels=B.argmax(1)
    return dict(method=k,n=n,seed=seed,fp=score(y[T],gold),fixed=score(y[T],labels),changes=int(np.sum(gold!=labels)),
                overflow=int(r.overflow),ops=dict(r.ops),path=getattr(r,'path',0),samples=r.bag)
if __name__=='__main__':
    Path('tmp').mkdir(exist_ok=True)
    budget=next((k for k in ('75','80') if k in sys.argv),'')
    plan={k:128 for k in ['local','local_linear','cube','mlp','xgb','local_mlp','local_xgb','tiny']+eco}
    if budget:
        import summary
        _,gg=summary.curve()
        plan={i['method']:i['min_n'] for i in gg if i['task']=='har' and i['d']==100 and i['goal']==int(budget) and i['min_n'] and i['method'] in plan}
    with open('tmp/energy'+budget+'.jsonl','w') as f:
        for seed in seeds:
            for k,n in plan.items():
                record=evaluate(k,seed,n)
                print(seed,k,*[round(record[t],4) for t in ('fp','fixed','overflow')],flush=True)
                assert not record['overflow'],record['overflow']
                f.write(json.dumps(record,separators=(',',':'))+'\n');f.flush()
