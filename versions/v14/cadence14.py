"""Publication frequency comparison. 8-sample arrivals, 768 labeled windows total.
The local learner makes one pass on arrival and finishes its remaining passes
at the original panel boundaries. Score release never changes parameters.
Matched readout coordinates are held constant, all model outputs are checked."""
from extras14 import *
from timing14 import loadcsv
import online14
models_c=['compact','clean7','ridge7','moments']
panels=batchend(768)
schedules={'once':[768],'standard':sizes12[:7],'each32':list(range(128,769,32)),
           'each16':list(range(128,769,16)),'each8':list(range(128,769,8))}
def learn(k,X,Y,publish):
    cfg=replace(mini,backup=k=='compact')
    if k=='moments':
        r=MoreRidge(X)
        r.fit(X[:128],Y[:128])
    else:
        f=Front(X[:128],Y[:128],cfg.layout,cfg.cap)
        r=SharedRidge(f) if k=='ridge7' else Readout(f,cfg)
        r.fit(f.initial,Y[:128])
    local=k in ('compact','clean7')
    if 128 in publish:result=r.model()
    for left,end in zip(panels,panels[1:]):
        if local:
            block=np.empty((end-left,len(r.w)));misses=r.log[1]
        for n in range(left+8,end+1,8):
            yy=Y[n-8:n];xx=X[n-8:n]
            if k=='moments':r.fit(xx,yy)
            else:
                a=f.features(xx)
                if k=='ridge7':r.fit(a,yy)
                else:
                    block[n-left-8:n-left]=a
                    online14.step(8,a.shape[1],a.ctypes.data,yy.ctypes.data,f.owner.ctypes.data,
                        r.w.ctypes.data,r.total.ctypes.data,r.mem.ctypes.data,r.log.ctypes.data,
                        None,cfg.loss,cfg.rate,cfg.skip,cfg.freeze)
                    if n==end:
                        labels=Y[left:end];risk=(r.log[1]-misses)/len(block)
                        for _ in range(cfg.epochs-1):
                            online14.step(len(block),a.shape[1],block.ctypes.data,labels.ctypes.data,f.owner.ctypes.data,
                               r.w.ctypes.data,r.total.ctypes.data,r.mem.ctypes.data,r.log.ctypes.data,
                               None,cfg.loss,cfg.rate,cfg.skip,cfg.freeze)
                        r.samples=end
                        if cfg.backup:
                            r.cache.append((block,labels))
                            if len(r.cache)>8:r.cache.pop(0)
                            if n>=256:
                                if risk<r.best-.01:r.strikes=0;r.best=risk
                                else:r.strikes+=1
                                if r.strikes>=2 and risk>=.14 and n-r.last>=512:
                                    r.correct();r.strikes=0;r.best=1.;r.last=n
            if n in publish:result=r.model()
    return result,r.solves if local else len(publish)
def run():
    activate14()
    out=[];rng=np.random.default_rng(7442)
    pairs=[(k,w) for w in schedules for k in models_c]
    for s in audit:
        X,Y,T,t=source(s);X=X[:768];Y=Y[:768]
        ref={k:next(iterate(k,X,Y,[768],s))[1] for k in models_c}
        for rep in range(-1,5):
            for j in rng.permutation(len(pairs)):
                k,w=pairs[j];pts=schedules[w]
                tic=tick();m,z=learn(k,X,Y,pts);dt=tick()-tic
                if rep<0:
                    assert all(np.allclose(a,b,atol=1e-7) and np.array_equal(q(a),q(b)) for a,b in zip(ref[k]['reg'],m['reg'])),(s,k)
                else:out.append(dict(k=k,seed=s,rep=rep,mode=w,pubs=len(pts),solves=z,ms=dt))
        print('timed',s,flush=True)
    save('release_times14',out)
def aggregate():
    a=loadcsv('release_times14');out=[]
    for name,times in schedules.items():
        for k in models_c:
            v=[r for r in a if r['mode']==name and r['k']==k];assert len(v)==100
            ms=[st.median(float(r['ms']) for r in v if int(r['seed'])==s) for s in audit]
            out.append(dict(k=k,mode=name,pubs=len(times),ms=st.median(ms),solves=st.mean(int(r['solves']) for r in v)))
    save('cadence14',out);return out
if __name__=='__main__':run();aggregate()

