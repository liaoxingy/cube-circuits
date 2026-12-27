"""Assemble from recorded observations. No training or compiler needed for this step."""
from analysis14 import *
from recursive14 import aggregate2
from zipfile import ZipFile,ZIP_DEFLATED
import hashlib
html='立方体局部持续学习实验室_v14.html'
archive='立方体局部持续学习实验_v14_源码与数据.zip'
def build(out,pack_zip):
    out.mkdir(parents=True,exist_ok=True)
    obj=summarize()
    snapshots=[]
    for part in ['0','5','10','15']:
        for r in json.loads(Path('results/trace'+part+'.json').read_text()):
            r.pop('idx')
            snapshots.append(r)
    obj.update(cadence=aggregate2(),snapshots=snapshots,seeds=audit)
    assert len(snapshots)==720
    p=out/html;source=Path('report14.html').read_text('utf8')
    p.write_text(source.replace('__DATA__',json.dumps(obj,separators=(',',':'),allow_nan=False)).replace('__APP__',Path('interface14.js').read_text('utf8')),encoding='utf8')
    subprocess.run(['node','check14.js',str(p)],check=True)
    if not pack_zip:return
    files=[f for ext in ['*.py','*.c','*.cmd'] for f in Path('.').glob(ext)]+[Path(x) for x in ['README.md','requirements.txt','report14.html','interface14.js','check14.js']]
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

