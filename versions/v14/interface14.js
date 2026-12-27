'use strict';
const el=id=>document.getElementById(id),get=id=>el(id).value,put=(id,s)=>el(id).innerHTML=s;
const D=JSON.parse(el('data').textContent),titles={
 compact:'V14 紧凑版',guard:'V14 常规版',short:'V14 短训练版',pure:'V14 纯局部 8',tiny:'V14 精简 6',branch:'V14 分支版',free:'V14 分支无校正',inherit:'V14 继承版',slim:'V14 短线路',share:'V13 宽版',shareS:'V13 标准版',grow:'V13 全程版',wide:'V12 宽版',moments:'全特征增量岭回归',all:'全特征重训岭回归',clean7:'V14 纯局部 7',memory:'V14 回放版',memory0:'V14 回放无校正',six:'V14 六节点校正版',ridge7:'同线路岭回归',nofreeze:'常规版不冻结',noskip:'常规版不跳样本',always:'无校正且全更新',rls7:'同线路递推',rlsFull:'全特征递推'};
const f=(v,d=2)=>Number(v).toFixed(d),pct=(v,d=2)=>f(v*100,d)+'%',sg=(v,d=2)=>(v>0?'+':'')+f(v,d),label=k=>titles[k];
const diff=(a,b)=>Math.abs(100*(a/b-1))<.05?'基本持平':'<b class="'+(a<b?'save':'loss')+'">'+(a<b?'减少 ':'增加 ')+f(Math.abs(100*(a/b-1)),1)+'%</b>';
const row=(a,c='')=>'<tr class="'+c+'">'+a.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
const card=(h,v,d)=>'<div class="box"><span>'+h+'</span><strong>'+v+'</strong><b>'+d+'</b></div>';
function choose(id,arr,d,fn=String){put(id,arr.map(x=>'<option value="'+x+'">'+fn(x)+'</option>').join(''));el(id).value=String(arr.includes(d)?d:arr[0])}
function bars(data,unit){
 const max=Math.max(...data.map(x=>x[1]),.00001);
 return data.map(([k,v],i)=>'<div class="energy"><span>'+label(k)+'</span><div class="rail"><i class="'+(i===0?'':i===1?'gold':'grey')+'" style="width:'+f(100*v/max)+'%"></i></div><b>'+f(v,2)+unit+'</b></div>').join('')
}
const batch=()=>get('batch'),goal=()=>+get('goal'),chosen=()=>get('chosen'),ref=()=>get('ref');
const rows=(k,b=batch())=>D.rows.filter(x=>x.k===k&&x.batch===b);
const target=k=>D.targets.find(r=>r.k===k&&r.goal===goal()&&r.batch===batch());
const direct=(k,n,b)=>rows(k,b).find(x=>x.n===+n);
function models(){
 const a=D[batch()];choose('chosen',a.filter(k=>label(k).startsWith('V14')),chosen()||'compact',label);
 choose('ref',a.filter(k=>!label(k).startsWith('V14')),batch()==='main'?'share':'ridge7',label);compare()
}
function compare(){
 const k=chosen(),v=ref(),g=goal(),a=target(k),b=target(v),cost=get('mode'),hz='hz'+get('rate'),stream=cost==='stream';
 put('results',D[batch()].map(m=>{
  const t=target(m);
  if(!t)return '<tr class="dim"><td>'+label(m)+'</td><td colspan="8">未达标　最好 '+Math.max(...rows(m).map(r=>r['hits'+g]))+' / 20 次</td></tr>';
  return row([label(m),t.n,pct(t.ba),t['hits'+g]+' / 20',stream?t.pubs:1,f(stream?t.globalFits:t.coldFits),f(t[cost]),f(t.avg),f(t[hz],3)],m===k?'pick':m===v?'ref':'')
 }).join(''));
 if(!a||!b){
  put('verdict',[!a?label(k):'',!b?label(v):''].filter(x=>x).join('、')+' 在九个规模中均未满足 '+g+'% 的稳定性要求。当前选择无法按同一门槛比较。');
  put('metrics','');put('range','“未达标”表示至少 16 次过线的条件未满足，即使平均精度超过下限也不计入。');return
 }
 put('verdict','<strong>'+label(k)+' 对比 '+label(v)+'</strong>　分别用 '+a.n+' 与 '+b.n+' 个窗口，精度为 '+pct(a.ba)+' 与 '+pct(b.ba)+'，差 '+sg(100*(a.ba-b.ba))+' 个百分点。'+(stream?'分别发布 '+a.pubs+' 和 '+b.pubs+' 次模型。':'都只生成一次最终模型。'));
 put('metrics',card('实测训练时间',f(a[cost])+' ms',diff(a[cost],b[cost]))+card('估计推理功耗',f(a[hz],3)+' µW',diff(a[hz],b[hz]))+card('全局矩阵求解',f(stream?a.globalFits:a.coldFits)+' 次','参照 '+f(stream?b.globalFits:b.coldFits)+' 次'));
 const z=D.pairs.find(r=>r.batch===batch()&&r.goal===g&&r.k===k&&r.ref===v);
 put('range',z?'按训练种子配对重抽，训练时间相对变化的 95% 区间为 '+sg(z[cost+'Lo'],1)+'% 至 '+sg(z[cost+'Hi'],1)+'%，平均精度差区间为 '+sg(z.baLo)+' 至 '+sg(z.baHi)+' 个百分点。':'选档按达标次数判断，不要求平均值完全相等。')
}
const tests=[...new Set(D.tests.map(z=>z.k+'~'+z.ref))];
function ablate(){
 const n=+get('budget'),z=D.tests.find(q=>q.n===n&&q.k+'~'+q.ref===get('test')),a=direct(z.k,n,z.batch),b=direct(z.ref,n,z.batch);
 const q=[a,b],m=rows('share',z.batch).find(r=>r.n===n);
 put('conclusion','<strong>'+label(a.k)+' 对比 '+label(b.k)+'</strong>　'+n+' 个训练窗口，平均精度相差 '+sg(z.ba)+' 个百分点，配对 95% 区间为 '+sg(z.baLo)+' 至 '+sg(z.baHi)+'。按档发布的累计耗时'+diff(a.stream,b.stream)+'。');
 put('accuracies',bars(q.map(r=>[r.k,100*r.ba]),'%'));put('durations',bars(q.map(r=>[r.k,r.stream]),' ms'));
 put('solveRows',[a,b,m].map((r,i)=>row([label(r.k),r.hits84+' / 20',f(r.globalFits),f(r.localSolves,1),f(r.emergency),...(r.visits?[pct(r.skipRate,1),pct(r.holdRate,1),pct(r.writeRate,1)]:['—','—','—'])],['pick','ref',''][i])).join(''));
 put('solverNote','前两组有 '+a.timesCorrected+' 和 '+b.timesCorrected+' 次训练启动过应急求解。以上均为 '+a.pubs+' 次发布的累计统计。')
}
let mode='each8';
function cadence(){
 const keys=[...new Set(D.cadence.map(t=>t.mode))];
 put('pubs',keys.map(k=>'<button class="'+(k===mode?'focus':'')+'" data-pub="'+k+'" aria-pressed="'+(k===mode)+'">'+D.cadence.find(u=>u.mode===k).pubs+' 次</button>').join(''));
 const x=D.cadence.filter(t=>t.mode===mode),a=x[0],b=x[1],c=x[2];
 put('frequency','发布 '+a.pubs+' 次时，紧凑版耗时 <strong>'+f(a.ms)+' ms</strong>。相比同线路每次重求解'+diff(a.ms,b.ms)+'，相比同线路递推法'+diff(a.ms,c.ms)+'。');
 put('pubBars',bars(x.map(v=>[v.k,v.ms]),' ms'));
 put('pubTable',x.map(v=>row([label(v.k),pct(v.ba),f(v.solves,1),f(v.ms)],v.k==='compact'?'pick':v.k==='rls7'?'ref':'')).join(''))
}
function trace(){
 const i=+get('step'),n=D.levels[i],k=get('traceK'),s=+get('seed'),list=D.snapshots.filter(z=>z.k===k&&z.seed===s),r=list.find(z=>z.n===n),prev=list.find(z=>z.n===D.levels[i-1]),m=r.stats;
 el('back').disabled=i===0;el('next').disabled=i===8;
 put('record','累计输入 <strong>'+n+'</strong> 个窗口，遍历 '+m[0]+' 次，残差达标后跳过 '+m[3]+' 次，全局求解 '+r.globalFits+' 次。五区累计发生 '+m[6]+' 次冻结、'+m[7]+' 次恢复学习。');
 put('regions',r.memory.map((x,j)=>row([['Ax','Ay','Az','Gx','Gy'][j],x[2]?'已冻结':'允许学习',f(x[1],3),x[0],x[4],x[4]-(prev?prev.memory[j][4]:0)],x[2]?'ref':'')).join(''))
}
function shift(){
 const getR=k=>D.shift.find(r=>r.k===k);
 put('moves',['compact','clean7','memory','memory0','guard','pure','inherit','share','grow','ridge7','moments','all'].map(k=>{
  const x=getR(k);return row([label(k),pct(x.preMixed),pct(x.preSubject),pct(x.finalMixed),pct(x.finalSubject),sg(x.change)],k==='compact'?'pick':k==='memory'?'ref':'')
 }).join(''));
 const a=getR('compact'),b=getR('memory'),u=direct('compact',2048,'second'),v=direct('memory',2048,'second');
 put('shiftNote','按人连续训练时，128 个历史窗口的回放使紧凑版最终精度从 '+pct(a.finalSubject)+' 提高到 '+pct(b.finalSubject)+'。在分层混合训练的同批计时中，2048 个窗口的累计训练时间从 '+f(u.stream)+' ms 变为 '+f(v.stream)+' ms。回放是在观察到顺序敏感性后追加的探索试验。')
}
choose('budget',D.levels,768);choose('test',tests,'compact~clean7',k=>k.split('~').map(label).join(' 对比 '));
choose('traceK',['compact','guard','pure','inherit'],'compact',label);choose('seed',D.seeds,D.seeds[0]);
el('batch').onchange=models;for(const id of ['goal','chosen','ref','mode','rate'])el(id).onchange=compare;
el('budget').onchange=el('test').onchange=ablate;
el('pubs').onclick=e=>{const b=e.target.closest('button[data-pub]');if(b){mode=b.dataset.pub;cadence()}};
el('seed').onchange=el('traceK').onchange=el('step').oninput=trace;
el('back').onclick=()=>{el('step').value=Math.max(0,+get('step')-1);trace()};
el('next').onclick=()=>{el('step').value=Math.min(8,+get('step')+1);trace()};
models();ablate();cadence();trace();shift();
