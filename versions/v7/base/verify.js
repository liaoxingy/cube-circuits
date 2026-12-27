'use strict';
const A=require('node:assert/strict'),G=require('./routes'),F=require('./fabric'),C=require('./circuit'),R=require('./wiring');
const near=(a,b)=>A.ok(Math.abs(a-b)<1e-9,'mismatch '+a+' '+b);
// Independent numerical check vs the model function before compilation.
function reference(m,x){
 if(m.ids){
  let y=m.w[0];
  const u=G.dot(m.W[0],x),v=G.dot(m.W[1],x);
  m.ids.forEach((id,i)=>{const [a,b]=R.pairs[id],t=a*u+b*v;y+=m.w[2*i+1]*Math.cos(t)+m.w[2*i+2]*Math.sin(t)});
  return y
 }
 return m.hidden.reduce((s,h)=>{
  const a=G.dot(h.w,x)+h.b;return s+h.v*(h.act==='cos'?Math.cos(a):Math.max(0,a))
 },m.bias)
}
function audit(f,c,plan){
 const {xyz,edge,bottom,dist}=f;
 A.equal(plan.pos.length,c.nodes.length);A.equal(new Set(plan.pos).size,plan.pos.length);
 const nets=f.inputs.map(v=>new Set([v])),loads=new Map(),sums=new Map();
 let mul=0,add=c.taps.length,regs=1,params=1,acts=0,extra=0;
 c.nodes.forEach((n,i)=>{
  const a=plan.pos[i],z=xyz[a][2];
  A.ok((n.kind==='mul'?f.joints:f.sites)[z].includes(a));
  A.ok(n.input.every(id=>id<nets.length));
  for(const id of n.outputs){A.equal(id,nets.length);nets.push(new Set([a]));regs++}
  if(n.kind==='mul'||n.k!==null)mul++;
  if(n.kind==='mac'||n.kind==='sum')add++;
  if(n.k!==null)params++;
  if(n.b!==null){params++;add++}
  if(n.act)acts+=n.act==='iq'?2:1
 });
 for(const [a,b,id] of plan.segments){
  A.equal(dist(a,b),1);
  const e=edge(a,b);loads.set(e,1+(loads.get(e)||0));A.ok(loads.get(e)<=plan.cap);
  A.ok(xyz[b][2]>=xyz[a][2]);
  if(xyz[b][2]>xyz[a][2])A.ok(f.raw.has(e));
  if(id<0){
   A.equal(xyz[a][2],14);A.ok(!sums.has(a));sums.set(a,b);A.ok(dist(a,bottom)>dist(b,bottom))
  }else{
   A.ok(nets[id].has(a));A.ok(!nets[id].has(b));nets[id].add(b)
  }
 }
 for(const k of loads.keys())if(!f.raw.has(k))extra++;
 c.nodes.forEach((n,i)=>{for(const id of n.input)A.ok(nets[id].has(plan.pos[i]),'broken input')});
 A.deepEqual(plan.bottoms.map(q=>q[1]).sort((a,b)=>a-b),c.taps.slice().sort((a,b)=>a-b));
 for(const [tip,id] of plan.bottoms){
  A.ok(nets[id].has(tip));A.equal(xyz[tip][2],14);
  let p=tip;while(p!==bottom){A.ok(sums.has(p));p=sums.get(p)}
 }
 A.equal(c.counts.mul,mul);A.equal(c.counts.add,add);
 A.equal(c.counts.words,regs+params);A.equal(c.counts.trig+c.counts.relu,acts);
 A.equal(loads.size,plan.unique);A.equal(extra,plan.added);A.equal(plan.wire,plan.segments.length);
 A.equal(Math.max(...loads.values()),plan.peak);
 return true
}
function propagate(f,c,plan,x){
 const values=[new Map([[f.inputs[0],x[0]]]),new Map([[f.inputs[1],x[1]]])],wires=[];
 const accum=new Map();
 const tree=plan.segments.filter(e=>e[2]<0);
 for(const [a,b,j] of plan.segments)if(j>=0)(wires[j]??=[]).push([a,b]);
 function send(j){for(const [a,b] of wires[j]||[]){A.ok(values[j].has(a));values[j].set(b,values[j].get(a))}}
 send(0);send(1);
 for(const [i,n] of c.nodes.entries()){
  const p=plan.pos[i],args=n.input.map(j=>values[j].get(p));
  const out=C.op(n,...args);
  n.outputs.forEach((j,k)=>{values[j]=new Map([[p,n.act==='iq'?out[k]:out]]);send(j)})
 }
 for(const [p,j] of plan.bottoms)accum.set(p,(accum.get(p)||0)+values[j].get(p));
 tree.sort((u,v)=>f.dist(v[0],f.bottom)-f.dist(u[0],f.bottom));
 for(const [a,b] of tree)accum.set(b,(accum.get(b)||0)+(accum.get(a)||0));
 return accum.get(f.bottom)+c.bias
}
module.exports={audit,propagate,reference,near};
