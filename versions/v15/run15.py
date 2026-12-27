"""Frozen-seed action recognition. Q18 classification and hardware traces use the same fitted models."""
from methods15 import *
import online15
from quant import Sim
newseeds=[78311+i*397 for i in range(40)]
extraSeeds=[112133+i*587 for i in range(60)]
assert len(set(audit+newseeds+extraSeeds))==120
assert not (set(audit)&set(newseeds))
class Test:
    def __init__(self,T,s):
        self.T=T;self.s=s
        r=Sim(len(T),False,0)
        z=q(L.S.transform(T,s));self.h=r.base(z)
        self.mask=self.h[:,10:]>=int(q(.18))
        self.bank=r.bank(z,np.arange(140))
        assert r.overflow==0
    def check(self,m,k):
        assert all(np.array_equal(a,b) for a,b in zip(self.s,m['s']))
        base=self.h
        if k in ['rlsFull','moments']:
            F=np.column_stack([base,self.bank]);avg=140
        else:
            live=self.mask[:,m['lanes']];avg=live.sum(1).mean()
            cols=[base,self.mask*1024]
            if m.get('expert'):cols.append(base*np.tile(self.mask,(1,3)))
            cols.append(self.bank[:,m['idx']]*live)
            F=np.column_stack(cols)
        W,B=m['reg']
        if 'abs' in m:
            c,v=m['abs']
            F=np.column_stack([F,np.abs(base[:,:5]-q(c))]);W=np.vstack((W,v))
        x,w,b=[np.ascontiguousarray(z,dtype=np.int64) for z in (F,q(W),q(B))]
        assert x.shape[1]==w.shape[0] and w.shape[1]==6 and np.max(abs(w))<131072 and np.max(abs(b))<131072
        y=np.empty((len(x),6),np.int64)
        assert online15.quick15(len(x),len(w),addr(x),addr(w),addr(b),addr(y))==0
        return y.argmax(1),avg,y
def checkseed(seed,ks,ends,shift=False,slow=False):
    X,Y,T,t=source(seed,0,shift);tst=Test(T,standard(X[:128]))
    for k in ks:
        for j,(n,m,r) in enumerate(steps(k,X[:max(ends)],Y[:max(ends)],ends,seed)):
            if k in ['share','shareS']:
                p,raw,*_=predict(k,m,T,seed)
                avg=raw['avg']
            else:
                p,avg,sc=tst.check(m,k)
                if slow:
                    y,raw,_,_,_,v=predict(k,m,T,seed)
                    assert np.array_equal(y,p) and np.array_equal(v,sc) and abs(avg-raw['avg'])<1e-8
            row=dict(k=k,seed=seed,n=n,ba=metrics('har',t,p)['ba'],avg=avg,live=len(m['idx']),bonus=(5 if 'abs' in m else
                       tst.mask.sum(1).mean()*3 if m.get('expert') else 0),**meta(k,m,r,n,j+1))
            yield row,p,r,m
def run(tag):
    prepare()
    if tag=='confirm':ss=newseeds;ks=['v15','compact','clean7','moments','rlsFull','rls7'];ends=[768]
    elif tag=='compare':ss=newseeds;ks=['hybrid','h3','revisit'];ends=[768]
    elif tag=='hold':ss=extraSeeds;ks=['v15','hybrid','h3','revisit','compact','clean7','moments','rls7','rlsFull'];ends=[768]
    elif tag=='blocked':ss=audit;ks=['hybrid','h3','revisit'];ends=[768,2048]
    elif tag=='alt':ss=audit;ks=list(hybrids);ends=sizes12
    elif tag=='last':ss=audit;ks=ablate;ends=sizes12
    elif tag=='order':ss=audit;ks=['v15','compact','clean7','noLong','noFix','moments','rls7','rlsFull'];ends=[768,2048]
    else:ss=audit[int(tag):int(tag)+5];ks=all15;ends=sizes12
    records=[];windows=[];snaps=[]
    for seed in ss:
        for row,p,r,m in checkseed(seed,ks,ends,tag in ('order','blocked')):
            records.append(row);windows.append(p.astype('uint8'))
            if row['k'] in ('v15','hybrid','h3','revisit'):
                snaps.append(dict(k=row['k'],seed=seed,n=row['n'],zone=r.zones[:,24:32].tolist(),idx=m['idx'].tolist(),lanes=m['lanes'].tolist(),
                    node=r.life.tolist(),count=r.report()))
        print(tag,seed,len(records),flush=True)
    save('raw15_'+tag,records)
    np.savez_compressed('results/class15_'+tag+'.npz',p=np.array(windows))
    Path('results/trace15_'+tag+'.json').write_text(json.dumps(snaps,separators=(',',':')))
    for k in ks:
        a=[x['ba'] for x in records if x['k']==k and x['n']==768]
        print(k,round(100*st.mean(a),3),sum(x>=.84 for x in a),len(a))
if __name__=='__main__':run(sys.argv[1])
