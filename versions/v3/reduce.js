/* 固定模型的读出压缩。只读取孔位方向与已训练权重，不再读取训练样本、目标函数或测试集。 */
(function(root){
'use strict';
const G=typeof module!=='undefined'&&module.exports?require('./routes.js'):root.Grid;
const M=typeof module!=='undefined'&&module.exports?require('./learn.js'):root.Fit;
const {vec,array,dot,sum}=G;
function exponents(d,k){
 const items=[];
 function search(prefix,n){if(prefix.length===d-1){items.push([...prefix,n]);return}
  for(let a=n;a>=0;a--)search([...prefix,a],n-a)}
 search([],k);return items;
}
function constants(d,K){
 const T=array(K+1,()=>vec(K+1));T[0][0]=1;T[1][1]=1;
 for(let n=2;n<=K;n++)for(let j=0;j<=n;j++)T[n][j]=2*(j?T[n-1][j-1]:0)-T[n-2][j];
 const fact=[1];for(let j=1;j<=K;j++)fact[j]=fact[j-1]*j;
 const lists=array(K+1,k=>exponents(d,k).map(e=>({e,m:fact[k]/e.reduce((s,x)=>s*fact[x],1)})));
 return {T,lists}
}
function dirColumn(v,list){return Float64Array.from(list,a=>a.e.reduce((z,k,i)=>z*v[i]**k,a.m))}
function polynomial(model){
 const {probes,k:K,m}=model.F,{T,lists}=constants(probes[0].dir.length,K);
 const H=lists.map(list=>vec(list.length));H[0][0]=model.coef[0];
 for(let j=0;j<m;j++){
  const w=probes[j].dir;
  for(let h=0;h<=K;h++){
   const v=dirColumn(w,lists[h]);let c=0;
   for(let n=Math.max(1,h);n<=K;n++)c+=T[n][h]*model.coef[1+j*K+n-1]/Math.sqrt(m);
   for(let a=0;a<v.length;a++)H[h][a]+=c*v[a]
  }
 }
 return H;
}
// 列主元消元。仅对最高次的齐次系数求解，次低项在下一轮一起处理。
function solve(cols,b){
 const n=b.length,m=cols.length;if(m<n)return null;
 const A=array(n,i=>Float64Array.from([...cols.map(c=>c[i]),b[i]])),order=array(m,j=>j);
 for(let j=0;j<n;j++){
  let best=0,a=-1,z=-1;
  for(let i=j;i<n;i++)for(let k=j;k<m;k++)if(Math.abs(A[i][k])>best){best=Math.abs(A[i][k]);a=i;z=k}
  if(best<1e-10)return null;
  [A[j],A[a]]=[A[a],A[j]];[order[j],order[z]]=[order[z],order[j]];
  for(const row of A)[row[j],row[z]]=[row[z],row[j]];
  for(let i=j+1;i<n;i++){const r=A[i][j]/A[j][j];for(let k=j;k<=m;k++)A[i][k]-=r*A[j][k]}
 }
 const weights=vec(n);
 for(let i=n-1;i>=0;i--){let v=A[i][m];for(let j=i+1;j<n;j++)v-=weights[j]*A[i][j];weights[i]=v/A[i][i]}
 return {order:order.slice(0,n),weights};
}
function simplify(model){
 const {k:K,m,probes,p}=model.F,d=probes[0].dir.length,cap=M.terms(d,K);
 const unchanged=reason=>({model,before:p,after:p,active:m,capacity:cap,reason,diff:0,retained:array(m,i=>i)});
 if(d===1||K>10)return unchanged(d===1?'single':'order');
 const original=polynomial(model),rem=original.map(v=>v.slice()),{T,lists}=constants(d,K);
 const nominated=array(m,i=>i),final=array(m,()=>vec(K));let eligible=nominated,retained=nominated;
 for(let n=K;n>=1;n--){
  const cols=eligible.map(j=>dirColumn(probes[j].dir,lists[n])),sol=solve(cols,rem[n]);if(!sol)return unchanged('rank');
  const ids=sol.order.map(i=>eligible[i]);
  if(n===K){eligible=ids.slice();retained=ids.slice()}
  for(let j=0;j<ids.length;j++){
   const id=ids[j],val=sol.weights[j]/T[n][n];final[id][n-1]=val;
   for(let h=n-2;h>=0;h-=2){
    const col=dirColumn(probes[id].dir,lists[h]);
    for(let k=0;k<col.length;k++)rem[h][k]-=col[k]*val*T[n][h]
   }
  }
 }
 const F=M.features(retained.map(i=>probes[i]),K),coef=vec(F.p);coef[0]=rem[0][0];
 const nonzero=[];
 for(let i=0;i<F.m;i++)for(let j=0;j<K;j++){
  const a=final[retained[i]][j]*Math.sqrt(F.m);coef[i*K+1+j]=a;
  if(a!==0)nonzero.push([i,j+1,a]);
 }
 const parts=row=>{
  const s=vec(F.m);
  for(const [i,h,a] of nonzero)s[i]+=row[i*K+h]*a;
  return Array.from(s)
 };
 const newModel={F,coef,predict:x=>sum(parts(F.calc(x)))+coef[0],parts,degree:K};
 const updated=polynomial(newModel);let diff=0;
 for(let n=0;n<=K;n++)for(let j=0;j<original[n].length;j++)diff+=Math.abs(updated[n][j]-original[n][j]);
 if(!Number.isFinite(diff)||diff>1e-8||Math.max(...coef.map(Math.abs))>1e6)return unchanged('numeric');
 return {model:newModel,before:p,after:nonzero.length+1,active:F.m,retained,capacity:cap,diff,reason:'ok',nonzero}
}
const api={polynomial,simplify};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Reduce=api;
})(globalThis);

