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
 return [c.dyn,c.leak];
}
const budget=['75','80'].find(k=>process.argv.includes(k))||'';
const records=[],vectors=fs.readFileSync('tmp/energy'+budget+'.jsonl','utf8').trim().split(/\r?\n/);
for(const row of vectors){
 const {samples,...rec}=JSON.parse(row);let dyn=0,leak=0;
 const costs={};
 for(const [k,n] of Object.entries(rec.ops)){
  const vals=samples[k].map(t=>run(k,t));
  const avg=j=>vals.map(v=>v[j]).reduce((a,b)=>a+b)/vals.length;
  costs[k]={pj:avg(0),leak_uW:avg(1),instances:vals.length};
  dyn+=n*avg(0);leak+=n*avg(1);
 }
 const v={n:128,...rec,costs,dyn_nJ:dyn/1000,uW_static:leak,mW_1MHz:(dyn+leak)/1000};
 // A second scenario counts only traversed comparisons and additions, reusing
 // the mean comparator energy. There is no charge here for fetching tree nodes.
 if(rec.path)v.traversal_nJ=(dyn-rec.ops.mux*costs.mux.pj-(rec.ops.compare-rec.path)*costs.compare.pj)/1000;
 records.push(v);
}
if(records.length!==({75:45,80:35,'':55}[budget]))throw Error('incomplete input');
fs.writeFileSync('results/energy'+budget+'.json',JSON.stringify(records,null,2));
for(const k of new Set(records.map(x=>x.method))){
 const q=records.filter(x=>x.method===k);
 const mean=key=>q[0][key]===undefined?'-':(q.reduce((s,x)=>s+x[key],0)/q.length).toFixed(4);
 console.log(k,...['fp','fixed','dyn_nJ','mW_1MHz','traversal_nJ'].map(mean));
}
