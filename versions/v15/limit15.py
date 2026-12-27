"""Exploratory reduction after the main experiments. The additional 60 seeds
are never used for option search. All families are fixed in methods15.py."""
from bench15 import *
small15=['mini3','mini2','pruned']
lastseeds=[182663+i*631 for i in range(60)]
assert not (set(lastseeds)&set(audit+counts))
def check(tag):
    prepare()
    ss={'A':audit,'B':counts[:50],'C':counts[50:],'D':lastseeds}[tag]
    ks=small15+['h3','hybrid','nog','nop','nol','fixed12','revisit']
    if tag=='D':ks=small15+['h3','hybrid','moments','rlsFull','rls7','compact']
    rows=[]
    for s in ss:
        X,Y,T,t=source(s);tst=Test(T,standard(X[:128]))
        a={}
        for k in ks:
            ends=[512,768,1024] if k in ('mini3','mini2','pruned') else [768]
            for n,m,r in steps(k,X[:max(ends)],Y[:max(ends)],ends,s):
                p,avg,sc=tst.check(m,k)
                ba=metrics('har',t,p)['ba']
                rows.append(dict(k=k,n=n,seed=s,ba=ba,avg=avg,live=len(m['idx']),**meta(k,m,r,n,1)))
                if n==768:a[k]=sc
        if 'nog' in a:assert np.array_equal(a['pruned'],a['nog'])
    save('limits15_'+tag,rows)
    for k in ks:
        g=[v for v in rows if v['k']==k and v['n']==768]
        print(tag,k,len(g),round(st.mean(v['ba'] for v in g)*100,3),hit(g))
def extra_bench():
    prepare();rng=np.random.default_rng(159327)
    jobs=[(k,w) for k in small15+['h3','nog','nop','compact','moments','rlsFull','rls7'] for w in ['stream','once']]
    rows=[]
    for s0 in rng.permutation(audit):
        s=int(s0);X,Y,T,t=source(s);X=X[:768];Y=Y[:768]
        for rep in range(-1,9):
            for i in rng.permutation(len(jobs)):
                k,h=jobs[i];ends=sizes12[:7] if h=='stream' else [768]
                u=tick()
                for n,m,r in steps(k,X,Y,ends,s):dt=tick()-u
                if rep>=0:rows.append(dict(k=k,mode=h,n=n,seed=s,rep=rep,ms=dt))
    save('limits15_ms',rows)
def extra_bill():
    prepare()
    path='tmp/limited.json';proc=Popen(['node','hardware/energy12.js',path],stdin=PIPE)
    ss=teststarts();masks=[];a=loadcsv('limits15_A')
    for s in audit:
        X,Y,T,t=source(s)
        for k in small15:
            n,m,r=next(steps(k,X[:768],Y[:768],[768],s))
            p,raw,_,on,_,sc=predict(k,m,T,s,True)
            ba=metrics('har',t,p)['ba']
            assert np.array_equal(sc,Test(T,m['s']).check(m,k)[2])
            assert abs(ba-next(float(v['ba']) for v in a if int(v['seed'])==s and int(v['n'])==768 and v['k']==k))<1.e-10
            raw.update(k=k,n=n,seed=s,ba=ba,counts=m['meta']['counts'])
            masks.append(on.astype('uint8')@np.array([1,2,4,8,16],dtype='uint8'))
            proc.stdin.write((json.dumps(raw,separators=(',',':'))+'\n').encode())
    proc.stdin.close();assert proc.wait()==0
    out=[]
    for r,mask in zip(json.loads(Path(path).read_text()),masks):
        r['domains']=P.domains(r)
        out.append(dict(k=r['k'],seed=r['seed'],**P.replay(r,P.Sequence(mask,ss))))
    assert len(out)==60
    Path(path).replace('results/limits15_hw.json')
    np.savez_compressed('results/limits15_masks.npz',mask=np.array(masks))
    save('limits15_power',out)
def summary():
    from tables15 import avg,median
    data=[loadcsv('limits15_'+tag) for tag in 'ABCD']
    times=loadcsv('limits15_ms');power=loadcsv('limits15_power')
    out=[]
    for k in small15+['h3','hybrid','nog','nop','nol','fixed12','revisit','compact','moments','rlsFull','rls7']:
        v=dict(k=k)
        for part,g in [('initial',data[0]),('again',data[1]+data[2]),('final',data[3])]:
            rows=[a for a in g if a['k']==k and a['n']=='768']
            v[part]=avg(rows,'ba') if rows else None
            v[part+'Hits']=sum(float(a['ba'])>=.84 for a in rows) if rows else None
            if part=='initial':
                for f in ('born','dead','silent','sent','localStep','live','avg'):v[f]=avg(rows,f) if rows else None
        for h in ['stream','once']:
            cell=[r for r in times if r['k']==k and r['mode']==h]
            if cell:assert len(cell)==180
            v[h]=median([median([float(x['ms']) for x in cell if int(x['seed'])==s]) for s in audit]) if cell else None
        v['power']=avg([x for x in power if x['k']==k],'power') if k in small15 else None
        out.append(v)
    save('limits15',out);return out
if __name__=='__main__':
    if sys.argv[1]=='time':extra_bench()
    elif sys.argv[1]=='power':extra_bill()
    elif sys.argv[1]=='summary':
        for r in summary():print(r['k'],*[round(r[f],5) if r[f] is not None else '-' for f in ['initial','initialHits','again','againHits','final','finalHits','stream','once','power']])
    else:check(sys.argv[1])
