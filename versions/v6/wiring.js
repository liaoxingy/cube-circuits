/* V5 | Directed physical encounters and I/Q multipliers. No targets or examples. */
(function(root){
'use strict';
const node=typeof module==='object',G=node?require('./routes'):root.Grid,N=node?require('./memory'):root.Nodes;
const labels=['A','B','A + B','A − B','2A + B','2A − B','A + 2B','A − 2B'];
const pairs=[[1,0],[0,1],[1,1],[1,-1],[2,1],[2,-1],[1,2],[1,-2]];
const mul=([u,v],[r,s],sign=1)=>[u*r-sign*v*s,sign*u*s+v*r];
const phasor=(w,x)=>{const p=w[0]*x[0]+w[1]*x[1];return [Math.cos(p),Math.sin(p)]};
const loss=(t,p)=>Math.abs(p[0]-t.H/2)+Math.abs(p[1]-t.H/2);
function graph(hw){
 const {t,net}=hw;
 // Retain precisely the V4 directed crossing events. Each entry references the two physical wire segments.
 const edges=net.events.map((e,index)=>{
  const src=net.nodes[e.from],dst=net.nodes[e.to];
  return {index,from:src.id,to:dst.id,fi:src.j,ti:dst.j,p:dst.p,k:e.k}
 });
 const bywire=t.paths.map(()=>[]);
 for(const e of edges){bywire[e.from].push(e);bywire[e.to].push(e)}
 return {t,edges,bywire}
}
const endCost=(t,e)=>t.paths[e.to].length-1-e.ti+loss(t,t.paths[e.to].at(-1));
function analyze(g,a,b){
 const {t,edges,bywire}=g,n=t.ports.length,ports=[a,n-1-a,b,n-1-b],type=new Int8Array(t.paths.length).fill(-1);
 ports.forEach((port,i)=>{for(let j=0;j<4;j++)type[4*port+j]=i>>1});
 const best=[null,null,null];let hits=0,chains=0;
 function keep(i,q){if(!best[i]||q.cost<best[i].cost)best[i]=q}
 for(const e of edges){
  const s=type[e.from],d=type[e.to];
  if(s<0||d<0||s===d)continue;
  hits++;
  const initial=e.fi+e.ti;
  keep(0,{first:e,second:null,cost:initial+endCost(t,e)});
  for(const h of bywire[e.to]){
   if(h.p[2]<=e.p[2])continue;
   const forward=h.from===e.to,other=forward?h.to:h.from,carrier=type[other];
   if(carrier<0)continue;
   const mid=(forward?h.fi:h.ti)-e.ti,extra=forward?h.ti:h.fi;
   if(mid<1)throw Error('noncausal path');
   chains++;keep(1+carrier,{first:e,second:h,cost:initial+mid+extra+endCost(t,h)})
  }
 }
 const reach=best.filter(Boolean).length*2,cost=best.reduce((s,r)=>s+(r?2*r.cost:0),0);
 return {ports,best,hits,chains,reach,cost}
}
function pool(g){
 const m=Math.floor(g.t.ports.length/2),list=[];
 for(let i=0;i<m;i++)for(let j=0;j<m;j++)if(i!==j)list.push(analyze(g,i,j));
 return list
}
const methods={polar:'按频率与方向',random:'随机分孔',center:'优先靠近中心',degree:'交点数最多',route:'按可达频率选孔',free:'无布线约束'};
function choose(g,list,W,mode='route'){
 const t=g.t,m=t.ports.length;
 const pick=ports=>list.find(q=>q.ports[0]===ports[0]&&q.ports[2]===ports[1]);
 if(mode==='polar'||mode==='random'){
  const a=N.place(t,W,mode).map(p=>Math.min(p.p,p.q));return pick(a)
 }
 if(mode==='center')return pick(Array.from({length:(m-1)/2},(_,j)=>j).sort((a,b)=>loss(t,t.ports[a])-loss(t,t.ports[b])).slice(0,2));
 if(mode==='degree')return list.reduce((a,b)=>b.hits>a.hits?b:a);
 if(mode==='free')return {ports:[],best:Array.from({length:3},()=>({virtual:true,cost:0})),reach:6,cost:null,hits:null,chains:null};
 if(mode!=='route')throw Error('unknown placement');
 return list.reduce((a,b)=>b.reach>a.reach||b.reach===a.reach&&b.cost<a.cost?b:a)
}
function plan(g,selected,mode='route',depth=2){
 const t=g.t,steps=selected.best.map((r,j)=>depth<(j?2:1)?null:r),available=[0,1];
 steps.forEach((v,j)=>{if(v)available.push(2*j+2,2*j+3)});
 const cost=mode==='free'?null:steps.reduce((s,r)=>s+(r?2*r.cost:0),0);
 return {seed:t.seed,size:t.L,mode,depth,ports:selected.ports,steps,available,cost,hits:selected.hits,chains:selected.chains}
}
function layout(hw,W,mode='route',depth=2,cache=null){
 const graph0=cache?.g||graph(hw),list=cache?.list||pool(graph0);
 return plan(graph0,choose(graph0,list,W,mode),mode,depth)
}
// A local oscillator provides I & Q on each input pair. The paired holes carry opposite phase.
// Reverse the Q sign when needed. The 1/d donor coupling is calibrated at the readout.
function dictionary(plan,W,x,only=null){
 const A=phasor(W[0],x),B=phasor(W[1],x),z=[A,B,null,null,null,null,null,null];
 const run=(u,v,h,sign)=>{
  const k=h?.k??1,p=mul(u,v,sign);
  return [p[0]*k,p[1]*k]
 };
 for(const id of (only||plan.available)){
  if(id<2)continue;
  const group=(id-2)>>1,sign=(id&1)?-1:1,r=plan.steps[group];
  if(!r)throw Error('requested unreachable mixer');
  let out=run(A,B,r.first,sign),gain=r.first?.k??1;
  if(group>0){
   out=run(out,group===1?A:B,r.second,group===1?1:sign);
   gain*=r.second?.k??1
  }
  z[id]=[out[0]/gain,out[1]/gain]
 }
 return z
}
// Independent slow execution along the actual tapped paths; recompute contact coefficients from coordinates.
function physical(hw,plan,W,x){
 if(plan.mode==='free')throw Error('Free products have no physical paths');
 const g=graph(hw),{t}=hw,ports=plan.ports,values=[phasor(W[0],x),phasor(W[1],x)],raw=new Map();
 for(const [idx,p] of ports.entries()){
  const src=values[idx>>1],q=(idx&1)?-src[1]:src[1];
  for(let j=0;j<4;j++)raw.set(p*4+j,t.paths[p*4+j].map(()=>[src[0],q]))
 }
 const read=(id,j)=>{const v=raw.get(id)[j];return [v[0],ports.indexOf(id>>2)&1?-v[1]:v[1]]};
 const at=e=>{
  const f=g.edges[e.index];
  if(!f||f.from!==e.from||f.to!==e.to||f.fi!==e.fi||f.ti!==e.ti||f.p.join()!=e.p.join()||t.paths[e.from][e.fi].join()!=e.p.join()||t.paths[e.to][e.ti].join()!=e.p.join())throw Error('missing contact');
  const p=t.ports[e.from>>2];return 1/Math.hypot(...e.p.map((u,j)=>u-p[j]))
 };
 const z=[...values,null,null,null,null,null,null];
 for(const id of plan.available.slice(2)){
  const group=(id-2)>>1,sign=id%2?-1:1,r=plan.steps[group],e=r.first,fromA=ports.indexOf(e.from>>2)<2;
  let gain=at(e),u=read(e.from,e.fi).map(v=>v*gain),v=read(e.to,e.ti);
  let mid=fromA?mul(u,v,sign):mul(v,u,sign);
  if(group){
   const h=r.second,k=at(h),forward=h.from===e.to,idx=forward?h.fi:h.ti,other=forward?h.to:h.from;
   if(!forward&&h.to!==e.to||idx<=e.ti||e.p[2]>=h.p[2]||(ports.indexOf(other>>2)>>1)!==group-1)throw Error('invalid cascade');
   for(let j=e.ti+1;j<=idx;j++)mid=mid.slice();
   const b=read(other,forward?h.ti:h.fi);
   mid=forward?mul(mid.map(a=>a*k),b,group===1?1:sign):mul(mid,b.map(a=>a*k),group===1?1:sign);
   gain*=k
  }
  z[id]=mid.map(q=>q/gain)
 }
 return z
}
const api={labels,pairs,methods,mul,phasor,graph,analyze,pool,choose,plan,layout,dictionary,physical};
if(node)module.exports=api;else root.Wiring=api
})(globalThis);

