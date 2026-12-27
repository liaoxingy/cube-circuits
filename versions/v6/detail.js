function unpack(kind,weights){
 if(['cube','naive','direct'].includes(kind)){
  const [W,w,ids,impl]=weights;return {kind,W,w,ids,impl}
 }
 const [bias,items]=weights;
 return {kind,bias,hidden:items.map(([u,v,b,a,axis])=>({w:[u,v],b,v:a,...(axis===-1?{}:{axis}),act:kind==='fourier'?'cos':'relu'}))}
}
function showMap(){
 const task=val('inspectTask'),trial=+val('trial'),pick=val('method'),source=data.find(q=>q.key===task&&q.trial===trial);
 const options=S.list(source,state.b,state.cap),r=pick==='auto'?S.deploy(options):S.best(options,pick),kind=r?.kind||pick;
 state.network=null;state.exports=[];txt('mTitle',(pick==='auto'?'自动 · ':'')+(methods[kind]||'无可用实现')+'　·　第 '+(trial+1)+' 轮');
 $('saveModel').disabled=$('export').disabled=!r;
 if(!r){
  put('network','<p style="padding:74px 20px">当前资源上限内没有可部署的候选。</p>');
  put('mapInfo','');put('prediction','请放宽上限或切换方法。');put('nodeTable','');txt('legend','未找到满足当前预算的方案');
  txt('mapNote','可以切换到 2 路或 4 路，或者增加乘法与线长上限。');return
 }
 const model=unpack(kind,r.weights),c=Circuit.circuit(model),F=Fabric.fabric(source.network),p=Fabric.embed(F,c,r.cap,r.attempt);
 if(!p||p.wire!==r.wire||p.unique!==r.unique||p.peak>state.cap)throw Error('布线复核失败');
 state.network={model,c,F,p,r};
 put('mapInfo',[['测试 RMSE',fmt(r.test,4)],['实数乘法',r.mul+' / '+state.b.mul],['乘加总数',r.ops+' / '+state.b.ops],['存储字数',r.words+' / '+state.b.words],['三角 / ReLU',r.trig+' / '+r.relu],['通道峰值',p.peak+' / '+state.cap]].map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join(''));
 put('mapNote','线路种子 '+source.network+'，使用 '+p.unique+' 个不同单位段，其中 '+p.added+' 段为原线路之外的新增水平段。每个乘法格点只分配一次实数乘法。');
 state.exports=p.segments.map(([a,b,id])=>({signal:id,x1:F.xyz[a][0],y1:F.xyz[a][1],z1:F.xyz[a][2],x2:F.xyz[b][0],y2:F.xyz[b][1],z2:F.xyz[b][2]}));
 drawMap();query()
}
function drawMap(){
 press('wireMode',state.mode);$('az').value=state.az;txt('azv',state.az+'°');
 if(!state.network)return;
 const {F,p,c}=state.network;
 put('network',Art.network(F,c,p,state.az,state.mode));
 put('legend',state.mode==='crowd'?'<b>青绿 1 路</b>　　 <span style="color:#ffb470">橙色 2 路</span>　　 <span style="color:#e7aaf1">紫色 3 路</span>　　 <span style="color:#fb7991">红色 4 路</span>　　 白色 底面合并':'<b>青绿 定权乘法</b>　　 <span style="color:#ffb470">橙色 信号相乘</span>　　 <span style="color:#d5b5ff">紫色 加减</span>　　 白色 底面合并')
}
function query(){
 const x=+val('x'),y=+val('y');txt('xv',x.toFixed(2));txt('yv',y.toFixed(2));
 if(!state.network)return;
 const {c,F,p}=state.network,v=Circuit.evaluate(c,[x,y],true),out=Circuit.evaluate(c,[x,y]);
 put('prediction','<b>模型预测　'+fmt(out,6)+'</b>　　 底面合并 '+c.taps.length+' 路读出，再加偏置 '+fmt(c.bias,6)+'。');
 const titles={w:'加权',mac:'乘加',mul:'信号相乘',sum:'加法'},act={iq:'正弦与余弦',cos:'余弦',relu:'ReLU'};
 table('nodeTable',['输出编号','格点坐标','操作','激活','输入编号','乘法次数','本次输出'],c.nodes.map((n,i)=>[n.outputs.join(' / '),'('+F.xyz[p.pos[i]].join(', ')+')',n.kind==='sum'&&n.s===-1?'减法':titles[n.kind],act[n.act]||'—',n.input.join(' / '),n.kind==='sum'?0:1,n.outputs.map(j=>fmt(v[j],5)).join(' / ')]),-1)
}
function download(name,s,type){
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([s],{type}));link.download=name;
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function reset(){
 Object.assign(state,{index:2,b:{...S.presets[2]},cap:2,scale:'linear',mode:'crowd',az:32});
 Object.entries({task:'mixed',target:'.05',objective:'ops',method:'cube',trial:0,inspectTask:'both',x:.42,y:-.30,costSlider:0}).forEach(([k,v])=>$(k).value=v);
 $('edit').hidden=true;txt('custom','调节上限');render()
}
put('budgets',Object.keys(fields).map(k=>'<label>'+fields[k]+'<input type="number" id="b_'+k+'" min="1" max="'+maxima[k]+'" step="1"></label>').join(''));
for(const k of Object.keys(fields))$('b_'+k).onchange=()=>{
 state.index=-1;state.b[k]=Math.max(1,Math.min(maxima[k],Math.round(+val('b_'+k)||1)));render()
};
opt('task',S.tasks);opt('inspectTask',Object.fromEntries(tKeys.map(k=>[k,S.tasks[k]])));opt('method',{...methods,auto:'自动部署 · 固定 V6 预测函数'});
opt('trial',Object.fromEntries(data.filter(q=>q.key==='both').map(q=>[q.trial,'第 '+(q.trial+1)+' 轮'])));
buttons('menu',v=>{
 if(v==='map'&&tKeys.includes(val('task')))$('inspectTask').value=val('task');
 go(v)
});
buttons('limit',v=>{state.cap=+v;render()});
buttons('preset',v=>{state.index=+v;state.b={...S.presets[v]};render()});
buttons('scale',v=>{state.scale=v;budgetChart()});
buttons('wireMode',v=>{state.mode=v;drawMap()});
buttons('budgetTable',k=>{
 const t=val('task');$('method').value=k;$('inspectTask').value=tKeys.includes(t)?t:'both';go('map')
});
$('task').onchange=$('target').onchange=$('objective').onchange=render;
$('inspectTask').onchange=$('trial').onchange=$('method').onchange=showMap;
$('x').oninput=$('y').oninput=query;$('az').oninput=()=>{state.az=+val('az');drawMap()};
$('straight').onclick=()=>{state.az=32;drawMap()};$('costSlider').oninput=showCost;
$('costLink').onclick=()=>go('goal');$('reset').onclick=reset;
$('autoMap').onclick=()=>{
 const t=val('task');$('method').value='auto';$('inspectTask').value=tKeys.includes(t)?t:'both';
 state.index=-1;state.b={...state.b,act:4};go('map')
};
$('custom').onclick=()=>{$('edit').hidden=!$('edit').hidden;txt('custom',$('edit').hidden?'调节上限':'收起上限')};
$('saveModel').onclick=()=>{
 if(!state.network)return;
 const {model,c,F,p,r}=state.network;
 download('cube6-'+r.key+'-'+r.name+'-'+r.network+'.json',JSON.stringify({task:r.key,trial:r.trial,name:r.name,seed:F.seed,model,circuit:c,layout:p,budget:state.b,cap:state.cap},null,2),'application/json')
};
$('export').onclick=()=>{
 const rows=state.exports;if(!rows.length)return;
 const header=['capacity','maxMul','maxOps','maxWire','maxWords','maxNonlinear',...Object.keys(rows[0])];
 const prefix=[state.cap,state.b.mul,state.b.ops,state.b.wire,state.b.words,state.b.act];
 download('cube6-'+state.tab+'.csv',[header.join(','),...rows.map(r=>prefix.concat(Object.values(r)).join(','))].join('\n'),'text/csv')
};
reset();
return {state,data,go,query}
})();
