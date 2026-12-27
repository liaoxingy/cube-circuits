/* 立方体线路实验室 3.0 | 局部递推、残差广播、比较模型与独立测试。 */
(function(root){
'use strict';
const G=typeof module!=='undefined'&&module.exports?require('./routes.js'):root.Grid;
const {rng,array,vec,dot,sum}=G;
function rootOf(x){
 const z=Math.PI*x;let l=-Math.PI,h=Math.PI;
 for(let i=0;i<60;i++){const u=(l+h)/2;if(u-.55*Math.sin(u)<z)l=u;else h=u}
 return (l+h)/2;
}
const tasks={
 wave:{label:'指数调幅',dim:1,formula:'e^(0.6x) sin(4x) + 0.2/(1 + 4x²)',f:([x])=>Math.exp(.6*x)*Math.sin(4*x)+.2/(1+4*x*x)},
 orbit:{label:'求隐式方程的根',dim:1,formula:'u − 0.55 sin(u) = πx，预测 u',f:([x])=>rootOf(x)},
 peak:{label:'窄峰函数',dim:1,formula:'1 / (1 + 25x²)',f:([x])=>1/(1+25*x*x)},
 coupled:{label:'双变量耦合',dim:2,formula:'sin(2.5x − 1.5y) + 0.4e^(xy) − 0.2y³',f:([x,y])=>Math.sin(2.5*x-1.5*y)+.4*Math.exp(x*y)-.2*y**3},
 decay:{label:'衰减振荡',dim:2,formula:'e^[−2(x²+y²)] cos(3x + 1.5y) + 0.25xy',f:([x,y])=>Math.exp(-2*(x*x+y*y))*Math.cos(3*x+1.5*y)+.25*x*y},
 three:{label:'三变量耦合',dim:3,formula:'sin(1.5x − y + 0.5z) + 0.4e^[−2(x−z)²] + 0.2xyz',f:([x,y,z])=>Math.sin(1.5*x-y+.5*z)+.4*Math.exp(-2*(x-z)**2)+.2*x*y*z},
 fast:{label:'高频压力测试',dim:2,formula:'sin(10x) cos(9y)',f:([x,y])=>Math.sin(10*x)*Math.cos(9*y)}
};
function halton(n,base){let v=0,a=1/base;while(n){v+=(n%base)*a;n=Math.floor(n/base);a/=base}return v}
// 用预先固定的低阶多项式空间衡量新输入的额外信息。选点阶段不调用目标函数。
function design(d,n,seed){
 const k=degrees(d,n).at(-1),r=rng(seed^0xd59843b2),basis=direct(d,k);
 const count=Math.max(384,4*n),corners=1<<d,cloud=array(corners,i=>array(d,j=>i>>j&1?1:-1));
 cloud.push(array(d,()=>0));
 for(let i=0;i<count;i++)cloud.push(array(d,j=>i%2===0?Math.cos(Math.PI*r()):2*r()-1));
 const rows=cloud.map(basis.calc),P=basis.p,inv=array(P,i=>{const b=vec(P);b[i]=100;return b});
 const gain=Float64Array.from(rows,z=>dot(z,z)*100),out=[];
 for(let a=0;a<n;a++){
  let idx=a<corners?a:0;
  if(a>=corners)for(let j=1;j<gain.length;j++)if(gain[j]>gain[idx])idx=j;
  out.push(cloud[idx]);const v=Float64Array.from(inv,row=>dot(row,rows[idx])),den=1+dot(v,rows[idx]);
  for(let j=0;j<P;j++)for(let l=0;l<P;l++)inv[j][l]-=v[j]*v[l]/den;
  for(let j=0;j<gain.length;j++)gain[j]-=dot(v,rows[j])**2/den;
  gain[idx]=-Infinity
 }
 return out;
}
function data(key,n,seed=4051,tests=1024,sampling='design'){
 const task=tasks[key],d=task.dim,r=rng(seed^0x427b1209),q=rng(seed^0x57190aac);
 const shifts=array(d,()=>r());
 let train=[];
 if(sampling==='random'){
  train=array(n,()=>array(d,()=>2*r()-1))
 }else if(d===1){
  // 轻微扰动的余弦节点，包含两端点。内部留出集合与端点分开。
  train=array(n,i=>[Math.cos(Math.PI*(i+(i===0||i===n-1?0:.35*(r()-.5)))/(n-1))]);
  train=[train[0],train.at(-1),...G.shuffle(train.slice(1,-1),r)];
 }else if(sampling==='design'){
  train=design(d,n,seed)
 }else{
  const corners=1<<d;for(let i=0;i<corners;i++)train.push(array(d,j=>i>>j&1?1:-1));
  for(let i=1;train.length<n;i++)train.push(array(d,j=>2*((halton(i,[2,3,5][j])+shifts[j])%1)-1))
 }
 const test=array(tests,()=>array(d,()=>2*q()-1));
 function pairs(X){return {X,y:Float64Array.from(X,task.f)}}
 const trainSet=pairs(train);trainSet.keep=sampling==='random'?0:1<<d;
 return {train:trainSet,test:pairs(test),key,seed,n,sampling}
}
function terms(d,k){let s=1;for(let i=1;i<=d;i++)s=s*(k+i)/i;return Math.round(s)}
function degrees(d,n){
 let hi=2;const cap=[0,32,10,6][d];
 while(hi<cap&&terms(d,hi+1)<=n*.72)hi++;
 if(d>=2)return array(hi,i=>i+1);
 return [...new Set([1,2,4,6,8,10,12,16,20,24,28,hi-1,hi].filter(k=>k<=hi&&k>=1))].sort((a,b)=>a-b)
}
// 交点局部状态。先以单位输入响应的绝对值之和归一化，再对相同的信号作有限轮乘性反馈。
function localFeatures(u,k,scale,out,offset){
 let prev=1,current=u;
 for(let j=0;j<k;j++){out[offset+j]=current*scale;const t=2*u*current-prev;prev=current;current=t}
}
function features(probes,k){
 const m=probes.length,scale=1/Math.sqrt(m),p=1+k*m;
 function make(us){
  const row=vec(p);row[0]=1;
  for(let j=0;j<m;j++)localFeatures(us[j],k,scale,row,1+j*k);
  return row
 }
 const calc=x=>make(probes.map(q=>dot(q.dir,x)));
 return {k,m,p,probes,calc,make};
}
// 对照组一使用原始变量的全次数张量切比雪夫基。对照组二均匀分配人造方向，不需要立方体。
function direct(d,k){
 const powers=[];
 function add(prefix,rem){if(prefix.length===d){powers.push(prefix);return}
  for(let j=0;j<=rem;j++)add([...prefix,j],rem-j)}
 add([],k);
 const calc=x=>{
  const tabs=x.map(u=>{const a=vec(k+1);a[0]=1;localFeatures(u,k,1,a,1);return a});
  return Float64Array.from(powers,p=>{let z=1;for(let j=0;j<d;j++)z*=tabs[j][p[j]];return z})
 };
 return {calc,p:powers.length,k:1,m:powers.length-1}
}
function evenly(d,m){
 return array(m,i=>{
  const a=Math.PI*i/m,z=1-2*(i+.5)/m,b=i*2.399963229728653,r=Math.sqrt(1-z*z);
  const v=d===1?[1]:d===2?[Math.cos(a),Math.sin(a)]:[r*Math.cos(b),r*Math.sin(b),z];
  return {dir:v.map(x=>x/sum(v.map(Math.abs)))}
 })
}
// 分节点各自持有 [N × k] 的局部表。总节点只汇总长度为 N 的信号与每轮标量。
// 这里 N 是训练样本数，跨节点广播可按固定顺序逐样本串行发送。
function blocks(F,train){
 const X=train.X.map(F.calc),n=X.length;
 return array(F.m+1,j=>{
  const k=j?F.k:1,off=j?1+(j-1)*F.k:0,A=vec(n*k);
  for(let i=0;i<n;i++)for(let l=0;l<k;l++)A[i*k+l]=X[i][off+l];
  return {k,off,A,w:vec(k),g:vec(k),p:vec(k)}
 });
}
function localResidual(b,e,ridge){
 const {A,k,w,g}=b;
 for(let j=0;j<k;j++)g[j]=-ridge*w[j];
 for(let i=0;i<e.length;i++){const v=e[i],off=i*k;for(let j=0;j<k;j++)g[j]+=A[off+j]*v}
 return dot(g,g)
}
function send(b,s){
 const {A,k,p}=b;
 for(let i=0;i<s.length;i++){let v=0,off=i*k;for(let j=0;j<k;j++)v+=A[off+j]*p[j];s[i]+=v}
}
function fit(F,train,{iterations=160,method='cg',lambda=1e-7,trace=false}={}){
 const n=train.X.length,b=blocks(F,train),ridge=lambda*n,e=Float64Array.from(train.y),s=vec(n),history=[];
 const initial=Math.sqrt(dot(e,e)/n);let prev=0,start=0,used=0;
 if(trace)history.push(initial);
 for(let t=0;t<iterations;t++){
  let g2=0;
  for(const node of b)g2+=localResidual(node,e,ridge);
  if(!t)start=g2;if(g2<=Math.max(1e-30,start*1e-24))break;
  const beta=method==='cg'&&t>0?g2/prev:0;
  s.fill(0);let pn=0;
  for(const node of b){
   for(let j=0;j<node.k;j++)node.p[j]=node.g[j]+beta*node.p[j];
   send(node,s);pn+=dot(node.p,node.p)
  }
  const denom=dot(s,s)+ridge*pn;if(denom<1e-32)break;
  const a=method==='plain'?1/(n*(1+F.k+lambda)):g2/denom;
  for(const node of b)for(let j=0;j<node.k;j++)node.w[j]+=a*node.p[j];
  for(let i=0;i<n;i++)e[i]-=a*s[i];
  prev=g2;used++;
  if(trace)history.push(Math.sqrt(dot(e,e)/n));
 }
 const coef=vec(F.p);for(const node of b)coef.set(node.w,node.off);
 const predict=x=>dot(F.calc(x),coef);
 const parts=row=>b.slice(1).map(node=>{let s=0;for(let i=0;i<node.k;i++)s+=row[node.off+i]*node.w[i];return s});
 return {F,predict,coef,parts,used,history,trainRMSE:Math.sqrt(dot(e,e)/n),method,lambda}
}
function stats(model,d){
 const y=d.y,n=y.length,mean=sum(y)/n,pred=Float64Array.from(d.X,x=>model.predict(x)),abs=pred.map((v,i)=>Math.abs(v-y[i]));
 let sse=0,sst=0,mae=0,max=0;
 for(let i=0;i<n;i++){const v=abs[i];mae+=v;sse+=v*v;sst+=(y[i]-mean)**2;max=Math.max(max,v)}
 const s=abs.slice().sort();return {rmse:Math.sqrt(sse/n),mae:mae/n,r2:sst>0?1-sse/sst:null,p95:s[Math.ceil(.95*n)-1],max};
}
function select(probes,train,opts={}){
 const d=train.X[0].length,n=train.X.length,choices=degrees(d,n),splits=3,candidates=[];
 // 角点保留在每折的训练部分。交错划分其余样本，让选阶不接触独立测试点。
 const keep=train.keep??0;
 const folds=G.shuffle(array(n-keep,i=>i%splits),rng(81433+n));
 for(const degree of choices){
  const F=features(probes,degree);let sumSq=0,seen=0;
  for(let h=0;h<splits;h++){
   const a={X:[],y:[]},v=[];
   for(let j=0;j<n;j++)if(j>=keep&&folds[j-keep]===h)v.push(j);
   else{a.X.push(train.X[j]);a.y.push(train.y[j])}
   const m=fit(F,a,opts);
   for(const j of v){const e=m.predict(train.X[j])-train.y[j];sumSq+=e*e;seen++}
  }
  candidates.push({degree,cv:Math.sqrt(sumSq/seen)});
 }
 const best=candidates.reduce((a,b)=>b.cv<a.cv?b:a);
 return {degree:best.degree,candidates};
}
function trainModel(probes,train,order='auto',opts={}){
 const choice=order==='auto'?select(probes,train,opts):{degree:+order,candidates:[]};
 const model=fit(features(probes,choice.degree),train,{...opts,trace:true});
 return {...model,...choice};
}
function physical(model,net,tree,x){
 const u=G.propagate(net,x,model.F.probes),row=model.F.make(u),parts=model.parts(row);
 return {u,parts,y:tree.combine(parts)+model.coef[0]}
}
const api={tasks,data,design,terms,degrees,features,direct,evenly,blocks,localResidual,fit,stats,select,trainModel,physical};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Fit=api;
})(globalThis);

