from finish15 import *
import tables15
import limit15
def finaldata():
    a,b=datasets()
    timings=defaultdict(list)
    for r in loadcsv('compare15_ms'):
        timings[r['k'],int(r['n']),int(r['seed']),r['mode']].append(float(r['ms']))
    assert len(timings)==760 and all(len(v)==9 for v in timings.values())
    weights={}
    freq=[.78125,1,10,100,1000];start=teststarts()
    for tag in ['hw15_0','hw15_5','hw15_10','hw15_15','limits15_hw','extra15_hw']:
        maskfile=tag.replace('hw15_','gates15_').replace('_hw','_masks')
        masks=np.load('results/'+maskfile+'.npz')['mask']
        records=json.loads(Path('results/'+tag+'.json').read_text())
        assert len(masks)==len(records);cache={}
        for mask,r in zip(masks,records):
            if r['k'] not in focus+minus:continue
            sig=mask.tobytes()
            if sig not in cache:cache[sig]=P.Sequence(mask,start)
            r['domains']=P.domains(r);obs=cache[sig]
            j=r['k'],r['n'],r['seed']
            assert abs(a[j[0],j[1]][audit.index(j[2])]['ba']-r['ba'])<1.e-10
            weights[j]={str(x):P.replay(r,obs,replace(P.base,rate=x))['power'] for x in freq}
    results=[];detail=[];charts=[];paired=[];drift=[];confirm=[];ref={}
    allOld=loadcsv('compact15')+loadcsv('raw15_order')+loadcsv('raw15_blocked')
    for k in focus+minus:
        n0=gettarget(b,k) if k in focus else 768
        if k in focus:
            for n in sizes12:charts.append(dict(k=k,n=n,ba=avg(b[k,n],'ba'),hits=hit(b[k,n])))
            for n in [768,2048]:
                g=[r for r in allOld if r['k']==k and r.get('order','grouped')=='grouped' and int(r['n'])==n]
                if len(g)==20:drift.append(dict(k=k,n=n,mix=avg(a[k,n],'ba'),mixedHits=hit(a[k,n]),grouped=avg(g,'ba'),passed=sum(float(x['ba'])>=.84 for x in g)))
            d=[float(v['ba']) for v in loadcsv('limits15_D') if v['k']==k and v['n']=='768']
            confirm.append(dict(k=k,ba=st.mean(d) if d else None,hits=sum(x>=.84 for x in d) if d else None))
        for n in sorted({768,n0}):
            x=a[k,n];y=b[k,n]
            info=dict(k=k,model=names()[k],n=n,target=(n==n0),pubs=sizes12.index(n)+1,
                      ba=avg(y,'ba'),hits=hit(y),old=avg(x,'ba'),oldHits=hit(x))
            for f in ['avg','live','bonus','solve','smallSolves','rank1','born','dead','sent','silent','visits','requested','stored','tested','localStep','awake','kept','localWrites','writes','sumRows']:
                info[f]=avg(x,f)
            data={}
            for metric in ['stream','once']+[str(v) for v in freq]:
                values=np.array([median(timings[k,n,s,metric]) if metric in ['stream','once'] else weights[k,n,s][metric] for s in audit])
                info[metric]=median(values) if metric in ['stream','once'] else float(values.mean())
                data[metric]=values
            for i,s in enumerate(audit):detail.append(dict(k=k,n=n,seed=s,**{f:t[i] for f,t in data.items()}))
            results.append(info);ref[k,n]=data
    for k in ('mini3','mini2','h3'):
        for same in [0,1]:
            for other in (focus+minus if same else focus):
                if other==k:continue
                n=768 if same else gettarget(b,other)
                p=dict(k=k,ref=other,n=n,same=same)
                for f in ['ba','stream','once','10']:
                    if f=='ba':
                        x,y=(np.array([v['ba'] for v in r]) for r in [b[k,768],b[other,n]])
                    else:x,y=ref[k,768][f],ref[other,n][f]
                    ag=np.median if f in ('stream','once') else np.mean
                    ix=np.random.default_rng(4161).integers(0,len(x),(5000,len(x)))
                    def diff(x,y):
                        u,v=ag(x,axis=-1),ag(y,axis=-1)
                        return 100*(u-v if f=='ba' else u/v-1)
                    p[f]=float(diff(x,y));p[f+'Lo'],p[f+'Hi']=np.percentile(diff(x[ix],y[ix]),[2.5,97.5]).tolist()
                paired.append(p)
    for z,t in [('final',results),('cpu',detail),('rates',charts),('delta',paired),('sequence',drift),('last',confirm)]:save(z+'15',t)
    return dict(rows=results,curve=charts,stress=drift,confirm=confirm,labels=names(),main=focus,minus=minus,sizes=sizes12,seeds=audit,
            trace=json.loads(Path('results/compact15.json').read_text()),ids=bank15(16).reshape(5,-1).tolist())
if __name__=='__main__':
    extend()
    obj=finaldata()
    for r in obj['rows']:
        if r['target']:print(r['k'],r['n'],r['hits'],*[round(r[f],5) for f in ['ba','stream','once','10']])

