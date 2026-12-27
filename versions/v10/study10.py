"""Matched benchmarks. All labels and baselines use the V9 definitions."""
import garden as G
import slices as v9
from core import *
from real import split,metrics
names=['small','v10','wide','noexit','random','fixed','solo','v8','v9early','v9joint','all','allgate']
geometry=['fold','foldwide','scramble']
extra=['foldrand','scramblewide']
sizes=[64,128,256,512,1024,2048,4096]
def build(k,X,Y,w,seed,trace=False):
    if k in ('v9early','v9joint','v8'):
        if k=='v8':
            s=standard(X);h=v9.base(v9.transform(X,s),True);Q=v9.knots(h)
            return dict(k='full',s=s,q=Q,reg=ridge(v9.lift(h,Q),Y,w))
        return v9.fit(X,Y,w,{'v9early':'early','v9joint':'joint'}[k],seed)
    impl={'fixed':'fixed','solo':'solo','random':'random','all':'all','allgate':'all'}.get(k,'v10')
    if k in geometry+extra:impl=k
    m=G.build(X,Y,w,seed,impl,dict(small=3,wide=8,foldwide=8,scramblewide=8,foldrand=8).get(k,5),trace)
    if k in ('fixed','allgate'):
        m['base']=ridge(v9.base(v9.transform(X,m['s'])),Y,w)
    return m
def gate(k):
    return None if k in ('all','noexit','v8','v9joint') else (.50 if k=='v9early' else .45)
def predict(k,m,T):
    if k=='v8':
        h=v9.base(v9.transform(T,m['s']),True)
        return forward(v9.lift(h,m['q']),m['reg']).argmax(1),dict(remaining=1.,contacts=15.,links=float(v9.unit[110:125,0].sum()))
    if k.startswith('v9'):
        p,c,_=v9.infer(m,T)
        return p,dict(remaining=1.-c['exit_rate'],contacts=c['contacts'],links=c['link_units'])
    p,frac=G.apply(m,T,gate(k))
    units=float(v9.unit[m['idx'],0].sum())
    if k in geometry+extra:
        for j in m['idx']:
            _,i,b,l=v9.bank[j]
            if i!=b:units-=(abs(i-b)-1)*(20-l)
    return p,dict(remaining=frac,contacts=frac*len(m['idx']),links=frac*units)
def meta(k,m):
    a=m.get('meta',{})
    slots=dict(v9early=24,v9joint=12,v8=15).get(k,len(m.get('idx',[])))
    return dict(slots=slots,probes=a.get('visited',140 if k.startswith('v9') else 15),
        births=a.get('buds',0),deaths=a.get('deaths',0),scans=a.get('steps',3 if k.startswith('v9') else 0))
def trial(k,n,seed,fold=0,trace=False):
    X,Y,w,T,t,c=split('har',seed,n,'equal',fold)
    m=build(k,X,Y,w,seed,trace)
    return m,T,t
def run(cv=False,spatial=False):
    opts=extra if 'more' in sys.argv else (geometry if spatial else names)
    from quant import evaluate
    out=[];rng=np.random.default_rng(941)
    x,y,w,t,_,_=split('har',1023,128,'equal')
    for k in opts:
        m=build(k,x,y,w,1023);predict(k,m,t[:100])
    for fold in (range(1,6) if cv else [0]):
        for n in ([512] if cv else sizes):
            for seed in (seeds[:3] if cv else seeds):
                X,Y,w,T,t,c=split('har',seed,n,'equal',fold)
                for k in rng.permutation(opts):
                    dts=[];dps=[]
                    for _ in range(1 if cv else 3):
                        start=tick();m=build(k,X,Y,w,seed)
                        dts.append(tick()-start)
                        start=tick();p,stats=predict(k,m,T);dps.append((tick()-start)*1000/len(T))
                    fixed,costs=evaluate(k,m,T,sample=False)
                    out.append(dict(k=k,n=n,seed=seed,fold=fold,ba=metrics('har',t,p)['ba'],qba=metrics('har',t,fixed)['ba'],
                           changed=int((p!=fixed).sum()),fit_ms=np.median(dts),us=np.median(dps),**meta(k,m),**stats,
                           q_contacts=costs['contacts'],q_fraction=costs['fraction'],q_mult=costs['ops'].get('weight',0)+costs['ops'].get('mul',0),
                           overflow=costs['overflow']))
            print('group',fold,n,len(out),flush=True)
            save(('extra_' if 'more' in sys.argv else 'geometry_' if spatial else '')+('folds' if cv else 'curves'),out)
if __name__=='__main__':run('cv' in sys.argv,'spatial' in sys.argv)
