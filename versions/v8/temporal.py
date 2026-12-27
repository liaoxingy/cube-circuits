"""Predefined temporal special case. No spectral transform. An exploratory study on UCI HAR."""
from study import *
basic=['local','timemix','local_linear','local_mlp','local_xgb','static']
eco=['eco','eco_mlp','eco_xgb']
kinds=basic+eco
def bank(X,kind,P):
    z=X[:,P];L=z.shape[2]
    if kind in eco:return np.hstack([z.mean(2),np.abs(z).mean(2),np.abs(np.diff(z,axis=2)).mean(2)])
    f=[z.mean(2),np.abs(z).mean(2),z.max(2),z.min(2)]
    if kind!='static':
        for j in (1,2):
            if L>j:f.append(np.abs(np.diff(z,n=j,axis=2)).mean(2))
    return np.hstack(f)
def lift(F,knots):
    return np.hstack([F]+[np.maximum(0,F-a) for a in knots])
def train2(x,y,kind,shape,seed):
    s=scale_fit(x)
    P=topo(shape,'poolperm' if kind=='timemix' else 'pool',seed)
    H=bank(scale(x,s),kind,P)
    knots=[] if kind in ('local_linear','local_mlp','local_xgb','eco_mlp','eco_xgb') else np.quantile(H,[.25,.5,.75],axis=0).astype('f')
    F=lift(H,knots)
    if kind.endswith(('_mlp','_xgb')):
        reg=train(F,y,'mlp' if kind.endswith('_mlp') else 'xgb',(1,F.shape[1]),seed)
    else:reg=ridge(F,y)
    return (kind,s,P,knots,reg,F.shape[1])
def pred2(m,X):
    kind,s,P,knots,obj,p=m
    F=lift(bank(scale(X,s),kind,P),knots)
    if kind.endswith(('_mlp','_xgb')):return predict(obj,F)
    return (F@obj[0]+obj[1]).argmax(1)
def study2(kinds=basic,name='temporal'):
    rng=np.random.default_rng(507)
    for k in kinds:
        train2(rng.normal(size=(96,10)).astype('f'),np.arange(96)%6,k,(5,2),2180)
    with open('results/'+name+'.csv','w',encoding='utf8',newline='') as fp:
        out=csv.writer(fp);out.writerow('task,d,seed,n,method,features,train_ms,cpu_ms,pred_us_per_row,balanced_accuracy,accuracy'.split(','))
        for d in [100,50,10]:
            a=read('har',d);X,y=a['X'],a['y'];T=a['test'];xt=X[T];yt=y[T]
            for seed in seeds:
                j=order(a,seed)
                for n in sizes:
                    xx=X[j[:n]];yy=y[j[:n]]
                    for kind in rng.permutation(kinds):
                        t=time.perf_counter_ns();cpu=time.process_time_ns()
                        model=train2(xx,yy,kind,a['shape'],seed)
                        sec=(time.perf_counter_ns()-t)/1e6;pcpu=(time.process_time_ns()-cpu)/1e6
                        t=time.perf_counter_ns();pred=pred2(model,xt)
                        pt=(time.perf_counter_ns()-t)/1e3/len(T)
                        out.writerow(['har',d,seed,n,kind,model[-1],sec,pcpu,pt,score(yt,pred),np.mean(pred==yt)])
                    fp.flush()
            print(d,flush=True)
if __name__=='__main__':
    study2()
    study2(eco,'eco')
