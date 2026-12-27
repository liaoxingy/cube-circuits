'use strict';
const Figures=(()=>{
const cyan='#46e5c5',gold='#ffaf68',faint='#9ebac8',grid='#365263',dark='#30536d',mint='#008673';
const n=x=>Number(x.toFixed(2)),a=(x,y)=>n(x)+','+n(y);
const svg=(w,h,s,desc)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+desc+'" style="font-family:Microsoft YaHei, sans-serif">'+s+'</svg>';
const word=(x,y,s,color=faint,size=13,align='middle')=>'<text x="'+n(x)+'" y="'+n(y)+'" text-anchor="'+align+'" font-size="'+size+'" fill="'+color+'">'+s+'</text>';
const path=(d,c,w=1,attr='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" '+attr+'/>';
const line=(x,y,x1,y1,...p)=>path('M'+a(x,y)+' L'+a(x1,y1),...p);
const box=(x,y,w,h,c,r=0)=>'<rect x="'+n(x)+'" y="'+n(y)+'" width="'+n(w)+'" height="'+n(h)+'" rx="'+r+'" fill="'+c+'"/>';
const dot=(x,y,r,c,stroke='none',sw=1)=>'<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+r+'" fill="'+c+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
const dash='stroke-dasharray="5 5"';
function timeline(mem,ref,k){
 const X=t=>49+(t-1)*638/127,bottom=246,top=55;
 const limit=Math.max(.4,Math.ceil(Math.max(...[...mem,...ref].map(q=>q.after))*10)/10);
 const Y=v=>bottom-(bottom-top)*v/limit;
 let s=word(49,16,'测试 RMSE',faint,12,'start')+word(688,16,'更新后',faint,12,'end');
 for(const [i,p] of Tests.phases.entries()){
  let x0=X(p.first-.5),x1=X(p.last+.5),c=i===1||i===4?cyan:i===2||i===5?gold:'#d0dfe7';
  if(i===1||i===4)s+=box(x0,25,x1-x0,222,'#193f49');
  if(i===2||i===5)s+=box(x0,25,x1-x0,222,'#253f4b');
  s+=word((x0+x1)/2,43,p.label,c,13);
  if(i)s+=line(x0,55,x0,bottom,grid,1,dash)
 }
 for(let i=0;i<=4;i++){const t=limit*i/4,y=Y(t);s+=line(X(.5),y,X(128.5),y,grid)+word(37,y+4,t.toFixed(2),faint,12,'end')}
 [1,9,21,33,45,57,69,81,93,105,117,128].forEach(t=>s+=word(X(t),266,t,faint,12));
 const plot=(arr,c,w,d='')=>path('M'+arr.map(q=>a(X(q.epoch),Y(q.after))).join(' L'),c,w,d);
 s+=plot(ref,gold,2,dash)+plot(mem,cyan,2.55);
 s+=word(49,293,'记忆版 · 活跃高阶支路',faint,12,'start');
 const max=Math.max(2,...mem.map(q=>q.size));
 s+=word(688,293,'峰值 '+max+' 条',faint,12,'end')+line(X(.5),339,X(128.5),339,grid);
 mem.forEach(q=>{const h=q.size*35/max;if(h)s+=box(X(q.epoch)-1.85,339-h,3.7,h,q.epoch===k?'#e8fffd':'#36b9aa',.8)});
 const x=X(k);s+=line(x,49,x,340,'#d3edef',1.25);
 for(const [row,c] of [[ref[k-1],gold],[mem[k-1],cyan]])s+=dot(x,Y(row.after),5,c,'#102b3a',2);
 return svg(710,354,s,'128 批更新后的测试误差和启用支路数')
}
function spectrum(sp,layout,hw){
 const x0=179,y0=191,k=7.7,u0=531,step=54;
 let s=line(355,18,355,351,grid)+word(x0,26,'散点频谱','#e7f8ff',16)+word(u0,26,'输入面　5 × 5','#e7f8ff',16);
 const high=Math.max(...sp.first,1e-10);
 const bins=Spectral.bins.map(([x,y],i)=>[x,y,Math.max(0,sp.first[i]/high)]).sort((a,b)=>a[2]-b[2]);
 s+=box(x0-143,y0-143,286,286,'#102d3f',10);
 for(const r of [6,12,18])s+=dot(x0,y0,r*k,'none','#26495a');
 for(const [x,y,p] of bins){
  const t=Math.pow(p,.78),color='rgb('+Math.round(25+t*110)+','+Math.round(64+t*182)+','+Math.round(83+t*167)+')';
  for(const sign of [1,-1])s+=dot(x0+sign*k*x,y0-sign*k*y,n(1.5+t*2.15),color)
 }
 s+=line(x0-145,y0,x0+145,y0,'#7194a6')+line(x0,y0-145,x0,y0+145,'#7194a6');
 for(const r of [-18,-9,0,9,18]){
  s+=word(x0+k*r,350,r,faint,12);
  if(r)s+=word(x0-148,y0-k*r+4,r,faint,12,'end')
 }
 s+=word(x0+157,y0+5,'ωx','#d1e7ef',13)+word(x0-156,42,'ωy','#d1e7ef',13);
 s+=box(u0-141,y0-141,282,282,'#163649',10);
 for(let i=-2;i<=2;i++)s+=line(u0-124,y0+i*step,u0+124,y0+i*step,grid)+line(u0+i*step,y0-124,u0+i*step,y0+124,grid);
 for(const r of [.35,.7])s+=dot(u0,y0,n(step*2*Math.SQRT2*r),'none','#456374');
 const coord=p=>{const [x,y]=hw.t.ports[p];return [u0+(x-7)*step/3,y0-(y-7)*step/3]};
 hw.t.ports.forEach((v,j)=>{const [x,y]=coord(j);s+=dot(x,y,7,'#102839','#56798b',1.6)});
 s+=dot(u0,y0,3,'#afc4d3')+word(u0,350,layout.method==='random'?'随机选取成对的输入孔':'圆心为低频，外侧为高频',faint,12);
 layout.map.forEach((b,i)=>{
  const color=[cyan,gold][i],label=i?'B':'A';
  const [x,y]=b.w.map(v=>v*k);
  s+=line(x0-x,y0+y,x0+x,y0-y,color,1.2,dash);
  for(const dir of [1,-1])s+=dot(x0+dir*x,y0-dir*y,8.5,'none',color,2.3);
  const [xp,yp]=coord(b.p),[xq,yq]=coord(b.q);
  s+=line(xp,yp,xq,yq,color,1.7,dash);
  for(const [xx,yy,sign] of [[xp,yp,'₁'],[xq,yq,'₂']])s+=dot(xx,yy,15,color,'#0c2635',2)+word(xx,yy+5,label+sign,'#102938',14);
  s+=dot(179+i*350,381,4,color)+word(192+i*350,386,label+'  ('+b.w.map(v=>v.toFixed(2)).join(', ')+')',color,14,'start')
 });
 return svg(710,408,s,'二维角频率平面与输入孔位映射')
}
function signals(f,old,cur,x,y){
 const data=Array.from({length:351},(_,j)=>{const a=j/175-1,t=[a,y];return [a,f(t),old(t),cur(t)]});
 const max=Math.max(1,Math.ceil(5*Math.max(...data.flatMap(q=>q.slice(1).map(Math.abs))))/5);
 const X=v=>60+(v+1)*493,Y=v=>128-105*v/max;
 let s='';
 for(const q of [-1,-.5,0,.5,1]){
  s+=line(X(-1),Y(max*q),X(1),Y(max*q),q?'#e1ebed':'#bdced3')+word(49,Y(max*q)+4,(max*q).toFixed(2),'#657d89',13,'end');
  s+=word(X(q),257,q,'#657d89',13)
 }
 s+=word(1067,257,'x','#657d89',13);
 const trace=(j,c,w,d='')=>path('M'+data.map(v=>a(X(v[0]),Y(v[j]))).join(' L'),c,w,d);
 s+=trace(2,'#db883d',2)+trace(3,mint,3.8)+trace(1,dark,1.7,'stroke-dasharray="7 6"');
 s+=line(X(x),13,X(x),237,'#7591a2',1.5,dash)+dot(X(x),Y(f([x,y])),6,'#fff',dark,2.3)+dot(X(x),Y(cur([x,y])),4,mint);
 return svg(1080,270,s,'沿横坐标比较目标、第三版与第四版的预测值')
}
function cube(net,layout,bus,active,deg){
 const {t}=net,H=t.H,theta=deg*Math.PI/180,c=Math.cos(theta),d=Math.sin(theta),e=.39;
 const scale=Math.min(433/(H*(Math.abs(c)+Math.abs(d))),337/(H*(Math.cos(e)+(Math.abs(c)+Math.abs(d))*Math.sin(e))));
 const P=([x,y,z])=>[260+scale*((x-7)*c-(y-7)*d),204+scale*(Math.sin(e)*((x-7)*d+(y-7)*c)+Math.cos(e)*(z-7))];
 const wire=(pts,color,w=1,attr='')=>path('M'+pts.map(p=>a(...P(p))).join(' L'),color,w,attr);
 const floor=k=>[k%15,Math.floor(k/15),H],colors=[cyan,cyan,gold,gold];
 let s='';
 for(const z of [0,H])for(let i=0;i<=H;i+=2){
  const h=i===0||i===H?'#56798d':'#2b4b5b';
  s+=wire([[i,0,z],[i,H,z]],h)+wire([[0,i,z],[H,i,z]],h)
 }
 for(const x of [0,H])for(const y of [0,H])s+=wire([[x,y,0],[x,y,H]],'#56798d');
 for(const p of t.paths)s+=wire(p,'#89b1c1',.8,'stroke-opacity="0.13"');
 for(const [a,b] of bus.edges)s+=wire([floor(a),floor(b)],'#e4f5ff',2.1);
 for(const p of t.ports)s+=dot(...P(p),3.6,'#203e50','#7391a1');
 const cell=layout.cells[active],col=colors[active],tap=net.byID.get(cell.tag),p=t.paths[cell.id];
 for(const [j,b] of layout.cells.entries())if(j!==active){
  s+=wire(t.paths[b.id],colors[j],1.55,'stroke-opacity="0.40"');
  s+=dot(...P(b.point),3.5,'#102a3a',colors[j],1.25)
 }
 s+=wire(p.slice(0,tap.j+1),col,8,'stroke-opacity="0.14"')+wire(p.slice(0,tap.j+1),col,3.4);
 s+=wire(p.slice(tap.j),col,2.8,dash);
 const input=P(p[0]),from=P(cell.point),out=P(floor(bus.root));
 s+=dot(...input,6.4,col,'#142f3f',1.8)+dot(...from,9,col,'#102d40',2)+dot(...from,3.4,'#142f3f')+dot(...out,5.5,'#f6ffff','#132d3b',1.5);
 s+=word(input[0],input[1]-12,'P'+(cell.port+1),col,14);
 const right=from[0]>260,sign=right?1:-1,tx=right?467:53,ty=from[1];
 s+=line(from[0]+sign*10,ty,tx,ty,col,1.1)+box(tx-34,ty-14,68,28,'#102b39',7)+word(tx,ty+5,'节点 '+(active+1),col,14);
 s+=word(260,402,'总节点', '#e9f7ff',14)+line(out[0],out[1]+8,260,384,'#d6ebf2',1,dash);
 return svg(520,416,s,'立方体中的输入、读取位置和底面求和树')
}
/*MIXPLOTS*/
return {timeline,spectrum,signals,cube,mixedCube,onlinePlot}
})();

