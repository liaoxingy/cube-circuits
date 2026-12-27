"""用 NumPy 独立验证冻结模型的响应与汇总统计。"""
import csv
import json
from pathlib import Path
import subprocess
import numpy as np

base = Path(__file__).resolve().parent
out = base / 'results'
def read(name):
    return json.loads((out/name).read_text(encoding='utf8'))
def rows(name):
    with (out/name).open(encoding='utf8', newline='') as src:
        return list(csv.DictReader(src))
book, frozen = read('summary.json'), read('frozen.json')
data = rows('trials.csv')
assert len(data) == 16*7*4
for key, trials in book['tasks'].items():
    for n, stats in trials.items():
        sample = [r for r in data if r['key']==key and r['n']==n]
        assert len(sample)==16
        for metric in ('rmse','mae','r2','p95','direct','plain','quadratic','random'):
            avg = np.mean([float(r[metric]) for r in sample])
            assert np.isclose(avg, stats[metric], rtol=1e-11, atol=1e-13)
for side, s in book['wiring'].items():
    a=[r for r in rows('wiring.csv') if r['size']==side]
    assert len(a)==128 and all(r['verified']=='true' for r in a)
    assert all(int(r['first'])>=int(r['last'])>=int(r['lower']) for r in a)
    assert np.isclose(sum(float(r['removed']) for r in a)/sum(float(r['first']) for r in a),s['saved'])
samples=[r for r in rows('holdout.csv') if r['task']=='coupled']
X=np.array([[float(r['x']),float(r['y'])] for r in samples])
assert X.shape==(1024,2)
def truth(x):
    a,b=x.T
    return np.sin(2.5*a-1.5*b)+0.4*np.exp(a*b)-.2*b**3
def basis(x,dirs,k):
    z=x@dirs.T
    features=np.cos(np.arccos(np.clip(z,-1,1))[:,:,None]*np.arange(1,k+1))
    return np.column_stack([np.ones(len(z)),features.reshape(len(z),-1)/np.sqrt(len(dirs))])
p=frozen['model']
dirs=np.array([q['dir'] for q in p['probes']])
y=basis(X,dirs,frozen['degree'])@np.array(p['weights'])
assert np.max(np.abs(y-np.array([float(r['pred']) for r in samples])))<1e-10
assert np.max(np.abs(truth(X)-np.array([float(r['truth']) for r in samples])))<1e-12
# 仅从 JS 取得未加标签的训练点和几何方向，在这里重新计算标签并作集中式最小二乘求解。
src="""const M=require('./learn'),G=require('./routes');
const d=M.data('coupled',64,4051),net=G.compile(G.generate({seed:892}),2);
console.log(JSON.stringify({inputs:d.train.X,dirs:G.choose(net).map(q=>q.dir)}));"""
t=json.loads(subprocess.check_output(['node','-e',src],cwd=base))
tr=np.array(t['inputs'])
assert not set(map(tuple,tr))&set(map(tuple,X))
B=basis(tr,np.array(t['dirs']),frozen['degree'])
U=np.vstack([B,np.eye(B.shape[1])*np.sqrt(len(B)*book['lambda'])])
v=np.concatenate([truth(tr),np.zeros(B.shape[1])])
theta=np.linalg.lstsq(U,v,rcond=None)[0]
ref=basis(X,np.array(t['dirs']),frozen['degree'])@theta
gap=np.max(np.abs(ref-y))
rank=np.linalg.matrix_rank(B)
assert rank==36 and gap<1e-7
print('PASS | 448 runs, 384 graphs, 1024 frozen outputs')
print('Training shape:',B.shape,'rank:',rank,'RMSE:',np.sqrt(np.mean((y-truth(X))**2)))
print('Largest prediction gap relative to a centralized NumPy least-squares solve:',gap)
