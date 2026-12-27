/* One spatial operation per site. Coefficients are constant registers. All nets are real. */
(function(root){
'use strict';
const R=typeof module==='object'?require('./wiring'):root.Wiring;
const sign=i=>i%2?-1:1;
function circuit(model){
 const nodes=[],taps=[];let next=2;
 function gate(kind,input,z,k=null,b=null,act=null,s=1){
  const outputs=act==='iq'?[next++,next++]:[next++];
  nodes.push({kind,input,z,k,b,act,s,outputs});
  return outputs.length===2?outputs:outputs[0]
 }
 const sum=(a,b,z,s=1)=>gate('sum',[a,b],z,null,null,null,s);
 const mul=(a,b,z)=>gate('mul',[a,b],z);
 const tap=(a,w,z)=>{const p=gate('w',[a],z,w);taps.push(p)};
 function unit(weight,bias,act){
  const u=gate('w',[0],1,weight[0]);
  return gate('mac',[1,u],2,weight[1],bias,act)
 }
 const {kind}=model;
 if(['cube','naive','direct'].includes(kind)){
  const {W,w,ids}=model;
  if(kind==='direct'){
   for(const [i,id] of ids.entries()){
    const [a,b]=R.pairs[id],c=w[1+2*i],d=w[2+2*i],f=W[0].map((x,j)=>a*x+b*W[1][j]);
    tap(unit(f,Math.atan2(-d,c),'cos'),Math.hypot(c,d),3)
   }
  }else{
   const A=unit(W[0],null,'iq'),B=unit(W[1],null,'iq'),base=[A,B];
   function classic([a,b],[c,d],ss,z){
    const ac=mul(a,c,z),bd=mul(b,d,z),ad=mul(a,d,z),bc=mul(b,c,z);
    return ss.map(s=>[sum(ac,bd,z+1,-s),sum(bc,ad,z+1,s)])
   }
   function gauss([a,b],[c,d],s,z){
    const u=sum(a,b,z),v=sum(c,d,z,s),ac=mul(a,c,z+1),bd=mul(b,d,z+1),t=mul(u,v,z+1);
    return [sum(ac,bd,z+2,-s),sum(sum(t,ac,z+2,-1),bd,z+3,-s)]
   }
   const mix=(u,v,s,z)=>model.impl==='three'&&kind==='cube'?gauss(u,v,s,z):classic(u,v,[s],z)[0];
   const inter=new Map(),signs=[...new Set(ids.slice(2).map(sign))].sort((a,b)=>b-a);
   if(kind==='cube'){
    if(signs.length===2)classic(A,B,signs,3).forEach((o,j)=>inter.set(signs[j],o));
    if(signs.length===1)inter.set(signs[0],mix(A,B,signs[0],3))
   }
   const taps0=[];
   for(const [i,id] of ids.entries()){
    let z=id<2?base[id]:kind==='naive'?classic(A,B,[sign(id)],3)[0]:inter.get(sign(id));
    if(id>=4)z=mix(z,id<6?A:B,id<6?1:sign(id),7);
    taps0.push([z,w[2*i+1],w[2*i+2],id<2?3:id<4?7:11])
   }
   for(const [q,u,v,h] of taps0){tap(q[0],u,h);tap(q[1],v,h)}
  }
 }else{
  for(const h of model.hidden){
   let out;
   if(h.axis!==undefined)out=gate('w',[h.axis],2,h.w[h.axis],h.b,h.act);
   else out=unit(h.w,h.b,h.act);
   tap(out,h.v,3);
  }
 }
 const muls=nodes.filter(v=>v.kind!=='sum').length;
 const additions=nodes.reduce((s,v)=>s+(v.kind==='sum'||v.kind==='mac'?1:0)+(v.b!==null?1:0),0)+taps.length;
 const nonlinear=nodes.reduce((s,v)=>s+(v.act==='iq'?2:v.act==='cos'?1:0),0);
 const relu=nodes.filter(v=>v.act==='relu').length;
 const params=1+nodes.reduce((s,v)=>s+(v.k!==null?1:0)+(v.b!==null?1:0),0);
 const regs=next-2+1;
 return {nodes,taps,bias:model.w?model.w[0]:model.bias,counts:{mul:muls,add:additions,ops:muls+additions,trig:nonlinear,relu,params,regs,words:params+regs,sites:nodes.length}}
}
function op(n,u,v){
 let p=n.kind==='mul'?u*v:n.kind==='sum'?(n.s===1?u+v:u-v):n.kind==='mac'?n.k*u+v:n.k*u;
 if(n.b!==null)p+=n.b;
 return n.act==='relu'?Math.max(0,p):n.act==='cos'?Math.cos(p):n.act==='iq'?[Math.cos(p),Math.sin(p)]:p
}
function evaluate(c,x,all=false){
 const a=x.slice();
 for(const n of c.nodes){
  const v=op(n,a[n.input[0]],a[n.input[1]]);
  if(n.act==='iq')a.push(...v);else a.push(v)
 }
 return all?a:c.taps.reduce((s,i)=>s+a[i],c.bias)
}
const api={circuit,evaluate,op};
if(typeof module==='object')module.exports=api;else root.Circuit=api
})(globalThis);

