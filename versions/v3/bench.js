'use strict';
const G=require('./routes'),M=require('./learn'),R=require('./reduce'),fs=require('node:fs'),path=require('node:path');
const out=process.argv[2]||'results';fs.mkdirSync(out,{recursive:true});
const save=(n,s)=>fs.writeFileSync(path.join(out,n),s);
function csv(file,rows){const h=Object.keys(rows[0]);save(file,[h.join(','),...rows.map(r=>h.map(j=>r[j]??'').join(','))].join('\n')+'\n')}
const mean=a=>G.sum(a)/a.length,med=a=>{const s=a.slice().sort((x,y)=>x-y);return (s[Math.floor(s.length/2)]+s[Math.floor((s.length-1)/2)])/2};
const pick=(a,k)=>a.map(r=>r[k]);
function report(a,keys){return Object.fromEntries(keys.map(k=>[k,mean(pick(a,k))]))}
const book={trials:16,sizes:[16,32,64,128],holdout:1024,cv:3,iterations:160,lambda:1e-7,wiring:{},tasks:{},demo:{},examples:[]};
const wires=[],trials=[],demoRows=[],cvRows=[],held=[];
for(const size of [9,15,21]){
 const rows=[];
 for(let seed=1;seed<=128;seed++){
  const t=G.generate({size,seed}),net=G.compile(t),a=G.compact(net),probes=G.choose(net),bus=G.sumTree(t,probes),r=G.rng(seed*77);
  let gap=0;
  for(let i=0;i<8;i++){
   const x=[2*r()-1,2*r()-1],u=G.propagate(net,x,probes),v=G.propagate(a.after,x,probes);
   gap=Math.max(gap,...u.map((z,j)=>Math.abs(z-v[j])))
  }
  const row={size,seed,...a.stats,star:bus.star,tree:bus.tree,maxTapDiff:gap};
  wires.push(row);rows.push(row)
 }
 const a=report(rows,['first','last','horizontal','removed','lower','events','star','tree']);
 book.wiring[size]={...a,n:rows.length,saved:a.removed/a.first,savedXY:a.removed/a.horizontal,busSaving:1-a.tree/a.star,maxTapDiff:Math.max(...pick(rows,'maxTapDiff'))}
}
csv('wiring.csv',wires);
console.log('Wiring:',book.wiring);
const cache=new Map();
function makeData(key,n,seed,sampling){
 const tag=[M.tasks[key].dim,n,seed,sampling].join('-');
 if(!cache.has(tag))cache.set(tag,M.data(key,n,seed,book.holdout,sampling));
 const tmp=cache.get(tag),f=M.tasks[key].f;
 const pairs=s=>({...s,y:Float64Array.from(s.X,f)});
 return {train:pairs(tmp.train),test:pairs(tmp.test)};
}
for(let trial=-1;trial<book.trials;trial++){
 const seed=trial===-1?892:32141+trial,dataSeed=trial===-1?4051:67061+trial;
 const t=G.generate({seed}),nets=[null,1,2,3].map(d=>d?G.compile(t,d):null);
 const packed=nets.map(net=>net?G.compact(net):null);
 cache.clear();
 for(const [key,task] of Object.entries(M.tasks)){
  const d=task.dim,net=nets[d],p=G.choose(net);
  for(const n of book.sizes){
   const ds=makeData(key,n,dataSeed,'design'),a=ds.train,v=ds.test,m=M.trainModel(p,a),k=m.degree,r=R.simplify(m);
   const test=M.stats(m,v),tree=G.sumTree(t,r.model.F.probes),after=packed[d].after;
   const err=z=>M.stats(z,v).rmse;
   const quadratic=err(M.fit(M.direct(d,2),a)),simple=err(M.fit(m.F,a,{method:'plain'}));
   const direct=err(M.fit(M.direct(d,k),a)),noGrid=err(M.fit(M.features(M.evenly(d,p.length),k),a));
   const rand=makeData(key,n,dataSeed,'random'),random=err(M.trainModel(p,rand.train));
   const full=err(m),actual=err(r.model);
   let reduceGap=0,geomGap=0,fullGap=0;
   for(let i=0;i<v.X.length;i++){
    const x=v.X[i],value=m.predict(x),compressed=r.model.predict(x);
    reduceGap=Math.max(reduceGap,Math.abs(value-compressed));
    if(i<(trial===-1?1024:16)){
     const y0=M.physical(r.model,net,tree,x).y,y1=M.physical(r.model,after,tree,x).y;
     geomGap=Math.max(geomGap,Math.abs(y0-y1));fullGap=Math.max(fullGap,Math.abs(y1-value))
    }
    if(trial===-1&&n===64)held.push({task:key,x:x[0],y:x[1],z:x[2],truth:v.y[i],pred:value,compressed,abs:Math.abs(value-v.y[i])})
   }
   if(!(reduceGap<1e-7&&geomGap<1e-10&&fullGap<1e-7))throw Error('compression error');
   const line={key,trial,seed,dataSeed,n,degree:k,used:m.used,train:m.trainRMSE,...test,quadratic,plain:simple,direct,noGrid,random,paramsBefore:r.before,paramsAfter:r.after,probesBefore:p.length,probesAfter:r.active,compression:r.reason,reducedRMSE:actual,coefGap:r.diff,reduceGap,geomGap,fullGap};
   if(trial===-1){
    demoRows.push(line);for(const q of m.candidates)cvRows.push({key,n,...q});
    if(n===64){
     const input=[.42,-.3,.55].slice(0,d),point=M.physical(r.model,after,tree,input);
     book.demo[key]={...line,input,pred:point.y,truth:task.f(input),beforeStar:G.sumTree(t,p).star,star:tree.star,tree:tree.tree,wire:packed[d].stats};
     if(key==='coupled'){
      save('frozen.json',JSON.stringify({size:15,seed,dataSeed,n,degree:k,model:{probes:r.model.F.probes,weights:Array.from(r.model.coef),sparse:r.nonzero},input,output:point.y,pre:t.paths,post:after.t.paths,readoutEdges:tree.edges},null,2));
      const slow=M.fit(m.F,a,{method:'plain',trace:true});
      csv('trace.csv',m.history.map((y,i)=>({iteration:i,cg:y,fixed:slow.history[Math.min(i,slow.used)]})))
     }
    }
   }else trials.push(line)
  }
 }
 console.log('Trial',trial,'finished')
}
for(const key of Object.keys(M.tasks)){
 book.tasks[key]={};
 for(const n of book.sizes){
  const a=trials.filter(r=>r.key===key&&r.n===n),avg=report(a,['degree','rmse','mae','p95','r2','max','quadratic','plain','direct','noGrid','random','paramsBefore','paramsAfter']);
  book.tasks[key][n]={...avg,med:med(pick(a,'rmse')),randomMedian:med(pick(a,'random')),worst:Math.max(...pick(a,'rmse')),best:Math.min(...pick(a,'rmse')),wins:a.filter(z=>z.rmse<z.random).length}
 }
}
book.compression={trials:trials.length,maxGeom:Math.max(...pick(trials,'geomGap')),maxValue:Math.max(...pick(trials,'fullGap')),maxCoef:Math.max(...pick(trials,'coefGap')),maxReadout:Math.max(...pick(trials,'reduceGap')),fallback:trials.filter(r=>r.compression==='rank'||r.compression==='numeric').length};
csv('trials.csv',trials);csv('demo.csv',demoRows);csv('selection.csv',cvRows);csv('holdout.csv',held);
save('summary.json',JSON.stringify(book,null,2));
console.log('Complete',book.compression);

