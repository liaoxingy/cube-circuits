"""CPU timing. Run after gate simulation has exited and avoid simultaneous workloads."""
from wake import *
def timeall():
    X,Y,w,*_=split('har',audit[0],512,'equal')
    for k in versions:train(k,X,Y,w,audit[0])
    out=[]
    for repeat in range(3):
        rng=np.random.default_rng(4245+repeat)
        for n in rng.permutation(sizes12):
            n=int(n)
            for seed in rng.permutation(audit):
                seed=int(seed)
                X,Y,w,_,_,_=split('har',seed,n,'equal')
                for k in rng.permutation(versions):
                    t0=tick();m=train(k,X,Y,w,seed);ms=tick()-t0
                    out.append(dict(k=k,n=n,seed=seed,rep=repeat,ms=ms,installed=len(m['idx'])))
            print('CPU',n,repeat,len(out),flush=True)
        save('time12',out)
if __name__=='__main__':timeall()

