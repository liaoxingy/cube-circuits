"""Combine paired runs and export both threshold protocols without interpolation."""
from study10 import *
import statistics as st
from collections import defaultdict
def rows(k):
    with open('results/'+k+'.csv',encoding='utf8',newline='') as f:return list(csv.DictReader(f))
def concat(k):return rows(k)+rows('geometry_'+k)+rows('extra_'+k)
def key(v):return v['k'],int(v['n']),int(v['seed'])
def avg(rs,col):return st.mean(float(x[col]) for x in rs)
def med(rs,col):return st.median(float(x[col]) for x in rs)
def summary():
    data=concat('curves');energy={key(v):v for v in concat('power')}
    assert len(energy)==len(data)==595
    timings=defaultdict(list)
    for t in rows('timing'):timings[key(t)].append(t)
    assert len(timings)==len(data)
    group=defaultdict(list)
    for v in data:
        code=key(v);rs=timings[code];e=energy[code]
        assert len(rs)==3 and all(abs(float(t['ba'])-float(v['ba']))<1e-9 for t in rs)
        assert abs(float(e['qba'])-float(v['qba']))<1e-9 and int(v['overflow'])==0
        v.update(nJ=e['nJ'],leak=e['uWstatic'],uW=e['uW10Hz'],wall=med(rs,'fit_ms'),pred=med(rs,'us'))
        group[code[:2]].append(v)
    save('matched_runs',data)
    aux=defaultdict(list)
    for v in rows('extra_draws')+rows('more_draws'):aux[key(v)[:2]].append(v)
    assert len(aux)==30 and all(len(v)==20 for v in aux.values())
    cv=defaultdict(list)
    for v in concat('folds'):cv[v['k']].append(v)
    out=[];folds=[]
    for method in names+geometry+extra:
        r=cv[method];assert len(r)==15
        f=[avg([i for i in r if int(i['fold'])==j],'qba') for j in range(1,6)]
        folds.append(dict(k=method,cv=st.mean(f),hold=st.mean(f[1:]),folds=f))
        for n in sizes:
            rr=group[method,n]
            assert len(rr)==5
            scores=[float(v['qba']) for v in rr]
            extra_scores=[float(v['qba']) for v in aux.get((method,n),[])]
            a=dict(k=method,n=n,fit=st.median([float(t['fit_ms']) for v in rr for t in timings[key(v)]]),
                   us=st.median([float(t['us']) for v in rr for t in timings[key(v)]]),
                   sd=st.stdev(scores),minimum=sorted(scores)[1],
                   audit=st.mean(extra_scores) if extra_scores else None,
                   success=sorted(extra_scores)[4] if extra_scores else None,
                   scores=scores,more=extra_scores)
            for col in 'ba qba slots births deaths scans probes q_contacts q_fraction q_mult nJ leak uW links'.split():
                a[col]=avg(rr,col)
            out.append(a)
    save('averages',out);save('cv_summary',folds)
    targets=[]
    for criterion in ['success','minimum','qba']:
        for target in range(75,91):
            for method in names+geometry+extra:
                test=[a for a in out if a['k']==method and a[criterion]!=None]
                if criterion=='success' and len(test)<4:continue
                h=next((a for a in test if a[criterion]>=target/100),{})
                targets.append(dict(criterion=criterion,goal=target,k=method,**{j:h.get(j) for j in
                  ['n','fit','us','qba','audit','nJ','uW','leak']}))
    save('targets',targets)
    return dict(rows=out,cv=folds,methods=names+geometry+extra)
def traces():
    out=[]
    for k in ['small','v10','wide','fold','foldwide','scramblewide','foldrand','random','solo']:
        for seed in seeds:
            m,T,y=trial(k,512,seed,trace=True)
            meta0=m['meta'];idx=m['idx']
            assert meta0['visited']==len(idx)+meta0['deaths']
            assert meta0['visited']==10+meta0['buds']
            for log in meta0['log']:
                log['credit']={j:round(v,9) for j,v in log['credit'].items()}
                log['activity']={j:round(v,5) for j,v in log['activity'].items()}
            roots=[z[0] for z in (G.spatial(seed,k)[0] if k in geometry+extra else G.schema)]
            out.append(dict(k=k,seed=seed,roots=roots,idx=idx.tolist(),**meta0))
    Path('results/lineages.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf8')
    return out
if __name__=='__main__':summary();traces()
