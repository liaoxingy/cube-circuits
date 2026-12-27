"""Follow-up calibration. Keep all gate decisions and grown contacts unchanged.
Train-pool folds 1 and 2 only; tune final ridge regularization per method from
the same grid. All other fits, in particular the base gate, remain unchanged."""
from wake import *
grid=[.001,.003,.01,.03,.10]
options=['wide','local','lean','widex','light','single','all']
def features(k,m,X):
    Z=L.S.transform(X,m['s']);H=L.S.base(Z)
    A=L.activity(Z.transpose(1,2,0).copy(),m['idx']).T
    if k not in spec:return H,np.column_stack((H,A))
    active=H[:,10:]>=threshold
    parts=[H,active]
    if m['expert']:parts.append(H*np.tile(active,(1,3)))
    return H,np.column_stack(parts+[A*active[:,m['lanes']]])
def run():
    out=[]
    for fold in (1,2):
        for n in (384,768,1024):
            for seed in seeds:
                X,Y,w,T,t,c=split('har',seed,n,'equal',fold)
                for k in options:
                    m=train(k,X,Y,w,seed)
                    H,B=features(k,m,X);F,G=features(k,m,T)
                    if k=='light':
                        P=forward(F,m['base']);u=np.partition(P,-2,axis=1)
                        done=(u[:,-1]-u[:,-2])>=.45
                    for alpha in grid:
                        score=forward(G,ridge(B,Y,w,penalty=alpha))
                        if k=='light':score[done]=P[done]
                        ba=metrics('har',t,score.argmax(1))['ba']
                        out.append(dict(k=k,fold=fold,n=n,seed=seed,alpha=alpha,ba=ba))
    save('tune12',out)
    for k in options:
        val=[np.mean([v['ba'] for v in out if v['k']==k and v['alpha']==h]) for h in grid]
        print(k,np.round(np.array(val)*100,3),grid[int(np.argmax(val))])
if __name__=='__main__':run()

