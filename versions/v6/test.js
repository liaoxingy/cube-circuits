'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),F=require('./fabric'),C=require('./circuit'),T=require('./training'),D=require('./data'),V=require('./verify'),S=require('./score');
const folder=process.argv[2]||'results',read=f=>JSON.parse(fs.readFileSync(path.join(folder,f),'utf8')),data=read('raw.json');
let plans=0,models=0,layouts=0,compared=0,diff=0,checks=0,auto=0;
const head=data[0];let trial=-1,bank,f,memo;
for(const q of data){
 if(trial!==q.trial){
  trial=q.trial;bank=read('models-'+trial+'.json');f=F.fabric(q.network);memo=new Map()
 }
 const d=D.sample(q.key,q.trial),weights=bank[q.key];
 A.equal(d.network,q.network);A.equal(d.seed,q.seed);
 for(const r of q.rows){
  const model=weights[r.name],c=C.circuit(model);models++;
  for(const k of Object.keys(c.counts))V.near(c.counts[k],r[k]);
  V.near(T.rmse(c,d.train),r.train);V.near(T.rmse(c,d.validation),r.val);V.near(T.rmse(c,d.test),r.test);
  const sample=d.test.X[(models*17)%1024],target=V.reference(model,sample);V.near(C.evaluate(c,sample),target);
  for(const [j,p] of r.plans.entries())if(p){
   const id=F.signature(c)+'@'+p.cap+':'+p.attempt;plans++;
   let route=memo.get(id);
   if(!route){
    route=F.embed(f,c,p.cap,p.attempt);A.ok(route);
    V.audit(f,c,route);layouts++;memo.set(id,route)
   }
   for(const k of Object.keys(p))A.equal(route[k],p[k]);
   A.ok(p.peak<=S.caps[j]);V.near(V.propagate(f,c,route,sample),target);checks++
  }
 }
 for(const b of S.presets)for(const k of S.caps)for(const act of [4,6,b.act]){
  const options=S.list(q,{...b,act},k),ref=S.best(options,'cube'),chosen=S.deploy(options);
  if(!ref){A.equal(chosen,null);continue}
  const base=weights[ref.name],out=weights[chosen.name];
  A.ok(chosen.ops<=ref.ops&&chosen.trig<=act&&chosen.peak<=k);
  A.deepEqual(base.ids,out.ids);A.deepEqual(base.w,out.w);A.deepEqual(base.W,out.W);
  V.near(chosen.test,ref.test);V.near(chosen.val,ref.val);auto++
 }
 const exact=S.exact([q],'all',S.presets[2],2);
 for(const triplet of exact.triplets){
  const circuits=['cube','naive','direct'].map(k=>C.circuit(weights[triplet[k].name]));
  for(const x of d.test.X){const v=circuits.map(c=>C.evaluate(c,x));
   diff=Math.max(diff,Math.abs(v[0]-v[1]),Math.abs(v[0]-v[2]));compared++
  }
 }
}
A.ok(diff<1e-9);
const original=S.compare(data,'all',S.presets[2],2,.05).selection;
const wrong=data.map(q=>({...q,rows:q.rows.map((r,i)=>({...r,test:9999-i}))}));
const amended=S.compare(wrong,'all',S.presets[2],2,.05).selection;
const names=a=>a.map(v=>Object.values(v.choices).map(q=>q?.name));
A.deepEqual(names(original),names(amended));
for(const b of S.presets)for(const k of S.caps){
 const {selection}=S.compare(data,'all',b,k);
 for(const s of selection)for(const r of Object.values(s.choices))if(r){
  A.ok(r.peak<=k&&r.wire<=b.wire&&r.mul<=b.mul&&r.ops<=b.ops&&r.words<=b.words&&r.trig+r.relu<=b.act)
 }
}
console.log(JSON.stringify({tasks:data.length,models,plans,uniquePlansChecked:layouts,routedNumericalChecks:checks,equivalentQueries:compared,maxError:diff,equivalentDeployments:auto,selectionIndependentOfTest:true},null,2));

