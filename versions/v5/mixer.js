/* V5 static identification and local readout memory. Only (X,y), no teacher or test set. */
(function(root){
'use strict';
const node=typeof module==='object',G=node?require('./routes'):root.Grid,S=node?require('./spectral'):root.Spectral;
const R=node?require('./wiring'):root.Wiring;
const flatten=(z,ids)=>[1,...ids.flatMap(i=>z[i])];
const features=(plan,W,x,ids)=>flatten(R.dictionary(plan,W,x,ids),ids);
function evaluate(model,x,hw=null){
 const {plan,W,ids,w}=model;
 const row=hw?flatten(R.physical(hw,plan,W,x),ids):features(plan,W,x,ids);
 const parts=ids.map((k,j)=>w[1+2*j]*row[1+2*j]+w[2+2*j]*row[2+2*j]);
 return {parts,bias:w[0],value:w[0]+G.sum(parts)}
}
function predict(m,x){return G.dot(m.w,features(m.plan,m.W,x,m.ids))}
function estimate(d){
 if(d.X.length<24||d.X.length!==d.y.length)throw Error('训练至少需要 24 个带标签的点');
 const q=S.estimate(d);
 if(q.W.length!==2)throw Error('这批数据未识别出两组独立主频，请使用双主频样本。');
 return q.W.map(f=>f.slice()).sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))
}
function solve(ds,plan,W,ids,ridge=1e-8){
 const rows=ds.X.map(x=>features(plan,W,x,ids)),w=S.normal(rows,ds.y,null,ridge);
 if(!w)throw Error('样本矩阵不可解');
 const residual=rows.map((r,i)=>ds.y[i]-G.dot(w,r)),sse=G.dot(residual,residual);
 return {model:{version:5,plan,W,ids,w:Array.from(w)},rows,residual,sse}
}
// Variable projection: each trial direction is re-fitted on training labels alone.
function refine(ds,prior,max=14){
 let cur=prior,lambda=.002;
 for(let t=0;t<max&&cur.sse>1e-18;t++){
  const {plan,ids,W,w}=cur.model;
  const J=cur.rows.map((r,j)=>{
   let u=0,v=0;
   ids.forEach((id,i)=>{
    const [a,b]=R.pairs[id],der=r[2*i+1]*w[2*i+2]-r[2*i+2]*w[2*i+1];
    u+=a*der;v+=b*der
   });
   const [x,y]=ds.X[j];return [...r,x*u,y*u,x*v,y*v]
  });
  const dz=S.normal(J,cur.residual,null,lambda,true);if(!dz)break;
  const next=W.map((f,i)=>f.map((a,j)=>a+dz[w.length+2*i+j]));
  if(next.some(f=>Math.hypot(...f)>S.bandwidth||Math.hypot(...f)<.75)||S.separation(...next)<.75){lambda*=8;continue}
  const cand=solve(ds,plan,next,ids);
  if(cand.sse<cur.sse){
   const diff=cur.sse-cand.sse;cur=cand;lambda=Math.max(lambda*.25,1e-10);
   if(diff<1e-14*Math.max(cur.sse,1e-5))break
  }else{lambda*=8;if(lambda>1e6)break}
 }
 return cur
}
function fit(ds,plan,init=null){
 let cur=solve(ds,plan,init||estimate(ds),[0,1]);
 const n=ds.X.length,history=[],penalty=4*Math.log(n);
 for(let j=0;j<6;j++){
  if(cur.sse<1e-14)break;
  const {W,ids}=cur.model;
  let best=cur;
  for(const id of plan.available.slice(2)){
   if(ids.includes(id))continue;
   const c=solve(ds,plan,W,ids.concat(id));
   if(c.sse<best.sse)best=c
  }
  if(best===cur||n*Math.log(cur.sse/Math.max(best.sse,1e-20))<=penalty)break;
  cur=refine(ds,best);
  history.push({add:cur.model.ids.at(-1),train:Math.sqrt(cur.sse/n)})
 }
 // Remove superfluous groups retained during the initial frequency correction.
 for(let j=cur.model.ids.length-1;j>=2;j--){
  const {W,ids}=cur.model;
  const other=solve(ds,plan,W,ids.filter((_,i)=>i!==j));
  if(n*Math.log(Math.max(other.sse,1e-20)/Math.max(cur.sse,1e-20))<penalty)cur=refine(ds,other)
 }
 return {model:cur.model,history,train:Math.sqrt(cur.sse/n)}
}
// Stream mode freezes the calibrated base model. Only the I/Q readouts of reachable products change.
function start(base,mode='memory'){
 return {version:5,mode,epoch:0,base,cells:base.plan.available.slice(2).map(id=>({id,w:[0,0],saved:null,live:false,age:0,quiet:0,streak:0,track:[0,0]}))}
}
function snapshot(z){
 const b=z.base,open=z.cells.filter(c=>c.live);
 return {...b,ids:b.ids.concat(open.map(c=>c.id)),w:b.w.concat(open.flatMap(c=>c.w))}
}
function update(z,ds){
 const {plan,W}=z.base,events=[],n=ds.X.length;
 if(n<1||n!==ds.y.length)throw Error('缺少成对的新标签');
 const rows=ds.X.map(x=>R.dictionary(plan,W,x)),v=ds.y.map((y,j)=>y-G.dot(z.base.w,flatten(rows[j],z.base.ids)));
 const current=z.cells.filter(c=>c.live);
 const error=rows.map((r,i)=>v[i]-G.sum(current.map(c=>G.dot(c.w,r[c.id]))));
 const mse=G.dot(error,error)/n;
 let best=null;z.epoch++;
 for(const c of z.cells){
  if(c.live)continue;
  const F=rows.map(r=>r[c.id]),w=S.normal(F,error,null,.001),m=c.saved;
  const gain=p=>G.sum(F.map((r,i)=>{const a=G.dot(p,r);return 2*a*error[i]-a*a}))/n;
  const delta=gain(w),old=m?gain(m):0,threshold=Math.max(.004,.20*mse);
  c.streak=delta>threshold?(G.dot(c.track,w)>0?c.streak+1:1):0;
  c.track=[...w];
  const recall=z.mode==='memory'&&m&&old>Math.max(.004,.26*mse);
  if(!recall&&c.streak<2)continue;
  const priority=recall?old+1:delta;
  if(!best||priority>best.priority)best={c,priority,recall}
 }
 if(best){
  const {c,recall}=best;
  c.live=true;c.age=0;c.quiet=0;c.w=recall?c.saved.slice():[0,0];
  events.push({kind:recall?'recall':'grow',id:c.id});
  for(const j of z.cells)j.streak=0
 }
 const active=z.cells.filter(c=>c.live);
 if(active.length){
  const F=rows.map(r=>active.flatMap(c=>r[c.id])),target=S.normal(F,v,null,.035);
  active.forEach((c,i)=>{
   c.age++;c.w=c.w.map((w,j)=>.48*w+.52*target[2*i+j]);
   const mag=Math.hypot(...c.w);
   if(z.mode==='memory'&&mag>.11&&c.age>=3&&(!c.saved||mag>Math.hypot(...c.saved)))c.saved=c.w.slice();
   c.quiet=mag<.045?c.quiet+1:0;
   if(c.quiet>=3){
    c.live=false;c.w=[0,0];c.streak=0;events.push({kind:'sleep',id:c.id})
   }
  })
 }
 return {epoch:z.epoch,events,mse}
}
const api={evaluate,predict,estimate,solve,refine,fit,start,snapshot,update,features};
if(node)module.exports=api;else root.Mixer=api
})(globalThis);

