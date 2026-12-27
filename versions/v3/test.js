'use strict';
const assert=require('node:assert/strict'),G=require('./routes'),M=require('./learn'),R=require('./reduce'),predict=require('./predict'),book=require('./results/summary.json');
let count=0;
function close(a,b,tol=1e-10){count++;assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol*(1+Math.abs(b)),a+' vs '+b)}
// 独立标量传播。按坐标从头检索经过同一内部节点的先铺支线，不复用编译后的交点表。
function slow(t,net,x,probes){
 const seen=new Map(),store=new Map(),E=[];
 for(const id of t.order){
  const port=id>>2,path=t.paths[id],u=net.inputs[port];let y=u.sign*.25*x[u.axis];
  for(const p of path.slice(2,-1)){
   const [a,b,z]=p,k=a+t.L*(b+t.L*z);
   const prev=seen.get(k)||[];
   for(const v of prev){
    if(v.port===port)continue;
    const orig=t.ports[v.port],dx=Math.abs(a-orig[0]),dy=Math.abs(b-orig[1]);
    const s=t.wrap?Math.min(dx,t.L-dx):dx,q=t.wrap?Math.min(dy,t.L-dy):dy;
    y+=v.y/Math.sqrt(s*s+q*q+z*z);E.push(v.id+'@'+k+'>'+id+'@'+k)
   }
   store.set(id+'@'+k,y);prev.push({port,y,id});seen.set(k,prev)
  }
 }
 assert.deepEqual(E,net.events.map(e=>e.tag));
 return probes.map(p=>store.get(p.tag)/p.norm)
}
for(const L of [9,15,21])for(const wrap of [false,true])for(let seed=8;seed<16;seed++){
 const t=G.generate({size:L,seed,wrap,prob:seed===15?.85:.55}),net=G.compile(t,2),pr=G.choose(net),result=G.compact(net),a=result.after,s=result.stats;
 assert.equal(a.t.paths.length,t.paths.length);assert.ok(s.verified&&s.first>=s.last&&s.last>=s.lower);
 for(let i=0;i<t.paths.length;i++){
  const p=t.paths[i],q=a.t.paths[i];assert.ok(p.length>=q.length);
  assert.deepEqual(p.slice(0,3),q.slice(0,3));assert.deepEqual(p.slice(-2),q.slice(-2));
  let height=0;const seen=new Set();
  for(let j=0;j<q.length;j++){
   const z=q[j];assert.ok(z.every(v=>Number.isInteger(v)&&v>=0&&v<L));
   const key=G.key(t,z);assert.ok(!seen.has(key));seen.add(key);
   if(j){const dz=z[2]-q[j-1][2];assert.ok(dz===0||dz===1);height+=dz;assert.equal(G.dist(t,z,q[j-1]),1)}
  }
  assert.equal(height,L-1)
 }
 const x=[.372,-.668],before=slow(t,net,x,pr),after=slow(a.t,a,x,pr);
 const calc=G.propagate(net,x,pr);
 for(let i=0;i<pr.length;i++){close(before[i],after[i]);close(calc[i],before[i]);close(calc[i],G.dot(pr[i].dir,x))}
 const tree=G.sumTree(t,pr);assert.ok(tree.tree<=tree.star);close(tree.combine(calc),G.sum(calc));
}
const t=G.generate({});
for(const [key,q] of Object.entries(M.tasks)){
 const d=M.data(key,64),random=M.data(key,64,4051,1024,'random'),g=G.compile(t,q.dim),p=G.choose(g);
 assert.deepEqual(d.test,random.test);
 assert.equal(d.train.X.length,64);assert.equal(d.test.X.length,1024);
 const vSet=new Set(d.train.X.map(x=>x.join(',')));assert.equal(vSet.size,64);
 assert.ok(d.test.X.every(x=>!vSet.has(x.join(','))));
 const m=M.trainModel(p,d.train),a=R.simplify(m),u=M.stats(m,d.test),wire=G.compact(g);
 const bus=G.sumTree(t,a.model.F.probes);
 close(u.rmse,book.demo[key].rmse);assert.equal(m.degree,book.demo[key].degree);
 assert.ok(a.after<=a.before);
 if(a.reason==='ok')assert.ok(a.after<=M.terms(q.dim,m.degree));
 for(const x of d.test.X.slice(0,32)){
  close(m.predict(x),a.model.predict(x),1e-8);
  close(m.predict(x),M.physical(a.model,wire.after,bus,x).y,1e-8);
  if(key==='coupled')close(predict(x),m.predict(x),1e-8);
  if(key==='orbit'){const z=q.f(x);close(z-.55*Math.sin(z),Math.PI*x[0])}
 }
 // 局部切比雪夫递推与直接三角形式等价。
 const x=d.test.X[10],row=m.F.calc(x);
 for(let j=0;j<p.length;j++){const u=G.dot(p[j].dir,x);assert.ok(Math.abs(u)<=1+1e-12);
  for(let i=1;i<=m.degree;i++)close(row[j*m.degree+i]*Math.sqrt(p.length),Math.cos(i*Math.acos(u)),1e-9)
 }
}
const off=book.demo.coupled;
close(predict(off.input),off.pred);assert.equal(off.wire.first,2536);assert.equal(off.wire.last,2378);
assert.equal(off.paramsAfter,36);assert.ok(book.compression.maxGeom===0);
console.log('PASS | 48 independent geometry checks, 7 tasks, '+count+' numeric assertions and frozen-model predictions');

