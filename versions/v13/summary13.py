from timing13 import *
import power13 as W
from dataclasses import replace,asdict
def mean(g,k):return st.mean(float(x[k]) for x in g)
def ident(x):return x['k'],int(x['n']),int(x['seed'])
def readcsv(path):
    with open(path,encoding='utf8',newline='') as f:return list(csv.DictReader(f))
def clocks():
    times={}
    for f,count in [('grid',3),('matched',11),('native',11)]:
        u=defaultdict(list)
        for r in loadcsv(f+'13'):u[ident(r)].append(float(r['ms']))
        assert all(len(v)==count for v in u.values())
        times[f]={k:st.median(v) for k,v in u.items()}
    return times
def series():
    bills={};mask={};pred={};ds=read('har')
    y=ds['y'][ds['test']];sub=ds['group'][ds['test']]
    start=teststarts()
    rng=np.random.default_rng(6037);shuffle=np.arange(len(y))
    for person in np.unique(sub):
        idx=np.flatnonzero(sub==person)
        shuffle[idx]=rng.permutation(idx)
    assert np.array_equal(sub,sub[shuffle])
    for part in ('0','5','10','15'):
        with np.load('results/windows'+part+'.npz') as z:
            allmask=z['mask'];allpred=z['pred']
        raw=json.loads(Path('results/bill'+part+'.json').read_text())
        assert len(allmask)==len(allpred)==len(raw)==450
        for r,a,p in zip(raw,allmask,allpred):
            k,n,s=key=ident(r);assert key not in bills
            assert abs(r['ba']-metrics('har',y,p)['ba'])<1.e-10
            assert abs(sum(e['nJ'] for e in r['parts'].values())-r['nJ'])<1.e-9
            assert abs(sum(e['leak'] for e in r['parts'].values())-r['leak'])<1.e-9
            bills[key]=r;pred[key]=p
            if k in models or k in ('wide','local'):
                r['domains']=W.domains(r)
                m=np.array([(a&(1<<j))!=0 for j in range(5)]).T
                assert abs((m@np.array(r['counts'])).mean()-r['avg'])<1.e-9
                if (n,s) in mask:assert np.array_equal(mask[n,s],a)
                mask[n,s]=a
    seq={(n,s):W.Sequence(v,start) for (n,s),v in mask.items()}
    mixed={(n,s):W.Sequence(v[shuffle],start) for (n,s),v in mask.items()}
    return bills,pred,seq,mixed,y,sub

def off(r,N=2947):
    v=dict(power=r['power'],leak=r['leak'],energy=r['nJ'],deep=0,deepFrac=0,rise=0,restore=0,
        entry=0,controller=0,backup=0,gross=0,ups=0,woken=0,lat=0,maxDelay=0,bits=0,over=0,events=0,basePower=r['power'])
    return v,np.zeros(N)
def metrics_group(g,delays,delays2):
    dd=np.concatenate(delays);hot=dd[dd>0];zz=np.concatenate(delays2)
    p=dict(n=g[0]['n'],k=g[0]['k'],ms=st.median(x['ms'] for x in g),first=st.median(x['first'] for x in g),
        native=st.median(x['native'] for x in g),nativeD=st.median(x['nativeD'] for x in g),
        denseTime=st.median(x['denseTime'] for x in g),maxDelay=max(dd),p99=float(np.quantile(dd,.99)),
        p95=float(np.quantile(dd,.95)),affected=float(len(hot)/len(dd)),conditional=float(hot.mean()) if len(hot) else 0.,
        p99hot=float(np.quantile(hot,.99)) if len(hot) else 0.,shuffle99=float(np.quantile(zz,.99)),
        hits84=sum(x['ba']>=.84 for x in g),hits85=sum(x['ba']>=.85 for x in g))
    for f in 'ba avg installed cells dense probes power leak energy deep deepFrac rise restore entry controller backup gross ups lat bits basePower initial nJ static shuffle shuffleLat shuffleUps direct timeout over events'.split():
        p[f]=mean(g,f)
    p['scores']=[x['ba'] for x in g]
    return p
