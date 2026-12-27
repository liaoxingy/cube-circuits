'use strict';
const $=id=>document.getElementById(id), D=JSON.parse($('data').textContent);
const name={v11:'V11 标准',light:'V11 轻度',eco:'V11 高成本',awake:'V11 禁用休眠',single:'V11 单次读出',free:'V11 零成本',v10:'V10 标准',foldwide:'V10 折叠宽版',v9joint:'V9 统一读出',all:'全特征岭回归',allgate:'全特征加早退',fixed:'固定 25 项',base:'仅基础 15 项'};
const order=['light','v11','eco','single','foldwide','v10','v9joint','all','allgate','awake','free','fixed','base'];
const put=(id,s)=>$(id).innerHTML=s, get=id=>$(id).value;
function choose(id,items,defaultValue,fn=String){
 put(id,items.map(k=>'<option value="'+k+'">'+fn(k)+'</option>').join(''));
 $(id).value=String(defaultValue);
}
const f=(x,d=2)=>Number(x).toFixed(d), pct=x=>f(100*x)+'%',sg=(x,d=2)=>(x>0?'+':'')+f(x,d);
const row=(k,n)=>D.rows.find(r=>r.k===k&&r.n===+n),watts=r=>r.leak+r.nJ*(+get('freq'))/1000,ms=r=>r[get('optim')];
const okay=r=>r.scores.filter(b=>b>=get('goal')/100).length;
function match(k){return D.rows.find(r=>r.k===k&&okay(r)>=+get('passes'))}
function relative(a,b){const d=(a/b-1)*100;return Math.abs(d)<.05?'相同':'<span class="'+(d>0?'loss':'save')+'">'+(d>0?'增加':'降低')+f(Math.abs(d),1)+'%</span>'}
function bar(label,x,y,unit){
 const m=Math.max(x,y);
 const shape=(a,t,c)=>'<div class="mini"><span>'+t+'</span><div class="line"><span class="bar '+c+'" style="width:'+f(100*a/m,3)+'%"></span></div><b>'+f(a)+' '+unit+'</b></div>';
 return '<div class="meter"><div class="meterhead"><span>'+label+'</span><strong>'+relative(x,y)+'</strong></div>'+shape(x,'比较','')+shape(y,'参照','c')+'</div>';
}
function refresh(){
 const u=get('which'),v=get('ref'),a=match(u),b=match(v);
 let s='';
 if(a&&b){
  s='<strong>'+name[u]+' 对比 '+name[v]+'</strong>　达到 '+get('goal')+'% 门槛分别用 '+a.n+' 和 '+b.n+' 个训练窗口。平均精度相差 '+sg(100*(a.ba-b.ba))+' 个百分点。';
  put('bars',bar('训练时间',ms(a),ms(b),'ms')+bar('单次动态能耗',a.nJ,b.nJ,'nJ')+bar('推理功耗',watts(a),watts(b),'µW'));
  put('legend','<span><i></i>比较　'+name[u]+'</span><span><i class="b"></i>参照　'+name[v]+'</span><span class="note">各指标从零起算，使用独立刻度。</span>');
 }else{
  s=[!a?name[u]:'',!b&&u!==v?name[v]:''].filter(x=>x).join('、')+' 在测试档位中未达到要求，无法直接计算同精度节省。';
  put('bars','');put('legend','');
 }
 put('explain',s);
 put('repeat',(a&&b&&get('optim')==='opt')?'三个独立计时批次的训练时间差（比较相对参照）　'+a.blocks.map((x,i)=>sg(100*(x/b.blocks[i]-1),1)+'%').join('　/　')+'。负数代表更快。':'');
 put('targets',order.map(k=>{
   const r=match(k);
   const prefix='<tr class="'+(k===u?'key':k===v?'ref':!r?'dim':'')+'"><td>'+name[k]+'</td>';
   if(!r)return prefix+'<td colspan="7">未达　最多 '+Math.max(...D.rows.filter(x=>x.k===k).map(okay))+' / 20 次</td></tr>';
   return prefix+[r.n,pct(r.ba),okay(r)+' / 20',f(r.slots),f(ms(r)),f(r.nJ),f(watts(r))].map(v=>'<td>'+v+'</td>').join('')+'</tr>';
 }).join(''));
 fixed();
}
const pairs=[['v11','awake'],['light','foldwide'],['v11','v10'],['light','free'],['v11','free'],['eco','free'],['single','v11']];
function fixed(){
 const n=+get('budget'),[u,v]=pairs[+get('pair')],r=row(u,n),q=row(v,n);
 const d=D.bands.find(b=>b.a===u&&b.b===v&&b.n===n);
 put('paired','<strong>'+name[u]+' 对比 '+name[v]+'</strong>　平均节点数变化 '+sg(d.nodes)+'，功耗'+relative(watts(r),watts(q))+'，训练时间'+relative(ms(r),ms(q))+'。<br>平衡准确率变化 '+sg(100*d.diff)+' 个百分点。<span class="note">配对重抽 95% 区间为 '+sg(100*d.low)+' 至 '+sg(100*d.high)+' 个百分点。区间只反映训练抽样波动。</span>');
 put('fixed',order.map(k=>{
  const b=row(k,n);
  return '<tr class="'+(k===u?'key':k===v?'ref':'')+'">'+[name[k],pct(b.ba),b.hold===null?'—':pct(b.hold),f(b.slots),b.lo+'–'+b.hi,b.anySleep===null?'—':b.anySleep+' / 20',b.sleep===null?'—':f(b.sleep),f(ms(b)),f(watts(b))].map(t=>'<td>'+t+'</td>').join('')+'</tr>';
 }).join(''));
}
const axis=['Ax','Ay','Az','Gx','Gy'];
function label(j){
 const [k,i,b,l]=D.bank[j];
 if(k==='lag')return axis[i]+' 与 '+axis[b]+' 的延迟差 · '+l+' 步';
 if(k==='product')return axis[i]+' × '+axis[b]+' 的均值';
 return axis[i]+' · '+({curv:'二阶差分幅值',max:'窗口最大值',min:'窗口最小值'})[k];
}
let selected=null,step=6,lane=0,node=null;
function cases(){return D.plots.filter(r=>r.k===get('kind')&&r.n===+get('amount'))}
function pick(dormant){
 const list=cases(),z=dormant&&list.find(x=>x.inactive.length>0);
 const r=z||list.find(x=>x.seed===+get('seed'))||list[0];
 choose('seed',list.map(a=>a.seed),r.seed,s=>s+(list.find(t=>t.seed===s).inactive.length?' · 有休眠':''));
 $('case').disabled=!list.some(a=>a.inactive.length);
 selected=r;
 const closed=r.log.find(v=>v.closed.length>0);
 step=closed?closed.t:r.log.length-1;lane=closed?closed.closed[0]:0;node=null;draw();
}
function draw(){
 const z=selected,t=z.log[step],all=z.log,cap=all.length;
 let first='<b>'+name[z.k]+' · '+z.n+' 窗口</b>　平衡准确率 '+pct(z.qba)+'<br>10 个初始节点 ＋ '+z.buds+' 个新生 − '+z.deaths+' 个淘汰 ＝ <strong>'+z.idx.length+' 个存活</strong>。';
 first+=z.inactive.length?'休眠区域为 '+z.inactive.map(j=>axis[j]).join('、')+'。':'五区均有节点存活。';
 put('traceSummary',first);
 let cells='<span>区域</span>'+all.map((l,t)=>'<span>第'+(t+1)+'轮</span>').join('');
 for(let j=0;j<5;j++){
  cells+='<b>'+axis[j]+'</b>';
  for(const w of all){
   const n=w.colonies[j].length;
   cells+='<button data-slot="'+j+'-'+w.t+'" class="'+(!n?'off':n>=7?'full':n>=4?'more':'')+(lane===j&&w.t===step?' pick':'')+'" aria-label="'+axis[j]+' 第 '+(w.t+1)+' 轮，'+n+' 个活跃节点" aria-pressed="'+(lane===j&&w.t===step)+'">'+(n||'休')+'</button>';
  }
 }
 put('heat',cells);
 const live=t.colonies[lane],dead=t.eliminated.filter(j=>D.lanes[j]===lane),ids=[...live,...dead];
 const buds=t.buds.filter(([j])=>D.lanes[j]===lane);
 if(!ids.includes(node))node=(dead.length?dead:live)[0];
 $('prev').disabled=step===0;$('next').disabled=step===cap-1;
 put('round','第 '+(step+1)+' / '+cap+' 轮');
 put('hist','全体区域本轮存活 '+t.colonies.flat().length+' 个，淘汰 '+t.eliminated.length+' 个，分裂 '+t.buds.length+' 个。');
 const balance=t.balance[lane];
 put('zone','<strong>'+axis[lane]+' 区</strong>　'+(balance===null?'该区此前已休眠。':'保留 '+live.length+' 个，区域扣费后余额 '+sg(balance*1e4,2)+'。')+(t.closed.includes(lane)?' 该区本轮进入休眠。':'')+(buds.length?'<br>子节点　'+buds.map(a=>a.join(' → ')).join('、'):''));
 put('tiles',ids.map(j=>'<button class="'+(live.includes(j)?'':'dead')+'" data-node="'+j+'" aria-pressed="'+(node===j)+'">'+j+' '+(live.includes(j)?'留':'退')+'</button>').join(''));
 if(!ids.length){put('detail','<h3>区域已休眠</h3>这轮没有交汇节点参与运算。可回到之前的轮次查看淘汰原因。');return}
 const value=t.credit[node],cost=D.price[node]*t.fee,par=all.flatMap(a=>a.buds).find(([,child])=>child===node);
 const status=live.includes(node)?'保留':value<=cost?'贡献未覆盖节点成本':t.closed.includes(lane)?'本区余额不足':'超过本区容量';
 const info=[['来源',par?'父节点 '+par[0]:'初始节点'],['本轮活跃率',pct(t.activity[node])],['记忆贡献',f(value*1e4,3)],['节点成本',f(cost*1e4,3)],['节点净值',sg((value-cost)*1e4,3)],['整区固定成本',f(t.regional*1e4,3)],['本轮结果',status]];
 put('detail','<small>'+axis[lane]+' 区　/　节点 '+node+'</small><h3>'+label(node)+'</h3><dl>'+info.map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')+'</dl><span class="note">评分、成本和余额均放大 10,000 倍显示。区域固定成本只扣一次。保留八个以内的最高正净值节点后，本区合计仍需覆盖固定成本。</span>');
}
choose('goal',Array.from({length:12},(_,i)=>78+i),84,x=>x+'%');
choose('which',['light','v11','eco','single'], 'light',k=>name[k]);
choose('ref',order,'foldwide',k=>name[k]);
choose('budget',D.levels,1024);
choose('kind',['v11','light','eco','awake','free'],'v11',k=>name[k]);
choose('pair',pairs.map((a,i)=>i),0,i=>pairs[i].map(k=>name[k]).join(' 对比 '));
for(const id of ['goal','passes','freq','optim','which','ref'])$(id).onchange=refresh;
$('budget').onchange=$('pair').onchange=fixed;
$('seed').onchange=()=>pick(false);$('kind').onchange=$('amount').onchange=()=>pick(true);
$('case').onclick=()=>pick(true);
$('prev').onclick=()=>{if(step>0){step--;node=null;draw()}};
$('next').onclick=()=>{if(step+1<selected.log.length){step++;node=null;draw()}};
$('heat').onclick=ev=>{const a=ev.target.closest('button[data-slot]');if(a){[lane,step]=a.dataset.slot.split('-').map(Number);node=null;draw()}};
$('tiles').onclick=ev=>{const a=ev.target.closest('button[data-node]');if(a){node=+a.dataset.node;draw()}};
refresh();pick(true);
function closeMatch(){
 const ridge=D.fine.filter(r=>r.k==='all'),v=D.fine.filter(r=>r.k==='light'),rows=[],summ=[];
 for(const a of v){
  const b=ridge.reduce((p,q)=>Math.abs(q.ba-a.ba)<Math.abs(p.ba-a.ba)?q:p);
  rows.push(a,b);
  summ.push(a.n+' 窗口的 V11 轻度版与 '+b.n+' 窗口的岭回归相差 '+sg((a.ba-b.ba)*100)+' 个百分点，训练耗时为其 '+f(a.fit/b.fit)+' 倍，推理功耗'+relative(a.power,b.power)+'。');
 }
 put('fine',rows.map(a=>'<tr class="'+(a.k==='light'?'key':'')+'">'+[name[a.k],a.n,pct(a.ba),a.pass84+' / 20',a.pass85+' / 20',f(a.fit),f(a.nJ),f(a.power)].map(i=>'<td>'+i+'</td>').join('')+'</tr>').join(''));
 put('near',summ.join('<br>'));
}
closeMatch();

