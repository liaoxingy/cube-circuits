"""Quick numerical replay from the stored matrices. No downloads or saved models required."""
import summary
from subjects import *
from collections import Counter
from zipfile import ZipFile
from pathlib import Path
def verify():
    raw=summary.rows('runs')+summary.rows('temporal')+summary.rows('eco')
    records={(v['task'],int(v['d']),int(v['n']),int(v['seed']),v['method']):v for v in raw}
    assert len(raw)==len(records)==4710
    count=0
    for t in tasks:
        for d in [10,50,100]:
            a=read(t,d);X,y,b,c=a['X'],a['y'],a['train'],a['test']
            assert len(set(b)|set(c))==len(X) and not set(b)&set(c)
            assert np.isfinite(X).all() and X.shape==(len(y),d)
            if t!='digit':assert not set(a['group'][b])&set(a['group'][c])
            seed=seeds[0];idx=order(a,seed)[:128]
            for k in ['cube','mlp','xgb']+(['local','eco'] if t=='har' else []):
                f,p=get(k);m=f(X[idx],y[idx],k,a['shape'],seed);u=p(m,X[c])
                expected=float(records[t,d,128,seed,k]['balanced_accuracy'])
                delta=abs(expected-score(y[c],u))
                if delta>1e-7:raise ValueError((t,d,k,delta,'verify dependency versions and BLAS'))
                count+=1
    for z in summary.rows('targets'):
        n=z['min_n'];d=int(z['d']);t=z['task'];m=z['method'];g=int(z['goal'])
        def hits(k):return sum(float(records[t,d,k,s,m]['balanced_accuracy'])>=g/100 for s in seeds)
        first=next((k for k in sizes if (t,d,k,seeds[0],m) in records and hits(k)>=4),'')
        assert str(first)==n
    print(count,'retraining checks and',len(summary.rows('targets')),'targets verified')
if __name__=='__main__':verify()
