"""Seed-matched timing and operating points. This stage must run while other experiments are idle."""
from more15 import *
def records15():
    out=defaultdict(list)
    for tag in ['0','5','10','15','alt','last']:
        for r in loadcsv('raw15_'+tag):
            k=r['k'];n=int(r['n'])
            out[k,n].append({a:(b if a=='k' else float(b) if a in ('ba','avg','bonus') else int(b)) for a,b in r.items()})
    for k in reported:
        for n in sizes12:
            assert [r['seed'] for r in out[k,n]]==audit
    return out
def fresh15():
    out=defaultdict(list)
    for tag in [0,25,50,75]:
        for r in loadcsv('fresh15_'+str(tag)):
            out[r['k'],int(r['n'])].append(dict(seed=int(r['seed']),ba=float(r['ba'])))
    for k in primary15:
        for n in sizes12:assert [r['seed'] for r in out[k,n]]==counts
    return out
def hit(g,lev=.84):return sum(r['ba']>=lev for r in g)
def gettarget(g,k,level=.84):
    return next((n for n in sizes12 if len(g[k,n]) and hit(g[k,n],level)*5>=len(g[k,n])*4),None)
def table(a,b):
    for k in reported:
        print(k,gettarget(a,k),gettarget(b,k),[hit(b[k,n]) for n in sizes12],round(np.mean([r['ba'] for r in a[k,768]])*100,2),hit(a[k,768]))
def chosen(a,b,k):
    return sorted({768,gettarget(a,k),gettarget(b,k)}-{None})
def timed(reps=9):
    prepare();a=records15();b=fresh15()
    rng=np.random.default_rng(351592);rows=[]
    jobs=[]
    for k in reported:
        jobs.append((k,'stream',2048))
        for n in chosen(a,b,k):jobs.append((k,'once',n))
    for s0 in rng.permutation(audit):
        s=int(s0);X,Y,T,t=source(s)
        for rep in range(-1,reps):
            for ix in rng.permutation(len(jobs)):
                k,mode,n=jobs[ix]
                A,B=X[:n],Y[:n];ends=sizes12 if mode=='stream' else [n];ms=[]
                start=tick()
                for size,m,r in steps(k,A,B,ends,s):
                    ms.append(tick()-start)
                if rep>=0:rows.extend(dict(k=k,mode=mode,n=t,seed=s,rep=rep,ms=h) for t,h in zip(ends,ms))
                assert len(ms)==len(ends)
        print(s,len(rows),flush=True)
    save('times15',rows)
if __name__=='__main__':
    if 'time' in sys.argv:timed()
    else:table(records15(),fresh15())

