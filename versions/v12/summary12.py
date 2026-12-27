"""Pair all 20 repeated training draws by exact model, training size and seed."""
from wake import *
import statistics as st
import math
def csvread(k):
    with open('results/'+k+'.csv',encoding='utf8',newline='') as f:return list(csv.DictReader(f))
def array(name):return json.loads(Path('results/'+name+'.json').read_text('utf8'))
def key(r):return r['k'],int(r['n']),int(r['seed'])
def mean(g,k):return st.mean(v[k] for v in g)
def stats():
    ts=defaultdict(list)
    for z in csvread('time12'):ts[key(z)].append(z)
    assert len(ts)==len(versions)*len(sizes12)*20 and all(len(v)==3 for v in ts.values())
    test=csvread('check12');assert len(test)==480 and not any(int(z['overflow']) for z in test)
    main=[];groups=defaultdict(list);profiles=defaultdict(list)
    for part in ('0','5','10','15'):
        y=csvread('run'+part);h=array('hist'+part);cost=array('energy'+part)
        assert len(y)==len(h)==len(cost)==720
        for m,v,c in zip(y,h,cost):
            a=key(c);k,n,s=a;g=a[:2]
            assert a==key(m)==key(v) and abs(c['qba']-float(m['qba']))<1e-12 and not c['overflow']
            assert sum(v['hist'])==2947 and abs(sum(i*x for i,x in enumerate(v['hist']))/2947-c['avg'])<1e-8
            assert abs(c['nJ']-sum(q1['nJ'] for q1 in c['parts'].values()))<1e-10
            assert abs(c['leak']-sum(q1['leak'] for q1 in c['parts'].values()))<1e-10
            assert abs(c['power']-c['leak']-c['nJ']/100)<1e-9
            assert all(int(t['installed'])==c['installed'] for t in ts[a])
            r={f:c[f] for f in ('k','n','seed','qba','installed','probes','avg','p90','idle','zones','wakes','bonus','mult','nJ','leak','power','overhead','standby','transition')}
            for u in ('detect','select','join','flag','enable','work'):
                r[u]=c['parts'].get(u,{}).get('nJ',0.)
            r['ms']=st.median(float(u['ms']) for u in ts[a])
            r['overpower']=r['standby']+r['overhead']/100
            groups[g].append(r);profiles[g].append(v);main.append(r)
    assert len(set(map(key,main)))==len(ts)==len(main)
    save('combined12',main)
    rows=[];classrows=[]
    for k in versions:
      for n in sizes12:
        g=groups[k,n];p=profiles[k,n]
        assert [u['seed'] for u in g]==audit
        scores=[v['qba'] for v in g];times=[v['ms'] for v in g]
        hist=np.sum([v['hist'] for v in p],axis=0)
        p90=int(np.searchsorted(hist.cumsum(),.90*hist.sum()))
        md=dict(k=k,n=n,ba=st.mean(scores),sd=st.stdev(scores),success=sorted(scores)[4],
            hits84=sum(s>=.84 for s in scores),hits85=sum(s>=.85 for s in scores),ms=st.median(times),
            p90=p90,hold=st.mean(float(i['qba']) for i in test if int(i['n'])==n and i['k']==k) if n in [512,1024] else None)
        for f in 'installed probes avg idle zones wakes bonus mult nJ leak power overhead standby transition overpower detect select join flag enable work'.split():
            md[f]=mean(g,f)
        for z in ['recall','classes','zones']:
            md['per_'+z]=np.mean([v[z] for v in p],0).tolist()
        md['scores']=scores;md['hist']=hist[:int(np.max(np.nonzero(hist)))+1].tolist()
        rows.append(md)
        for c,(act,rec) in enumerate(zip(md['per_classes'],md['per_recall'])):
            classrows.append(dict(k=k,n=n,label=c,avg=act,recall=rec))
    save('summary12',rows);save('classes12',classrows)
    goals=[]
    for goal in range(78,90):
        for k in versions:
            r=next((r for r in rows if r['k']==k and r['success']>=goal/100),{})
            goals.append(dict(goal=goal,k=k,**{z:r.get(z) for z in 'n ba avg installed idle ms nJ overhead power'.split()}))
    save('goals12',goals)
    pairs=[]
    for k,ref in [('local','single'),('local','v11'),('wide','light'),('lean','v11'),('expert','local'),('leanx','lean'),('widex','wide'),('local','bare'),('local','trim')]:
        for n in sizes12:
            a,b=groups[k,n],groups[ref,n]
            rng=np.random.default_rng(7277+n);ix=rng.integers(0,20,(5000,20))
            z=dict(k=k,ref=ref,n=n)
            for f in ['qba','avg','ms','nJ','power']:
                fun=np.median if f=='ms' else np.mean
                x,y=[np.array([t[f] for t in g]) for g in [a,b]]
                compare=lambda x,y:100*(x-y) if f=='qba' else 100*(1-x/y)
                if f=='avg' and not y.any():continue
                z[f]=float(compare(fun(x),fun(y)))
                l,h=np.quantile(compare(fun(x[ix],1),fun(y[ix],1)),[.025,.975])
                z[f+'Lo']=float(l);z[f+'Hi']=float(h)
            pairs.append(z)
    save('paired12',[{f:r.get(f) for f in pairs[0]} for r in pairs])
    return dict(rows=rows,pairs=pairs,levels=sizes12,methods=versions)
def traces():
    # Use real, ordered test inputs. No label or other channel enters a decision.
    seed=audit[0];out=[]
    A=read('har');sub=A['group'][A['test']].astype(int).tolist()
    for n in [512,768,1024]:
        X,Y,w,T,t,c=split('har',seed,n,'equal')
        for track,k in [('orig',key) for key in ['local','lean','wide','expert','leanx','widex']]+[('alt',key) for key in ['local','lean','wide','widex']]:
            m=train(k,X,Y,w,seed,alpha=.01 if track=='alt' else .03)
            y,raw,g,on,H,score=predict12(k,m,T,teststarts(),seed=751+seed)
            assert np.array_equal(on,H[:,10:]>=int(q(threshold)))
            assert np.array_equal(g,on.astype(int)@np.array(m['meta']['counts']))
            out.append(dict(k=k,n=n,track=track,seed=seed,counts=m['meta']['counts'],d=H[:,10:].tolist(),p=y.astype(int).tolist()))
    traces=dict(views=out,truth=t.astype(int).tolist(),subject=sub,cut=int(q(threshold)))
    Path('results/trace12.json').write_text(json.dumps(traces,separators=(',',':')),encoding='utf8')
    return traces
if __name__=='__main__':
    for r in stats()['rows']:
        if r['n'] in (512,1024):print(r['k'],r['n'],*[round(r[f],4) for f in 'ba hits84 hits85 avg ms nJ overhead power'.split()])
    traces()

