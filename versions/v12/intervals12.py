"""Matched setting resamples condition on a picked budget and held-out people."""
from summary12 import *
import adjust12, matched12
def paired():
    at=defaultdict(list)
    for r in csvread('equal_time12'):at[key(r)].append(float(r['ms']))
    raw={key(r):r for part in ('0','5','10','15') for r in array('alt'+part)}
    assert len(raw)==1260
    table=matched12.points()
    out=[]
    for goal,k,n in table:
        if k not in spec:continue
        for target,v,m in table:
            if target!=goal or v==k:continue
            ids=np.random.default_rng(12712+goal).integers(0,len(audit),(5000,len(audit)))
            row=dict(goal=goal,k=k,n=n,ref=v,m=m)
            for f in ['qba','avg','ms','nJ','power','leak']:
                def obtain(k,n):
                    return np.array([st.median(at[k,n,s]) if f=='ms' else raw[k,n,s][f] for s in audit])
                a,b=obtain(k,n),obtain(v,m)
                def effect(x,y):
                    fun=np.median if f=='ms' else np.mean
                    x,y=fun(x,axis=-1),fun(y,axis=-1)
                    return 100*(x-y) if f=='qba' else 100*(x/y-1)
                row[f]=float(effect(a,b))
                row[f+'Lo'],row[f+'Hi']=map(float,np.quantile(effect(a[ids],b[ids]),[.025,.975]))
            out.append(row)
    save('uncertainty12',out)
    return out
if __name__=='__main__':paired()

def fixed(data):
    idx={(r['k'],r['n']):np.array(r['scores']) for r in data}
    pairs=[]
    for k,v in [('local','single'),('local','light'),('wide','light'),('wide','single'),('wide','all'),('local','all'),('widex','wide'),('lean','single')]:
        for n in sizes12:
            z=100*(idx[k,n]-idx[v,n])
            ids=np.random.default_rng(7277+n).integers(0,20,(5000,20))
            lo,hi=np.quantile(z[ids].mean(1),[.025,.975])
            pairs.append(dict(k=k,ref=v,n=n,qba=float(z.mean()),qbaLo=float(lo),qbaHi=float(hi)))
    save('fixed_adjusted12',pairs)
    return pairs

