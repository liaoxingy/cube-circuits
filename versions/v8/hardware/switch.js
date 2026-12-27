'use strict';
const {W,q,evalInt,wrap}=require('./fixed'),G=require('../source/base/routes');
// Generated inputs are independent of the validation and test labels.
function stimuli(trial,count=256){
 const r=G.rng(7302581+trial);
 return Array.from({length:count},()=>[q(2*r()-1),q(2*r()-1)])
}
function pack(x){
 if(x.length%32)throw Error('use whole blocks');
 return Array.from({length:x.length/32},(_,j)=>{
  const words=new Int32Array(2*W+1);
  for(let k=0;k<32;k++)words[2*W]|=((x[32*j+k][2]||0)&1)<<k;
  for(let k=0;k<32;k++)for(let b=0;b<2*W;b++)words[b]|=(x[32*j+k][+(b>=W)]>>(b%W)&1)<<k;
  return words
 })
}
function pop(x){x=x-((x>>>1)&0x55555555);x=(x&0x33333333)+((x>>>2)&0x33333333);return (((x+(x>>>4))&0xf0f0f0f)*0x01010101)>>>24}
function switches(graph,x,c){
 const {nodes,out}=graph,N=nodes.length,coef=new Uint16Array(N),bits=new Int32Array(N);bits[1]=-1;
 let block=0;const ys=[];
 for(const input of pack(x)){
  for(let i=2;i<N;i++){
   const n=nodes[i],a=n.a,b=n.b,t=n.t;let v;
   switch(t){
    case 2:case 9:case 10:v=~bits[a];break;
    case 3:v=~(bits[a]&bits[b]);break;
    case 4:v=bits[a]^bits[b]^bits[n.c];break;
    case 5:{const fa=nodes[a];const u=bits[fa.a],w=bits[fa.b];v=(u&w)|((u^w)&bits[fa.c]);break}
    case 6:v=input[a];break;
    case 7:v=b?-1:0;break;
    case 8:case 11:v=bits[a];break;
    default:throw Error('unknown gate')
   }
   coef[i]+=pop((v^(v<<1|bits[i]>>>31))&(block===0?-2:-1));bits[i]=v
  }
  for(let j=0;j<32;j++){
   let y=0;for(let k=0;k<out.length;k++)y|=(bits[out[k]]>>>j&1)<<k;
   y=y<<(32-out.length)>>(32-out.length);
   if(c){
    const [a,b]=x[block*32+j],z=evalInt(c,a,b);
    if(z!==y)throw Error('bit mismatch '+[a,b,z,y].join(','))
   }
   ys.push(y)
  }
  block++
 }
 return {coef,transitions:x.length-1,ys}
}
module.exports={stimuli,switches};
