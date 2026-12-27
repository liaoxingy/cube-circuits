from online14 import *
choice=[]
for route in ['rank','adj']:
 for loss,lr in [(0,.01),(0,.04),(0,.16),(1,.4),(1,1.),(2,.25),(2,.8)]:
    for warm in [1,4]:
        choice.append(Rule(loss,lr,(.12,.08,.15)[loss],(.12,.14,.09)[loss],warm,route,8))
def trial(configs,filename,folds=(1,2),sn=seeds):
    activate()
    out=[]
    for fold in folds:
        for seed in sn:
            X,Y,w,T,t,_=split('har',seed,2048,'equal',fold)
            fronts={}
            for i,cfg in enumerate(configs):
                key=(cfg.layout,cfg.cap)
                if key not in fronts:
                    f=Front(X[:start],Y[:start],*key)
                    fronts[key]=(f,f.features(X),f.features(T))
                f,F,G=fronts[key];m=Readout(f,cfg)
                b=0
                for n in batchend():
                    m.fit(F[b:n],Y[b:n])
                    b=n
                    if n not in [256,512,768,1024,2048]:continue
                    score=G@m.effective()
                    out.append(dict(i=i,fold=fold,seed=seed,n=n,ba=metrics('har',t,score.argmax(1))['ba'],
                       skip=m.log[3]/m.log[0],freeze=m.log[8]/max(1,m.log[4]),h=m.solves))
    save(filename,out)
    report=[]
    for i,cfg in enumerate(configs):
        g=[r for r in out if r['i']==i]
        vals=[round(100*st.mean(x['ba'] for x in g if x['n']==n),2) for n in [256,512,768,1024,2048]]
        last=[x for x in g if x['n']==2048]
        report.append((round(st.mean(vals[1:]),3),i,vals,*[round(st.mean(x[f] for x in last),3) for f in ['skip','freeze','h']]))
    for t in sorted(report,reverse=True):print(*t)
if __name__=='__main__':trial(choice,'pilot14a')

