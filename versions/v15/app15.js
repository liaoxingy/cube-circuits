"use strict";
const $=id=>document.getElementById(id),fmt=(x,d=2)=>x==null?'—':x.toFixed(d),pct=x=>x==null?'—':fmt(x*100)+'%',val=id=>$(id).value,
  sign=(v,n=1)=>(v>0?'+':'')+fmt(v,n), col=(v,txt,low=true)=>'<span class="'+((v<0)==low?'good':'bad')+'">'+txt+'</span>',label=k=>db.labels[k];
function options(id,list,format,chosen){$(id).innerHTML=list.map(v=>'<option value="'+v+'">'+format(v)+'</option>').join('');$(id).value=String(chosen)}
function table(id,head,rows){
  $(id).innerHTML='<table><thead><tr>'+head.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr'+(r.top?' class="top"':'')+'>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'}
let mode='fresh';
const read=(k,same=false)=>db.rows.find(v=>v.k===k&&(same?v.n===768:v.target));
const card=(t,x,s)=>'<div><span>'+t+'</span><b>'+x+'</b><small>'+s+'</small></div>';
function render(){
  const focus=val('focus'),base=val('base'),tim=val('tim'),hz=val('hz'),same=mode==='same',a=read(focus,same),b=read(base,same);
  $('cards').innerHTML=card('紧凑版 · 768 个窗口','85.39%','六类平均召回率')+card('新增抽样达标','97 / 100','最后一组另有 55 / 60')+
    card('全局与区域矩阵求解','0 次','无逆矩阵递推')+card('每次推理激活交汇','21.98 / 45','另计公共统计和区域标记');
  $('scope').textContent=(same?'所有模型均用 768 个训练窗口。':'取最早有 80/100 次平衡准确率达到 84% 的档位。')+' 精度用新增 100 次，计时和功耗用同一组 20 个种子重跑。';
  const dt=100*(a[tim]/b[tim]-1),dp=100*(a[hz]/b[hz]-1),da=100*(a.ba-b.ba);
  $('delta').innerHTML=label(focus)+' 相对 '+label(base)+'　平均精度 '+sign(da,2)+' 个百分点　训练耗时 '+col(dt,sign(dt)+'%')+'　推理功耗 '+col(dp,sign(dp)+'%');
  table('table',['方案','训练窗口','平均精度','达标 / 100','发布次数','实测训练 ms','估算功耗 µW','全局求解¹'],db.main.map(k=>{
    let v=read(k,same),h=tim==='stream'?v.pubs:1;
    let r=[label(k),v.n,pct(v.ba),v.hits,h,fmt(v[tim],3),fmt(v[hz],3),fmt(tim==='stream'?v.solve:(k==='moments'?1:k.startsWith('share')?2:v.solve),2)];
    r.top=k===focus;return r;
  }));
  $('table').innerHTML+='<div class="sub">¹ 每次同时处理 6 类计 1 次。RLS 另做逐样本的全局逆矩阵更新。V13 全局求解次数不含其区域小矩阵求逆。</div>';
  const A=Math.max(0,Number(val('cpu'))||0)*a[tim],B=Math.max(0,Number(val('refW'))||0)*b[tim];
  $('scenario').textContent='按当前假设，'+label(focus)+' 训练消耗 '+fmt(A,3)+' mJ，'+label(base)+' 训练消耗 '+fmt(B,3)+' mJ。两者能耗相同时，立方体运行功率为对照的 '+fmt(b[tim]/a[tim],3)+' 倍。';
}
function plot(){
 const all=['mini3','h3','compact','moments'],palette=['#006e67','#ac6421','#6e63a9','#347db5'];
 const X=i=>47+i*64,Y=y=>219-y*1.90;
 let s='<svg role="img" aria-label="训练样本量与过线比例关系图" viewBox="0 0 600 308">';
 for(let d of [0,20,40,60,80,100])s+='<text x="38" y="'+(Y(d)+4)+'" text-anchor="end">'+d+'%</text><path d="M47 '+Y(d)+'H565" stroke="'+(d===80?'#af6e33':'#d9e3e1')+'" '+(d===80?'stroke-dasharray="5 4"':'')+'/>';
 db.sizes.forEach((n,i)=>s+='<text x="'+X(i)+'" y="240" text-anchor="middle">'+n+'</text>');
 all.forEach((k,i)=>{
    const xy=db.curve.filter(v=>v.k===k);
    s+='<polyline fill="none" stroke="'+palette[i]+'" stroke-width="2.6" points="'+xy.map((v,j)=>X(j)+','+Y(v.hits)).join(' ')+'"/>';
    xy.forEach((v,j)=>s+='<circle r="3.8" fill="'+palette[i]+'" cx="'+X(j)+'" cy="'+Y(v.hits)+'"><title>'+label(k)+' · '+v.n+' 个窗口 · '+v.hits+'/100</title></circle>');
    const x=44+i%2*271,y=267+Math.floor(i/2)*24;
    s+='<rect x="'+x+'" y="'+(y-10)+'" width="15" height="10" fill="'+palette[i]+'"/><text x="'+(x+22)+'" y="'+y+'">'+label(k)+'</text>';
 });
 $('plot').innerHTML=s+'</svg>';
}
function staticParts(){
 const highlights=['mini3','mini2','h3','compact','moments','rlsFull','rls7'];
 $('bars').innerHTML=highlights.map(k=>{const x=read(k,true);return '<div class="barrow"><span>'+label(k)+'</span><div class="bar"><div style="width:'+x.hits+'%"></div></div><b>'+x.hits+'/100</b></div>'}).join('');
 $('feedback').textContent='同样 768 个训练窗口，宽版单次、两次和三次共享反馈分别过线 70、80 和 88 次。紧凑版两次与三次分别过线 95 和 97 次。';
 table('replication',['模型','原 20 次','新增 100 次','另抽 60 次','另抽平均精度'],db.confirm.map(z=>[label(z.k),read(z.k,true).oldHits,read(z.k,true).hits,z.hits??'—',pct(z.ba)]));
 let x=read('mini3'),rows=['mini3',...db.minus].map(k=>read(k));
 table('ablation',['设置','平均精度','达标 / 100','累计 ms','时间差 ms','推理 µW · 10 Hz'],rows.map(v=>[label(v.k),pct(v.ba),v.hits,fmt(v.stream,3),v===x?'—':sign(v.stream-x.stream,3),fmt(v['10'],3)]));
 $('cost').textContent='移除长期记忆后，达标次数从 97 降到 19。关闭局部请求筛选后仍有 97 次过线。移除生长和候选试算后有 98 次过线，平均精度变化很小，训练时间和推理功耗均下降。';
 table('events',['训练方案','区域请求','发送残差','末轮局部更新','新增交汇','淘汰交汇','平均激活交汇'],['mini3','mini2','h3','pOff','gOff','cOff'].map(k=>{const t=read(k);return [label(k),...['requested','sent','localStep','born','dead','avg'].map(a=>fmt(t[a],a==='avg'?2:1))]}));
 table('order',['方案','混合精度','按人精度','变化 / 百分点','混合达标','按人达标'],db.ordered.map(v=>[label(v.k),pct(v.mix),pct(v.grouped),sign(100*(v.grouped-v.mix),2),v.mixedHits+'/100',v.passed+'/100']));
 table('limits',['版本','每区上限','平均精度','新增 100 次','另抽 60 次','推理 µW'],db.variants.map(v=>[v.name,v.cap,pct(v.ba),v.hits,v.last??'—',fmt(v.w,3)]));
}
function detail(){
 const z=db.trace.find(t=>t.seed===+val('seed')&&t.n===+val('stage'));
 table('trace',['区域','候选编号 · 本次发布','活跃输入','请求次数','发送误差','独立校正','累计生长','累计淘汰'],z.zone.map((m,j)=>{
   const row=db.ids[j].map((id,c)=>'<span title="特征库编号 '+id+'" class="slot '+(z.idx.includes(id)?(c<8?'':'new'):'off')+'">'+id+'</span>').join('');
   return [['加速度 X','加速度 Y','加速度 Z','角速度 X','角速度 Y'][j],row,m[0],m[1],m[2],m[3],m[7],m[6]];
 }));
}
options('seed',db.seeds,v=>v,db.seeds[0]);options('stage',db.sizes,v=>v,768);
options('base',db.main,label,'moments');
for(let id of ['focus','tim','base','hz','cpu','refW'])$(id).addEventListener('input',render);
for(let id of ['seed','stage'])$(id).addEventListener('change',detail);
for(let b of document.querySelectorAll('#tabs button'))b.addEventListener('click',()=>{mode=b.dataset.key;for(let el of document.querySelectorAll('#tabs button'))el.setAttribute('aria-pressed',String(b===el));render()});
render();staticParts();plot();detail();
