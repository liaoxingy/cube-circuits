"""Bit-accurate tests. A deep branch loses all stored words.
At a later active window, restore the bit-packed weight image before using it."""
from periodic13 import *
import tempfile
def words18(x):
    z=np.array(x,dtype=np.int64)
    assert z.min()>=-(1<<17) and z.max()<(1<<17)
    bits=(z[:,None]>>np.arange(18))&1
    return np.packbits(np.pad(bits.reshape(-1),(0,(-z.size*18)%32)),bitorder='little').tobytes()
def restore(src,n):
    bits=np.unpackbits(np.frombuffer(src,dtype='uint8'),bitorder='little')[:n*18].reshape(-1,18)
    return ((bits@(1<<np.arange(18))+2**17)%2**18)-2**17
def numerical(k,n,s,bill,truth,seq):
    X,Y,w,T,t,c=split('har',s,n,'equal')
    m=make(k,X,Y,w,s)
    code=kernel(k)
    p,raw,g,mask,H,sc=predict12(code,m,T,teststarts(),True,751+s)
    assert np.array_equal(p,truth) and not raw['overflow']
    raw.update(k=k,n=n,seed=s,ba=bill['ba'],counts=bill['counts'])
    if k not in models and k not in ('wide','local'):
        assert np.array_equal(evaluate(k,m,T)[0],p)
        return raw,0
    for j in range(5):
        a=T[::-1].copy()
        a[:,20*j:20*j+20]=T[:,20*j:20*j+20]
        hh=Sim(len(T),False,11).base(q(L.S.transform(a,m['s'])))
        assert np.array_equal(local_decisions(hh)[:,j],mask[:,j])
    z=q(L.S.transform(T,m['s']));sim=Sim(len(T),False,1)
    weights,bias=m['reg']
    eager=sim.bank(z,m['idx'])*mask[:,m['lanes']]
    expected=sim.dense(np.column_stack([H,mask*U,eager]),m['reg'])
    assert not sim.overflow and np.array_equal(sc,expected)
    out=sim.dense(H,(weights[:15],bias))
    billBase,refDelay=W.replay(bill,seq,details=True)
    actualDelay=np.zeros(len(T));revived=0
    for j in range(5):
        loc=np.flatnonzero(m['lanes']==j)
        coef=q(np.vstack([weights[15+j],weights[20+loc]])).reshape(-1)
        if not len(loc):
            out+=mask[:,j,None]*coef
            continue
        d=next(v for v in bill['domains'] if v['j']==j)
        reciprocals=[]
        for u in m['idx'][loc]:
            op,a,b,l=L.S.bank[u]
            if op=='lag':reciprocals.append(q(2/(20-l)))
            if op=='curv':reciprocals.append(q(4/18))
            if op=='product':reciprocals.append(q(8/20))
        firmware=np.r_[coef,np.array(reciprocals,dtype=int)]
        assert len(firmware)==d['params']
        rom=words18(firmware)
        assert len(rom)==d['words']*4
        _,_,dt,_,h,_=W.price(d,W.base)
        c=None;work=None;off=0;entries=0
        for i,u in enumerate(mask[:,j]):
            if seq.starts[i]:
                c=W.Counter(h);work=firmware.copy()
            state,wake=c.step(u)
            if state==2:
                if work is not None:entries+=1
                work=None;off+=1
            if wake:
                assert work is None
                work=restore(rom,len(firmware))
                assert np.array_equal(work,firmware)
                revived+=1;actualDelay[i]+=dt
            if u:
                assert work is not None
                lag=work[len(coef):]
                assert np.array_equal(lag,np.array(reciprocals))
                matrix=work[:len(coef)].reshape(-1,6)
                x=eager[i,loc]
                out[i]+=matrix[0]+((x[:,None]*matrix[1:]+U//2)//U).sum(0)
        ref=seq.state(j,h,'history')
        assert off==ref[0] and entries==ref[1]
    assert np.array_equal(sc,out) and np.allclose(actualDelay,refDelay)
    assert revived==billBase['events']
    return raw,revived
def stress():
    rng=np.random.default_rng(970)
    starts=np.zeros(432,bool);starts[[0,7,18,114,312]]=True;c=0
    for chance in (0.,.02,.5,.95,1.):
        mask=(rng.random((432,5))<chance).astype('uint8')@np.array([1,2,4,8,16])
        seq=W.Sequence(mask,starts)
        for policy in ('direct','history','timeout'):
            for h in (1,2,3,11,128):
                for j in range(5):
                    n=entries=0;re=[]
                    for i,m in enumerate(mask):
                        if starts[i]:state=W.Counter(h,policy)
                        prior=state.deep
                        z,up=state.step(bool(m&(1<<j)))
                        n+=int(z==2);entries+=int(z==2 and not prior)
                        if up:re.append(i)
                    x,y,u=seq.state(j,h,policy)
                    assert x==n and y==entries and u.tolist()==re
                    c+=1
    print(c,'online sequence tests, including silent and permanently busy groups')
def main():
    stress();b,p,q0,m,y,sub=series();T=trials();s=audit[0]
    assert len(b)==1800 and len(loadcsv('cv13'))==450 and len(T)==108
    rows=[];cnt=0
    for k in billed:
        k0=k;v=b[k,768,s]
        raw,c=numerical(k0,768,s,v,p[k,768,s],q0[768,s]);cnt+=c
        rows.append(json.dumps(raw))
    with tempfile.TemporaryDirectory(dir='.') as tmp:
        f=Path(tmp)/'replay.json'
        subprocess.run(['node','hardware/energy12.js',str(f)],check=True,input=('\n'.join(rows)+'\n').encode())
        for row in json.loads(f.read_text()):
            a=b[ident(row)]
            assert all(abs(row[u]-a[u])<1e-9 for u in ['leak','nJ','power','avg'])
            assert row['zonemap']==a['zonemap'] and row['costs']==a['costs']
    print(cnt,'successful bit-packed restores and',len(rows),'fresh power replays')
    for r in loadcsv('sensitivity13'):
        R={k:float(v) for k,v in r.items() if k not in ('k','order','profile','policy')}
        assert abs(R['power']-R['leak']-R['energy']*R['rate']/1000)<1e-8
        assert 0<=R['deepFrac']<=1 and R['over']==0
    print('All sensitivity scenarios verified')
if __name__=='__main__':main()

