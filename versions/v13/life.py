"""V11. Competing local branches pay for keeping a circuit and its active region.
Coordinates, adjacency and per-round limits match the folded V10 experiment.
All structural decisions use training rows only. Region k sees only its columns
and the shared 6-vector residual of each calibration sample."""
from core import *
import slices as S
import garden as G
GRAPH=G.spatial(0,'foldwide')[0]
roots=[list(root) for root,_ in GRAPH]
laneof={j:i for i,(_,d) in enumerate(GRAPH) for j in d}
assert len(laneof)==sum(len(d) for _,d in GRAPH)
nexts={j:children for _,d in GRAPH for j,children in d.items()}
# Regions see only cost proxies, not the power simulator or the test set.
dist=S.unit[:,0].copy()
for i,(kind,a,b,l) in enumerate(S.bank):
    if a!=b:dist[i]=(20-l)*(1+l)
legacy=1+.002*dist+.026*S.unit[:,1]
prices=.55+.32*S.unit[:,2]/54+.13*dist/48+1.60*S.unit[:,1]/20
lanes=np.arange(5)
def activity(Z,ids):
    # Z is channel x time x row. Vectorized local, unit-stride buffers.
    cols=[]
    for i in ids:
        k,a,b,l=S.bank[i];x=Z[a]
        if k=='lag':v=np.abs(x[:20-l]-Z[b,l:]).sum(0)/(20-l)
        elif k=='curv':v=np.abs(x[2:]-2*x[1:-1]+x[:-2]).sum(0)/18
        elif k=='product':v=(x*Z[b]).sum(0)*.05
        elif k=='max':v=x.max(0)
        else:v=x.min(0)
        cols.append(v)
    return np.array(cols)
def fast_all(X,Y,w,alpha=.03):
    s=standard(X);Z=S.transform(X,s);H=S.base(Z)
    ids=np.arange(len(S.bank))
    F=activity(Z.transpose(1,2,0).copy(),ids)
    return dict(k='all',s=s,idx=ids,base=None,reg=ridge(np.column_stack((H,F.T)),Y,w,alpha),q=[],meta=dict(visited=len(ids)))
