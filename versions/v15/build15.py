"""Assemble the standalone offline report from saved experiments."""
import hashlib,json,subprocess,sys
from zipfile import ZipFile,ZIP_DEFLATED
from pathlib import Path
from report15 import *
import order15
def generate():
    extend()
    z=finaldata()
    z['ordered']=order15.compare15()
    L0={r['k']:r for r in limit15.summary()}
    old={r['k']:r for r in loadcsv('summary15') if int(r['n'])==768}
    f=[dict(name=descr,cap=cap,ba=L0[k]['again'],hits=L0[k]['againHits'],last=L0[k]['finalHits'],
        w=next(x['10'] for x in z['rows'] if x['k']==k and x['n']==768) if k in z['main'] else float(old[k]['power']))
       for k,cap,descr in [('mini3',9,'紧凑版 · 3 次'),('mini2',9,'紧凑版 · 2 次'),('h3',12,'宽版 · 3 次'),('hybrid',12,'宽版 · 2 次')]]
    f.append(dict(name='宽版 · 1 次',cap=12,ba=float(old['v15']['fresh']),hits=int(old['v15']['passes']),last=None,w=float(old['v15']['power'])))
    z['variants']=f
    return z
def build(dest,pack):
    out=Path(dest);out.mkdir(parents=True,exist_ok=True)
    page=out/'立方体零岭回归持续学习实验室_v15.html'
    raw=Path('page15.html').read_text('utf8')
    data=json.dumps(generate(),separators=(',',':'),allow_nan=False)
    page.write_bytes(raw.replace('__DATA__',data).replace('__SCRIPT__',Path('app15.js').read_text('utf8')).encode())
    subprocess.run(['node','check15.js',str(page)],check=True)
    if pack:
        root=Path('.')
        names=[f for pattern in ['*.py','*.cmd','*.c'] for f in root.glob(pattern) if f.name not in ('build14.py','verify14.py')]
        names.extend(Path(n) for n in ['page15.html','app15.js','check15.js','README.md','requirements.txt'])
        for folder in ['data','previous','hardware','results']:names.extend(x for x in Path(folder).glob('*') if x.is_file())
        p=out/'立方体零岭回归持续学习_v15_源码与数据.zip';sha=[]
        with ZipFile(p,'w',ZIP_DEFLATED,compresslevel=6) as zp:
            for x in sorted(names)+[page]:
                b=x.read_bytes();name=x.name if x==page else x.as_posix()
                assert '..' not in Path(name).parts and not Path(name).is_absolute()
                sha.append(hashlib.sha256(b).hexdigest()+'  '+name)
                zp.writestr(name,b)
            zp.writestr('SHA256SUMS.txt','\n'.join(sha)+'\n')
        with ZipFile(p) as zp:
            assert zp.testzip()==None and len(zp.namelist())==len(set(zp.namelist()))
            print(len(zp.namelist()),'verified files',page.stat().st_size,p.stat().st_size)
if __name__=='__main__':build(sys.argv[1] if len(sys.argv)>1 else 'release','--zip' in sys.argv)
