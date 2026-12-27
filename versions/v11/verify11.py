"""Algorithmic invariants and independent replays. Use --quick before timing."""
from bench11 import *
import subprocess
def check_trace(m,k):
    meta=m['meta'];alive=set(x for c in L.roots for x in c);seen=alive.copy();closed=set()
    for layer in meta['log']:
        kept=set(i for c in layer['colonies'] for i in c);removed=set(layer['eliminated'])
        assert not kept&removed and kept|removed==alive
        assert not any(layer['colonies'][z] for z in closed)
        before=set(closed)
        closed.update(layer['closed'])
        assert not before.intersection(layer['closed'])
        by=[0]*5;children=set()
        for p,u in layer['buds']:
            assert u in L.nexts[p] and p in kept and u not in seen and L.laneof[u]==L.laneof[p]
            seen.add(u);children.add(u);by[L.laneof[p]]+=1
        assert max(by)<=2 and max(map(len,layer['colonies']))<=8
        for r,c in enumerate(layer['colonies']):
            if k!='awake' and layer['fee']>0:
                assert (len(c)>0)==(layer['balance'][r] is not None and layer['balance'][r]>0)
                if c:assert all(layer['credit'][str(i)]>layer['fee']*L.prices[i] for i in c)
        alive=kept|children
    assert alive==set(m['idx']) and len(seen)==meta['visited']==len(alive)+meta['deaths']
    assert closed==set(meta['inactive'])
def validate():
    counts=defaultdict(int)
    X,Y,w,T,t,c=split('har',1023,512,'equal')
    m=L.fit(X,Y,w,1023,price=1e4,rent=200,trace=True)
    check_trace(m,'v11')
    assert len(m['idx'])==0 and len(m['meta']['inactive'])==5
    assert np.array_equal(evaluate('v11',m,T)[0],evaluate('base',build('base',X,Y,w,1023),T)[0])
    for n in levels:
      for seed in audit:
        X,Y,w,T,t,c=split('har',seed,n,'equal')
        for b,a in optimized.items():
            x=build(a,X,Y,w,seed);y=build(b,X,Y,w,seed)
            assert np.array_equal(x['idx'],y['idx']),(a,n,seed)
            assert all(np.allclose(g,h,rtol=0,atol=1e-9) for g,h in zip(x['reg'],y['reg']))
            assert all(np.array_equal(q,h) for q,h in zip([np.floor(g*1024+.5) for g in x['reg']],[np.floor(g*1024+.5) for g in y['reg']]))
            counts['optimized baselines']+=1
        for k in new:
            m=build(k,X,Y,w,seed,True);check_trace(m,k);counts['trajectories']+=1
            if k=='awake':assert len(m['meta']['inactive'])==0
    print('Validation',dict(counts),flush=True)
def replay():
    data=json.loads(Path('results/audit_energy11.json').read_text())
    match={(r['k'],r['n'],r['seed']):r for r in data}
    rec=[];seed=audit[0];n=512
    X,Y,w,T,t,c=split('har',seed,n,'equal')
    for k in methods:
        m=build(k,X,Y,w,seed)
        y,s=evaluate(k,m,T,sample=True,seed=751+seed)
        assert s['overflow']==0
        assert abs(match[k,n,seed]['qba']-metrics('har',t,y)['ba'])<1e-10
        rec.append(json.dumps(dict(k=k,n=n,seed=seed,**s)))
    Path('tmp').mkdir(exist_ok=True)
    subprocess.run(['node','hardware/evaluate.js','tmp/qa11.json'],input=('\n'.join(rec)+'\n').encode(),check=True)
    for r in json.loads(Path('tmp/qa11.json').read_text()):
        for k in ['nJ','uWstatic','uW10Hz']:assert abs(r[k]-match[r['k'],n,seed][k])<1e-8
    print('Gate-cost replay passed')
if __name__=='__main__':
    validate()
    if '--quick' not in sys.argv:replay()

