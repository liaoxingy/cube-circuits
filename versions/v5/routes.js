/* 立方体线路实验室 3.0 | 由 v2 的四分支、分支独立随机流和单向干涉规则扩展。 */
(function(root){
'use strict';
const array=(n,f)=>Array.from({length:n},(_,i)=>f(i)),vec=n=>new Float64Array(n);
const dot=(a,b)=>{let z=0;for(let i=0;i<a.length;i++)z+=a[i]*b[i];return z};
const sum=a=>a.reduce((s,x)=>s+x,0);
function rng(seed){
 let s=seed|0;return function(){s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}
}
function shuffle(a,r){for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function generate({size=15,seed=892,prob=.55,wrap=false}={}){
 if(![9,15,21].includes(size))throw Error('size 9, 15 or 21');
 const L=size,H=L-1,M=L/3,ports=array(M*M,i=>[1+3*(i%M),1+3*Math.floor(i/M),0]);
 const steps=[[1,0],[0,1],[-1,0],[0,-1]];
 const paths=array(4*ports.length,id=>{
  const p=id>>2,d=id%4,r=rng(seed^Math.imul(id+1,0x9e3779b1));
  let x=ports[p][0]+steps[d][0],y=ports[p][1]+steps[d][1];
  const a=[ports[p],[x,y,0]];
  for(let z=1;z<H;z++){
   a.push([x,y,z]);let avoid=-1;
   for(let k=0;k<2&&r()<prob;k++){
    let dir=Math.floor(r()*(avoid===-1?4:3));if(avoid!==-1&&dir>=avoid)dir++;
    let u=x+steps[dir][0],v=y+steps[dir][1];
    if(wrap){u=(u+L)%L;v=(v+L)%L}
    else if(u<0||v<0||u>H||v>H)break;
    x=u;y=v;avoid=(dir+2)%4;a.push([x,y,z])
   }
  }
  a.push([x,y,H]);return a
 });
 const order=shuffle(array(paths.length,i=>i),rng(seed^0x5bf03635));
 return {L,H,ports,paths,seed,wrap,prob,order};
}
function key(t,p){return p[0]+t.L*(p[1]+t.L*p[2])}
function delta(t,a,b){const d=Math.abs(a-b);return t.wrap?Math.min(d,t.L-d):d}
function dist(t,p,q){return delta(t,p[0],q[0])+delta(t,p[1],q[1])+Math.abs(p[2]-q[2])}
const length=t=>sum(t.paths.map(p=>p.length-1));
function compile(t,dim=2,identity=false){
 const occ=[],nodes=[],events=[],anchors=t.paths.map(p=>new Set([0,1,2,p.length-2,p.length-1])),taps=[],end=[];
 const seedgen=rng(t.seed^0x12bc59e3);
 // 输入端只复制、改符号与四分流。所有变量尽量等频，符号不依赖目标。
 const inputs=identity?array(t.ports.length,i=>({axis:i,sign:1})):shuffle(array(t.ports.length,i=>({axis:i%dim,sign:Math.floor(i/dim)%2?-1:1})),seedgen);
 if(identity&&dim!==t.ports.length)throw Error('单孔校准需要每孔一个坐标');
 const byID=new Map();
 for(const id of t.order){
  const port=id>>2,a=t.paths[id],portIn=inputs[port];let prev=null;
  for(let j=2;j<a.length-1;j++){
   const p=a[j],cell=key(t,p),here=occ[cell]||(occ[cell]=[]),v=prev?prev.v.slice():vec(dim);
   if(!prev)v[portIn.axis]=.25*portIn.sign;
   const tag=id+'@'+cell;
   const item={tag,idx:nodes.length,id,port,p,j,v,prev,ins:[]};nodes.push(item);byID.set(tag,item);
   for(const from of here)if(from.port!==port){
    const q=t.ports[from.port],d=Math.hypot(delta(t,p[0],q[0]),delta(t,p[1],q[1]),p[2]);
    const e={from:from.idx,to:item.idx,k:1/d,tag:from.tag+'>'+tag};
    for(let i=0;i<dim;i++)v[i]+=e.k*from.v[i];
    events.push(e);item.ins.push(e);anchors[id].add(j);anchors[from.id].add(from.j)
   }
   if(item.ins.length&&dot(v,v)>1e-18)taps.push(item);
   here.push(item);prev=item;
  }
  end[id]=prev;
 }
 return {t,dim,identity,nodes,events,anchors,taps,inputs,byID,end};
}
// 只依据几何响应，按无向夹角贪心选择一组互补的感测点。方向相同的重复项没有必要反复读出。
function choose(net,count=net.dim===1?1:net.dim===2?12:28){
 const candidates=net.taps.map(n=>{
  const norm=Math.sqrt(dot(n.v,n.v));return {n,unit:n.v.map(z=>z/norm),score:1}
 });
 const out=[];
 while(out.length<count&&candidates.length){
  let target=null,best=-1;
  for(const q of candidates){
   // 第一项优先选择较早出现的混合方向，避免第一个方向只来自固定轴。
   const score=out.length?q.score:1/Math.max(...q.unit.map(Math.abs))-.00001*q.n.p[2];
   if(score>best){best=score;target=q}
  }
  if(out.length&&best<1e-9)break;
  const n=target.n,norm=sum(n.v.map(Math.abs));
  out.push({tag:n.tag,id:n.id,p:n.p,norm,dir:Array.from(n.v,z=>z/norm)});
  for(const q of candidates)q.score=Math.min(q.score,1-Math.abs(dot(q.unit,target.unit)));
 }
 if(!out.length)throw Error('无可用的非零交点，请换种子');
 return out;
}
function rebind(net,probes){
 return probes.map(a=>{const n=net.byID.get(a.tag);if(!n)throw Error('丢失读出点');return {...a,dir:Array.from(n.v,z=>z/a.norm)}})
}
// 标量逐格传播，用于核对预计算方向与压缩后的真实读数。
function propagate(net,x,probes){
 const b=vec(net.nodes.length);
 for(const a of net.nodes){
  const u=net.inputs[a.port];let s=a.prev?b[a.prev.idx]:x[u.axis]*u.sign*.25;
  for(const e of a.ins)s+=e.k*b[e.from];
  b[a.idx]=s
 }
 return probes.map(p=>b[net.byID.get(p.tag).idx]/p.norm);
}
// 锁定起点、首个水平步、首次下行、全部干涉点、最后下行及终点。
// 在相邻锚点之间做有长度上界的 BFS，避开所有其他支线，严格禁止新增交汇。
function compact(net){
 const t=net.t,L=t.L,P=L*L,V=P*L,occ=new Int32Array(V),held=new Int32Array(V);
 for(const path of t.paths)for(const p of path)occ[key(t,p)]++;
 const queue=new Int32Array(V),parent=new Int32Array(V),visited=new Int32Array(V),depth=new Int32Array(V);
 let serial=0,lower=0,changed=0,attempted=0;
 const decode=k=>[k%L,Math.floor(k/L)%L,Math.floor(k/P)];
 const find=(a,b,len)=>{
  const ka=key(t,a),kb=key(t,b);let head=0,tail=1;queue[0]=ka;visited[ka]=++serial;depth[ka]=0;parent[ka]=-1;
  while(head<tail){
   const k=queue[head++],x=k%L,y=Math.floor(k/L)%L,z=Math.floor(k/P);
   const next=depth[k]+1;if(next>=len)continue;
   for(let m=0;m<5;m++){
    let p=x,q=y,r=z;
    if(m===0)r++;if(m===1)p++;if(m===2)p--;if(m===3)q++;if(m===4)q--;
    if(r>b[2]||r<1||r>=t.H)continue;
    if(t.wrap){p=(p+L)%L;q=(q+L)%L}
    else if(p<0||p>=L||q<0||q>=L)continue;
    const h=p+q*L+r*P;
    if(visited[h]===serial)continue;
    if(h===kb){
     const route=[b];let cur=k;while(cur!==ka){route.push(decode(cur));cur=parent[cur]}
     return route.reverse();
    }
    if(occ[h]>0||held[h]>0||next+delta(t,p,b[0])+delta(t,q,b[1])+b[2]-r>=len)continue;
    queue[tail++]=h;visited[h]=serial;parent[h]=k;depth[h]=next
   }
  }
  return null;
 };
 const paths=t.paths.map((path,id)=>{
  const cuts=Array.from(net.anchors[id]).sort((a,b)=>a-b),out=[path[0]];
  for(const p of path)held[key(t,p)]++;
  for(let c=1;c<cuts.length;c++){
   const i=cuts[c-1],j=cuts[c],a=path[i],b=path[j],lb=dist(t,a,b);lower+=lb;
   let best=null;
   if(j-i>lb){
    attempted++;
    for(let k=i+1;k<j;k++){const h=key(t,path[k]);occ[h]--;held[h]--}
    best=find(a,b,j-i);
    if(best)changed++;else best=path.slice(i+1,j+1);
    for(let k=0;k<best.length-1;k++){const h=key(t,best[k]);occ[h]++;held[h]++}
   }
   out.push(...(best||path.slice(i+1,j+1)))
  }
  for(const p of out)held[key(t,p)]--;
  return out;
 });
 const reduced={...t,paths},after=compile(reduced,net.dim,net.identity);
 const first=length(t),last=length(reduced),vertical=t.H*paths.length;
 const verified=net.events.length===after.events.length&&net.events.every((e,i)=>e.tag===after.events[i].tag&&e.k===after.events[i].k)
  &&net.end.every((end,i)=>end.v.every((x,j)=>x===after.end[i].v[j]));
 if(!verified||last>first||last<lower)throw Error('干涉或路长校验失败');
 return {after,stats:{first,last,vertical,horizontal:first-vertical,removed:first-last,lower,attempted,changed,events:net.events.length,verified}};
}
// 输出线另计。各读出点在本支路的独立通道下行，到底面后可在同一节点求部分和。
// 以中心为根建最短路树，每条新路径优先并入已连接的父节点。只做底面的局部加法。
function sumTree(t,probes){
 const L=t.L,mid=(L-1)/2,root=mid+mid*L;
 const places=probes.map(z=>{const p=t.paths[z.id].at(-1);return p[0]+p[1]*L});
 const d=k=>Math.abs(k%L-mid)+Math.abs(Math.floor(k/L)-mid);
 const order=array(places.length,i=>i).sort((i,j)=>d(places[j])-d(places[i]));
 const parents=new Map([[root,-1]]),edges=[];
 for(const i of order){
  let k=places[i];
  while(!parents.has(k)){
   const x=k%L,y=Math.floor(k/L),a=[];
   if(x!==mid)a.push(k+Math.sign(mid-x));
   if(y!==mid)a.push(k+L*Math.sign(mid-y));
   const next=a.find(j=>parents.has(j))??a[0];
   parents.set(k,next);edges.push([k,next]);k=next;
  }
 }
 edges.sort((a,b)=>d(b[0])-d(a[0]));
 const combine=(values)=>{
  const s=vec(L*L);for(let i=0;i<places.length;i++)s[places[i]]+=values[i];
  for(const [a,b] of edges)s[b]+=s[a];return s[root]
 };
 return {places,root,edges,star:sum(places.map(d)),tree:edges.length,combine}
}
const api={rng,shuffle,array,vec,dot,sum,key,delta,dist,generate,compile,choose,propagate,compact,rebind,length,sumTree};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Grid=api;
})(globalThis);

