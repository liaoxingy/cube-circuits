'use strict';
const G=Grid,M=Fit,S=Summary;
const init=()=>({task:'coupled',n:64,seed:892,dataSeed:4051,size:15,order:'auto',sampling:'design',x:[.42,-.3,.55]});
let cfg=init(),page='fit',routeMode='both',wMode='tree',state=null,pointAt=null,fieldAt=null,sliding=false;
const bind=(id,event,fn)=>$(id).addEventListener(event,fn),set=(id,v)=>$(id).value=v,
seg=(id,value)=>$(id).querySelectorAll('button').forEach(b=>{const on=b.dataset.v===String(value);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}),
clicks=(id,f)=>bind(id,'click',e=>{const b=e.target.closest('button');if(b)f(b.dataset.v)}),
cards=(id,arr)=>html(id,arr.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')),
table=(id,heads,rows)=>html(id,'<table><thead><tr>'+heads.map(z=>'<th>'+z+'</th>').join('')+'</tr></thead><tbody>'+rows.map(a=>'<tr>'+a.map(z=>'<td>'+z+'</td>').join('')+'</tr>').join('')+'</tbody></table>'),
opt=(v,s)=>'<option value="'+v+'">'+s+'</option>',show=(id,v)=>$(id).hidden=!v,clamp=v=>Math.max(-1,Math.min(1,Number(v)||0));
const drawCube=cubeView($('cube'));
html('task',Object.entries(M.tasks).map(([k,z])=>opt(k,z.label+'　·　'+z.dim+' 元')).join(''));
html('inputs',A(3,i=>'<label id="input'+i+'"><span>'+['x','y','z'][i]+'</span><input type="range" min="-1" max="1" step="0.01" id="r'+i+'" aria-label="调节变量 '+i+'"><input type="number" min="-1" max="1" step="0.01" id="v'+i+'" aria-label="第 '+(i+1)+' 个输入"></label>').join(''));
function selectOrder(){
 const d=M.tasks[cfg.task].dim,limit=d===1?32:d===2?10:6;
 html('degree',opt('auto','自动选阶')+A(limit,i=>opt(i+1,(i+1)+' 阶')).join(''));
 set('degree',cfg.order)
}
function recalc(){
 const task=M.tasks[cfg.task],dim=task.dim;
 const t=G.generate({seed:cfg.seed,size:cfg.size}),net=G.compile(t,dim),probes=G.choose(net),saved=G.compact(net);
 const ds=M.data(cfg.task,cfg.n,cfg.dataSeed,1024,cfg.sampling),model=M.trainModel(probes,ds.train,cfg.order),packed=Reduce.simplify(model);
 const active=packed.model.F.probes,bus=G.sumTree(t,active),plain=M.fit(model.F,ds.train,{method:'plain',trace:true});
 const metrics=M.stats(packed.model,ds.test);
 const direct=M.stats(M.fit(M.direct(dim,model.degree),ds.train),ds.test),quad=M.stats(M.fit(M.direct(dim,2),ds.train),ds.test);
 const base=M.stats(plain,ds.test);
 let discrepancy=0;
 const rebound=G.rebind(saved.after,active),eq=M.features(rebound,model.degree);
 for(const v of ds.test.X){
  const y=bus.combine(packed.model.parts(eq.calc(v)))+packed.model.coef[0];
  discrepancy=Math.max(discrepancy,Math.abs(y-model.predict(v)))
 }
 const locked=new Set(net.events.map(e=>G.key(t,net.nodes[e.to].p)));
 state={task,dim,t,net,probes,saved,model,packed,ds,metrics,bus,plain,base,direct,quad,discrepancy,locked};
 const paths=A(t.paths.length,i=>({i,s:t.paths[i].length-saved.after.t.paths[i].length})).sort((a,b)=>b.s-a.s);
 html('path',paths.map(p=>opt(p.i,'孔 '+((p.i>>2)+1)+' · '+['东','南','西','北'][p.i%4]+'支　'+(p.s?'缩短 '+p.s+' 步':'保持原长'))).join(''));set('path',paths[0].i);
 set('seed',cfg.seed);set('task',cfg.task);set('sampling',cfg.sampling);selectOrder();refresh();
}
function refresh(){
 const {dim,task,model,metrics,packed,ds,t,quad,direct,base}=state;
 seg('nav',page);seg('sizes',cfg.n);seg('side',cfg.size);seg('routeMode',routeMode);seg('wMode',wMode);
 for(const k of ['fit','route','bench'])show(k,k===page);
 txt('context',page==='bench'?'448 轮拟合　·　384 张布线图':page==='route'?t.ports.length+' 个输入孔　/　'+t.paths.length+' 条支线':'数据种子 '+cfg.dataSeed+'　/　1,024 个测试点');
 if(page==='bench'){txt('heading','有限样本下的预测表现');txt('subtitle','固定基准　·　15³ 格点　·　每组 16 轮　·　自动选阶');return}
 if(page==='route'){
  txt('heading','保留交汇，缩短支线');txt('subtitle',task.label+'　·　'+cfg.n+' 组训练　·　'+model.degree+' 阶反馈　·　种子 '+cfg.seed);
  routing();return;
 }
 txt('heading','用 '+cfg.n+' 组样本预测'+task.label);txt('subtitle',(cfg.task==='orbit'?'':'f('+['x','y','z'].slice(0,dim).join(', ')+') = ')+task.formula);
 txt('selInfo',(cfg.order==='auto'?'三折验证选中 ':'手动指定 ')+model.degree+' 阶　·　'+packed.active+' 个读出节点');
 const hint=metrics.r2<.3?'模型未能还原主要变化。检查采样密度和阶数，也可以换一种适合周期信号的特征。':cfg.order==='auto'?'选阶只用训练集。改动下方的输入位置，可以查看同一模型在其他点的表现。':'当前采用手动阶数。阶数增加会扩大可选范围，也会提高过拟合风险。';
 txt('hint',hint.replace('下方的输入位置','单点输入'));$('hint').classList.toggle('warn',metrics.r2<.3);
 cards('metrics',[['测试 RMSE',small(metrics.rmse)],['平均绝对误差',small(metrics.mae)],['95% 绝对误差',small(metrics.p95)],['最大绝对误差',small(metrics.max)]]);
 const comp=[['二次多项式',quad.rmse],['分节点固定步长',base.rmse],['分节点共轭梯度',metrics.rmse],['同阶直接多项式',direct.rmse]],max=Math.max(...comp.map(a=>a[1]));
 table('baseline',['方法','测试 RMSE','相对大小'],comp.map(([key,v])=>[key,small(v),'<div class="bar"><b style="width:'+pct(v/max)+'"></b></div>']));
 txt('baseNote','训练 RMSE 为 '+small(model.trainRMSE)+'。右列条长按本表最大误差缩放。同阶多项式直接使用原变量，能检验三维走线本身是否带来了优势。');
 if(model.candidates.length)table('cv',['最高阶数','验证 RMSE'],model.candidates.map(q=>[q.degree+(q.degree===model.degree?'　✓':''),small(q.cv)]));
 else txt('cv','手动指定阶数，本轮不做自动选择。');
 for(let j=0;j<3;j++)show('input'+j,j<dim);point(true)
}
function point(updateMap=false,typing=-1){
 const {task,dim,packed,bus,saved}=state,x=cfg.x.slice(0,dim);
 for(let j=0;j<dim;j++){set('r'+j,cfg.x[j]);if(typing!==j)set('v'+j,cfg.x[j]);$('r'+j).style.setProperty('--v',pct((1+cfg.x[j])/2))}
 const y=M.physical(packed.model,saved.after,bus,x).y,truth=task.f(x);
 txt('sliceTitle',dim===1?'函数曲线':'切片　y = '+x[1].toFixed(2)+(dim===3?'，z = '+x[2].toFixed(2):''));
 pointAt=lineChart(state,x);cards('point',[['真实值',fmt(truth,6)],['模型预测',fmt(y,6)],['单点绝对误差',small(Math.abs(y-truth))]]);
 if(updateMap)fieldAt=surface(state,x)
}
function routing(){
 const {t,net,saved,packed,probes,model,plain,bus,discrepancy,dim}=state,s=saved.stats,id=Number($('path').value),old=t.paths[id].length-1,now=saved.after.t.paths[id].length-1;
 drawCube(state,id,routeMode);
 cards('wireStrip',[['原始总步数',s.first],['缩短后步数',s.last],['总长减少',pct(s.removed/s.first)]]);
 html('pathInfo','所选支线　<b>'+old+' → '+now+' 步</b>，下行始终为 '+t.H+' 步。');
 txt('wireNote',t.paths.length+' 条支线合计下行 '+s.vertical+' 步，横向从 '+s.horizontal+' 步减至 '+(s.horizontal-s.removed)+' 步，缩短 '+pct(s.removed/s.horizontal)+'。忽略其他线路的阻挡后，下界为 '+s.lower+' 步。');
 txt('verify',s.events+' 次交汇的次序和系数已逐一核对。缩线、合并系数并改用树状求和后，1,024 个测试点的最大输出变化为 '+fmt(discrepancy,9)+'。');
 cards('structMetrics',[['选中读出点 → 合并后',probes.length+' → '+packed.active],['读出系数含常数项',packed.before+' → '+packed.after],['独立单项式上限',packed.capacity],['底面汇总线步数',bus.star+' → '+bus.tree]]);
 trainingChart(state);treeChart(state,wMode);
 txt('historyNote','横轴为更新轮次。固定步长用了 '+plain.used+' 轮，训练 RMSE 为 '+small(plain.trainRMSE)+'。共轭梯度用了 '+model.used+' 轮，训练 RMSE 为 '+small(model.trainRMSE)+'。两者共用相同特征，后者额外交换每轮步长和方向标量。');
 txt('treeNote','每个白点代表一个末端位置，橙点为总节点。'+(bus.star?'分别送回用 '+bus.star+' 步，沿途求和用 '+bus.tree+' 步，节省 '+pct(1-bus.tree/bus.star)+'。':'末端和总节点重合。')+'这些底面步数与内部支线长度分开统计。');
 const x=cfg.x.slice(0,dim),read=M.physical(packed.model,saved.after,bus,x);
 txt('nodeNote','输入 ('+x.join(', ')+')。把各分节点的读数沿树求和，再加常数项 '+fmt(packed.model.coef[0],6)+'，得到 '+fmt(read.y,6)+'。'+(packed.reason==='rank'||packed.reason==='numeric'?'当前方向或数值条件不满足压缩要求，已保留原系数。':''));
 table('nodeTable',['读出节点','交点坐标','投影方向','局部信号 u','输出贡献'],packed.model.F.probes.map((q,i)=>['节点 '+(i+1),'('+q.p.join(', ')+')',q.dir.map(z=>fmt(z,3)).join(' / '),fmt(read.u[i],5),fmt(read.parts[i],6)]))
}
function bench(){
 const all=Object.entries(S.tasks);
 table('benchTable',['目标',...S.sizes.map(a=>a+' 组'),'64 组平均 MAE','64 组平均 R²'],all.map(([k,row])=>{
  const logs=S.sizes.map(n=>Math.log10(Math.max(1e-12,row[n].rmse))),hi=Math.max(...logs),lo=Math.min(...logs);
  return [M.tasks[k].label,...S.sizes.map((n,i)=>'<span class="pill" style="background:rgba(31,184,146,'+(.04+.26*(hi-logs[i])/(hi-lo||1))+')">'+small(row[n].rmse)+'</span>'),small(row[64].mae),fmt(row[64].r2,6)]
 }));
 table('methodTable',['目标','二次拟合','固定步长','分节点优化','同阶直接拟合','等角方向','随机采样','选点胜出'],all.map(([k,row])=>[M.tasks[k].label,...['quadratic','plain','rmse','direct','noGrid','random'].map(a=>small(row[64][a])),row[64].wins+' / 16']));
 table('wireTable',['格点','平均交汇','平均原长','平均新长','总长减少','横向减少','底面布线减少'],Object.entries(S.wiring).map(([side,z])=>[side+'³',fmt(z.events,1),fmt(z.first,1),fmt(z.last,1),pct(z.saved),pct(z.savedXY),pct(z.busSaving)]))
}
function go(k){page=k;refresh();window.scrollTo(0,0)}
clicks('nav',go);clicks('sizes',v=>{cfg.n=+v;recalc()});clicks('side',v=>{cfg.size=+v;recalc()});
clicks('routeMode',v=>{routeMode=v;refresh()});clicks('wMode',v=>{wMode=v;refresh()});
bind('task','change',()=>{cfg.task=$('task').value;cfg.order='auto';recalc()});
bind('sampling','change',()=>{cfg.sampling=$('sampling').value;recalc()});
bind('degree','change',()=>{cfg.order=$('degree').value;recalc()});
bind('newData','click',()=>{cfg.dataSeed++;recalc()});
bind('seed','change',()=>{cfg.seed=Math.min(999999,Math.max(1,Math.round(+$('seed').value)||1));recalc()});
bind('newNet','click',()=>{cfg.seed=cfg.seed%999999+1;recalc()});
bind('path','change',routing);
bind('reset','click',()=>{cfg=init();recalc()});bind('resetRoute','click',()=>{cfg.seed=892;cfg.size=15;routeMode='both';wMode='tree';recalc()});
bind('toFit','click',()=>go('fit'));bind('toBench','click',()=>go('bench'));
bind('explain','click',()=>$('guide').showModal());bind('close','click',()=>$('guide').close());
for(let i=0;i<3;i++){
 bind('r'+i,'input',()=>{cfg.x[i]=clamp($('r'+i).value);point(true)});
 bind('v'+i,'input',()=>{cfg.x[i]=clamp($('v'+i).value);point(true,i)});
 bind('v'+i,'change',()=>point(true))
}
function moveTo(e){if(!pointAt)return;cfg.x[0]=Math.round(clamp(pointAt(e))*100)/100;point(false)}
bind('plot','pointerdown',e=>{sliding=true;$('plot').setPointerCapture(e.pointerId);moveTo(e)});
bind('plot','pointermove',e=>{if(sliding)moveTo(e)});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])bind('plot',ev,()=>{if(sliding){sliding=false;point(true)}});
bind('field','click',e=>{const a=fieldAt(e);if(a){a.forEach((z,i)=>cfg.x[i]=Math.round(clamp(z)*100)/100);point(true)}});
let timer;window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(page==='fit')point(true)},120)});
bind('export','click',()=>{
 const {task,net,t,model,packed,ds,saved,bus,metrics,discrepancy}=state;
 const payload={version:3,cfg,formula:task.formula,domain:[-1,1],metrics,degree:model.degree,validation:model.candidates,weights:model.coef,probes:model.F.probes,history:model.history,
  reduced:{weights:packed.model.coef,probes:packed.model.F.probes,reason:packed.reason,slots:packed.after,delta:discrepancy},training:ds.train,
  tests:ds.test.X.map((x,i)=>({x,truth:ds.test.y[i],predicted:packed.model.predict(x)})),inputMap:net.inputs,before:t.paths,after:saved.after.t.paths,layingOrder:t.order,bus:bus.edges,wire:saved.stats};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download='CubeLab3_'+cfg.task+'_'+cfg.seed+'_'+cfg.n+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
});
bench();recalc();
