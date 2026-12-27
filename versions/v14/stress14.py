"""Order sensitivity. Compare the next unseen segment to the current model before training on it."""
from fused14 import *
checks=['guard','pure','short','compact','tiny','inherit','branch','free','share','grow','all','moments']
def float_score(k,m,X):
    Z=L.S.transform(X,m['s']);H=L.S.base(Z);A=C.fast(Z.transpose(1,2,0),m['idx']).T
    if k in ('all','moments'):F=np.column_stack([H,A])
    else:
        gate=H[:,10:]>=threshold
        F=np.column_stack((H,gate,A*gate[:,m['lanes']]))
    return forward(F,m['reg'])
def trial(shift):
    out=[]
    for s in audit:
        X,Y,T,t=source(s,0,shift)
        for k in checks:
            ntr=[];ptr=[]
            for j,(n,m,r) in enumerate(learner(k,X,Y,sizes12,s)):
                if n<2048:
                    sl=slice(n,sizes12[j+1])
                    ptr.extend(float_score(k,m,X[sl]).argmax(1))
                    ntr.extend(Y[sl].argmax(1))
                else:
                    assert len(ntr)==1920
                    test=metrics('har',t,float_score(k,m,T).argmax(1))['ba']
                    ba=metrics('har',np.array(ntr),np.array(ptr))['ba']
                    out.append(dict(k=k,seed=s,order='subjects' if shift else 'mixed',preBA=ba,heldBA=test,solves=iteration(k,r,m,n,j+1)['globalFits']))
    return out
def cv():
    out=[]
    for fold in (3,4,5):
        for seed in seeds:
            X,Y,T,t=source(seed,fold)
            for k in checks:
                for n,m,r in learner(k,X,Y,[512,768,1024,2048],seed):
                    out.append(dict(k=k,n=n,seed=seed,fold=fold,ba=metrics('har',t,float_score(k,m,T).argmax(1))['ba']))
    save('cv14',out)
if __name__=='__main__':
    activate14()
    if 'cv' in sys.argv:cv()
    else:save('shift14',trial(0)+trial(1))

