'use strict';
const fs=require('node:fs'),path=require('node:path'),C=require('./cases'),G=require('./routes'),R=require('./wiring'),M=require('./mixer'),N=require('./memory'),E=require('./experiments');
const out=process.argv[2]||'results';fs.mkdirSync(out,{recursive:true});
const put=(f,d)=>fs.writeFileSync(path.join(out,f),d),json=(f,q)=>put(f,JSON.stringify(q,null,2));
const csv=(f,a)=>{const keys=Object.keys(a[0]);put(f,[keys.join(','),...a.map(v=>keys.map(k=>v[k]??'').join(','))].join('\n')+'\n')};
const all=[],streams=[],paths=[],timeline=[],pred=[],blind=[];
const ntrials=32,modes=Object.keys(C.names),sizes=[32,64,128],keys=Object.keys(C.tasks);
const mean=(a,k)=>G.sum(a.map(v=>v[k]))/a.length;
const report={ntrials,sizes,keys,modes,stat:{},streams:{},paths:{},blind:{}};
const group=(a,f)=>Object.fromEntries(a.map(k=>[k,f(k)]));
const clip=(d)=>d.X.map((x,i)=>[...x,d.y[i]]);
for(let j=-1;j<ntrials;j++){
 const seed=j<0?892:87191+j,dataSeed=j<0?4051:79117+j,env=C.setup(seed);
 for(const n of j<0?[64]:sizes)for(const k of j<0?['chain']:keys){
  const d=C.data(k,n,dataSeed),{W,memo}=C.modes(d,env),V4=N.initial(N.build(env.hw,W,'polar'),d.train);
  const result={seed,dataSeed,task:k,n,v4:C.rmse(x=>N.predict(V4,x),d.test)};
  for(const mode of modes)result[mode]=memo[mode].test;
  const m=memo.route.model;
  Object.assign(result,{train:memo.route.train,groups:m.ids.slice(2).join('|'),kxA:m.W[0][0],kyA:m.W[0][1],kxB:m.W[1][0],kyB:m.W[1][1],a:d.s.W[0][0],b:d.s.W[0][1],c:d.s.W[1][0],d:d.s.W[1][1]});
  if(j>=0)all.push(result);
  if(j<0){
   json('frozen5.json',m);json('samples5.json',clip(d.train));
   for(const [i,x] of d.test.X.entries()){
    const check=M.evaluate(m,x,env.hw);
    pred.push({x:x[0],y:x[1],target:d.test.y[i],v4:N.predict(V4,x),v5:check.value})
   }
  }
  if(n===64&&k==='chain'&&j>=0){
   for(const mode of ['polar','random','center','degree','route']){
    const p=memo[mode].plan;
    paths.push({seed,dataSeed,mode,ports:p.ports.join('|'),hits:p.hits,chains:p.chains,count:p.available.length-2,full:+(p.available.length===8),cost:p.cost,meanCost:p.cost/Math.max(1,p.available.length-2)})
   }
  }
 }
 const d=C.stream(dataSeed);
 for(const mode of ['v4','history','memory','polar']){
  const q=C.replay(env,d,mode);
  if(j>=0)streams.push({seed,dataSeed,mode,...q.summary});
  else{
   for(const r of q.trace)timeline.push({mode,epoch:r.i,task:r.key,before:r.before,after:r.after,active:r.live,events:r.events.map(e=>e.kind+'_'+(e.id??e.node)).join('|')});
   if(mode==='memory'){json('state5.json',q.z);json('before43.json',C.replay(env,d,mode,42).z);json('batch43.json',clip(d.batches[42]))}
  }
 }
 if(j>=0){
  // Unannounced combination(s), orientations and phases. Test generator alone knows them.
  const d=C.data('base',64,100041+j),r=G.rng(410125+j),set=G.shuffle([2,3,4,5,6,7],r).slice(0,1+(j%3)),phi=set.map(()=>2*Math.PI*r()),amp=set.map(()=>.13+.11*r());
  const extra=x=>G.sum(set.map((k,i)=>{
   const [u,v]=R.pairs[k],A=G.dot(d.s.W[0],x),B=G.dot(d.s.W[1],x);
   return amp[i]*Math.cos(u*A+v*B+phi[i])
  }));
  for(const a of [d.train,d.test])a.y=a.y.map((t,i)=>t+extra(a.X[i]));
  const {memo}=C.modes(d,env);
  blind.push({seed,dataSeed:100041+j,hidden:set.sort().join('|'),selected:memo.route.model.ids.slice(2).sort().join('|'),...group(modes,k=>memo[k].test)})
 }
 if(j%5===0)console.log('finished',j)
}
report.stat=group(keys,k=>group(sizes,n=>{
 const a=all.filter(v=>v.task===k&&v.n===n);
 return {...group(['v4',...modes,'train'],m=>mean(a,m)),wins:a.filter(v=>v.route+1e-9<v.polar).length,worst:Math.max(...a.map(v=>v.route)),under:a.filter(v=>v.route<.05).length}
}));
report.streams=group(['v4','history','memory','polar'],m=>{
 const a=streams.filter(v=>v.mode===m);
 const reference=streams.filter(v=>v.mode==='history');
 return {...group(['before','after','live','revisit','recalls'],k=>mean(a,k)),wins:a.filter((v,i)=>v.revisit<reference[i].revisit).length}
});
report.paths=group(['polar','random','center','degree','route'],m=>{
 const a=paths.filter(v=>v.mode===m),full=a.filter(v=>v.full);
 return {full:full.length,count:mean(a,'count'),hits:mean(a,'hits'),cost:full.length?mean(full,'cost'):null}
});
report.blind={...group(modes,m=>mean(blind,m)),exact:blind.filter(v=>v.selected===v.hidden).length};
const align=paths.filter(a=>a.mode==='degree'&&a.full).map(v=>({d:v.cost,r:paths.find(p=>p.seed===v.seed&&p.mode==='route').cost}));
report.paired={count:align.length,degree:mean(align,'d'),route:mean(align,'r')};
csv('paired.csv',all);csv('routes.csv',paths);csv('online.csv',streams);csv('hidden.csv',blind);csv('events5.csv',timeline);csv('demo.csv',pred);
json('report5.json',report);
console.log('verified counts',all.length,streams.length,paths.length);

