/* Cube Lab 2.0 | 纯 JavaScript，浏览器和 Node 共用。坐标 z 向下。 */
(function(root) {
'use strict';
const N=9, SIDE=8, D=[[1,0],[0,1],[-1,0],[0,-1]];
const ports=Array.from({length:N},(_,i)=>[1+3*(i%3),1+3*Math.floor(i/3)]);
const vec=(n=N)=>new Float64Array(n);
const arr=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const sum=a=>a.reduce((s,x)=>s+x,0);
function dot(a,b){let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s}
function rng(seed){
 let s=seed|0;
 return function(){s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}
}
const defaults={seed:892,wall:'wrap',kernel:'power',p:1,q:0.72,prob:.42,wind:0,focus:4};
function pathFor(cfg,id,version=0){
 const r=rng(cfg.seed^Math.imul(id+1,0x9e3779b1)^Math.imul(version,0x85ebca6b));
 const port=id>>2,dir=id%4,[x0,y0]=ports[port],points=[[x0,y0,0]],wraps=[];
 let x=x0+D[dir][0],y=y0+D[dir][1],walls=0;
 points.push([x,y,0]);
 for(let z=1;z<SIDE;z++){
  points.push([x,y,z]);let prev=-1;
  for(let step=0;step<2&&r()<cfg.prob;step++){
   let d=0,weight=0,wind=port===cfg.focus?cfg.wind:0;
   for(let k=0;k<4;k++)if(k!==prev)weight+=Math.exp(D[k][0]*wind);
   let f=r()*weight;
   for(let k=0;k<4;k++)if(k!==prev){d=k;f-=Math.exp(D[k][0]*wind);if(f<=0)break}
   let dx=x+D[d][0],dy=y+D[d][1];
   if(dx<0||dy<0||dx>SIDE||dy>SIDE){
    walls++;
    if(cfg.wall==='down')break;
    if(cfg.wall==='wrap'){dx=(dx+9)%9;dy=(dy+9)%9;wraps.push(points.length)}
    else {
     // 顺时针转 90°，跳过会越界或立即折返的方向。
     for(let k=0;k<4;k++){d=(d+1)%4;dx=x+D[d][0];dy=y+D[d][1];
      if(d!==prev&&dx>=0&&dy>=0&&dx<=SIDE&&dy<=SIDE)break}
    }
   }
   x=dx;y=dy;prev=(d+2)%4;points.push([x,y,z]);
  }
 }
 points.push([x,y,SIDE]);
 return {id,port,dir,points,wraps,walls,extra:Math.abs(x-4)+Math.abs(y-4),version};
}
function distance(cfg,p,port){
 let dx=Math.abs(p[0]-ports[port][0]),dy=Math.abs(p[1]-ports[port][1]);
 if(cfg.wall==='wrap'){dx=Math.min(dx,9-dx);dy=Math.min(dy,9-dy)}
 return Math.sqrt(dx*dx+dy*dy+p[2]*p[2]);
}
function kernel(c,d){return c.kernel==='exp'?Math.pow(c.q,d-1):Math.pow(d,-c.p)}
function assemble(cfg,paths,order){
 const nodes=[],events=[],ends=[],occupied=[],contacts=vec(),sent=vec(),sites=new Set();
 let steps=0,extra=0,walls=0;
 for(const id of order){
  const path=paths[id],a=path.points,port=path.port;
  let prev=-1;steps+=a.length-1;extra+=path.extra;walls+=path.walls;
  for(let j=2;j<a.length-1;j++){
   const p=a[j],key=p[0]+9*p[1]+81*p[2],index=nodes.length;
   const node={index,port,id,point:p,prev,start:events.length,stop:0};nodes.push(node);
   const existing=occupied[key]||(occupied[key]=[]);
   for(const from of existing){
    const donor=nodes[from];if(donor.port===port)continue;
    const d=distance(cfg,p,donor.port);
    events.push({from,to:index,k:kernel(cfg,d),d,src:donor.port,dst:port,point:p});
    contacts[port]++;contacts[donor.port]++;sent[donor.port]++;sites.add(key);
   }
   node.stop=events.length;existing.push(index);prev=index;
  }
  ends[id]=prev;
 }
 return {cfg,paths,order,nodes,events,ends,contacts,sent,steps,extra,walls,sites:sites.size};
}
function build(options={}){
 const cfg={...defaults,...options},r=rng(cfg.seed^0x5bf03635),order=arr(36,i=>i);
 for(let i=order.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 const paths=arr(36,i=>pathFor(cfg,i,cfg.versions?.[i]||0));
 return assemble(cfg,paths,order);
}
function rewire(t,id){
 const versions=Array.from(t.cfg.versions||Array(36).fill(0)),paths=t.paths.slice();
 const cfg={...t.cfg,versions};versions[id]++;paths[id]=pathFor(cfg,id,versions[id]);
 return assemble(cfg,paths,t.order);
}
// 每个节点存 9 个单位输入的响应。先铺设的支线只向后铺设的支线注入，供体保持不变。
function forward(t,gains=null){
 const v=vec(t.nodes.length*N),w=vec(),rows=arr(9,()=>vec()),ends=[];
 for(let j=0;j<t.nodes.length;j++){
  const a=t.nodes[j],b=j*N;
  if(a.prev<0)v[b+a.port]=.25;
  else for(let k=0;k<N;k++)v[b+k]=v[b-N+k];
  for(let i=a.start;i<a.stop;i++){
   const e=t.events[i],u=e.from*N,h=e.k*(gains?gains[i]:1);
   for(let k=0;k<N;k++)v[b+k]+=v[u+k]*h;
  }
 }
 for(let j=0;j<36;j++){
  const pos=t.ends[j]*N,val=v.subarray(pos,pos+N);ends.push(val);
  for(let k=0;k<N;k++){w[k]+=val[k];rows[j>>2][k]+=val[k]}
 }
 return {v,w,rows,ends};
}
function reverse(t,gains){
 const a=vec(t.nodes.length);
 for(const end of t.ends)a[end]++;
 for(let j=t.nodes.length-1;j>=0;j--){
  const n=t.nodes[j];if(n.prev>=0)a[n.prev]+=a[j];
  for(let i=n.start;i<n.stop;i++){const e=t.events[i];a[e.from]+=a[j]*e.k*gains[i]}
 }
 return a;
}
const rules={
 positive:{label:'正权加法',formula:'3x₁ + 2x₂ + x₃ + … + x₉',fn:x=>sum(x)+2*x[0]+x[1]},
 signed:{label:'带减法的加权和',formula:'2x₁ − x₂ + 0.5x₅',fn:x=>2*x[0]-x[1]+.5*x[4]},
 product:{label:'两数相乘',formula:'x₁ × x₂',fn:x=>x[0]*x[1]},
 mix:{label:'加法与乘法',formula:'x₁x₂ + x₃ − 0.5x₅',fn:x=>x[0]*x[1]+x[2]-.5*x[4]},
 two:{label:'两组独立乘积',formula:'x₁x₂ + x₃x₄',fn:x=>x[0]*x[1]+x[2]*x[3]}
};
function examples(rule='product',mode='mix',dataSeed=20261227){
 const f=typeof rule==='function'?rule:rules[rule].fn;
 const r=rng(dataSeed),q=rng(dataSeed^0xb73fcda1);
 let X=[];
 if(mode==='rows')X=arr(3,i=>arr(9,j=>+(Math.floor(j/3)===i)));
 else if(mode==='unit')X=arr(9,i=>arr(9,j=>+(i===j)));
 else if(mode==='mixed9')X=arr(9,()=>arr(9,()=>r()*2-1));
 else for(let i=0;i<32;i++){const x=arr(9,()=>r()*2-1);X.push(x,x.map(v=>-v))}
 const T=arr(256,()=>arr(9,()=>q()*2-1));
 return {train:{X,y:X.map(f)},test:{X:T,y:T.map(f)},f,dataSeed,mode};
}
function mse(data,predict){
 let s=0;for(let i=0;i<data.X.length;i++){const e=predict(data.X[i])-data.y[i];s+=e*e}return s/data.X.length
}
function score(m,d){return {train:Math.sqrt(mse(d.train,m.predict)),test:Math.sqrt(mse(d.test,m.predict))}}
function linear(w,info={}){return {w,predict:x=>dot(x,w),...info}}
function raw(t){return linear(forward(t).w,{t})}
function fullSearch(t,train,budget=64){
 let best=null,loss=Infinity,bestIndex=0;const history=[];
 for(let i=0;i<budget;i++){
  const candidate=raw(i?build({...t.cfg,seed:t.cfg.seed+i}):t);
  const l=mse(train,candidate.predict);
  if(l<loss){best=candidate;bestIndex=i;loss=l}history.push(Math.sqrt(loss))
 }
 return {...best,history,bestIndex};
}
// 在固定路径上，只改动一个交点的一次单向注入。对单个增益，输出是仿射函数。
// 反向累积该交点到总输出的系数，再用训练残差求一维最小二乘最优步长。
function local(t,train,budget=64,signed=true){
 const gains=vec(t.events.length).fill(1),G=vec(81),history=[],moves=[],n=train.X.length;
 for(const x of train.X)for(let i=0;i<N;i++)for(let j=0;j<N;j++)G[i*N+j]+=x[i]*x[j]/n;
 let f=forward(t,gains);
 for(let step=0;step<=budget;step++){
  const r=vec();let loss=0;
  for(let i=0;i<n;i++){
   const x=train.X[i],e=train.y[i]-dot(f.w,x);loss+=e*e/n;
   for(let j=0;j<N;j++)r[j]+=e*x[j]/n;
  }
  history.push(Math.sqrt(loss));
  if(step===budget||loss<1e-24)break;
  const a=reverse(t,gains);
  let best=0,idx=-1,delta=0;
  for(let j=0;j<t.events.length;j++){
   const e=t.events[j],off=e.from*9,c=e.k*a[e.to];
   if(Math.abs(c)<1e-14)continue;
   let num=0,den=0;
   for(let i=0;i<N;i++){
    const h=f.v[off+i];if(h===0)continue;
    num+=r[i]*h;let g=0;for(let k=0;k<N;k++)g+=G[i*N+k]*f.v[off+k];den+=g*h;
   }
   num*=c;den*=c*c;if(den<1e-22)continue;
   const z=Math.max((signed?-8:0)-gains[j],Math.min(8-gains[j],num/den));
   const drop=z*(2*num-z*den);
   if(drop>best){best=drop;idx=j;delta=z}
  }
  if(idx<0||best<1e-28)break;
  gains[idx]+=delta;moves.push({idx,delta});f=forward(t,gains);
 }
 return linear(f.w,{gains,moves,history,t});
}
// 训练阶段，输出误差调制输入增益，w_i 是实测的单位孔响应。预测时冻结增益。
function errorFeedback(t,train,epochs=24,rate=.65){
 const w0=forward(t).w,g=vec().fill(1),history=[],n=train.X.length;
 for(let ep=0;ep<=epochs;ep++){
  const w=w0.map((v,i)=>v*g[i]);
  history.push(Math.sqrt(mse(train,x=>dot(w,x))));
  if(ep===epochs||history[ep]<1e-13)break;
  for(let i=0;i<n;i++){
   const x=train.X[i];let y=0;for(let j=0;j<N;j++)y+=w0[j]*g[j]*x[j];
   const u=rate*(train.y[i]-y)/(dot(x,x)+1e-12);
   for(let j=0;j<N;j++)g[j]+=u*x[j]/w0[j];
  }
 }
 return linear(w0.map((v,i)=>v*g[i]),{g,history,t});
}
// 按列正交化，两遍修正。先保留一次项，线性相关或过小的列置零。
function ls(X,y){
 const m=X.length,n=X[0].length,cols=[],idx=[],R=arr(n,()=>vec(n)),c=vec(n),result=vec(n);
 for(let j=0;j<n;j++){
  const v=Float64Array.from(X,row=>row[j]),src=Math.sqrt(dot(v,v));
  if(src<1e-13)continue;
  for(let pass=0;pass<2;pass++)for(let k=0;k<cols.length;k++){
   const q=cols[k],z=dot(q,v);R[k][j]+=z;
   for(let i=0;i<m;i++)v[i]-=q[i]*z;
  }
  const length=Math.sqrt(dot(v,v));if(length<src*1e-10)continue;
  const pos=cols.length;R[pos][j]=length;
  for(let i=0;i<m;i++)v[i]/=length;
  c[pos]=dot(v,y);cols.push(v);idx.push(j);if(cols.length===m)break;
 }
 for(let k=idx.length-1;k>=0;k--){
  let z=c[k];for(let j=k+1;j<idx.length;j++)z-=R[k][idx[j]]*result[idx[j]];
  result[idx[k]]=z/R[k][idx[k]];
 }
 return {coef:result,rank:idx.length};
}
function split(t,train){
 const F=forward(t).rows;
 const fit=ls(train.X.map(x=>F.map(row=>dot(row,x))),train.y);
 const w=vec();for(let i=0;i<9;i++)for(let j=0;j<9;j++)w[i]+=fit.coef[j]*F[j][i];
 return linear(w,{readout:fit.coef,rank:fit.rank,t});
}
function plain(train){const fit=ls(train.X,train.y);return linear(fit.coef,{rank:fit.rank})}
// 第一遍只开 r 孔，第二遍把读到的标量调制到各孔增益上。全程只有训练集供选择。
// -1 表示只用一次项。tie 时优先一次项，随后按孔号。
function gate(t,train,source='auto',limit=1,greedy=false){
 // t=null 是去掉立方体的对照，输入直接进入完全相同的门控。
 const w0=t?forward(t).w:vec().fill(1);
 let best=null,bestLoss=Infinity;
 function attempt(sources){
  const Z=train.X.map(x=>{
   const a=arr(9,i=>w0[i]*x[i]);return a.concat(...sources.map(s=>a.map(z=>z*a[s])));
  });
  const fit=ls(Z,train.y),g=fit.coef.slice(0,9),B=sources.map((s,k)=>fit.coef.slice(9+9*k,18+9*k));
  const model={t,sources,g,B,w0,rank:fit.rank,
   first(x){return sources.map(s=>w0[s]*x[s])},
   inputs(x,alpha=1){
    const u=model.first(x);
    return arr(9,i=>{let gain=g[i];for(let k=0;k<u.length;k++)gain+=alpha*u[k]*B[k][i];return x[i]*gain});
   },
   predict(x,alpha=1){return dot(w0,model.inputs(x,alpha))}
  };
  const loss=mse(train,x=>model.predict(x));
  if(!best||loss<bestLoss-1e-20*Math.max(1,bestLoss)){best=model;bestLoss=loss}
 }
 if(source==='auto'){attempt([]);for(let s=0;s<9;s++)attempt([s])}
 else attempt([Number(source)]);
 if(limit>1&&bestLoss>1e-20){
  const s=best.sources[0];
  if(source==='auto'&&!greedy){
   for(let i=0;i<8;i++)for(let j=i+1;j<9;j++)attempt([i,j]);
  }else if(s!==undefined){
   for(let j=0;j<9;j++)if(j!==s)attempt([s,j]);
  }
 }
 return best;
}
// 直接把输出加回某一个孔。alpha 是该孔的回送系数，不使用正确答案。
function loop(t,x,port,beta,rounds=12){
 const w=forward(t).w,rho=beta*w[port],base=dot(w,x),trace=[base];
 for(let i=1;i<rounds;i++){const z=Array.from(x);z[port]+=beta*trace[i-1];trace.push(dot(w,z))}
 return {base,rho,trace,limit:Math.abs(rho)<1?base/(1-rho):null};
}
function sortMap(w,importance){
 const result=arr(9,i=>i),a=arr(9,i=>i).sort((i,j)=>w[j]-w[i]),b=arr(9,i=>i).sort((i,j)=>importance[j]-importance[i]);
 a.forEach((slot,i)=>{result[b[i]]=slot});return result;
}
function geometry(t,train,mode='match'){
 const w0=forward(t).w,fit=plain(train),importance=fit.w.map(Math.abs);
 const map=sortMap(mode==='match'?w0:ports.map(([u,v])=>-Math.hypot(u-4,v-4)),importance);
 return linear(map.map(i=>w0[i]),{map,t});
}
const API={N,SIDE,D,ports,defaults,vec,arr,sum,dot,rng,build,rewire,forward,reverse,examples,rules,mse,score,linear,raw,fullSearch,local,errorFeedback,ls,split,plain,gate,loop,geometry,distance,kernel};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
else root.Cube=API;
})(globalThis);

