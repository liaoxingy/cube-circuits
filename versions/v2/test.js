'use strict';
const C=require('./cube.js'),assert=require('node:assert/strict');
const {build,forward,dot,arr,vec,examples,score,rng}=C;
let tests=0;
function near(a,b,tol=2e-10){tests++;assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol*(1+Math.abs(b)),a+' vs '+b)}
// 独立标量实现。逐格存储过路信号，模拟把终点延长到底面中心。
function slow(t,x){
 const space=new Map(),out=[],bottom=arr(9,()=>vec()),contacts=vec();let extra=0,n=0;
 for(const id of t.order){
  const a=t.paths[id],p=a.port;let y=x[p]*.25;
  for(const point of a.points.slice(2,-1)){
   const key=point.join('/');if(!space.has(key))space.set(key,[]);
   const prior=space.get(key);
   for(const b of prior){
    if(b.port===p)continue;
    const [u,v,z]=point,dx=Math.abs(u-C.ports[b.port][0]),dy=Math.abs(v-C.ports[b.port][1]),wrap=t.cfg.wall==='wrap';
    const d=Math.hypot(wrap?Math.min(dx,9-dx):dx,wrap?Math.min(dy,9-dy):dy,z);
    const f=t.cfg.kernel==='exp'?t.cfg.q**(d-1):d**(-t.cfg.p);
    y+=f*b.y;contacts[p]++;contacts[b.port]++;n++;
   }
   prior.push({port:p,y});
  }
  let [u,v]=a.points.at(-1);out[id]=y;
  while(u!==4){u+=Math.sign(4-u);extra++}
  while(v!==4){v+=Math.sign(4-v);extra++}
  bottom[v][u]+=y;
 }
 return {out,n,extra,contacts,y:bottom[4][4]};
}
const r=rng(81);
for(const wall of ['turn','down','wrap'])for(const kernel of ['power','exp'])for(let seed=1;seed<=40;seed++){
 const t=build({seed,wall,kernel,p:1.3,q:.63,prob:seed===40?1:.42}),x=arr(9,()=>r()*2-1),v=slow(t,x),f=forward(t);
 near(dot(f.w,x),v.y);near(t.extra,v.extra);near(t.events.length,v.n);near(C.sum(t.contacts),2*v.n);
 for(let i=0;i<9;i++){near(v.contacts[i],t.contacts[i]);near(dot(f.rows[i],x),C.sum(v.out.slice(4*i,4*i+4)))}
 for(const path of t.paths){
  near(dot(f.ends[path.id],x),v.out[path.id]);
  const a=path.points;
  assert.equal(a.at(-1)[2],8);assert.equal(a.at(-2)[2],7);
  for(let j=1;j<a.length;j++){
   const b=a[j-1],c=a[j];
   assert.ok(c.every(z=>Number.isInteger(z)&&z>=0&&z<=8));
   assert.ok(c[2]>=b[2]);const d=C.sum(c.map((v,k)=>Math.abs(v-b[k])));
   assert.ok(d===1||(wall==='wrap'&&d===8&&c[2]===b[2]));
  }
 }
 for(const e of t.events)assert.ok(e.from<e.to&&e.src!==e.dst&&e.d>=1);
 for(const w of f.w)assert.ok(w>=1);
}
const t=build(),f=forward(t),d=examples('signed'),g=vec(t.events.length).fill(1),a=C.reverse(t,g);
assert.deepEqual(build().paths,t.paths);
const t2=C.rewire(t,18);for(let i=0;i<36;i++)if(i!==18)assert.equal(t2.paths[i],t.paths[i]);
assert.notDeepEqual(t2.paths[18],t.paths[18]);
const tw=build({wind:1.2,focus:4});
for(const p of t.paths)if(p.port!==4)assert.deepEqual(p,tw.paths[p.id]);
for(let j=0;j<g.length;j++){
 const e=t.events[j];g[j]-=.73;
 const u=forward(t,g);g[j]=1;
 for(let k=0;k<9;k++)near(u.w[k],f.w[k]-.73*e.k*a[e.to]*f.v[9*e.from+k]);
}
for(const task of Object.keys(C.rules)){
 const e=examples(task),m=C.gate(t,e.train,'auto',2);
 assert.ok(score(m,e).test<1e-11);assert.ok(score(C.gate(null,e.train,'auto',2),e).test<1e-11);
 if(task==='two')assert.ok(score(C.gate(t,e.train),e).test>.2);
 for(const x of e.test.X.slice(0,12)){
  const u=m.first(x);
  for(let j=0;j<u.length;j++)near(u[j],slow(t,x.map((v,i)=>m.sources[j]===i?v:0)).y);
  near(m.predict(x),slow(t,m.inputs(x)).y);
 }
 const l=C.local(t,e.train);
 l.history.slice(1).forEach((q,i)=>assert.ok(q<=l.history[i]+1e-10));
 assert.equal(l.t,t);assert.ok(C.local(t,e.train,20,false).w.every(x=>x>=1));
}
const prod=examples('product'),unit=examples('product','unit');
const v=C.gate(t,prod.train),x=[.8,-.5,0,0,0,0,0,0,0];
near(v.predict(x),-.4);near(v.predict(x,0),0);near(v.predict(x,.5),-.2);
assert.ok(score(C.gate(t,unit.train),unit).test>.2);
assert.ok(score(C.split(t,d.train),d).test<1e-11);
assert.ok(score(C.errorFeedback(t,d.train),d).test<1e-10);
for(const rho of [0,.5,-.86,1.1,-1,1]){
 const q=C.loop(t,x,4,rho/f.w[4]);
 for(let i=0;i<q.trace.length;i++)near(q.trace[i],q.base*(rho===1?i+1:(1-rho**(i+1))/(1-rho)));
 if(Math.abs(rho)<1)near(q.limit,q.base/(1-rho));else assert.equal(q.limit,null);
}
const unseen=C.examples('product','mix',666);unseen.train=prod.train;
near(score(v,prod).train,score(v,unseen).train);
console.log('PASS | 240 layouts, 5 targets, 6 loop gains | '+tests+' numeric assertions + structural checks');

