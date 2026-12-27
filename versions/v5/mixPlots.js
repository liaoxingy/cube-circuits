function mixedCube(env,p,id,deg){
 const {t}=env.g,lab=Wiring.labels,group=(id-2)>>1,selected=p.steps[group],r=selected?.virtual?null:selected;
 const theta=deg*Math.PI/180,c=Math.cos(theta),d=Math.sin(theta),e=.41,scale=Math.min(350/(14*(Math.abs(c)+Math.abs(d))),320/(14*(Math.cos(e)+(Math.abs(c)+Math.abs(d))*Math.sin(e))));
 const P=([x,y,z])=>[214+scale*((x-7)*c-(y-7)*d),184+scale*(Math.sin(e)*((x-7)*d+(y-7)*c)+Math.cos(e)*(z-7))];
 const wire=(pts,color,w=1,attr='')=>path('M'+pts.map(p=>a(...P(p))).join(' L'),color,w,attr);
 const root=[7,7,14],purple='#c7afff',white='#e9fbff';
 let s='';
 for(const z of [0,14])for(let i=0;i<=14;i+=2){
  const col=i===0||i===14?'#618899':'#2b4d5f';
  s+=wire([[i,0,z],[i,14,z]],col)+wire([[0,i,z],[14,i,z]],col)
 }
 for(const x of [0,14])for(const y of [0,14])s+=wire([[x,y,0],[x,y,14]],'#618899',1.2);
 for(const v of t.paths)s+=wire(v,'#a9cbe4',.8,'stroke-opacity="0.09"');
 for(const port of t.ports)s+=dot(...P(port),3.1,'#18394a','#6790a5');
 const col=i=>i<2?cyan:gold;
 const draw=(pts,color,w=3)=>{s+=wire(pts,color,8,'stroke-opacity="0.12"')+wire(pts,color,w)};
 function primary(i,stop){const f=p.ports.indexOf(i>>2);draw(t.paths[i].slice(0,stop+1),col(f))}
 if(r){
  const x=r.first,y=r.second,end=y||x;
  primary(x.from,x.fi);primary(x.to,x.ti);
  if(y){
   const forward=y.from===x.to;
   primary(forward?y.to:y.from,forward?y.ti:y.fi);
   draw(t.paths[x.to].slice(x.ti,1+(forward?y.fi:y.ti)),purple,4)
  }
  const suffix=t.paths[end.to].slice(end.ti),last=suffix.at(-1);
  draw(suffix,white,2.5);
  s+=wire([last,[7,last[1],14],root],white,2.4,dash);
  for(const [j,o] of [x,y].entries())if(o)s+=dot(...P(o.p),j?7.5:5.5,j?white:purple,'#142d40',2);
  s+=dot(...P(root),5,white,'#153a46',2)
 }else if(p.mode!=='free'){
  p.ports.forEach((port,i)=>{for(let j=0;j<4;j++)s+=wire(t.paths[port*4+j],col(i),1.4,'stroke-opacity="0.68"')})
 }
 for(const [i,port] of p.ports.entries())s+=dot(...P(t.ports[port]),5.6,col(i),'#102b3a',1.5);
 s+=word(214,376,p.mode==='free'?'对照组不占用立方体线路':r?'虚线到达底面中心':'当前接法下的四组输入支线',faint,13);
 s+=line(420,23,420,357,grid);
 const left=450;
 function textRow(y,st,color=faint,size=14){s+=word(left,y,st,color,size,'start')}
 textRow(43,'输入孔',faint,13);
 const pin=(i,label,color,yy)=>{
  s+=dot(left+6,yy-5,5,color);
  s+=word(left+23,yy,label+'   '+(p.mode==='free'?'直接输入':p.ports.slice(i,i+2).map(v=>'P'+(v+1)).join('    ')),color,16,'start')
 };
 pin(0,'A',cyan,72);pin(2,'B',gold,101);
 s+=line(left,120,674,120,grid);
 const step=(y,k,label,pos,color)=>{
  s+=dot(left+11,y-4,11,color)+word(left+11,y+1,k,'#102a39',13);
  s+=word(left+34,y+2,label,color,19,'start')+word(left+34,y+25,pos,faint,13,'start')
 };
 if(!selected){
  textRow(175,'此分量不可达',gold,19);
  textRow(206,p.depth===0?'当前仅保留两个主频。':p.depth===1?'已限制为一次交汇。':'缺少符合顺序的交点。');
  textRow(233,'可换孔位或更换线路。')
 }else{
  const location=e=>e?'坐标  ('+e.p.join(', ')+')':'无空间约束';
  step(158,1,lab[2+id%2],location(r?.first),purple);
  if(group>0){
   s+=line(left+11,172,left+11,219,'#7292a7',1.5);
   step(236,2,lab[id],location(r?.second),white)
  }else{textRow(237,'一次交汇即可读出。',faint,14)}
 }
 s+=line(left,291,674,291,grid);
 textRow(322,'本分量的传输步数',faint,13);textRow(354,r?r.cost+' 格':'—',white,23);
 return svg(700,392,s,'两组输入沿立方体线路相乘，本分量为 '+lab[id])
}
function onlinePlot(mem,ref,k){
 const X=t=>48+(t-1)*920/65,lim=Math.max(.4,Math.ceil(Math.max(...mem.concat(ref).map(q=>q.after))*10)/10),Y=v=>211-149*v/lim;
 let s=word(48,18,'更新后 RMSE','#536b79',13,'start');
 for(const [x,label,col] of [[665,'只记短期证据','#cc742c'],[840,'恢复旧增益',mint]]){
  s+=line(x,14,x+24,14,col,2.5,x===665?dash:'')+word(x+32,19,label,col,14,'start')
 }
 const arr=['基准','和频与差频','两次交汇','基准回归','和频与差频重现','两次交汇重现'];
 let t=1;
 for(const [i,part] of MixedCases.stages.entries()){
  const w=part[1],a=X(t-.5),b=X(t+w-.5);
  if(i%3)s+=box(a,27,b-a,185,i%3===1?'#ecf8f4':'#f5f1fc',3);
  s+=word((a+b)/2,47,arr[i],'#386475',14);t+=w
 }
 for(let j=0;j<5;j++){const v=lim*j/4;s+=line(42,Y(v),975,Y(v),'#d6e4e7')+word(35,Y(v)+4,v.toFixed(2),'#627c8b',12,'end')}
 for(const t of [1,7,13,19,25,31,37,43,49,55,61,66])s+=word(X(t),231,t,'#64808c',13);
 s+=line(X(k),50,X(k),215,'#62859a',1.25);
 for(const [q,c] of [[ref,'#ce803e'],[mem,mint]]){
  s+=path('M'+q.map(r=>a(X(r.i),Y(r.after))).join(' L'),c,2.6,q===ref?dash:'')+dot(X(k),Y(q[k-1].after),5,c,'#fff',2)
 }
 return svg(1000,244,s,'混频模型在线记忆的测试误差变化')
}
