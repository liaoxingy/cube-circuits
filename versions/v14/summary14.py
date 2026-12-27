"""Aggregate runs only after the timings are closed. Matched precision uses
the minimum published sample tier with >=16 successes out of 20 paired draws."""
from timing14 import *
from extra_time14 import extras,raw_extra,first,all_extra
import power13 as W
def avg(g,k):return st.mean(float(v[k]) for v in g)
def readcsv(path):
    with open(path,'r',encoding='utf8',newline='') as f:return list(csv.DictReader(f))
def timer():
    durations={}
    for kind,rep in [('stream',7),('cold',7),('plain',3)]:
        ts=defaultdict(list)
        for r in loadcsv(kind+'14'):ts[key(r)].append(float(r['ms']))
        assert all(len(v)==rep for v in ts.values())
        durations[kind]={a:float(st.median(v)) for a,v in ts.items()}
    return durations
def compute_power():
    rows={};more={}
    S=teststarts()
    A=read('har');y=A['y'][A['test']]
    prev={key(r):r for r in readcsv('previous/detail13.csv')}
    powers=[];sequences={}
    for part in ['0','5','10','15','x0','x5','x10','x15']:
        hardware=json.loads(Path('results/hardware'+part+'.json').read_text('utf8'))
        with np.load('results/windows'+part+'.npz') as f:flags=f['mask'];pr=f['pred']
        assert len(pr)==len(flags)==len(hardware)==(225 if part.startswith('x') else 630)
        for r,b,p in zip(hardware,flags,pr):
            k,n,s=ident=key(r)
            assert not r['overflow'] and abs(metrics('har',y,p)['ba']-r['ba'])<1.e-10
            assert abs(r['nJ']-sum(v['nJ'] for v in r['parts'].values()))<1.e-9
            assert abs(r['leak']-sum(v['leak'] for v in r['parts'].values()))<1.e-9
            if k in ['moments','all']:
                e=dict(power=r['power'],energy=r['nJ'],leak=r['leak'],deep=0,rise=0,restore=0,lat=0,ups=0)
            else:
                assert np.allclose(((b[:,None]>>np.arange(5))%2@np.array(r['counts'])).mean(),r['avg'])
                r['domains']=W.domains(r)
                cluster=(s,n if k in baseline14 else 128)
                if cluster not in sequences:sequences[cluster]=W.Sequence(b,S)
                seq=sequences[cluster];assert np.array_equal(seq.mask,b)
                e=W.replay(r,seq)
                assert e['over']==0
            for z in ([k,'wide'] if k=='share' else [k]):
                a=(z,n,s)
                g=dict(k=z,n=n,seed=s,base=r['power'],**{f:e[f] for f in ['power','energy','leak','deep','rise','restore','lat','ups']})
                if z=='wide':g.update(power=r['power'],energy=r['nJ'],leak=r['leak'],deep=0,rise=0,restore=0,lat=0,ups=0)
                assert a not in rows
                rows[a]=g;powers.append(g)
                if z in baseline14:
                    old=prev[a]
                    assert abs(r['ba']-float(old['ba']))<1e-9 and abs(g['power']-float(old['power']))<1e-8
            if k in routes or k in extras:
                for freq in (.78125,10.,100.,1000.):
                    v=e if freq==10. else W.replay(r,seq,replace(W.base,rate=freq))
                    more[k,n,s,freq]=v['power']
            elif k in ['share','shareS','grow']:
                for freq in (.78125,10.,100.,1000.):
                    more[k,n,s,freq]=W.replay(r,seq,replace(W.base,rate=freq))['power']
                    if k=='share':more['wide',n,s,freq]=r['leak']+r['nJ']*freq/1000
            else:
                for freq in (.78125,10.,100.,1000.):
                    more[k,n,s,freq]=r['leak']+r['nJ']*freq/1000
    save('power14',powers)
    return rows,more
def do_power():
    p,h=compute_power()
    save('freq14',[dict(k=k,n=n,seed=s,rate=rate,power=x) for (k,n,s,rate),x in h.items()])
    a=raw14()
    for goal,k,n in points14(a,goals=(84,)):
        if k in controls:continue
        g=a[k,n]
        print(k,n,round(avg(g,'ba')*100,2),round(st.mean(p[k,n,s]['power'] for s in audit),3),
          *[round(avg(g,f),2) for f in ['avg','globalFits','visits','skipped','active','held','writes','reactivate']])

