'use strict';
const Lab=(()=>{
const S=Score,methods=S.schemes,keys=Object.keys(methods),$=id=>document.getElementById(id),put=(id,x)=>$(id).innerHTML=x,txt=(id,x)=>$(id).textContent=x,val=id=>$(id).value;
const data=Benchmarks.map(([key,trial,network,rows])=>({key,trial,network,rows:rows.map(([kind,name,val,test,mul,add,words,trig,relu,ps,weights])=>({kind,name,val,test,mul,add,ops:mul+add,words,trig,relu,weights,
 plans:ps.map(p=>p&&{wire:p[0],unique:p[1],cap:p[2],attempt:p[3],peak:p[4],added:p[5]})}))}));
const fmt=(v,k=1)=>v===null||v===undefined||!Number.isFinite(v)?'—':v.toFixed(k);
const pct=x=>x===null||!Number.isFinite(x)?'—':(Math.abs(x)<.0005?'0.0':(x>0?'+':'−')+fmt(Math.abs(x)*100))+'%';
const ratio=x=>'<span class="'+(x>0?'pos':x<0?'neg':'')+'">'+pct(x)+'</span>';
const color=x=>x>0?'pos':x<0?'neg':'';
const withCoverage=r=>fmt(r.avg.test,4)+(r.picked===r.n?'':' <small>('+r.picked+'/'+r.n+')</small>');
const opt=(id,values)=>put(id,Object.entries(values).map(([a,b])=>'<option value="'+a+'">'+b+'</option>').join(''));
const buttons=(id,f)=>$(id).onclick=e=>{const b=e.target.closest('button[data-k]');if(b)f(b.dataset.k)};
const press=(id,selected)=>$(id).querySelectorAll('button[data-k]').forEach(v=>{const active=v.dataset.k===String(selected);v.classList.toggle('on',active);v.setAttribute('aria-pressed',String(active))});
const table=(id,heads,rows,hi=0)=>put(id,'<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr'+(i===hi?' class="chosen"':'')+'>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>');
const fields={mul:'实数乘法',ops:'乘加总数',wire:'通道线长',words:'存储字数',act:'非线性调用'};
const maxima={mul:128,ops:256,wire:1600,words:300,act:50};
const pages={
 budget:['同一套资源，谁预测得更准','对照六种实现。在每轮可部署的候选中，按验证误差选出模型，再看独立测试结果。'],
 goal:['达到同样精度，要用多少资源','先固定同一个函数核对开销，再按误差上限比较不同模型。'],
 map:['沿着信号检查一轮推理','选择单项任务、轮次与模型，查看按当前预算重新构建的格点线路。'],
 rules:['怎样判断资源是否公平','预算约束覆盖单次推理中的计算、通道与存储。这里说明具体计数方法和实验边界。']
};
const state={tab:'budget',cap:2,index:2,b:{...S.presets[2]},scale:'linear',network:null,mode:'crowd',exports:[],az:32};
const tKeys=Object.keys(S.tasks).filter(k=>k!=='mixed'&&k!=='all');
function filters(){
 const {b,index,cap,tab}=state;
 $('export').disabled=false;
 press('menu',tab);press('limit',cap);press('preset',index);
 for(const k of Object.keys(pages))$(k).hidden=k!==tab;
 $('controls').hidden=tab==='rules';$('export').hidden=tab==='rules';
 $('task').disabled=tab==='map';
 txt('heading',pages[tab][0]);txt('intro',pages[tab][1]);
 txt('samples',tab==='rules'?'6 类函数　·　32 组种子':tab==='map'?'每格至多一次实数乘法':data.filter(d=>S.inTask(d,val('task'))).length+' 组配对实验');
 put('capSummary','<span>每节点最多 <b>1 次乘法</b></span>'+Object.keys(fields).map(k=>'<span>'+fields[k]+'<b>≤ '+b[k]+(k==='wire'?' 格':'')+'</b></span>').join(''));
 for(const k of Object.keys(fields))$('b_'+k).value=b[k]
}
function render(){
 filters();
 if(state.tab==='budget')showBudget();
 if(state.tab==='goal')showGoal();
 if(state.tab==='map')showMap()
}
function go(tab){state.tab=tab;render();window.scrollTo(0,0)}
function budgetChart(){press('scale',state.scale);put('barChart',Art.bars(state.budget.rows,state.scale==='log'))}
function showBudget(){
 const t=val('task'),b=state.b,cap=state.cap,q=state.budget=S.compare(data,t,b,cap),rows=q.rows,a=rows[0];
 const curr=rows[0].avg;budgetChart();
 put('chartFoot','每轮使用 <b>64</b> 个训练点、<b>32</b> 个验证点和 <b>1,024</b> 个独立测试点。');
 txt('valid',a.picked+' / '+a.n+' 组可部署');
 put('gauges',Object.keys(fields).map(k=>{
  const v=k==='act'&&a.picked?curr.trig+curr.relu:curr[k];
  return '<div class="gauge"><div class="flex"><span>'+fields[k]+'</span><span class="digits">'+fmt(v)+' / '+b[k]+'</span></div><div class="track"><i style="width:'+Math.min(100,100*v/b[k])+'%"></i></div></div>'
 }).join(''));
 const eq=S.exact(data,t,b,cap);
 const reduction=eq.ratioV5,more=eq.ratioDirect;
 put('firstNote',eq.n?('固定相同预测函数，在 '+eq.n+' 组共同可部署的电路中，V6 相对 V5 的乘加节省率为 <b>'+pct(reduction.ops)+'</b>，通道线长节省率为 <b>'+pct(reduction.wire)+'</b>。'):'当前预算没有能同时部署三种等价实现的任务。可增加通道或资源上限。');
 table('budgetTable',['方法','有效数','测试 RMSE','实数乘法','乘加总数','三角函数','ReLU','存储字数','通道线长','去重段长'],rows.map(r=>[
  '<button class="link" data-k="'+r.kind+'">'+methods[r.kind]+'</button>',r.picked+'/'+r.n,fmt(r.avg.test,4),...['mul','ops','trig','relu','words','wire','unique'].map(k=>fmt(r.avg[k]))]));
 const variants=S.caps.map(c=>c===cap?q:S.compare(data,t,b,c));
 table('channelTable',['方法','1 路','2 路','4 路'],keys.map((k,j)=>[methods[k],...variants.map(x=>withCoverage(x.rows[j]))]));
 const paired=variants[0].selection.map((_,j)=>variants.map(x=>x.selection[j].choices.cube)).filter(row=>row.every(Boolean));
 txt('channelPaired',paired.length?'只看立方体在三档都能部署的 '+paired.length+' 组，1、2、4 路的平均测试 RMSE 依次为 '+variants.map((_,j)=>fmt(S.average(paired,x=>x[j].test),4)).join('、')+'。':'三档没有共同可部署的立方体模型。');
 const cases=data.filter(v=>S.inTask(v,t)),ci=S.caps.indexOf(cap);
 table('rejectTable',['方法','候选数','未布通','超其余预算','可选'],keys.map(k=>{
  let n=0,u=0;
  for(const d of cases)for(const r of d.rows)if(r.kind===k){n++;if(!r.plans[ci])u++}
  const m=q.selection.reduce((s,v)=>s+v.options.filter(w=>w.kind===k).length,0);
  return [methods[k],n,u,n-u-m,m]
 }));
 table('allTable',['测试任务',...Object.values(methods)],tKeys.map(k=>[S.tasks[k],...S.compare(data,k,b,cap).rows.map(withCoverage)]),tKeys.indexOf(t));
 state.exports=q.selection.flatMap(s=>keys.map(k=>rowData(s,k)))
}
const rowData=(s,k)=>{const r=s.choices[k];return {task:s.key,trial:s.trial,method:k,name:r?.name,val:r?.val,test:r?.test,mul:r?.mul,add:r?.add,ops:r?.ops,trig:r?.trig,relu:r?.relu,words:r?.words,wire:r?.wire,unique:r?.unique,peak:r?.peak}};
function showGoal(){
 const t=val('task'),b=state.b,cap=state.cap,g=+val('target'),obj=val('objective');
 const exact=state.exact=S.exact(data,t,b,cap),v=exact.values,u=exact.ratioV5;
 txt('identCount',exact.n+' 组共同部署');
 put('exactCards',[['V6 较 V5 少用乘法',u.mul],['乘加节省率',u.ops],['通道线长节省率',u.wire],['去重段长节省率',u.unique]].map(([name,ratio])=>'<div><small>'+name+'</small><b class="'+color(ratio)+'">'+pct(ratio)+'</b></div>').join(''));
 table('exactTable',['同一预测函数','实数乘法','加减法','乘加总数','三角调用','存储字数','通道线长','去重段长','测试 RMSE'],['cube','naive','direct'].map(k=>[methods[k],...['mul','add','ops','trig','words','wire','unique'].map(a=>fmt(v[k][a])),fmt(v[k].test,4)]));
 const extra=exact.ratioDirect;
 put('exactNote',!exact.n?'当前预算过小，没有共同可部署的方案。':'同一组频率可在推理前展开成多个余弦项。与直接求值相比，V6 的乘加节省率为 <b>'+pct(extra.ops)+'</b>，通道线长节省率为 <b>'+pct(extra.wire)+'</b>。负值表示立方体需要更多资源。');
 showCost();
 const acts=[...new Set([4,6,b.act])].sort((a,b)=>a-b);
 table('autoTable',['非线性上限','V6 可部署','用直接求值','用混频','测试 RMSE','乘加总数','通道线长','较纯混频省乘加','较纯混频省线长'],acts.map(act=>{
  const a=S.automatic(data,t,{...b,act},cap);
  return [act+' 次'+(act===b.act?' · 当前':''),a.n,a.direct,a.mixer,fmt(a.selected.test,4),fmt(a.selected.ops),fmt(a.selected.wire),ratio(a.saving.ops),ratio(a.saving.wire)]
 }),acts.indexOf(b.act));
 const q=S.compare(data,t,b,cap,g,obj);
 const limits=[...new Set([4,5,6,20,b.act])].sort((a,b)=>a-b);
 const scans=limits.map(act=>act===b.act?q:S.compare(data,t,{...b,act},cap,g,obj));
 table('actTable',['方法',...limits.map(k=>k+' 次'+(k===b.act?' · 当前':''))],keys.map((k,j)=>[methods[k],...scans.map(z=>z.rows[j].hits+'/'+z.rows[j].n)]));
 txt('actLabel','RMSE ≤ '+g.toFixed(2)+'　·　每格为达标轮数 / 总轮数');
 table('goalTable',['对照方法','共同达标','V6 乘加','对照乘加','乘加节省率','V6 线长','对照线长','线长节省率','去重段长节省率'],q.rows.slice(1).map(r=>[methods[r.kind],r.matched+'/'+r.n,fmt(r.cube.ops),fmt(r.other.ops),ratio(r.saving.ops),fmt(r.cube.wire),fmt(r.other.wire),ratio(r.saving.wire),ratio(r.saving.unique)]),-1);
 const a=q.rows[0];
 put('goalNote','立方体的 '+a.n+' 轮实验中，'+a.possible+' 轮有方案能部署，'+a.picked+' 轮通过验证误差门槛，'+a.hits+' 轮也通过独立测试。线长列使用通道线长，单位为格。');
 table('hitTable',['方法','有可行候选','验证达标','通过独立测试','入选模型测试 RMSE','入选模型平均乘法','三角调用','ReLU'],q.rows.map(r=>[methods[r.kind],r.possible,r.picked,r.hits,fmt(r.avg.test,4),fmt(r.avg.mul),fmt(r.avg.trig),fmt(r.avg.relu)]));
 state.exports=q.selection.flatMap(s=>keys.map(k=>({...rowData(s,k),target:g,priority:obj,hit:+(!!s.choices[k]&&s.choices[k].test<=g)})))
}
function showCost(){
 const q=state.exact,v=q.values,w=+val('costSlider');txt('costText',w+' 单位');
 if(!q.n){txt('costLine','没有可折算的配对');return}
 const delta=v.direct.trig-v.cube.trig,cross=(v.cube.ops-v.direct.ops)/delta;
 const msg=['cube','naive','direct'].map(k=>methods[k]+' <b>'+fmt(v[k].ops+w*v[k].trig)+'</b>').join('　　 ');
 put('costLine',msg+(delta>0&&cross>0?'。V6 与直接求值在每次三角调用约 '+fmt(cross)+' 单位时持平。':''))
}

