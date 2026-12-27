/* Data generation and reporting only. No task/phase labels are passed to the adaptive optimizer. */
(function(root){
'use strict';
const node=typeof module==='object',G=node?require('./routes'):root.Grid,M=node?require('./learn'):root.Fit;
const N=node?require('./memory'):root.Nodes,S=node?require('./spectral'):root.Spectral;
const {array,rng,sum}=G;
const tasks={
 fast:{label:'上版高频题',formula:'sin(10x) cos(9y)',f:M.tasks.fast.f},
 off:{label:'两组非整数频率',formula:'0.15 + 0.74 cos(3.47x − 2.31y + 0.37) + 0.57 sin(12.91x + 5.63y − 0.81)',f:([x,y])=>.15+.74*Math.cos(3.47*x-2.31*y+.37)+.57*Math.sin(12.91*x+5.63*y-.81)},
 noisy:{label:'高频题加噪声',formula:'sin(10x) cos(9y) + ε，训练噪声 σ = 0.08',f:M.tasks.fast.f,noise:.08},
 chirp:{label:'频率连续变化',formula:'sin(8x + 5x²) cos(6y)',f:([x,y])=>Math.sin(8*x+5*x*x)*Math.cos(6*y)}
};
function gaussian(r){return Math.sqrt(-2*Math.log(Math.max(1e-14,r())))*Math.cos(2*Math.PI*r())}
function dataset(task='fast',n=64,seed=4051,method='design'){
 const d=M.data('fast',n,seed,1024,method),q=tasks[task],r=rng(seed^0x134115);
 d.train.y=Float64Array.from(d.train.X,x=>q.f(x)+(q.noise||0)*gaussian(r));d.test.y=Float64Array.from(d.test.X,q.f);return d
}
function base(hw,ds){
 const p=G.choose(G.compile(hw.t,2)),m=M.trainModel(p,ds.train);
 return {degree:m.degree,train:m.trainRMSE,test:M.stats(m,ds.test).rmse,predict:m.predict};
}
function scene(ds,hw,spec,method='polar'){
 const layout=N.build(hw,spec.W,method),model=N.initial(layout,ds.train),predict=x=>N.predict(model,x);
 const stats=M.stats({predict},ds.test),bus=G.sumTree(hw.t,layout.cells);
 const leakage=sum(layout.cells.map((c,i)=>sum(c.add.map((w,j)=>i===j?0:Math.abs(w)))))/(layout.cells.length||1);
 return {model,layout,predict,stats,train:M.stats({predict},ds.train).rmse,bus,leakage};
}
const phases=[{first:1,last:8,label:'基准'},{first:9,last:32,label:'二次项'},{first:33,last:56,label:'三次项'},{first:57,last:80,label:'基准回归'},{first:81,last:104,label:'二次项重现'},{first:105,last:128,label:'三次项重现'}];
const modes=['fixed','instant','history','memory','dense'];
const titles={fixed:'固定一阶',instant:'只看当前批',history:'只记误差',memory:'误差与旧权重',dense:'全部常开'};
const ph=k=>k<9?0:k<33?1:k<57?2:k<81?3:k<105?1:2;
function teacher(key,s,v){
 const [x,y]=v,truth=tasks[key].f(v);
 if(key==='fast')return truth+(s===1?.39*Math.cos(2*(10*x-9*y)+.18):s===2?.34*Math.cos(3*(10*x+9*y)-.15):0);
 return truth+(s===1?.39*Math.cos(2*(3.47*x-2.31*y)+.18):s===2?.34*Math.cos(3*(12.91*x+5.63*y)-.15):0)
}
function stream(key='fast',seed=5404,batch=20,noise=.055,nTest=256){
 const r=rng(seed^0x6ec8204),q=rng(seed^0x708caad);
 const rows=array(128,i=>{
  const X=array(batch,()=>[r()*2-1,r()*2-1]),s=ph(i+1);
  return {X,y:X.map(x=>teacher(key,s,x)+noise*gaussian(r))}
 });
 const bank=array(nTest,()=>[q()*2-1,q()*2-1]);
 const labels=array(4,s=>bank.map(x=>teacher(key,s,x)));
 return {rows,bank,labels,key,seed,batch,noise}
}
function runStream(model,d,mode,options={},cache=null){
 const learner=N.start(model,mode,options),test=cache||d.bank.map(x=>N.phi(model.layout,x)),trace=[];
 function err(s){let loss=0;for(let j=0;j<test.length;j++)loss+=(N.run(learner,test[j])-d.labels[s][j])**2;return Math.sqrt(loss/test.length)}
 for(let j=0;j<d.rows.length;j++){
  const b=d.rows[j],stage=ph(j+1),before=err(stage);
  const h=N.update(learner,b.X,b.y);trace.push({...h,stage,before,after:err(stage)})
 }
 const avg=(rows,f)=>sum(rows.map(f))/rows.length;
 const settled=trace.filter(q=>(q.epoch>=17&&q.epoch<=32)||(q.epoch>=41&&q.epoch<=56));
 const first=trace.filter(q=>q.epoch===9||q.epoch===33||q.epoch===57);
 const count=kind=>sum(trace.map(q=>q.events.filter(v=>v.kind===kind).length));
 const revisit=trace.filter(q=>(q.epoch>=81&&q.epoch<=84)||(q.epoch>=105&&q.epoch<=108));
 const summary={before:avg(trace,v=>v.before),after:avg(trace,v=>v.after),settled:avg(settled,v=>v.after),transition:avg(first,v=>v.before),meanSize:avg(trace,v=>v.size),grows:count('grow'),sleeps:count('sleep'),recalls:count('recall'),revisit:avg(revisit,v=>v.after),at81:trace[80].after,at105:trace[104].after,last:trace.at(-1).after};
 return {summary,trace,learner}
}
function allStreams(model,d,opts={}){
 const cache=d.bank.map(x=>N.phi(model.layout,x));
 return Object.fromEntries(modes.map(key=>[key,runStream(model,d,key,key==='memory'?opts:{},cache)]))
}
const api={dataset,base,scene,stream,runStream,allStreams,teacher,ph,tasks,phases,modes,titles,gaussian};
if(node)module.exports=api;else root.Tests=api;
})(globalThis);
