"""Rebuild the offline app, including state timelines, from the supplied traces."""
from periodic13 import *
from zipfile import ZipFile,ZIP_DEFLATED
import hashlib
html='立方体分级休眠实验室_v13.html'
archive='立方体分级休眠实验_v13_源码与数据.zip'
def timeline(info,pack):
    bills,pred,seq,mixed,y,sub=pack
    starts=teststarts()
    for v in info['views']:
        k,n,s=v['k'],v['n'],v['seed']
        r=bills[tails.get(k,k),n,s]
        a=seq[n,s]
        X,Y,w,T,t,_=split('har',s,n,'equal')
        mask=Sim(len(y),False,1).base(q(L.S.transform(T,standard(X))))[:,10:]
        assert np.array_equal((mask>=int(q(threshold)))@np.array([1,2,4,8,16]),a.mask)
        v['diff']=mask.astype(int).tolist()
        v['lanes']=[]
        calc,delay=W.replay(r,a,details=True)
        test=np.zeros(len(y))
        for j in range(5):
            d=next((d for d in v['domains'] if d['j']==j),None)
            if not d:v['lanes'].append(dict(state='4'*len(y),dt=0,bits=0));continue
            rise,restore,dt,cut,h,hold=W.price(d,W.base)
            state=[]
            for i,m in enumerate(a.mask):
                if starts[i]:counter=W.Counter(h)
                z,up=counter.step(bool(m&(1<<j)))
                state.append('3' if up else str(z))
                if up:test[i]+=dt
            v['lanes'].append(dict(state=''.join(state),dt=dt,bits=32*d['words']))
        assert np.allclose(delay,test)
        v['peak']=int(np.argmax(test))
        del v['domains'];del v['active']
    return info
def build(out,pack_zip):
    out.mkdir(parents=True,exist_ok=True)
    pack=series()
    sets,targets,pairs=assemble(pack)
    sens,whole,replay=analyze(pack)
    slots=compare(pack)
    obj=dict(sets=sets,targets=targets,pairs=pairs,sens=sens,slots=slots,
        replay=timeline(replay,pack),sizes=sizes12)
    p=out/html;source=Path('report13.html').read_text('utf8')
    p.write_text(source.replace('__DATA__',json.dumps(obj,separators=(',',':'),allow_nan=False)).replace('__APP__',Path('interface13.js').read_text('utf8')),encoding='utf8')
    subprocess.run(['node','check13.js',str(p)],check=True)
    if not pack_zip:return
    files=list(Path('.').glob('*.py'))+[Path(x) for x in ['contact13.c','compile13.cmd','README.md','requirements.txt','report13.html','interface13.js','check13.js']]
    for fold in ['data','hardware','previous','results']:
        files.extend(f for f in Path(fold).glob('*') if f.is_file())
    target=out/archive;sums=[]
    with ZipFile(target,'w',ZIP_DEFLATED,compresslevel=7) as z:
        for f in sorted(files)+[p]:
            name=f.as_posix() if f!=p else html
            assert not Path(name).is_absolute() and '..' not in Path(name).parts
            z.write(f,name);sums.append(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+name)
        z.writestr('SHA256SUMS.txt','\n'.join(sums)+'\n')
    with ZipFile(target) as z:
        assert z.testzip() is None and len(z.namelist())==len(set(z.namelist()))
        for line in z.read('SHA256SUMS.txt').decode().splitlines():
            expected,name=line.split('  ',1)
            assert hashlib.sha256(z.read(name)).hexdigest()==expected
    print(len(files)+2,'entries verified, bytes:',p.stat().st_size,target.stat().st_size)
if __name__=='__main__':build(Path(sys.argv[1] if len(sys.argv)>1 else 'release'),'--zip' in sys.argv)

