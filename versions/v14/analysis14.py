"""Paired comparisons at thresholds selected from fixed checkpoint grids."""
from summary14 import *
from extras14 import iterate
from stress14 import checks
import statistics as st
import math
mainOrder=['compact','guard','short','pure','tiny','branch','free','inherit','slim','share','shareS','grow','wide','moments','all']
addOrder=['compact','clean7','memory','memory0','six','ridge7','share','moments','all']
def extra_clock():
    clocks={k:defaultdict(list) for k in ('stream','cold')}
    for r in loadcsv('extra_times14'):
        clocks['stream' if r['series']=='1' else 'cold'][key(r)].append(float(r['ms']))
    assert all(len(t)==7 for v in clocks.values() for t in v.values())
    return {k:{a:st.median(z) for a,z in v.items()} for k,v in clocks.items()}
def stamp(k,n,t):return t.get((k,n,audit[0])) is not None
def solveCold(k,r):
    if k in ['share','shareS','grow','wide']:return 2
    if k in ['moments','all','ridge7']:return 1
    return r['globalFits']
def interval(a,b,numeric,median,idx,diff=False):
    x=np.array([r[numeric] for r in a]);y=np.array([r[numeric] for r in b])
    if not diff and np.any(y<=0):return (None,None,None)
    fun=np.median if median else np.mean
    def cmp(x,y):
        x,y=fun(x,axis=-1),fun(y,axis=-1)
        return 100*(x-y if diff else (x/y)-1)
    lo,hi=np.quantile(cmp(x[idx],y[idx]),[.025,.975])
    return float(cmp(x,y)),float(lo),float(hi)
def summarize(calc=True):
    if calc:
        p,h=compute_power()
        save('freq14',[dict(k=k,n=n,seed=s,rate=rate,power=x) for (k,n,s,rate),x in h.items()])
    else:
        p={key(t):{f:float(u) for f,u in t.items() if f not in ('k','n','seed')} for t in loadcsv('power14')}
        h={(x['k'],int(x['n']),int(x['seed']),float(x['rate'])):float(x['power']) for x in loadcsv('freq14')}
    a=raw_extra();main=timer();extra=extra_clock()
    cv=loadcsv('cv14')
    allrows=[];targets=[];pairs=[];summary=[];groups={};updates=[]
    for batch,order0,tm in [('main',mainOrder+controls,main),('second',addOrder,extra)]:
        for k in order0:
            for j,n in enumerate(sizes12):
                g=[]
                for v in a[k,n]:
                    ident=key(v);s=v['seed']
                    z=dict(v,batch=batch,stream=tm['stream'][ident],cold=tm['cold'].get(ident),coldFits=solveCold(k,v))
                    z['plain']=tm.get('plain',{}).get(ident)
                    z['skipRate']=v['skipped']/max(1,v['visits'])
                    z['holdRate']=v['held']/max(1,v['active'])
                    z['writeRate']=v['writes']/max(1,v['active'])
                    if k not in controls:
                        z.update({f:p[ident][f] for f in ('power','energy','leak','ups','restore','lat','deep','base')})
                        for freq in (.78125,10,100,1000):z['hz'+str(freq)]=h[k,n,s,freq]
                    g.append(z);allrows.append(z)
                groups[batch,k,n]=g
                assert len(g)==20 and all(v['stream']>0 for v in g)
                r=dict(batch=batch,k=k,n=n,pubs=j+1,
                     hits83=sum(t['ba']>=.83 for t in g),hits84=sum(t['ba']>=.84 for t in g),hits85=sum(t['ba']>=.85 for t in g),
                     timesCorrected=sum(t['emergency']>0 for t in g))
                r['cv']=avg([v for v in cv if int(v['n'])==n and v['k']==k],'ba') if k in checks and n in [512,768,1024,2048] else None
                for f in ('ba avg installed globalFits coldFits localSolves emergency visits skipped active writes freeze reactivate held coeffRows skipRate holdRate writeRate power energy leak ups restore lat deep base hz0.78125 hz10 hz100 hz1000').split():
                    r[f]=avg(g,f) if f in g[0] else None
                for f in ['stream','cold','plain']:
                    r[f]=st.median(t[f] for t in g) if g[0][f] is not None else None
                summary.append(r)
                for goal in [83,84,85]:
                    if n==first(goal,a,k):
                        assert r['cold'] is not None
                        targets.append(dict(goal=goal,**r))
        for x in [r for r in targets if r['batch']==batch and r['k'] not in controls]:
            for y in [v for v in targets if v['batch']==batch and v['goal']==x['goal'] and v['k'] not in controls and x['k']!=v['k']]:
                if x['k'] not in ['compact','guard','pure','short','branch','memory','memory0','clean7','six','ridge7','inherit','free']:continue
                g=groups[batch,x['k'],x['n']];b=groups[batch,y['k'],y['n']]
                assert [r['seed'] for r in g]==[r['seed'] for r in b]==audit
                ids=np.random.default_rng(1431+x['goal']).integers(0,20,(5000,20))
                z=dict(batch=batch,goal=x['goal'],k=x['k'],n=x['n'],ref=y['k'],m=y['n'])
                for f in ('ba','power','stream','cold','avg'):
                    z[f],z[f+'Lo'],z[f+'Hi']=interval(g,b,f,f in ('stream','cold'),ids,f=='ba')
                pairs.append(z)
    save('detail14',[{f:r.get(f) for f in allrows[0]} for r in allrows]);save('summary14',summary)
    save('targets14',targets);save('pairs14',pairs)
    move=loadcsv('shift14')+loadcsv('shiftExtra')
    shifts=[]
    for k in checks+extras:
        g=[v for v in move if v['k']==k and v['order']=='mixed'];b=[v for v in move if v['k']==k and v['order']=='subjects']
        assert [int(t['seed']) for t in g]==[int(t['seed']) for t in b]==audit
        shifts.append(dict(k=k,preMixed=avg(g,'preBA'),preSubject=avg(b,'preBA'),finalMixed=avg(g,'heldBA'),
                   finalSubject=avg(b,'heldBA'),change=100*(avg(b,'heldBA')-avg(g,'heldBA')),solves=avg(b,'solves')))
    save('orders14',shifts)
    # Paired deletion of emergency fit or freeze/skip rule. Fixed scale, same clock run.
    tests=[]
    for batch,k,ref in [('main','guard','pure'),('main','guard','nofreeze'),('main','guard','noskip'),
               ('main','pure','always'),('second','compact','clean7'),('second','memory','memory0'),
               ('second','memory','compact'),('second','compact','ridge7')]:
        for n in sizes12:
            x=groups[batch,k,n];y=groups[batch,ref,n]
            ids=np.random.default_rng(7422+n).integers(0,20,(5000,20))
            row=dict(batch=batch,k=k,ref=ref,n=n)
            for f in ['ba','stream']:
                row[f],row[f+'Lo'],row[f+'Hi']=interval(x,y,f,f=='stream',ids,f=='ba')
            tests.append(row)
    save('ablation14',tests)
    return dict(main=mainOrder,second=addOrder,controls=controls,levels=sizes12,rows=summary,targets=targets,pairs=pairs,shift=shifts,tests=tests)
if __name__=='__main__':
    d=summarize()
    for x in d['targets']:
        if x['goal']==84 and x['k'] not in controls:
            print(x['batch'],x['k'],x['n'],x['hits84'],*[round(x[f],4) for f in 'ba globalFits localSolves cold stream power avg skipRate holdRate'.split()])