def assemble(pack):
    bills,pred,seq,mixed,y,sub=pack;tm=clocks();training=trials();cv=loadcsv('cv13')
    prev={(v['k'],int(v['n'])):v for v in readcsv('previous/adjusted12.csv')}
    data=[];sets=[];pool={}
    for k in cases:
        for n in sizes12:
            dk=tails.get(k,k);g=[];la=[];la2=[]
            for r in training[k,n]:
                _,_,s=key=ident(r)
                bill=bills[dk,n,s]
                assert abs(r['ba']-bill['ba'])<1.e-9 and abs(r['avg']-bill['avg'])<1.e-9
                if k in baseline:
                    v,ln=off(bill)
                    sh=dr=tmout=v;ls=ln
                else:
                    v,ln=W.replay(bill,seq[n,s],details=True)
                    sh,ls=W.replay(bill,mixed[n,s],details=True)
                    dr=W.replay(bill,seq[n,s],replace(W.base,policy='direct'))
                    tmout=W.replay(bill,seq[n,s],replace(W.base,policy='timeout'))
                assert v['over']==0
                t=tm['grid'][key]
                z=dict(r,**v,initial=bill['power'],static=bill['leak'],nJ=bill['nJ'],
                       shuffle=sh['power'],shuffleLat=sh['lat'],shuffleUps=sh['ups'],
                       direct=dr['power'],timeout=tmout['power'],ms=tm['matched'].get(key,t),first=t,
                       native=tm['native'].get(key,0),nativeD=tm['native'].get((k+'D',n,s),0),
                       denseTime=tm['matched'].get((k+'D',n,s),0))
                g.append(z);la.append(ln);la2.append(ls);data.append(z)
            p=metrics_group(g,la,la2);pool[k,n]=g
            p['cv']=mean([j for j in cv if int(j['n'])==n and j['k']==dk],'ba') if n in [512,768,1024] else None
            p['timed']=(k,n,audit[0]) in tm['matched']
            if dk in baseline:
                a=prev[dk,n]
                for f in ['ba','avg','installed','nJ']:
                    assert abs(float(a[f])-p[f])<1e-8,(dk,n,f)
                assert abs(p['initial']-float(a['power']))<1e-9
            sets.append(p)
    save('detail13',data);save('summary13',sets)
    targets=[];pairs=[]
    for goal,k,n in points(training):
        row=next(v for v in sets if v['k']==k and v['n']==n)
        assert row['timed'] and row['native']>0
        targets.append(dict(goal=goal,**{f:y for f,y in row.items() if f!='scores'}))
        if k in baseline:continue
        for target,ref,m in points(training):
            if goal!=target or k==ref:continue
            g,b=pool[k,n],pool[ref,m]
            assert [x['seed'] for x in g]==[x['seed'] for x in b]==audit
            d=dict(goal=goal,k=k,n=n,ref=ref,m=m)
            ids=np.random.default_rng(13077+goal).integers(0,len(audit),(5000,len(audit)))
            for f in ['ba','avg','cells','ms','native','energy','power','shuffle']:
                a,u=[np.array([x[f] for x in z]) for z in [g,b]]
                def diff(x,y):
                    fun=np.median if f in ('ms','native') else np.mean
                    x,y=fun(x,axis=-1),fun(y,axis=-1)
                    return 100*(x-y) if f=='ba' else 100*(x/y-1)
                d[f]=float(diff(a,u));d[f+'Lo'],d[f+'Hi']=np.quantile(diff(a[ids],u[ids]),[.025,.975]).tolist()
            pairs.append(d)
    save('targets13',targets);save('pairs13',pairs)
    return sets,targets,pairs
if __name__=='__main__':
    data,goals,effects=assemble(series())
    for x in goals:
        print(x['goal'],x['k'],x['n'],*[round(x[f],4) for f in 'ba avg installed ms first denseTime cells nJ energy basePower power deep ups lat p99 maxDelay shuffle'.split()])

