"""Check the 512-window protocol on twenty extra training draws after fixing the models."""
from study10 import *
from quant import evaluate
def run(more=False):
    out=[]
    for n in ([256,1024,2048] if more else [512]):
      for rep in range(20):
        seed=46201+rep*227
        for k in ('v10','wide','foldwide','foldrand','scramblewide','v9joint','v9early','all','allgate'):
            if more and k in ('scramblewide','foldrand'):continue
            m,T,t=trial(k,n,seed)
            y,raw=evaluate(k,m,T)
            assert raw['overflow']==0
            out.append(dict(k=k,n=n,seed=seed,qba=metrics('har',t,y)['ba'],fraction=raw['fraction'],**meta(k,m)))
        if rep%5==4:print('additional',rep+1,flush=True)
      save('more_draws' if more else 'extra_draws',out)
if __name__=='__main__':run('more' in sys.argv)
