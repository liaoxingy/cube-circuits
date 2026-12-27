"""Render and check an offline report from the measured CSV and JSON records."""
import json,sys,hashlib,zipfile
from pathlib import Path
from summary import make,rows
title='立方体学习实验室_v8.html'
package='立方体学习实验_v8_源码与数据.zip'
target=Path(sys.argv[1]) if len(sys.argv)>1 else Path('release')
target.mkdir(parents=True,exist_ok=True)
def pack():
    data=make()
    for i in data['energy']:
        c=next((r for r in data['curves'] if r['task']=='har' and r['d']==100 and r['method']==i['method'] and r['n']==i['n']),None)
        if c:assert abs(c['ba']-i['fp'])<1e-7,(i,c)
        if i['mode']!='128':assert i['pass_count']>=4
    for i in data['subject']:
        c=next((r for r in data['curves'] if r['task']=='har' and r['d']==100 and r['method']==i['method'] and r['n']==128),None)
        if c:assert abs(c['ba']-i['official'])<1e-7
    assert len(data['curves'])==942 and len(data['energy'])==27 and len(data['subject'])==15
    assert len(rows('toy'))==192
    text=Path('layout.html').read_text('utf8').replace('__DATA__',json.dumps(data,allow_nan=False,separators=(',',':'))).replace('__APP__',Path('ui.js').read_text('utf8'))
    assert '__DATA__' not in text and '__APP__' not in text
    (target/title).write_text(text,encoding='utf8')
    print((target/title).resolve(),(target/title).stat().st_size)
    if '--zip' not in sys.argv:return
    files=[p for p in Path('.').iterdir() if p.is_file() and p.suffix in ('.py','.md','.txt','.html','.js') and p.name not in (title,'SHA256SUMS.txt')]
    for root in ('hardware','source','results','data'):
        files.extend(p for p in Path(root).rglob('*') if p.is_file() and p.name!='toy.json')
    with zipfile.ZipFile(target/package,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        manifest=[]
        for f in sorted(files)+[target/title]:
            name=title if f==target/title else f.as_posix()
            z.write(f,name);manifest.append(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+name)
        z.writestr('SHA256SUMS.txt','\n'.join(manifest)+'\n')
    with zipfile.ZipFile(target/package) as z:
        assert z.testzip() is None and len(z.namelist())==len(set(z.namelist()))
        for line in z.read('SHA256SUMS.txt').decode().splitlines():
            dig,p=line.split('  ',1)
            assert hashlib.sha256(z.read(p)).hexdigest()==dig
        print((target/package).resolve(),(target/package).stat().st_size,len(z.namelist()),'entries checked')
if __name__=='__main__':pack()
