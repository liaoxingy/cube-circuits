'use strict';
const $=id=>document.getElementById(id), D=JSON.parse($('data').textContent);
const name={local:'V12 标准',wide:'V12 宽版',lean:'V12 精简',expert:'V12 标准加强',leanx:'V12 精简加强',widex:'V12 宽版加强',gateonly:'仅基础修正',bare:'仅标记',trim:'V12 无标记',light:'V11 轻度',v11:'V11 标准',single:'V11 单次读出',foldwide:'V10 折叠宽版',v10:'V10 标准',all:'全特征岭回归',allgate:'全特征加早退'};
const order=['wide','local','lean','widex','expert','leanx','trim','light','v11','single','foldwide','v10','all','allgate','gateonly','bare'];
const acts=['行走','上楼','下楼','坐姿','站立','躺卧'],axes=['Ax','Ay','Az','Gx','Gy'];
const put=(id,s)=>$(id).innerHTML=s,get=id=>$(id).value;
function choose(id,items,d,fn=String){put(id,items.map(i=>'<option value="'+i+'">'+fn(i)+'</option>').join(''));$(id).value=String(items.includes(d)?d:items[0])}
const f=(x,d=2)=>Number(x).toFixed(d),pct=x=>f(100*x)+'%',sg=(x,d=2)=>(x>0?'+':'')+f(x,d),label=k=>name[k];
const watts=x=>x.leak+energy(x)*get('rate')/1000,extra=x=>x.wakes*get('extra'),energy=x=>x.nJ+extra(x);
const row=(k,n)=>D.rows.find(u=>u.k===k&&u.n===+n);
const cells=a=>a.map(v=>'<td>'+v+'</td>').join('');
function change(x,y){
 if(!y)return '无法比较';
 let d=100*(x/y-1);
 return Math.abs(d)<.05?'基本不变':'<span class="'+(d<0?'save':'loss')+'">'+(d<0?'减少':'增加')+f(Math.abs(d),1)+'%</span>';
}
function bars(a,b,unit,title){
 const mx=Math.max(a,b,.0001);
 const one=(x,h,c)=>'<div class="mini"><span>'+h+'</span><div class="line"><span class="bar '+c+'" style="width:'+f(100*x/mx)+'%"></span></div><b>'+f(x)+' '+unit+'</b></div>';
 return '<div class="meter"><div class="meterhead"><span>'+title+'</span><strong>'+change(a,b)+'</strong></div>'+one(a,'比较','')+one(b,'参照','c')+'</div>';
}
const current=()=>get('track')==='alt'?D.adjusted:D.rows;
const getPairs=()=>get('track')==='alt'?D.altpairs:D.pairs;
function modes(){
 const kinds=order.filter(k=>D.trace.views.some(r=>r.track===get('track')&&r.k===k));
 for(const id of ['traceKind','detailKind'])choose(id,kinds,get(id)||'wide',label);
 const pairs=getPairs().filter(b=>b.n===D.levels[0]);
 choose('pair',pairs.map((b,i)=>i),2,i=>name[pairs[i].k]+' 对比 '+name[pairs[i].ref]);
 const alpha=get('track')==='alt'?'0.01':'0.03';
 put('trackLabel','当前读出正则参数为 '+alpha+'。');put('fixedLabel','当前读出正则参数为 '+alpha+'。');
 selectTrace();
 const ks=order.filter(k=>current().some(x=>x.k===k));
 choose('methodA',ks.filter(k=>['wide','local','lean','widex','expert','leanx','trim'].includes(k)),get('methodA')||'wide',label);
 choose('methodB',ks,get('methodB')||'light',label);show();
}
function show(){
 const pass=r=>r.scores.filter(x=>x>=+get('goal')/100).length;
 const pick=k=>current().find(x=>x.k===k&&pass(x)>=+get('pass'));
 const timed=get('track')==='alt'&&+get('pass')===16&&[84,85].includes(+get('goal'));
 const t=r=>timed?D.matched.find(q=>q.goal===+get('goal')&&q.k===r.k&&q.n===r.n).ms:r.ms;
 put('timing',timed?'本表训练耗时按模型和样本量同时交错复测，每个种子 11 次。':'本表使用全档位计时，每个种子 3 次。');
 const u=get('methodA'),v=get('methodB'),a=pick(u),b=pick(v);
 const ks=order.filter(k=>current().some(x=>x.k===k));
 put('targetRows',ks.map(k=>{
  const r=pick(k);
  const first='<tr class="'+(k===u?'key':k===v?'ref':!r?'dim':'')+'"><td>'+name[k]+'</td>';
  if(!r)return first+'<td colspan="8">未达标　最多 '+Math.max(...current().filter(x=>x.k===k).map(pass))+' / 20 次</td></tr>';
  return first+cells([r.n,pct(r.ba),pass(r)+' / 20',f(r.avg),f(r.installed),f(t(r)),f(energy(r)),f(watts(r))])+'</tr>';
 }).join(''));
 const ok=ks.map(pick).filter(Boolean);
 if(ok.length){
  const best=fn=>ok.reduce((a,b)=>fn(a)<=fn(b)?a:b),p=best(watts),g=best(r=>r.avg),w=best(t);
  put('lowest','在 '+ok.length+' 个达标方案中，平均交汇激活最少的是 '+name[g.k]+'（'+f(g.avg)+' 个），训练最快的是 '+name[w.k]+'（'+f(t(w))+' ms），估算总功耗最低的是 '+name[p.k]+'（'+f(watts(p))+' µW）。');
 }else put('lowest','当前门槛下，没有通过的模型。');
 put('break','');
 if(a&&b){
  const h=1000*(a.leak-b.leak)/(energy(b)-energy(a));
  const timing=timed?'首轮全档位计时为 '+f(a.ms)+' 和 '+f(b.ms)+' ms，复测为 '+f(t(a))+' 和 '+f(t(b))+' ms。':'';
  const pair=timed&&D.bounds.find(z=>z.k===u&&z.ref===v&&z.goal===+get('goal'));
  const interval=pair?'固定表中两个训练档，按同一训练种子配对重抽，平衡准确率差的 95% 区间为 '+sg(pair.qbaLo)+' 至 '+sg(pair.qbaHi)+' 个百分点。':'';
  put('break',interval+timing+(Number.isFinite(h)&&h>0&&h<1e6?'当前假设下两者功耗约在每秒 '+f(h,1)+' 次推理时相等，频率更高时 '+name[energy(a)<energy(b)?u:v]+' 的功耗较低。':''));
  put('verdict','<strong>'+name[u]+' 对比 '+name[v]+'</strong>　平均平衡准确率相差 '+sg(100*(a.ba-b.ba))+' 个百分点。训练窗口从 '+b.n+' 变为 '+a.n+'，平均激活从 '+f(b.avg)+' 变为 '+f(a.avg)+'，单次动态能耗'+change(energy(a),energy(b))+'。');
  put('legend','<span><i></i>比较　'+name[u]+'</span><span><i class="b"></i>参照　'+name[v]+'</span><span class="note">每组从零起算，尺度独立。</span>');
  put('bars',bars(a.avg,b.avg,'个','交汇激活')+bars(t(a),t(b),'ms','训练时间')+bars(watts(a),watts(b),'µW','推理功耗'));
 }else{
  put('verdict',[!a?name[u]:'',!b&&u!==v?name[v]:''].filter(q=>q).join('、')+' 在九个训练档中均未满足要求，不能计算同门槛降幅。');
  put('bars','');put('legend','');
 }
 bill();fixed();
}
function bill(){
 const base=row(get('detailKind'),get('n')),z=current().find(q=>q.n===base.n&&q.k===base.k);
 const r={...base,...(z||{})},e=energy(r),control=r.overhead+extra(r);
 put('expense','<strong>'+name[r.k]+' · '+r.n+' 个训练窗口 · 正则参数 '+(r.alpha||'0.03')+'</strong>　平均唤醒 '+f(r.zones)+' 个交汇区，参与计算的交汇节点为 '+f(r.avg)+' 个，另有 15 项基础统计。控制与分区开销为 '+f(control,3)+' nJ，占本次动态能耗的 '+pct(control/e)+'。');
 const items=[['计算与读出',r.work],['局部比较',r.detect],['使能与开关',r.enable],['选择与隔离',r.select],['标记偏置',r.flag],['分区累加',r.join],['假设的额外开销',extra(r)],['合计',e]];
 put('costs',items.map(([lab,n],i)=>'<tr class="'+(i===items.length-1?'key':'')+'">'+cells([lab,f(n,4),pct(n/e)])+'</tr>').join(''));
 put('distribution',r.per_classes.map((x,i)=>'<div class="perf"><span>'+acts[i]+'</span><div class="line"><span class="bar" style="width:'+f(100*x/Math.max(1,r.installed))+'%"></span></div><span class="num">'+f(x)+' 个</span></div>').join(''));
 put('idle','平均常驻 '+f(r.installed)+' 个交汇节点。'+pct(r.idle)+' 的测试窗口跳过全部交汇。全部窗口的激活数 P90 为 '+r.p90+'。');
 put('standby','每窗口平均有 '+f(r.wakes,3)+' 个使能信号由关变开。计入使能项的开关转换增量约为 '+f(r.transition*1000,3)+' pJ / 窗口。总漏电 '+f(r.leak,3)+' µW，包括控制电路 '+f(r.standby,3)+' µW。在每秒 '+get('rate')+' 次推理时，动态功耗 '+f(e*get('rate')/1000,4)+' µW，总功耗 '+f(watts(r),3)+' µW。');
}
function fixed(){
 const visible=current().filter(r=>r.n===+get('fixedSize'));
 const n=+get('fixedSize'),b=getPairs().filter(r=>r.n===n)[+get('pair')],x=visible.find(a=>a.k===b.k),y=visible.find(a=>a.k===b.ref);
 put('diff','<strong>'+name[x.k]+' 对比 '+name[y.k]+'</strong>　平衡准确率变化 '+sg(b.qba)+' 个百分点，配对重抽 95% 区间为 '+sg(b.qbaLo)+' 至 '+sg(b.qbaHi)+'。单次动态能耗'+change(energy(x),energy(y))+'，推理功耗'+change(watts(x),watts(y))+'。');
 put('compare',order.filter(k=>visible.some(a=>a.k===k)).map(k=>{const r={...row(k,n),...visible.find(a=>a.k===k)};return '<tr class="'+(k===x.k?'key':k===y.k?'ref':'')+'">'+cells([name[k],pct(r.ba),get('track')==='alt'||r.hold===null?'—':pct(r.hold),f(r.avg),r.p90,pct(r.idle),f(r.mult,1),f(r.ms),f(watts(r))])+'</tr>'}).join(''));
}
let idxs=[],view,slot=0;
const trace=D.trace;
const mask=(r,i)=>r.d[i].map(q=>q>=trace.cut);
const count=(r,i)=>mask(r,i).reduce((s,x,j)=>s+(x?r.counts[j]:0),0);
function selectTrace(){
 view=trace.views.find(z=>z.track===get('track')&&z.k===get('traceKind')&&z.n===+get('traceN'));
 idxs=trace.truth.map((y,i)=>get('action')==='-1'||+get('action')===y?i:-1).filter(i=>i>=0);
 $('index').max=idxs.length-1;
 const mx=view.counts.reduce((x,y)=>x+y,0);
 $('mixed').disabled=!idxs.some(i=>count(view,i)>0&&count(view,i)<mx);
 draw(Math.min(slot,idxs.length-1));
}
function draw(i){
 slot=Math.max(0,Math.min(i,idxs.length-1));$('index').value=slot;
 $('back').disabled=slot===0;$('forward').disabled=slot===idxs.length-1;
 const j=idxs[slot],flags=mask(view,j),h=view.d[j],m=view.counts,c=count(view,j),C=m.reduce((x,y)=>x+y,0);
 put('scene','受试者 '+trace.subject[j]+'　·　窗口 '+(j+1)+' / '+trace.truth.length+'<br>实际为 <strong>'+acts[trace.truth[j]]+'</strong>，预测为 <strong>'+acts[view.p[j]]+'</strong>。<br>激活 <strong>'+c+' / '+C+'</strong> 个交汇节点。');
 let start=Math.min(idxs.length-24,Math.max(0,slot-11));
 put('frames',idxs.slice(start,start+24).map((id,p)=>{let a=count(view,id);return '<button data-place="'+(p+start)+'" class="'+(!a?'f0':a===C?'f2':'f1')+'" aria-label="窗口 '+(id+1)+' 激活 '+a+' 个" aria-pressed="'+(p+start===slot)+'">'+a+'</button>'}).join(''));
 const scale=Math.max(420,...h)*1.03;
 put('channels',h.map((q,z)=>'<div class="chan"><b>'+axes[z]+'</b><div class="trackbar"><i class="'+(flags[z]?'':'low')+'" style="width:'+f(100*q/scale)+'%"></i><em style="left:'+f(100*trace.cut/scale)+'%"></em></div><span class="num">'+f(q/1024,3)+'</span><span class="num '+(flags[z]?'on':'off')+'">'+(flags[z]?m[z]:0)+' / '+m[z]+'</span></div>').join(''));
 put('state','本窗口 '+flags.filter(x=>x).length+' 个局部判断为开。每区独立比较，线条按本窗口最大值缩放。若该区未保留节点，打开标记也不会产生交汇运算。');
}
function mixed(){
 const C=view.counts.reduce((x,y)=>x+y,0);
 for(let j=1;j<=idxs.length;j++){const p=(slot+j)%idxs.length,t=count(view,idxs[p]);if(t>0&&t<C){draw(p);return}}
}
choose('goal',Array.from({length:12},(_,i)=>78+i),84,x=>x+'%');
choose('n',D.levels,768);choose('fixedSize',D.levels,1024);
choose('action',[-1,0,1,2,3,4,5],-1,x=>x===-1?'全部动作':acts[x]);
$('track').onchange=modes;
for(const id of ['methodA','methodB','goal','pass','rate','extra'])$(id).onchange=show;
$('n').onchange=$('detailKind').onchange=bill;
$('pair').onchange=$('fixedSize').onchange=fixed;
$('traceKind').onchange=$('traceN').onchange=selectTrace;
$('action').onchange=()=>{slot=0;selectTrace()};
$('index').oninput=()=>draw(+get('index'));
$('back').onclick=()=>draw(slot-1);$('forward').onclick=()=>draw(slot+1);$('mixed').onclick=mixed;
$('frames').onclick=e=>{const b=e.target.closest('button[data-place]');if(b)draw(+b.dataset.place)};
modes();mixed();

