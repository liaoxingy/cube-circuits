"""V13 training. For each batch compute either a full reference or only active feature rows.
Dense control always masks AFTER feature generation; routing is otherwise identical."""
from wake import *
import statistics as st
class Routes:
    def __init__(self,mode):
        self.growth=mode!='tail'
        self.dense=mode=='control'
    def setup(self,H,probe):
        self.gate=H[:,10:]>=threshold
        self.pre=min(probe,len(H))
        self.cache=None
    def compute(self,F,ids,offset):
        rows=len(self.gate) if offset else self.pre
        mask=self.gate[offset:rows]
        labels=[L.laneof[j] for j in ids]
        if self.dense:return L.activity(F,ids)*mask[:,labels].T
        # Samples are gathered before evaluating the nonlinear intersection.
        if self.cache is None or offset:
            self.cache=[]
            for j in range(5):
                col=np.flatnonzero(mask[:,j])
                compact=np.ascontiguousarray(np.take(F,col,axis=2))
                self.cache.append((col,compact))
        out=np.zeros((len(ids),len(mask)))
        for i,(j,r) in enumerate(zip(ids,labels)):
            col,block=self.cache[r]
            if len(col):
                k,a,b,l=L.S.bank[j];x=block[a]
                if k=='lag':v=np.abs(x[:20-l]-block[b,l:]).sum(0)/(20-l)
                elif k=='product':v=(x*block[b]).sum(0)*.05
                elif k=='curv':v=np.abs(x[2:]-2*x[1:-1]+x[:-2]).sum(0)/18
                elif k=='max':v=x.max(0)
                else:v=x.min(0)
                out[i,col]=v
        return out
def adaptive(X,Y,w,seed,price=10,rent=5,rounds=6,cap=8,probe=192,mode='active',alpha=.01):
    router=Routes(mode)
    s,H,A,idx,meta=L.fit(X,Y,w,seed,price/10000,rent,rounds=rounds,cap=cap,probe=probe,
                rank_mode='net',return_features=True,duty=router)
    reg=ridge(np.column_stack((H,router.gate,A)),Y,w,alpha)
    return dict(k='wide',s=s,idx=idx,reg=reg,meta=meta,expert=False,flags=True,lanes=np.array(meta['lane'],int))
def floating(m,T):
    Z=L.S.transform(T,m['s']);H=L.S.base(Z)
    active=H[:,10:]>=threshold
    A=L.activity(Z.transpose(1,2,0).copy(),m['idx']).T if len(m['idx']) else np.empty((len(T),0))
    return forward(np.column_stack([H,active,A*active[:,m['lanes']]]),m['reg']).argmax(1)
def loadcsv(k):
    with open('results/'+k+'.csv',encoding='utf8',newline='') as f:return list(csv.DictReader(f))
if __name__=='__main__':
    for n in (512,768,1024):
        X,Y,w,T,t,c=split('har',audit[0],n,'equal')
        b=train('wide',X,Y,w,audit[0],.01)
        for mode in ('tail','control','active'):
            a=adaptive(X,Y,w,audit[0],mode=mode)
            if mode=='tail':
                assert np.array_equal(a['idx'],b['idx'])
                assert np.allclose(a['reg'][0],b['reg'][0])
            if mode=='control':reference=a
            if mode=='active':
                assert np.array_equal(a['idx'],reference['idx'])
                assert np.allclose(a['reg'][0],reference['reg'][0])
            print(n,mode,a['meta']['counts'],metrics('har',t,floating(a,T))['ba'])

