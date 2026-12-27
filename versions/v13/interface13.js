'use strict';
const el=id=>document.getElementById(id),D=JSON.parse(el('data').textContent),get=id=>el(id).value,put=(id,str)=>el(id).innerHTML=str;
const titles={share:'V13 宽版',grow:'V13 全程版',shareS:'V13 标准版',quick:'V13 短程 A',long:'V13 短程 B',mid:'V13 短程 C',slim:'V13 短程 D',wide:'V12 宽版',local:'V12 标准版',light:'V11 轻度',single:'V11 单次读出',all:'全特征岭回归'};
const order=Object.keys(titles),labels=['行走','上楼','下楼','坐姿','站立','躺卧'],axes=['Ax','Ay','Az','Gx','Gy'],states=['活跃','浅睡','深睡','恢复后活跃','未部署'];
const f=(v,d=2)=>Number(v).toFixed(d),pct=(v,d=2)=>f(v*100,d)+'%',sg=(v,d=2)=>(v>0?'+':'')+f(v,d),delta=(a,b)=>100*(a/b-1);
const diff=(a,b)=>Math.abs(delta(a,b))<.05?'持平':'<b class="'+(a<b?'save':'loss')+'">'+(a<b?'减少 ':'增加 ')+f(Math.abs(delta(a,b)),1)+'%</b>';
const row=(a,c='')=>'<tr class="'+c+'">'+a.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
const card=(h,v,d)=>'<div class="box"><span>'+h+'</span><strong>'+v+'</strong><b>'+d+'</b></div>';
function choose(id,vals,d,formatter=x=>x){
 put(id,vals.map(v=>'<option value="'+v+'">'+formatter(v)+'</option>').join(''));
 el(id).value=String(vals.includes(d)?d:vals[0]);
}
const selected=()=>get('method'),ref=()=>get('ref'),goal=()=>+get('goal'),cls=k=>k===selected()?'pick':k===ref()?'ref':'';
const target=k=>D.targets.find(r=>r.k===k&&r.goal===goal());
const slot=k=>D.slots.find(r=>r.k===k&&r.goal===goal());
const available=()=>order.filter(target);
const selectedRow=()=>target(selected());
const bySize=k=>D.sets.find(r=>r.k===k&&r.n===+get('size'));
function rebuild(){
 const ks=available();choose('method',ks.filter(k=>titles[k].startsWith('V13')),selected()||'share',k=>titles[k]);
 choose('ref',ks.filter(k=>!titles[k].startsWith('V13')),ref()||'wide',k=>titles[k]);refresh()
}
function header(){
 const a=selectedRow(),b=target(ref()),m=get('clock');
 put('mainSummary','<strong>'+titles[a.k]+' 对比 '+titles[b.k]+'</strong>　以 '+a.n+' 和 '+b.n+' 个训练窗口达标，平均平衡准确率为 '+pct(a.ba)+' 和 '+pct(b.ba)+'。训练交汇求值'+diff(a.cells,b.cells)+'。每窗口动态能耗'+diff(a.energy,b.energy)+'。');
 put('top',card('每窗口激活交汇',f(a.avg)+' 个',diff(a.avg,b.avg))+card('单次训练',f(a[m])+' ms',diff(a[m],b[m]))+card('估算推理功耗',f(a.power)+' µW',diff(a.power,b.power)));
 put('first',order.map(k=>{
    const r=target(k);
    if(!r)return '<tr class="dim"><td>'+titles[k]+'</td><td colspan="9">未达标　最好 '+Math.max(...D.sets.filter(z=>z.k===k).map(z=>z['hits'+goal()]))+' / 20 次</td></tr>';
    return row([titles[k],r.n,pct(r.ba),r['hits'+goal()]+' / 20',f(r.avg),f(r.installed),f(r.cells,0),f(r[m]),f(r.energy),f(r.power)],cls(k));
 }).join(''));
 const z=D.pairs.find(r=>r.k===a.k&&r.ref===b.k&&r.goal===goal());
 put('interval','固定这两个训练档，训练种子配对重抽的 95% 区间涵盖平均精度差 '+sg(z.baLo)+' 至 '+sg(z.baHi)+' 个百分点，训练时间变化 '+sg(z[m+'Lo'],1)+'% 至 '+sg(z[m+'Hi'],1)+'%，估算功耗变化 '+sg(z.powerLo,1)+'% 至 '+sg(z.powerHi,1)+'%。不含电路参数及受试者变动。');
}
function bars(data,tone=''){
 const max=Math.max(...data.map(b=>Math.abs(b[1])),.000001);
 return data.map(([h,x])=>'<div class="energy"><span>'+h+'</span><div class="rail"><i class="'+tone+'" style="width:'+f(100*Math.abs(x)/max,3)+'%"></i></div><b>'+f(x,3)+'</b></div>').join('');
}
function scenario(){
 const a=selectedRow(),records=D.sens.filter(r=>r.k===a.k&&r.goal===goal()&&r.profile===get('profile')&&r.order===get('order')&&r.policy===get('policy')),r=records.find(v=>v.rate===+get('rate')),u=D.replay.profiles[get('profile')];
 put('scenarioName','本节使用 '+titles[a.k]+'，训练窗口 '+a.n+' 个。对照为相同网络、相同预测，仅使用时钟门控。下列四项只影响本节。');
 put('powerMsg','平均总功耗从 <strong>'+f(r.basePower,3)+'</strong> 变为 <strong>'+f(r.power,3)+' µW</strong>，'+diff(r.power,r.basePower)+'。平均有 '+f(r.deep)+' 个区域处于深睡，占已部署区域的 '+pct(r.deepFrac)+'。');
 put('ledger',bars([['初始漏电',a.static],['深睡扣除',-r.gross],['控制与备份',r.backup],['剩余漏电',r.leak],['动态功耗',r.rate*r.energy/1000],['合计',r.power]]));
 put('cycle','平均每个窗口恢复 '+f(r.ups,3)+' 次，读取 '+f(r.bits,1)+' 位参数。');
 put('energy',bars([['原计算与门控',a.nJ],['深睡判断',r.controller],['切断供电',r.entry],['重新充电',r.rise],['恢复参数',r.restore],['合计',r.energy]],'gold'));
 put('transition','单位为 nJ / 窗口。相对只浅睡，单次动态能耗'+diff(r.energy,a.nJ)+'。');
 put('delays',card('需要等待的窗口',pct(r.delayed),'额外延迟，不含分类计算')+card('均摊等待',f(r.lat,3)+' µs','全部窗口的平均值')+card('等待 P99',f(r.p99,2)+' µs','峰值 '+f(r.worst,2)+' µs'));
 put('assume','深睡残余漏电 '+pct(u.residual,0)+'，供电电容取逻辑负载的 '+f(u.rail,2)+' 倍，限流 '+u.current+' mA。32 位总线 '+u.bus+' MHz，每位恢复 '+u.pjbit+' pJ。每区常开控制 '+f(1000*u.static,1)+' nW，备份每位 '+u.keep+' pW。');
 put('curve',records.map(x=>row([x.rate===.78125?'0.78':x.rate,f(x.basePower,3),f(x.power,3),diff(x.power,x.basePower),pct(x.deepFrac),f(x.lat,3),f(x.p99)],x===r?'pick':'')).join(''));
}
function periodic(){
 const a=slot(selected()),b=slot(ref());
 put('slotMsg',titles[a.k]+' 按需恢复后为 <strong>'+f(a.zoned,3)+' µW</strong>，相对 '+titles[b.k]+' 整块恢复的 '+f(b.coarse,3)+' µW，功耗'+diff(a.zoned,b.coarse)+'。相对自身整块恢复'+diff(a.zoned,a.coarse)+'。');
 put('slotRows',available().map(k=>{
   const r=slot(k);return row([titles[k],f(r.coarse,3),titles[k].startsWith('V13')?'按区恢复':'整块恢复',f(r.zoned,3),f(r.delay),f(r.p99)],cls(k))
 }).join(''));
}
function fixed(){
 const a=bySize(selected()),b=bySize(ref()),r=selectedRow(),m=get('clock'),d=m==='native'?r.nativeD:r.denseTime;
 put('training','在 '+a.n+' 个窗口时，'+titles[a.k]+' 比 '+titles[b.k]+' 的平均精度变化 '+sg(100*(a.ba-b.ba))+' 个百分点，训练交汇求值'+diff(a.cells,b.cells)+'。'+(d?'在上方达标的 '+r.n+' 档，同样的结构若先算全部交汇再屏蔽，耗时 '+f(d)+' ms。按需算的耗时为 '+f(r[m])+' ms。':''));
 put('fixed',order.map(k=>{
   const t=bySize(k);return row([titles[k],pct(t.ba),t.cv===null?'—':pct(t.cv),f(t.probes,1),f(t.cells,0),pct(1-t.cells/t.dense,1),f(t.first),f(t.power)],cls(k))
 }).join(''));
}
let view,i=0;
function render(j){
 i=Math.max(0,Math.min(D.replay.truth.length-1,+j));el('pos').value=i;
 el('back').disabled=i===0;el('next').disabled=i===D.replay.truth.length-1;
 let left=Math.max(0,Math.min(i-15,D.replay.truth.length-32)),wait=0,count=0,bits=0;
 const v=view,R=D.replay;
 put('matrix',v.lanes.map((a,h)=>'<b>'+axes[h]+'</b>'+Array.from({length:32},(_,q)=>{
   const p=left+q;return '<button class="s'+a.state[p]+'" data-window="'+p+'" aria-label="'+axes[h]+' 窗口 '+(p+1)+' '+states[+a.state[p]]+'" aria-pressed="'+(p===i)+'"></button>';
 }).join('')).join(''));
 put('zone',v.lanes.map((a,h)=>{
   const u=+a.state[i],act=u===0||u===3?v.counts[h]:0;count+=act;
   const amt=u===3?a.bits:0,t=u===3?a.dt:0;wait+=t;bits+=amt;
   return row([axes[h],f(v.diff[i][h]/1024,3),states[u],act+' / '+v.counts[h],amt,f(t,3)],u===3?'ref':u===0?'pick':'');
 }).join(''));
 put('now','受试者 '+R.subject[i]+'，窗口 '+(i+1)+' / '+R.truth.length+'，动作为 '+labels[R.truth[i]]+'，预测为 '+labels[v.pred[i]]+'。<br>激活 <strong>'+count+' / '+v.counts.reduce((s,x)=>s+x,0)+'</strong> 个交汇，恢复 <strong>'+bits+' 位</strong>，合计额外等待 <strong>'+f(wait,3)+' µs</strong>。');
}
function loadView(){
 view=D.replay.views.find(r=>r.goal===goal()&&r.k===selected());
 put('replayName',titles[view.k]+'，训练窗口 '+view.n+' 个。固定种子 46201，按文件原序，参考档每秒 10 次，采用空闲历史策略。每列代表一个窗口，可点按选择。');
 render(view.peak)
}
function refresh(){header();scenario();periodic();fixed();loadView()}
choose('size',D.sizes,768);put('legend',states.map((x,j)=>'<span><i class="s'+j+'"></i>'+x+'</span>').join(''));
el('goal').onchange=rebuild;el('method').onchange=refresh;
el('ref').onchange=()=>{header();periodic();fixed()};el('clock').onchange=()=>{header();fixed()};
for(const id of ['rate','policy','order','profile'])el(id).onchange=scenario;
el('size').onchange=fixed;el('pos').oninput=()=>render(+get('pos'));
el('back').onclick=()=>render(i-1);el('next').onclick=()=>render(i+1);el('peak').onclick=()=>render(view.peak);
el('revive').onclick=()=>{const N=D.replay.truth.length;for(let q=1;q<=N;q++){const p=(i+q)%N;if(view.lanes.some(u=>u.state[p]==='3'))return render(p)}};
el('matrix').onclick=e=>{const b=e.target.closest('button[data-window]');if(b)render(+b.dataset.window)};
rebuild();
