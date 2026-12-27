function cubeView(canvas){
 const c=canvas.getContext('2d');let st=null,id=0,mode='both',angle=.7,elev=.39,drag=null,raf=0;
 const redraw=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})};
 function draw(){
  if(!st||!canvas.clientWidth)return;
  const {t,net,saved}=st,H=t.H,w=canvas.clientWidth,h=canvas.clientHeight,res=Math.min(window.devicePixelRatio||1,2);
  if(canvas.width!==Math.round(res*w)||canvas.height!==Math.round(res*h)){canvas.width=Math.round(res*w);canvas.height=Math.round(res*h)}
  c.setTransform(res,0,0,res,0,0);c.clearRect(0,0,w,h);
  const ca=Math.cos(angle),sa=Math.sin(angle),cb=Math.cos(elev),sb=Math.sin(elev),wspan=Math.abs(ca)+Math.abs(sa);
  const scale=Math.min((w-48)/(H*wspan),(h-68)/(H*(cb+wspan*sb))),center=[w/2,h/2-11];
  const xy=p=>{
   const x=p[0]-H/2,y=p[1]-H/2,z=p[2]-H/2;
   return [center[0]+(ca*x-sa*y)*scale,center[1]+(sb*(sa*x+ca*y)+cb*z)*scale]
  };
  function seg3(pts,color,width=1,alpha=1,dash=[]){
   c.save();c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=alpha;c.setLineDash(dash);c.lineJoin='round';c.lineCap='round';c.beginPath();
   for(let i=0;i<pts.length;i++){const p=xy(pts[i]);if(i)c.lineTo(...p);else c.moveTo(...p)}
   c.stroke();c.restore()
  }
  function mark(point,r,color,b=''){
   c.beginPath();c.arc(...xy(point),r,0,2*Math.PI);c.fillStyle=color;c.fill();
   if(b){c.lineWidth=1.4;c.strokeStyle=b;c.stroke()}
  }
  for(const z of [0,H])for(let i=0;i<=H;i++){
   const edge=i===0||i===H;
   seg3([[i,0,z],[i,H,z]],'#96c2d5',edge?1.3:.6,edge?.6:.26);
   seg3([[0,i,z],[H,i,z]],'#96c2d5',edge?1.3:.6,edge?.6:.26)
  }
  for(const x of [0,H])for(const y of [0,H])seg3([[x,y,0],[x,y,H]],'#98bac9',1.3,.52);
  const other=mode==='before'?t.paths:saved.after.t.paths;
  for(let i=0;i<other.length;i++)if(i!==id)seg3(other[i],'#91bdca',.9,t.L===9?.24:t.L===15?.14:.095);
  for(const p of t.ports)mark(p,t.L===21?2.4:3.4,'#3c6778','#90b0bf');
  const before=t.paths[id],after=saved.after.t.paths[id];
  if(mode!=='after')seg3(before,orange,mode==='both'?3.4:3,.94,[5,4]);
  if(mode!=='before'){seg3(after,green,7,.15);seg3(after,green,2.8)}
  const anchors=net.anchors[id];
  for(const j of anchors)if(j>=2&&j<before.length-1&&st.locked.has(Grid.key(t,before[j])))mark(before[j],3.3,'#ffe692','#4d361e');
  mark(before[0],6.2,'#102e3e','#64ffdf');mark(before.at(-1),5.2,'#66edd3','#103a41');
  const [x,y]=xy(before[0]);c.fillStyle='#e8ffff';c.font='bold 12px Consolas';c.textAlign='center';c.fillText('P'+((id>>2)+1),x,y-11);
 }
 canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,angle,elev];canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;angle=drag[2]+(e.clientX-drag[0])*.01;elev=Math.max(.12,Math.min(1.3,drag[3]+(e.clientY-drag[1])*.009));redraw()});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>drag=null);
 new ResizeObserver(redraw).observe(canvas);
 return function(s,idx,v){st=s;id=idx;mode=v;redraw()}
}
