"""Separate coefficient inequality, spatial interaction, and reliability weights."""
from core import *
N=384;T=1536;D=100
pairs=np.stack(np.triu_indices(D,1),1)
a,b=pairs.T
p=np.arange(100)
def lengths(loc):
    u,v=loc[a],loc[b]
    return abs(u//10-v//10)+abs(u%10-v%10)
dist=lengths(p)
def contact(X,I):
    return X[:,a[I]]*X[:,b[I]]
def choose(X,F,y,w,cost,valid=None,stages=3,guard=0.):
    chosen=[];history=[]
    if valid is None:valid=np.ones(len(cost),bool)
    for depth in range(stages):
        G=np.column_stack([X,F[:,chosen]]) if chosen else X
        r=y-forward(G,ridge(G,y,w))
        raw=gains(F,r,w)
        raw[~valid]=-np.inf;raw[chosen]=-np.inf
        s=raw/cost
        if guard:s[raw<guard*np.max(raw)]=-np.inf
        s[~valid]=-np.inf;s[chosen]=-np.inf
        k=12//stages
        chosen+=np.argsort(-s,kind='stable')[:k].tolist()
    return np.array(chosen)
def run(reps=12,start=0):
    out=[]
    for rep in range(start,start+reps):
        rng=np.random.default_rng(9081+rep)
        X=rng.normal(size=(N+T,D));x=X[:N]
        loc=rng.permutation(100);pd=lengths(loc)
        # The same twelve disjoint input pairs across both coefficient settings.
        support={}
        for key,allowed in [('near',dist==1),('far',dist>=8)]:
            used=set();edges=[]
            for j in rng.permutation(np.flatnonzero(allowed)):
                if a[j] not in used and b[j] not in used:
                    used.update((a[j],b[j]));edges.append(j)
                    if len(edges)==12:break
            assert len(edges)==12
            support[key]=edges
        F=contact(x,np.arange(len(a))).copy(order='C')
        sig=np.full(N,.1);sig[rng.permutation(N)[:N//4]]=1.
        noise=rng.normal(size=N)*sig
        sign=rng.choice([-1.,1.],12);single=rng.permutation(D)[:12]
        rand=rng.choice(np.flatnonzero(dist==1),12,replace=False)
        for family in ['linear','near','far']:
            truth=support.get(family,[])
            factors=X[:,single] if family=='linear' else contact(X,truth)
            for strength in (1,10):
                coeff=sign.copy();coeff[0]*=strength;coeff/=np.linalg.norm(coeff)
                target=factors@coeff;y=(target[:N]+noise)[:,None];test=target[N:]
                for scheme in ['equal','precision']:
                    w=np.ones(N) if scheme=='equal' else normw(1/sig**2)
                    for kind in ['linear','v8','v8perm','fixed12','local12','blind','cost','costperm','once','oracle','greedy','guard','guardperm']:
                        if kind=='oracle' and not truth:continue
                        t=tick();d=pd if kind in ('v8perm','costperm','guardperm') else dist
                        if kind=='linear':idx=np.array([],int)
                        elif kind in ('v8','v8perm'):idx=np.flatnonzero(d==1)
                        elif kind=='fixed12':idx=rand
                        elif kind=='oracle':idx=np.array(truth)
                        elif kind=='local12':idx=choose(x,F,y,w,np.ones(len(a)),d==1)
                        elif kind=='blind':idx=choose(x,F,y,w,np.ones(len(a)))
                        elif kind=='greedy':idx=choose(x,F,y,w,np.ones(len(a)),stages=12)
                        elif kind in ('guard','guardperm'):idx=choose(x,F,y,w,.65+.35*d,stages=12,guard=.85)
                        else:idx=choose(x,F,y,w,.65+.35*d,stages=1 if kind=='once' else 3)
                        B=np.column_stack([X,X**2]) if kind in ('v8','v8perm') else X
                        feat=np.column_stack((B,contact(X,idx)))
                        reg=ridge(feat[:N],y,w)
                        yh=forward(feat[N:],reg)[:,0]
                        out.append(dict(rep=rep,family=family,strength=strength,scheme=scheme,model=kind,
                           rmse=np.sqrt(np.mean((yh-test)**2)),edges=len(idx),length=int(d[idx].sum()),
                           recall=len(set(idx)&set(truth))/12 if truth else '',
                           leader=int(truth[0] in idx) if truth else '',extra_square=int(kind in ('v8','v8perm'))*100))
        print('rep',rep,flush=True)
    save('weights_new' if start else 'weights',out)
if __name__=='__main__':run(start=1200 if 'fresh' in sys.argv else 0)
