"""Prepare measured summaries and a reproducible 60-window local demo."""
import statistics as st,collections
from slices import *
def csvrows(name):
    with open(Path('results')/(name+'.csv'),encoding='utf8') as f:return list(csv.DictReader(f))
def summarize(name,fields,measures):
    groups=collections.defaultdict(list)
    for row in csvrows(name):
        if 'fold' in row:row['group']='cv' if int(row['fold']) else 'test'
        groups[tuple(row[k] for k in fields.split())].append(row)
    out=[]
    for key,rows in groups.items():
        rec=dict(zip(fields.split(),key));rec['runs']=len(rows)
        for m in measures.split():
            vals=[float(row[m]) for row in rows if row[m]!='']
            if not vals:continue
            rec[m]=(st.median if m in ('fit_ms','us_row') else st.mean)(vals)
            if m in ('ba','rmse','priority'):rec[m+'_sd']=st.stdev(vals)
        out.append(rec)
    return out
def summarize_all():
    cls='ba priority key_recall rest_recall fit_ms us_row'
    scan=cls+' contacts products link_units depth switches exit_rate programs'
    cas=cls+' products contacts links extra_ops read_mult exit0 exit1 exit2 exit3 exit4'
    sizes={'raw':660,'weights_new':1824,'weights':1824,'slices':340,'folds':300,'controls':275,'cascade':300,'cascade_folds':225}
    for k,v in sizes.items():
        assert len(csvrows(k))==v,(k,len(csvrows(k)))
    return dict(raw=summarize('raw','task n scheme model',cls+' length edges features'),
       weights=summarize('weights_new','family strength scheme model','rmse length recall leader edges'),
       scan=summarize('slices','group n scheme model',scan)+summarize('folds','group n scheme model',scan),
       ctrl=summarize('controls','group n scheme model',scan),
       cas=summarize('cascade','group n scheme model margin',cas)+summarize('cascade_folds','group n scheme model margin',cas))
def demo():
    models={};gold={};A=read('har')
    for scheme in ('equal','priority'):
        X,Y,w,T,yt,c=split('har',1023,512,scheme)
        indices=np.array([ix for j in range(6) for ix in np.array_split(np.flatnonzero(yt==j),10) for ix in [ix[len(ix)//2]]])
        S=T[indices]
        for k in ('static','dynamic','early','feedback','combo','joint'):
            m=fit(X,Y,w,k,1023);tag=scheme+'_'+k
            models[tag]=m
            pred,counts,_=infer(m,S)
            gold[tag]=dict(y=pred,products=counts['products'],links=counts['link_units'])
    cases=[dict(id=int(A['test'][i]),person=int(A['group'][A['test'][i]]),truth=int(yt[i]),x=T[i]) for i in indices]
    return dict(models=models,check=gold,cases=cases,bank=bank,units=unit)
def convert(o):
    if isinstance(o,np.ndarray):return o.tolist()
    if isinstance(o,np.generic):return o.item()
    raise TypeError(type(o))
def bundle():
    results=summarize_all()
    Path('results/means.json').write_text(json.dumps(results,indent=1,allow_nan=False),encoding='utf8')
    results['demo']=demo()
    return json.dumps(results,separators=(',',':'),default=convert,allow_nan=False)
if __name__=='__main__':print(len(bundle()))
