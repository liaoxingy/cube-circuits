'use strict';
const fs=require('node:fs'),A=require('node:assert/strict'),X=require('./fixed'),Y=require('./switch'),G=require('./gates'),S=require('./compare'),P=require('./ppa'),E=require('./events');
const one=require('./results/ppa.json'),two=require('./results/ppa-stage.json');
const mask=2*X.H-1;
const equal=(a,b)=>A.ok(Math.abs(a-b)<1e-7,a+' vs '+b);
for(const [idx,d] of [one,two].entries()){
 A.equal(d.length,5532);
 for(const [i,r] of d.entries()){
  A.equal(i,r.id);A.ok(r.meet&&r.val<=.10&&r.peak<=2&&r.mul<=48);
  equal(r.area,r.groups.reduce((a,v)=>a+v[1],0));
  equal(r.power,r.leak+r.groups.reduce((a,v)=>a+v[2],0));
  equal(r.dyn,r.internal+r.switching+r.clock);
  A.ok(r.peakTime<(r.endWait||r.wait)&&r.power>0&&r.crit>0&&r.area>0&&r.latency<1000);
  if(idx){A.equal(r.test,one[i].test);A.ok(r.stage>0&&r.peakMid<r.startWait)}
 }
 const keys=t=>t.selected.map(v=>Object.values(v.choices).map(q=>q.id));
 for(const priority of ['area','power','latency']){
  A.deepEqual(keys(S.select(d,{priority})),keys(S.select(d.map((r,i)=>({...r,test:i*31%51})),{priority})));
 }
}
// Exhaust all 1,024 phase addresses and random signed products.
for(const op of ['sin','cos','mul']){
 const g=G.graph(),a=Array.from({length:X.W},(_,i)=>g.add(6,i)),b=Array.from({length:X.W},(_,i)=>g.add(6,i+X.W));
 const out=op==='mul'?g.product(a,b):g.lookup(a,true)[op==='cos'?0:1];
 const net=G.finalize(g.nodes,out,0),inputs=Array.from({length:8192},(_,i)=>[op==='mul'?(i*7919&mask)-X.H:i*4,(i*1427&mask)-X.H]);
 const y=Y.switches(net,inputs).ys;
 for(const [i,[u,v]] of inputs.entries()){
  const ref=op==='mul'?(Math.floor(u*v/X.U+.5)+X.H&mask)-X.H:X.sin[(i+(op==='cos'?256:0))%1024];A.equal(y[i],ref)
 }
}
// Independent static logic check of each generated example using the actual Verilog pins.
// Only the structural subset emitted by netlists.js is handled here.
function readNet(dir){
 const source=fs.readFileSync(dir+'/infer.v','utf8'),tb=fs.readFileSync(dir+'/tb.v','utf8');
 const info=JSON.parse(fs.readFileSync(dir+'/details.json','utf8')),r=info.record;
 const g=G.graph().make(X.grid(r),r.mode==='reload',!!r.stage);
 const x=Y.stimuli(r.trial),s=Y.switches(g,x,X.circuit(r)),del=new Int32Array(g.nodes.length);
 P.costs(g,s,P.base,false,del);const e=E.inertial(g,del,x.slice(0,33),s.ys);
 const c=P.costs(g,e);for(const k of ['area','power','latency','crit','inv','nand','fa','dff','drive'])equal(c[k],r[k]);
 const weights=tb.match(/ p=\d+'b([01]+);/)[1].split('').reverse(),vectors=[...tb.matchAll(/xy=\{18'h([a-f0-9]+),18'h([a-f0-9]+)\}/g)].map(v=>[parseInt(v[2],16),parseInt(v[1],16)]);
 const ex=[...tb.matchAll(/y !== 18'h([a-f0-9]+)/g)].map(v=>parseInt(v[1],16));
 A.equal(vectors.length,32);A.equal(ex.length,32);
 const wires=new Map([["1'b0",0],["1'b1",-1]]);
 const get=name=>{A.ok(wires.has(name),name);return wires.get(name)};
 function put(k,v){A.ok(!wires.has(k));wires.set(k,v)}
 for(let j=0;j<2*X.W;j++)put('xy['+j+']',vectors.reduce((s,t,k)=>s|((t[+(j>=X.W)]>>(j%X.W)&1)<<k),0));
 weights.forEach((v,i)=>put('param_bits['+i+']',v==='1'?-1:0));
 let total=0;
 for(const line of source.split('\n')){
  if(!line.startsWith('sky130'))continue;total++;
  const pins=Object.fromEntries([...line.matchAll(/\.(\w+)\(([^)]+)\)/g)].map(v=>[v[1],v[2]]));
  if(pins.Q)put(pins.Q,get(pins.D));
  else if(pins.SUM){
   const u=get(pins.A),v=get(pins.B),w=get(pins.CIN);
   put(pins.SUM,u^v^w);put(pins.COUT,(u&v)|(u&w)|(v&w))
  }else put(pins.Y,pins.B?~(get(pins.A)&get(pins.B)):~get(pins.A))
 }
 A.equal(total,r.fa+r.nand+r.inv+r.dff+r.drive);
 const out=[...source.matchAll(/assign y\[\d+\]=(w\[\d+\]);/g)].map(v=>get(v[1]));
 A.equal(out.length,X.W);for(let j=0;j<32;j++)A.equal(out.reduce((t,v,i)=>t|((v>>>j&1)<<i),0),ex[j]);
 return Math.abs(info.power255/r.power-1)
}
const example=fs.readdirSync('examples',{withFileTypes:true}).filter(f=>f.isDirectory()).map(f=>readNet('examples/'+f.name));
A.equal(example.length,15);
console.log({testedHardware:one.length+two.length,examples:example.length,netlistVectors:32*example.length,maxPowerShift:Math.max(...example),phaseBins:1024,signedProducts:8192,testLabelSwaps:'PASS'});
