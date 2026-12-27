"""Warm CPU timing. No concurrent power simulation. All models on one thread."""
from fused14 import *
def key(r):return r['k'],int(r['n']),int(r['seed'])
def points14(rows,goals=(82,83,84,85),least=16):
    return [(g,k,b) for g in goals for k in methods14
       for b in [next((n for n in sizes12 if sum(float(x['ba'])>=g/100 for x in rows[k,n])>=least),None)] if b]
def raw14():
    v=defaultdict(list)
    for part in ('0','5','10','15'):
        for r in loadcsv('raw'+part):
            for f in r:
                if f!='k':r[f]=float(r[f]) if f in ('avg','ba') else int(r[f])
            v[r['k'],r['n']].append(r)
    for k in [a for a in methods14 if a!='wide']:
        for n in sizes12:assert [r['seed'] for r in v[k,n]]==audit
    v.update({('wide',n):[dict(u,k='wide') for u in v['share',n]] for n in sizes12})
    return v
def schedule():
    trials=raw14()
    pairs=points14(trials)
    for k in methods14:
        print(k,[str(g)+'% '+str(n) for g,z,n in pairs if z==k],
              [str(round(100*st.mean(x['ba'] for x in trials[k,n]),2)) for n in [512,768,1024,2048]],flush=True)
    return list(dict.fromkeys((z,n) for g,z,n in pairs if g in (83,84,85)))
def one(k,X,Y,endpoints,s):
    # Caller passes the available training prefix as X,Y. The learner sees
    # each arriving batch only once. A readout is materialized at every endpoint.
    ms=[]
    t=tick()
    for n,m,r in learner(k,X,Y,endpoints,s):
        ms.append(tick()-t)
    assert len(ms)==len(endpoints)
    return ms
def run(mode,reps):
    if mode!='plain':activate14()
    else:activate()
    observed=schedule()
    if mode=='stream':observed=[(k,2048) for k in methods14]
    elif mode=='plain':observed=[(k,2048) for k in ['guard','pure','compact','moments','share','all']]
    out=[];rng=np.random.default_rng(61524)
    for j in rng.permutation(audit):
        s=int(j);X,Y,T,t=source(s)
        sets={n:(X[:n],Y[:n]) for n in sizes12}
        for rep in range(-1,reps):
            for i in rng.permutation(len(observed)):
                k,n=observed[i]
                ends=sizes12 if mode!='cold' else [n]
                times=one(k,*sets[n],ends,s)
                if rep>=0:out.extend(dict(k=k,n=budget,seed=s,rep=rep,ms=dt) for budget,dt in zip(ends,times))
        print('finished',mode,s,len(out),flush=True)
    save(mode+'14',out)
if __name__=='__main__':run(sys.argv[1],int(sys.argv[2]))

