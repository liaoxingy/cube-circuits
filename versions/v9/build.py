"""Build the single-file experiment and optional verified archive."""
from aggregate import *
from zipfile import ZipFile,ZIP_DEFLATED
import hashlib,subprocess
html='立方体分层学习实验室_v9.html'
archive='立方体分层学习实验_v9_源码与数据.zip'
def build(folder,pack=False):
    folder.mkdir(exist_ok=True,parents=True)
    h=Path('layout.html').read_text('utf8')
    text=h.replace('__DATA__',bundle()).replace('__LOGIC__',Path('replay.js').read_text('utf8')+'\n'+Path('ui.js').read_text('utf8'))
    assert '__LOGIC__' not in text and '__DATA__' not in text
    f=folder/html;f.write_text(text,encoding='utf8')
    subprocess.run(['node','verify.js',str(f)],check=True)
    if not pack:return
    files=sorted([p for p in Path('.').iterdir() if p.is_file() and p.suffix in ['.js','.py','.txt','.md','.html'] and p.name not in (html,'SHA256SUMS.txt')]+list(Path('results').glob('*.*'))+list(Path('data').glob('*.npz')))
    with ZipFile(folder/archive,'w',ZIP_DEFLATED,compresslevel=6) as z:
        dig=[]
        for p in files+[f]:
            name=p.as_posix() if p!=f else html
            z.write(p,name)
            dig.append(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+name)
        z.writestr('SHA256SUMS.txt','\n'.join(dig)+'\n')
    with ZipFile(folder/archive) as z:
        assert z.testzip() is None and len(z.namelist())==len(set(z.namelist()))
        for line in z.read('SHA256SUMS.txt').decode().splitlines():
            sha,name=line.split('  ',1);assert hashlib.sha256(z.read(name)).hexdigest()==sha
        print(len(z.namelist()),'verified',f.stat().st_size,(folder/archive).stat().st_size)
if __name__=='__main__':build(Path(sys.argv[1] if len(sys.argv)>1 else 'release'),'--zip' in sys.argv)
