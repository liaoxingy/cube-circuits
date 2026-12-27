"""Verify the training logic, survival records, matched timing and a hardware replay."""
from summary10 import *
from quant import evaluate
import subprocess
def run():
    metrics0=summary()
    v=traces()
    for r in v:
        graph=G.spatial(r['seed'],r['k'])[0] if r['k'] in geometry+extra else G.schema
        prev=set(j for start,d in graph for j in start)
        tested=set(prev)
        for layer in r['log']:
            live=set(j for g in layer['colonies'] for j in g)
            assert not live.intersection(layer['eliminated'])
            assert live.union(layer['eliminated'])==prev
            child=set()
            for j,new in layer['buds']:
                assert j in live and new not in tested
                ix=next(ix for ix,c in enumerate(layer['colonies']) if j in c)
                assert new in graph[ix][1][j]
                tested.add(new);child.add(new)
            prev=live|child
        assert prev==set(r['idx']) and len(tested)==r['visited']
    saved={key(i):i for i in concat('curves')}
    energies={key(i):i for i in concat('power')}
    records=[]
    for k in names+geometry+extra:
        n=512;seed=1023
        m,T,t=trial(k,n,seed)
        y,mc=evaluate(k,m,T,True,seed=751+seed)
        assert mc['overflow']==0 and abs(metrics('har',t,y)['ba']-float(saved[k,n,seed]['qba']))<1e-9
        records.append(json.dumps(dict(k=k,n=n,seed=seed,**mc),separators=(',',':')))
    Path('tmp').mkdir(exist_ok=True)
    subprocess.run(['node','hardware/evaluate.js','tmp/recheck.json'],input=('\n'.join(records)+'\n').encode('ascii'),check=True)
    for rec in json.loads(Path('tmp/recheck.json').read_text()):
        for f in ('nJ','uWstatic','uW10Hz'):assert abs(float(energies[key(rec)][f])-rec[f])<1e-8
    for r in concat('folds')+concat('curves'):assert not int(r['overflow'])
    for value in metrics0['rows']:
        for threshold in range(75,91):
            assert (value['minimum']>=threshold/100)==(sum(i>=threshold/100 for i in value['scores'])>=4)
            if value['more']:assert (value['success']>=threshold/100)==(sum(i>=threshold/100 for i in value['more'])>=16)
    print('Passed local-lineage, fixed-point, gate replay and target checks')
if __name__=='__main__':run()
