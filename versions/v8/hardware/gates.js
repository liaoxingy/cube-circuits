'use strict';
// Structural mapping to a small SKY130 HD basis. Every reference to a bit is a net ID.
// 0,1 tie levels. 2 INV,3 NAND,4/5 the two outputs of a single full adder,
// 6 input DFF,7 stored parameter DFF,8 result DFF,9 long wire driver,10 local driver.
const {W,P,U,M,K,H,sin}=require('./fixed');
const labels=['io','weights','coefficient','mix','add','trig','relu','reduce','route','fanout','stage'];
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
function graph(){
 const nodes=[{t:0},{t:1}];let g=0,wi=0;
 const add=(t,a=0,b=0,c=0)=>nodes.push({t,a,b,c,g})-1;
 const inv=a=>a<2?1-a:add(2,a);
 const nand=(a,b)=>a===0||b===0?1:a===1?inv(b):b===1||a===b?inv(a):add(3,a,b);
 const and=(a,b)=>a===b?a:a===0||b===0?0:a===1?b:b===1?a:inv(nand(a,b));
 function xor(a,b){
  if(a===b)return 0;if(a<2)return a?inv(b):b;if(b<2)return b?inv(a):a;
  const u=nand(a,b);return nand(nand(a,u),nand(b,u))
 }
 function fa(a,b,c){
  if(a===b)return [c,a];if(a===c)return [b,a];if(b===c)return [a,b];
  if(a<2&&b<2)return [inv(c),c];if(a<2&&c<2)return [inv(b),b];if(b<2&&c<2)return [inv(a),a];
  const s=add(4,a,b,c);return [s,add(5,a,b,c)]
 }
 function plus(a,b,sub=false){
  let cy=sub?1:0;const out=[];
  for(let i=0;i<a.length;i++){const [s,c]=fa(a[i],sub?inv(b[i]):b[i],cy);out.push(s);cy=c}
  return out
 }
 function param(x,store){
  const prior=g;if(store)g=1;
  const bits=seq(W,i=>store?add(7,wi++,x>>i&1):x>>i&1);g=prior;return bits
 }
 // Signed product modulo 2^(W+P). Negative partial bits are complemented plus
 // a column correction. Compress triples before the final ripple adder.
 function product(a,b,weight){
  const n=W+P,cols=seq(n,()=>[]);let offset=U/2;
  for(let j=0;j<W;j++){
   if(b===null&&!(Math.abs(weight)>>j&1))continue;
   for(let i=0;i<W&&i+j<n;i++){
    const k=i+j,neg=(i===W-1)!==(b===null?weight<0:j===W-1);
    let bit=b===null?a[i]:and(a[i],b[j]);
    if(neg){bit=inv(bit);offset-=2**k}
    if(bit===1)offset+=2**k;else if(bit)cols[k].push(bit)
   }
  }
  for(let j=0;j<n;j++)if(offset>>j&1)cols[j].push(1);
  let raw=cols;
  while(raw.some(c=>c.length>2)){
   const next=seq(n,()=>[]);
   for(let i=0;i<n;i++){
    const r=raw[i];let k=0;
    for(;k+2<r.length;k+=3){
     const [s,cy]=fa(r[k],r[k+1],r[k+2]);if(s)next[i].push(s);if(cy&&i+1<n)next[i+1].push(cy)
    }
    for(;k<r.length;k++)next[i].push(r[k])
   }
   raw=next
  }
  return plus(raw.map(c=>c[0]||0),raw.map(c=>c[1]||0)).slice(P)
 }
 function lookup(a,iq){
  // One quarter of a midpoint-sampled sine, using reduced Shannon trees.
  // Fold both output quadrants and share common subexpressions.
  const lo=a.slice(P-K,P-2),hi=a[P-1],flip=a[P-2];
  const address=lo.map(x=>xor(x,flip)),other=address.map(inv),negcos=xor(hi,flip);
  const memo=new Map();
  function magnitude(addr){
   const reverse=addr.map(inv);
   function tree(j,base,bit){
    if(j<0)return sin[base]>>bit&1;
    const l=tree(j-1,base,bit),r=tree(j-1,base+(1<<j),bit);
    if(l===r)return l;if(!l&&r===1)return addr[j];if(l===1&&!r)return reverse[j];
    const id=addr[j]+','+l+','+r;
    if(memo.has(id))return memo.get(id);
    const out=nand(nand(reverse[j],l),nand(addr[j],r));memo.set(id,out);return out
   }
   return seq(W,i=>i>P?0:tree(K-3,0,i))
  }
  function sign(a,s){
   let cy=s;
   return a.map(x=>{const r=fa(xor(x,s),0,cy);cy=r[1];return r[0]})
  }
  const cos=sign(magnitude(other),negcos);
  return iq?[cos,sign(magnitude(address),hi)]:[cos]
 }
 function operation(n,x,y,store){
  let z;
  if(n.kind==='sum'){g=4;z=plus(x,y,n.s<0)}
  else if(n.kind==='mul'){g=3;z=product(x,y)}
  else{
   g=2;z=product(x,store?param(n.k,true):null,n.k);
   g=4;if(n.kind==='mac')z=plus(z,y)
  }
  if(n.b!==null){g=4;z=plus(z,param(n.b,store))}
  if(n.act==='relu'){g=6;const pos=inv(z[W-1]);z=z.map((x,i)=>i===W-1?0:and(x,pos))}
  if(n.act==='cos'||n.act==='iq'){g=5;return lookup(z,n.act==='iq')}
  return [z]
 }
 function cable(bits){
  g=8;const seen=new Map();
  return bits.map(x=>{
   if(x<2)return x;
   if(!seen.has(x))seen.set(x,add(9,inv(x)));
   return seen.get(x)
  })
 }
 function make({f,layout,c},store,pipeline=false){
  const trees=[],spots=[],merges=[],buckets=new Map();
  for(const [a,b,id] of layout.segments)if(id>=0)(trees[id]??=[]).push([a,b]);else merges.push([a,b]);
  function send(id,p,bits){
   const map=spots[id]=new Map([[p,bits]]);
   for(const [u,v] of trees[id]||[])map.set(v,cable(map.get(u)))
  }
  for(let i=0;i<2;i++){g=0;send(i,f.inputs[i],seq(W,j=>add(6,i*W+j)))}
  for(let j=0;j<c.nodes.length;j++){
   const n=c.nodes[j],p=layout.pos[j],v=n.input.map(id=>spots[id].get(p));
   const out=operation(n,v[0],v[1],store);
   n.outputs.forEach((id,h)=>{
    let bits=out[h];
    if(pipeline&&n.act){g=10;bits=bits.map(x=>x<2?x:add(11,x))}
    send(id,p,bits)
   })
  }
  function stage(p,bits){if(!buckets.has(p))buckets.set(p,[]);buckets.get(p).push(bits)}
  function reduce(p){
   g=7;let batch=buckets.get(p);
   while(batch.length>1){
    const next=[];for(let j=0;j<batch.length;j+=2)next.push(j+1<batch.length?plus(batch[j],batch[j+1]):batch[j]);
    batch=next
   }
   return batch[0]
  }
  for(const [at,id] of layout.bottoms)stage(at,spots[id].get(at));
  merges.sort((a,b)=>f.dist(b[0],f.bottom)-f.dist(a[0],f.bottom));
  for(const [u,v] of merges)stage(v,cable(reduce(u)));
  g=7;const z=plus(reduce(f.bottom),param(c.bias,store));g=0;
  const out=z.map(x=>add(8,x));
  return finalize(nodes,out,wi)
 }
 return {make,product,param,plus,lookup,nodes,add,and,inv,xor,fa,nand}
}
function arity(t){return t===4?3:t===3?2:t===2||t>=8?1:0}
function finalize(raw,out,nwt){
 const fan=new Int32Array(raw.length);
 for(const x of out)fan[x]++;
 for(let i=raw.length-1;i>1;i--){
  const r=raw[i];if(r.t===5)continue;
  if(!fan[i]&&!(r.t===4&&fan[i+1]))continue;
  const n=arity(r.t);if(n)fan[r.a]++;if(n>1)fan[r.b]++;if(n>2)fan[r.c]++
 }
 const seqs=[raw[0],raw[1]],idx=new Int32Array(raw.length);idx[1]=1;
 const leaves=new Map();
 function branch(root,num,arr){
  if(num<=8){for(let j=0;j<num;j++)arr.push(root);return}
  const width=Math.min(8,Math.ceil(num/8)),step=Math.ceil(num/width);
  for(let j=0;j<num;j+=step){
   const x=seqs.push({t:2,a:root,b:0,c:0,g:9})-1;
   const y=seqs.push({t:10,a:x,b:0,c:0,g:9})-1;
   branch(y,Math.min(step,num-j),arr)
  }
 }
 function use(i){return i>1&&fan[i]>8?leaves.get(i).pop():idx[i]}
 function split(i){if(fan[i]>8){const arr=[];branch(idx[i],fan[i],arr);leaves.set(i,arr)}}
 for(let i=2;i<raw.length;i++){
  const {t,a,b,c,g}=raw[i];if(!fan[i]&&!(t===4&&fan[i+1]))continue;
  const n=arity(t);
  idx[i]=seqs.push({t,a:n?use(a):a,b:n>1?use(b):b,c:n>2?use(c):c,g})-1;
  if(t===4){idx[i+1]=seqs.push({t:5,a:idx[i],b:0,c:0,g})-1;split(i);split(++i)}
  else split(i)
 }
 return {nodes:seqs,out:out.map(i=>idx[i]),nwt}
}
module.exports={graph,labels,arity,finalize};
