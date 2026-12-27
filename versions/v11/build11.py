"""Build the offline V11 report, exercise UI controls and verify the archive."""
from summary11 import *
import fine11
from zipfile import ZipFile,ZIP_DEFLATED
import subprocess,hashlib
html='立方体生存成本实验室_v11.html'
zipname='立方体生存成本实验_v11_源码与数据.zip'
def render(target,pack):
    target.mkdir(exist_ok=True,parents=True)
    d=merge()
    d.update(fine=fine11.report())
    d.update(plots=episodes(),price=L.prices.tolist(),bank=L.S.bank,lanes=[L.laneof.get(i,-1) for i in range(140)])
    src=Path('report11.html').read_text('utf8')
    src=src.replace('__DATA__',json.dumps(d,separators=(',',':'),allow_nan=False)).replace('__APP__',Path('interface11.js').read_text('utf8'))
    dest=target/html;dest.write_text(src,encoding='utf8')
    subprocess.run(['node','check11.js',str(dest)],check=True)
    if not pack:return
    files=list(map(Path,('README.md','requirements.txt','report11.html','interface11.js','check11.js')))
    files.extend(Path(f+'.py') for f in ['core','slices','garden','real','weights','study10','cascade','life','calibrate',
        'pilot11','quant','bench11','verify11','replay11','summary11','fine11','build11'])
    for folder in ('hardware','results','data','previous'):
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

