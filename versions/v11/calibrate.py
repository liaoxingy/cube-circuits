from life import *
from study10 import split,metrics
import statistics
def bench():
    configs=[(p,r,d,h) for d in [4,6] for p,r in [(0,0),(5,2),(8,3),(10,3),(12,3),(15,3),(20,2)] for h in ['legacy','net']]
    logs={p:[] for p in configs}
    for fold in [1,2]:
      for n in [512,1024]:
        for seed in seeds[:3]:
          x,y,w,T,t,_=split('har',seed,n,'equal',fold)
          for param in configs:
            p,r,d,h=param;st=tick();m=fit(x,y,w,seed,p/1e4,r,d,rank_mode=h);dt=tick()-st
            ba=[metrics('har',t,G.apply(m,T,g)[0])['ba'] for g in (.45,None)]
            logs[param].append([*ba,dt,len(m['idx']),len(m['meta']['inactive']),m['meta']['visited']])
    for p,L in logs.items():print(str(p),*np.round(np.mean(L,0)*[100,100,1,1,1,1],3))
if __name__=='__main__':bench()

