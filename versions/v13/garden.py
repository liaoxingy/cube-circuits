"""V10. A channel-local competitive contact graph. Only the six residuals are broadcast.
A node stores its own centered response, a use statistic, an EMA of usefulness,
and its six readout updates. No candidate outside the frontier is evaluated."""
import slices as old
from core import *
keys=old.bank
idof={v:i for i,v in enumerate(keys)}
def local(i,neighbor=None):
    # A delay-line buffer shifts one sample at a time. Cross contacts stay within
    # an adjacent pair of rows. Mutation always starts at an already visited port.
    L=lambda t:idof['lag',i,i,t]
    cur=idof['curv',i,i,0];hi=idof['max',i,i,0];lo=idof['min',i,i,0]
    prod=idof['product',i,i,0]
    d={L(t):[L(t+1)] if t<9 else [] for t in range(2,10)}
    d[L(2)]+=[cur];d[cur]=[hi,lo];d[hi]=[prod];d[lo]=[prod];d[prod]=[]
    if i<4 or neighbor is not None:
        b=i+1 if neighbor is None else neighbor
        f=lambda t:idof['lag',i,b,t] if t else idof['lag',min(i,b),max(i,b),0]
        rev=lambda t:idof['lag',b,i,t]
        pair=idof['product',min(i,b),max(i,b),0]
        d[f(0)]=[f(1),rev(1),pair];d[pair]=[cur]
        for t in (1,2,3):
            d[f(t)]=[f(t+1)] if t<3 else []
            d[rev(t)]=[rev(t+1)] if t<3 else []
        return [L(2),f(0)],d
    return [L(2),cur],d
schema=[local(i) for i in range(5)]
def spatial(seed,mode):
    # Acceleration and angular velocity occupy two columns, xyz are the rows.
    # Physical edge set: ax-ay, ay-az, ax-gx, ay-gy, gx-gy.
    pos=np.arange(5) if not mode.startswith('scramble') else np.random.default_rng(seed+8421).permutation(5)
    return [local(int(pos[i]),int(pos[j])) for i,j in enumerate([1,4,1,0,3])],pos
