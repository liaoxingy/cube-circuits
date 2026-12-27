'use strict';
const G=require('./routes'),M=require('./learn'),S=require('./spectral'),N=require('./memory'),E=require('./experiments');
const fs=require('node:fs'),path=require('node:path');
const out=process.argv[2]||'results';fs.mkdirSync(out,{recursive:true});
const save=(file,s)=>fs.writeFileSync(path.join(out,file),s),json=(p,z)=>save(p,JSON.stringify(z,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v,2));
function csv(file,rows){const h=Object.keys(rows[0]);save(file,[h.join(','),...rows.map(r=>h.map(j=>r[j]??'').join(','))].join('\n')+'\n')}
const avg=(a,k)=>G.sum(a.map(r=>+r[k]))/a.length;
const means=(rows,keys)=>Object.fromEntries(keys.map(k=>[k,avg(rows,k)]));
const methods=['polar','radius','random'];
const staticRows=[],novel=[],online=[],training=[],trace=[],events=[],pred=[],archive={};
const report={sizes:[16,32,64,128],staticCount:16,randomCount:32,streamCount:24,testCount:1024,streamTests:256,settings:N.config,summary:{},dynamic:{},demo:{}};
function trial(ds,hw,key,n,trial,seed,includeV3=true){
 const table=S.prepare(ds.train.X),sp=S.estimate(ds.train,{table}),lap=S.estimate(ds.train,{sigma:.7,table});
 const v=includeV3?E.base(hw,ds):null,views=methods.map(m=>E.scene(ds,hw,sp,m));
 const mode=views[0],test=ds.test;
 const row={task:key,n,trial,seed,dataSeed:ds.seed,v3order:v?.degree,trainV3:v?.train,v3:v?.test,coarse:M.stats(sp.coarse,test).rmse,noCube:M.stats(sp,test).rmse,
 laplace:E.scene(ds,hw,lap).stats.rmse,polar:mode.stats.rmse,radius:views[1].stats.rmse,random:views[2].stats.rmse,mae:mode.stats.mae,max:mode.stats.max,train:mode.train,
 k1x:sp.W[0]?.[0],k1y:sp.W[0]?.[1],k2x:sp.W[1]?.[0],k2y:sp.W[1]?.[1],polarSteps:mode.bus.tree,radiusSteps:views[1].bus.tree,randomSteps:views[2].bus.tree};
 if(trial===-1&&n===64){
  report.demo[key]=row;
  for(let j=0;j<ds.train.X.length;j++)training.push({task:key,x:ds.train.X[j][0],y:ds.train.X[j][1],label:ds.train.y[j]});
  for(let j=0;j<ds.test.X.length;j++){
   const x=ds.test.X[j],y=ds.test.y[j],yh=N.predict(mode.model,x,hw);
   pred.push({task:key,x:x[0],y:x[1],truth:y,old:v.predict(x),new:yh,abs:Math.abs(yh-y)})
  }
  if(key==='fast'){
   json('frozen.json',mode.model);
   const batch=E.stream().rows[0];
   for(const [file,set] of [['samples',ds.train],['batch',batch]])save(file+'.json',JSON.stringify(set.X.map((x,i)=>[...x,set.y[i]])))
  }
 }
 return row
}
for(let j=-1;j<16;j++){
 const seed=j===-1?892:32141+j,dataSeed=j===-1?4051:67061+j,hw=N.hardware(seed);
 for(const n of (j===-1?[64]:report.sizes))for(const k of Object.keys(E.tasks)){
  const ds=E.dataset(k,n,dataSeed),row=trial(ds,hw,k,n,j,seed);
  if(j>=0)staticRows.push(row);
 }
 console.log('static',j)
}
csv('static.csv',staticRows);csv('training.csv',training);csv('predictions.csv',pred);
for(const k of Object.keys(E.tasks)){
 report.summary[k]={};
 for(const n of report.sizes){
  const r=staticRows.filter(v=>v.task===k&&v.n===n);
  report.summary[k][n]={...means(r,['trainV3','v3','coarse','laplace','noCube','polar','radius','random','mae','max','train','polarSteps','radiusSteps','randomSteps']),
   wins:r.filter(q=>q.polar<q.v3).length,low:r.filter(q=>q.polar<1e-6).length,worst:Math.max(...r.map(q=>q.polar))};
 }
}
// Independently drawn angles, magnitudes, amplitudes and phases, not integer frequencies.
for(let j=0;j<32;j++){
 const r=G.rng(913704+j),seed=42051+j,ds=E.dataset('fast',64,69201+j),F=()=>{const a=(r()-.5)*Math.PI,z=3+13*r();return [Math.cos(a)*z,Math.sin(a)*z]};
 const a=F();let b=F();while(S.separation(a,b)<3)b=F();
 const u=2*Math.PI*r(),v=2*Math.PI*r(),h=.4+.45*r(),y=x=>Math.cos(S.phase(x,a)+u)+h*Math.sin(S.phase(x,b)+v);
 for(const set of [ds.train,ds.test])set.y=Float64Array.from(set.X,y);
 const row=trial(ds,N.hardware(seed),'blind',64,j,seed,false);
 novel.push({...row,ax:a[0],ay:a[1],bx:b[0],by:b[1],phase1:u,phase2:v,amplitude:h})
}
csv('blind.csv',novel);
report.blind={...means(novel,['polar','radius','random','noCube','laplace']),low:novel.filter(r=>r.polar<1e-6).length,worst:Math.max(...novel.map(r=>r.polar))};
// Independent 24 paired streams per task, same observations, different physical assignments.
for(let j=-1;j<24;j++){
 const seed=j===-1?892:52011+j,dsSeed=j===-1?4051:73041+j,streamSeed=j===-1?5404:98291+j,hw=N.hardware(seed);
 for(const key of ['fast','off']){
  const ds=E.dataset(key,64,dsSeed),spec=S.estimate(ds.train),stream=E.stream(key,streamSeed);
  for(const layout of methods){
   const model=E.scene(ds,hw,spec,layout).model,cache=stream.bank.map(x=>N.phi(model.layout,x));
   for(const mode of layout==='polar'?E.modes:['memory']){
    const v=E.runStream(model,stream,mode,{},cache);
    if(j===-1){
     if(layout!=='polar')continue;
     for(const a of v.trace){
      trace.push({key,mode,epoch:a.epoch,phase:a.stage,before:a.before,after:a.after,branches:a.size,archive:G.sum(a.state.cells.map(c=>c.archive.length))});
      for(const e of a.events)events.push({key,mode,epoch:a.epoch,kind:e.kind,node:e.node+1,order:e.order,gate:N.gates[e.gate],score:e.score,restoredWeight:e.w});
     }
     if(mode==='memory'&&key==='fast'){
      json('checkpoint.json',v.learner);archive.events=v.trace.flatMap(r=>r.events.map(e=>({epoch:r.epoch,...e})));
      archive.at81={prior:v.trace[80].before,after:v.trace[80].after}
     }
    }else online.push({key,trial:j,seed,dsSeed,streamSeed,layout,mode,...v.summary})
   }
  }
 }
 console.log('online',j)
}
csv('streams.csv',online);csv('timeline.csv',trace);csv('events.csv',events);
for(const key of ['fast','off','all']){
 const z=report.dynamic[key]={};
 for(const name of [...E.modes,'radius','random']){
  const layout=name==='radius'||name==='random'?name:'polar',mode=layout==='polar'?name:'memory';
  const r=online.filter(a=>(key==='all'||a.key===key)&&a.layout===layout&&a.mode===mode);
  z[name]=means(r,['before','after','settled','meanSize','grows','sleeps','recalls','revisit','at81','at105']);
  const reference=online.filter(a=>(key==='all'||a.key===key)&&a.layout==='polar'&&a.mode==='history');
  z[name].wins=r.filter((q,j)=>q.revisit<reference[j].revisit).length;
 }
}
report.archive=archive;
json('summary.json',report);console.log('done',staticRows.length,online.length);

