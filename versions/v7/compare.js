'use strict';
const Compare=(()=>{
const names={cube:'V6 共享混频',naive:'V5 逐项混频',direct:'同频直接求值',fourier:'可学习傅里叶',mlp:'全连接 ReLU',random:'随机稀疏 ReLU',auto:'自动选实现'};
const tasks={all:'全部六类',mixed:'三类混频',pair:'和频与差频',chain:'两次混频',both:'两级叠加',outside:'连续变频',smooth:'低频平滑',hinge:'分段线性'};
const six=Object.keys(tasks).slice(2),models=Object.keys(names);
const metrics=['area','power','latency','crit','powerStable','wire','test','val','leak','wireE','dyn'];
const mean=(vs,key)=>vs.length?vs.reduce((s,q)=>s+q[key],0)/vs.length:null;
const stats=rows=>Object.fromEntries(metrics.map(k=>[k,mean(rows,k)]));
const accept=(q,t)=>t==='all'||t===q||t==='mixed'&&six.slice(0,3).includes(q);
const config={mode:'fixed',goal:.1,task:'all',act:20,priority:'area',pitch:150,base:'cube',common:false};
function better(x,y,goal){
 if(!x)return y;if(!y)return x;
 for(const k of [goal,'area','val','id']){
  const d=x[k]-y[k];if(Math.abs(d)>1e-10)return d<0?x:y
 }
 return x
}
function select(data,settings={}){
 const o={...config,...settings},groups=new Map(),s=o.pitch===150?'':o.pitch;
 for(const r0 of data){
  if(r0.mode!==o.mode||!accept(r0.key,o.task)||!r0.meet||r0.val>o.goal||r0.trig+r0.relu>o.act)continue;
  const r=s?{...r0,power:r0['power'+s],latency:r0['latency'+s],crit:r0['crit'+s]}:r0;
  const id=r.key+'_'+r.trial;
  if(!groups.has(id))groups.set(id,{key:r.key,trial:r.trial,choices:{},pool:[]});
  const q=groups.get(id);
  q.pool.push(r);
  q.choices[r.kind]=better(q.choices[r.kind],r,o.priority)
 }
 const selected=Array.from(groups.values());
 for(const q of selected){
  const ref=q.choices.cube;
  if(ref){
   const direct=q.pool.find(v=>v.kind==='direct'&&v.name.split('-')[1]===ref.name.split('-')[1]);
   q.choices.auto=better(ref,direct,o.priority)
  }
 }
 const hit=r=>r&&r.test<=o.goal;
 const count=32*six.filter(t=>accept(t,o.task)).length;
 const shared=selected.filter(q=>models.every(k=>hit(q.choices[k])));
 const rows=models.map(k=>{
  const chosen=selected.map(q=>q.choices[k]).filter(Boolean),good=chosen.filter(hit);
  const both=o.common?shared:selected.filter(q=>hit(q.choices[o.base])&&hit(q.choices[k]));
  const base=both.map(q=>q.choices[o.base]),others=both.map(q=>q.choices[k]);
  const a=stats(base),b=stats(others),saving={};
  for(const f of metrics)saving[f]=b[f]>0?1-a[f]/b[f]:null;
  return {kind:k,count,selected:chosen.length,hits:good.length,direct:good.filter(v=>v.kind==='direct').length,matched:both.length,base,others,a,b,saving,avg:stats(good),good}
 });
 return {rows,selected,shared:shared.length,count,settings:o}
}
return {names,tasks,six,models,metrics,mean,stats,config,better,select}
})();
if(typeof module==='object')module.exports=Compare;
