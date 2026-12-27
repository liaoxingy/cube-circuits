'use strict';
const Lab=(()=>{
 const $=id=>document.getElementById(id),put=(id,v)=>$(id).innerHTML=v;
 const S=Compare,N=S.names,K=S.models,D=database,raw=D.data.map(arr=>arr.map(v=>{
  const o={meet:true,groups:v.slice(D.cols.length)};D.cols.forEach((key,i)=>o[key]=v[i]);return o
 }));
 const defaults={...S.config,opp:'naive',stage:1},state={...defaults};
 const items={
  base:['研究对象',{cube:N.cube,auto:N.auto}],opp:['重点对照',N],task:['任务范围',S.tasks],goal:['RMSE 上限',{'.10':'0.10','.05':'0.05'}],
  mode:['权重实现',{fixed:'固化权重',reload:'可改写权重'}],
  stage:['寄存器设置',{1:'仅输入与输出',2:'激活后加一级'}],priority:['达标后优先',{area:'面积最小',power:'功耗最低',latency:'延迟最短'}],
  act:['非线性上限',{4:'4 次',6:'6 次',20:'20 次'}],pitch:['每格等效线长',{75:'75 μm',150:'150 μm',300:'300 μm'}],common:['比较范围',{false:'逐项配对',true:'全部共同达标'}]
 };
 const num=(v,n=1)=>v==null||!Number.isFinite(v)?'—':v.toFixed(n);
 function diff(v){
  if(v==null)return '—';if(Math.abs(v)<.0005)return '持平';
  return (v>0?'省 ':'多 ')+num(100*Math.abs(v))+'%'
 }
 const hue=v=>Math.abs(v)<.0005?'':v>0?'good':'bad';
 const tbl=(id,headers,rows,active=-1,pick=-1)=>put(id,'<table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map((row,i)=>'<tr class="'+(active===i?'active':pick===i?'pick':'')+'">'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>');
 function init(){
  put('controls',Object.entries(items).map(([key,[title,opts]])=>{
   const list=Object.entries(opts).filter(([v])=>key!=='opp'||v!==state.base);
   return '<label>'+title+'<select id="'+key+'">'+list.map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label>'
  }).join(''));
  for(const key of Object.keys(items)){
   const el=$(key);
   el.value=key==='goal'?state.goal.toFixed(2).slice(1):String(state[key]);
   el.onchange=()=>{
    state[key]=key==='common'?el.value==='true':typeof defaults[key]==='number'?+el.value:el.value;
    if(key==='base'){if(state.opp===state.base)state.opp='naive';init()}
    update()
   }
  }
 }
 const metrics=['area','power','latency'],units=['mm²','mW','ns'],heads=['单元面积','平均功耗','单次延迟'];
 const fmt=(k,v)=>v==null?'—':k==='power'?num(v/1000,3):num(v,k==='area'?4:1);
 const val=(k,v)=>fmt(k,v)+' '+units[metrics.indexOf(k)];
 let current,exported;
 function update(){
  const rows=raw[state.stage-1],q=current=S.select(rows,state),bi=K.indexOf(state.base),oi=K.indexOf(state.opp),base=q.rows[bi],r=q.rows[oi],h=state.common?q.shared:base.hits;
  const target=N[state.base];
  put('headline',target+' <em>对比</em> '+N[state.opp]);
  put('match',r.matched+' / '+q.count+' 轮共同达标');
  put('cards',metrics.map((k,j)=>'<div><small>'+heads[j]+'</small><b>'+fmt(k,r.a[k])+'<i>'+units[j]+'</i></b><em class="'+hue(r.saving[k])+'">'+diff(r.saving[k])+'</em></div>').join(''));
  put('caption',r.matched?'上方为研究对象的配对均值。'+N[state.opp]+' 在这批任务中平均占用 '+val('area',r.b.area)+'，平均功耗 '+val('power',r.b.power)+'，延迟 '+val('latency',r.b.latency)+'。':'该范围没有共同达标的轮次。尝试放宽误差门槛，或切换为逐项配对。');
  const peers=q.rows.filter(v=>v.kind!==state.base);
  tbl('savings',['对照实现','共同达标','面积变化','功耗变化','延迟变化','对象 RMSE','对照 RMSE'],peers.map(y=>[N[y.kind],y.matched+' / '+q.count,...metrics.map(k=>'<strong class="'+hue(y.saving[k])+'">'+diff(y.saving[k])+'</strong>'),num(y.a.test,4),num(y.b.test,4)]),-1,peers.indexOf(r));
  put('counts','当前共有 '+q.shared+' 轮所有实现均达标。'+(state.common?'各行比较同一批任务。':'每行仅使用双方都达标的任务，行与行的任务难度可能不同。')+' 变化值以对照方法为基准。');
  const auto=q.rows[6];
  put('policy','自动部署共 '+auto.hits+' 轮达标，其中 '+auto.direct+' 轮直接求值，'+(auto.hits-auto.direct)+' 轮保留交汇混频。部署前先锁定 V6 学到的频率组，再按当前硬件目标选择实现。');
  const max=metrics.map(k=>Math.max(1e-9,...q.rows.map(y=>y.avg[k]||0)));
  const bar=(k,j,v)=>fmt(k,v)+(v==null?'':'<div class="gauge"><i style="width:'+num(100*v/max[j],2)+'%"></i></div>');
  tbl('absolute',['方法','验证达标','最终达标','测试 RMSE','面积 mm²','功耗 mW','延迟 ns','最慢一级 ns'],q.rows.map(y=>[N[y.kind],y.selected,y.hits+' / '+q.count,num(y.avg.test,4),...metrics.map((k,j)=>bar(k,j,y.avg[k])),num(y.avg.crit)]),bi,oi);
  const pairId=base.good.map(y=>y.id);
  const mean=(level,metric)=>{
   const k=state.pitch!==150&&metric!=='area'?metric+state.pitch:metric;
   return S.mean(pairId.map(i=>raw[level][i]),k)
  };
  const delta=metrics.map(k=>pairId.length?1-mean(1,k)/mean(0,k):null);
  tbl('pipe',['同一批电路','面积 mm²','功耗 mW','延迟 ns'],[0,1].map(i=>[i?'加寄存器':'原始实现',...metrics.map(k=>fmt(k,mean(i,k)))]).concat([['变化',...delta.map(x=>'<b class="'+hue(x)+'">'+diff(x)+'</b>')]]),state.stage-1);
  put('effect',target+' 的 '+pairId.length+' 个达标模型，冻结权重和路线，仅在激活后插入寄存器。寄存器能阻止短脉冲进入下一级，也要等待新的采样时刻。');
  const colors=['#087961','#5590bd','#f5a440','#9986c9'],tags=['算术','非线性','线路与扇出','寄存器'];
  const frac=[0,4].map(j=>{
   const sums=tags.map((_,l)=>base.good.reduce((t,y)=>t+y.groups[l+j],0)),all=sums.reduce((a,b)=>a+b,0);
   return sums.map(v=>all?v/all:0)
  });
  put('barchart',!pairId.length?'没有达标模型':frac.map((f,j)=>'<div class="line"><small>'+(j?'动态能量':'单元面积')+'</small><small>'+tags[f.indexOf(Math.max(...f))]+'占 '+num(Math.max(...f)*100)+'%</small></div><div class="seg">'+f.map((w,i)=>'<i title="'+tags[i]+' '+num(w*100)+'%" style="width:'+(100*w)+'%;background:'+colors[i]+'"></i>').join('')+'</div>').join(''));
  put('legend',tags.map((t,i)=>'<span><i class="dot" style="background:'+colors[i]+'"></i>'+t+'</span>').join(''));
  put('groupnote','以当前入选模型在 150 μm 下的总量计算。线路含分支驱动和中继器。各单元本地连线的负载归到驱动单元。');
  const pitches=[75,150,300];
  tbl('wires',['每格','对象功耗 mW','对照功耗 mW','功耗变化','对象延迟 ns','对照延迟 ns','延迟变化'],pitches.map(p=>{
   const a=r.base.map(v=>rows[v.id]),b=r.others.map(v=>rows[v.id]),line=[p+' μm'];
   for(const k of ['power','latency']){let s=p===150?k:k+p,u=S.mean(a,s),v=S.mean(b,s);line.push(fmt(k,u),fmt(k,v),diff(v?1-u/v:null))}
   return line
  }),pitches.indexOf(state.pitch));
  const all=S.select(rows,{...state,task:'all'});
  tbl('cover',['任务',...Object.values(N)],S.six.map(t=>[S.tasks[t],...all.rows.map(y=>y.good.filter(x=>x.key===t).length+' / 32')]),S.six.indexOf(state.task));
  const ex=D.same[0];
  put('strict','对 '+ex.n+' 组混频任务逐点核对，V6 与 V5 的 '+ex.samples.toLocaleString('en-US')+' 个定点预测值全部逐位相同。下表是共享乘积后的节省率。');
  tbl('bit',['V6 相对 V5','面积','功耗','单次延迟'],D.same.map((y,i)=>[i?'加寄存器':'仅输入与输出',...metrics.map(k=>diff(y.saving[k]))]),state.stage-1);
  const fields=['name','val','test','area','power','latency','crit'];
  const header=[...Object.keys(state),'task_key','trial','other',...['base','ref'].flatMap(p=>fields.map(k=>p+'_'+k))].join(',');
  exported=[header,...peers.flatMap(z=>z.base.map((a,i)=>[...Object.values(state),a.key,a.trial,z.kind,...[a,z.others[i]].flatMap(v=>fields.map(k=>v[k]))].join(',')))].join('\n');
  $('save').disabled=exported===header
 }
 $('reset').onclick=()=>{Object.assign(state,defaults);init();update()};
 $('save').onclick=()=>{
  const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([exported],{type:'text/csv'}));link.download='sky130-pairs.csv';
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 };
 init();update();return {state,raw,update,get result(){return current}}
})();
