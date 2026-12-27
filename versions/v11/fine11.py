"""Supplement to the V10 grid. Match by mean BA, and keep the success
counts visible. A descriptive sensitivity check only. Never refits on test."""
from bench11 import *
import statistics as st
def run():
    settings=[('light',512),('light',1024),('foldwide',512),('foldwide',1024)]
    settings.extend(('all',n) for n in range(144,257,16))
    rng=np.random.default_rng(9039);raw=[];tm=[]
    Path('tmp').mkdir(exist_ok=True);Path('results').mkdir(exist_ok=True)
    # Re-time all comparison points together with the fine-grained ridge budgets.
    for seed in audit:
        data={n:split('har',seed,n,'equal') for n in sorted(set(n for k,n in settings))}
        def train(k,n):
            x,y,w=data[n][:3]
            return build(optimized.get(k,k),x,y,w,seed)
        for k,n in settings:train(k,n)
        for rep in range(9):
            for ix in rng.permutation(len(settings)):
                k,n=settings[ix];start=tick();model=train(k,n)
                tm.append(dict(k=k,n=n,seed=seed,rep=rep,ms=tick()-start))
    save('fine_timing11',tm)
    print('Matched grid training timer',len(tm),flush=True)
    child=Popen(['node','hardware/evaluate.js','tmp/fine_energy11.json'],stdin=PIPE)
    for seed in audit:
        for k,n in settings:
            X,Y,w,T,t,c=split('har',seed,n,'equal')
            m=build(optimized.get(k,k),X,Y,w,seed)
            pred,s=evaluate(k,m,T,True,seed=751+seed);assert not s['overflow']
            ba=metrics('har',t,pred)['ba']
            s.update(k=k,n=n,seed=seed,qba=ba)
            child.stdin.write((json.dumps(s,separators=(',',':'))+'\n').encode())
    child.stdin.close();assert child.wait()==0
    path=Path('tmp/fine_energy11.json')
    assert len(json.loads(path.read_text()))==len(settings)*20
    path.replace('results/fine_energy11.json')
    report()
def report():
    with open('results/fine_timing11.csv') as f:tm=list(csv.DictReader(f))
    t=defaultdict(list)
    for row in tm:t[row['k'],int(row['n']),int(row['seed'])].append(float(row['ms']))
    with open('results/joined11.csv') as f:
        primary={(r['k'],int(r['n']),int(r['seed'])):r for r in csv.DictReader(f)}
    energy=json.loads(Path('results/fine_energy11.json').read_text())
    groups=defaultdict(list)
    assert len(t)==len(energy)==240 and all(len(v)==9 for v in t.values())
    for e in energy:
        k,n,seed=e['k'],e['n'],e['seed']
        if (k,n,seed) in primary:
            z=primary[k,n,seed]
            assert abs(float(z['qba'])-e['qba'])<1e-11 and abs(float(z['nJ'])-e['nJ'])<1e-10
        groups[k,n].append(e)
    rows=[]
    for (k,n),g in groups.items():
        assert sorted(r['seed'] for r in g)==audit
        ba=[r['qba'] for r in g]
        rows.append(dict(k=k,n=n,ba=st.mean(ba),pass84=sum(b>=.84 for b in ba),pass85=sum(b>=.85 for b in ba),
                         fit=st.median(st.median(t[k,n,s]) for s in audit),
                         nJ=st.mean(r['nJ'] for r in g),power=st.mean(r['uW10Hz'] for r in g)))
    save('fine11',rows)
    return rows
if __name__=='__main__':run()

