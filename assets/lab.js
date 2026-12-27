'use strict';
const D=window.cubeData, $=id=>document.getElementById(id);
let en=new URLSearchParams(location.search).get('lang')==='en';
const L=(zh,eng)=>en?eng:zh;
const teal='#00796f', clay='#ba4822';
const labels=[
 ['线路与反馈','Wiring and feedback','线路'],['非线性预测','Nonlinear prediction','线路'],
 ['记忆与频率','Memory and frequency','线路'],['空间混频','Spatial mixing','线路'],
 ['受限资源','Resource limits','线路'],['定点电路','Fixed-point circuits','硬件'],
 ['真实数据','Real datasets','学习'],['分层读出','Cascaded readout','分层学习'],
 ['自主生长','Growth','自主生长'],['生存成本','Survival costs','生存成本'],
 ['动态唤醒','Wake-up','动态唤醒'],['分级休眠','Sleep levels','分级休眠'],
 ['局部持续学习','Online updates','局部持续学习'],['无岭回归的局部更新','Ridge-free updates','零岭回归持续学习']
];
function options(key,pairs,prev){
  $(key).replaceChildren(...pairs.map(([value,text])=>new Option(text,value)));
  $(key).value=prev;
}
function fill(){
  document.documentElement.lang=L('zh-CN','en');
  document.title=L('立方体线路实验室','Experiment explorer')+' · Cube Circuits';
  $('language').textContent=L('English','中文');
  $('demo').textContent=L('体验早期立方体 ↗','Try the early cube ↗');
  $('demo').href='origin.html?lang='+L('zh','en');
  $('title').textContent=L('识别一个动作，需要多少条线路？','How much circuitry does one prediction need?');
  $('lead').textContent=L('用五路手机传感器信号区分六种动作。V15 紧凑版每区最多保留 9 个交汇，按输入选择要计算的部分。更换基线或训练预算，比较精度、训练时间和推理功耗。','Five phone sensor channels, six activities. V15 compact keeps up to nine contacts per region and activates them on demand. Change the baseline and budget to see where it helps.');
  $('baseline').textContent=L('对照方法','BASELINE');
  $('budget').textContent=L('训练预算','TRAINING BUDGET');
  $('frequency').textContent=L('每秒推理窗口数','WINDOWS / S');
  options('ref',Object.keys(D.labels).filter(k=>k!=='mini3').map(k=>[k,D.labels[k][+en]]),$('ref').value||'moments');
  options('group',[['fixed',L('固定 768 窗','Fixed at 768 windows')],['target',L('首次达到 84% · 至少 80/100 次','First ≥84% on ≥80/100 draws')]],$('group').value||'fixed');
  $('curve-title').textContent=L('达到 84% 有多稳定？','How often does it reach 84%?');
  $('curve-text').textContent=L('每个点是 100 次训练抽样中达标的次数。虚线是 80 次。种子改变训练集，测试集始终为另外 9 人的 2,947 个窗口。','Each point counts passes among 100 training draws. The dashed line marks 80 passes. The same 2,947 windows from nine held-out participants are used every time.');
  $('axis').textContent=L('训练窗口数 · 各测试档位等距排列','Training windows · equally spaced tested sizes');
  $('risk-title').textContent=L('同样的数据，换个顺序','Same windows, different order');
  $('risk-text').textContent=L('V15 紧凑三反馈，固定 768 窗。最初 128 窗不动，将其余 640 窗按人排列后，达标次数明显下降。','V15 compact ×3 at 768 windows. Keep the first 128 fixed and group the other 640 by participant. The pass count drops sharply.');
  $('risk').innerHTML=[[L('混合顺序','Mixed order'),97,85.39,teal],[L('按人排列','Grouped by participant'),38,83.68,clay]].map(([s,h,b,c])=>'<label>'+s+' · '+b+'% BA<b>'+h+'/100</b></label><div><i class="bar" style="width:'+h+'%;background:'+c+'"></i></div>').join('');
  $('archive').textContent=L('沿着实验过程继续探索','Explore the experiments');
  $('about').textContent=L('以下是各版原始中文离线实验室。v1 的思想实验见项目文档，最早可运行版本是 v2。','Historical labs below use Chinese controls. The bilingual project guides explain each version. V1 is documented as a thought experiment.');
  $('labs').innerHTML=labels.map(([z,e,name],i)=>'<a href="versions/v'+(i+2)+'/立方体'+name+'实验室_v'+(i+2)+'.html"><b>V'+String(i+2).padStart(2,'0')+'</b>'+L(z,e)+'</a>').join('');
  refresh();
}
function refresh(){
  const ks=['mini3',$('ref').value],f=$('rate').value,match=$('group').value==='target';
  const a=ks.map(k=>D.records.find(r=>r.k===k&&(match?r.target:r.n===768)));
  const colors=[teal,clay];
  $('legend').innerHTML=a.map((r,i)=>'<span style="color:'+colors[i]+'"><i style="background:'+colors[i]+'"></i>'+D.labels[r.k][+en]+' · '+r.n+L(' 窗',' windows')+' · '+r.pubs+L(' 次发布',' snapshots')+'</span>').join('');
  const cards=[[L('平衡准确率','Balanced accuracy'),r=>r.ba,2,'%',100],[L('CPU 累计训练时间','Cumulative CPU fit'),r=>r.ms,2,' ms'],[L('估算推理功耗','Modeled inference'),r=>r.power[f],3,' µW']];
  $('stats').innerHTML=cards.map(([s,key,d,u,cap],j)=>{
    const vals=a.map(key), max=cap||Math.max(...vals),delta=j?100*(vals[0]/vals[1]-1):vals[0]-vals[1];
    const diff=(Math.abs(delta)<.005?'≈0':(delta>0?'+':'−')+Math.abs(delta).toFixed(2))+(j?'%':L(' 个百分点',' pp'));
    return '<section class="panel"><h3>'+s+'</h3>'+vals.map((v,i)=>'<div class="pair"><i style="background:'+colors[i]+';width:'+100*v/max+'%"></i><b style="color:'+colors[i]+'">'+v.toFixed(d)+u+'</b></div>').join('')+'<small>'+L('相对对照组 ','V15 vs baseline ')+diff+'</small></section>';
  }).join('');
  $('note').textContent=L('精度为 100 个训练种子的六类平均召回率。单线程 CPU 时间与 SKY130 HD 电路估计来自另 20 个种子。功耗仅覆盖部署后的计算块，不含训练、整机和传感器。','Accuracy is mean recall across six classes, averaged over 100 training seeds. Single-thread CPU measurements and SKY130 HD estimates use 20 other seeds. Power covers the deployed compute block only, excluding training, sensors and the rest of the device.');
  const x=i=>42+i*66,y=v=>201-v*1.75;
  const ticks=[0,40,80,100].map(v=>'<path d="M42 '+y(v)+'H573" stroke="'+(v===80?'#617b78':'#d5dfdb')+'" stroke-dasharray="'+(v===80?'5 4':'none')+'"/><text x="35" y="'+(y(v)+5)+'" text-anchor="end">'+v+'</text>').join('');
  const axis=D.sizes.map((s,i)=>'<text x="'+x(i)+'" y="227" text-anchor="middle">'+s+'</text>').join('');
  const lines=ks.map((k,i)=>{
    let p=D.sizes.map((s,j)=>[x(j),y(D.curves[k][s][1]),s,D.curves[k][s][1]]);
    return '<polyline points="'+p.map(t=>t[0]+','+t[1]).join(' ')+'" fill="none" stroke="'+colors[i]+'" stroke-width="3" '+(i?'stroke-dasharray="7 3"':'')+'/>'+p.map(([xx,yy,n,h])=>'<circle fill="'+colors[i]+'" stroke="white" stroke-width="1.3" cx="'+xx+'" cy="'+yy+'" r="'+(n===a[i].n?6.8:4.4)+'"><title>'+D.labels[k][+en]+' · '+n+' → '+h+'/100</title></circle>').join('');
  }).join('');
  const desc=ks.map(k=>D.labels[k][+en]+' '+D.sizes.map(s=>s+' → '+D.curves[k][s][1]).join(', ')).join(' / ');
  $('plot').innerHTML='<svg viewBox="0 0 607 243" role="img" aria-label="'+desc+'">'+ticks+axis+lines+'</svg>';
}
$('language').addEventListener('click',()=>{en=!en;fill()});
for (let k of ['ref','group','rate']) $(k).addEventListener('change',refresh);
fill();

