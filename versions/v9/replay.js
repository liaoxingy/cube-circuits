'use strict';
const data=JSON.parse(document.getElementById('evidence').textContent),demo=data.demo;
const sum=v=>v.reduce((a,b)=>a+b,0),mean=v=>sum(v)/v.length;
const first=v=>v.indexOf(Math.max(...v)),clip=(x,a,b)=>Math.min(b,Math.max(a,x));
const diff=x=>x.slice(1).map((v,i)=>v-x[i]);
function dot(x,[w,b]){
 const y=b.slice();
 for(let i=0;i<x.length;i++)for(let j=0;j<y.length;j++)y[j]+=x[i]*w[i][j];
 return y
}
function expand(h,q){return h.concat(q.flatMap(v=>v.map((a,j)=>Math.max(0,h[j]-a))))}
function feature(z,id){
 const [k,a,b,l]=demo.bank[id],x=z[a],y=z[b];
 if(k==='lag')return mean(x.slice(0,20-l).map((t,i)=>Math.abs(t-y[i+l])));
 if(k==='product')return mean(x.map((t,i)=>t*y[i]));
 if(k==='max')return Math.max(...x);
 if(k==='min')return Math.min(...x);
 return mean(diff(diff(x)).map(Math.abs))
}
function runCase(m,input,threshold=.5){
 const flat=input.map((x,j)=>clip((x-m.s[0][j])/m.s[1][j],-6,6));
 const reshape=v=>Array.from({length:5},(_,i)=>v.slice(i*20,(i+1)*20));
 const orig=reshape(flat);
 const h=[...orig.map(mean),...orig.map(x=>mean(x.map(Math.abs))),...orig.map(x=>mean(diff(x).map(Math.abs)))];
 const H=expand(h,m.q),joint=m.k==='joint';let v=joint?null:dot(H,m.reg);
 let mult=360,links=0;const trail=[];
 const log=(name,ids=[],values=[],arm=null)=>{
  let margin=null;
  if(v){let top=v.slice().sort((x,y)=>y-x);margin=top[0]-top[1]}
  trail.push({name,ids,values,arm,margin,scores:v?.slice(),mult,links})
 };
 log('初始汇总');
 for(const [depth,layer] of m.layers.entries()){
  if(m.k==='early'&&trail.at(-1).margin>=threshold)break;
  let Z=orig;
  if(m.proto){
   const proto=dot(v.map(x=>clip(x,0,1)),[m.proto,Array(100).fill(0)]);
   Z=reshape(flat.map((x,i)=>.75*x+.25*proto[i]));mult+=600;
  }
  const arm=layer.length===2&&sum(v.slice(0,3))>=.5?1:0;
  const [idx,q,b]=layer[arm],raw=idx.map(j=>feature(Z,j)),F=expand(raw,q);
  for(const j of idx){links+=demo.units[j][0];mult+=demo.units[j][1]}
  mult+=96;
  if(joint){
   H.push(...F);if(depth===2)v=dot(H,m.joint)
  }else{
   const delta=dot(F,b);v=v.map((u,j)=>u+delta[j]);
  }
  log('第 '+(depth+1)+' 层',idx,raw,layer.length===2?arm:null)
 }
 return {label:first(v),mult,links,trail,z:orig}
}
