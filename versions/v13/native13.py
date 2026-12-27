"""An optional single-threaded compiled contact kernel shared by all algorithms.
With --time, randomize matched choices within each seed. Without it, test only."""
from timing13 import *
import ctypes as ct
import platform
fn=None
table=np.array([[['lag','product','curv','max','min'].index(k),a,b,l,L.laneof.get(i,-1)] for i,(k,a,b,l) in enumerate(L.S.bank)],np.int32)
def fast(F,ids,mask=None):
    x=np.ascontiguousarray(F,dtype='d');j=np.ascontiguousarray(ids,dtype='i')
    N=x.shape[2];A=np.empty((len(j),N))
    assert x.shape[:2]==(5,20) and j.ndim==1 and (not len(j) or (j.min()>=0 and j.max()<140))
    if mask is not None:
        assert mask.shape==(5,N) and mask.dtype==np.uint8 and mask.flags.c_contiguous
        assert (table[j,4]>=0).all()
    fn(x.ctypes.data,N,table.ctypes.data,j.ctypes.data,len(j),mask.ctypes.data if mask is not None else None,A.ctypes.data)
    return A
def compute(self,F,ids,offset):
    if self.dense:return fast(F,ids)*self.gate[offset:offset+F.shape[2],[L.laneof[j] for j in ids]].T
    if offset or self.cache is None:
        self.cache=np.ascontiguousarray(self.gate[offset:offset+F.shape[2]].T,dtype='uint8')
    return fast(F,ids,self.cache)
def activate():
    global fn
    import dynamic
    path=Path('tmp')/('active13.dll' if sys.platform=='win32' else 'active13.so')
    path.parent.mkdir(exist_ok=True)
    if sys.platform=='win32':
        subprocess.run(['cmd.exe','/d','/c','compile13.cmd'],check=True)
    else:
        subprocess.run(['gcc','-O3','-std=c99','-march=native','-ffp-contract=off','-shared','-fPIC','contact13.c','-o',str(path)],check=True)
    fn=ct.CDLL(str(path.resolve())).evaluate13
    fn.argtypes=[ct.c_void_p,ct.c_int,ct.c_void_p,ct.c_void_p,ct.c_int,ct.c_void_p,ct.c_void_p];fn.restype=None
    old=L.activity
    rng=np.random.default_rng(546)
    z=rng.normal(size=(5,20,441))
    assert np.allclose(old(z,list(range(140))),fast(z,list(range(140))),atol=1.e-11)
    test=list(L.laneof)
    labels=[L.laneof[i] for i in test]
    m=(rng.random((5,z.shape[2]))>.5).astype('uint8')
    assert np.allclose(old(z,test)*m[labels],fast(z,test,m),atol=1.e-11)
    L.activity=fast
    dynamic.Routes.compute=compute
def audit_native(full=True):
    pts=list(dict.fromkeys((k,n) for _,k,n in points(trials())))
    checks=0
    for seed in audit if full else audit[:1]:
        for n in sorted(set(x[1] for x in pts)):
            X,Y,w,T,t,c=split('har',seed,n,'equal')
            for k,b in pts:
                if n!=b:continue
                m=make(k,X,Y,w,seed)
                old=ref[k,n,seed]
                assert np.array_equal(m['idx'],old[0])
                assert all(np.array_equal(q(a),q(b)) for a,b in zip(m['reg'],old[1]))
                checks+=1
    print(checks,'matched C models agree with Python',flush=True)
if __name__=='__main__':
    ref={};target=points(trials())
    for s in audit if '--time' in sys.argv else audit[:1]:
        for k,n in dict.fromkeys((k,n) for _,k,n in target):
            m=make(k,*split('har',s,n,'equal')[:3],s)
            ref[k,n,s]=(m['idx'],m['reg'])
    activate()
    audit_native('--time' in sys.argv)
    if '--time' in sys.argv:measure('native')

