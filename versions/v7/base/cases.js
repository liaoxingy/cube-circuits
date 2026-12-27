/* Synthetic generators for the lab. This module is not loaded by training or inference CLIs. */
(function(root){
'use strict';
const node=typeof module==='object',G=node?require('./routes'):root.Grid,N=node?require('./memory'):root.Nodes;
const R=node?require('./wiring'):root.Wiring,M=node?require('./mixer'):root.Mixer,E=node?require('./experiments'):root.Tests;
const tasks={pair:'一次交汇 · 和频与差频',chain:'两次交汇 · 组合频率',both:'混合 · 两级叠加',outside:'边界 · 连续变频',base:'对照 · 只有主频'};
const names={add:'两路相加',first:'限一次交汇',polar:'按频率与方向',random:'随机分孔',center:'优先靠近中心',degree:'交点数最多',route:'按可达频率选孔',free:'不限线路的乘法'};
function signals(seed=4051){
 const r=G.rng(seed^0x29efc112),angle=()=>Math.PI*(r()-.5);
 const a=angle();let b=angle();
 while(Math.abs(Math.sin(a-b))<.52)b=angle();
 const w=([t,len])=>[len*Math.cos(t),len*Math.sin(t)];
 const W=seed===4051?[[3.47,-2.31],[12.91,5.63]]:[w([a,4+3*r()]),w([b,10+4*r()])];
 const phases=G.array(6,()=>2*Math.PI*r());
 if(seed===4051){phases[0]=.37;phases[1]=-.81}
 const target=(key,[x,y])=>{
  const u=W[0][0]*x+W[0][1]*y,v=W[1][0]*x+W[1][1]*y;
  const f=.15+.74*Math.cos(u+phases[0])+.57*Math.sin(v+phases[1]);
  const pair=.26*Math.cos(u+v+phases[2])+.19*Math.sin(u-v+phases[3]);
  const chain=.25*Math.cos(2*u-v+phases[4])+.20*Math.sin(u+2*v+phases[5]);
  if(key==='base')return f;
  if(key==='pair')return f+pair;
  if(key==='chain')return f+chain;
  if(key==='both')return f+pair+chain;
  if(key==='outside')return f+.32*Math.sin(5*x+8*x*x-4*y+.9);
  throw Error('unknown task')
 };
 return {W,phases,target}
}
function data(key='chain',n=64,seed=4051,noise=.03,count=1024){
 const r=G.rng(seed^0x34178fa),u=G.rng(seed^0xb0ca301),v=G.rng(seed^0x398c1);
 const X=G.array(n,()=>[2*r()-1,2*r()-1]),T=G.array(count,()=>[2*u()-1,2*u()-1]);
 const s=signals(seed),f=x=>s.target(key,x);
 return {train:{X,y:X.map(x=>f(x)+noise*E.gaussian(v))},test:{X:T,y:T.map(f)},s,f}
}
function setup(seed=892){
 const hw=N.hardware(seed),g=R.graph(hw),list=R.pool(g);
 return {hw,g,list}
}
function plan(env,W,key='route'){
 const mode=['add','first'].includes(key)?'route':key,depth=key==='add'?0:key==='first'?1:2;
 return R.layout(env.hw,W,mode,depth,env)
}
function rmse(f,d){let s=0;for(let j=0;j<d.X.length;j++)s+=(f(d.X[j])-d.y[j])**2;return Math.sqrt(s/d.X.length)}
function modes(ds,env){
 const W=M.estimate(ds.train),memo={};
 for(const k of Object.keys(names)){
  const p=plan(env,W,k),result=M.fit(ds.train,p,W);
  const test=rmse(x=>M.predict(result.model,x),ds.test);
  memo[k]={...result,test,plan:p}
 }
 return {W,memo}
}
const stages=[['base',6],['pair',12],['chain',12],['base',12],['pair',12],['chain',12]];
const stage=j=>{for(const [key,n] of stages){if(j<=n)return key;j-=n}throw Error('bad batch')};
function stream(seed=4051,batch=24,noise=.035){
 const s=signals(seed),r=G.rng(seed^0x789511),q=G.rng(seed^0x57962551),r2=G.rng(seed^0x34f7851);
 const p=r=>[2*r()-1,2*r()-1];
 const bank=G.array(256,()=>p(q)),labels={};
 for(const k of ['base','pair','chain'])labels[k]=bank.map(x=>s.target(k,x));
 const X=G.array(64,()=>p(r2)),cal={X,y:X.map(x=>s.target('base',x))};
 const batches=G.array(66,i=>{
  const X=G.array(batch,()=>p(r));return {X,y:X.map(x=>s.target(stage(i+1),x)+noise*E.gaussian(r))}
 });
 return {bank,cal,batches,labels}
}
function replay(env,d,variant='memory',to=66){
 const W=M.estimate(d.cal),p=plan(env,W,variant==='polar'?'polar':'route');
 const v4=variant==='v4',init=v4?N.initial(N.build(env.hw,W,'polar'),d.cal):M.solve(d.cal,p,W,[0,1]).model;
 const z=v4?N.start(init,'memory'):M.start(init,variant==='history'?'history':'memory');
 const trace=[],cache=d.bank.map(x=>v4?N.phi(z.layout,x):R.dictionary(p,W,x));
 const measure=key=>{
  const m=v4?z:M.snapshot(z),y=d.labels[key];
  let s=0;
  for(let i=0;i<cache.length;i++){
   const row=cache[i];let t=m.bias;
   if(v4)t=N.run(m,row);
   else{t=m.w[0];for(let j=0;j<m.ids.length;j++){const a=row[m.ids[j]];t+=a[0]*m.w[2*j+1]+a[1]*m.w[2*j+2]}}
   s+=(t-y[i])**2
  }
  return Math.sqrt(s/cache.length)
 };
 for(let i=1;i<=to;i++){
  const key=stage(i),ds=d.batches[i-1],before=measure(key),res=v4?N.update(z,ds.X,ds.y):M.update(z,ds),after=measure(key);
  trace.push({i,key,before,after,events:res.events.map(e=>({...e})),live:v4?N.size(z):z.cells.filter(c=>c.live).length,
   ...(v4?{}:{cells:z.cells.map(c=>({id:c.id,live:c.live,w:c.w.slice(),saved:c.saved?.slice()||null}))})})
 }
 const mean=(a,k)=>G.sum(a.map(q=>q[k]))/a.length;
 const revisit=trace.filter(q=>(q.i>=43&&q.i<=46)||(q.i>=55&&q.i<=58));
 const summary={before:mean(trace,'before'),after:mean(trace,'after'),live:mean(trace,'live'),revisit:revisit.length?mean(revisit,'after'):null,recalls:G.sum(trace.map(q=>q.events.filter(e=>e.kind==='recall').length))};
 return {z,trace,summary}
}
const api={tasks,names,signals,data,setup,plan,rmse,modes,stages,stage,stream,replay};
if(node)module.exports=api;else root.MixedCases=api
})(globalThis);

