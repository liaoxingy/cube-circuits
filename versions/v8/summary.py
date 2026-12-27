"""Accuracy curves, sample budget hit thresholds and summaries for the standalone report."""
import csv, json, statistics as s
from collections import defaultdict
from pathlib import Path
res=Path('results')
def rows(name):
    with open(res/(name+'.csv'),encoding='utf8',newline='') as f:return list(csv.DictReader(f))
def write(name,data):
    with open(res/(name+'.csv'),'w',newline='',encoding='utf8') as f:
        w=csv.DictWriter(f,fieldnames=data[0].keys());w.writeheader();w.writerows(data)
def group(data,keys):
    d=defaultdict(list)
    for row in data:d[tuple(row[k] for k in keys.split())].append(row)
    return d
def nums(v,k):return [float(i[k]) for i in v]
def mean(v,k):return s.mean(nums(v,k))
def curve():
    raw=rows('runs')+rows('temporal')+rows('eco')
    assert len(raw)==4710
    out=[]
    for (t,d,m,n),v in group(raw,'task d method n').items():
        assert len(v)==len(set(i['seed'] for i in v))==5
        b=nums(v,'balanced_accuracy')
        out.append(dict(task=t,d=int(d),method=m,n=int(n),width=int(v[0]['features']),ba=s.mean(b),sd=s.stdev(b),scores=b,
                 second_low=sorted(b)[1],acc=mean(v,'accuracy'),ms=s.median(nums(v,'train_ms')),
                 pred_us=s.median(nums(v,'pred_us_per_row'))))
    out.sort(key=lambda x:(x['task'],x['d'],x['method'],x['n']))
    write('curves',out)
    goals=[]
    for (t,d,m),v in group(out,'task d method').items():
        for g in range(50,96,5):
            h=next((i for i in v if i['second_low']>=g/100),{})
            goals.append(dict(task=t,d=d,method=m,goal=g,min_n=h.get('n'),fit_ms=h.get('ms'),ba=h.get('ba')))
    write('targets',goals)
    return out,goals
def make():
    out,goals=curve()
    sub=[]
    for (m,),v in group(rows('subjects')+rows('subjects_eco'),'method').items():
        f=[mean(g,'balanced_accuracy') for k,g in sorted(group(v,'fold').items())]
        assert len(v)==30
        sub.append(dict(method=m,official=f[0],fold_mean=s.mean(f[1:]),per_fold=f[1:]))
    toy=[]
    for k in ['pair','chain','both','mixed','outside','smooth','hinge','all']:
        v=[i for i in rows('toy') if i['task']==k or k=='mixed' and i['task'] in ('pair','chain','both') or k=='all']
        toy.append(dict(task=k,**{f:mean(v,f) for f in ('linear','contact','cascade','grid','frequency')}))
    ee=[]
    for mode in ('','75','80'):
      er=json.loads((res/('energy'+mode+'.json')).read_text())
      for (m,),v in group(er,'method').items():
        assert len(v)==5 and not any(i['overflow'] for i in v)
        ee.append(dict(method=m,n=v[0]['n'],mode=mode or '128',pass_count=sum(i['fixed']>=int(mode or '75')/100 for i in v),
                   **{f:mean(v,f) for f in ('fp','fixed','changes','dyn_nJ','mW_1MHz','uW_static')},
                   path=mean(v,'traversal_nJ') if 'traversal_nJ' in v[0] else None))
    write('energy_summary',ee)
    return dict(curves=out,subject=sub,toy=toy,energy=ee)
if __name__=='__main__':
    c,gg=curve()
    for t in ['har','gas','digit']:
        for d in [10,50,100]:
            for m in ['linear','square','cube','perm','mlp','xgb','pool','local','local_linear','local_mlp','local_xgb']:
                v=[i for i in c if i['task']==t and i['d']==d and i['method']==m]
                if not v:continue
                g=[i for i in gg if i['task']==t and i['d']==d and i['method']==m]
                print(t,d,m,'1024=%.2f maxN=%.2f'%(v[5]['ba']*100,v[-1]['ba']*100),
                      ' '.join('%d:%d/%.2f'%(a['goal'],a['min_n'],a['fit_ms']) for a in g if a['min_n']))
