"""Merge each trained model, gate-level accounting and CPU timing by key."""
from bench11 import *
import statistics as st
def readcsv(name):
    with open('results/'+name+'.csv',encoding='utf8',newline='') as f:return list(csv.DictReader(f))
def key(r):return r['k'],int(r['n']),int(r['seed'])
def avg(rows,k):return st.mean(float(r[k]) for r in rows)
def pct(x,q):return float(np.quantile(x,q))
def merge():
    a=readcsv('audit11')
    test=json.loads(Path('results/audit_energy11.json').read_text())
    pp={key(v):v for v in test}
    assert len(pp)==len(test)==len(a)==len(methods)*len(levels)*len(audit)
    index={(x,n,s) for x in methods for n in levels for s in audit}
    assert set(pp)==set(map(key,a))==index
    classic=readcsv('power11');power=json.loads(Path('results/energy11.json').read_text())
    assert len(power)==len(classic)==260
    for v,r in zip(classic,power):
        assert key(v)==key(r) and abs(float(v['qba'])-r['qba'])<1e-12 and not r['overflow']
    time=defaultdict(list)
    for tab in ['timing11','timing11_1','timing11_2']:
        capture=defaultdict(list)
        for r in readcsv(tab):
            capture[key(r)].append(float(r['ms']))
        assert len(capture)==len(timed)*len(levels)*len(audit) and all(len(x)==3 for x in capture.values())
        for k,t in capture.items():time[k].append(st.median(t))
    hold=readcsv('holdout11')
    assert len(hold)==len(methods)*3*5*2 and all(int(r['overflow'])==0 for r in hold)
    paired=[];groups=defaultdict(list)
    for r in a:
        k,n,s=key(r);p=pp[k,n,s]
        assert not p['overflow'] and not int(r['overflow']) and abs(float(r['qba'])-p['qba'])<1e-11
        assert abs(p['uW10Hz']-p['uWstatic']-.01*p['nJ'])<1e-8
        op=optimized.get(k,k)
        r.update(nJ=p['nJ'],leak=p['uWstatic'],power=p['uW10Hz'],fit=st.median(time[k,n,s]),opt=st.median(time[op,n,s]))
        groups[k,n].append(r);paired.append(r)
    save('joined11',paired)
    rows=[];thresholds=[]
    for k in methods:
        for n in levels:
            g=sorted(groups[k,n],key=lambda r:int(r['seed']))
            assert len(g)==20
            ba=[float(r['qba']) for r in g];sl=[int(r['slots']) for r in g]
            rest=[int(r['sleep']) for r in g if r['sleep']!='']
            x=dict(k=k,n=n,ba=st.mean(ba),sd=st.stdev(ba),lo=min(sl),hi=max(sl),sleep=st.mean(rest) if rest else None,
                       anySleep=sum(x>0 for x in rest) if rest else None,pass84=sum(b>=.84 for b in ba),pass85=sum(b>=.85 for b in ba),
                       success=sorted(ba)[4],fitQ1=pct([float(v['fit']) for v in g],.25),fitQ3=pct([float(v['fit']) for v in g],.75),
                       baLo=min(ba),baHi=max(ba))
            for name in ('fit','opt'): x[name]=st.median(float(r[name]) for r in g)
            for name in 'slots births deaths probes scans mult fraction contacts nJ leak power'.split():x[name]=avg(g,name)
            x['scores']=[float(i) for i in ba]
            opt=optimized.get(k,k)
            x['blocks']=[st.median(time[opt,n,s][j] for s in audit) for j in range(3)]
            x['hold']=None
            if n in [512,1024]:
                x['hold']=avg([h for h in hold if h['k']==k and int(h['n'])==n],'qba')
            rows.append(x)
    save('scores11',rows)
    for goal in range(78,90):
        for k in methods:
            r=next((r for r in rows if r['k']==k and r['success']>=goal/100),{})
            thresholds.append(dict(k=k,goal=goal,**{p:r.get(p) for p in ('n','ba','fit','opt','nJ','power','slots','sleep')}))
    save('targets11',thresholds)
    bands=[]
    for a1,b1 in [('v11','awake'),('light','foldwide'),('v11','v10'),('light','free'),('v11','free'),('eco','free'),('single','v11')]:
        for n in levels:
            g1=sorted(groups[a1,n],key=lambda r:int(r['seed']))
            g2=sorted(groups[b1,n],key=lambda r:int(r['seed']))
            delta=lambda name:[float(r[name])-float(z[name]) for r,z in zip(g1,g2)]
            vals=delta('qba')
            # Paired bootstrap for training resampling only, conditional on the shared test subjects.
            bt=np.random.default_rng(9134+n).choice(vals,(5000,len(vals)),replace=True).mean(1)
            bands.append(dict(a=a1,b=b1,n=n,diff=st.mean(vals),low=pct(bt,.025),high=pct(bt,.975),
               nodes=st.mean(delta('slots')),power=st.mean(delta('power')),nJ=st.mean(delta('nJ')),fit=st.median(delta('opt'))))
    save('paired11',bands)
    return dict(rows=rows,bands=bands,levels=levels,methods=methods,seeds=audit)
def episodes():
    plots=[]
    joined={key(r):r for r in readcsv('joined11')}
    for n in (512,1024):
        for seed in audit:
            X,Y,w,_,_,_=split('har',seed,n,'equal')
            for k in ['light','v11','eco','awake','free']:
                m=build(k,X,Y,w,seed,True);z=m['meta'];r=joined[k,n,seed]
                assert len(m['idx'])==int(r['slots']) and len(z['inactive'])==int(r['sleep']) and z['visited']==int(r['probes'])
                for v in z['log']:
                    for name in ['activity','credit']:
                        v[name]={j:round(t,9) for j,t in v[name].items()}
                plots.append(dict(k=k,n=n,seed=seed,idx=m['idx'].tolist(),qba=float(r['qba']),power=float(r['power']),**z))
    Path('results/steps11.json').write_text(json.dumps(plots,separators=(',',':')),encoding='utf8')
    return plots
if __name__=='__main__':
    report=merge()
    for r in report['rows']:print(r['k'],r['n'],*[round(r[p],5) for p in ['ba','pass84','pass85','fit','opt','nJ','power','slots']])
    print('Growth replays',len(episodes()))

