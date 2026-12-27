"""Prepare UCI data locally. Paths for the downloaded, original zip files go in argv[1]."""
from pathlib import Path
from zipfile import ZipFile
import hashlib, io, sys, json
import numpy as np
from sklearn.model_selection import train_test_split
src=Path(sys.argv[1]) if len(sys.argv)>1 else Path('downloads')
dest=Path('data');dest.mkdir(exist_ok=True)
def load(name,expected):
    f=src/(name+'.zip')
    assert hashlib.sha256(f.read_bytes()).hexdigest()==expected,name
    return ZipFile(f)
def write(name,A,y,J,K,shape,group):
    assert A.shape==(len(y),int(np.prod(shape))) and np.isfinite(A).all()
    J,K=np.array(J),np.array(K)
    assert len(np.intersect1d(J,K))==0 and len(J)+len(K)==len(y)
    assert np.unique(y[J]).tolist()==np.unique(y[K]).tolist()==list(range(y.max()+1))
    if name!='digit':assert not set(group[J]).intersection(group[K])
    np.savez_compressed(dest/(name+str(A.shape[1])+'.npz'),X=A.astype('f'),y=y.astype('i'),train=J,test=K,shape=shape,group=group)
    print(name,A.shape,len(J),len(K),np.bincount(y[K]))
o=load('human+activity+recognition+using+smartphones','c00b803081a5c797cd5e4b83700a9810b38d53d9d84e01917e090e1fdbc81031')
h=ZipFile(io.BytesIO(o.read('UCI HAR Dataset.zip')))
def har(where,what):
    return np.loadtxt(io.BytesIO(h.read('UCI HAR Dataset/'+where+'/'+what+'_'+where+'.txt')),dtype='f')
axes=['total_acc_x','total_acc_y','total_acc_z','body_gyro_x','body_gyro_y']
a=np.concatenate([np.stack([har(t,'Inertial Signals/'+k) for k in axes],axis=1) for t in ('train','test')])
y=np.concatenate([har(t,'y') for t in ('train','test')]).astype(int)-1
subjects=np.concatenate([har(t,'subject') for t in ('train','test')]).astype(int)
for d in (10,50,100):
    jj=np.rint(np.linspace(0,127,d//5)).astype(int)
    write('har',a[:,:,jj].reshape(len(y),d),y,np.arange(7352),np.arange(7352,len(y)),(5,d//5),subjects)
o=load('gas+sensor+array+drift+dataset','91e8f466f202e7a093d657673ce47311c3e90416f7df3057966058961c351fe4')
a=[];y=[];b=[]
for i in range(1,11):
    for line in o.read('Dataset/batch%d.dat'%i).splitlines():
        row=line.split()
        assert len(row)==129 and all(int(v.split(b':')[0])==j for j,v in enumerate(row[1:],1))
        a.append([float(v.split(b':')[1]) for v in row[1:]]);y.append(int(row[0])-1);b.append(i)
a=np.array(a);y=np.array(y);b=np.array(b)
for d in (10,50,100):
    jj=np.rint(np.linspace(0,127,d)).astype(int)
    write('gas',a[:,jj],y,np.flatnonzero(b<=7),np.flatnonzero(b>=8),(5,d//5),b)
o=load('semeion+handwritten+digit','6fb091394714cddda5751d4e1c2781ab094e7cf15de07917fb40e581f19efc75')
x=np.loadtxt(io.BytesIO(o.read('semeion.data')))
y=x[:,256:].argmax(1);a=x[:,:256].reshape(-1,16,16)
assert (x[:,256:].sum(1)==1).all()
J,K=train_test_split(np.arange(len(y)),test_size=.25,random_state=892,stratify=y)
assert not set(a[J].reshape(len(J),-1).astype('b')[i].tobytes() for i in range(len(J))).intersection(v.tobytes() for v in a[K].reshape(len(K),-1).astype('b'))
for r,c in ((2,5),(5,10),(10,10)):
    z=np.stack([a[:,rows][:,:,cols].mean((1,2)) for rows in np.array_split(np.arange(16),r) for cols in np.array_split(np.arange(16),c)],axis=1)
    write('digit',z,y,J,K,(r,c),np.arange(len(y)))

