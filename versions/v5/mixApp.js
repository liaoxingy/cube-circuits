const C=MixedCases,R=Wiring,M=Mixer;
const mix={n:64,seed:892,ds:4051,id:5,angle:28,epoch:43,reportN:64};
function mixDefault(){
 Object.assign(mix,{n:64,seed:892,ds:4051,id:5,angle:28,epoch:43});
 set({task5:'chain',scheme5:'route',mx5:.42,my5:-.3});
 mixedTrain(true)
}
function mixedTrain(newStream=false){
 if(!mix.env||mix.env.hw.t.seed!==mix.seed)mix.env=C.setup(mix.seed);
 mix.data=C.data(val('task5'),mix.n,mix.ds);
 mix.run=C.modes(mix.data,mix.env);
 press('n5',mix.n);
 if(newStream){
  mix.d=C.stream(mix.ds);mix.mem=C.replay(mix.env,mix.d,'memory');mix.short=C.replay(mix.env,mix.d,'history');
  mixedEpoch(mix.epoch)
 }
 mixedMethod(true)
}
function mixedMethod(resetId=false){
 const key=val('scheme5'),memo=mix.run.memo,choice=mix.choice=memo[key],{model,plan:p}=choice;
 if(resetId)mix.id=model.ids.includes(6)?6:(model.ids[2]??p.available[2]??(val('task5')==='pair'?2:5));
 txt('mixSeed','线路 '+mix.seed+'　样本 '+mix.ds);
 cards('mixRead',[['训练 RMSE',num(choice.train)],['测试 RMSE',num(choice.test)],['仅主频 · 测试',num(memo.add.test)]]);
 cards('numbers5',[['可达组合频率',(p.available.length-2)+' / 6'],['入选组合频率',model.ids.length-2],['首级交汇机会',p.hits??'—'],['候选传输总步数',p.cost??'—']]);
 const methods=Object.keys(C.names);
 table('compare5',['方法','可达数','候选步数','测试 RMSE'],methods.map(mode=>{
  const q=memo[mode];return [C.names[mode],q.plan.available.length-2,q.plan.cost??'—',num(q.test)]
 }),methods.indexOf(key));
 const formulas={chain:'两个主频上叠加 2A−B 和 A+2B',pair:'两个主频上叠加 A+B 和 A−B',both:'两个主频上叠加 A+B、A−B、2A−B 和 A+2B',outside:'两个主频上叠加 0.32 sin(5x+8x²−4y+0.9)',base:'只含两个主频与常数项'};
 txt('formula5','本轮出题方式为'+formulas[val('task5')]+'。模型只读取训练坐标与带噪声的标签，噪声标准差为 0.03。测试使用 1,024 个独立点的无噪声真值。');
 mixedWire();mixedSlice()
}
function mixedWire(){
 const {plan:p,model}=mix.choice,id=mix.id,entry=p.steps[(id-2)>>1];
 html('tones5',R.labels.slice(2).map((title,j)=>{
  const k=j+2,type=model.ids.includes(k)?'used':p.available.includes(k)?'idle':'blocked';
  return '<button data-v="'+k+'" class="'+type+'">'+title+'<small>'+({used:'读出',idle:'可达',blocked:'不可达'})[type]+'</small></button>'
 }).join(''));
 press('tones5',id);txt('wireTitle','追踪分量　'+R.labels[id]);
 const [a,b]=R.pairs[id],w=model.W[0].map((z,i)=>(a*z+b*model.W[1][i]).toFixed(2));
 const desc=!entry?'线路无法产生所选分量。切换到按可达频率选孔，观察误差变化。':model.ids.includes(id)?'训练残差支持这一项，已接入总节点。':'该项可以生成，本轮没有直接读出。';
 html('detail5','<b>角频率向量　('+w.join(', ')+')</b><br>'+desc);
 $('detail5').classList.toggle('warn',!entry);
 range('theta5',mix.angle);txt('degrees5',mix.angle+'°');
 html('wires5',Figures.mixedCube(mix.env,p,id,mix.angle))
}
function mixedSlice(){
 const x=+val('mx5'),y=+val('my5'),v=[x,y],model=mix.choice.model,add=mix.run.memo.add.model,f=mix.data.f;
 range('mx5',x);range('my5',y);txt('mxv5',x.toFixed(2));txt('myv5',y.toFixed(2));
 html('slice5',Figures.signals(f,pt=>M.predict(add,pt),pt=>M.predict(model,pt),x,y));
 const q=M.evaluate(model,v,model.plan.mode==='free'?null:mix.env.hw);
 html('lookup5','<b>总输出　'+num(q.value,6)+'</b>　　 真值　'+num(f(v),6)+'　　 绝对偏差　'+num(Math.abs(q.value-f(v)),6)+'　　 偏置　'+num(q.bias));
 table('weights5',['分量','角频率向量','拟合幅度','当前贡献'],model.ids.map((k,j)=>{
  const [a,b]=R.pairs[k],frequency=model.W[0].map((z,i)=>num(a*z+b*model.W[1][i],2));
  return [R.labels[k],'('+frequency.join(', ')+')',num(Math.hypot(model.w[2*j+1],model.w[2*j+2])),num(q.parts[j])]
 }),model.ids.indexOf(mix.id))
}
function mixedEpoch(v){
 const k=mix.epoch=+v,now=mix.mem.trace[k-1],control=mix.short.trace[k-1];
 press('jump5',k);range('epoch5',k);txt('index5',k+' / 66');
 html('series5',Figures.onlinePlot(mix.mem.trace,mix.short.trace,k));
 const events=now.events.map(e=>R.labels[e.id]+' '+kinds[e.kind]).join('，')||'支路状态保持';
 html('message5','<b>第 '+k+' 批　'+events+'</b><br>记忆版更新前 '+num(now.before)+'，更新后 '+num(now.after)+'。只记短期证据的对照组更新后为 '+num(control.after)+'。');
 table('live5',['交汇读出','状态','当前同相增益','当前正交增益','已存增益幅度'],now.cells.map(c=>[R.labels[c.id],c.live?'活跃':c.saved?'休眠':'未开启',num(c.w[0]),num(c.w[1]),c.saved?num(Math.hypot(...c.saved)):'—']),now.cells.findIndex(c=>now.events.some(e=>e.id===c.id)))
}
function mixSave(){
 const z=M.start(M.solve(mix.d.cal,mix.mem.z.base.plan,mix.mem.z.base.W,[0,1]).model);
 for(const ds of mix.d.batches.slice(0,mix.epoch))M.update(z,ds);
 exportFile(z,'mixed-state-'+mix.epoch)
}
function mixedBench(n){
 mix.reportN=+n;press('reportN5',n);const r=Report.mix;
 table('table5',['任务','第四版','限一次交汇','按频率与方向','优先靠近中心','交点数最多','按可达频率','不限线路'],r.keys.map(k=>[C.tasks[k],...['v4','first','polar','center','degree','route','free'].map(s=>num(r.stat[k][n][s]))]));
 html('hidden5','另做 32 组盲测，固定 64 个训练点。从六个候选中随机选 1 至 3 项生成标签。按可达频率选孔的模型有 <b>'+r.blind.exact+' / 32</b> 组完整选对频率，平均 RMSE 为 '+num(r.blind.route)+'。');
 table('ablate5',['选孔方式','平均首级交汇机会','平均可达数','覆盖全部六项','全部可达时的平均步数'],Object.keys(r.paths).map(k=>{
  const a=r.paths[k];return [C.names[k],num(a.hits,2),num(a.count,2),a.full+' / 32',a.cost===null?'—':num(a.cost,2)]
 }),4);
 const a=r.paired;
 txt('save5','在两种接法都能覆盖六项的 '+a.count+' 组配对线路中，按可达频率选孔的平均传输步数为 '+num(a.route,2)+'，按交点数选孔为 '+num(a.degree,2)+'，前者减少 '+num((1-a.route/a.degree)*100,1)+'%。');
 const titles={v4:'第四版原节点',history:'第五版 · 短期证据',memory:'第五版 · 恢复增益',polar:'第五版 · 恢复增益，按频率分孔'};
 table('scale5',['规模','靠近中心','交点数最多','按频率可达性','共同覆盖','交点优先步数','可达优先步数','降幅'],Object.entries(Report.spatial).map(([k,q])=>[k+'³',q.fullCenter+'/64',q.fullDegree+'/64',q.fullRoute+'/64',q.matched,num(q.degreeCost,1),num(q.routeCost,1),num(q.saved*100,1)+'%']));
 table('online5',['模型','更新前 RMSE','更新后 RMSE','重现初期 RMSE','平均恢复次数'],Object.keys(titles).map(k=>[titles[k],...['before','after','revisit','recalls'].map(v=>num(r.streams[k][v]))]),2)
}
opt('task5',C.tasks);opt('scheme5',C.names);
buttons('n5',v=>{mix.n=+v;mixedTrain()});buttons('tones5',v=>{mix.id=+v;mixedWire();mixedSlice()});
buttons('jump5',mixedEpoch);buttons('reportN5',mixedBench);
$('task5').onchange=()=>mixedTrain();$('scheme5').onchange=()=>mixedMethod();
$('mx5').oninput=$('my5').oninput=mixedSlice;
$('theta5').oninput=()=>{mix.angle=+val('theta5');mixedWire()};
$('turn5').onclick=()=>{mix.angle=28;mixedWire()};
$('rewire5').onclick=()=>{mix.seed+=73;mixedTrain(true)};
$('new5').onclick=()=>{mix.ds+=151;mixedTrain(true)};
$('reset5').onclick=mixDefault;$('epoch5').oninput=()=>mixedEpoch(val('epoch5'));$('archive5').onclick=mixSave;
$('more5').onclick=()=>{mix.reportN=mix.n;navigate('results')};
