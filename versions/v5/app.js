'use strict';
const Lab=(()=>{
const E=Tests,N=Nodes,S=Spectral,$=id=>document.getElementById(id),val=id=>$(id).value,html=(id,s)=>$(id).innerHTML=s,txt=(id,s)=>$(id).textContent=s;
const maps={polar:'半径与方向',radius:'只按半径',random:'随机分配'},kinds={grow:'生长',recall:'恢复',sleep:'休眠'};
const num=(x,p=4)=>x!==0&&(Math.abs(x)<.0001||Math.abs(x)>9999)?x.toExponential(2).replace('e-','e−'):x.toFixed(p);
const opt=(id,values)=>html(id,Object.entries(values).map(([a,v])=>'<option value="'+a+'">'+v+'</option>').join(''));
const row=(r,tag='td')=>r.map(t=>'<'+tag+'>'+t+'</'+tag+'>').join('');
function table(id,heads,rows,key=-1){
 html(id,'<table><thead><tr>'+row(heads,'th')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr'+(i===key?' class="activeRow"':'')+'>'+row(r)+'</tr>').join('')+'</tbody></table>')
}
const cards=(id,items)=>html(id,items.map(([a,v])=>'<div><small>'+a+'</small><b>'+v+'</b></div>').join(''));
const press=(id,v)=>$(id).querySelectorAll('[data-v]').forEach(b=>{const t=b.dataset.v===String(v);b.classList.toggle('on',t);b.setAttribute('aria-pressed',String(t))});
const buttons=(id,fn)=>$(id).onclick=e=>{const b=e.target.closest('button[data-v]');if(b&&!b.disabled)fn(b.dataset.v,b)};
const range=(id,v)=>{const q=$(id);q.value=v;q.style.setProperty('--v',100*(+v-q.min)/(q.max-q.min)+'%')};
const set=values=>{for(const [id,v] of Object.entries(values))$(id).value=v};
const hw=N.hardware(),flow={seed:5404,epoch:81,focus:0},scan={seed:4051,n:64},control={tab:'memory',bench:64,timer:null};
const pack=Grid.compact(hw.net);flow.routing='packed';
const I=i=>'节点 '+(i+1),eventName=e=>I(e.node)+' · '+e.order+' 阶';
const intro={
 mix:['两次交汇，生成新的频率','从两个主频出发，追踪乘积沿哪条支线下行，以及在哪里再次发生混频。','15³ 网格　·　25 孔　·　100 条支线'],
 memory:['当旧规律再次出现','跟踪每个节点何时增加支路、何时休眠，以及它能否找回以前学到的权重。','15³ 网格　·　25 孔　·　100 条主线'],
 spectra:['把频率映射到输入面','从已知样本中寻找两个主频，再用输入孔的位置区分频率大小和方向。','频率上限 18　·　1,024 个测试点'],
 results:['哪些改动真正有效','每个对照组使用相同的训练点与测试点。下表为预先运行的测试，均方根误差越小越好。','第五版　·　480 轮静态测试　·　32 条数据流']
};
function stop(){if(control.timer!==null)clearInterval(control.timer);control.timer=null;txt('play','▶ 回放')}
function navigate(id){
 stop();control.tab=id;press('nav',id);
 Object.keys(intro).forEach(k=>$(k).hidden=k!==id);
 ['headline','desc','badge'].forEach((k,i)=>txt(k,intro[id][i]));
 txt('download',id==='results'?'导出结果 ↓':'导出状态 ↓');
 if(id==='spectra'&&!scan.scene)resetSpectrum();
 if(id==='mix'&&!mix.run)mixDefault();
 if(id==='results'){bench(control.bench);mixedBench(mix.reportN)}
 window.scrollTo(0,0)
}
function flowInit(updateOnly=false){
 stop();const key=val('flowTask'),method=val('flowMap'),o={forget:+val('forget')};
 range('forget',o.forget);txt('decay',Math.round(100*o.forget)+'%');
 if(!updateOnly){
  const ds=E.dataset(key),sp=S.estimate(ds.train);
  flow.demo=E.scene(ds,hw,sp,method);flow.data=E.stream(key,flow.seed);
  flow.runs=E.allStreams(flow.demo.model,flow.data,o)
 }else flow.runs.memory=E.runStream(flow.demo.model,flow.data,'memory',o);
 const run=flow.runs.memory;
 flow.records=run.trace.flatMap(q=>q.events.map(e=>({...e,t:q.epoch})));
 txt('flowSeed','数据流 '+flow.seed+' · 仅调记忆版');
 const jump=[['grow','首次生长'],['sleep','首次休眠'],['recall','首次恢复']];
 html('eventLinks',jump.map(([kind,name])=>{const e=flow.records.find(v=>v.kind===kind);return '<button '+(e?'data-v="'+e.t+'"':'disabled')+'>'+name+'</button>'}).join(''));
 const {grows,sleeps,recalls}=run.summary;
 txt('traceNote','共生长 '+grows+' 次，休眠 '+sleeps+' 次，恢复 '+recalls+' 次。恢复使用已保存的增益，生长从零开始拟合。');
 table('methods',['节点策略','更新前 RMSE','更新后 RMSE','重现初期 RMSE','平均高阶支路','恢复次数'],E.modes.map(mode=>{
  const q=flow.runs[mode].summary;
  return [E.titles[mode],num(q.before),num(q.after),num(q.revisit),num(q.meanSize,2),q.recalls]
 }),E.modes.indexOf('memory'));
 drawEpoch(flow.epoch)
}
function drawEpoch(t,keep=false){
 const k=flow.epoch=Math.min(128,Math.max(1,Math.round(t))),ref=val('reference'),runs=flow.runs,r=runs.memory,now=r.trace[k-1],other=runs[ref].trace[k-1],evt=now.events[0];
 if(evt&&!keep)flow.focus=evt.node;
 range('epoch',k);txt('epochOut',k+' / 128');txt('referenceLabel',E.titles[ref]);
 html('timeline',Figures.timeline(r.trace,runs[ref].trace,k));
 cards('readings',[['记忆版 · 更新前',num(now.before)],['记忆版 · 更新后',num(now.after)],[E.titles[ref]+' · 更新后',num(other.after)]]);
 const phase=E.phases.find(p=>p.first<=k&&k<=p.last);
 const detail=now.events.map(e=>e.kind==='sleep'?eventName(e)+'支路连续 7 批权重较小，进入休眠。':e.kind==='grow'?eventName(e)+'支路通过连续两批检验，开始学习。':eventName(e)+'旧支路通过本批检验，用保存的权重 '+num(e.w,3)+' 恢复。').join(' ');
 html('event','<b>第 '+k+' 批　'+phase.label+'</b><br>'+(detail||'本批只调整权重。新样本的误差继续进入各节点的记忆。'));
 const numSaved=now.state.cells.reduce((a,c)=>a+c.archive.length,0);
 cards('stats',[['本批高阶支路',now.size+' / 12'],['已保存的增益',numSaved],['记忆版 · 重现初期',num(r.summary.revisit)],['对照组 · 重现初期',num(runs[ref].summary.revisit)]]);
 html('events',flow.records.map(e=>'<button data-v="'+e.t+'" data-index="'+e.node+'" class="record'+(e.t===k?' active':'')+'"><span>#'+e.t+'</span><strong class="'+e.kind+'">'+kinds[e.kind]+'</strong><span>'+eventName(e)+'</span><span>'+(e.kind==='recall'?'权重 '+num(e.w,3):'耦合 '+N.gates[e.gate])+'</span></button>').join('')||'<p class="note">本次没有结构变化。</p>');
 drawCells()
}
function drawCells(){
 const q=flow.runs.memory.trace[flow.epoch-1],i=flow.focus,tap=flow.demo.layout.cells[i],who=q.state.cells[i];
 txt('cellAt','第 '+q.epoch+' 批 · 更新后');
 const show=w=>Math.abs(w)<.0005?'0.000':w.toFixed(3);
 html('branches','<div class="cells keys">'+row(['分节点','一阶','二阶','三阶','四阶'],'span')+'</div>'+q.state.cells.map((c,j)=>{
  const group=[2,3,4].map(order=>{
   const active=c.branches.find(b=>b.order===order),saved=c.archive.filter(b=>b.order===order).sort((a,b)=>b.epoch-a.epoch)[0];
   return active?'<span class="cellLive">'+show(active.w)+'</span>':saved?'<span class="cellSaved">'+show(saved.w)+'</span>':'<span class="cellIdle">—</span>'
  });
  return '<button class="cells'+(j===i?' selected':'')+'" data-v="'+j+'" aria-pressed="'+(j===i)+'"><span>'+I(j)+'</span><span class="cellBase">'+show(c.base)+'</span>'+group.join('')+'</button>'
 }).join(''));
 const active=who.branches.map(b=>b.order+' 阶耦合 '+N.gates[b.gate]).join('，')||'仅一阶读出';
 const saved=who.archive.map(b=>b.order+' 阶 '+show(b.w)+'（第 '+b.epoch+' 批）').join('，')||'暂无';
 viewRoute();
 html('cellDetail','<b>'+I(i)+'　孔 '+(tap.port+1)+' → 位置 ('+tap.point.join(', ')+')</b><br>'+active+'。二至四阶的最高相关分数依次为 '+q.evidence[i].map(v=>v.toFixed(2)).join('、')+'。<br>已保存的增益　'+saved)
}
function viewRoute(){
 const {layout,bus}=flow.demo,i=flow.focus,k=flow.epoch,c=layout.cells[i],p=pack.stats;
 const net=flow.routing==='packed'?pack.after:hw.net,az=+val('angle');
 range('angle',az);txt('azimuth',az+'°');txt('probeEpoch','第 '+k+' 批');
 html('probe',layout.cells.map((q,j)=>'<button data-v="'+j+'">'+I(j)+'</button>').join(''));
 press('probe',i);press('routing',flow.routing);
 html('cube',Figures.cube(net,layout,bus,i,az));
 txt('reduceInfo','100 条主线共 '+p.first+' → '+p.last+' 格，固定下行 '+p.vertical+' 格，保留 '+p.events+' 次注入。底面求和另计 '+bus.tree+' 格。');
 const x=[val('px'),val('py')];
 if(x.some(v=>v===''||!Number.isFinite(+v)||Math.abs(v)>1)){txt('probeText','请在 −1 到 1 之间分别输入 x 和 y。');html('parts','');return}
 const input=x.map(Number),state=flow.runs.memory.trace[k-1].state,V=N.phi(layout,input,{net,t:net.t}),values=N.parts(state,V);
 const total=bus.combine(values)+state.bias;
 const target=E.teacher(val('flowTask'),E.ph(k),input);
 const source=N.carriers(layout,input)[i],delta=hw.t.paths[c.id].length-net.t.paths[c.id].length;
 html('probeText','<b>输入孔 '+(c.port+1)+'　→　'+I(i)+'　→　总节点</b><br>注入前的孔信号为 '+num(source)+'，本支线长 '+(net.t.paths[c.id].length-1)+' 格，较原线减少 '+delta+' 格。');
 table('parts',['本批查询','节点贡献','活动高阶支路'],[...values.map((v,j)=>[I(j),num(v,5),state.cells[j].branches.length]),['偏置',num(state.bias,5),'—'],['总输出',num(total,5),'真值 '+num(target,5)]],i)
}
function reset(){set({flowTask:'fast',flowMap:'polar',reference:'history',forget:0.6,px:.42,py:-.3,angle:37});Object.assign(flow,{seed:5404,epoch:81,focus:0,routing:'packed'});flowInit()}
function checkpoint(){
 const z=N.start(flow.demo.model,'memory',{forget:+val('forget')});
 for(const row of flow.data.rows.slice(0,flow.epoch))N.update(z,row.X,row.y);
 return z
}
function resetSpectrum(){
 Object.assign(scan,{seed:4051,n:64});set({task:'fast',map:'polar',sigma:0,cx:.42,cy:-.3});train()
}
function train(){
 scan.ds=E.dataset(val('task'),scan.n,scan.seed);scan.old=E.base(hw,scan.ds);
 scan.table=S.prepare(scan.ds.train.X);press('sizes',scan.n);txt('specSeed','样本种子 '+scan.seed);estimate()
}
function estimate(){
 const sigma=+val('sigma');range('sigma',sigma);txt('sigmaLabel',sigma.toFixed(1));
 txt('sigmaNotes',sigma===0?'σ 为零时，所有训练点等权。拖动滑块可观察拉普拉斯核中的实部衰减对结果的影响。':'给训练点加权 exp[−σ(x+y+2)]。左下角附近权重更大，远端的信息相应减少。');
 scan.sp=S.estimate(scan.ds.train,{sigma,table:scan.table});
 scan.layouts=Object.fromEntries(Object.keys(maps).map(k=>[k,E.scene(scan.ds,hw,scan.sp,k)]));
 drawSpectrum()
}
function drawSpectrum(){
 const {ds,sp,old,layouts}=scan,key=val('map'),q=scan.scene=layouts[key],{layout,bus,stats}=q;
 html('spectrum',Figures.spectrum(sp,layout,hw));
 cards('specStrip',[['V4 训练 RMSE',num(q.train)],['V4 测试 RMSE',num(stats.rmse)],['V3 测试 RMSE',num(old.test)]]);
 cards('specMetrics',[['平均绝对误差',num(stats.mae)],['最大绝对误差',num(stats.max)],['使用的输入孔',layout.ports.length+' / 25'],['底面星形 → 树形',bus.star+' → '+bus.tree]]);
 const found=sp.W.map((f,i)=>(i?'B':'A')+' ('+f.map(x=>x.toFixed(2)).join(', ')+')').join('　');
 html('found','<b>'+found+'</b><br>'+(stats.rmse>.15?'当前模型偏差大。两个固定频率难以描述复杂变化，样本不足也会使频率估计出错。':sp.W.length===2&&Math.abs(Math.hypot(...sp.W[0])-Math.hypot(...sp.W[1]))<.08?'两个频率向量近似等长。只有半径时，无法区分它们的方向。':'连续精调后的角频率保存在模型内，孔位取离散近似。'));
 $('found').classList.toggle('warn',stats.rmse>.15);
 table('assignments',['分孔方式','孔号 A / B','底面树长','测试 RMSE'],Object.keys(maps).map(k=>{
  const t=layouts[k];
  return [maps[k],t.layout.map.map(o=>(o.p+1)+'·'+(o.q+1)).join(' / '),t.bus.tree,num(t.stats.rmse)]
 }),Object.keys(maps).indexOf(key));
 table('freqTable',['分量','角频率长度','方向角','理想半径','实际半径'],layout.map.map((p,i)=>[i?'B':'A',Math.hypot(...p.w).toFixed(3),(Math.atan2(p.w[1],p.w[0])*180/Math.PI).toFixed(1)+'°',p.requested.toFixed(3),p.r.toFixed(3)]));
 slice()
}
function slice(){
 const x=+val('cx'),y=+val('cy'),task=E.tasks[val('task')],cur=scan.scene.predict,old=scan.old.predict;
 range('cx',x);range('cy',y);txt('xVal',x.toFixed(2));txt('yVal',y.toFixed(2));
 html('signals',Figures.signals(task.f,old,cur,x,y));
 const v=[x,y],real=task.f(v),prediction=cur(v);
 html('single','<b>'+task.formula+'</b><br>无噪声真值　'+real.toFixed(6)+'　　 第三版　'+old(v).toFixed(6)+'　　 第四版　'+prediction.toFixed(6)+'　　 绝对偏差　'+num(Math.abs(prediction-real),6))
}
function bench(n){
 control.bench=+n;press('benchN',n);
 const r=Report,d=r.dynamic.all;
 table('staticResults',['函数','第三版','网格粗扫¹','指数加权','直接频谱拟合','频谱 + 立方体','最差一轮²'],Object.keys(E.tasks).map(key=>{
  const q=r.summary[key][n];return [E.tasks[key].label,...['v3','coarse','laplace','noCube','polar','worst'].map(s=>num(q[s]))]
 }));
 const q=r.summary.fast[n];
 html('blind','本题使用 '+n+' 个训练点时，'+q.low+' / 16 轮的第四版测试误差低于 10⁻⁶。<br>另测 32 个随机双波函数，每题固定给 64 个训练点。'+r.blind.low+' / 32 题低于 10⁻⁶，最差一题为 '+num(r.blind.worst)+'。这些函数也满足最多两个平面波的假设。');
 table('dynamicResults',['学习方式','更新前 RMSE','更新后 RMSE','重现初期 RMSE','平均高阶支路','平均恢复次数'],E.modes.map(k=>[E.titles[k],...['before','after','revisit','meanSize','recalls'].map((a,i)=>num(d[k][a],i>2?2:4))]),3);
 const variants={history:'只记误差',zero:'提前唤醒，从零学起',memory:'提前唤醒，恢复旧权重',bypass:'恢复旧权重，跳过交汇'};
 table('isolate',['配对对照','第 81 批','第 105 批','重现初期 RMSE','全程更新后 RMSE'],Object.keys(variants).map(k=>[variants[k],...['at81','at105','revisit','after'].map(j=>num(r.isolation[k][j],5))]),2);
 table('mapResults',['分孔方式','静态高频 RMSE','静态底面树长','在线更新后 RMSE','重现初期 RMSE'],Object.keys(maps).map(k=>{
  const v=d[k==='polar'?'memory':k];
  return [maps[k],num(q[k]),q[k+'Steps'].toFixed(2),num(v.after,5),num(v.revisit,5)]
 }))
}
function save(){
 stop();const name=control.tab,content=name==='mix'?mix.choice.model:name==='memory'?checkpoint():name==='spectra'?scan.scene.model:Report;
 exportFile(content,name==='memory'?'v4-batch-'+flow.epoch:name)
}
function exportFile(content,tag){
 const blob=new Blob([JSON.stringify(content,null,2)],{type:'application/json'}),a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download='cube5-'+tag+'.json';
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
opt('map',maps);opt('flowMap',maps);opt('task',Object.fromEntries(Object.entries(E.tasks).map(([k,q])=>[k,q.label])));
buttons('nav',navigate);buttons('benchN',bench);buttons('sizes',v=>{scan.n=+v;train()});
buttons('probe',v=>{flow.focus=+v;drawCells()});buttons('routing',v=>{flow.routing=v;viewRoute()});
$('angle').oninput=$('px').oninput=$('py').oninput=viewRoute;
$('angle0').onclick=()=>{$('angle').value=37;viewRoute()};
buttons('events',(v,b)=>{stop();flow.focus=+b.dataset.index;drawEpoch(+v,true)});
buttons('eventLinks',v=>{stop();drawEpoch(+v)});buttons('branches',v=>{flow.focus=+v;drawCells()});
$('epoch').oninput=()=>{stop();drawEpoch(+val('epoch'))};
$('timeline').onclick=e=>{stop();const b=$('timeline').querySelector('svg').getBoundingClientRect();drawEpoch(1+127*((e.clientX-b.left)*710/b.width-49)/638)};
$('reference').onchange=()=>drawEpoch(flow.epoch,true);
$('forget').oninput=()=>{range('forget',val('forget'));txt('decay',Math.round(100*val('forget'))+'%')};
$('forget').onchange=()=>flowInit(true);
$('flowTask').onchange=$('flowMap').onchange=()=>flowInit();
$('reset').onclick=reset;$('nextStream').onclick=()=>{flow.seed+=137;flowInit()};
$('play').onclick=()=>{
 if(control.timer!==null){stop();return}
 if(flow.epoch===128)drawEpoch(1);
 txt('play','Ⅱ 暂停');
 control.timer=setInterval(()=>{drawEpoch(flow.epoch+1);if(flow.epoch===128)stop()},270)
};
$('sigma').oninput=()=>{range('sigma',val('sigma'));txt('sigmaLabel',(+val('sigma')).toFixed(1))};
$('sigma').onchange=estimate;$('map').onchange=drawSpectrum;$('task').onchange=train;
$('cx').oninput=$('cy').oninput=slice;$('nextData').onclick=()=>{scan.seed+=97;train()};$('defaultSpec').onclick=resetSpectrum;
$('toResults').onclick=()=>navigate('results');$('download').onclick=save;
$('help').onclick=()=>{stop();$('guide').showModal()};$('close').onclick=()=>$('guide').close();
/*MIXAPP*/
navigate('mix');reset();
return {flow,scan,control,checkpoint,mix}
})();

