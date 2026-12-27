"""Confidence-based acquisition. A cheap decision can bypass the next contacts altogether."""
from slices import *
def build(X,Y,w,k,seed):
    s=standard(X);Z=transform(X,s);H=base(Z);A=make(Z,range(len(bank)))
    allA=np.column_stack([H,A]);full=classifier(allA,Y,w,k,seed)
    if k.startswith('all_'):return dict(s=s,clf=full,k=k)
    rng=np.random.default_rng(seed+8941)
    available=np.ones(len(bank),bool)
    heads=[ridge(H,Y,w)];idx=[]
    if k!='simple':
        for _ in range(3):
            r=Y-forward(H,heads[-1])
            g=gains(A,r,w)
            j=choose4(g,available,k,rng)
            available[j]=False;idx.append(j)
            H=np.column_stack([H,A[:,j]])
            heads.append(ridge(H,Y,w))
    return dict(s=s,clf=full,k=k,idx=idx,heads=heads,unused=np.flatnonzero(available))
def predict(m,T,margin):
    Z=transform(T,m['s']);B=base(Z);n=len(T);k=m['k'];out=np.empty(n,int)
    counts=np.zeros(len(bank));cost_mult=0.;hist=[0]*5
    if k.startswith('all_'):
        out=m['clf'](np.column_stack([B,make(Z,range(len(bank)))]))
        counts[:]=n;hist[-1]=n
        cost_mult={'all_ridge':930,'all_mlp':10304,'all_xgb':0}[k]*n
    else:
        live=np.arange(n);H=B
        for j,reg in enumerate(m['heads']):
            if j:
                ix=m['idx'][j-1]
                H=np.column_stack([H,make(Z[live],ix)])
                counts[ix]+=len(live)
            cost_mult+=H.shape[1]*6*len(live)
            scores=forward(H,reg);two=np.partition(scores,-2,axis=1)
            stop=(two[:,-1]-two[:,-2])>=margin
            if k=='onecut' and j<3:stop[:]=False
            out[live[stop]]=scores[stop].argmax(1);hist[j]=int(stop.sum())
            live=live[~stop];H=H[~stop]
            if not len(live):break
        if len(live):
            # Previously acquired 12 features and the base are reused in the last readout.
            full=np.empty((len(live),15+len(bank)));full[:,:15]=H[:,:15]
            if m['idx']:full[:,15+np.concatenate(m['idx'])]=H[:,15:]
            tail=m['unused']
            full[:,15+tail]=make(Z[live],tail)
            counts[tail]+=len(live);cost_mult+=930*len(live)
            out[live]=m['clf'](full);hist[-1]=len(live)
    assert sum(hist)==n
    combined=counts@unit/n
    return out,dict(products=(cost_mult/n+combined[1]),links=combined[0],contacts=counts.sum()/n,
                    read_mult=cost_mult/n,extra_ops=combined[2],**{'exit'+str(i):v/n for i,v in enumerate(hist)})
def run(cv=False):
    out=[]
    for fold in (range(1,6) if cv else [0]):
        for n in ([512] if cv else [128,512]):
            for seed in (seeds[:3] if cv else seeds):
                for scheme in (['equal'] if cv else ['equal','priority']):
                    X,Y,w,T,yt,_=split('har',seed,n,scheme,fold)
                    opts=['all_ridge','all_mlp','all_xgb','simple','scored','uncosted','random']
                    for k in np.random.default_rng(seed+22).permutation(opts):
                        t=tick();m=build(X,Y,w,k,seed);fitms=tick()-t
                        for margin in ([0.] if k.startswith('all_') else [.25,.50,.75]):
                            t=tick();pred,counts=predict(m,T,margin);us=(tick()-t)*1000/len(T)
                            out.append(dict(fold=fold,n=n,seed=seed,scheme=scheme,model=k,margin=margin,**metrics('har',yt,pred),**counts,fit_ms=fitms,us_row=us))
            save('cascade_folds' if cv else 'cascade',out)
            print(fold,n,len(out),flush=True)
if __name__=='__main__':run('cv' in sys.argv)
