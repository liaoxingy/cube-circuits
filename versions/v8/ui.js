'use strict';
const data=JSON.parse(document.getElementById('data').textContent);
const $=id=>document.getElementById(id),put=(id,html)=>$(id).innerHTML=html;
const tasks={har:'手机动作',gas:'气体跨批次',digit:'手写数字'};
const labels={cube:'基础立方体',linear:'线性岭回归',square:'加自身平方',perm:'打乱输入孔',pool0:'行均值与均方',pool:'按行汇总',poolperm:'打乱列再汇总',mlp:'原输入 MLP',xgb:'原输入 XGBoost',poolmlp:'行汇总 MLP',poolxgb:'行汇总 XGBoost',local:'时域完整版',timemix:'打乱时间',local_linear:'时域线性版',static:'去掉差分',local_mlp:'完整统计 MLP',local_xgb:'完整统计 XGBoost',eco:'时域精简版',eco_mlp:'精简统计 MLP',eco_xgb:'精简统计 XGBoost',lift_mlp:'120 项 MLP',lift_xgb:'120 项 XGBoost',tiny:'完整统计 MLP 8'};
const hues=['#384d63','#087f76','#bc5a18','#6d47ac','#275fa9','#9f3064'];
const sets={raw:['基础对照','cube','mlp','xgb','linear','perm'],summary:['按行汇总','pool','poolperm','pool0','poolmlp','poolxgb'],contacts:['邻接与平方','cube','linear','square','perm'],har:['动作识别','cube','local','mlp','xgb','eco'],full:['完整统计量','local_linear','local','local_mlp','local_xgb'],light:['精简统计量','local','eco','eco_mlp','eco_xgb'],time:['时间顺序','static','local','timemix','local_linear']};
const pct=(x,d=2)=>(100*x).toFixed(d)+'%',num=(x,d=2)=>x.toFixed(d);
const table=(headers,rows)=>'<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([hi,...row])=>'<tr class="'+(hi?'hi':'')+'">'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const opt=(v,s)=>'<option value="'+v+'">'+s+'</option>';
const group=(t,d,m)=>data.curves.filter(r=>r.task===t&&r.d===d&&r.method===m);
const first=(v,g)=>v.find(r=>r.second_low>=g/100);
const hitCount=(r,g)=>r.scores.filter(v=>v>=g/100).length;
const dot=c=>'<i style="--c:'+c+'"></i>';
const dash='<span class="off">—</span>';
let hidden=new Set();
function setup(){
 const t=$('task').value,isHar=t==='har',old=$('budget').value;
 put('mode',(isHar?['har','full','light','time','raw','summary','contacts']:['raw','summary','contacts']).map(k=>opt(k,sets[k][0])).join(''));
 $('mode').value=isHar?'har':'raw';
 put('budget',[32,64,128,256,512,1024,2048,4096].filter(n=>n<=1024||t!=='digit').map(n=>opt(n,n+' 个')).join(''));
 $('budget').value=old&&!(t==='digit'&&+old>1024)?old:'128';
 $('target').value=({gas:'60',digit:'85',har:'75'})[t];reset();
}
function reset(){hidden.clear();render()}
function render(){
 const t=$('task').value,d=+$('dim').value,g=+$('target').value,n=+$('budget').value,modes=sets[$('mode').value].slice(1);
 const show=modes.filter(k=>!hidden.has(k)),color=k=>hues[modes.indexOf(k)];
 const vs=k=>group(t,d,k),ns=vs('cube').map(r=>r.n);
 put('legend',modes.map(k=>'<button data-key="'+k+'" aria-pressed="'+!hidden.has(k)+'">'+dot(color(k))+labels[k]+'</button>').join(''));
 const mn=Math.min(...show.flatMap(k=>vs(k).map(r=>r.ba)),g/100);
 const lo=Math.max(0,Math.floor((mn-.035)*10)*10),hi=Math.min(100,10*Math.ceil(Math.max(g+3,...show.flatMap(k=>vs(k).map(r=>100*r.ba+3)))/10));
 const X=i=>62+762*i/(ns.length-1),Y=v=>22+(hi-v)*254/(hi-lo);
 let svg='<svg viewBox="0 0 868 324" width="100%" role="img" aria-label="'+tasks[t]+' '+d+' 维的学习曲线">';
 svg+='<rect x="'+(X(ns.indexOf(n))-14)+'" y="22" width="28" height="254" rx="6" fill="#eaf4f1"/>';
 for(let a=lo;a<=hi;a+=10)svg+='<path d="M62 '+Y(a)+' H824" stroke="#dfe8e7"/><text x="48" y="'+(Y(a)+4)+'" text-anchor="end" fill="#4d6369">'+a+'%</text>';
 ns.forEach((v,i)=>svg+='<text x="'+X(i)+'" y="299" text-anchor="middle" font-weight="'+(n===v?700:400)+'" fill="#36545d">'+v+'</text>');
 svg+='<text x="442" y="321" text-anchor="middle" fill="#36545d">训练样本数</text><path d="M62 '+Y(g)+' H824" stroke="#968269" stroke-dasharray="5,5"/><text x="831" y="'+(Y(g)+4)+'" fill="#7b593c">'+g+'%</text>';
 for(const k of show){
  const v=vs(k);svg+='<polyline fill="none" stroke="'+color(k)+'" stroke-width="2.6" points="'+v.map((r,i)=>X(i)+','+Y(100*r.ba)).join(' ')+'"/>';
  v.forEach((r,i)=>svg+='<circle cx="'+X(i)+'" cy="'+Y(100*r.ba)+'" r="'+(r.n===n?5:3.5)+'" fill="'+color(k)+'" stroke="white" stroke-width="1.2"><title>'+labels[k]+' · '+r.n+' 个 · '+pct(r.ba)+' · '+num(r.ms)+' ms · '+hitCount(r,g)+'/5 达标</title></circle>');
 }
 put('plot',svg+'</svg>');
 const goals=show.map(m=>[m,first(vs(m),g)]).filter(p=>p[1]).sort((a,b)=>a[1].n-b[1].n||a[1].ms-b[1].ms);
 const dataLine=goals.length?'最小达标档为 <strong>'+goals[0][1].n+'</strong> 个样本，达到这一档的模型有 '+goals.filter(p=>p[1].n===goals[0][1].n).map(p=>labels[p[0]]).join('、')+'。':'本组模型在所测档位均未达到目标。';
 put('goalInfo',tasks[t]+' · '+d+' 维 · '+g+'% 目标　'+dataLine);
 const body=show.map(k=>{
  const v=vs(k),h=first(v,g),a=v.find(r=>r.n===n);
  return [false,dot(color(k))+labels[k],h?h.n:dash,h?num(h.ms):dash,h?pct(h.ba):dash,pct(a.ba),num(100*a.sd),num(a.pred_us)];
 });
 put('tab',table(['模型','达标样本','训练 ms','达标档均值',n+' 个时均值','标准差 / 百分点','预测 μs/行'],body));
 put('complete',table(['模型','输出层前的输入项¹','达标样本','达标训练 ms',n+' 个时达标次数',n+' 个时均值',n+' 个时训练 ms'],Object.keys(labels).filter(k=>vs(k).length).map(k=>{
  const v=vs(k),h=first(v,g),a=v.find(r=>r.n===n);
  return [false,labels[k],a.width,h?h.n:dash,h?num(h.ms):dash,hitCount(a,g)+' / 5',pct(a.ba),num(a.ms)];
 }))+'<small>¹ 岭回归为读出层输入项数，神经网络与树为送入分类器前的特征数。</small>');
}
function overview(){
 const a=[];
 for(const [t,targets] of Object.entries({har:[60,75,75],gas:[60,60,60],digit:[80,90,85]})){
  [10,50,100].forEach((d,i)=>{
   const g=targets[i],cell=m=>{
    const v=group(t,d,m),h=first(v,g);
    return !v.length?'不适用':h?h.n+' / '+num(h.ms):dash;
   };
   a.push([t==='har'&&d===100,tasks[t],d,g+'%',...['cube','mlp','xgb','local','eco','linear'].map(cell)]);
  });
 }
 put('matrixTab',table(['任务','维数','目标','基础版','原输入 MLP','原输入 XGBoost','时域完整版','时域精简版','线性岭回归'],a));
 const toy={mixed:'三类混频均值',pair:'和频与差频',chain:'两次混频',both:'两级叠加',outside:'连续变频',smooth:'低频平滑',hinge:'分段线性',all:'全部均值'};
 put('toyTab',table(['题型','仅线性','加交汇 xy','两级交汇','加平方和 xy','前版含频率'],data.toy.map(r=>[r.task==='mixed',toy[r.task],...['linear','contact','cascade','grid','frequency'].map(k=>num(r[k],4))])));
 put('sub',table(['模型','官方拆分','分组均值','第 1 折','第 2 折','第 3 折','第 4 折','第 5 折'],[...data.subject].sort((a,b)=>b.fold_mean-a.fold_mean).map(r=>[['local','eco'].includes(r.method),labels[r.method],...[r.official,r.fold_mean,...r.per_fold].map(v=>pct(v))])));
}
function power(){
 const md=$('powerMode').value,path=$('treeMode').value==='path',f=+$('rate').value;
 const v=data.energy.filter(r=>r.mode===md),dyn=r=>(path&&r.path!=null?r.path:r.dyn_nJ),max=Math.max(...v.map(dyn));
 const pu=f>1000?'mW':f===1000?'μW':'nW',div=pu==='mW'?1e6:pu==='μW'?1e3:1;
 put('powerTab',table(['模型','训练窗口','浮点均值','定点均值','定点误差','定点达标','动态能耗 nJ','动态功率 '+pu],v.sort((a,b)=>dyn(a)-dyn(b)).map(r=>{
  const e=dyn(r);return [['local','eco','local_linear'].includes(r.method),labels[r.method],r.n,pct(r.fp),pct(r.fixed),pct(1-r.fixed),r.pass_count+'/5','<div class="bar" style="--x:'+100*e/max+'%">'+num(e)+'</div>',num(e*f/div)];
 })));
 const q=k=>v.find(r=>r.method===k),a=q(md==='80'?'local_linear':'eco'),b=q(md==='80'?'local_mlp':'eco_mlp'),c=q('xgb');
 put('powerInfo',labels[a.method]+'每次约 '+num(dyn(a))+' nJ，较'+labels[b.method]+'低 '+num(100*(1-dyn(a)/dyn(b)),1)+'%。原输入 XGBoost 在'+(path?'仅走命中路径':'所有节点并行求值')+'的假设下为 '+num(dyn(c))+' nJ。'+(path?'这套路径估算没有计入节点寻址和存储访问。':'切换树执行方式可查看结论的敏感性。'));
}
put('target',Array.from({length:10},(_,i)=>opt(50+5*i,50+5*i+'%')).join(''));
$('task').onchange=setup;$('mode').onchange=reset;
for(const k of ['dim','target','budget'])$(k).onchange=render;
for(const k of ['powerMode','treeMode','rate'])$(k).onchange=power;
$('legend').onclick=e=>{
 const k=e.target.closest('button')?.dataset.key;
 if(!k)return;
 if(hidden.has(k))hidden.delete(k);else if(hidden.size<sets[$('mode').value].length-2)hidden.add(k);
 render()
};
setup();overview();power();
