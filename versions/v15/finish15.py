"""Final compact comparison: same sample protocol, 80-of-100 criterion.
One new matched timing group, using 20 original timing seeds and a single CPU thread."""
from limit15 import *
from tables15 import avg,median
opts.update(mOff=replace(compact15,memory=0),pOff=replace(compact15,predictor=0),
            gOff=replace(compact15,code=17,budget=8,grow=0),cOff=replace(compact15,mode=2,rounds=2))
focus=['mini3','mini2','h3','compact','clean7','share','shareS','moments','rlsFull','rls7']
minus=['mOff','pOff','gOff','cOff']
def names():
    return dict(labels(),mini3='V15 紧凑 · 3 次反馈',mini2='V15 紧凑 · 2 次反馈',h3='V15 宽版 · 3 次反馈',
                mOff='关闭长期记忆',pOff='关闭请求筛选',gOff='移除生长和候选试算',cOff='关闭末轮局部校正')
def trial15(lo):
    prepare();rows=[]
    for s in counts[lo:lo+25]:
        X,Y,T,t=source(s)
        tv=Test(T,standard(X[:128]))
        for k in small15[:2]+minus:
            ends=sizes12 if k in small15 else [768]
            for n,m,r in steps(k,X[:max(ends)],Y[:max(ends)],ends,s):
                p,live,_=tv.check(m,k)
                rows.append(dict(k=k,seed=s,n=n,ba=metrics('har',t,p)['ba'],live=live))
    save('check15_'+str(lo),rows)
def ordered15():
    prepare();rows=[];snap=[]
    for s in audit:
        for row,p,r,m in checkseed(s,['mini3','mini2']+minus,sizes12,False):
            if row['k']=='mini3':
                snap.append(dict(seed=s,n=row['n'],zone=r.zones[:,24:32].tolist(),idx=m['idx'].tolist(),lanes=m['lanes'].tolist(),count=r.report()))
            rows.append(dict(order='mixed',**row))
        for row,p,r,m in checkseed(s,['mini3','mini2']+minus,[768,2048],True):rows.append(dict(order='grouped',**row))
    save('compact15',rows)
    Path('results/compact15.json').write_text(json.dumps(snap,separators=(',',':')))
def datasets():
    a=records15();b=fresh15()
    for j in [0,25,50,75]:
        for r in loadcsv('check15_'+str(j)):
            b[r['k'],int(r['n'])].append(dict(seed=int(r['seed']),ba=float(r['ba'])))
    for r in loadcsv('compact15'):
        if r['order']=='mixed':a[r['k'],int(r['n'])].append({z:float(x) for z,x in r.items() if z not in ('k','order')})
    for k in focus+minus:
        for n in ([768] if k in minus else sizes12):
            assert [v['seed'] for v in a[k,n]]==audit and [v['seed'] for v in b[k,n]]==counts
    return a,b
def timed15():
    prepare();a,b=datasets()
    jobs=[];rows=[]
    for k in focus+minus:
        n=gettarget(b,k) if k in focus else 768
        print(k,n,hit(b[k,768]),flush=True)
        for m in sorted({n,768}):
            for stage in ['stream','once']:jobs.append((k,m,stage))
    rng=np.random.default_rng(775139)
    for s0 in rng.permutation(audit):
        s=int(s0);X,Y,T,t=source(s)
        for rep in range(-1,9):
            for j in rng.permutation(len(jobs)):
                k,n,mode=jobs[j];A,B=X[:n],Y[:n]
                ends=[nn for nn in sizes12 if nn<=n] if mode=='stream' else [n]
                u=tick()
                for z,m,r in steps(k,A,B,ends,s):dt=tick()-u
                if rep>=0:rows.append(dict(k=k,n=n,seed=s,mode=mode,rep=rep,ms=dt))
        print(s,len(rows),flush=True)
    save('compare15_ms',rows)
def billcompact():
    prepare();a,b=datasets()
    path='tmp/extra.json';proc=Popen(['node','hardware/energy12.js',path],stdin=PIPE)
    ss=teststarts();masks=[]
    for s in audit:
        X,Y,T,t=source(s)
        for k in minus:
            n,m,r=next(steps(k,X[:768],Y[:768],[768],s))
            p,raw,_,on,_,sc=predict(k,m,T,s,True);ba=metrics('har',t,p)['ba']
            assert not raw['overflow'] and abs(a[k,n][audit.index(s)]['ba']-ba)<1.e-11
            raw.update(k=k,n=n,seed=s,ba=ba,counts=m['meta']['counts'])
            masks.append(on.astype('uint8')@np.array([1,2,4,8,16],dtype='uint8'))
            proc.stdin.write((json.dumps(raw,separators=(',',':'))+'\n').encode())
    proc.stdin.close();assert proc.wait()==0
    assert len(json.loads(Path(path).read_text()))==len(masks)==80
    Path(path).replace('results/extra15_hw.json')
    np.savez_compressed('results/extra15_masks.npz',mask=np.array(masks))
if __name__=='__main__':
    t=sys.argv[1]
    if t=='time':timed15()
    elif t=='bill':billcompact()
    elif t=='ordered':ordered15()
    else:trial15(int(t))
