"""2D ablation with the 192 paired experiments used for V6/V7."""
import numpy as np,json,csv
def make(x,kind):
    a,b=x.T;v=[np.ones(len(a)),a,b]
    if kind in ('contact','cascade','grid'):v+=[a*b]
    if kind=='cascade':v+=[a*a*b,a*b*b]
    if kind=='grid':v+=[a*a,b*b]
    return np.asarray(v).T
def pair(q):
    return np.array(q['X']),np.array(q['y'])
def fit(data,kind):
    x,y=pair(data['train']);z,r=pair(data['validation'])
    F=make(x,kind);G=make(z,kind)
    J=np.eye(F.shape[1]);J[0,0]=0
    def solve(k):return np.linalg.solve(F.T@F+k*J,F.T@y)
    w=min((solve(k) for k in [1e-8,.01,.1,1,10,100,1000]),key=lambda w:np.mean((G@w-r)**2))
    T,t=pair(data['test'])
    return np.sqrt(np.mean((make(T,kind)@w-t)**2))
if __name__=='__main__':
    out=[]
    for data in json.load(open('data/toy.json')):
        vals=[fit(data,k) for k in ['linear','contact','cascade','grid']]
        out.append([data['key'],data['trial']]+vals+[data['frequencyError']])
    with open('results/toy.csv','w',newline='') as fp:
        w=csv.writer(fp);w.writerow(['task','trial','linear','contact','cascade','grid','frequency']);w.writerows(out)
    for key in ['all','mixed','outside','smooth','hinge']:
        rows=[v[2:] for v in out if key=='all' or v[0]==key or key=='mixed' and v[0] in ('pair','both','chain')]
        print(key,np.mean(rows,0))

