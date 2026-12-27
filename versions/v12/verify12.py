"""Check gated vs eager fixed-point inference, local gate independence and previous outputs."""
from wake import *
import subprocess
def eager(m,T):
    r=Sim(len(T),False,1);z=q(L.S.transform(T,m['s']));H=r.base(z)
    on=H[:,10:]>=int(q(threshold));columns=[H]
    if m['flags']:columns.append(on*U)
    if m['expert']:columns.append(np.tile(on,(1,3))*H)
    if len(m['idx']):
        g=r.bank(z,m['idx']);columns.append(g*on[:,m['lanes']])
    y=r.dense(np.column_stack(columns),m['reg'])
    assert not r.overflow
    return y,on
def main(quick):
    Path('tmp').mkdir(exist_ok=True)
    seq=teststarts()
    replay=[]
    tests=0
    for n in [192,512,1024]:
        for seed in [audit[0],audit[9]]:
            X,Y,w,T,t,c=split('har',seed,n,'equal')
            for k in versions:
                m=train(k,X,Y,w,seed)
                sample=n==512 and seed==audit[0] and not quick
                pred,raw,g,mask,H,y=predict12(k,m,T,seq,sample=sample,seed=751+seed)
                if k in spec:
                    yf,on=eager(m,T)
                    assert np.array_equal(y,yf),(k,n,seed,np.max(abs(y-yf)))
                    assert np.array_equal(g,on[:,m['lanes']].sum(1))
                    if k=='local':
                        for r in range(5):
                            alt=T[::-1].copy()
                            sl=slice(20*r,20*(r+1));alt[:,sl]=T[:,sl]
                            z=q(L.S.transform(alt,m['s']));h=Sim(len(T),False,103).base(z)
                            assert np.array_equal(mask[:,r],local_decisions(h)[:,r])
                else:
                    om=build(k,X,Y,w,seed)
                    p,_=evaluate(k,om,T)
                    assert np.array_equal(pred,p),(k,n,seed)
                assert raw['overflow']==0 and raw['avg']<=len(m['idx']) and np.all(g>=0)
                tests+=1
                if sample:
                    raw.update(k=k,n=n,seed=seed,qba=metrics('har',t,pred)['ba'])
                    replay.append(json.dumps(raw))
    print(tests,'fixed-point comparisons and 30 channel perturbations passed')
    if not quick:
        subprocess.run(['node','hardware/energy12.js','tmp/recheck12.json'],input=('\n'.join(replay)+'\n').encode('ascii'),check=True)
        ref={z['k']:z for z in json.loads(Path('results/energy0.json').read_text()) if z['seed']==audit[0] and z['n']==512}
        for z in json.loads(Path('tmp/recheck12.json').read_text()):
            for k in ['qba','avg','nJ','power','leak','overhead','transition','wakes','standby']:
                assert abs(z[k]-ref[z['k']][k])<1e-9,(z['k'],k)
        print('16 gate-level power replays identical')
        import adjust12
        alphas=adjust12.choose()
        assert set(alphas.values())=={.01}
        seed=audit[0];n=768
        X,Y,w,T,t,_=split('har',seed,n,'equal')
        rows=[];online=0
        for k,a in alphas.items():
            m=train(k,X,Y,w,seed,a)
            p,raw,g,mask,H,y=predict12(k,m,T,seq,sample=True,seed=751+seed)
            if k in spec:
                assert np.array_equal(y,eager(m,T)[0])
            else:
                assert np.array_equal(p,evaluate(k,m,T)[0])
            raw.update(k=k,n=n,seed=seed,qba=metrics('har',t,p)['ba'])
            rows.append(json.dumps(raw))
            for cnt in np.unique(g):
                i=np.flatnonzero(g==cnt)[0]
                pi,_,gi,mi,hi,yi=predict12(k,m,T[i:i+1])
                assert (p[i]==pi[0] and g[i]==gi[0] and np.array_equal(yi[0],y[i])
                        and np.array_equal(mi[0],mask[i]) and np.array_equal(hi[0],H[i]))
                online+=1
        subprocess.run(['node','hardware/energy12.js','tmp/altverify.json'],input=('\n'.join(rows)+'\n').encode(),check=True)
        ref={r['k']:r for r in adjust12.array('alt0') if r['n']==n and r['seed']==seed}
        for row in json.loads(Path('tmp/altverify.json').read_text()):
            for f in ['qba','avg','nJ','power','leak','overhead','transition','wakes','standby']:
                assert abs(row[f]-ref[row['k']][f])<1e-9,(row['k'],f)
        print('7 calibrated gate-level power replays identical,',online,'single-window checks passed')
if __name__=='__main__':main('--quick' in sys.argv)

