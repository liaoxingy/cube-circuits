"""V9 window classifier. No labels are ever passed to predict. Every acquired
contact is a pool of local time-domain operations. Each scan precedes a new layer."""
from real import *
# (kind, row i, row j, lag). Distances are grid steps, not chip wire lengths.
bank=[('lag',i,i,l) for i in range(5) for l in range(2,10)]
bank.extend(('lag',i,j,l) for i in range(5) for j in range(5) for l in range(4) if i!=j and (l>0 or i<j))
bank.extend((k,i,i,0) for k in ['min','max','curv'] for i in range(5))
bank.extend(('product',i,j,0) for i in range(5) for j in range(i,5))
def units(item):
    k,i,j,l=item
    if k=='lag':return ((20-l)*(abs(i-j)+l),0,3*(20-l)-1)
    if k=='product':return (20*abs(i-j),20,19)
    if k=='curv':return (37,0,72)
    return (19,0,19)
unit=np.array([units(b) for b in bank],float)
# Each contact becomes a block of 4 hinge features for 6 outputs.
cost=.35*(1+unit[:,0])/20+.45*(24+unit[:,1])/24+.20*(unit[:,2]+3)/60
def make(Z,idx):
    H=[]
    for j in idx:
        k,a,b,l=bank[j]
        x=Z[:,a,:]
        if k=='lag':v=np.abs(x[:,:20-l]-Z[:,b,l:]).mean(1)
        elif k=='curv':v=np.abs(np.diff(x,n=2,axis=1)).mean(1)
        elif k=='product':v=(x*Z[:,b,:]).mean(1)
        elif k=='min':v=x.min(1)
        else:v=x.max(1)
        H.append(v)
    return np.column_stack(H)
def base(Z,full=False):
    v=[Z.mean(2),np.abs(Z).mean(2),np.abs(np.diff(Z,axis=2)).mean(2)]
    if full:v.extend([Z.max(2),Z.min(2),np.abs(np.diff(Z,n=2,axis=2)).mean(2)])
    return np.column_stack(v)
def knots(h):return np.quantile(h,[.25,.5,.75],axis=0)
def lift(h,q):return np.column_stack([h]+[np.maximum(h-c,0.) for c in q])
def transform(X,s):return normalize(scale(X,s)).reshape(-1,5,20)
def routes(p,is_dynamic):
    return (p[:,:3].sum(1)>=.5).astype(int) if is_dynamic else np.zeros(len(p),int)
def feedback(Z,p,prototypes):
    # Always mix with the ORIGINAL signal. There is no cross-window state.
    return .75*Z+.25*(np.clip(p,0.,1.)@prototypes).reshape(Z.shape)
def blocks(k):return k in ('dynamic','combo','early')
def choose4(g,available,mode,rng,q=4):
    z=g.copy();z[~available]=-np.inf
    if mode=='random':return rng.choice(np.flatnonzero(available),q,replace=False)
    if mode=='uncosted':return np.argsort(-z,kind='stable')[:q]
    # Keep the best candidates within 85% of the q-th highest gain, then trade for wire.
    limit=np.partition(z,-q)[-q]*.85
    z[z<limit]=-np.inf
    return np.argsort(-z/cost,kind='stable')[:q]
def fit(X,Y,w,k,seed,selection=None):
    policy=k if selection is None else selection
    s=standard(X);Z=transform(X,s)
    rng=np.random.default_rng(seed+19683)
    order=rng.permutation(20) if k in ('mixed','mixall') else np.arange(20)
    if k=='mixall':Z=Z[:,:,order]
    full=k.startswith('full')
    h=base(Z,full)
    if k in ['eco','full','full_linear','full_mlp','full_xgb','all_ridge']:
        if k=='all_ridge':h=np.column_stack((h,make(Z,range(len(bank)))))
        q=knots(h) if k in ('eco','full') else []
        return dict(k=k,s=s,q=q,clf=classifier(lift(h,q),Y,w,k,seed))
    q=knots(h);H=lift(h,q);reg=ridge(H,Y,w)
    p=forward(H,reg)
    model=dict(k=k,s=s,q=q,reg=reg,order=order,layers=[])
    if k in ('feedback','combo'):
        a=(Y*w[:,None]).T
        model['proto']=(a@Z.reshape(len(X),100))/a.sum(1,keepdims=True)
    available=np.ones(len(bank),bool)
    U=Z[:,:,order] if k=='mixed' else Z
    raw=make(U,range(len(bank)));kn=knots(raw)
    if policy=='once':
        gains0=gains(lift(raw,kn),Y-p,w).reshape(4,-1).sum(0)
        allsel=choose4(gains0,available,k,rng,12)
    track=[]
    for depth in range(3):
        if 'proto' in model:
            U=feedback(Z,p,model['proto']);raw=make(U,range(len(bank)));kn=knots(raw)
        gate=routes(p,blocks(k)); R=Y-p; stage=[];seen=[]
        for arm in range(2 if blocks(k) else 1):
            sub=np.flatnonzero(gate==arm)
            if not len(sub):raise ValueError('empty learned branch')
            g=gains(lift(raw[sub],kn),R[sub],w[sub]).reshape(4,-1).sum(0)
            idx=allsel[4*depth:4*depth+4] if policy=='once' else choose4(g,available,policy,rng)
            assert len(set(idx))==4 and available[idx].all()
            z=lift(raw[sub][:,idx],kn[:,idx]);b=ridge(z,R[sub],w[sub],penalty=.15)
            p[sub]+=forward(z,b)
            stage.append((idx,kn[:,idx],b));seen+=list(idx)
            if k=='joint':track.append(z)
        available[seen]=False
        model['layers'].append(stage)
    if k=='joint':
        model['joint']=ridge(np.column_stack([H]+track),Y,w)
    return model
