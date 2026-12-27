from extras14 import *
from timing14 import raw14,loadcsv,key
def raw_extra():
    v=raw14()
    for part in ('0','5','10','15'):
        for r in loadcsv('rawx'+part):
            for f in r:
                if f!='k':r[f]=float(r[f]) if f in ('avg','ba') else int(r[f])
            v[r['k'],r['n']].append(r)
    for k in extras:
        for n in sizes12:assert [r['seed'] for r in v[k,n]]==audit
    return v
def first(g,a,k,passcount=16):
    return next((n for n in sizes12 if sum(x['ba']>=g/100 for x in a[k,n])>=passcount),None)
def main():
    activate14()
    a=raw_extra()
    pts=list(dict.fromkeys((k,n) for k in all_extra for n in [first(g,a,k) for g in (83,84,85)] if n))
    rng=np.random.default_rng(57511)
    out=[]
    for p in rng.permutation(audit):
        seed=int(p);X,Y,T,t=source(seed)
        pairs=[(k,2048,1) for k in all_extra]+[(k,n,0) for k,n in pts]
        for rep in range(-1,7):
            for ix in rng.permutation(len(pairs)):
                k,n,series=pairs[ix];ends=sizes12 if series else [n]
                A,B=X[:n],Y[:n];msecs=[]
                a0=tick()
                for z,m,r in iterate(k,A,B,ends,seed):
                    msecs.append(tick()-a0)
                if rep>=0:out.extend([dict(k=k,n=end,seed=seed,rep=rep,series=series,ms=v) for end,v in zip(ends,msecs)])
        print('timed',seed,len(out),flush=True)
    save('extra_times14',out)
if __name__=='__main__':main()

