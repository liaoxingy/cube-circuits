"""Secondary sensitivity: a common 1 ms execution allowance every 100 ms.
Coarse policy restores a full datapath. Zoned policy can leave unused banks off.
Use only when fixed idle gaps are guaranteed. Wake latency is extra, not part of 1 ms."""
from scenarios13 import *
def gated(r,seq,c=W.base,dwell=1000.):
    assert len(r['domains'])>0
    totals=dict(ramp=0.,restore=0.,entry=0.,control=0.,standby=0.,ret=0.,saved=0.)
    always=r['parts']['enable']['leak'];N=seq.N
    pf=sum(r['costs'][k]['pF']*v for k,v in r['instances'].items())
    params=sum(v for k,v in r['instances'].items() if k.split('.')[-1] in ['compare','offset','weight'])
    baseparams=params-sum(d['params'] for d in r['domains'])
    shared=dict(j=-1,leak=r['leak']-always-sum(d['leak'] for d in r['domains']),
       pf=pf-sum(d['pf'] for d in r['domains']),words=(18*baseparams+31)//32)
    assert shared['leak']>0 and shared['pf']>0 and baseparams>0
    parts=[shared]+r['domains']
    allOn=dwell+sum(W.price(d,c)[2] for d in parts)
    assert allOn<1.e6/c.rate
    delays=np.zeros(N);count=0
    for d in parts:
        a,b,t,cut,h,hold=W.price(d,c);j=d['j']
        use=(seq.mask&(1<<j))!=0 if j>=0 else np.ones(N,dtype=bool)
        p=use.mean()
        # A local decision compares the bill for one wake with the guaranteed quiet gap.
        # If the gap is too short, retain in light state. No future signal is needed.
        shut=cut*(1.e6/c.rate-allOn)/1000 > a+b+c.entry
        totals['control']+=c.check
        totals['ret']+=hold
        if not shut:continue
        count+=1
        totals['saved']+=cut*(1-p*allOn*c.rate/1.e6)
        totals['ramp']+=p*a;totals['restore']+=p*b;totals['entry']+=p*c.entry
        delays[use]+=t
    dyn=r['nJ']+sum(totals[x] for x in ['ramp','restore','entry','control'])
    totals['standby']=r['leak']-totals['saved']+totals['ret']
    return dict(**totals,zoned=totals['standby']+dyn*c.rate/1000,numOff=count,installed=len(parts),energy=dyn),delays
def compare(pack):
    bills,pred,seq,mixed,y,sub=pack;rows=[];aggregate=[]
    for goal,k,n in points(trials()):
        group=[];lat=[]
        for seed in audit:
            r=bills[tails.get(k,k),n,seed];v=coarse(r)
            if k not in baseline:
                u,t=gated(r,seq[n,seed])
            else:
                u=dict(zoned=v['coarse'],numOff=1,installed=1)
                t=np.full(len(y),v['fullLatency'])
            row=dict(goal=goal,k=k,n=n,seed=seed,**v,**u)
            rows.append(row);group.append(row);lat.append(t)
        z=np.concatenate(lat)
        aggregate.append(dict(goal=goal,k=k,n=n,**{f:mean(group,f) for f in ['coarse','fullLatency','fullRise','fullRestore','zoned','numOff','installed']},delay=z.mean(),p99=np.quantile(z,.99),worst=z.max()))
    save('periodic13',[{k:v.get(k) for k in rows[0]} for v in rows])
    save('slots13',aggregate)
    return aggregate
if __name__=='__main__':
    for r in compare(series()):
        print(r['goal'],r['k'],*[round(r[f],4) for f in ['coarse','zoned','numOff','installed','delay','p99','worst']])

