'use strict';
// Event times in ps. Per-cell inertial model, loaded nominal delay, one pulse train per net.
// Simultaneous pin changes are coalesced. Opposing changes within one cell delay cancel.
const {W}=require('./fixed');
const {base}=require('./ppa');
const END=2147483647,period=base.period*1000;
let scratch=new Int32Array(800000);
function trace(net,delay,x,expected){
 const {nodes,out}=net,N=nodes.length;
 const initial=new Uint8Array(N),at=new Int32Array(N),coef=new Uint32Array(N);
 initial[1]=1;
 let buf=scratch,top=1;buf[0]=END;
 let total=0,maxTime=0,midTime=0;
 for(let j=2;j<N;j++){
  if(top+5000>=buf.length){let tmp=new Int32Array(Math.ceil(buf.length*1.6));tmp.set(buf);buf=tmp}
  const n=nodes[j],t=n.t,h=t===5?nodes[n.a]:n;
  const start=at[j]=top,dt=delay[j],a=h.a,b=h.b,c=h.c;
  if(t===7){initial[j]=b}
  else if(t===6||t===8||t===11){
   let prev=initial[j]=t===6?x[0][+(a>=W)]>>(a%W)&1:initial[a];
   if(t===6){
    for(let r=1;r<x.length;r++){
     const v=x[r][+(a>=W)]>>(a%W)&1;
     if(prev!==v)buf[top++]=r*period+dt;
     prev=v
    }
   }else{
    const k=t===8?out.indexOf(j):-1;
    let u=at[a];
    if(t===8&&prev!==(expected[0]>>k&1))throw Error('wrong reset');
    for(let r=1;r<x.length;r++){
     let v=prev;
     while(buf[u]<(r+1)*period){
      v^=1;if(t===8)maxTime=Math.max(maxTime,buf[u]-r*period);
      else midTime=Math.max(midTime,buf[u]-r*period);
      u++
     }
     if(t===8&&v!==(expected[r]>>k&1))throw Error('waveform mismatch '+[j,k,r,v,expected[r]]);
     if(prev!==v)buf[top++]=r*period+dt;prev=v;
    }
   }
  }else if(t===2||t===9||t===10){
   initial[j]=1-initial[a];
   for(let u=at[a];buf[u]!==END;u++){
    const when=buf[u];
    if(top>start&&buf[top-1]>when)top--;
    else buf[top++]=when+dt
   }
  }else{
   let u=at[a],v=at[b],w=at[c],av=initial[a],bv=initial[b],cv=initial[c];
   let prev=initial[j]=t===3?1-(av&bv):t===4?av^bv^cv:(av&bv)|((av^bv)&cv);
   for(;;){
    const when=Math.min(buf[u],buf[v],buf[w]);if(when===END)break;
    if(buf[u]===when){av^=1;u++}if(buf[v]===when){bv^=1;v++}if(buf[w]===when){cv^=1;w++}
    const z=t===3?1-(av&bv):t===4?av^bv^cv:(av&bv)|((av^bv)&cv);
    if(z!==prev){
     if(top>start&&buf[top-1]>when)top--;else buf[top++]=when+dt;
     prev=z
    }
   }
  }
  if(top>=buf.length)throw Error('event memory limit');
  coef[j]=top-start;total+=top-start;buf[top++]=END
 }
 scratch=buf;return {coef,transitions:x.length-1,total,maxTime:maxTime/1000,midTime:midTime/1000}
}
function inertial(net,delay,x,expected){
 let data=null;
 for(let i=0;i<x.length-1;i+=8){
  const block=trace(net,delay,x.slice(i,i+9),expected.slice(i,i+9));
  if(!data)data=block;else{
   for(let j=2;j<data.coef.length;j++)data.coef[j]+=block.coef[j];
   data.transitions+=block.transitions;data.total+=block.total;data.maxTime=Math.max(data.maxTime,block.maxTime);data.midTime=Math.max(data.midTime,block.midTime)
  }
 }
 return data
}
module.exports={inertial};
