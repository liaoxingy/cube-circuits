'use strict';
const C=require('./base/circuit'),S=require('./base/score'),F=require('./base/fabric'),D=require('./base/data'),V=require('./base/verify'),fs=require('node:fs');
const W=18,P=12,U=1<<P,H=1<<(W-1),K=10,M=1<<K;
const q=x=>Math.floor(x*U+.5), wrap=x=>(x+H&2*H-1)-H;
const sin=Array.from({length:M},(_,i)=>q(Math.sin(2*Math.PI*(i+.5)/M)));
function encode(c){
 const phase=new Set();
 for(const n of c.nodes)if(n.act==='iq'||n.act==='cos'){phase.add(n.outputs[0]);phase.add(n.input[1])}
 let over=false;
 const val=x=>{if(x===null)return x;const v=q(x);if(v>=H||v<-H)over=true;return v};
 const nodes=c.nodes.map(n=>{
  const s=phase.has(n.outputs[0])?2*Math.PI:1;
  return {...n,k:n.k===null?null:val(n.k/s),b:n.b===null?null:val(n.b/s)}
 });
 const bias=val(c.bias);return {nodes,bias,taps:c.taps,over}
}
function evalInt(c,x,y,check=false){
 const v=[x,y];let problem=false;
 for(let j=0;j<c.nodes.length;j++){
  const n=c.nodes[j],a=v[n.input[0]],b=v[n.input[1]];
  let t=n.kind==='sum'?a+n.s*b:Math.floor(((n.kind==='mul'?b:n.k)*a+U/2)/U)+(n.kind==='mac'?b:0);
  t+=n.b??0;
  if(check&&(t>=H||t<-H)&&n.act!=='iq'&&n.act!=='cos')problem=true;
  t=wrap(t);
  if(n.act==='iq'||n.act==='cos'){
   const i=(t&(U-1))>>>(P-K);
   v.push(sin[(i+M/4)&(M-1)]);if(n.act==='iq')v.push(sin[i]);
  }else v.push(n.act==='relu'?Math.max(0,t):t)
 }
 let s=c.bias;for(const i of c.taps)s+=v[i];
 if(check&&(problem||s>=H||s<-H))return NaN;
 return wrap(s)
}
function error(c,d){
 let e=0;
 for(let j=0;j<d.X.length;j++){
  const x=d.X[j],v=evalInt(c,q(x[0]),q(x[1]),true);
  e+=(v/U-d.y[j])**2
 }
 return Math.sqrt(e/d.X.length)
}
const bank=t=>require('./base/results/models-'+t+'.json');
function circuit(r){return encode(C.circuit(bank(r.trial)[r.key][r.name]))}
function grid(r,f=F.fabric(r.network)){
 const c0=C.circuit(bank(r.trial)[r.key][r.name]),layout=F.embed(f,c0,r.cap,r.attempt);
 if(!layout||layout.wire!==r.wire||layout.peak>2)throw Error('route mismatch');
 V.audit(f,c0,layout);
 return {f,layout,c:encode(c0)}
}
if(require.main===module){
 const records=[];let ov=0,n=0,qualified=0,maxDiff=0;
 fs.mkdirSync('results',{recursive:true});
 for(const z of require('./base/results/raw.json')){
  let d=D.sample(z.key,z.trial);
  for(const item of S.list(z,S.presets[2],2)){
   const {plans,train,val,test,...r}=item;n++;
   const c=circuit(r);
   const v=c.over?NaN:error(c,d.validation);
   if(!Number.isFinite(v))ov++;
   const t=v<=.10?error(c,d.test):null;
   const selected=v<=.10;
   if(selected){if(!Number.isFinite(t))throw Error('range failure on held-out sample');qualified++;maxDiff=Math.max(maxDiff,Math.abs(t-test))}
   records.push({...r,val64:val,test64:test,val:v,test:t,eligible:selected})
  }
 }
 fs.writeFileSync('results/candidates.json',JSON.stringify(records));
 console.log({n,ov,qualified,maxDiff})
}
module.exports={W,P,U,H,K,M,q,sin,evalInt,circuit,grid};
