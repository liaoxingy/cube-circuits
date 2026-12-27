"""Rebuild a subset of the experiments, check split integrity and limiting cases."""
from aggregate import *
import cascade
from weights import choose,dist,contact,a
def verify():
    data=summarize_all()
    for task in important:
        A=read(task)
        assert len(A['train'])+len(A['test'])==len(A['y'])
        for seed in seeds:
            I=order(A,seed)[:512]
            assert not set(I)&set(A['test'])
            assert A['X'].shape[1]==100
            if task!='digit':assert not set(A['group'][I])&set(A['group'][A['test']])
    # Exact check for a single independent, noisy-free training pair.
    rng=np.random.default_rng(702)
    X=rng.normal(size=(384,100));F=contact(X,np.arange(len(a)))
    truth=17;Y=F[:,truth:truth+1]
    j=choose(X,F,Y,np.ones(len(X)),.65+.35*dist,stages=12,guard=.85)
    assert j[0]==truth and len(set(j))==12
    seen=0
    for scheme in ('equal','priority'):
        X,Y,w,T,yt,c=split('har',1023,512,scheme)
        assert abs(w.max()/w.min()-(10 if scheme=='priority' else 1))<1e-9
        for k in ('static','dynamic','early','feedback','combo','joint','eco','full','all_ridge'):
            m=fit(X,Y,w,k,1023);yp,cn,_=infer(m,T)
            row=next(q for q in csvrows('slices') if q['n']=='512' and q['scheme']==scheme and q['seed']=='1023' and q['model']==k)
            for b,v in {**cn,**metrics('har',yt,yp)}.items():assert abs(float(row[b])-v)<1e-8,(k,b)
            seen+=1
        for k in ('cube','perm','greedy','guard','mlp','xgb'):
            tr,L,e=inputprep(X,Y,w,k,c,1023);pred=classifier(tr(X),Y,w,k,1023)(tr(T))
            rec=next(v for v in csvrows('raw') if v['task']=='har' and v['model']==k and v['seed']=='1023' and v['n']=='512' and v['scheme']==scheme)
            assert abs(float(rec['ba'])-metrics('har',yt,pred)['ba'])<1e-8 and int(rec['length'])==L
            seen+=1
        full=cascade.build(X,Y,w,'all_ridge',1023)
        flat,_=cascade.predict(full,T,.5)
        for k in ('scored','uncosted','simple','random'):
            m=cascade.build(X,Y,w,k,1023)
            p,cn=cascade.predict(m,T,1e5)
            assert np.all(p==flat) and cn['contacts']==len(bank)
            seen+=1
    a1=[r for r in csvrows('controls') if r['model']=='dynamic' and r['fold']=='0' and r['scheme']=='equal']
    switched=sum(float(r['switches'])*len(yt) for r in a1)
    assert round(switched)==1
    print('Verified',seen,'retraining cases. Dynamic switches',round(switched),'for',len(yt)*len(a1),'windows.')
if __name__=='__main__':verify()
