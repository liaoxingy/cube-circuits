"""Compile local training once, out of time. Merge normalization/feature assembly
for each arriving batch, for both the new learner and the incremental ridge."""
import methods14 as M
from methods14 import *
plain=Front.features
def activate14():
    activate()
    libpath=Path('tmp')/('prep14.dll' if sys.platform=='win32' else 'prep14.so')
    if not libpath.exists():
        if sys.platform=='win32':subprocess.run(['cmd.exe','/d','/c','prepare14.cmd'],check=True)
        else:subprocess.run(['gcc','-O3','-std=c11','-ffp-contract=off','-shared','-fPIC','incoming14.c','-lm','-o',str(libpath)],check=True)
    global incoming
    incoming=ct.CDLL(str(libpath.resolve())).incoming14
    incoming.argtypes=[ct.c_void_p,ct.c_int,ct.c_void_p,ct.c_void_p,ct.c_void_p,ct.c_int]+[ct.c_void_p]*5
    incoming.restype=None
    Front.features=fused;MoreRidge.fit=sufficient
def extract(s,x,f=None):
    x=mat(x)
    assert x.shape[1]==100 and x.ndim==2
    if f is not None:
        if not hasattr(f,'defs'):
            f.defs=np.ascontiguousarray(C.table[f.idx])
            assert f.defs[:,4].min()>=0 and f.cut==.18
            f.ptr=[a.ctypes.data for a in [f.loc,f.width,f.mu,f.sd]]
        table=f.defs;args=f.ptr
    else:table=C.table;args=[None]*4
    result=np.empty((len(x),len(table)+(21 if f is not None else 16)))
    incoming(x.ctypes.data,len(x),s[0].ctypes.data,s[1].ctypes.data,table.ctypes.data,len(table),
         *args,result.ctypes.data)
    return result
def fused(self,X):return extract(self.s,X,self)
def sufficient(self,X,Y):
    F=extract(self.s,X)
    self.G+=F.T@F;self.B+=F.T@Y;self.n+=len(X)
if __name__=='__main__':
    activate14()
    X,Y,T,t=source(audit[0])
    for k in routes:
        c=routes[k];f=Front(X[:start],Y[:start],c.layout,c.cap)
        x=f.features(X);a=plain(f,X)
        print(k,len(f.idx),np.abs(a-x).max(),flush=True)
        assert np.allclose(a,x,atol=1e-10)
    z=L.S.transform(X,standard(X[:128]))
    u=extract(standard(X[:128]),X)
    assert np.allclose(u[:,:-1],np.column_stack([L.S.base(z),C.fast(z.transpose(1,2,0),np.arange(140)).T]))

