from online14 import *
from pilot14c import configs
# Chosen on two training-pool folds. 9 is the leading guarded choice in pilot C.
primary=configs[9]
routes={
 'guard':primary,
 'pure':replace(primary,backup=False),
 'compact':replace(primary,cap=7,epochs=3),
 'tiny':replace(primary,cap=6,epochs=3,backup=False),
 'short':configs[3],
 'slim':configs[21],
 'branch':configs[31],
 'inherit':replace(primary,layout='v13'),
 'free':replace(primary,layout='sprout',cap=7,backup=False),
 'nofreeze':replace(primary,freeze=0),
 'noskip':replace(primary,skip=0),
 'always':replace(primary,freeze=0,skip=0,backup=False)}
baseline14=['share','shareS','grow','wide','all']
new=list(routes)+['moments']
methods14=new+baseline14
# Only the comparison methods below differ in topology or final learned weights.
billed14=['guard','pure','compact','tiny','short','slim','branch','inherit','free','moments','share','shareS','grow','all']
controls=['nofreeze','noskip','always']
def mat(x):return np.ascontiguousarray(x,dtype='d')
class MoreRidge:
    """All-feature streaming ridge. Freeze input scaling on first 128 rows.
    Keep exact centered sufficient statistics and re-solve only for requested outputs."""
    def __init__(self,X):
        self.s=standard(X[:start]);self.n=0;self.G=np.zeros((156,156));self.B=np.zeros((156,6))
    def fit(self,X,Y):
        z=L.S.transform(X,self.s)
        a=C.fast(z.transpose(1,2,0),np.arange(140))
        F=np.column_stack([L.S.base(z),a.T,np.ones(len(z))])
        self.G+=F.T@F;self.B+=F.T@Y;self.n+=len(X)
    def model(self):
        p=self.G/self.n;q0=self.B/self.n
        mu=p[-1,:-1];target=q0[-1];A=p[:-1,:-1]-np.outer(mu,mu)
        sd=np.sqrt(np.maximum(A.diagonal(),0));sd=np.where(sd<1.e-8,1,sd)
        A.flat[::156]+=.01*sd**2
        W=la.solve(A,q0[:-1]-np.outer(mu,target),assume_a='pos',check_finite=False)
        return dict(s=self.s,k='all',idx=np.arange(140),reg=(W,target-mu@W),meta=dict(visited=140))
def full(k,X,Y,ends,s):
    for n in ends:
        m=make(k,X[:n],Y[:n],np.ones(n),s)
        yield n,m,None
def learner(k,X,Y,ends,s=0):
    """End-to-end stream. Exactly one preprocessing pass per arrival for V14 and moments."""
    if k in routes:
        for n,r in runonline(X,Y,routes[k]):
            if n in ends:yield n,r.model(),r
    elif k=='moments':
        r=MoreRidge(X);beg=0
        for n in batchend(len(X)):
            r.fit(X[beg:n],Y[beg:n]);beg=n
            if n in ends:yield n,r.model(),r
    else:yield from full(k,X,Y,ends,s)
def coding(k):return 'all' if k in ['moments','all'] else 'wide'
def source(s,fold=0,shift=False):
    X,Y,w,T,t,_=split('har',s,2048,'equal',fold)
    if shift:
        assert not fold
        d=read('har')
        ids=order(d,s)[:len(X)]
        assert np.all(Y.argmax(1)==d['y'][ids])
        p=np.r_[np.arange(start),start+np.lexsort((ids[start:],d['group'][ids[start:]]))]
        X,Y=X[p],Y[p]
    return mat(X),mat(Y),mat(T),t
def iteration(k,r,m,n,steps):
    if k in routes:
        t=r.log;b=r.f
        return dict(globalFits=b.bootstrap+r.solves,localSolves=b.inverses,emergency=r.solves,
            visits=int(t[0]),skipped=int(t[3]),active=int(t[4]),writes=int(t[5]),freeze=int(t[6]),reactivate=int(t[7]),
            held=int(t[8]),coeffRows=int(t[10]),probes=b.probe)
    allcols=k in ('moments','all')
    return dict(globalFits=(1 if allcols else 2)*steps,localSolves=0 if allcols else m['meta']['steps']*5*steps,emergency=0,
        visits=0,skipped=0,active=0,writes=0,freeze=0,reactivate=0,held=0,coeffRows=0,probes=m['meta']['visited'])
def check(k,m,T,t,s):
    p,raw,g,on,H,y=predict12(coding(k),m,T,None,False,751+s)
    return metrics('har',t,p)['ba'],raw['avg']
if __name__=='__main__':
    activate()
    X,Y,T,t=source(audit[0])
    for k in methods14:
        t0=tick();out=[]
        for n,m,u in learner(k,X,Y,sizes12,audit[0]):
            t1=tick()
            if n in (256,768,2048):
                b,contact=check(k,m,T,t,audit[0]);out.append((n,round(b*100,2),round(contact,1),iteration(k,u,m,n,1)['globalFits']))
            t0+=tick()-t1
        print(k,round(tick()-t0,3),out)