def infer(m,X,trace=False,freeze=False,exit_fast=False):
    k=m['k'];Z=transform(X,m['s']);n=len(X)
    if k=='mixall':Z=Z[:,:,m['order']]
    h=base(Z,k.startswith('full'))
    if 'clf' in m:
        if k=='all_ridge':h=np.column_stack((h,make(Z,range(len(bank)))))
        y=m['clf'](lift(h,m['q']))
        v=(len(bank) if k=='all_ridge' else 0)
        mult={'eco':360,'full':720,'full_linear':180,'all_ridge':6*(15+len(bank))+int(unit[:,1].sum()),
               'full_mlp':30*64+64*6,'full_xgb':0}[k]
        return y,dict(contacts=v,link_units=0,products=mult,depth=0,switches=0,programs=v,exit_rate=0),[]
    H=lift(h,m['q']);p=forward(H,m['reg']) if k!='joint' else np.zeros((n,6))
    U=Z[:,:,m['order']] if k=='mixed' else Z
    active=np.ones(n,bool);used=np.zeros(3);info=[];accum=np.zeros(3);prev=np.zeros(n);changes=0
    track=[];programs=0
    for depth,stage in enumerate(m['layers']):
        if k=='early' or exit_fast:
            tmp=np.partition(p,-2,axis=1)
            active&=tmp[:,-1]-tmp[:,-2]<.50
        if 'proto' in m:U=feedback(Z,p,m['proto'])
        gate=prev if freeze and depth else routes(p,blocks(k));used[depth]=active.sum()
        if depth:changes+=np.sum((prev!=gate)&active)
        prev=gate
        desc=[]
        for arm,(idx,q,b) in enumerate(stage):
            programs+=len(idx)
            sub=np.flatnonzero((gate==arm)&active)
            if trace:desc.append(dict(arm=arm,contacts=idx.tolist(),n=len(sub)))
            if not len(sub):continue
            accum+=len(sub)*unit[idx].sum(0)
            z=lift(make(U[sub],idx),q)
            if k=='joint':track.append(z)
            else:p[sub]+=forward(z,b)
        if trace:info.append(dict(depth=depth+1,branches=desc))
    if k=='joint':p=forward(np.column_stack([H]+track),m['joint'])
    layers=used.sum()/n;accum/=n
    # Dot products plus true sample multiplications. Excludes shifts and constant means.
    mult=360+layers*96+accum[1]+(1800 if 'proto' in m else 0)
    return p.argmax(1),dict(contacts=4*layers,link_units=accum[0],products=mult,depth=layers,
           switches=changes/n,programs=programs,exit_rate=1.-used[-1]/n),info
methods=['eco','full','full_linear','full_mlp','full_xgb','all_ridge','once','random','uncosted','static',
         'joint','dynamic','early','feedback','combo','mixed','mixall']
def run(cv=False):
    out=[];trace=[]
    for fold in (range(1,6) if cv else [0]):
        for n in ([512] if cv else [128,512]):
            for seed in (seeds[:3] if cv else seeds):
                for scheme in ['equal','priority']:
                    X,Y,w,T,yt,c=split('har',seed,n,scheme,fold)
                    ks=methods if not cv else ['eco','full','full_linear','full_mlp','full_xgb','static','dynamic','early','feedback','combo']
                    for k in np.random.default_rng(seed+21).permutation(ks):
                        start=tick();m=fit(X,Y,w,k,seed);fit_ms=tick()-start
                        start=tick();yp,counts,log=infer(m,T,True);pred_us=(tick()-start)*1000/len(T)
                        met=metrics('har',yt,yp)
                        out.append(dict(n=n,seed=seed,scheme=scheme,model=k,fold=fold,**met,**counts,fit_ms=fit_ms,us_row=pred_us))
                        if log and not cv:trace.append(dict(n=n,seed=seed,scheme=scheme,model=k,scan=log))
            print('slices',n,'fold',fold,len(out),flush=True)
            save('folds' if cv else 'slices',out)
    if not cv:
        Path('results/routes.json').write_text(json.dumps(dict(keys=bank,units=unit.tolist(),traces=trace),separators=(',',':')))
if __name__=='__main__':run('cv' in sys.argv)
