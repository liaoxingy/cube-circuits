"""Build the offline experiment. Run from this directory after the CSVs exist."""
from summary10 import *
from zipfile import ZipFile,ZIP_DEFLATED
import subprocess,hashlib
html='立方体自主生长实验室_v10.html'
zipname='立方体自主生长实验_v10_源码与数据.zip'
def build(target,pack):
    target.mkdir(exist_ok=True,parents=True)
    bundle=summary()
    bundle.update(traces=traces(),bank=v9.bank,seeds=seeds,sizes=sizes)
    page=Path('layout.html').read_text('utf8').replace('__DATA__',json.dumps(bundle,separators=(',',':'),allow_nan=False)).replace('__APP__',Path('ui.js').read_text('utf8'))
    dest=target/html;dest.write_text(page,encoding='utf8')
    subprocess.run(['node','check-ui.js',str(dest)],check=True)
    if not pack:return
    files=[p for p in Path('.').iterdir() if p.is_file() and p.suffix in {'.py','.md','.txt','.html','.js'} and p.name not in (html,'SHA256SUMS.txt')]
    for folder in ('hardware','results','data'):
        files.extend(p for p in Path(folder).glob('*') if p.is_file())
    manifest=[]
    with ZipFile(target/zipname,'w',ZIP_DEFLATED,compresslevel=6) as z:
        for item in sorted(files)+[dest]:
            name=item.as_posix() if item!=dest else html
            z.write(item,name)
            manifest.append(hashlib.sha256(item.read_bytes()).hexdigest()+'  '+name)
        z.writestr('SHA256SUMS.txt','\n'.join(manifest)+'\n')
    with ZipFile(target/zipname) as z:
        assert z.testzip()==None and len(z.namelist())==len(set(z.namelist()))
        for rec in z.read('SHA256SUMS.txt').decode().splitlines():
            sha,n=rec.split('  ',1);assert hashlib.sha256(z.read(n)).hexdigest()==sha
        print(len(z.namelist()),'verified',dest.stat().st_size,(target/zipname).stat().st_size)
if __name__=='__main__':build(Path(sys.argv[1] if len(sys.argv)>1 else 'release'),'--zip' in sys.argv)
