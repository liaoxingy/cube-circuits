"""V11 protocol. Run pilot11.py first on training subjects only.
The variants, fees, selection criterion and previous models are fixed here."""
import life as L
import study10 as old
from core import *
from real import split,metrics
from quant import evaluate
from collections import defaultdict
from subprocess import Popen,PIPE
# All deployed V11 heads use the V10 0.45 margin except 'single' which reads everything.
prices={'v11':(15,3),'light':(10,5),'eco':(24,2),'awake':(15,0),'single':(15,3),'free':(0,0)}
new=list(prices)
baselines=['v10','foldwide','v9joint','all','allgate','fixed','base']
methods=new+baselines
optimized={'all':'fast_all','foldwide':'fast_v10','v10':'fast_standard'}
timed=methods+list(optimized.values())
levels=[256,512,1024,2048]
audit=[46201+i*227 for i in range(20)]
def build(k,X,Y,w,seed,trace=False):
    if k in prices:
        p,r=prices[k]
        return L.fit(X,Y,w,seed,p/1e4,r,rank_mode='net',keep_one=(k=='awake'),trace=trace)
    if k=='base':
        s=standard(X);H=L.S.base(L.S.transform(X,s))
        return dict(k=k,idx=np.array([],int),reg=ridge(H,Y,w),s=s,meta=dict(visited=0),q=[])
    if k=='fast_all':return L.fast_all(X,Y,w)
    if k=='fast_v10':return L.fit(X,Y,w,seed,0,0,rank_mode='legacy',trace=trace)
    if k=='fast_standard':return L.fit(X,Y,w,seed,0,0,cap=5,rank_mode='legacy',trace=trace,linear=True)
    return old.build(k,X,Y,w,seed,trace)
def predict(k,m,X):
    if k=='base' or (k in new and len(m['idx'])==0):
        return forward(L.S.base(L.S.transform(X,m['s'])),m['reg']).argmax(1)
    if k in ('fast_all','single'):return L.G.apply(m,X,None)[0]
    return old.predict(k,m,X)[0]
def stat(k,m):
    out=old.meta(k,m)
    if k=='base':out.update(slots=0,probes=0)
    zones=m.get('meta',{}).get('counts',None)
    if k in ['v10','foldwide']:zones=np.bincount(m['meta']['lane'],minlength=5).tolist()
    return dict(**out,sleep=zones.count(0) if zones!=None else '',regions=' '.join(map(str,zones)) if zones!=None else '')
def run(mode):
    hw=mode=='power';cv=mode=='holdout';extra=mode=='audit'
    draws=audit if extra else seeds
    Path('tmp').mkdir(exist_ok=True)
    if hw:child=Popen(['node','hardware/evaluate.js','tmp/energy11.json'],stdin=PIPE)
    out=[]
    for fold in ([3,4,5] if cv else [0]):
      for n in ([512,1024] if cv else levels):
        for seed in draws:
          X,Y,w,T,t,c=split('har',seed,n,'equal',fold)
          for k in methods:
            m=build(k,X,Y,w,seed)
            y,raw=evaluate(k,m,T,sample=hw,seed=751+seed)
            assert not raw['overflow'],(k,n,seed)
            score=metrics('har',t,y)
            row=dict(k=k,n=n,seed=seed,fold=fold,qba=score['ba'],acc=score['acc'],**stat(k,m),fraction=raw['fraction'],
                 contacts=raw['contacts'],mult=raw['ops'].get('weight',0)+raw['ops'].get('mul',0),overflow=raw['overflow'])
            if hw:
                fp=predict(k,m,T);row.update(ba=metrics('har',t,fp)['ba'],differences=int(np.sum(fp!=y)))
                raw.update(k=k,n=n,seed=seed,qba=row['qba'])
                child.stdin.write((json.dumps(raw,separators=(',',':'))+'\n').encode('ascii'))
            out.append(row)
          if extra and (audit.index(seed)+1)%5==0:print(mode,n,len(out),flush=True)
        print(mode,n,fold,len(out),flush=True);save(mode+'11',out)
    if hw:
        child.stdin.close();assert child.wait()==0
        path=Path('tmp/energy11.json')
        assert len(json.loads(path.read_text()))==len(out)
        path.replace('results/energy11.json')
def timeall(block=0):
    rng=np.random.default_rng(11500+block)
    X,Y,w,T,t,c=split('har',5189,512,'equal')
    for k in timed:build(k,X,Y,w,5189)
    out=[]
    # A randomized paired block consists of all methods on one split.
    for n in rng.permutation(levels):
      for seed in rng.permutation(audit):
        n=int(n);seed=int(seed);X,Y,w,T,t,c=split('har',seed,n,'equal')
        for rep in range(3):
          for k in rng.permutation(timed):
            start=tick();m=build(k,X,Y,w,seed);ms=tick()-start
            out.append(dict(k=k,n=n,seed=seed,rep=rep,ms=ms,**stat(k,m)))
      save('timing11'+('' if not block else '_'+str(block)),out);print(n,len(out),flush=True)
if __name__=='__main__':
    for mode in sys.argv[1:]:
        assert mode in ('power','audit','holdout','time','time1','time2')
        if mode.startswith('time'):timeall(int(mode[4:] or 0))
        else:run(mode)

