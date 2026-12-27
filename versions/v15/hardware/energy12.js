'use strict';
// Operation-level accounting with registered I/O, stable parameter FFs, no memory or global routing.
const fs=require('fs'),G=require('./gates'),P=require('./ppa'),S=require('./switch'),{W,U,wrap}=require('./fixed');
function unit(kind,b0){
 const g=G.graph(),seq=f=>Array.from({length:W},(_,i)=>f(i));
 const {add,inv,xor,fa,nand,and,plus,product}=g;
 const stored=['weight','compare','offset'].includes(kind);
 const a=seq(i=>add(6,i)),b=stored?g.param(b0,true):seq(i=>add(6,W+i));
 const mux=(sel,u,v)=>{const neg=inv(sel);return u.map((x,i)=>nand(nand(x,sel),nand(v[i],neg)))};
 const less=()=>{const d=plus(a,b,true);return mux(xor(a[W-1],b[W-1]),[a[W-1]],[d[W-1]])[0]};
 let y;
 switch(kind){
 case 'add':y=plus(a,b);break;
 case 'offset':case 'sub':y=plus(a,b,true);break;
 case 'mul':case 'weight':y=product(a,b);break;
 case 'square':y=product(a,a);break;
 case 'abs':{const sign=a[W-1];let carry=sign;y=a.map(x=>{const [bit,c]=fa(xor(x,sign),0,carry);carry=c;return bit});break}
 case 'max':y=mux(less(),b,a);break;
 case 'min':y=mux(less(),a,b);break;
 case 'relu':{const pos=inv(a[W-1]);y=a.map(x=>and(x,pos));break}
 case 'compare':y=[less()];break;
 case 'mux':y=mux(add(6,2*W),a,b);break;
 default:throw Error('bad operation '+kind);
 }
 return G.finalize(g.nodes,y.map(x=>add(8,x)),stored?W:0)
}
function oracle(k,a,b,t){
 switch(k){
 case 'add':return wrap(a+b);
 case 'offset':case 'sub':return wrap(a-b);
 case 'mul':case 'weight':return wrap(Math.floor(a*b/U+.5));
 case 'square':return wrap(Math.floor(a*a/U+.5));
 case 'abs':return Math.abs(a);
 case 'max':return Math.max(a,b);
 case 'min':return Math.min(a,b);
 case 'relu':return Math.max(0,a);
 case 'compare':return a<b?-1:0;
 case 'mux':return t?a:b;
 }
}
const cache=new Map();
function run(k,[a,b,t]){
 let net=cache.get(k);
 if(!net||net.nwt)net=unit(k,b?.[0]);
 cache.set(k,net);
 const inputs=a.map((v,i)=>[v,b?.[i]||0,t?.[i]||0]);
 const sw=S.switches(net,inputs);
 for(const [i,y] of sw.ys.entries())if(y!==oracle(k,...inputs[i]))throw Error('gate mismatch '+k+' '+inputs[i]+' '+y);
 const c=P.costs(net,sw);
 if(c.overflow||!c.meet)throw Error('timing or load failure '+k+' '+c.overflow);
 return [c.dyn,c.leak,c.loadPF];
}
// Enable distribution proxy. One register pair per eight enabled arithmetic
// words. Each word has its own NAND/INV local gating cell and a captured
// enable bit. The word's own data clocks are in the active operation costs.
// One synthetic clock pulse is replayed for each actual state pair 00 01 10 11.
const proxy=new Map();
function control(n){
 if(proxy.has(n))return proxy.get(n);
 const g=G.graph(),en=g.add(6,0),clk=g.add(6,W);
 const outputs=Array.from({length:n},()=>g.add(8,g.and(en,clk)));
 const net=G.finalize(g.nodes,outputs,0),dyn=[];
 let leak=0;
 for(let pre=0;pre<=1;pre++)for(let now=0;now<=1;now++){
   const seq=Array.from({length:32},(_,i)=>[i?now:pre,+(i===2),0]);
   const sim=S.switches(net,seq);
   if(sim.ys.some((y,i)=>y!==((i===2&&now)?-1:0)))throw Error('enable circuit mismatch');
   // One 0->1->0 clock impulse, padding samples are stable, count per window.
   sim.transitions=1;
   const v=P.costs(net,sim);
   if(v.overflow||!v.meet)throw Error('enable load');
   dyn.push(v.dyn);leak=v.leak;
 }
 const z={dyn,leak};proxy.set(n,z);return z;
}
function enables(controls){
 let dyn=0,leak=0,transition=0;
 for(const {words,share,rise,fall} of controls){
   for(const n of [8,words%8]){
     if(!n)continue;
     const copies=n===8?Math.floor(words/8):1;
     const {dyn:[off,up,down,on],leak:l}=control(n);
     leak+=copies*l;
     const extra=rise*(up-on)+fall*(down-off);
     dyn+=copies*((1-share)*off+share*on+extra);
     transition+=copies*extra;
   }
 }
 return {nJ:dyn/1000,leak,transition:transition/1000};
}
function evaluate(row){
 const {samples,...rec}=JSON.parse(row);let dyn=0,leak=0;const costs={};
 const parts={};const add=(k,d,s)=>{const v=parts[k]??={nJ:0,leak:0};v.nJ+=d;v.leak+=s;dyn+=d;leak+=s};
 for(const [tag,n] of Object.entries(rec.ops)){
  const fields=tag.split('.'),k=fields.at(-1),group=fields.length>1?fields[0]:'work';
  const vals=samples[tag].map(t=>run(k,t));
  const avg=j=>vals.map(v=>v[j]).reduce((a,b)=>a+b,0)/vals.length;
  costs[tag]={pJ:avg(0),uWstatic:avg(1),pF:avg(2),sampled:vals.length};
  add(group,avg(0)*n/1000,avg(1)*rec.instances[tag]);
 }
 const ctrl=enables(rec.controls);
 add('enable',ctrl.nJ,ctrl.leak);
 const overhead=dyn-parts.work.nJ,standby=leak-parts.work.leak;
 return {...rec,costs,parts,nJ:dyn,leak,power:dyn*.01+leak,overhead,standby,transition:ctrl.transition};
}
const readline=require('node:readline');
(async()=>{
 const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
 const records=[];
 for await(const line of rl){
  if(!line.trim())continue;
  records.push(evaluate(line));
  if(records.length%20===0)console.log(records.length,'operator traces',new Date().toISOString());
 }
 if(!records.length)throw Error('no records');
 fs.writeFileSync(process.argv[2]||'results/energy.json',JSON.stringify(records));
 console.log('checked',records.length,'netlist replays');
})().catch(e=>{console.error(e);process.exitCode=1});

