"""No Fourier features. Balanced accuracy on fixed test splits. All knobs fixed before evaluation."""
import os
for k in ['OPENBLAS_NUM_THREADS','OMP_NUM_THREADS','MKL_NUM_THREADS','NUMEXPR_NUM_THREADS','BLIS_NUM_THREADS']:os.environ[k]='1'
import numpy as np, time, csv, warnings, json, sys
import scipy.linalg as la
import scipy,sklearn,xgboost as xgb
from sklearn.neural_network import MLPClassifier
from sklearn.exceptions import ConvergenceWarning
from threadpoolctl import threadpool_limits
from pathlib import Path
warnings.filterwarnings('ignore',category=ConvergenceWarning)
threadpool_limits(1)
methods=['linear','square','cube','perm','pool0','poolperm','pool','mlp','xgb','poolmlp','poolxgb']
tasks=['har','gas','digit']
seeds=[1023,2411,3569,5189,7901]
sizes=[32,64,128,256,512,1024,2048,4096]
def read(task,d):
    with np.load('data/%s%d.npz'%(task,d)) as a:return {k:a[k] for k in a}
def order(a,seed):
    # Stratified prefixes are nested and shared across all methods and dimensions.
    rng=np.random.default_rng(seed);y=a['y'];t=a['train']
    blocks=[rng.permutation(t[y[t]==k]) for k in range(y.max()+1)]
    rank=np.concatenate([(np.arange(len(v))+.5)/len(v) for v in blocks])
    return np.concatenate(blocks)[np.argsort(rank+rng.random(len(rank))*1e-9)]
def scale_fit(x):
    mu=x.mean(0,dtype='d');s=x.std(0,dtype='d')
    return mu.astype('f'),np.where(s<1e-6,1.,s).astype('f')
def scale(x,s):return np.clip((x-s[0])/s[1],-6.,6.).astype('f')
def topo(shape,kind,seed):
    # Lattice ports at (2i+1,2j+1,0) each have a self product at z=1 and
    # four unit arms meeting at midpoint contacts. Taps descend on disjoint columns.
    r,c=map(int,shape);P=np.arange(r*c).reshape(r,c)
    rng=np.random.default_rng(seed+31971)
    if kind=='perm':P=rng.permutation(r*c).reshape(r,c)
    if kind=='poolperm':P=P[:,rng.permutation(c)]
    return P
def features(x,kind,P):
    if kind in ['linear','mlp','xgb']:return x
    if kind=='square':return np.hstack((x,x*x))
    z=x[:,P];a=z[:,:,:-1];b=z[:,:,1:];u=z[:,:-1,:];v=z[:,1:,:]
    if kind in ['cube','perm']:
        return np.hstack([x,x*x,(a*b).reshape(len(x),-1),(u*v).reshape(len(x),-1)])
    channels=[z.mean(2),(z*z).mean(2)]
    if kind!='pool0':
        # A difference followed by one real product at each horizontal contact.
        channels.extend([((a-b)**2).mean(2),(u*v).mean(2)])
    return np.hstack(channels)
def ridge(F,y):
    n,p=F.shape
    norm=scale_fit(F)
    X=((F.astype('d')-norm[0])/norm[1])
    Y=np.eye(int(y.max())+1)[y]
    avg=Y.mean(axis=0);Y-=avg
    if p<=n:
        K=X.T@X;K.flat[::p+1]+=.03*n
        B=la.solve(K,X.T@Y,assume_a='pos',check_finite=False)
    else:
        K=X@X.T;K.flat[::n+1]+=.03*n
        B=X.T@la.solve(K,Y,assume_a='pos',check_finite=False)
    w=B/norm[1][:,None]
    return w,avg-norm[0]@w
def train(x,y,kind,shape,seed):
    s=scale_fit(x);P=topo(shape,kind,seed)
    F=features(scale(x,s),kind,P)
    if kind in ['mlp','poolmlp']:
        v=scale_fit(F);G=scale(F,v)
        m=MLPClassifier(hidden_layer_sizes=(64,),activation='relu',solver='adam',learning_rate_init=.003,
                   alpha=.001,batch_size=min(len(y),128),max_iter=120,random_state=seed,tol=1e-5,n_iter_no_change=12)
        m.fit(G,y);model=(v,m)
    elif kind in ['xgb','poolxgb']:
        model=xgb.XGBClassifier(n_estimators=80,max_depth=4,learning_rate=.1,subsample=1,colsample_bytree=1,
                     reg_lambda=1,tree_method='hist',max_bin=64,n_jobs=1,random_state=seed,eval_metric='mlogloss',
                     objective='multi:softprob')
        model.fit(F,y)
    else:model=ridge(F,y)
    return (kind,s,P,model,F.shape[1])
def predict(m,x):
    kind,s,P,obj,p=m
    F=features(scale(x,s),kind,P)
    if kind in ['mlp','poolmlp']:return obj[1].predict(scale(F,obj[0]))
    if kind in ['xgb','poolxgb']:return obj.predict(F)
    return (F@obj[0]+obj[1]).argmax(axis=1)
def score(y,yh):
    return np.mean(np.bincount(y,weights=(y==yh))/np.bincount(y))
def run(tasks=tasks,options=methods,name='runs'):
    Path('results').mkdir(exist_ok=True)
    # Warm up all paths on a separate artificial sample.
    rng=np.random.default_rng(2780)
    for method in options:
        w=train(rng.normal(size=(96,10)).astype('f'),np.arange(96)%6,method,(5,2),9)
        predict(w,rng.normal(size=(16,10)).astype('f'))
    with open('results/'+name+'.csv','w',encoding='utf8',newline='') as fp:
        out=csv.writer(fp);out.writerow('task,d,seed,n,method,features,train_ms,cpu_ms,pred_us_per_row,balanced_accuracy,accuracy'.split(','))
        for task in tasks:
            for d in [10,50,100]:
                start=time.perf_counter()
                a=read(task,d);X,y=a['X'],a['y'];T=a['test'];xt=X[T];yt=y[T]
                for seed in seeds:
                    j=order(a,seed)
                    for n in sizes:
                        if n>len(j):continue
                        I=j[:n];xx=X[I];yy=y[I]
                        assert len(np.unique(yy))==len(np.unique(yt))
                        for kind in rng.permutation(options):
                            t=time.perf_counter_ns();cpu=time.process_time_ns()
                            model=train(xx,yy,kind,a['shape'],seed)
                            sec=(time.perf_counter_ns()-t)/1e6;pcpu=(time.process_time_ns()-cpu)/1e6
                            t=time.perf_counter_ns();pred=predict(model,xt)
                            pt=(time.perf_counter_ns()-t)/1e3/len(T)
                            out.writerow([task,d,seed,n,kind,model[-1],sec,pcpu,pt,score(yt,pred),np.mean(pred==yt)])
                        fp.flush()
                print(task,d,round(time.perf_counter()-start,2),'s',flush=True)
if __name__=='__main__':
    print(sklearn.__version__,xgb.__version__,np.__version__,scipy.__version__,flush=True)
    run()

