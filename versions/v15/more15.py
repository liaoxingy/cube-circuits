"""100 additional resamplings of the same training pool. Freeze 40 + 60 before computing thresholds.
For the older slow full refits, evaluate the relevant neighboring budgets as well."""
from run15 import *
counts=newseeds+extraSeeds
def additional15(lo):
    prepare();out=[]
    for s in counts[lo:lo+25]:
        X,Y,T,t=source(s);common=Test(T,standard(X[:128]))
        for k in primary15:
            for j,(n,m,r) in enumerate(steps(k,X,Y,sizes12,s)):
                if k.startswith('share'):
                    # These versions standardize separately at each size.
                    p=Test(T,m['s']).check(m,k)[0]
                else:p=common.check(m,k)[0]
                a=metrics('har',t,p)['ba']
                out.append(dict(k=k,n=n,seed=s,ba=a))
        print(lo,s,len(out),flush=True)
    save('fresh15_'+str(lo),out)
if __name__=='__main__':additional15(int(sys.argv[1]))