def fit(X,Y,w,seed=0,price=.001,rent=2.,rounds=6,cap=8,probe=192,keep_one=False,trace=False,rank_mode='legacy',start=2,linear=False,return_features=False,alpha=.03,duty=None):
    # The linear graph is only used to time the standard V10 baseline.
    graph=G.schema if linear else GRAPH
    legacy_cost=G.penalty if linear else legacy
    s=standard(X);Z=S.transform(X,s);H=S.base(Z)
    if duty is not None:duty.setup(H,probe)
    baseH=np.column_stack([H,duty.gate]) if duty is not None and duty.growth else H
    base=ridge(baseH,Y,w)
    n=min(len(Y),probe);a=w[:n]/w[:n].sum()
    F=Z.transpose(1,2,0).copy()
    F0=F[:,:,:n].copy() if n<len(Y) else F
    raw=np.empty((140,n))
    R0=Y[:n]-forward(baseH[:n],base);R=R0
    colonies=[list(x) for x,d in graph]
    visited=set(j for l in colonies for j in l);seen={j:0 for j in visited}
    # Temporary row 140 is zero padding. Scoring solves 5 independent systems.
    data=np.zeros((141,n));mem=np.zeros(141);act=np.zeros(141)
    theta=np.zeros((141,6));logs=[];add=[i for c in colonies for i in c]
    death=0;existing=np.zeros(141,dtype=bool)
    for t in range(rounds+1):
        if add:
            h=duty.compute(F0,add,0) if duty is not None and duty.growth else activity(F0,add)
            raw[add]=h;h-=(h@a)[:,None]
            h/=np.maximum(np.sqrt((h*h)@a),1e-7)[:,None]
            data[add]=h;act[add]=(np.abs(h)>.5)@a
        width=max(map(len,colonies))
        ids=np.array([l+[140]*(width-len(l)) for l in colonies],int)
        valid=ids!=140;flat=ids[valid];B=data[ids]
        M=B*a
        gram=M@B.transpose(0,2,1)
        gram.reshape(5,-1)[:,::width+1]+=.06
        inv=np.linalg.inv(gram)
        bet=inv@(M@R+.24*(gram@theta[ids]-.06*theta[ids]))
        beta=bet[valid];theta[flat]=beta
        value=(beta*beta).sum(1)/inv.diagonal(axis1=1,axis2=2)[valid]*(.5+act[flat])
        mem[flat]=np.where(existing[flat],.28*mem[flat]+.72*value,value);existing[flat]=True
        # Grace period for exploring the frontier, then ramp to the posted price.
        ramp=1. if t==rounds else max(0.,(t-start)/max(1,rounds-start))**2
        fee=ramp*price
        score=mem[:140]/legacy_cost if rank_mode=='legacy' else mem[:140]-fee*prices
        surplus=mem[:140]-fee*prices
        dead=[];buds=[];survivors=[];future=[];balance=[];closed=[]
        for r,live in enumerate(colonies):
            if not live:
                survivors.append([]);future.append([]);balance.append(None);continue
            ranked=sorted(live,key=score.__getitem__,reverse=True)
            good=[j for j in ranked if surplus[j]>0 or fee==0]
            # The V10 redundancy screen is kept during exploration only.
            if (t<rounds or price==0.) and rank_mode=='legacy':
                good=[j for j in good if score[j]>=.035*score[ranked[0]]]
            keep=good[:cap]
            money=float(sum(surplus[j] for j in keep)-fee*rent)
            balance.append(money)
            if keep_one and not keep:keep=[ranked[0]]
            if not keep_one and (not keep or (money<=0 and fee>0)):
                keep=[];closed.append(r)
            dead.extend(j for j in live if j not in keep)
            new=[]
            if t<rounds:
                for j in keep:
                    child=next((x for x in graph[r][1][j] if x not in visited),None)
                    if child is None:continue
                    visited.add(child);seen[child]=t+1
                    buds.append([j,child]);new.append(child)
                    if len(new)==2:break
            survivors.append(keep);future.append(keep+new)
        death+=len(dead);kept=[i for c in survivors for i in c]
        R=R0-.24*(data[kept].T@theta[kept]) if kept else R0
        if trace:
            logs.append(dict(t=t,colonies=survivors,eliminated=dead,buds=buds,closed=closed,
                fee=fee,regional=fee*rent,balance=balance,err=float(np.mean(R**2)),
                credit={str(j):float(mem[j]) for j in flat},activity={str(j):float(act[j]) for j in flat}))
        colonies=future;add=[j for i,j in buds]
        if not kept:break
    idx=np.array(sorted(kept,key=lambda j:(seen[j],j)),int)
    assert len(idx)+death==len(visited) and len(idx)<=5*cap
    meta=dict(log=logs,visited=len(visited),buds=len(visited)-10,deaths=death,steps=t+1,
       inactive=[j for j,l in enumerate(survivors) if not l],lane=[next(i for i,c in enumerate(survivors) if j in c) for j in idx],
       counts=list(map(len,survivors)),group=[seen[j] for j in idx],tested=sorted(visited))
    if len(idx):
        # Reuse raw probes, never the whitened versions, for the final readout.
        A=raw[idx].T
        if duty is not None and not duty.growth:A*=duty.gate[:n,meta['lane']]
        if n<len(Y):
            end=F[:,:,n:].copy()
            values=activity(end,idx) if duty is None else duty.compute(end,idx,n)
            A=np.concatenate((A,values.T))
        if return_features:return s,H,A,idx,meta
        reg=ridge(np.column_stack((H,A)),Y,w,alpha)
    else:
        if return_features:return s,H,np.empty((len(X),0)),idx,meta
        reg=base
    return dict(k='v11',s=s,idx=idx,base=base,meta=meta,q=[],reg=reg)

