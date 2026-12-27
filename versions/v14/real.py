"""Shared 100-dimensional real-data splits, cost-sensitive classification and raw models."""
from core import *
from weights import a,b,choose,contact
from xgboost import XGBClassifier
from sklearn.model_selection import GroupKFold
important={'har':(1,2),'digit':(3,8),'gas':(0,1)}
def split(t,seed,n,scheme,fold=0):
    A=read(t);X,y=A['X'].astype('d'),A['y'];T=A['test'];r,c=A['shape']
    if fold:
        assert t=='har'
        jt=A['train'];grp=A['group']
        u,v=list(GroupKFold(5).split(X[jt],y[jt],grp[jt]))[fold-1]
        A['train']=jt[u];T=jt[v]
    I=order(A,seed)[:n]
    assert not set(I)&set(T)
    if t!='digit':assert not set(A['group'][I])&set(A['group'][T])
    Y=np.eye(y.max()+1)[y[I]]
    w=normw(np.where(np.isin(y[I],important[t]) & (scheme=='priority'),10.,1.))
    return X[I],Y,w,X[T],y[T],int(c)
def metrics(t,yt,pred):
    recall=np.bincount(yt,weights=(yt==pred))/np.bincount(yt)
    j=np.isin(np.arange(len(recall)),important[t])
    return dict(ba=recall.mean(),priority=np.average(recall,weights=np.where(j,10.,1.)),
                key_recall=recall[j].mean(),rest_recall=recall[~j].mean(),acc=np.mean(pred==yt))
def normalize(X):return np.clip(X,-6.,6.)
def mlp(X,Y,w,seed):
    # Same 100% of training rows each iteration. Explicitly weighted cross-entropy.
    rng=np.random.default_rng(seed);n,p=X.shape;C=Y.shape[1]
    s=standard(X);X=normalize(scale(X,s))
    par=[rng.normal(0,np.sqrt(2/p),(p,64)),np.zeros(64),rng.normal(0,np.sqrt(1/64),(64,C)),np.zeros(C)]
    m=[0.]*4;v=[0.]*4
    for j in range(1,121):
        A,b1,B,b2=par
        h=np.maximum(X@A+b1,0);a=h@B+b2
        a=np.exp(a-a.max(1,keepdims=True))
        grad=(a/a.sum(1,keepdims=True)-Y)*(w/n)[:,None]
        dh=(grad@B.T)*(h>0)
        for k,g in enumerate([X.T@dh+1e-4*A,dh.sum(0),h.T@grad+1e-4*B,grad.sum(0)]):
            m[k]=.9*m[k]+.1*g;v[k]=.999*v[k]+.001*g*g
            par[k]-=.003*(m[k]/(1-.9**j))/(np.sqrt(v[k]/(1-.999**j))+1e-8)
    return lambda Z: (np.maximum(normalize(scale(Z,s))@A+b1,0)@B+b2).argmax(1)
def classifier(X,Y,w,k,seed):
    if k.endswith('mlp'):return mlp(X,Y,w,seed)
    if k.endswith('xgb'):
        m=XGBClassifier(n_estimators=80,max_depth=4,learning_rate=.1,tree_method='hist',
              max_bin=64,n_jobs=1,random_state=seed,eval_metric='mlogloss',
              objective='multi:softprob')
        m.fit(X,Y.argmax(1),sample_weight=w)
        return m.predict
    reg=ridge(X,Y,w)
    return lambda Z:forward(Z,reg).argmax(1)
def inputprep(X,Y,w,k,c,seed):
    s=standard(X);Z=normalize(scale(X,s));rng=np.random.default_rng(seed+31971)
    loc=np.arange(100)
    if k in ('perm','guardperm'):loc=rng.permutation(100).argsort()
    d=abs(loc[a]//c-loc[b]//c)+abs(loc[a]%c-loc[b]%c)
    if k in ('cube','perm'):idx=np.flatnonzero(d==1)
    elif k=='fixed12':idx=rng.choice(np.flatnonzero(d==1),12,replace=False)
    elif k in ('greedy','guard','guardperm','cost','blind'):
        F=contact(Z,np.arange(len(a))).copy(order='C')
        cost=.65+.35*d if k in ('guard','guardperm','cost') else np.ones_like(d)
        idx=choose(Z,F,Y,w,cost,stages=3 if k in ('cost','blind') else 12,guard=.85 if k in ('guard','guardperm') else 0)
    else:idx=np.empty(0,int)
    def tr(U):
        L=normalize(scale(U,s))
        if k in ('cube','perm'):return np.column_stack((L,L*L,contact(L,idx)))
        return np.column_stack((L,contact(L,idx))) if len(idx) else L
    return tr,int(d[idx].sum()),len(idx)
def run():
    out=[]
    for t in ['har','gas','digit']:
        for n in [128,512]:
            for seed in seeds:
                for scheme in ['equal','priority']:
                    X,Y,w,T,yt,c=split(t,seed,n,scheme)
                    ks=['linear','cube','perm','fixed12','blind','cost','greedy','guard','guardperm','mlp','xgb']
                    for k in np.random.default_rng(seed).permutation(ks):
                        start=tick()
                        tr,length,edges=inputprep(X,Y,w,k,c,seed)
                        U=tr(X);predict=classifier(U,Y,w,k,seed);fit=tick()-start
                        start=tick();pred=predict(tr(T));infer=(tick()-start)*1000/len(T)
                        out.append(dict(task=t,n=n,seed=seed,scheme=scheme,model=k,**metrics(t,yt,pred),
                                  fit_ms=fit,us_row=infer,length=length,edges=edges,features=U.shape[1]))
            print(t,n,flush=True)
            save('raw',out)
if __name__=='__main__':run()
