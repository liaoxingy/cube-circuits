/* SVG graphs and real 3D coordinates of the selected wiring. */
const A=Grid.array, $=id=>document.getElementById(id),html=(id,s)=>$(id).innerHTML=s,txt=(id,s)=>$(id).textContent=s;
const mono='Consolas, monospace',green='#50e3c1',orange='#ffac6c',pale='#a8bfcc',line='#375466';
const fmt=(a,k=5)=>a===0?'0':Math.abs(a)<.5*10**(-k)||Math.abs(a)>=1e4?a.toExponential(2):a.toFixed(k);
const small=a=>a===0?'0':Math.abs(a)<.0001?a.toExponential(2):a.toFixed(5);
const pct=a=>(a*100).toFixed(2)+'%';
function svg(w,h,s,title){return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+title+'" viewBox="0 0 '+w+' '+h+'">'+s+'</svg>'}
const tag=(x,y,t,color=pale,align='middle',size=12,font=mono)=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" text-anchor="'+align+'" font-family="'+font+'">'+t+'</text>';
const pathD=(pts,closed=false)=>pts.map((p,i)=>(i?'L':'M')+p.map(q=>q.toFixed(2)).join(' ')).join('')+(closed?'Z':'');
const stroke=(pts,c,w=1,dashes='',opacity=1)=>'<path d="'+pathD(pts)+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-opacity="'+opacity+'" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="'+dashes+'"/>';
const rect=(x,y,w,h,c,extra='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" '+extra+'/>';
const dotAt=(x,y,r,c,b='none',s=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+b+'" stroke-width="'+s+'"/>';
function svgPoint(e,host){
 const item=$(host).querySelector('svg'),r=item.getBoundingClientRect(),v=item.viewBox.baseVal;
 return [(e.clientX-r.left)/r.width*v.width,(e.clientY-r.top)/r.height*v.height]
}
function lineChart(st,x){
 const {task,packed,ds}=st,model=packed.model,isSmall=$('plot').clientWidth<510,W=isSmall?470:730,H=isSmall?354:406,
 L=isSmall?72:78,R=W-24,U=28,B=H*.60,mid=H*.815,dh=H*.096,step=R-L;
 const series=A(321,i=>{
  const t=i/160-1,z=[t,...x.slice(1)],v=task.f(z),p=model.predict(z);return {t,v,p,error:p-v}
 });
 const xx=t=>L+.5*(t+1)*step,vals=series.flatMap(v=>[v.v,v.p]);
 let lo=Math.min(...vals),hi=Math.max(...vals),ext=(hi-lo)*.085||.2;
 lo-=ext;hi+=ext;
 const ly=v=>B-(v-lo)/(hi-lo)*(B-U),em=Math.max(1e-12,...series.map(v=>Math.abs(v.error))),ey=v=>mid-v/em*dh;
 let s='';
 for(let i=0;i<=4;i++){
  const v=lo+(hi-lo)*i/4,y=ly(v);
  s+=stroke([[L,y],[R,y]],line,.8)+tag(L-12,y+4,fmt(v,2),pale,'end',isSmall?14:13)
 }
 for(const t of [-1,-.5,0,.5,1]){
  const a=xx(t);s+=stroke([[a,U],[a,B]],line,.7,'3 5')+stroke([[a,mid-dh],[a,mid+dh]],line,.7,'3 5');
  s+=tag(a,H-10,t.toFixed(1),pale,'middle',isSmall?14:13)
 }
 if(lo<0&&hi>0)s+=stroke([[L,ly(0)],[R,ly(0)]],'#718b9a',.8);
 s+=tag(L,15,'函数值','#bfd4df','start',isSmall?14:13,'inherit')+tag(L,mid-dh-10,'预测误差','#ffc899','start',isSmall?14:13,'inherit');
 s+=tag(L-10,mid+4,'0',pale,'end',13)+tag(R,mid-dh-10,'±'+small(em),orange,'end',isSmall?14:13);
 s+=stroke([[L,mid],[R,mid]],'#6c8291',1);
 const truth=series.map(a=>[xx(a.t),ly(a.v)]),pred=series.map(a=>[xx(a.t),ly(a.p)]),err=series.map(a=>[xx(a.t),ey(a.error)]);
 s+=stroke(pred,green,2.8)+stroke(truth,'#f2f9ff',1.7,'7 7');
 s+='<path d="'+pathD([[L,mid],...err,[R,mid]],true)+'" fill="'+orange+'" fill-opacity=".14"/>'+stroke(err,orange,1.7);
 if(task.dim===1)for(let i=0;i<ds.n;i++)s+=dotAt(xx(ds.train.X[i][0]),ly(ds.train.y[i]),ds.n>64?1.6:2.2,'#e3f2fa','#244357',.7);
 const a=xx(x[0]),actual=task.f(x),v=model.predict(x);
 s+=stroke([[a,U],[a,mid+dh]],'#b9d0dc',1.1,'3 4')+dotAt(a,ly(actual),4,'#102c3e','#fff',1.4)+dotAt(a,ly(v),5,green,'#133f4b',2)+dotAt(a,ey(v-actual),3.7,orange,'#162d3b',1);
 const labelX=Math.max(L+33,Math.min(a,R-33));
 s+=rect(labelX-32,U-8,64,22,'#285567','rx="5"')+tag(labelX,U+7,'x '+fmt(x[0],2),'#edfaff','middle',13);
 html('plot',svg(W,H,s,'真实值和预测值的函数曲线，下面是有符号误差'));
 return e=>2*(svgPoint(e,'plot')[0]-L)/step-1;
}
function surface(st,x){
 const {ds,packed,task}=st,model=packed.model,w=540,h=270;
 if(task.dim===1){
  const a=ds.test.X.map((v,i)=>[v[0],Math.abs(model.predict(v)-ds.test.y[i])]),peak=Math.max(...a.map(z=>z[1]),1e-14);
  let s='',L=80,R=511;
  for(let i=0;i<=3;i++){const y=225-i*62;s+=stroke([[L,y],[R,y]],'#dce5e6')+tag(L-9,y+4,small(peak*i/3),'#687f89','end',12)}
  for(const [t,v] of a)s+=dotAt(L+(t+1)*(R-L)/2,225-v/peak*186,1.35,'#068b75');
  for(const t of [-1,-.5,0,.5,1])s+=tag(L+(t+1)*(R-L)/2,250,''+t,'#5a7483');
  html('field',svg(w,h,s,'独立测试点的绝对误差散点图'));txt('fieldNote','横轴 x · 纵轴绝对误差');
  txt('mapText','每个点对应一组测试输入。尖峰附近和区间边缘的误差可能高于整体平均值。');
  return e=>[2*(svgPoint(e,'field')[0]-L)/(R-L)-1];
 }
 const n=40,L=60,T=14,D=219,unit=D/n,grid=[];
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const v=[2*(i+.5)/n-1,1-2*(j+.5)/n,...x.slice(2)];
  grid.push(Math.abs(task.f(v)-model.predict(v)))
 }
 const max=Math.max(...grid,1e-14),color=r=>'rgb('+[225,247,241].map((c,k)=>Math.round(c+( [1,103,94][k]-c)*Math.sqrt(r))).join(',')+')';
 let s=grid.map((v,i)=>rect(+(L+i%n*unit).toFixed(2),+(T+Math.floor(i/n)*unit).toFixed(2),unit+.25,unit+.25,color(v/max))).join('');
 const ux=v=>L+(v+1)*D/2,uy=v=>T+(1-v)*D/2;
 for(const v of [-1,0,1])s+=tag(ux(v),T+D+21,''+v,'#587080','middle',14)+tag(L-14,uy(v)+5,''+v,'#587080','end',14);
 s+=tag(ux(0)+29,T+D+21,'x','#1b3b44')+tag(L-14,uy(0)-18,'y','#1b3b44','end');
 for(const v of ds.train.X)s+=dotAt(ux(v[0]),uy(v[1]),3,'#fff','#15505a',1);
 s+=dotAt(ux(x[0]),uy(x[1]),5.5,'#ff9d52','#613b11',1.2);
 for(let i=0;i<90;i++)s+=rect(318+i*1.85,60,2,14,color(i/89));
 s+=tag(318,44,'绝对误差','#284047','start',15,'inherit')+tag(318,95,'0','#486975','start',13)+tag(484,95,small(max),'#486975','end',13);
 s+=dotAt(324,139,4,'#fff','#15505a',1.3)+tag(338,144,task.dim===3?'训练点的投影':'训练点','#284047','start',15,'inherit');
 s+=dotAt(324,174,5,'#ff9d52','#613b11')+tag(338,179,'当前输入','#284047','start',15,'inherit');
 s+=tag(318,220,task.dim===3?'z = '+fmt(x[2],2):'x, y ∈ [−1, 1]','#597881','start',14);
 html('field',svg(w,h,s,'绝对误差热图与训练点'));txt('fieldNote','40 × 40 网格');
 txt('mapText','颜色越深，误差越大。点击方格检查该处的预测。'+(task.dim===3?'图中固定 z，白点展示全部训练点投影。':'右侧色阶采用平方根缩放。'));
 return e=>{const [a,b]=svgPoint(e,'field');return a>=L&&a<=L+D&&b>=T&&b<=T+D?[(a-L)*2/D-1,1-(b-T)*2/D]:null};
}
function trainingChart(st){
 const hist=st.model.history,plain=st.plain.history,series=[plain,hist],W=540,H=248,L=67,R=518,T=27,B=211,N=Math.max(...series.map(a=>a.length-1),1);
 const logs=series.map(a=>a.map(v=>Math.log10(Math.max(1e-12,v)))),yMin=Math.floor(Math.min(...logs.flat())),yMax=Math.max(yMin+1,Math.ceil(Math.max(...logs.flat())));
 let s='';const xx=i=>L+(R-L)*i/N,yy=y=>B-(B-T)*(y-yMin)/(yMax-yMin);
 for(let j=yMin;j<=yMax;j+=Math.ceil((yMax-yMin)/6)){s+=stroke([[L,yy(j)],[R,yy(j)]],'#d6e3e3')+tag(L-10,yy(j)+4,'1e'+j,'#64808c','end')}
 for(let i=0;i<=4;i++)s+=tag(xx(N*i/4),235,Math.round(N*i/4),'#637c89');
 logs.forEach((a,i)=>{
  const c=i?'#007662':'#d17a34',pts=a.map((v,j)=>[xx(j),yy(v)]);
  s+=stroke(pts,c,2.3)+dotAt(...pts.at(-1),3.6,c)+tag(L+175*i,16,i?'共轭梯度':'固定步长',c,'start',14,'inherit');
 });
 html('history',svg(W,H,s,'训练集 RMSE 随迭代轮次变化，横轴为轮次'));
}
function treeChart(st,mode){
 const {bus,t}=st,pt=k=>[28+k%t.L*235/t.H,19+Math.floor(k/t.L)*235/t.H],root=pt(bus.root);
 let s='';
 for(let j=0;j<t.L;j++)s+=stroke([pt(j),pt(j+t.H*t.L)],'#d5e2e5',.8)+stroke([pt(j*t.L),pt(j*t.L+t.H)],'#d5e2e5',.8);
 if(mode==='star')bus.places.forEach((p,i)=>{const [x,y]=pt(p),u=.9*(i%5-2);s+=stroke([[x,y],[x,root[1]+u],[root[0],root[1]+u],root],'#bb6726',2,'4 3',.8)});
 else for(const [a,b] of bus.edges)s+=stroke([pt(a),pt(b)],'#128c78',3.3);
 for(const k of bus.places)s+=dotAt(...pt(k),4.3,'#fff','#166b62',1.8);
 s+=dotAt(...root,7,'#e5893b','#763912',1.4)+tag(314,73,'读出节点','#436371','start',15,'inherit')+tag(314,103,bus.places.length+' 个','#143944','start',21,'inherit')+tag(314,154,'布线步数','#436371','start',15,'inherit')+tag(314,186,mode==='star'?bus.star:bus.tree,mode==='star'?'#b4671a':'#00796a','start',25);
 html('tree',svg(430,276,s,'底面线路，橙点为总节点'));
}

