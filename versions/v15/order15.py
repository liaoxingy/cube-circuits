"""Exact same 768 training windows; fixed first 128, regroup just remaining 640 by subject.
No change to subjects, labels, budgets, deployed coding or hyperparameters."""
from finish15 import *
def rerun(lo):
    prepare();out=[];d=read('har')
    for s in counts[lo:lo+25]:
        X,Y,T,t=source(s);test=Test(T,standard(X[:128]))
        ix=order(d,s)[:768]
        assert np.array_equal(d['y'][ix],Y[:768].argmax(1))
        v=np.r_[np.arange(128),128+np.lexsort((ix[128:],d['group'][ix[128:]]))]
        assert np.array_equal(np.sort(v),np.arange(768))
        for k in ['mini3','mini2','h3','compact','clean7','moments','rlsFull','rls7','mOff','pOff','gOff','cOff']:
            n,m,r=next(steps(k,X[v],Y[v],[768],s))
            p=test.check(m,k)[0]
            out.append(dict(k=k,seed=s,n=768,ba=metrics('har',t,p)['ba']))
    save('ordered15_'+str(lo),out)
def compare15():
    _,b=datasets();h=[v for i in (0,25,50,75) for v in loadcsv('ordered15_'+str(i))]
    out=[]
    for k in dict.fromkeys(x['k'] for x in h):
        g=[r for r in h if r['k']==k]
        assert [int(r['seed']) for r in g]==counts
        x=b[k,768];a=np.array([r['ba'] for r in x]);v=np.array([float(r['ba']) for r in g])
        bs=np.random.default_rng(1197).integers(0,100,(5000,100));lo,hi=np.percentile(100*(v-a)[bs].mean(1),[2.5,97.5])
        out.append(dict(k=k,n=768,mix=float(a.mean()),mixedHits=int((a>=.84).sum()),grouped=float(v.mean()),passed=int((v>=.84).sum()),lo=float(lo),hi=float(hi)))
    save('ordered15',out);return out
if __name__=='__main__':
    if len(sys.argv)>1:rerun(int(sys.argv[1]))
    else:
        for v in compare15():print(v['k'],v['mixedHits'],v['passed'],round(v['grouped']*100,3))
