"""Supplement power11 (five original seeds) with gate replay on all twenty
evaluation draws. Independent from timing. Supports all sizes without threshold selection."""
from bench11 import *
def replay():
    Path('tmp').mkdir(exist_ok=True)
    child=Popen(['node','hardware/evaluate.js','tmp/audit_energy11.json'],stdin=PIPE)
    count=0
    for n in levels:
        for seed in audit:
            X,Y,w,T,t,c=split('har',seed,n,'equal')
            for k in methods:
                m=build(k,X,Y,w,seed)
                y,raw=evaluate(k,m,T,sample=True,seed=751+seed)
                assert not raw['overflow']
                raw.update(k=k,n=n,seed=seed,qba=metrics('har',t,y)['ba'])
                child.stdin.write((json.dumps(raw,separators=(',',':'))+'\n').encode('ascii'))
                count+=1
        print('energy',n,count,flush=True)
    child.stdin.close();assert child.wait()==0
    path=Path('tmp/audit_energy11.json')
    assert len(json.loads(path.read_text()))==count
    path.replace('results/audit_energy11.json')
if __name__=='__main__':replay()

