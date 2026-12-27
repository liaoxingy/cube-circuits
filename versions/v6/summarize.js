'use strict';
const fs=require('node:fs'),path=require('node:path'),S=require('./score'),dir=process.argv[2]||'results';
const data=JSON.parse(fs.readFileSync(path.join(dir,'raw.json'),'utf8'));
const save=(file,rows)=>{
 const k=Object.keys(rows[0]);
 fs.writeFileSync(path.join(dir,file),[k.join(','),...rows.map(row=>k.map(n=>row[n]??'').join(','))].join('\n')+'\n')
};
const eq=[],thresh=[],exact=[],chosen=[],identical=[];
for(const cap of S.caps)for(const b of S.presets)for(const task of Object.keys(S.tasks)){
 const header={task,cap,budget:b.id};
 const {selection,rows}=S.compare(data,task,b,cap);
 for(const r of rows)eq.push({...header,method:r.kind,possible:r.possible,total:r.n,...r.avg});
 const paired=S.exact(data,task,b,cap);
 for(const name of ['cube','naive','direct'])exact.push({...header,method:name,matched:paired.n,...paired.values[name]});
 for(const objective of ['ops','mul','wire'])for(const goal of [.05,.1,.2,.3]){
  const z=S.compare(data,task,b,cap,goal,objective);
  for(const r of z.rows)thresh.push({...header,goal,objective,method:r.kind,total:r.n,feasible:r.possible,passedValidation:r.picked,passedTestAndValidation:r.hits,matched:r.matched,
   ...Object.fromEntries(['cube','other','saving'].flatMap(k=>['ops','mul','add','trig','relu','words','wire','unique'].map(col=>[k+'_'+col,r[k][col]])))});
  if(task==='all'&&cap===2&&b.id==='large')append(z.selection,objective,goal)
 }
 if(task==='all'&&cap===2&&b.id==='large'){
  append(selection,'val',null);
  for(const v of paired.triplets)for(const kind of ['cube','naive','direct']){
   const r=v[kind];
   identical.push({key:v.key,trial:v.trial,kind,name:r.name,test:r.test,mul:r.mul,add:r.add,ops:r.ops,trig:r.trig,words:r.words,wire:r.wire,unique:r.unique})
  }
 }
}
function append(selection,objective,goal){
 for(const row of selection)for(const [kind,r] of Object.entries(row.choices))chosen.push({objective,goal,key:row.key,trial:row.trial,kind,name:r?.name,val:r?.val,test:r?.test,hits:+(!!r&&(goal===null||r.test<=goal)),mul:r?.mul,add:r?.add,ops:r?.ops,trig:r?.trig,relu:r?.relu,words:r?.words,wire:r?.wire,unique:r?.unique})
}
for(const [p,table] of [['equal-budget',eq],['equal-target',thresh],['same-function',exact],['selected',chosen],['matched',identical]]){save(p+'.csv',table);console.log(p,table.length)}
const scan=[];
for(const task of Object.keys(S.tasks))for(const act of [4,5,6,20])for(const goal of [.05,.1,.2,.3]){
 const b={...S.presets[2],act};
 for(const r of S.compare(data,task,b,2,goal,'ops').rows){
  scan.push({task,cap:2,budget:'large',nonlinear:act,goal,method:r.kind,total:r.n,feasible:r.possible,passedValidation:r.picked,passedTestAndValidation:r.hits})
 }
}
save('nonlinear.csv',scan);console.log('nonlinear',scan.length);
const auto=[];
for(const cap of S.caps)for(const b of S.presets)for(const act of [4,6,b.act]){
 for(const {key,trial,ref:r,chosen:v} of S.automatic(data,'all',{...b,act},cap).pairs){
  auto.push({task:key,trial,cap,budget:b.id,nonlinear:act,cube:r.name,deployed:v.name,reference_test:r.test,test:v.test,cube_ops:r.ops,ops:v.ops,cube_mul:r.mul,mul:v.mul,cube_wire:r.wire,wire:v.wire,cube_unique:r.unique,unique:v.unique,cube_trig:r.trig,trig:v.trig})
 }
}
save('automatic.csv',auto);console.log('automatic',auto.length);

