"""Per-seed results. All percentages use numerator vs designated baseline.
Power of deployed inference is distinct from incremental CPU training energy."""
from bench15 import *
def avg(g,f):return float(np.mean([float(x[f]) for x in g]))
def median(g):return float(np.median(g))
def timing():
    raw=defaultdict(list)
    for r in loadcsv('times15'):
        raw[r['k'],int(r['n']),int(r['seed']),r['mode']].append(float(r['ms']))
    assert all(len(v)==9 for v in raw.values())
    return {k:median(v) for k,v in raw.items()}
def facts():
    extend()
    a=records15();b=fresh15();t=timing()
    watts={}
    for j in (0,5,10,15):
        for r in loadcsv('bill15_'+str(j)):
            watts[r['k'],int(r['n']),int(r['seed'])]=r
    extras=['energy','leak','restore','ups','lat','0.78125','1','100','1000']
    raw=[];table=[];keys={}
    for k in reported:
        for n in sizes12:
            rows=a[k,n]
            for x in rows:
                s=x['seed'];idx=(k,n,s)
                power=watts.get(idx,{})
                x.update(stream=t[idx+('stream',)],once=t.get(idx+('once',)),power=float(power['power']) if power else None)
                for f in extras:x[f]=float(power[f]) if power else None
                raw.append(x)
            u=b[k,n]
            info=dict(k=k,n=n,label=labels()[k],ba=avg(rows,'ba'),hits=hit(rows),
                 fresh=avg(u,'ba') if u else None,passes=hit(u) if u else None,outputs=sizes12.index(n)+1)
            for f in rows[0]:
                if f in ('seed','k','n','ba'):continue
                info[f]=None if rows[0][f] is None else (median([r[f] for r in rows]) if f in ['stream','once'] else avg(rows,f))
            if k in opts:
                info['requestRate']=info['requested']/(info['visits']*5)
                info['messages']=info['sent']/n
                info['candidate']=info['awake']*(len(bank15(opts[k].code))//5)
            else:info.update(requestRate=None,messages=None,candidate=None)
            table.append(info);keys[k,n]=info
    save('detail15',raw);save('summary15',table)
    tg=[];targets={}
    for tag,g in [('old',a),('fresh',b)]:
        for k in primary15:
            n=gettarget(g,k);targets[tag,k]=n
            if n is not None:tg.append(dict(test=tag,**keys[k,n]))
    save('targets15',tg)
    pairs=[]
    for tag in ('old','fresh','same'):
        for k in ['h3','hybrid','v15']:
            for ref in (reported if tag=='same' else primary15):
                if ref==k:continue
                n=768 if tag=='same' else targets[tag,k]
                m=768 if tag=='same' else targets[tag,ref]
                if not (n and m):continue
                r=dict(test=tag,k=k,n=n,ref=ref,m=m)
                for f in ['ba','stream','once','power']:
                    x,y=(np.array([v[f] for v in z]) for z in (a[k,n],a[ref,m]))
                    if tag=='fresh' and f=='ba':x,y=(np.array([v[f] for v in z]) for z in (b[k,n],b[ref,m]))
                    ix=np.random.default_rng(252689).integers(0,len(x),size=(5000,len(x)))
                    agg=np.median if f in ['stream','once'] else np.mean
                    def delta(x,y):
                        p=agg(x,axis=-1);q=agg(y,axis=-1)
                        return 100*(p-q if f=='ba' else p/q-1)
                    r[f]=float(delta(x,y));r[f+'Lo'],r[f+'Hi']=np.percentile(delta(x[ix],y[ix]),[2.5,97.5]).tolist()
                pairs.append(r)
    save('pairs15',pairs)
    stress=[]
    for tag in ['order','blocked']:
        h=loadcsv('raw15_'+tag)
        for k in dict.fromkeys(x['k'] for x in h):
            if k not in reported:continue
            for n in [768,2048]:
                sub=[x for x in h if x['k']==k and int(x['n'])==n]
                assert len(sub)==20
                stress.append(dict(k=k,n=n,mix=keys[k,n]['ba'],mixedHits=keys[k,n]['hits'],grouped=avg(sub,'ba'),passed=sum(float(x['ba'])>=.84 for x in sub)))
    save('order15',stress)
    valid=[]
    for k in primary15:
        for tag,seeds0 in [('first20',audit),('next40',newseeds),('last60',extraSeeds),('fresh100',counts)]:
            x=[r['ba'] for r in (a if tag=='first20' else b)[k,768] if r['seed'] in seeds0]
            valid.append(dict(k=k,part=tag,n=len(x),hits=sum(v>=.84 for v in x),mean=float(np.mean(x)),std=float(np.std(x,ddof=1)),low=min(x),high=max(x)))
    save('replication15',valid)
    return dict(rows=table,targets=tg,pairs=pairs,order=stress,reps=valid,versions=reported,main=primary15,labels=labels(),sizes=sizes12)
if __name__=='__main__':
    z=facts()
    for t in z['targets']:
        print(t['test'],t['k'],t['n'],*[round(t[f],4) if t[f]!=None else None for f in ['ba','fresh','stream','once','power']])
    print('same 768')
    for v in z['rows']:
        if v['n']==768:print(v['k'],v['hits'],v['passes'],*[round(v[f],4) for f in ['ba','stream','once','power']])

