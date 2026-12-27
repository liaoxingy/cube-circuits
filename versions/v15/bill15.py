"""Fixed-point costs for each matched 84% target, as well as at 768.
Run separately from CPU timing, first 20 seeds only."""
from bench15 import *
def bill(lo):
    prepare();a=records15();b=fresh15()
    fp='tmp/power'+str(lo)+'.json';proc=Popen(['node','hardware/energy12.js',fp],stdin=PIPE)
    start=teststarts();masks=[];keys=[]
    for s in audit[lo:lo+5]:
        X,Y,T,t=source(s);test=Test(T,standard(X[:128]))
        for k in reported:
            pts=chosen(a,b,k)
            for n,m,r in steps(k,X[:max(pts)],Y[:max(pts)],pts,s):
                p,raw,_,on,_,sc=predict(k,m,T,s,True)
                prior=a[k,n][audit.index(s)]
                ba=metrics('har',t,p)['ba']
                assert not raw['overflow'] and abs(prior['ba']-ba)<1.e-12 and abs(prior['avg']-raw['avg'])<1.e-9
                control=Test(T,m['s']) if k.startswith('share') else test
                assert np.array_equal(control.check(m,k)[2],sc)
                raw.update(k=k,n=n,seed=s,ba=ba,counts=m['meta'].get('counts',[]))
                masks.append(on.astype('uint8')@np.array([1,2,4,8,16],dtype='uint8'))
                keys.append((k,n,s))
                proc.stdin.write((json.dumps(raw,separators=(',',':'))+'\n').encode())
        print(lo,s,len(keys),flush=True)
    proc.stdin.close();assert proc.wait()==0
    records=json.loads(Path(fp).read_text())
    assert len(records)==len(keys);cache={};out=[]
    for i,r in enumerate(records):
        assert keys[i]==(r['k'],r['n'],r['seed'])
        k,n,s=keys[i];mask=masks[i];h=mask.tobytes()
        if h not in cache:cache[h]=P.Sequence(mask,start)
        r['domains']=P.domains(r)
        v=P.replay(r,cache[h])
        freq={str(f):P.replay(r,cache[h],replace(P.base,rate=f))['power'] for f in (.78125,1,100,1000)}
        out.append(dict(k=k,n=n,seed=s,**v,**freq))
    Path(fp).replace('results/hw15_'+str(lo)+'.json')
    save('bill15_'+str(lo),out)
    np.savez_compressed('results/gates15_'+str(lo)+'.npz',mask=np.array(masks))
if __name__=='__main__':bill(int(sys.argv[1]))
