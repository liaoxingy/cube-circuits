"""Secondary paired study. Only the final ridge coefficient changes. Use
the same subject split, training rows, pricing, routing, thresholds and simulator."""
from wake import *
from tune12 import options
from summary12 import csvread,array,key,mean
import statistics as st
import subprocess
def choose():
    g=csvread('tune12')
    ret={}
    for k in options:
        grid=sorted(set(float(r['alpha']) for r in g))
        ret[k]=max(grid,key=lambda a:st.mean(float(r['ba']) for r in g if r['k']==k and float(r['alpha'])==a))
    return ret
def run(start,end):
    a=choose();part=str(start);Path('tmp').mkdir(exist_ok=True)
    child=Popen(['node','hardware/energy12.js','tmp/alt'+part+'.json'],stdin=PIPE)
    for n in sizes12:
        for s in audit[start:end]:
            X,Y,w,T,t,c=split('har',s,n,'equal')
            for k in options:
                m=train(k,X,Y,w,s,a[k])
                p,raw,g,b,h,y=predict12(k,m,T,teststarts(),True,seed=751+s)
                raw.update(k=k,n=n,seed=s,qba=metrics('har',t,p)['ba'],alpha=a[k])
                child.stdin.write((json.dumps(raw,separators=(',',':'))+'\n').encode())
        print(part,n,flush=True)
    child.stdin.close();assert child.wait()==0
    f=Path('tmp/alt'+part+'.json')
    assert len(json.loads(f.read_text()))==len(audit[start:end])*len(options)*len(sizes12)
    f.replace('results/alt'+part+'.json')
def timer():
    a=choose();out=[]
    X,Y,w,*_=split('har',audit[0],512,'equal')
    for k in options:train(k,X,Y,w,audit[0],a[k])
    for rep in range(3):
        rng=np.random.default_rng(6002+rep)
        for n in rng.permutation(sizes12):
            for s in rng.permutation(audit):
                seed=int(s);n=int(n)
                X,Y,w,*_=split('har',seed,n,'equal')
                for k in rng.permutation(options):
                    start=tick();m=train(k,X,Y,w,seed,a[k]);ms=tick()-start
                    out.append(dict(k=k,n=n,seed=seed,rep=rep,ms=ms))
        save('alt_timing',out);print('timing',len(out),flush=True)
def aggregate():
    baseline={key(r):r for r in csvread('combined12')}
    tm=defaultdict(list);groups=defaultdict(list)
    for r in csvread('alt_timing'):tm[key(r)].append(float(r['ms']))
    rows=[]
    for part in ['0','5','10','15']:
        for r in array('alt'+part):
            ident=key(r);assert len(tm[ident])==3 and not r['overflow']
            orig=baseline[ident];assert r['avg']==float(orig['avg']) and r['installed']==int(orig['installed'])
            assert abs(r['power']-r['leak']-.01*r['nJ'])<1e-9
            assert abs(r['nJ']-sum(x['nJ'] for x in r['parts'].values()))<1e-9
            assert abs(r['leak']-sum(x['leak'] for x in r['parts'].values()))<1e-9
            assert r['zones']==float(orig['zones']) and r['wakes']==float(orig['wakes'])
            groups[ident[:2]].append(r)
    for k in options:
        for n in sizes12:
            g=groups[k,n];assert [r['seed'] for r in g]==audit
            b=[r['qba'] for r in g]
            d=dict(k=k,n=n,alpha=g[0]['alpha'],ba=st.mean(b),hits84=sum(x>=.84 for x in b),hits85=sum(x>=.85 for x in b),
                   success=sorted(b)[4],ms=st.median(st.median(tm[k,n,s]) for s in audit),scores=b)
            d.update({f:mean(g,f) for f in 'avg installed nJ leak power overhead standby wakes idle zones transition mult'.split()})
            for name in ('work','detect','select','join','enable','flag'):
                d[name]=st.mean(x['parts'].get(name,{}).get('nJ',0.) for x in g)
            rows.append(d)
    save('adjusted12',rows)
    return rows
if __name__=='__main__':
    if sys.argv[1]=='time':
        timer()
        for r in aggregate():print(r['k'],r['n'],round(100*r['ba'],3),r['hits84'],r['hits85'],round(r['ms'],3),round(r['power'],3))
    else:run(int(sys.argv[1]),int(sys.argv[2]))

