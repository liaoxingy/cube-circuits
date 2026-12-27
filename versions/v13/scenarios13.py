"""Sensitivity and per-subject replay. Reordering changes only the extra sleep scheduling
in the energy estimate: the measured base operator activity is held fixed."""
from summary13 import *
rates=[.78125,10,100,1000,10000]
profiles={'low':replace(W.base,rail=.25,pjbit=5,bus=80,current=4,residual=.01,static=.002,keep=1,check=.01),
          'base':W.base,
          'high':replace(W.base,rail=1,pjbit=100,bus=5,current=.5,residual=.2,static=.02,keep=10,check=.1)}
def coarse(r,c=W.base,dwell=1000.):
    # Optimistic alternative: gate all data paths between periodic inferences.
    # Clock-enable proxy stays on. All trained weights and stored constants are backed up.
    pf=sum(r['costs'][k]['pF']*v for k,v in r['instances'].items())
    params=sum(v for k,v in r['instances'].items() if k.split('.')[-1] in ['compare','offset','weight'])
    always=r['parts']['enable']['leak'];leak=r['leak']-always
    d=dict(leak=leak,pf=pf,words=(18*params+31)//32)
    ramp,restore,dt,cut,h,hold=W.price(d,c)
    fraction=(dwell+dt)*c.rate/1e6
    assert fraction<1
    power=r['leak']-cut*(1-fraction)+hold+(r['nJ']+ramp+restore+c.entry+c.check)*c.rate/1000
    return dict(coarse=power,fullLatency=dt,fullRise=ramp,fullRestore=restore)
def analyze(pack):
    bills,pred,seq,mixed,y,sub=pack
    table=points(trials())
    out=[];whole=[];hardware=[];videos=[]
    for goal,k,n in table:
        dk=tails.get(k,k);group=[bills[dk,n,s] for s in audit]
        v=[coarse(r) for r in group]
        whole.append(dict(goal=goal,k=k,n=n,**{a:mean(v,a) for a in v[0]}))
        if k in baseline:continue
        for r in group:
            for d in r['domains']:
                a,b,delay,cut,h,hold=W.price(d,W.base)
                hardware.append(dict(goal=goal,k=k,n=n,seed=r['seed'],**d,riseNJs=a,restoreNJs=b,delayUS=delay,cutUW=cut,breakevenSlots=h,retentionUW=hold))
        for tag,c0 in profiles.items():
            for rate in rates:
                for policy in ('history','direct','timeout'):
                    c=replace(c0,rate=rate,policy=policy)
                    for reorder,series0 in [('file',seq),('shuffle',mixed)]:
                        x=[];tim=[]
                        for r in group:
                            v,lat=W.replay(r,series0[n,r['seed']],c,True)
                            x.append(v);tim.append(lat)
                        d=np.concatenate(tim)
                        out.append(dict(goal=goal,k=k,n=n,profile=tag,rate=rate,policy=policy,order=reorder,
                           **{f:mean(x,f) for f in ['power','leak','energy','ups','deep','deepFrac','entry','rise','restore','controller','bits','backup','gross','basePower']},
                           lat=d.mean(),p99=float(np.quantile(d,.99)),worst=d.max(),delayed=float((d>0).mean()),
                           over=int((d>1e6/c.rate).sum())))
        r=group[0]
        videos.append(dict(k=k,n=n,goal=goal,seed=audit[0],counts=r['counts'],domains=r['domains'],
             active=seq[n,audit[0]].mask.tolist(),pred=pred[dk,n,audit[0]].tolist()))
    save('sensitivity13',out);save('whole13',whole);save('domains13',hardware)
    info=dict(truth=y.astype(int).tolist(),subject=sub.tolist(),views=videos,profiles={k:asdict(v) for k,v in profiles.items()})
    Path('results/replay13.json').write_text(json.dumps(info,separators=(',',':')),encoding='utf8')
    return out,whole,info
if __name__=='__main__':
    rows,whole,z=analyze(series())
    for x in rows:
        if x['profile']=='base' and x['k']=='share' and x['goal']==84 and x['policy']=='history':
            print(x['rate'],x['order'],*[round(x[f],4) for f in ['power','basePower','lat','ups','deep','worst']])
    for x in whole:
        if x['goal']==84:print(x['k'],round(x['coarse'],3),round(x['fullLatency'],3))

