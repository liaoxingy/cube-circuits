/* 等轴投影，坐标来自模拟器。环绕段在边界分开绘制。 */
function makeView(canvas){
 const c=canvas.getContext('2d');let angle=.68,tilt=.43,drag=null,scene=null,pending=0;
 function request(){if(!pending)pending=requestAnimationFrame(()=>{pending=0;draw()})}
 function draw(){
  if(!scene)return;
  const {t,showAll,sources,targets,kind,feedback}=scene;
  const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;
  const res=Math.min(2.5,window.devicePixelRatio||1.5);
  if(canvas.width!==Math.round(width*res)||canvas.height!==Math.round(height*res)){
   canvas.width=Math.round(width*res);canvas.height=Math.round(height*res)
  }
  c.setTransform(res,0,0,res,0,0);c.clearRect(0,0,width,height);
  const tiny=width<490,cyan='#4ce6d6',orange='#ffaf6b',light='#c6e8f4',gold='#ffe68c';
  const ca=Math.cos(angle),sa=Math.sin(angle),st=Math.sin(tilt),ct=Math.cos(tilt),span=Math.abs(ca)+Math.abs(sa);
  const scale=Math.min((width-(tiny?58:105))/(8.6*span),(height-(tiny?118:131))/(8*(span*st+ct)));
  const x0=width*.5-(feedback?scale*.45:0),y0=height*.5+16;
  const proj=([x,y,z])=>[x0+((x-4)*ca-(y-4)*sa)*scale,y0+(((x-4)*sa+(y-4)*ca)*st+(z-4)*ct)*scale];
  c.lineJoin='round';c.lineCap='round';
  function line(pts,col,w=1,a=1,dash=[]){
   c.save();c.strokeStyle=col;c.lineWidth=w;c.globalAlpha=a;c.setLineDash(dash);c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);c.stroke();c.restore()
  }
  function pt(p,r,col,alpha=1,ring='',w=1){
   c.save();c.globalAlpha=alpha;c.fillStyle=col;c.beginPath();c.arc(...p,r,0,Math.PI*2);c.fill();
   if(ring){c.strokeStyle=ring;c.lineWidth=w;c.stroke()}c.restore();
  }
  function textAt(s,p,col,size=12,weight=500){
   c.save();c.font=weight+' '+size+'px Consolas, "Microsoft YaHei", monospace';c.fillStyle=col;c.textBaseline='middle';c.textAlign='center';c.fillText(s,...p);c.restore()
  }
  const box=(x,y,z)=>proj([x,y,z]);
  for(const z of [0,8]){
   const plane=[[0,0,z],[8,0,z],[8,8,z],[0,8,z]].map(proj);
   c.beginPath();c.moveTo(...plane[0]);for(const p of plane.slice(1))c.lineTo(...p);c.closePath();c.fillStyle=z?'#163e4a70':'#30627925';c.fill();
   for(let i=0;i<=8;i++){
    const edge=i===0||i===8;
    line([box(i,0,z),box(i,8,z)],light,edge?1.1:.65,edge?.43:.16);
    line([box(0,i,z),box(8,i,z)],light,edge?1.1:.65,edge?.43:.16);
   }
  }
  for(const x of [0,8])for(const y of [0,8]){
   line([box(x,y,0),box(x,y,8)],light,1,.36);
   for(const z of [0,8])pt(box(x,y,z),1.9,light,.7);
  }
  for(let i=1;i<8;i++){
   for(const [x,y] of [[0,0],[8,0],[0,8],[8,8]])pt(box(x,y,i),1,light,.4)
  }
  function color(p){return targets.includes(p)?orange:sources.includes(p)?cyan:null}
  const sorted=t.paths.slice().sort((a,b)=>+!!color(a.port)-+!!color(b.port));
  const end=box(4,4,8),bottom=[end[0],end[1]+scale*(span*st*4+.28)];
  for(const path of sorted){
   const active=color(path.port),col=active||(showAll?'#8fc4db':'#96bcd2');
   const opacity=active?.98:showAll?.58:.17,thick=active?(tiny?1.8:2.35):showAll?1.25:1;
   const pts=path.points;let seq=[proj(pts[0])];
   function stroke(){
    if(active)line(seq,col,thick+4,.075);
    line(seq,col,thick,opacity)
   }
   for(let i=1;i<pts.length;i++){
    const p=pts[i],q=pts[i-1];
    if(Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1])>1){
     const small=p.map((v,j)=>(Math.abs(v-q[j])===8?-Math.sign(v-q[j]):0)*.45);
     seq.push(proj(q.map((v,j)=>v+small[j])));stroke();pt(seq.at(-1),1.7,col,opacity);
     seq=[proj(p.map((v,j)=>v-small[j]))];pt(seq[0],1.7,col,opacity)
    }
    seq.push(proj(p))
   }
   stroke();
   const last=seq.at(-1);pt(last,active?2.8:1.7,col,opacity,active?'#0f2637':'',1);
   if(active&&feedback)line([last,bottom],col,.9,.32,[2,4]);
  }
  const seen=new Set();
  for(const e of t.events){
   const key=e.point.join('-'),on=color(e.src)||color(e.dst);if(seen.has(key)||(!on&&!showAll))continue;seen.add(key);
   const v=proj(e.point);
   if(on){pt(v,tiny?3.9:5.1,gold,.135);pt(v,tiny?2:2.45,gold,1,'#6c573c',.7)}
   else pt(v,1.9,'#cce2e8',.65);
  }
  if(feedback){
   const target=proj([...Cube.ports[targets[0]],0]);
   const far=Math.min(width-22,x0+scale*(4*span+1.7)),top=y0-scale*(4*span*st+4*ct)-11;
   let elbow=far;
   if(tiny)elbow=Math.min(width-18,far);
   c.save();c.beginPath();c.moveTo(...bottom);c.lineTo(elbow-14,bottom[1]);c.quadraticCurveTo(elbow,bottom[1],elbow,bottom[1]-14);
   c.lineTo(elbow,top+14);c.quadraticCurveTo(elbow,top,elbow-14,top);
   c.lineTo(target[0]+12,top);c.quadraticCurveTo(target[0],top,target[0],top+12);
   c.lineTo(target[0],target[1]-12);c.strokeStyle=orange;c.lineWidth=1.7;c.setLineDash([5,5]);c.globalAlpha=.9;c.stroke();c.restore();
   const mid=(bottom[1]+top)/2;
   line([[elbow-4,mid+5],[elbow,mid-2],[elbow+4,mid+5]],orange,2);
   const y=target[1]-13;line([[target[0]-4,y-6],[target[0],y],[target[0]+4,y-6]],orange,2);
   pt(bottom,tiny?9:11,'#15394a',1,orange,1.8);textAt('Σ',bottom,orange,13,650);
   if(!tiny){textAt(kind==='gate'?'增益反馈':'输出回送',[elbow+9<width-55?elbow+37:elbow-35,mid-19],orange,12,600)}
  }
  for(const [i,v] of Cube.ports.entries()){
   const p=proj([...v,0]),active=color(i),rad=active?(tiny?9.5:11):tiny?6.5:8;
   if(active)pt(p,rad+5,active,.15);
   pt(p,rad,active||'#163346',1,active?'#edffff':'#7fa3b6',active?1.4:.95);
   textAt(''+(i+1),[p[0],p[1]+.6],active?'#0c2637':'#cee2ed',active?13:10,active?700:500)
  }
 }
 canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,angle,tilt];canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(drag){angle=drag[2]+.009*(e.clientX-drag[0]);tilt=Math.max(.23,Math.min(1.23,drag[3]+.007*(e.clientY-drag[1])));request()}});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>drag=null);
 new ResizeObserver(request).observe(canvas);
 return {update(data){scene=data;request()},reset(){angle=.68;tilt=.43;request()}};
}
