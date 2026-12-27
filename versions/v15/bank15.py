"""Per-zone fixed roots and optional child menus. Index numbers refer to the supplied V13/V14 feature bank."""
from fused14 import *
def additional(j):
    # Other five sensor pairs, central intersection + left and right delays.
    edges=[(0,4),(1,3),(0,2),(2,3),(2,4)]
    l,r=edges[j]
    return [L.S.bank.index(('lag',a,b,k)) for a,b,k in
       [(l,r,0),(l,r,1),(r,l,1),(l,r,2),(r,l,2),(l,r,3),(r,l,3)]]+[L.S.bank.index(('product',l,r,0))]
def extend():
    for j in range(5):
        for u in additional(j):
            assert L.laneof.get(u,j)==j
            L.laneof[u]=j; C.table[u,4]=j
def bank15(code):
    clusters=[]
    for j in range(5):
        (i,c),g=L.GRAPH[j]
        e=g[c][0];p=g[c][2];r=g[c][1];a=125+[0,5,9,12,14][j]
        base=[i,i+1,i+2,120+j,115+j,110+j,c,e]
        if code==0:xs=base
        elif code==1:xs=base+[r,g[e][0],g[r][0],p]
        elif code==2:xs=base+[i+3,i+4,i+5,i+6]
        elif code==3:xs=base+[i+3,i+4,i+5,r,g[e][0],g[r][0],p,a]
        elif code==4:xs=base+[k for k in g if k not in base]
        elif code==5:xs=[i,i+1,i+2,i+3,i+4,i+5,i+6,i+7]
        elif code==6:xs=[i,i+1,i+2,i+3,i+4,120+j,115+j,110+j]
        elif code==7:xs=[i,i+1,i+2,i+3,i+4,i+5,c,e]
        elif code==8:xs=[i,i+1,i+2,i+3,i+4,i+5,120+j,115+j,110+j,c,e,r]
        elif code==9:xs=base+[i+3,i+4,r,g[e][0]]
        elif code==10:xs=base+[i+3,i+4,i+5,i+6,r,g[e][0],g[r][0],g[g[e][0]][0]]
        elif code==11:xs=base+[i+3,i+4,i+5,i+6,r,g[e][0],g[r][0],g[g[e][0]][0],i+7,g[g[r][0]][0]]
        elif code==12:xs=base+[r,g[e][0],g[r][0],p]+additional(j)[:3]+additional(j)[-1:]
        elif code==13:xs=base+[r,g[e][0],g[r][0],p]+additional(j)
        elif code==14:xs=base[:6]+additional(j)[:2]+[c,e,r,g[e][0],g[r][0],p]+additional(j)[2:5]+additional(j)[-1:]
        elif code==15:xs=base+[r,g[e][0],g[r][0],p]+additional(j)[:5]+[i+3,i+4,i+5]
        elif code==16:xs=base[:6]+additional(j)[:2]+[c,e,r,g[e][0],g[r][0],p]
        elif code==17:xs=base[:6]+additional(j)[:2]
        clusters.append(xs)
        assert all(L.laneof[k]==j for k in xs) and len(set(xs))==len(xs)
    return np.array(clusters).reshape(-1)
def design(x,cut,code,extra=0):
    z=L.S.transform(x,standard(x[:128]));h=L.S.base(z);on=h[:,10:]>=cut
    ids=bank15(code);lanes=np.repeat(np.arange(5),len(ids)//5);active=on[:,lanes]
    a=C.fast(z.transpose(1,2,0),ids,np.ascontiguousarray(on.T,dtype='uint8')).T
    mu=a[:128].sum(0)/active[:128].sum(0).clip(1);a-=mu*active
    f=a/scatter(a[:128],active[:128]).clip(.04)
    b=(h-h[:128].mean(0))/h[:128].std(0).clip(.08)
    values=[b,on,f,np.ones(len(x))]
    if extra:
        m=abs(b[:,:5]);values.append((m-m[:128].mean(0))/m[:128].std(0).clip(.2))
    own=np.array([-1]*15+list(range(5))+lanes.tolist()+[-1]*(1+5*extra),np.int32)
    return mat(np.column_stack(values)),own
def trial():
    import online14
    activate14();out=[]
    for fold in range(1,6):
        for s in seeds[:3]:
            X,Y,T,t=source(s,fold)
            for code in range(12):
                for cut in (.18,.035,0.):
                    F,own=design(np.vstack([X[:768],T]),cut,code,1)
                    for lr,epoch in [(.6,3),(.95,5)]:
                        w=np.zeros((F.shape[1],6));avg=w.copy();mem=np.zeros((5,5));stats=np.zeros(11)
                        j=0
                        for n in batchend(768):
                            for rep in range(epoch):
                                online14.step(n-j,len(w),F[j:].ctypes.data,Y[j:].ctypes.data,own.ctypes.data,w.ctypes.data,avg.ctypes.data,mem.ctypes.data,stats.ctypes.data,None,2,lr,.24,.32)
                            j=n
                        ba=metrics('har',t,(F[768:]@avg).argmax(1))['ba']
                        out.append(dict(fold=fold,seed=s,code=code,gate=cut,lr=lr,n=len(w),ba=ba))
        print(fold,flush=True)
    save('bank15',out)
    rec=[]
    for code in range(12):
        for cut in [.18,.035,0.]:
            for lr in (.6,.95):
                a=[r for r in out if r['code']==code and r['gate']==cut and r['lr']==lr]
                rec.append([round(100*np.mean([x['ba'] for x in a]),3),code,a[0]['n'],cut,lr])
    print(*sorted(rec,reverse=True)[:12],sep='\n')
    print(*sorted([r for r in rec if r[3]==.18],reverse=True),sep='\n')
if __name__=='__main__':trial()
