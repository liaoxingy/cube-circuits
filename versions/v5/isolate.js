// Two additional paired controls. Use the same streams and training observations as bench.js.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const N=require('./memory'),S=require('./spectral'),E=require('./experiments');
const out=process.argv[2]||'results';fs.mkdirSync(out,{recursive:true});
const rows=[];
for(let trial=0;trial<24;trial++){
 const seed=52011+trial,hw=N.hardware(seed);
 for(const key of ['fast','off']){
  const d=E.dataset(key,64,73041+trial),sp=S.estimate(d.train),stream=E.stream(key,98291+trial);
  const m=E.scene(d,hw,sp).model;
  // Use the same two phase-shifted channels per direction with direct taps and no injections.
  const direct=N.resume(m.layout);
  direct.cells.forEach((c,i)=>{c.pre=direct.ports.map((p,j)=>+(i===j));c.add=direct.ports.map(()=>0);c.scales=[1,1,1]});
  const bypass=N.initial(direct,d.train);
  const variants=[['history',m,'history',{}],['zero',m,'memory',{reopenZero:true}],['memory',m,'memory',{}],['bypass',bypass,'memory',{}]];
  for(const [variant,model,mode,opts] of variants){
   const {summary:q}=E.runStream(model,stream,mode,opts);
   rows.push({trial,key,variant,before:q.before,after:q.after,revisit:q.revisit,at81:q.at81,at105:q.at105,recalls:q.recalls,meanSize:q.meanSize})
  }
 }
}
const h=Object.keys(rows[0]),res={};
for(const variant of ['history','zero','memory','bypass']){
 const data=rows.filter(r=>r.variant===variant);
 res[variant]=Object.fromEntries(h.slice(3).map(k=>[k,data.reduce((a,r)=>a+r[k],0)/data.length]));
 res[variant].winsOverHistory=data.filter((q,i)=>q.revisit<rows[4*i].revisit).length;
 res[variant].winsOverZero=data.filter((q,i)=>q.revisit<rows[4*i+1].revisit).length
}
const report=JSON.parse(fs.readFileSync(path.join(out,'summary.json'),'utf8'));
for(const mode of ['history','memory'])assert.ok(Math.abs(report.dynamic.all[mode].revisit-res[mode].revisit)<1e-10);
fs.writeFileSync(path.join(out,'isolate.csv'),[h.join(','),...rows.map(r=>h.map(k=>r[k]).join(','))].join('\n')+'\n');
fs.writeFileSync(path.join(out,'isolate.json'),JSON.stringify(res,null,2));console.log(res);

