'use strict';
const G=require('./routes'),N=require('./memory'),R=require('./wiring'),M=require('./mixer'),C=require('./cases'),cli=require('./cube5');
const A=require('node:assert/strict'),fs=require('node:fs');
const clone=v=>JSON.parse(JSON.stringify(v));
function near(a,b,tol=1e-10){A.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<tol,'mismatch '+a+' '+b)}
const data=C.data(),env=C.setup(),m=cli.train(require('./results/samples5.json'));
A.deepEqual(m,require('./results/frozen5.json'));
const other=clone(data);other.test.y.fill(3e4);
A.deepEqual(C.modes(other,env).memo.route.model,m);
const zz=clone(m.plan);zz.steps[0].first.p[0]+=1;
A.throws(()=>R.physical(env.hw,zz,m.W,[0,0]),/missing contact/);
let checks=0,layouts=0,maxErr=0;
for(const size of [9,15,21])for(let s=1;s<=5;s++){
 const hw=N.hardware(2970+s,size),g=R.graph(hw),list=R.pool(g);
 const W=C.signals(8500+s).W,rand=G.rng(s+4001);
 const opt=R.choose(g,list,W,'route');
 A.ok(list.every(q=>q.reach<opt.reach||q.reach===opt.reach&&q.cost>=opt.cost));
 for(const q of list){
  const p=R.plan(g,q);layouts++;
  const x=[2*rand()-1,2*rand()-1],v=R.physical(hw,p,W,x),r=R.dictionary(p,W,x);
  for(const id of p.available){
   const [a,b]=R.pairs[id],arg=a*G.dot(W[0],x)+b*G.dot(W[1],x);
   for(let j=0;j<2;j++){
    const expected=j?Math.sin(arg):Math.cos(arg);
    near(v[id][j],expected);near(r[id][j],v[id][j]);
    maxErr=Math.max(maxErr,Math.abs(expected-v[id][j]))
   }
   checks++
  }
 }
}
const d=C.stream(),replay=C.replay(env,d,'memory');
let z=clone(require('./results/before43.json'));
const q=cli.update(z,require('./results/batch43.json'));
A.equal(q.events[0].kind,'recall');A.equal(q.epoch,43);
for(const e of d.batches.slice(43))M.update(z,e);
A.deepEqual(z,replay.z);A.deepEqual(z,require('./results/state5.json'));
for(const a of Object.values(d.labels))a.fill(1e4);
A.deepEqual(C.replay(env,d,'memory').z,z);
const physical=cli.prediction(z,[.42,-.3]).output;
near(physical,M.predict(M.snapshot(z),[.42,-.3]));
const rows=name=>{
 const [head,...body]=fs.readFileSync('results/'+name+'.csv','utf8').trim().split(/\r?\n/).map(s=>s.split(','));
 return body.map(cols=>Object.fromEntries(head.map((k,i)=>[k,cols[i]])))
};
const avg=(rr,k)=>rr.reduce((a,q)=>a+Number(q[k]),0)/rr.length;
const report=require('./results/report5.json'),staticRows=rows('paired'),online=rows('online'),routes=rows('routes'),blind=rows('hidden'),sp=rows('spatial');
A.equal(staticRows.length,480);A.equal(online.length,128);A.equal(sp.length,192);A.equal(blind.length,32);
for(const k of report.keys)for(const n of report.sizes){
 const a=staticRows.filter(q=>q.task===k&&+q.n===n);
 A.equal(a.length,32);
 for(const method of [...report.modes,'v4'])near(avg(a,method),report.stat[k][n][method]);
 for(const r of a)near(+r.route,+r.free,1e-6)
}
for(const mode of Object.keys(report.streams))near(avg(online.filter(v=>v.mode===mode),'revisit'),report.streams[mode].revisit);
for(const mode of Object.keys(report.paths))A.equal(routes.filter(v=>v.mode===mode&&+v.full).length,report.paths[mode].full);
A.equal(blind.filter(q=>q.hidden===q.selected).length,report.blind.exact);
for(const [size,s] of Object.entries(require('./results/spatial.json'))){
 const a=sp.filter(q=>q.size===size),b=a.filter(q=>+q.route===6&&+q.degree===6);
 A.equal(b.length,s.matched);near(1-avg(b,'routeCost')/avg(b,'degreeCost'),s.saved)
}
console.log('PASS V5 |',layouts,'assignments',checks,'frequency pairs checked, max absolute channel error',maxErr,'| independent labels, reach, masks, checkpoints and aggregates.');

