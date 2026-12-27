"""Repeat the small-window test on disjoint subject folds inside the HAR training pool."""
from temporal import *
from sklearn.model_selection import GroupKFold
def same(x,y,k,shape,seed):
    s=scale_fit(x)
    P=topo(shape,'pool',seed)
    H=bank(scale(x,s),'local',P)
    knots=[] if k=='tiny' else np.quantile(H,[.25,.5,.75],axis=0).astype('f')
    F=lift(H,knots)
    if k=='tiny':
        norm=scale_fit(F)
        model=MLPClassifier(hidden_layer_sizes=(8,),activation='relu',solver='adam',
                  learning_rate_init=.003,alpha=.001,batch_size=128,max_iter=120,
                  random_state=seed,tol=1e-5,n_iter_no_change=12)
        model.fit(scale(F,norm),y)
        return k,s,P,knots,(norm,model),F.shape[1]
    b=train(F,y,'mlp' if k=='lift_mlp' else 'xgb',(1,F.shape[1]),seed)
    return k,s,P,knots,b,F.shape[1]
def infer(m,x):
    k,s,P,knots,b,p=m
    F=lift(bank(scale(x,s),'local',P),knots)
    if k=='tiny':return b[1].predict(scale(F,b[0]))
    return predict(b,F)
def get(k):
    return (same,infer) if k in ('tiny','lift_mlp','lift_xgb') else (train2,pred2) if k in kinds else (train,predict)
if __name__=='__main__':
    a=read('har',100);X,y,g,j=a['X'],a['y'],a['group'],a['train']
    folds=[(j,a['test'])]+[(j[b],j[c]) for b,c in GroupKFold(5).split(X[j],y[j],g[j])]
    methods=['cube','mlp','xgb','local','timemix','static','local_linear','local_mlp','local_xgb','tiny','lift_mlp','lift_xgb']
    if 'eco' in sys.argv:methods=eco
    rng=np.random.default_rng(991)
    with open('results/subjects'+('_eco' if 'eco' in sys.argv else '')+'.csv','w',newline='') as f:
        w=csv.writer(f);w.writerow('fold,seed,method,balanced_accuracy,train_ms,subjects_test'.split(','))
        for no,(u,v) in enumerate(folds):
            assert not set(g[u]) & set(g[v])
            for seed in seeds:
                i=order(dict(a,train=u),seed)[:128]
                for k in rng.permutation(methods):
                    fit,use=get(k)
                    t=time.perf_counter_ns()
                    m=fit(X[i],y[i],k,a['shape'],seed)
                    tm=(time.perf_counter_ns()-t)/1e6
                    w.writerow([no,seed,k,score(y[v],use(m,X[v])),tm,' '.join(str(ch) for ch in np.unique(g[v]))])
            print('done',no,flush=True)
