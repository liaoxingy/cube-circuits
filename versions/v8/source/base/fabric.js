/* Shared 15^3 substrate. Physical grid edges, real net fan-out, downward only. */
(function(root){
'use strict';
const node=typeof module==='object',G=node?require('./routes'):root.Grid;
function fabric(seed=892,size=15){
 if(size!==15)throw Error('the pipeline is defined for a 15 by 15 by 15 grid');
 const t=G.generate({seed,size}),L=t.L,P=L*L,V=L*P,m=7;
 const key=([x,y,z])=>x+L*y+P*z,xyz=Array.from({length:V},(_,i)=>[i%L,Math.floor(i/L)%L,Math.floor(i/P)]);
 const edge=(a,b)=>Math.min(a,b)*3+(Math.abs(a-b)===1?0:Math.abs(a-b)===L?1:2);
 const raw=new Set(),touch=Array.from({length:V},()=>new Set());
 for(const [j,v] of t.paths.entries()){
  for(let i=0;i<v.length;i++){const a=key(v[i]);touch[a].add(j>>2);if(i)raw.add(edge(key(v[i-1]),a))}
 }
 const adj=Array.from({length:V},()=>[]),sites=Array.from({length:L},()=>[]),joints=Array.from({length:L},()=>[]);
 for(let a=0;a<V;a++){
  const [x,y,z]=xyz[a];
  if(z>0&&z<L-1&&touch[a].size){sites[z].push(a);if(touch[a].size>1)joints[z].push(a)}
  if(z===L-1)continue;
  if(x+1<L)adj[a].push(a+1);if(x)adj[a].push(a-1);
  if(y+1<L)adj[a].push(a+L);if(y)adj[a].push(a-L);
  if(raw.has(edge(a,a+P)))adj[a].push(a+P)
 }
 const dist=(a,b)=>{const p=xyz[a],q=xyz[b];return Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1])+Math.abs(p[2]-q[2])};
 return {L,P,V,seed,edge,raw,adj,sites,joints,xyz,key,dist,inputs:[key([4,7,0]),key([10,7,0])],bottom:key([7,7,14])}
}
const signature=c=>c.nodes.map(n=>n.kind+n.input.join('.')+'@'+n.z+(n.act==='iq'?'i':'')).join('|')+'#'+c.taps.join('.');
function embed(F,c,cap=2,attempt=0){
 const {edge,V,P,adj,xyz,dist}=F,occupied=new Uint8Array(V),load=new Uint8Array(V*3);
 const trees=F.inputs.map(a=>[a]),pos=[],segments=[],bottoms=[],temp=[];
 const seen=new Int32Array(V),pred=new Int32Array(V),queue=new Int32Array(V);let step=0;
 const distNet=(id,to)=>{
  let b=1e6;for(const p of trees[id])if(p<Math.floor(to/P)*P+P){let d=dist(p,to);if(d<b)b=d}return b
 };
 function link(id,to){
  const target=to===-1?14:xyz[to][2],T=trees[id],sn=++step;
  let start=0,end=0,found=-1;
  for(let j=T.length-1;j>=0;j--){const p=T[j];if(xyz[p][2]<=target){seen[p]=sn;queue[end++]=p;pred[p]=-1}}
  while(start<end){
   const p=queue[start++];
   if(to===p||to<0&&xyz[p][2]===14){found=p;break}
   const a=adj[p];
   for(let j=0;j<a.length;j++){
    const q=a[(j+attempt)%a.length];
    if(seen[q]===sn||xyz[q][2]>target||load[edge(p,q)]>=cap)continue;
    queue[end++]=q;seen[q]=sn;pred[q]=p
   }
  }
  if(found===-1)return -1;
  for(let p=found;pred[p]>=0;p=pred[p]){
   const a=pred[p];load[edge(a,p)]++;temp.push([a,p,id])
  }
  return found
 }
 function commit(){
  for(let i=temp.length-1;i>=0;i--){const q=temp[i];trees[q[2]].push(q[1]);segments.push(q)}
  temp.length=0
 }
 function rollback(){for(const q of temp)load[edge(q[0],q[1])]--;temp.length=0}
 const xc=[7,6,8,7,6,8][attempt%6],yc=[7,7,7,8,6,8][attempt%6];
 for(const [i,n] of c.nodes.entries()){
  const points=n.kind==='mul'?F.joints:F.sites;
  const lower=Math.max(n.z,...n.input.map(v=>xyz[trees[v][0]][2]+1));
  const candidates=[];
  for(let z=lower;z<=Math.min(13,lower+2);z++){
   for(const p of points[z]){
    if(occupied[p])continue;
    const [x,y]=xyz[p],mid=Math.abs(x-xc)+Math.abs(y-yc);
    let cost=(z-lower)*4+mid*(attempt%2?.7:.32);
    for(const id of n.input)cost+=distNet(id,p);
    candidates.push({p,cost})
   }
  }
  candidates.sort((a,b)=>a.cost-b.cost||a.p-b.p);
  let choice=-1;
  for(let j=0;j<Math.min(26,candidates.length)&&choice<0;j++){
   const p=candidates[j].p,inputs=attempt%2?n.input.slice().reverse():n.input;
   let ok=true;
   for(const id of inputs)if(link(id,p)<0){ok=false;break}
   if(ok){choice=p;commit()}else rollback()
  }
  if(choice<0)return null;
  pos.push(choice);occupied[choice]=1;
  for(const id of n.outputs){if(id!==trees.length)throw Error('graph order');trees.push([choice])}
 }
 const tips=attempt%2?c.taps.slice().reverse():c.taps;
 for(const id of tips){
  const tip=link(id,-1);if(tip<0)return null;
  commit();bottoms.push([tip,id])
 }
 // Bottom partial sums use one channel per tree edge. Distinct subtrees never split after merging.
 const parent=new Map([[F.bottom,-1]]);
 for(const [tip] of bottoms.slice().sort((a,b)=>dist(b[0],F.bottom)-dist(a[0],F.bottom))){
  let p=tip;
  while(!parent.has(p)){
   const [x,y]=xyz[p],moves=[];
   if(x!==7)moves.push(p+Math.sign(7-x));
   if(y!==7)moves.push(p+15*Math.sign(7-y));
   if(attempt%2)moves.reverse();
   const q=moves.find(h=>parent.has(h))??moves[0];parent.set(p,q);
   load[edge(p,q)]++;segments.push([p,q,-1]);p=q
  }
 }
 let peak=0,unique=0,added=0;
 for(const v of segments){const k=edge(v[0],v[1]);if(load[k]){peak=Math.max(peak,load[k]);unique++;if(!F.raw.has(k))added++;load[k]=0}}
 if(peak>cap)throw Error('capacity');
 return {pos,segments,bottoms,cap,attempt,wire:segments.length,unique,added,peak}
}
function compile(F,c,cap,tries=3){
 let best=null;
 for(let a=0;a<tries;a++){
  const q=embed(F,c,cap,a);
  if(q&&(!best||q.wire<best.wire||q.wire===best.wire&&q.unique<best.unique))best=q
 }
 return best
}
const api={fabric,embed,compile,signature};
if(node)module.exports=api;else root.Fabric=api
})(globalThis);

