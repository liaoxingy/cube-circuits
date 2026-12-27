'use strict';
// Reconstruct a measured circuit or check a JSON circuit exported from the offline page.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const F=require('./fabric'),C=require('./circuit'),S=require('./score'),V=require('./verify');
function openExample(key='both',trial=0,act=4,method='auto',cap=2){
 const read=file=>JSON.parse(fs.readFileSync(path.join(__dirname,'results',file),'utf8'));
 const source=read('raw.json').find(q=>q.key===key&&q.trial===trial);
 A.ok(source,'unknown task or trial');
 const budget={...S.presets[2],act},options=S.list(source,budget,cap);
 const r=method==='auto'?S.deploy(options):S.best(options,method);
 A.ok(r,'no fitting model for this task and budget');
 const model=read('models-'+trial+'.json')[key][r.name],seed=source.network;
 const circuit=C.circuit(model),layout=F.embed(F.fabric(seed),circuit,r.cap,r.attempt);
 return {seed,task:key,trial,name:r.name,model,circuit,layout,cap,budget}
}
function check(packet,x){
 const {seed,model,circuit,layout,budget,cap}=packet,f=F.fabric(seed),n=circuit.counts;
 A.ok(x.length===2&&x.every(Number.isFinite),'expected two numbers');
 const compiled=C.circuit(model);
 A.deepEqual(JSON.parse(JSON.stringify(compiled)),JSON.parse(JSON.stringify(circuit)));
 V.audit(f,circuit,layout);A.ok(S.caps.includes(cap)&&layout.peak<=cap);
 A.ok(n.mul<=budget.mul&&n.ops<=budget.ops&&layout.wire<=budget.wire&&n.words<=budget.words&&n.trig+n.relu<=budget.act);
 const prediction=V.propagate(f,circuit,layout,x),reference=V.reference(model,x);
 V.near(prediction,reference);
 return {task:packet.task,trial:packet.trial,implementation:packet.name||model.kind,input:x,prediction,reference,absError:Math.abs(prediction-reference),...n,wire:layout.wire,unique:layout.unique,peak:layout.peak}
}
if(require.main===module){
 const [file='demo',x='.42',y='-.30',task='both',trial='0',act='4',method='auto',cap='2']=process.argv.slice(2);
 const p=file==='demo'?openExample(task,+trial,+act,method,+cap):JSON.parse(fs.readFileSync(file,'utf8'));
 console.log(JSON.stringify(check(p,[+x,+y]),null,2))
}
module.exports={openExample,check};
