/* Selection functions are given validation errors, graph costs and wiring only. Test RMSE is used for reporting. */
(function(root){
'use strict';
const schemes={cube:'立方体 V6',naive:'V5 逐项混频',direct:'同频直接计算',fourier:'可学习傅里叶网络',mlp:'全连接 ReLU',random:'随机稀疏 ReLU'};
const tasks={mixed:'三类混频任务',pair:'和频与差频',chain:'两次混频',both:'两级叠加',outside:'连续变频',smooth:'低频平滑',hinge:'分段线性',all:'全部六类任务'};
const caps=[1,2,4],presets=[
 {id:'small',label:'紧凑',mul:16,ops:32,wire:210,words:40,act:8},
 {id:'medium',label:'标准',mul:24,ops:48,wire:325,words:64,act:12},
 {id:'large',label:'宽松',mul:48,ops:96,wire:550,words:120,act:20}
];
const average=(rows,f)=>rows.length?rows.reduce((s,x)=>s+f(x),0)/rows.length:null;
const lengths=['mul','add','ops','trig','relu','words','wire','unique'];
const summarize=rows=>Object.fromEntries([...lengths,'test','val'].map(k=>[k,average(rows,r=>r[k])]));
const inTask=(q,key)=>key==='all'||key===q.key||key==='mixed'&&['pair','chain','both'].includes(q.key);
function viable(r,p,b){
 return !!p&&r.mul<=b.mul&&r.ops<=b.ops&&p.wire<=b.wire&&r.words<=b.words&&r.trig+r.relu<=b.act
}
function list(q,b,cap){
 const i=caps.indexOf(cap),ans=[];
 for(const r of q.rows){
  const p=r.plans[i];if(!viable(r,p,b))continue;
  ans.push({...r,...p,trial:q.trial,key:q.key,network:q.network})
 }
 return ans
}
function best(options,kind,goal=null,objective='ops'){
 const order=goal===null?['val','ops','wire','mul']:objective==='wire'?['wire','ops','mul','val']:objective==='mul'?['mul','ops','wire','val']:['ops','wire','mul','val'];
 let winner=null;
 for(const r of options){
  if(kind!==r.kind||goal!==null&&r.val>goal)continue;
  if(!winner){winner=r;continue}
  for(const f of order){
   if(Math.abs(winner[f]-r[f])<1e-10)continue;
   if(winner[f]>r[f])winner=r;
   break
  }
 }
 return winner
}
function compare(data,key,b,cap,goal=null,objective='ops'){
 const names=Object.keys(schemes),dataset=data.filter(q=>inTask(q,key));
 const selection=dataset.map(q=>{
  const options=list(q,b,cap);
  return {trial:q.trial,key:q.key,options,choices:Object.fromEntries(names.map(k=>[k,best(options,k,goal,objective)]))}
 });
 const rows=names.map(k=>{
  const possible=selection.filter(v=>v.options.some(r=>r.kind===k)).length;
  const picked=selection.map(q=>q.choices[k]).filter(Boolean);
  const hit=picked.filter(r=>goal===null||r.test<=goal);
  const pair=selection.filter(v=>[v.choices[k],v.choices.cube].every(r=>r&&(goal===null||r.test<=goal)));
  const a=summarize(pair.map(v=>v.choices.cube)),d=summarize(pair.map(v=>v.choices[k]));
  return {kind:k,n:dataset.length,possible,picked:picked.length,hits:hit.length,avg:summarize(picked),matched:pair.length,cube:a,other:d,saving:diff(a,d)};
 });
 return {selection,rows}
}
function diff(a,b){
 return Object.fromEntries(lengths.map(k=>[k,b[k]>0?1-a[k]/b[k]:null]))
}
// Exactly matched functions, stronger than equal-error thresholds.
// Start from the validation-optimal cube available under these limits. Require the same coefficients across all arms.
function exact(data,key,b,cap,objective='ops'){
 const triplets=[];
 for(const q of data.filter(r=>inTask(r,key))){
  const options=list(q,b,cap),ref=best(options,'cube');
  if(!ref)continue;
  const suffix=ref.name.split('-')[1];
  const pool=options.filter(r=>r.name.split('-')[1]===suffix);
  const cb=best(pool,'cube',Infinity,objective),orig=best(pool,'naive'),direct=best(pool,'direct');
  if(!cb||!orig||!direct)continue;
  triplets.push({key:q.key,trial:q.trial,cube:cb,naive:orig,direct})
 }
 const values=Object.fromEntries(['cube','naive','direct'].map(k=>[k,summarize(triplets.map(q=>q[k]))]));
 return {triplets,n:triplets.length,values,ratioV5:diff(values.cube,values.naive),ratioDirect:diff(values.cube,values.direct)}
}
// Fix the validation-selected cube first. Change only the implementation of that same set of terms.
function deploy(options){
 const ref=best(options,'cube');
 if(!ref)return null;
 const direct=options.find(v=>v.kind==='direct'&&v.name.split('-')[1]===ref.name.split('-')[1]);
 if(!direct)return ref;
 return (direct.ops<ref.ops||direct.ops===ref.ops&&direct.wire<ref.wire)?direct:ref
}
function automatic(data,key,b,cap){
 const pairs=[];
 for(const q of data.filter(d=>inTask(d,key))){
  const options=list(q,b,cap),chosen=deploy(options);
  if(chosen)pairs.push({key:q.key,trial:q.trial,ref:best(options,'cube'),chosen})
 }
 const cube=summarize(pairs.map(p=>p.ref)),selected=summarize(pairs.map(p=>p.chosen));
 const direct=pairs.filter(p=>p.chosen.kind==='direct').length;
 return {pairs,n:pairs.length,direct,mixer:pairs.length-direct,cube,selected,saving:diff(selected,cube)}
}
const api={schemes,tasks,presets,caps,average,summarize,inTask,list,best,compare,exact,deploy,automatic};
if(typeof module==='object')module.exports=api;else root.Score=api
})(globalThis);

