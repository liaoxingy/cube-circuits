"""CPU timing, independent of the circuit emulator. The feature routing overhead is timed."""
from run13 import *
def trials():
    v=defaultdict(list);rows=[]
    for part in (0,5,10,15):
        for r in loadcsv('run'+str(part)):
            for f in ['n','seed','installed','cells','dense','probes']:r[f]=int(r[f])
            for f in ['ba','avg']:r[f]=float(r[f])
            v[r['k'],r['n']].append(r);rows.append(r)
    for k in cases:
        for n in sizes12:assert [r['seed'] for r in v[k,n]]==audit
    return v
def points(g,goals=(84,85),hits=16):
    return [(goal,k,n) for goal in goals for k in cases
        for n in [next((a for a in sizes12 if sum(x['ba']>=goal/100 for x in g[k,a])>=hits),None)] if n]
def measure(mode):
    g=trials()
    targeted=mode in ('matched','native')
    if targeted:sets=list(dict.fromkeys((k,n) for _,k,n in points(g)))
    else:sets=[(k,n) for k in cases for n in sizes12]
    if targeted:
        sets.extend([(k+'D',n) for k,n in list(sets) if k in models])
    print(mode,sets if targeted else len(sets),flush=True)
    out=[];rng=np.random.default_rng(119877 if targeted else 44143)
    # Pre-shuffled, warm, all candidate training sets for this seed in RAM.
    for sn in rng.permutation(audit):
        seed=int(sn);p={n:split('har',seed,n,'equal')[:3] for n in sizes12}
        for rep in range(-1,11 if targeted else 3):
            for i in rng.permutation(len(sets)):
                label,n=sets[i];k=label.rstrip('D');dense=k!=label;X,Y,w=p[n]
                a=tick();m=make(k,X,Y,w,seed,dense);ms=tick()-a
                if rep>=0:out.append(dict(k=label,n=n,seed=seed,rep=rep,ms=ms))
    save(mode+'13',out)
if __name__=='__main__':
    for mode in sys.argv[1:] or ['grid','matched']:measure(mode)

