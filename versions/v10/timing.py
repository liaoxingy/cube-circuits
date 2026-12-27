"""Three shuffled timing rounds with the baselines interleaved. No scoring or simulator in the timed region."""
from study10 import *
def run():
    rng=np.random.default_rng(28901)
    variants=names+geometry+extra
    X,Y,w,T,t,c=split('har',5189,256,'equal')
    for k in variants:
        predict(k,build(k,X,Y,w,5189),T[:256])
    out=[]
    for n in rng.permutation(sizes):
        for seed in rng.permutation(seeds):
            X,Y,w,T,t,c=split('har',int(seed),int(n),'equal')
            for repeat in range(3):
                for k in rng.permutation(variants):
                    start=tick()
                    m=build(k,X,Y,w,int(seed))
                    fit=tick()-start
                    start=tick()
                    pred,stats=predict(k,m,T)
                    us=(tick()-start)*1000/len(T)
                    out.append(dict(k=k,n=n,seed=seed,repeat=repeat,fit_ms=fit,us=us,ba=metrics('har',t,pred)['ba']))
        print(n,len(out),flush=True)
        save('timing',out)
if __name__=='__main__':run()
