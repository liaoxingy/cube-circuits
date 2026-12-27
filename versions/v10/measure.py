"""Stream per-instance traces to the SKY130 model. No online queries."""
from study10 import *
from quant import evaluate
import subprocess
def readrows(prefix):
    with open('results/'+prefix+'curves.csv',encoding='utf8') as f:return list(csv.DictReader(f))
def measure():
    Path('tmp').mkdir(exist_ok=True)
    spatial='spatial' in sys.argv
    prefix='extra_' if 'more' in sys.argv else 'geometry_' if spatial else ''
    rows=readrows(prefix)
    assert len(rows)==len(sizes)*len(extra if 'more' in sys.argv else geometry if spatial else names)*len(seeds)
    child=subprocess.Popen(['node','hardware/evaluate.js','tmp/measured.json'],stdin=subprocess.PIPE)
    try:
        for row in rows:
            k=row['k'];n=int(row['n']);seed=int(row['seed'])
            m,T,yt=trial(k,n,seed)
            y,rec=evaluate(k,m,T,True,seed=751+seed)
            ba=metrics('har',yt,y)['ba']
            assert not rec['overflow'],(k,n,seed,rec['overflow'])
            assert abs(ba-float(row['qba']))<1e-10
            rec.update(k=k,n=n,seed=seed,qba=ba)
            child.stdin.write(json.dumps(rec,separators=(',',':')).encode('ascii')+b'\n')
    finally:
        child.stdin.close()
        rc=child.wait()
    assert rc==0
    f=Path('tmp/measured.json')
    results=json.loads(f.read_text('utf8'))
    assert len(results)==len(rows)
    f.replace('results/'+prefix+'energy.json')
    save(prefix+'power',[{i:r[i] for i in ('k','n','seed','qba','nJ','uWstatic','uW10Hz','fraction','contacts')} for r in results])
if __name__=='__main__':measure()
