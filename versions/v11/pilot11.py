from life import *
from study10 import split,metrics
def options():
    return [(0,0,'legacy'),(8,4,'legacy'),(10,5,'net'),(12,5,'legacy'),(12,5,'net'),(15,3,'legacy'),(15,3,'net'),(18,3,'net'),(20,2,'net'),(22,2,'net'),(24,2,'net'),(28,2,'net')]
def bench():
    out=[]
    for fold in [1,2]:
      for n in [512,1024]:
        for seed in seeds:
          x,y,w,T,t,_=split('har',seed,n,'equal',fold)
          for p,r,h in options():
            st=tick();m=fit(x,y,w,seed,p/1e4,r,6,rank_mode=h);dt=tick()-st
            Z=S.transform(T,m['s']);H=S.base(Z)
            b=forward(H,m['base']); z=np.partition(b,-2,axis=1)
            F=np.column_stack([H,S.make(Z,m['idx'])]) if len(m['idx']) else H
            score=forward(F,m['reg'])
            a0=metrics('har',t,score.argmax(1))['ba']
            act=(z[:,-1]-z[:,-2]<.45)
            score[~act]=b[~act]
            out.append(dict(p=p,r=r,h=h,fold=fold,n=n,seed=seed,ba=metrics('har',t,score.argmax(1))['ba'],flat=a0,fit=dt,
                         nodes=len(m['idx']),sleep=len(m['meta']['inactive']),probes=m['meta']['visited']))
    save('pilot11',out)
    for p,r,h in options():
        rows=[q for q in out if (p,r,h)==(q['p'],q['r'],q['h'])]
        print(p,r,h,*[round(np.mean([t[k] for t in rows])*(100 if k in ['ba','flat'] else 1),3)
                   for k in ['ba','flat','fit','nodes','sleep','probes']])
if __name__=='__main__':bench()

