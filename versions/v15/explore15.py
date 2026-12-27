"""Prototype on training groups only, old unguarded NLMS without emergencies.
Study possible split nodes and neighbor differences before fitting the streaming rule."""
from fused14 import *
import online14
def preview(f,x,cap,alt):
    u=x.copy()
    a=u[:,20:-1].reshape(len(x),5,cap)
    if alt:
        r=a[:,:,:3].copy()
        a[:,:,1:3]=np.diff(r,axis=2)
        if alt>1:
            a[:,:,3]-=r[:,:,0]
        a/=a[:128].std(0).clip(.18)
    return u
def branches(x,style):
    if not style:return np.empty((len(x),0))
    u=x[:,:15]
    knots={1:[0],2:[-.65,.55],3:[-.65,0,.55],4:[0],5:[-1,-.35,.5,1.2],6:[0],7:[0]}[style]
    if style==6:u=u[:,:5]
    if style==7:u=u[:,5:]
    a=np.hstack([np.maximum(0,u-k) if style==4 else np.abs(u-k) for k in knots])
    return (a-a[:128].mean(0))/a[:128].std(0).clip(.3)
def run():
    activate14();out=[]
    for fold in (1,2,3,4,5):
        for seed in seeds[:3]:
            X,Y,T,t=source(seed,fold)
            for cap in (7,8):
                f=Front(X[:128],Y[:128],'local',cap)
                z=f.features(np.vstack((X[:768],T)))
                for alt in [0,1,2]:
                    a=preview(f,z,cap,alt)
                    for style in [0,1,2,3,4,5,6,7]:
                        b=branches(a,style)
                        for wt in ([1.,.48] if style else [1.]):
                            F=mat(np.column_stack([a,b*wt]))
                            d=F.shape[1];own=np.r_[f.owner,np.full(len(b.T),-1,np.int32)]
                            w=np.zeros((d,6));total=w.copy();mem=np.zeros((5,5));stats=np.zeros(11)
                            j=0
                            for n in batchend(768):
                                for rep in range(3):
                                    online14.step(n-j,d,F[j:].ctypes.data,Y[j:].ctypes.data,own.ctypes.data,w.ctypes.data,total.ctypes.data,mem.ctypes.data,stats.ctypes.data,None,2,.6,.25,.34)
                                j=n
                            ba=metrics('har',t,(F[768:]@total).argmax(1))['ba']
                            out.append(dict(cap=cap,alt=alt,style=style,wt=wt,fold=fold,seed=seed,ba=ba))
        print('fold',fold,flush=True)
    save('explore15',out)
    agg=[]
    for cap in (7,8):
      for alt in [0,1,2]:
        for style in range(8):
            for wt in ([1.,.48] if style else [1.]):
                g=[r for r in out if r['cap']==cap and r['alt']==alt and r['style']==style and r['wt']==wt]
                agg.append((round(np.mean([x['ba'] for x in g])*100,3),cap,alt,style,wt,[round(np.mean([x['ba'] for x in g if x['fold']==f])*100,2) for f in range(1,6)]))
    print(*sorted(agg,reverse=True)[:12],sep='\n');print(*[i for i in agg if i[3]==0],sep='\n')
if __name__=='__main__':run()
