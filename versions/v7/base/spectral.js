/* V4 | Scattered sample frequency search. Input = X and y only.
   Grid contains multiples of pi/4. Continuous refinement does not use task names. */
(function(root){
'use strict';
const {array,vec,dot,sum}=typeof module==='object'?require('./routes'):root.Grid;
const bandwidth=18,step=Math.PI/4;
const bins=[];
for(let j=0;j*step<=bandwidth;j++)for(let k=-22;k<=22;k++){
 const a=step*j,b=step*k,r=Math.hypot(a,b);
 if((j===0&&k<=0)||r>bandwidth||r<1.25)continue;
 bins.push([a,b])
}
function solve(H,b,eps=1e-12){
 const n=b.length,A=H.map((r,i)=>Float64Array.from([...r,b[i]]));
 for(let i=0;i<n;i++){
  let a=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[a][i]))a=j;
  if(Math.abs(A[a][i])<eps)return null;[A[a],A[i]]=[A[i],A[a]];
  for(let j=i+1;j<n;j++){
   const z=A[j][i]/A[i][i];for(let k=i;k<=n;k++)A[j][k]-=z*A[i][k]
  }
 }
 const ans=vec(n);
 for(let i=n-1;i>=0;i--){let z=A[i][n];for(let j=i+1;j<n;j++)z-=ans[j]*A[i][j];ans[i]=z/A[i][i]}
 return ans;
}
function normal(rows,y,w,ridge=0,scale=false){
 const m=rows[0].length,H=array(m,()=>vec(m)),b=vec(m);
 for(let i=0;i<rows.length;i++){
  const v=rows[i],weight=w?w[i]:1;
  for(let j=0;j<m;j++){const h=v[j]*weight;b[j]+=h*y[i];for(let k=0;k<=j;k++)H[j][k]+=v[k]*h}
 }
 for(let j=0;j<m;j++){H[j][j]+=ridge*(scale?H[j][j]+1e-7:1);for(let k=0;k<j;k++)H[k][j]=H[j][k]}
 return solve(H,b);
}
function phase(x,f){return x[0]*f[0]+x[1]*f[1]}
function basis(x,W){
 const v=[1];for(const f of W){const u=phase(x,f);v.push(Math.cos(u),Math.sin(u))}return v
}
function prepare(X){
 const n=X.length;
 return bins.map(f=>{
  const a=vec(n),b=vec(n);
  for(let i=0;i<n;i++){const p=phase(X[i],f);a[i]=Math.cos(p);b[i]=Math.sin(p)}
  return {f,a,b}
 })
}
function separation(f,g){return Math.min(Math.hypot(f[0]-g[0],f[1]-g[1]),Math.hypot(f[0]+g[0],f[1]+g[1]))}
// Fit cosine and sine for an irregular set after removing the weighted DC component.
// The squared projection corrects uneven norms and cosine/sine cross-correlation.
function scan(tab,r,w){
 const sw=sum(w),ym=dot(r,w)/sw,err=r.map((q,i)=>(q-ym)*w[i]),total=dot(err,r);
 const strength=vec(tab.length);
 for(let j=0;j<tab.length;j++){
  const {a,b}=tab[j];let ca=0,cb=0,aa=0,ab=0,bb=0,ar=0,br=0;
  for(let i=0;i<w.length;i++){
   const u=a[i],v=b[i],h=w[i];ca+=u*h;cb+=v*h;aa+=u*u*h;ab+=u*v*h;bb+=v*v*h;ar+=err[i]*u;br+=err[i]*v;
  }
  aa-=ca*ca/sw;bb-=cb*cb/sw;ab-=ca*cb/sw;
  const det=aa*bb-ab*ab;
  strength[j]=det>1e-13&&total>1e-18?Math.max(0,(bb*ar*ar-2*ab*ar*br+aa*br*br)/(det*total)):0
 }
 return strength
}
function peaks(strength,prior,limit){
 const order=array(bins.length,i=>i).sort((a,b)=>strength[b]-strength[a]),out=[];
 for(const idx of order){
  const f=bins[idx];
  if(strength[idx]<1e-10)break;
  if([...prior,...out].every(g=>separation(f,g)>1.9))out.push(f);
  if(out.length>=limit)break
 }
 return out
}
function linearFit(ds,W,w){
 const rows=ds.X.map(x=>basis(x,W)),coef=normal(rows,ds.y,w,1e-11);
 if(!coef)return {loss:Infinity};
 const residual=ds.y.map((v,i)=>v-dot(rows[i],coef));
 let loss=0;for(let i=0;i<w.length;i++)loss+=w[i]*residual[i]**2;
 return {W,coef,residual,loss,rows}
}
function refine(ds,W,w,limit=bandwidth){
 let cur=linearFit(ds,W,w),lambda=.001;
 for(let j=0;j<32&&cur.loss>1e-22&&Number.isFinite(cur.loss);j++){
  const rows=cur.rows.map((row,i)=>{
   const r=row.slice();
   for(let h=0;h<cur.W.length;h++){
    const k=1+h*2,v=cur.coef[k+1]*row[k]-cur.coef[k]*row[k+1];
    r.push(v*ds.X[i][0],v*ds.X[i][1])
   }
   return r
  });
  const delta=normal(rows,cur.residual,w,lambda,true);
  if(!delta)break;
  const n=cur.coef.length;
  const next=cur.W.map((f,i)=>{
   let a=f[0]+delta[n+2*i],b=f[1]+delta[n+2*i+1];
   const l=Math.hypot(a,b),k=Math.min(1,limit/Math.max(1e-9,l));a*=k;b*=k;
   return a<0?[-a,-b]:[a,b]
  });
  if(next.some(f=>Math.hypot(...f)<.75)||next.length>1&&separation(next[0],next[1])<.75){lambda*=10;continue}
  const trial=linearFit(ds,next,w);
  if(trial.loss<cur.loss){
   const prior=cur.loss;cur=trial;lambda=Math.max(lambda*.3,1e-10);
   if(prior-cur.loss<1e-14*Math.max(prior,1e-15))break;
  }else{lambda*=8;if(lambda>1e8)break}
 }
 return cur
}
function estimate(ds,{sigma=0,table=null,beam=5}={}){
 if(ds.X.length<12||ds.y.length!==ds.X.length)throw Error('至少 12 个带标签的二维样本');
 const w=Float64Array.from(ds.X,x=>Math.exp(-sigma*(x[0]+x[1]+2))),tab=table||prepare(ds.X);
 const first=scan(tab,ds.y,w),starts=peaks(first,[],beam);
 let best=linearFit(ds,[],w),coarse=best,init=best.loss;
 for(const f of starts){
  const one=refine(ds,[f],w);
  if(one.loss<best.loss){best=one;coarse=linearFit(ds,[f],w)}
  if(one.loss<1e-18||!Number.isFinite(one.loss))continue;
  const other=peaks(scan(tab,one.residual,w),one.W,3);
  for(const h of other){
   const two=refine(ds,[one.W[0],h],w);
   if(two.loss<best.loss-1e-18*Math.max(init,1)){best=two;coarse=linearFit(ds,[f,h],w)}
  }
  if(best.loss<1e-19)break
 }
 const W=best.W.map(f=>f.slice()),coef=Array.from(best.coef);
 const predict=x=>dot(basis(x,W),coef);
 return {W,coef,first,sigma,loss:best.loss/sum(w),predict,coarse:{W:coarse.W,coef:Array.from(coarse.coef),predict:x=>dot(basis(x,coarse.W),coarse.coef)}}
}
const api={solve,normal,phase,basis,prepare,scan,estimate,bandwidth,bins,step,separation,refine};
if(typeof module==='object')module.exports=api;else root.Spectral=api;
})(globalThis);
