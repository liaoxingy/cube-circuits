"""One training-only group split for engineering checks. Never uses official test rows."""
from garden import *
from real import split,metrics
def run():
 for n in (128,512,1024):
    ans={}
    for seed in seeds[:3]:
        X,Y,w,T,yt,c=split('har',seed,n,'equal',1)
        for k,cap in [('v10',3),('v10',5),('v10',8),('hinge',5),('fixed',5),('random',5),('all',5)]:
            t=tick();m=build(X,Y,w,seed,k,cap,trace=True);dt=tick()-t
            u=m['meta'];metrics0=[dt,len(m['idx']),u['visited'],u['deaths']]
            for margin in ([None,.45,.65] if m['base'] is not None else [None]):
                pred,f=apply(m,T,margin);metrics0+=[100*metrics('har',yt,pred)['ba'],f]
            ans.setdefault((k,cap),[]).append(metrics0)
            if k=='v10' and cap==5 and n==512 and seed==seeds[0]:
                print('survivors',m['idx'],*[str([len(l['eliminated']),len(l['buds'])]) for l in u['log']])
    for k,r in ans.items():print(n,k,np.round(np.mean(r,axis=0),2))
if __name__=='__main__':run()
