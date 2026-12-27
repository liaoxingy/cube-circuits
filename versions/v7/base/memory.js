/* V4 | Physical port assignment, instrumented taps and error-driven local branches.
   The learner never receives target functions, switch times, or the true frequencies. */
(function(root){
'use strict';
const node=typeof module==='object',G=node?require('./routes'):root.Grid,S=node?require('./spectral'):root.Spectral;
// With orders 1..4, the second phase 2*pi/5 avoids a near-zero sine at every order.
const {array,vec,dot,sum}=G,shift=2*Math.PI/5,gates=[0,.5,1],maxOrder=4;
const config={forget:.60,threshold:.47,minEffect:.018,confirm:2,learning:.28,quiet:7,prune:.02};
function hardware(seed=892,size=15){
 const t=G.generate({seed,size}),net=G.compile(t,t.ports.length,true);
 return {t,net}
}
function place(t,W,method='polar'){
 const pairs=[],n=t.ports.length,mid=t.H/2,R=Math.SQRT2*(mid-1);
 for(let j=0;j<Math.floor(n/2);j++){
  let p=n-j-1,u=t.ports[p][0]-mid,v=t.ports[p][1]-mid;
  if(u<0||(u===0&&v<0)){p=j;u=-u;v=-v}
  pairs.push({p,q:n-1-p,u:u/R,v:v/R,r:Math.hypot(u,v)/R})
 }
 const remaining=method==='random'?G.shuffle(pairs,G.rng(t.seed^0x39abc45)):pairs;
 const result=[];
 for(const f of W){
  const a=f[0]/S.bandwidth,b=f[1]/S.bandwidth,r=Math.hypot(a,b);
  let best=0,loss=Infinity;
  for(const [j,z] of remaining.entries()){
   const error=method==='random'?j:method==='radius'?(z.r-r)**2:Math.min((z.u-a)**2+(z.v-b)**2,(z.u+a)**2+(z.v+b)**2);
   if(error<loss){best=j;loss=error}
  }
  const z=remaining.splice(best,1)[0];
  result.push({...z,w:f.slice(),requested:r})
 }
 return result
}
function build(hw,W,method='polar'){
 const {t,net}=hw,map=place(t,W,method),ports=map.flatMap(a=>[a.p,a.q]),cells=[];
 for(let i=0;i<ports.length;i++){
  const port=ports[i];
  // At a true receiving junction the tap gets the pre-injection and donor signals separately.
  // Prefer the first other-carrier injection on each branch, breaking ties by coupling.
  let best=null,score=-1;
  for(let branch=0;branch<4;branch++){
   const id=4*port+branch;
   const candidates=net.taps.filter(q=>q.id===id);let found=false;
   for(const n of candidates){
    const pre=ports.map((p,j)=>n.prev?n.prev.v[p]*4:+(i===j)),add=ports.map((p,j)=>n.v[p]*4-pre[j]);
    const cross=sum(add.map((v,j)=>i===j?0:Math.abs(v)));
    const merit=(cross>1e-12?2:0)+Math.min(.9,cross)-.00001*n.p[2];
    if(merit>score){score=merit;best={id,port,pre,add,tag:n.tag,point:n.p}}
    if(cross>1e-12){found=true;break}
   }
   if(!found&&!best){const tip=net.end[id];best={id,port,tag:tip.tag,point:tip.p,pre:ports.map(p=>tip.v[p]*4),add:ports.map(()=>0)}}
  }
  const scales=gates.map(g=>sum(best.pre.map((v,j)=>Math.abs(v+g*best.add[j])))||1);
  cells.push({...best,scales})
 }
 return {seed:t.seed,size:t.L,method,W:W.map(f=>f.slice()),map,cells,ports}
}
function carriers(layout,x){
 const a=[];for(const f of layout.W){const p=S.phase(x,f);a.push(Math.cos(p),Math.cos(p+shift))}
 return a;
}
function fields(layout,x){
 const r=carriers(layout,x);return layout.cells.map(c=>[dot(c.pre,r),dot(c.add,r)]);
}
function propagate(hw,layout,x){
 const {net}=hw,v=vec(net.nodes.length),a=vec(net.t.ports.length),r=carriers(layout,x);
 layout.ports.forEach((p,i)=>a[p]=r[i]);
 for(const n of net.nodes){
  let z=n.prev?v[n.prev.idx]:.25*a[n.port];for(const e of n.ins)z+=v[e.from]*e.k;v[n.idx]=z
 }
 return layout.cells.map(c=>{
  const n=net.byID.get(c.tag),pre=n.prev?v[n.prev.idx]:.25*a[c.port];
  return [4*pre,4*(v[n.idx]-pre)]
 });
}
function phi(layout,x,hw=null){
 const signals=hw?propagate(hw,layout,x):fields(layout,x);
 return signals.map(([a,b],i)=>gates.map((g,q)=>{
  const z=(a+b*g)/layout.cells[i].scales[q],v=[1,z];
  for(let d=2;d<=maxOrder;d++)v.push(2*z*v[d-1]-v[d-2]);return v
 }))
}
function initial(layout,ds){
 const rows=ds.X.map(x=>[1,...phi(layout,x).map(v=>v[2][1])]);
 const w=S.normal(rows,ds.y,null,1e-10);
 if(!w)throw Error('端口响应矩阵不可解');
 return {layout,bias:w[0],cells:layout.cells.map((a,i)=>({base:w[i+1],branches:[]}))};
}
function parts(model,v){
 return model.cells.map((node,i)=>{
  let val=node.base*v[i][2][1];for(const b of node.branches)val+=b.w*v[i][b.gate][b.order];return val
 })
}
function run(model,v){return model.bias+sum(parts(model,v))}
function predict(model,x,hw=null){return run(model,phi(model.layout,x,hw))}
function snapshot(net){
 return {bias:net.bias,cells:net.cells.map(c=>({base:c.base,branches:c.branches.map(b=>({...b})),archive:(c.archive||[]).map(b=>({...b}))}))}
}
function start(model,mode='memory',options={}){
 const z={...snapshot(model),mode,layout:model.layout,options:{...config,...options},epoch:0};
 z.cells.forEach(c=>{
  c.memory=[];
  for(let k=2;k<=maxOrder;k++){
   if(mode==='dense')c.branches.push({order:k,gate:0,w:0,quiet:0,born:0});
   for(let g=0;g<3;g++)c.memory.push({order:k,gate:g,ce:0,cc:0,ee:0,streak:0,score:0,effect:0,sign:0})
  }
 });
 return z;
}
function size(z){return z.cells.reduce((s,c)=>s+c.branches.length,0)}
// One new labelled minibatch. The controller chooses at most one new branch from scalar bids.
// All candidate evidence is collected before this batch changes the weights.
function update(z,X,y){
 const {mode,options:o}=z,n=X.length,V=X.map(x=>phi(z.layout,x)),errors=V.map((v,i)=>y[i]-run(z,v)),e2=dot(errors,errors)/n;
 const instant=mode==='instant',decay=instant?0:o.forget;
 let bid=null,events=[];z.epoch++;
 if(mode==='memory'||mode==='history'||instant){
  z.cells.forEach((c,i)=>{
   for(const a of c.memory){
    let ce=0,cc=0;
    for(let j=0;j<n;j++){const u=V[j][i][a.gate][a.order];ce+=errors[j]*u;cc+=u*u}
    a.ce=decay*a.ce+(1-decay)*ce/n;a.cc=decay*a.cc+(1-decay)*cc/n;a.ee=decay*a.ee+(1-decay)*e2;
    a.score=Math.abs(a.ce)/Math.sqrt(a.cc*a.ee+1e-18);
    a.effect=Math.abs(a.ce)/Math.sqrt(a.cc+1e-18);
    const sign=Math.sign(a.ce);
    if(a.score>o.threshold&&a.effect>o.minEffect)a.streak=a.sign===sign?a.streak+1:1;else a.streak=0;
    a.sign=sign;
    if(c.branches.some(b=>b.order===a.order))continue;
    const prior=mode==='memory'?c.archive.find(b=>b.order===a.order&&b.gate===a.gate):null;
    // Test a dormant coefficient on the currently labelled batch. No switch time or held-out labels.
    const saved=prior?.w??0,gain=(2*saved*ce-saved*saved*cc)/n;
    const reuse=!!prior&&gain>Math.max(.0025,.32*e2)&&saved*ce>0;
    if(!reuse&&a.streak<(instant?1:o.confirm))continue;
    const priority=reuse?1+Math.sqrt(gain):a.effect;
    if(!bid||priority>bid.priority+1e-10)bid={i,...a,reuse,saved,priority}
   }
  });
  if(bid){
   const c=z.cells[bid.i],w=bid.reuse&&!o.reopenZero?bid.saved:0;
   c.branches.push({order:bid.order,gate:bid.gate,w,born:z.epoch,quiet:0,avg:0});
   events.push({kind:bid.reuse?'recall':'grow',node:bid.i,order:bid.order,gate:bid.gate,score:bid.score,effect:bid.effect,w});
   // Residual statistics for the old architecture expire on a structural change.
   for(const cell of z.cells)for(const a of cell.memory)Object.assign(a,{ce:0,cc:0,ee:0,streak:0});
  }
 }
 // The only label-dependent message for weight learning is the scalar residual.
 for(let j=0;j<n;j++){
  const v=V[j];let norm=1;
  for(const [i,c] of z.cells.entries()){
   norm+=v[i][2][1]**2;
   for(const b of c.branches)norm+=v[i][b.gate][b.order]**2
  }
  const step=o.learning*(y[j]-run(z,v))/(norm+1e-8);
  z.bias+=step;
  z.cells.forEach((c,i)=>{
   c.base+=step*v[i][2][1];for(const b of c.branches)b.w+=step*v[i][b.gate][b.order]
  })
 }
 if(mode==='memory'||mode==='history'||instant)z.cells.forEach((c,i)=>{
  c.branches=c.branches.filter(b=>{
   if(mode==='memory'){
    b.avg=.65*b.avg+.35*b.w;
    const prior=c.archive.find(q=>q.order===b.order&&q.gate===b.gate);
    if(z.epoch-b.born>=4&&Math.abs(b.avg)>.08&&(!prior||Math.abs(b.avg)>Math.abs(prior.w))){
     if(prior){prior.w=b.avg;prior.epoch=z.epoch}
     else c.archive.push({order:b.order,gate:b.gate,w:b.avg,epoch:z.epoch})
    }
   }
   b.quiet=Math.abs(b.w)<o.prune?b.quiet+1:0;
   if(b.quiet<o.quiet)return true;
   events.push({kind:'sleep',node:i,order:b.order,gate:b.gate});return false
  })
 });
 return {epoch:z.epoch,priorRMSE:Math.sqrt(e2),events,size:size(z),state:snapshot(z),
  evidence:z.cells.map(c=>array(maxOrder-1,k=>Math.max(...c.memory.filter(a=>a.order===k+2).map(a=>a.score))))}
}
function resume(state){return JSON.parse(JSON.stringify(state))}
const api={config,hardware,place,build,carriers,fields,propagate,phi,initial,parts,run,predict,snapshot,start,size,update,resume,shift,gates,maxOrder};
if(node)module.exports=api;else root.Nodes=api
})(globalThis);

