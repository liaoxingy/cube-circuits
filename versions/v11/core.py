"""V9: train-only weighted readouts and residual-based contact allocation."""
import os
for k in ['OPENBLAS_NUM_THREADS','OMP_NUM_THREADS','MKL_NUM_THREADS','NUMEXPR_NUM_THREADS','BLIS_NUM_THREADS']: os.environ[k]='1'
import numpy as np, scipy.linalg as la, time, csv, json, sys
from pathlib import Path
from threadpoolctl import threadpool_limits
threadpool_limits(limits=1)
seeds=[1023,2411,3569,5189,7901]
def tick():return time.perf_counter_ns()*1.e-6
def normw(w):return w/w.mean()
def standard(x):
    mu=x.mean(0)
    std=x.std(0)
    return mu,np.where(std<1e-7,1.,std)
def scale(x,s):return (x-s[0])/s[1]
def ridge(x,y,w,penalty=.03):
    # x,nxd and y,nxc. Center using sample weights. Unpenalized intercept.
    a=w[:,None]/w.sum()
    xm=(a*x).sum(0);ym=(a*y).sum(0)
    d=x-xm;ys=y-ym
    std=np.sqrt((a*d**2).sum(0));std=np.where(std<1e-8,1.,std)
    t=np.sqrt(a);u=(d/std)*t;v=ys*t
    n,p=u.shape
    if p<=n:
        kernel=u.T@u;kernel.flat[::p+1]+=penalty
        B=la.solve(kernel,u.T@v,assume_a='pos',check_finite=False)
    else:
        kernel=u@u.T;kernel.flat[::n+1]+=penalty
        B=u.T@la.solve(kernel,v,assume_a='pos',check_finite=False)
    B=B/std[:,None]
    return B,ym-xm@B
def forward(x,reg):return x@reg[0]+reg[1]
def gains(F,R,w,alpha=.03):
    # Loss drop attainable by fitting ONE extra centered unit-variance column,
    # holding prior coefficients fixed. R is the current residual. Each column
    # fits all target outputs. Divide weighted squared covariance by variance.
    a=w/w.sum()
    mu=a@F
    cov=((R-a@R)*a[:,None]).T@F
    var=np.einsum('i,ij,ij->j',a,F,F)-mu*mu
    return np.where(var>1e-12,(cov**2).sum(axis=0)/(np.maximum(var,1e-12)*(1+alpha)),0)
def read(t):
    with np.load('data/'+t+'100.npz') as a:return {k:a[k] for k in a}
def order(a,seed):
    r=np.random.default_rng(seed);y=a['y'];train=a['train']
    groups=[r.permutation(train[y[train]==j]) for j in range(y.max()+1)]
    rank=np.concatenate([(np.arange(len(v))+.5)/len(v) for v in groups])
    return np.concatenate(groups)[np.argsort(rank+r.random(len(rank))*1e-9)]
def save(name,out):
    Path('results').mkdir(exist_ok=True)
    with open('results/'+name+'.csv','w',newline='',encoding='utf8') as f:
        q=csv.DictWriter(f,fieldnames=out[0].keys());q.writeheader();q.writerows(out)

