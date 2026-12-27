"""Use spatially disjoint subjects, nested training prefixes and 20 paired random draws."""
from wake import *
from pathlib import Path
import subprocess
def run(foldtest=False,start=0,end=20):
    out=[];hist=[];part=str(start)
    Path('tmp').mkdir(exist_ok=True)
    if not foldtest:child=Popen(['node','hardware/energy12.js','tmp/part'+part+'.json'],stdin=PIPE)
    subjects=teststarts()
    for fold in ([3,4,5] if foldtest else [0]):
        for n in ([512,1024] if foldtest else sizes12):
            for seed in (seeds if foldtest else audit[start:end]):
                X,Y,w,T,t,_=split('har',seed,n,'equal',fold)
                for k in versions:
                    m=train(k,X,Y,w,seed)
                    p,raw,counts,masks,H,y=predict12(k,m,T,None if foldtest else subjects,not foldtest,seed=751+seed)
                    ba=metrics('har',t,p)['ba']
                    raw.update(k=k,n=n,seed=seed,qba=ba)
                    row={a:b for a,b in raw.items() if a not in ('samples','ops','instances','controls')}
                    row.update(fold=fold,acc=float((t==p).mean()))
                    out.append(row)
                    if not foldtest:
                        child.stdin.write((json.dumps(raw,separators=(',',':'))+'\n').encode('ascii'))
                        hist.append(dict(k=k,n=n,seed=seed,hist=np.bincount(counts,minlength=141).tolist(),
                           classes=[float(counts[t==c].mean()) for c in range(6)],recall=[float((p[t==c]==c).mean()) for c in range(6)],
                           zones=[round(float(v),6) for v in masks.mean(0)]))
            print('subject holdout' if foldtest else part,n,fold,len(out),flush=True)
            save('check12' if foldtest else 'run'+part,out)
    if not foldtest:
        child.stdin.close();assert child.wait()==0
        path=Path('tmp/part'+part+'.json')
        assert len(json.loads(path.read_text()))==len(out)
        path.replace('results/energy'+part+'.json')
        Path('results/hist'+part+'.json').write_text(json.dumps(hist,separators=(',',':')))
if __name__=='__main__':
    if 'cv' in sys.argv:run(True)
    else:run(False,int(sys.argv[1]),int(sys.argv[2]))

