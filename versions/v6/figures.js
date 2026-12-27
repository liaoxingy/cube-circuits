'use strict';
const Art=(()=>{
const mint='#46e3c3',gold='#ffb470',sky='#80bfe4',muted='#acc6d2',grid='#345264';
const n=x=>Math.round(x*100)/100;
const svg=(w,h,s,name)=>'<svg viewBox="0 0 '+w+' '+h+'" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+name+'" style="font-family:Microsoft YaHei,sans-serif">'+s+'</svg>';
const line=(u,v,c=grid,w=1,a=1)=>'<path d="M'+n(u[0])+' '+n(u[1])+'L'+n(v[0])+' '+n(v[1])+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-opacity="'+a+'" stroke-linecap="round"/>';
const text=(x,y,t,c=muted,font=14,align='start')=>'<text x="'+n(x)+'" y="'+n(y)+'" fill="'+c+'" font-size="'+font+'" text-anchor="'+align+'">'+t+'</text>';
const point=(p,r,c,stroke='none')=>'<circle cx="'+n(p[0])+'" cy="'+n(p[1])+'" r="'+r+'" fill="'+c+'" stroke="'+stroke+'" stroke-width="1.3"/>';
const rect=(x,y,w,h,c)=>'<rect x="'+n(x)+'" y="'+y+'" width="'+n(w)+'" height="'+h+'" rx="4" fill="'+c+'"/>';
function bars(rows,log){
 const top=Math.max(.01,...rows.map(r=>r.avg.test||0)),step=10**Math.floor(Math.log10(top)),upper=Math.ceil(top/step*2)*step/2;
 const low=Math.min(.01,...rows.map(r=>r.avg.test||.01)),m=Math.floor(Math.log10(low))-1,M=Math.ceil(Math.log10(top));
 const X=x=>163+420*(log?(Math.log10(Math.max(1e-12,x))-m)/(M-m):x/upper);
 let s=text(13,22,'模型',muted,13)+text(161,22,'平均 RMSE　·　越小越好',muted,13)+text(685,22,'测试值',muted,13,'end');
 const ticks=log?Array.from({length:M-m+1},(_,i)=>10**(m+i)):Array.from({length:5},(_,i)=>i*upper/4);
 for(const v of ticks)s+=line([X(v),38],[X(v),291])+text(X(v),313,+v.toPrecision(3),muted,12,'middle');
 rows.forEach((r,i)=>{
  const y=56+i*43,color=[mint,'#78accc','#c2adff','#88c1e6',gold,'#dd9d65'][i],x=r.avg.test;
  s+=text(12,y+5,Score.schemes[r.kind],i===0?mint:'#e0edf1',15);
  if(x!==null)s+=rect(163,y-8,Math.max(2,X(x)-163),16,color);
  s+=text(685,y+5,x===null?'—':x.toFixed(4),color,16,'end')
 });
 return svg(700,330,s,'六种模型的单轮测试均方根误差均值')
}
function network(F,c,p,az,mode){
 const a=az*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a),el=.40;
 const zoom=Math.min(430/(14*(Math.abs(cs)+Math.abs(sn))),340/(14*(Math.cos(el)+(Math.abs(cs)+Math.abs(sn))*Math.sin(el))));
 const P=([x,y,z])=>[303+zoom*((x-7)*cs-(y-7)*sn),207+zoom*(((x-7)*sn+(y-7)*cs)*Math.sin(el)+(z-7)*Math.cos(el))];
 const pos=i=>P(F.xyz[i]),tone=k=>['',mint,gold,'#e7aaf1','#fb7991'][k];
 let s='';
 for(const i of [0,14])for(let j=0;j<=14;j+=2){
  const edge=j===0||j===14;
  s+=line(P([0,j,i]),P([14,j,i]),edge?'#618193':grid,edge?1.2:.65)+line(P([j,0,i]),P([j,14,i]),edge?'#618193':grid,edge?1.2:.65)
 }
 for(const x of [0,14])for(const y of [0,14])s+=line(P([x,y,0]),P([x,y,14]),'#5e7b8b',1.1);
 const unique=new Map();
 for(const [i,j,id] of p.segments){
  const k=F.edge(i,j);
  if(!unique.has(k))unique.set(k,{i,j,id,t:0});
  unique.get(k).t++
 }
 const segs=[...unique.values()].sort((a,b)=>a.t-b.t);
 for(const {i,j,id,t} of segs){
  const col=id<0?'#ffffff':mode==='crowd'?tone(t):'#86aaba';
  s+=line(pos(i),pos(j),col,mode==='crowd'?1.9+.65*t:1.7,mode==='crowd'?.95:.82)
 }
 c.nodes.forEach((u,j)=>{
  const col=u.kind==='mul'?gold:u.kind==='sum'?'#d5b5ff':mint;
  s+=point(pos(p.pos[j]),mode==='node'?4.7:2.5,mode==='node'?col:'#e7fbff','#163342')
 });
 for(const [i,v] of F.inputs.entries()){
  const [x,y]=pos(v);s+=point([x,y],5.6,'#eaffff','#082134')+text(x,y-11,i?'y':'x','#efffff',17,'middle')
 }
 const [xx,yy]=pos(F.bottom);
 s+=point([xx,yy],5.5,'#fcfeff','#142e40')+line([xx,yy+8],[xx,388],'#d7e9ef',1.1)+text(xx,408,'输出','#e0eef8',14,'middle');
 s+=line([548,40],[548,371],grid);
 const stats=[['乘法节点',c.counts.mul],['加法节点',c.counts.sites-c.counts.mul],['最高占用',p.peak+' 路'],['通道线长',p.wire+' 格'],['去重段长',p.unique+' 格']];
 stats.forEach(([k,v],i)=>s+=text(577,78+61*i,k,muted,13)+text(577,102+61*i,v,i===2?gold:mint,19));
 return svg(700,425,s,'按实际格点投影的布线图')
}
return {bars,network}
})();
