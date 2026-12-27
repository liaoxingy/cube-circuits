'use strict';
const G=require('./routes'),N=require('./memory'),S=require('./spectral'),E=require('./experiments'),{train}=require('./train'),P=require('./predict'),A=require('node:assert/strict'),fs=require('node:fs');
const close=(x,y,tol=1e-10)=>A.ok(Math.abs(x-y)<tol,[x,y,tol].join(' '));
const report=require('./results/summary.json'),hw=N.hardware(),d=E.dataset(),sp=S.estimate(d.train),scene=E.scene(d,hw,sp),stream=E.stream();
A.equal(S.bins.length,820);
A.ok(sp.W.every(k=>Math.abs(k[0]-10)<1e-8&&Math.abs(Math.abs(k[1])-9)<1e-8));A.ok(sp.W[0][1]*sp.W[1][1]<0);
A.equal(sp.W.length,2);A.ok(scene.stats.rmse<1e-9);
A.deepEqual(P.fromFile('results/frozen.json').model,scene.model);
close(P.fromFile('results/frozen.json').predict([.42,-.3]),.78796737549,1e-7);
const raw=d.train.X.map((v,i)=>[...v,d.train.y[i]]);
A.deepEqual(train(raw,{mode:'static'}).model,scene.model);
const wrong=E.dataset();wrong.test.y.fill(1234);
const q=E.scene(wrong,hw,S.estimate(wrong.train));
A.ok(q.stats.rmse>1230);A.deepEqual(scene.model,q.model);
const online=E.runStream(scene.model,stream,'memory');
const fake=E.stream();fake.labels.forEach(v=>v.fill(14));
A.deepEqual(online.learner,E.runStream(scene.model,fake,'memory').learner);
const hist=E.runStream(scene.model,stream,'history');
A.equal(hist.summary.recalls,0);A.ok(online.summary.revisit<hist.summary.revisit);
const evs=online.trace.flatMap(t=>t.events.map(e=>({...e,t:t.epoch})));
for(const [t,kind] of [[10,'grow'],[43,'sleep'],[81,'recall'],[106,'recall']])A.ok(evs.some(e=>e.t===t&&e.kind===kind));
for(let i=0;i<80;i++)close(online.trace[i].after,hist.trace[i].after);
let z=train(raw).model;const first=JSON.stringify(z.layout);
for(const [i,r] of stream.rows.entries()){
 if(i===80||i===94)z=N.resume(z);
 N.update(z,r.X,r.y);
 A.deepEqual(N.snapshot(z),online.trace[i].state);A.equal(JSON.stringify(z.layout),first)
}
A.deepEqual(z,P.fromFile('results/checkpoint.json').model);
const csvRows=f=>{const [head,...lines]=fs.readFileSync('results/'+f+'.csv','utf8').trim().split(/\r?\n/).map(v=>v.split(','));
 return lines.map(vals=>Object.fromEntries(head.map((k,i)=>[k,vals[i]])))};
const stat=csvRows('static'),sets=csvRows('streams'),extra=csvRows('isolate'),blind=csvRows('blind');
A.equal(stat.length,256);A.equal(sets.length,336);A.equal(extra.length,192);A.equal(blind.length,32);
const avg=(rows,col)=>rows.reduce((s,r)=>s+Number(r[col]),0)/rows.length;
for(const k of Object.keys(E.tasks))for(const n of report.sizes){
 const rows=stat.filter(r=>r.task===k&&+r.n===n);A.equal(rows.length,16);
 for(const name of ['polar','v3','coarse','laplace','noCube','radius','random'])close(avg(rows,name),report.summary[k][n][name],1e-14)
}
for(const mode of E.modes){
 const rows=sets.filter(r=>r.mode===mode&&r.layout==='polar');A.equal(rows.length,48);
 for(const name of ['before','after','revisit','meanSize'])close(avg(rows,name),report.dynamic.all[mode][name],1e-13)
}
const controls=require('./results/isolate.json');
for(const m in controls)close(avg(extra.filter(r=>r.variant===m),'revisit'),controls[m].revisit);
A.equal(controls.memory.winsOverHistory,48);A.equal(controls.memory.winsOverZero,44);
A.equal(blind.filter(r=>r.polar<1e-6).length,32);
let samples=0;
for(const seed of [892,32141,32143,52013]){
 const h=N.hardware(seed),c=G.compact(h.net);A.ok(c.stats.verified);
 const reduced={t:c.after.t,net:c.after};
 for(const assignment of ['polar','radius','random']){
  const m=E.scene(d,h,sp,assignment),model=N.start(m.model);
  for(const {X,y} of stream.rows.slice(0,16))N.update(model,X,y);
  for(const v of stream.bank){
   const a=N.predict(model,v),b=N.predict(model,v,h),j=N.predict(model,v,reduced);
   const parts=N.parts(model,N.phi(model.layout,v,reduced));
   close(a,b);close(j,b);close(m.bus.combine(parts)+model.bias,a);samples++
  }
 }
}
console.log('PASS |',samples,'physical + compressed + tree readouts, independent holdout, raw calibration, checkpoints and aggregate tables');

