"""Locked variants. The four subtractions differ from main in exactly one switch."""
from pilot15b import *
from pilot15c import phase3
from collections import defaultdict
import power13 as P
import statistics as st
main=phase3[58]
hybrid=replace(main,mode=3,rounds=1,relax=.55)
hybrids={'hybrid':hybrid,'hLong':replace(hybrid,memory=0),'hAsk':replace(hybrid,predictor=0),
         'hTree':replace(hybrid,grow=0),'hFix':replace(hybrid,mode=2,rounds=1),
         'h3':replace(hybrid,mode=4)}
opts={'v15':main,'v15a':phase2[23],'medium':phase2[13],'small':phase2[54],'lean':pilot[2],
      'noLong':replace(main,memory=0),'noAsk':replace(main,predictor=0),
      'noTree':replace(main,grow=0),'noFix':replace(main,mode=0),
      'fixed':replace(main,grow=2),'fixedCap':replace(main,grow=3),'revisit':replace(main,mode=2),'noSplit':replace(main,branch=0)}
rnames=['rlsFull','rls7']
refs=['compact','clean7','share','shareS','moments']+rnames
mainlist=['v15','v15a','small','lean']+refs
all15=list(opts)+refs
opts.update(hybrids)
final=opts['h3']
lastset={'nol':replace(final,memory=0),'nog':replace(final,grow=0),
         'nop':replace(final,predictor=0),'fixed12':replace(final,grow=3),
         'rootOnly':replace(final,grow=0,memory=0,predictor=0,mode=0,average=0)}
opts.update(lastset)
compact15=replace(final,budget=9,gate=.18)
opts.update(mini3=compact15,mini2=replace(compact15,mode=3),pruned=replace(opts['nog'],code=17,budget=8))
primary15=['h3','hybrid','v15','revisit','compact','clean7','share','shareS','moments','rlsFull','rls7']
ablate=['nol','nog','nop','fixed12','rootOnly']
reported=primary15+ablate
def labels():
    return dict(h3='V15 三次反馈',hybrid='V15 两次反馈',v15='V15 单次反馈',revisit='V15 去掉末轮局部校正',
      compact='V14 紧凑版',clean7='V14 去掉岭回归',share='V13 宽版',shareS='V13 标准版',moments='全特征增量岭回归',
      rlsFull='全特征 RLS',rls7='V14 同线路 RLS',nol='关闭长期记忆',nog='关闭生长，保留根节点',nop='关闭局部误差预测',
      fixed12='每区固定 12 个交汇',rootOnly='基础单次更新')
def pathrls(k,X,Y,ends,verify=False):
    allcols=k=='rlsFull'
    b=MoreRidge(X) if allcols else Front(X[:128],Y[:128],'local',7)
    def raw(x):return extract(b.s,x) if allcols else b.features(x)
    R=raw(X[:128]) if allcols else b.initial
    n,d=R.shape;scale=R[:,:-1].var(0);scale[scale<1.e-16]=1.
    r0=.01*n*np.diag(np.r_[scale,0.])
    inv=mat(la.solve(R.T@R+r0,np.eye(d),assume_a='pos',check_finite=False))
    w=mat(inv@(R.T@Y[:128]));a=128
    for n in batchend(len(X)):
        if n>128:
            H=raw(X[a:n]);labels=Y[a:n]
            recursive.update14(n-a,d,addr(H),addr(labels),addr(inv),addr(w));a=n
        if n in ends:
            if verify:
                F=raw(X[:n]);direct=la.solve(F.T@F+r0,F.T@Y[:n],assume_a='pos')
                assert np.allclose(direct,w,atol=1e-8)
            if allcols:m=dict(s=b.s,k='all',idx=np.arange(140),reg=(w[:-1].copy(),w[-1].copy()),meta=dict(visited=140))
            else:m=b.unpack(w)
            yield n,m,None
def steps(k,X,Y,ends,seed,verify=False):
    if k in opts:yield from feed(X,Y,ends,opts[k])
    elif k in rnames:yield from pathrls(k,X,Y,ends,verify)
    else:yield from oldx.iterate(k,X,Y,ends,seed)
def meta(k,m,r,n,j):
    default=dict.fromkeys(names15+['sumRows'],0)
    if k in opts:
        default.update(r.report(),sumRows=int(r.count[23]))
        g=l=0
    elif k in rnames:g=1;l=0
    else:
        rep=oldx.record(k,r,m,n,j) if k in oldx.extras else iteration(k,r,m,n,j)
        g=rep['globalFits'];l=rep['localSolves']
    return dict(solve=g,smallSolves=l,rank1=(n-128 if k in rnames else 0),**default)
def predict(k,m,T,s,sample=False):
    return predict12('all' if k in ('moments','rlsFull') else 'wide',m,T,teststarts(),sample,751+s)
def check_hold():
    prepare();out=[]
    for s in audit:
        X,Y,T,t=source(s)
        for k in ['v15a','medium','small','lean','revisit']:
            for n,m,r in steps(k,X[:768],Y[:768],[768],s):
                p,rec,_,_,_,_=predict(k,m,T,s)
                out.append(dict(k=k,seed=s,ba=metrics('har',t,p)['ba'],avg=rec['avg'],live=len(m['idx']),**meta(k,m,r,n,7)))
    save('pre15',out)
    for k in opts:
        g=[x for x in out if x['k']==k]
        if g:print(k,*[round(st.mean(x[f] for x in g),5) for f in ('ba','avg','live','born','dead','silent')],sum(x['ba']>=.84 for x in g))
if __name__=='__main__':check_hold()
