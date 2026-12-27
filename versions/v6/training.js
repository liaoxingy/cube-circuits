'use strict';
const G=require('./routes'),S=require('./spectral'),M=require('./mixer'),C=require('./circuit');
const {array,rng,vec}=G;
function rmse(c,d){
 let loss=0;for(let i=0;i<d.X.length;i++)loss+=(C.evaluate(c,d.X[i])-d.y[i])**2;
 return Math.sqrt(loss/d.X.length)
}
// Two-input, one-hidden-layer ReLU. Same Adam steps, checkpoints and restarts for both masks.
function relu(train,validation,n,sparse,seed){
 const h=4*n,rx=rng(seed^Math.imul(n,6751)),axes=array(n,()=>sparse&&rx()<.45?Math.floor(rx()*2):-1);
 const {X,y}=train,act=vec(n);
 let best=Infinity,model=null;
 for(let init=0;init<2;init++){
  const r=rng(seed^Math.imul(n,7937)^Math.imul(init,11791)),a=vec(h+1),m=vec(h+1),v=vec(h+1),g=vec(h+1);
  for(let i=0;i<n;i++){
   const j=4*i,t=2*r()*Math.PI;
   a[j]=axes[i]===1?0:Math.cos(t);a[j+1]=axes[i]===0?0:Math.sin(t);
   a[j+2]=(r()-.45)*1.3;a[j+3]=(2*r()-1)/Math.sqrt(n)
  }
  for(let ep=1;ep<=620;ep++){
   g.fill(0);
   for(let j=0;j<X.length;j++){
    const x=X[j][0],z=X[j][1];let pred=a[h];
    for(let k=0;k<h;k+=4){const b=act[k>>2]=Math.max(0,a[k]*x+a[k+1]*z+a[k+2]);pred+=b*a[k+3]}
    const e=(pred-y[j])/X.length;g[h]+=e;
    for(let k=0;k<h;k+=4)if(act[k>>2]>0){
     const u=e*a[k+3];g[k]+=u*x;g[k+1]+=u*z;g[k+2]+=u;g[k+3]+=e*act[k>>2]
    }
   }
   const lr=(ep<=380?.026:.009)*Math.sqrt(1-.999**ep)/(1-.9**ep);
   for(let j=0;j<=h;j++){
    if(j<h&&((j%4===0&&axes[j>>2]===1)||(j%4===1&&axes[j>>2]===0)))continue;
    const d=g[j]+.00001*a[j];m[j]=.9*m[j]+.1*d;v[j]=.999*v[j]+.001*d*d;a[j]-=lr*m[j]/(Math.sqrt(v[j])+1e-8)
   }
   if(ep%40===0||ep===620){
    const t={kind:sparse?'random':'mlp',hidden:array(n,i=>({act:'relu',...(axes[i]<0?{}:{axis:axes[i]}),w:[a[4*i],a[4*i+1]],b:a[4*i+2],v:a[4*i+3]})),bias:a[h]};
    const err=rmse(C.circuit(t),validation);
    if(err<best){model=t;best=err}
   }
  }
 }
 return model
}
// Independent, trainable, additive Fourier model. Residual scan includes frequencies past the V5 carrier range.
const search=[];
for(let u=0;u<=40;u++)for(let v=-40;v<=40;v++)if((u>0||v>0)&&Math.hypot(u,v)<=40)search.push([u,v]);
function wideTable(X){
 return search.map(f=>{const a=vec(X.length),b=vec(X.length);for(let j=0;j<X.length;j++){const p=S.phase(X[j],f);a[j]=Math.cos(p);b[j]=Math.sin(p)}return {a,b}})
}
function fourier(d,initial){
 const w=Float64Array.from(d.y,()=>1),tab=wideTable(d.X),list=[];
 function encode(m){
  const hidden=m.W.map((f,i)=>{const a=m.coef[1+2*i],b=m.coef[2+2*i];return {w:f,b:Math.atan2(-b,a),act:'cos',v:Math.hypot(a,b)}});
  return {kind:'fourier',bias:m.coef[0],hidden}
 }
 let q=S.refine(d,initial,w,40);
 for(let i=1;i<=12;i++){
  if(i===1){list.push(encode(S.refine(d,[initial[0]],w,40)));continue}
  if(i>2){
   const scores=S.scan(tab,q.residual,w);let idx=-1;
   for(let j=0;j<scores.length;j++)if((idx<0||scores[j]>scores[idx])&&q.W.every(f=>S.separation(f,search[j])>.85))idx=j;
   if(idx<0)break;
   q=S.refine(d,q.W.concat([search[idx]]),w,40)
  }
  list.push(encode(q))
 }
 return list
}
function fitAll(train,validation,seed){
 if(train.X.length<24||train.X.length!==train.y.length)throw Error('minimum 24 pairs');
 const result=[],W=M.estimate(train);
 function add(model,name){
  const c=C.circuit(model);
  result.push({model,name,c,val:rmse(c,validation),train:rmse(c,train)})
 }
 // Discovery is independent of placement. Every compiled version uses identical fitted coefficients.
 const plan={mode:'free',steps:[{}, {}, {}],available:[0,1,2,3,4,5,6,7]};
 const search=M.fit(train,plan,W),ids=search.model.ids;
 for(let n=2;n<=ids.length;n++){
  const F=n===2?{model:M.solve(train,plan,W,[0,1]).model}:n===ids.length?search:M.fit(train,{...plan,available:ids.slice(0,n)},W);
  const m=F.model,q={ids:m.ids,W:m.W,w:m.w},base=q.ids.join('');
  if(result.some(r=>r.name==='cube4-'+base))continue;
  add({...q,kind:'cube',impl:'four'},'cube4-'+base);
  if(n>2)add({...q,kind:'cube',impl:'three'},'cube3-'+base);
  add({...q,kind:'naive'},'v5-'+base);
  add({...q,kind:'direct'},'direct-'+base)
 }
 for(const m of fourier(train,W))add(m,'fourier-'+m.hidden.length);
 for(const n of [2,3,4,5,6,8,10,12,16,20])for(const sparse of [false,true]){
  const m=relu(train,validation,n,sparse,seed);add(m,m.kind+'-'+n)
 }
 return result
}
module.exports={fitAll,rmse,relu,fourier};