# Cost is local to the new operation, known from delay and multiplier requirements.
penalty=1+.002*old.unit[:,0]+.026*old.unit[:,1]
def grow(Z,H,Y,w,seed,cap=5,rounds=6,policy='live',trace=False):
    graph=schema;cost=penalty.copy();pos=np.arange(5)
    if policy in ('fold','scramble','foldwide','scramblewide','foldrand'):
        graph,pos=spatial(seed,policy)
        for _,adj in graph:
            for j in adj:
                kind,i,b,lag=keys[j]
                if i!=b:cost[j]=1+.002*(20-lag)*(1+lag)+.026*old.unit[j,1]
    # Fitting the base head provides the initial six-way error. Only a prefix
    # (a balanced training subset) is probed during structural adaptation.
    base_head=ridge(H,Y,w)
    n=min(len(Y),192);F=Z[:n];w=w[:n];a=w/w.sum()
    R0=Y[:n]-forward(H[:n],base_head);R=R0
    colonies=[list(start) for start,d in graph];seen=[set(x) for x in colonies]
    parents={j:None for v in colonies for j in v};birth={j:0 for j in parents}
    # Per-column memories share matrix storage strictly for CPU vectorization.
    responses={};mem={};theta={};log=[];splits=deaths=0
    rng=np.random.default_rng(seed+77)
    for t in range(rounds+1):
        flat=[j for col in colonies for j in col]
        add=[j for j in flat if j not in responses]
        if add:
            h=old.make(F,add);u=(h-a@h)
            den=np.sqrt(a@(u*u));z=u/np.maximum(den,1e-7)
            for j,row in zip(add,z.T):responses[j]=row
        B=np.column_stack([responses[j] for j in flat])
        active=a@(np.abs(B)>.5)
        # Only the node response and broadcast residual are used for this correlation.
        if policy=='solo':
            g=B.T@(a[:,None]*R)
            for ix,j in enumerate(flat):
                prior=theta.get(j,0.)
                local_effect=g[ix]+prior
                theta[j]=prior+.35*g[ix]
                value=float(local_effect@local_effect)*(.5+active[ix])/penalty[j]
                mem[j]=.48*mem.get(j,value)+.52*value
        else:
            # Fit at most cap+2 local signals against the broadcast error, adding
            # this lane's previous contribution back to avoid penalizing itself.
            ix=0
            for lane in colonies:
                end=ix+len(lane);block=B[:,ix:end]
                M=(block*a[:,None]).T
                gram=M@block
                gram.flat[::len(lane)+1]+=.06
                oldtheta=np.array([theta.get(j,np.zeros(6)) for j in lane])
                inv=np.linalg.inv(gram)
                beta=inv@(M@(R+.24*block@oldtheta))
                value=np.sum(beta**2,axis=1)/np.diag(inv)*(.5+active[ix:end])/cost[lane]
                for j,row,v in zip(lane,beta,value):
                    theta[j]=row
                    mem[j]=.28*mem.get(j,v)+.72*v
                ix=end
        dead=[];buds=[];nextcols=[];survive=[]
        for lane,live in enumerate(colonies):
            # Only siblings in one local register file can evict one another.
            pool=[(rng.random() if policy in ('random','foldrand') else mem[j],j) for j in live]
            pool.sort(reverse=True)
            keep=[j for v,j in pool[:cap] if v>=.035*pool[0][0] or j==pool[0][1]]
            dead.extend(j for j in live if j not in keep)
            # At most two parents split per lane and one daughter per split.
            # A parent with high utility and an unused neighboring site acts first.
            new=[]
            if t<rounds:
                for j in keep:
                    candidates=[i for i in graph[lane][1][j] if i not in seen[lane]]
                    if not candidates:continue
                    child=candidates[0]
                    seen[lane].add(child);parents[child]=j;birth[child]=t+1
                    buds.append([j,child]);new.append(child)
                    if len(new)>=2:break
            survive.append(list(keep));nextcols.append(keep+new)
        splits+=len(buds);deaths+=len(dead)
        retained=[j for col in survive for j in col]
        # Scale by the fixed total slot budget, not the ranking of remote nodes.
        resp=np.column_stack([responses[j] for j in retained])
        R=R0-resp@np.stack([theta[j] for j in retained])*.24
        if trace:
            log.append(dict(t=t,colonies=survive,eliminated=dead,buds=buds,credit={str(j):mem[j] for j in flat},
                activity={str(j):float(v) for j,v in zip(flat,active)},err=float(np.mean(R**2))))
        colonies=nextcols
        if not buds:break
    idx=np.array(sorted(retained,key=lambda j:(birth[j],j)),int)
    assert len(set(idx))==len(idx)<=cap*5 and len(idx)==10+splits-deaths
    return idx,base_head,dict(visited=sum(map(len,seen)),buds=splits,deaths=deaths,steps=t+1,log=log,
        placement=pos.tolist(),group=[birth[j] for j in idx],lane=[next(i for i,lane in enumerate(survive) if j in lane) for j in idx])
def fixed(scap):
    # Fixed schedules for equal-budget or cheaper controls; never see training labels.
    out=[]
    for i in range(5):
        out.extend(idof['lag',i,i,t] for t in range(2,2+scap))
    return np.array(out,dtype=int)
def build(X,Y,w,seed,kind='v10',cap=5,trace=False):
    s=standard(X);Z=old.transform(X,s);H=old.base(Z)
    if kind in ('v10','random','hinge','early','plain','solo','fold','foldwide','scramble','scramblewide','foldrand'):
        idx,base_head,meta=grow(Z,H,Y,w,seed,cap,6,kind,trace)
    else:
        idx=fixed(cap)
        if kind=='all':idx=np.arange(len(keys))
        base_head=None
        meta=dict(visited=len(idx),buds=0,deaths=0,steps=0,log=[],group=[0]*len(idx),lane=[keys[j][1] for j in idx])
    G=old.make(Z,idx);q=[]
    if kind in ('hinge','fixed_hinge'):q=[np.median(H,axis=0)]
    U=old.lift(H,q)
    B=np.column_stack([U,G]);reg=ridge(B,Y,w)
    return dict(k=kind,s=s,idx=idx,reg=reg,base=base_head,meta=meta,q=q)
def apply(m,X,margin=None):
    Z=old.transform(X,m['s']);H=old.base(Z);f=old.lift(H,m['q'])
    if margin is None:
        F=np.column_stack([f,old.make(Z,m['idx'])])
        y=forward(F,m['reg'])
        return y.argmax(1),1.
    p=forward(H,m['base']);s=np.partition(p,-2,axis=1)
    active=np.flatnonzero(s[:,-1]-s[:,-2]<margin)
    if len(active):
        G=old.make(Z[active],m['idx'])
        p[active]=forward(np.column_stack([f[active],G]),m['reg'])
    return p.argmax(1),len(active)/len(X)

