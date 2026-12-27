"""Interleave models AND sample sizes at the 84 and 85% matched points.
Retain the complete grid timers as a check on cross-batch variation."""
from adjust12 import *
def points():
    original=csvread('adjusted12')
    sets=[]
    for goal in (84,85):
        for k in options:
            r=next((v for v in original if k==v['k'] and float(v['success'])>=goal/100),None)
            if r:sets.append((goal,k,int(r['n'])))
    return sets
def run():
    pts=points()
    keys=list(dict.fromkeys((k,n) for _,k,n in pts))
    alpha=choose();rng=np.random.default_rng(64370);out=[]
    for seed in rng.permutation(audit):
        seed=int(seed)
        sets={n:split('har',seed,n,'equal')[:3] for _,n in keys}
        for k,n in keys:train(k,*sets[n],seed,alpha[k])
        for rep in range(11):
            for j in rng.permutation(len(keys)):
                k,n=keys[j];X,Y,w=sets[n];start=tick()
                m=train(k,X,Y,w,seed,alpha[k]);dt=tick()-start
                out.append(dict(k=k,n=n,seed=seed,rep=rep,ms=dt))
    save('equal_time12',out)
def summarize():
    tm=defaultdict(list)
    for r in csvread('equal_time12'):tm[key(r)].append(float(r['ms']))
    alt=csvread('adjusted12');out=[]
    for goal,k,n in points():
        assert all(len(tm[k,n,s])==11 for s in audit)
        times=[st.median(tm[k,n,s]) for s in audit]
        r=next(v for v in alt if v['k']==k and int(v['n'])==n)
        out.append(dict(goal=goal,k=k,n=n,ms=st.median(times),
             ms25=float(np.quantile(times,.25)),ms75=float(np.quantile(times,.75)),first=float(r['ms']),
             **{a:float(r[a]) for a in ['ba','avg','installed','nJ','overhead','leak','power','standby','wakes','idle']}))
    save('equal12',out)
    return out
if __name__=='__main__':
    run()
    for i in summarize():print(i['goal'],i['k'],i['n'],*[round(i[x],4) for x in ['ms','first','ms25','ms75']])

