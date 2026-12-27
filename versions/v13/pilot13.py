from dynamic import *
# Only training subjects are used here. No test-set performance is read.
configs=[(price,3,rounds,cap,probe) for price in (4,10,15) for rounds,cap,probe in
 [(6,8,192),(4,8,192),(3,8,192),(4,6,128),(3,7,128),(2,6,192)]]+[(10,5,6,8,192),(8,3,5,8,256),(4,3,4,8,256),(4,3,3,7,256)]
configs.extend([(p,3,2,6,b) for p in (2,4,7) for b in (96,128,256,384)])
def run():
    out=[]
    for fold in (1,2):
        for n in (384,768,1024):
            for seed in seeds:
                X,Y,w,T,t,c=split('har',seed,n,'equal',fold)
                for i,z in enumerate(configs+[None,None]):
                    t0=tick()
                    if z is None:m=train('wide' if i==len(configs) else 'local',X,Y,w,seed,.01)
                    else:m=adaptive(X,Y,w,seed,*z)
                    duration=tick()-t0
                    out.append(dict(i=i,n=n,fold=fold,seed=seed,ba=metrics('har',t,floating(m,T))['ba'],
                         size=len(m['idx']),visited=m['meta']['visited'],ms=duration))
    save('pilot13',out)
    for i,z in enumerate(configs+[None,None]):
        g=[r for r in out if r['i']==i]
        print(i,z,round(100*st.mean(x['ba'] for x in g),3),round(st.mean(x['size'] for x in g),1),
          round(st.median(x['ms'] for x in g),2),[round(100*st.mean(x['ba'] for x in g if x['n']==n),2) for n in (384,768,1024)])
if __name__=='__main__':run()

