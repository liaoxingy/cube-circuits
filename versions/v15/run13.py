"""Benchmark the training procedures on identical subject splits and raw windows."""
from dynamic import *
from pilot13 import configs
import subprocess
# Pilot candidates. Between the top two within 0.01 percentage points prefer a smaller probe.
models={'quick':22,'long':25,'mid':5,'slim':30,'grow':6}
tails={'share':'wide','shareS':'local'}
baseline=['wide','local','light','single','all']
cases=list(models)+list(tails)+baseline
billed=list(models)+baseline
def make(k,X,Y,w,seed,dense=False):
    if k in models:return adaptive(X,Y,w,seed,*configs[models[k]],mode='control' if dense else 'active')
    if k in tails:
        p,r,_=spec[tails[k]]
        return adaptive(X,Y,w,seed,p,r,mode='tail')
    return train(k,X,Y,w,seed,.01)
def kernel(k):return 'wide' if k in models else tails.get(k,k)
def accounting(k,m,X):
    n=len(X)
    if k=='all':return dict(cells=n*140,dense=n*140,probes=140)
    probe=min(n,configs[models[k]][-1] if k in models else 192)
    new=m['meta']['tested'];chosen=m['idx']
    dense=probe*len(new)+(n-probe)*len(chosen)
    if k in models or k in tails:
        gate=L.S.base(L.S.transform(X,m['s']))[:,10:]>=threshold
        a=int(gate[:probe,[L.laneof[j] for j in new]].sum()) if k in models else probe*len(new)
        cells=a+int(gate[probe:,m['lanes']].sum())
    else:cells=dense
    assert 0<=cells<=dense
    return dict(cells=cells,dense=dense,probes=len(new))
def run(start,end,cv=False):
    tag=str(start);records=[];masks=[];pred=[]
    if not cv:
        Path('tmp').mkdir(exist_ok=True)
        node=Popen(['node','hardware/energy12.js','tmp/bill'+tag+'.json'],stdin=PIPE)
    ss=teststarts()
    for fold in ([3,4,5] if cv else [0]):
        for n in ([512,768,1024] if cv else sizes12):
            for seed in (seeds if cv else audit[start:end]):
                X,Y,w,T,t,c=split('har',seed,n,'equal',fold)
                for k in billed:
                    m=make(k,X,Y,w,seed)
                    p,raw,g,on,H,y=predict12(kernel(k),m,T,None if cv else ss,sample=not cv,seed=751+seed)
                    score=metrics('har',t,p)['ba']
                    assert not raw['overflow']
                    record=dict(k=k,n=n,seed=seed,fold=fold,ba=score,avg=raw['avg'],installed=len(m['idx']),**accounting(k,m,X))
                    records.append(record)
                    if cv:continue
                    raw.update(k=k,n=n,seed=seed,ba=score,counts=m['meta'].get('counts',[]))
                    node.stdin.write((json.dumps(raw,separators=(',',':'))+'\n').encode())
                    masks.append((on.astype('uint8')@np.array([1,2,4,8,16],dtype='uint8')))
                    pred.append(p.astype('uint8'))
                    if k in ('wide','local'):
                        z='share' if k=='wide' else 'shareS'
                        b=make(z,X,Y,w,seed)
                        assert np.array_equal(b['idx'],m['idx'])
                        for a,u in zip(b['reg'],m['reg']):
                            assert np.allclose(a,u,atol=1e-9) and np.array_equal(q(a),q(u))
                        records.append(dict(record,k=z,**accounting(z,b,X)))
                    if k in models:
                        b=make(k,X,Y,w,seed,dense=True)
                        assert np.array_equal(b['idx'],m['idx'])
                        for a,u in zip(b['reg'],m['reg']):
                            assert np.allclose(a,u,atol=1e-9) and np.array_equal(q(a),q(u))
            print(fold,n,len(records),flush=True)
    if cv:save('cv13',records);return
    node.stdin.close();assert node.wait()==0
    jfile=Path('tmp/bill'+tag+'.json')
    assert len(json.loads(jfile.read_text()))==len(masks)==len(pred)==len(billed)*len(sizes12)*(end-start)
    jfile.replace('results/bill'+tag+'.json')
    save('run'+tag,records)
    np.savez_compressed('results/windows'+tag+'.npz',mask=np.array(masks),pred=np.array(pred))
if __name__=='__main__':
    if sys.argv[1]=='cv':run(0,1,True)
    else:run(int(sys.argv[1]),int(sys.argv[2]))

