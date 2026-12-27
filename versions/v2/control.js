const methods={
 raw:['原始求和','不校准'],random64:['整图重抽','含原图，共 64 张'],localPositive:['只调交点 · 非负','0 ≤ a ≤ 8'],localSigned:['只调交点 · 有符号','−8 ≤ a ≤ 8'],inputNLMS:['输入误差校准','步长 0.65，最多 24 轮'],split:['末端九路读出','学习 9 个输出系数'],noCubeLinear:['无立方体 · 线性','直接拟合原输入'],gate1:['调制 · 最多 1 孔','自动选孔'],gate2:['调制 · 最多 2 孔','自动选孔'],noCubeGate2:['无立方体 · 调制','每孔响应设为 1']
};
methods.center=['按几何位置分配','重要项优先放中心'];
methods.measured=['按实测响应分配','重要项优先放强孔'];
function experiments(){
 if(benchmark)return benchmark;
 const a=data.train;
 const M={raw:C.raw(t),random64:C.fullSearch(t,a),localPositive:C.local(t,a,64,false),localSigned:C.local(t,a),inputNLMS:C.errorFeedback(t,a),split:C.split(t,a),noCubeLinear:C.plain(a),gate1:C.gate(t,a),gate2:C.gate(t,a,'auto',2),noCubeGate2:C.gate(null,a,'auto',2)};
 M.center=C.geometry(t,a,'center');M.measured=C.geometry(t,a);
 benchmark=Object.keys(methods).map(k=>{const m=M[k];return {key:k,name:methods[k][0],desc:methods[k][1],...C.score(m,data),sources:m.sources,readout:m.readout,history:m.history,seed:m.t?.cfg.seed,moves:m.moves,gains:m.gains,inputGains:m.g,feedback:m.B,w:m.w,portMap:m.map}});
 return benchmark
}
function compare(){
 const R=experiments(),max=Math.max(...R.map(q=>q.test));
 set('compMeta','目标为 '+C.rules[task].formula+'　·　训练 '+data.train.X.length+' 组　·　独立测试 256 组　·　数据种子 '+dataSeed+'　·　'+walls[t.cfg.wall]);
 html('compTable',table(['方法','训练 RMSE','测试 RMSE','测试误差','设置'],R.map(m=>[m.name,eCell(m.train),eCell(m.test),cell('barcell',bar(m.test,max)),cell('desc',m.key==='random64'?'选中种子 '+m.seed:m.key.startsWith('gate')?(m.sources.length?'预读 '+m.sources.map(port).join('、'):'仅需线性项'):m.desc)])));
 const series=R.slice(1,4).map((m,i)=>{const h=m.history.slice();if(i===0)h.unshift(h[0]);while(h.length<65)h.push(h.at(-1));return h});
 html('loss',spark(series,['#da7e30','#586fb0','#07826d'],490,177,true));
 set('moves','纵轴为训练 RMSE，横轴为候选图数或更新次数。整图搜索新建 63 张图。有符号微调保留全部路径，更新 '+R[3].moves.length+' 次，改动 '+R[3].gains.filter(v=>v!==1).length+' 个交点增益。提前停止后曲线延续末值。');
 html('borderTable',table(['边界','中心','边孔','角孔','中心最强'],Object.entries(REF.geometry).map(([name,q])=>[walls[name],fmt(q.wCenter,3),fmt(q.wSide,3),fmt(q.wCorner,3),fmt(q.centerWins*100,2)+'%'])));
 html('reference',table(['运算','整图重抽','非负微调','有符号微调','九路读出','单孔调制','双孔调制','无立方体 · 调制'],Object.entries(REF.trials).map(([k,a])=>[C.rules[k].label,...['random64','localPositive','localSigned','split','gate1','gate2','noCubeGate2'].map(v=>eCell(a[v].mean))])));
 current={mode:'compare',results:R};
}
function render(){
 sync();
 const isMain=page==='feedback',isDesign=page==='design',isCompare=page==='compare';
 visible('topGrid',!isCompare);visible('bottomGrid',!isCompare);visible('feedPanel',isMain);visible('designPanel',isDesign);visible('wiring',isDesign);visible('compare',isCompare);
 const headline=isCompare?['用没见过的输入检验线路','每个方法只用训练样本选参数，再用同一批新输入检验。']:isDesign?['测一测，哪个孔的影响最大？','改变碰壁方式、距离衰减或单条支线，比较每个孔的单位响应。']:mode==='loop'?['让输出循环回到输入','调节回送系数，观察输出怎样趋于稳定、振荡或发散。']:mode==='learn'?['用输出误差校准输入','训练时用每一次预测误差微调输入增益。试试带减法的加权和。']:['把输出送回输入','先读一个孔，再用它的输出调节其他孔的增益。拖动反馈强度，观察结果怎样变化。'];
 set('title',headline[0]);set('sub',headline[1]);
 set('status',isMain&&mode!=='loop'?data.train.X.length+' 组训练　/　256 组测试':'9 孔　/　36 支线　/　种子 '+t.cfg.seed);
 if(isMain)feedback();else if(isDesign)design();else compare();
}
function updateDesign(){
 const old=t.cfg,seed=Math.round(Math.min(999999,Math.max(0,num('seed')||0)));$('seed').value=seed;
 const q={...old,seed,prob:num('prob'),focus:num('focus'),wind:num('wind'),kernel:val('kernel'),[val('kernel')==='exp'?'q':'p']:num('param')};
 if(q.seed!==old.seed)delete q.versions;
 t=C.build(q);f=C.forward(t);lineMessage='';resetLearn();render()
}
function changePage(next){page=next;render();window.scrollTo(0,0)}
function seg(id,fn){on(id,'click',e=>{const b=e.target.closest('button');if(b)fn(b.dataset.v||b.dataset.page)})}
seg('nav',changePage);
seg('mode',v=>{mode=v;render()});
seg('view',v=>{view=v;render()});
seg('wall',v=>{t=C.build({...t.cfg,wall:v});f=C.forward(t);lineMessage='';resetLearn();render()});
on('resetView','click',canvas.reset);
for(const id of ['rule','compRule'])on(id,'change',()=>{task=val(id);setX(samples[task]);resetData();render()});
for(const id of ['dataMode','compData'])on(id,'change',()=>{sampleMode=val(id);resetData();render()});
on('source','change',()=>{fit=null;render()});
for(const id of ['alpha','rate','epochs','rounds','beta','loopPort','terminalView'])on(id,'input',render);
for(const id of ['wind','param','prob'])on(id,'input',updateDesign);
on('focus','change',()=>{$('wind').value=0;updateDesign()});
on('seed','change',updateDesign);
on('shuffle','click',()=>{$('seed').value=(num('seed')+1)%1000000;updateDesign()});
function initKernel(){
 const exp=val('kernel')==='exp';
 Object.assign($('param'),{min:exp?.1:.5,max:exp?.99:3,step:exp?.01:.05,value:exp?t.cfg.q:t.cfg.p});
 set('paramLabel',exp?'每单位距离保留比例 q':'衰减指数 p')
}
on('kernel','change',()=>{initKernel();updateDesign()});
on('oneLine','click',()=>{
 const i=num('focus'),id=i*4+num('direction'),w=f.w,old=t,original=t.paths[id].points;
 let count=0;
 do{t=C.rewire(t,id);count++}while(count<12&&JSON.stringify(original)===JSON.stringify(t.paths[id].points)&&t.cfg.prob>0);
 f=C.forward(t);resetLearn();
 lineMessage=JSON.stringify(original)===JSON.stringify(t.paths[id].points)?'路径未变，调高横移概率再试。':port(i)+'的'+dirs[id%4]+'支已重布，其余 35 支路径保持不变。交汇次数从 '+old.events.length+' 变为 '+t.events.length+'，该孔响应从 '+fmt(w[i],3)+' 变为 '+fmt(f.w[i],3)+'。';
 render();
});
on('defaults','click',()=>{
 t=C.build();f=C.forward(t);resetLearn();lineMessage='';
 for(const id of ['seed','kernel','prob','wind','focus'])$(id).value=t.cfg[id];$('direction').value=0;initKernel();render();
});
on('restore','click',()=>{
 task='product';sampleMode='mix';dataSeed=20261227;mode='gate';setX(samples.product);
 for(const [key,v] of Object.entries({source:'one',alpha:1,rate:.65,epochs:24,loopPort:4,beta:.3,rounds:12}))$(key).value=v;
 resetData();render()
});
on('example','click',()=>{setX(samples[task]);render()});
on('roll','click',()=>{setX(C.arr(9,()=>Math.round(Math.random()*20-10)/10));render()});
on('zero','click',()=>{setX(C.arr(9,()=>0));render()});
for(let i=0;i<9;i++){
 on('x'+i,'input',()=>{x[i]=Math.max(-100,Math.min(100,num('x'+i)||0));render()});
 on('x'+i,'change',()=>$('x'+i).value=x[i]);
}
on('changeData','click',()=>{dataSeed++;resetData();render()});
on('next','click',()=>changePage('compare'));
on('help','click',()=>$('guide').showModal());on('close','click',()=>$('guide').close());
on('export','click',()=>{
 const copy={version:'2.0',page,mode,task,formula:C.rules[task].formula,sampleMode,dataSeed,inputs:x,cfg:t.cfg,params:Object.fromEntries(['source','alpha','loopPort','beta','rounds','rate','epochs'].map(id=>[id,val(id)])),
  pathOrder:t.order,paths:t.paths,events:t.events,rawResponse:f.w,grouped:f.rows,results:current,comparison:experiments(),
  training:data.train,holdout:data.test.X.map((input,i)=>({input,expected:data.test.y[i],prediction:current.predict?.(input)}))};
 const url=URL.createObjectURL(new Blob([JSON.stringify(copy,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='CubeLab2_'+t.cfg.seed+'_'+task+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
});
setX(x);render();

