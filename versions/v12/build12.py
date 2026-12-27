"""Build the offline V12 report, exercise UI controls and verify the archive."""
from summary12 import *
import adjust12,matched12,intervals12
from zipfile import ZipFile,ZIP_DEFLATED
import subprocess,hashlib
html='立方体动态唤醒实验室_v12.html'
zipname='立方体动态唤醒实验_v12_源码与数据.zip'
def render(target,pack):
    target.mkdir(exist_ok=True,parents=True)
    d=stats()
    d.update(trace=traces(),adjusted=adjust12.aggregate(),matched=matched12.summarize(),bounds=intervals12.paired())
    d.update(altpairs=intervals12.fixed(d['adjusted']))
    src=Path('report12.html').read_text('utf8')
    src=src.replace('__DATA__',json.dumps(d,separators=(',',':'),allow_nan=False)).replace('__APP__',Path('interface12.js').read_text('utf8'))
    dest=target/html;dest.write_text(src,encoding='utf8')
    subprocess.run(['node','check12.js',str(dest)],check=True)
    if not pack:return
    files=list(map(Path,('README.md','requirements.txt','report12.html','interface12.js','check12.js')))
    files.extend(Path('.').glob('*.py'))
    for folder in ('hardware','results','data'):
        files.extend(x for x in Path(folder).glob('*') if x.is_file())
    out=target/zipname
    lines=[]
    with ZipFile(out,'w',ZIP_DEFLATED,compresslevel=6) as z:
        for x in sorted(files)+[dest]:
            name=html if x==dest else x.as_posix()
            z.write(x,name);lines.append(hashlib.sha256(x.read_bytes()).hexdigest()+'  '+name)
        z.writestr('SHA256SUMS.txt','\n'.join(lines)+'\n')
    with ZipFile(out) as z:
        assert z.testzip() is None and len(z.namelist())==len(set(z.namelist()))
        for s in z.read('SHA256SUMS.txt').decode().splitlines():
            sig,n=s.split('  ',1);assert not Path(n).is_absolute() and '..' not in Path(n).parts
            assert sig==hashlib.sha256(z.read(n)).hexdigest()
        print('Verified',len(z.namelist()),'files. HTML and ZIP bytes',dest.stat().st_size,out.stat().st_size)
if __name__=='__main__':render(Path(sys.argv[1] if len(sys.argv)>1 else 'release'),'--zip' in sys.argv)

