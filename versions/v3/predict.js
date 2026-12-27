/* 使用已冻结的压缩线路。不加载训练集或目标函数。运行 node predict.js 0.42 -0.30 */
'use strict';
const G=require('./routes'),frozen=require('./results/frozen.json');
const {size,seed,post,degree,model}=frozen;
const t={...G.generate({size,seed}),paths:post};
const net=G.compile(t,2),bus=G.sumTree(t,model.probes);
function predict(x){
 if(x.length!==2||!x.every(a=>Number.isFinite(a)&&Math.abs(a)<=1))throw Error('请输入两个在 [-1,1] 内的实数');
 const local=G.propagate(net,x,model.probes),m=local.length,parts=G.vec(m);
 const terms=local.map(u=>{
  const v=[1,u];
  for(let k=2;k<=degree;k++)v.push(2*u*v[k-1]-v[k-2]);
  return v;
 });
 for(const [j,k,a] of model.sparse)parts[j]+=terms[j][k]*a/Math.sqrt(m);
 return bus.combine(parts)+model.weights[0];
}
if(require.main===module){
 const input=process.argv.length===2?frozen.input:process.argv.slice(2).map(Number);
 console.log(JSON.stringify({input,prediction:predict(input),readouts:model.probes.length,degree,steps:G.length(t)}))
}
module.exports=predict;

