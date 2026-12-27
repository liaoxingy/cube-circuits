"""Calibration uses only the first two training-pool subject folds."""
from bench11 import *
def cut(h,rule):
    d=h[:,10:15]
    if rule=='geo':
        a,b=np.quantile(d,[.25,.75],axis=0);return np.sqrt(a*b)
    if rule=='mean':return d.mean(0)
    if rule=='fixed':return np.full(5,.18)
    if rule=='strict':return np.quantile(d,.64,axis=0)
    raise KeyError(rule)
def design(H,M,A,lane,mode):
    keep=M[:,lane] if len(lane)>0 else np.empty((len(M),0))
    if mode=='control':return np.column_stack((H,A))
    if mode=='flags':return np.column_stack((H,M))
    if mode=='gate':return np.column_stack((H,A*keep))
    if mode=='plus':return np.column_stack((H,M,A*keep))
    if mode=='shift':return np.column_stack((H,M,H[:,:5]*M,A*keep))
    if mode=='switch':return np.column_stack((H,M,H*np.tile(M,(1,3)),A*keep))
    if mode=='router':return np.column_stack((H,M,H*np.tile(M,(1,3))))
def run():
    out=[]
    for fold in [1,2]:
      for n in [256,512,1024]:
        for seed in seeds[:3]:
          X,Y,w,T,t,c=split('har',seed,n,'equal',fold)
          for p,r in [(10,5),(15,3),(24,2),(30,2)]:
            s,H,A,idx,meta=L.fit(X,Y,w,seed,p/1e4,r,rank_mode='net',return_features=True)
            Z=L.S.transform(T,s);B=L.S.base(Z);G=L.S.make(Z,idx) if len(idx) else np.empty((len(t),0));lane=meta['lane']
            for rule in ['geo','fixed','mean','strict']:
              v=cut(H,rule);M=H[:,10:]>=v;N=B[:,10:]>=v
              for mode in ['control','flags','gate','plus','shift','switch','router']:
                if mode=='control' and rule!='geo' or (mode in ['flags','router'] and p!=10):continue
                z=design(H,M,A,lane,mode)
                pred=forward(design(B,N,G,lane,mode),ridge(z,Y,w)).argmax(1)
                out.append(dict(p=p,r=r,rule=rule,mode=mode,n=n,seed=seed,fold=fold,
                    q=metrics('har',t,pred)['ba'],nodes=N[:,lane].sum(1).mean() if len(lane) and mode not in ['flags','router'] else 0))
          print('done',fold,n,seed,flush=True)
    save('pilot12',out)
    for rule in ['geo','fixed','mean','strict']:
        print(rule,'raw, flags, gate, plus, shift, switch, router')
        for p in [10,15,24,30]:
            g=[v for v in out if v['rule']==rule and v['p']==p]
            print(p,round(np.mean([v['nodes'] for v in g if v['mode']=='gate']),2),*[round(np.mean([v['q'] for v in g if v['mode']==m] or [0])*100,2) for m in ['control','flags','gate','plus','shift','switch','router']])
if __name__=='__main__':run()
