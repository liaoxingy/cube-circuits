"""Separately check routing changes, shared readout, and fair same-feature classifiers."""
from slices import *
def same(m,T):
    Z=transform(T,m['s']);H=lift(base(Z),m['q'])
    return np.column_stack([H]+[lift(make(Z,j),q) for stage in m['layers'] for (j,q,b) in stage])
def run():
    out=[]
    for fold in range(6):
        for seed in (seeds if not fold else seeds[:3]):
            for scheme in (['equal','priority'] if not fold else ['equal']):
                X,Y,w,T,yt,c=split('har',seed,512,scheme,fold)
                for k in ['dynamic','frozen','static','static_exit','early','joint','joint_random','joint_uncosted','joint_once','joined_mlp','joined_xgb']:
                    start=tick()
                    if k in ['joined_mlp','joined_xgb']:
                        m=fit(X,Y,w,'static',seed)
                        clf=classifier(same(m,X),Y,w,k,seed)
                        tm=tick()-start
                        start=tick();yp=clf(same(m,T))
                        counts=dict(contacts=12,link_units=sum(unit[j,0].sum() for stage in m['layers'] for j,_,_ in stage),
                            products=(108*64+64*6 if k.endswith('mlp') else 0)+sum(unit[j,1].sum() for stage in m['layers'] for j,_,_ in stage),
                            depth=3,switches=0,programs=12,exit_rate=0)
                    else:
                        m=fit(X,Y,w,'joint' if k.startswith('joint') else {'frozen':'dynamic','static_exit':'static'}.get(k,k),seed,
                                k[6:] if k.startswith('joint_') else None)
                        tm=tick()-start
                        start=tick();yp,counts,_=infer(m,T,False,freeze=k=='frozen',exit_fast=k=='static_exit')
                    us=(tick()-start)*1000/len(T)
                    out.append(dict(fold=fold,n=512,seed=seed,scheme=scheme,model=k,**metrics('har',yt,yp),**counts,fit_ms=tm,us_row=us))
        print('fold',fold,len(out),flush=True)
        save('controls',out)
if __name__=='__main__':run()
