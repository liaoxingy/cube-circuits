"""Window classification + power replay. The held-out subjects never enter the learner."""
from methods14 import *
import power13 as W
def run(lo,hi):
    activate()
    tag=str(lo);name='tmp/hardware'+tag+'.json'
    child=Popen(['node','hardware/energy12.js',name],stdin=PIPE)
    out=[];mask=[];pred=[];traces=[];seq=teststarts()
    for s in audit[lo:hi]:
        X,Y,T,t=source(s)
        for k in billed14+controls:
            for j,(n,m,r) in enumerate(learner(k,X,Y,sizes12,s)):
                p,raw,g,on,H,score=predict12(coding(k),m,T,seq,k in billed14,751+s)
                assert not raw['overflow']
                ba=metrics('har',t,p)['ba']
                rec=dict(k=k,n=n,seed=s,ba=ba,avg=raw['avg'],installed=raw['installed'],**iteration(k,r,m,n,j+1))
                if k in routes and k in ('guard','pure','compact','inherit'):
                    traces.append(dict(k=k,n=n,seed=s,memory=r.mem.tolist(),stats=r.log.tolist(),
                         idx=m['idx'].tolist(),globalFits=rec['globalFits']))
                out.append(rec)
                if k in billed14:
                    raw.update(k=k,n=n,seed=s,ba=ba,counts=m['meta'].get('counts',[]))
                    child.stdin.write((json.dumps(raw,separators=(',',':'))+'\n').encode())
                    mask.append(on.astype('uint8')@np.array([1,2,4,8,16],dtype='uint8'));pred.append(p.astype('uint8'))
            print(tag,s,k,len(out),flush=True)
    child.stdin.close();assert child.wait()==0
    file=Path(name)
    assert len(json.loads(file.read_text()))==len(mask)==len(pred)==(hi-lo)*len(billed14)*len(sizes12)
    file.replace('results/hardware'+tag+'.json')
    save('raw'+tag,out)
    np.savez_compressed('results/windows'+tag+'.npz',mask=np.array(mask),pred=np.array(pred))
    Path('results/trace'+tag+'.json').write_text(json.dumps(traces,separators=(',',':')),encoding='utf8')
if __name__=='__main__':run(*map(int,sys.argv[1:]))

