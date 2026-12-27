'use strict';
const $=id=>document.getElementById(id),val=id=>$(id).value,put=(id,h)=>$(id).innerHTML=h;
const D=JSON.parse($('data').textContent),labels={small:'V10 小型',v10:'V10 标准',wide:'V10 宽版',noexit:'V10 标准不早退',random:'标准随机淘汰',fixed:'固定延迟组',solo:'仅按自身评分',v8:'V8 时域完整版',v9early:'V9 分支早退',v9joint:'V9 统一读出',all:'全特征岭回归',allgate:'全特征＋早退',fold:'V10 折叠标准',foldwide:'V10 折叠宽版',scramble:'乱序折叠标准',scramblewide:'乱序折叠宽版',foldrand:'折叠宽版随机淘汰'};
const main=['foldwide','wide','v10','small','v9joint','v9early','v8','all','allgate'];
const checked=['foldwide','wide','v10','v9joint','v9early','all','allgate'];
const local=['v10','fixed','random','solo','noexit','fold','scramble','wide','foldwide','scramblewide','foldrand'];
const colors=['#02755e','#6c57a8','#3781ae','#b96225','#b64166','#728540','#918275','#193c57','#9c6a36'];
const fmt=(v,d=2)=>v==null?'—':Number(v).toFixed(d),pct=(v,d=2)=>v==null?'—':fmt(v*100,d)+'%';
const option=(v,s)=>'<option value="'+v+'">'+s+'</option>',map=(k,n)=>D.rows.find(r=>r.k===k&&r.n===n),cv=k=>D.cv.find(r=>r.k===k);
function fill(id,values,render,initial){
 put(id,values.map(v=>option(v,render(v))).join(''));$(id).value=String(initial);
}
function table(id,head,rows){
 put(id,'<table><thead><tr>'+head.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([hi,...r])=>'<tr class="'+(hi?'hi':'')+'">'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>');
}
const watts=r=>r.nJ*(+val('rate'))/1000+(val('power')==='on'?r.leak:0);
const compare=(a,b)=>Math.abs(a/b-1)<.0005?'接近':(a<b?'减少 ':'增加 ')+pct(Math.abs(a/b-1),1);
function match(){
 const g=+val('goal')/100,c=val('protocol'),field={audit:'success',main:'minimum',mean:'qba'}[c],list=c==='audit'?checked:main;
 const out={};const rows=list.map(k=>{
  const r=out[k]=D.rows.find(r=>r.k===k&&r[field]!=null&&r[field]>=g);
  if(!r)return [false,labels[k],'未达','—','—','—','—','—','—'];
  const scores=c==='audit'?r.more:r.scores,hits=scores.filter(a=>a>=g).length;
  return [k==='foldwide',labels[k],r.n,hits+' / '+scores.length,pct(c==='audit'?r.audit:r.qba),fmt(r.fit),fmt(r.us),fmt(r.nJ),fmt(watts(r),3)];
 });
 put('rangeNote',c==='audit'?'追加抽样的训练规模为 256、512、1,024、2,048 个窗口。':'主实验的训练规模从 64 到 4,096 个窗口，逐档翻倍。');
 table('match',['模型','达标窗口','达标次数','该档均值','训练 ms','预测 μs/窗','动态 nJ/窗','功耗 μW'],rows);
 let a=out.foldwide,words=[];
 if(!a)words.push('V10 折叠宽版在已测档位未达这一门槛，无法计算同精度节省比例。');
 else{
  for(const k of ['v9joint','all','allgate']){
   const b=out[k];if(!b)continue;
   words.push('相比'+labels[k]+'，训练时间<strong>'+compare(a.fit,b.fit)+'</strong>，估算功耗<strong>'+compare(watts(a),watts(b))+'</strong>。');
  }
  words.unshift('<strong>V10 折叠宽版</strong>在 '+a.n+' 个窗口达标。');
 }
 put('verdict',words.join('<br>'));
}
let current=null,chosen=null,timer=null;
const axis=['Ax','Ay','Az','Gx','Gy'];
function fullName(j){
 const [k,a,b,l]=D.bank[j];
 if(k==='lag')return a===b?axis[a]+' 延迟 '+l+' 点的绝对差均值':axis[a]+' 与 '+axis[b]+(l?' 延迟 '+l+' 点':' 同时刻')+'的绝对差均值';
 if(k==='product')return axis[a]+' × '+axis[b]+' 乘积均值';
 return axis[a]+({min:' 最小值',max:' 最大值',curv:' 二阶差分绝对值均值'})[k];
}
function stop(){if(timer!=null)clearInterval(timer);timer=null;$('play').textContent='自动播放'}
function selectTrace(){
 stop();current=D.traces.find(t=>t.k===val('growth')&&t.seed===+val('seed'));
 $('step').max=String(current.log.length-1);$('step').value=String(Math.min(+val('step'),current.log.length-1));chosen=null;draw()
}
function draw(){
 const r=current,t=+val('step'),v=r.log[t],prev=r.log[t-1],m=r.log.length-1;
 $('prev').disabled=t===0;$('next').disabled=t===m;
 put('stepName','第 '+(t+1)+' / '+(m+1)+' 次扫描');
 const nodes=v.colonies.flat(),dead=v.eliminated,all=nodes.concat(dead);
 const born=prev?prev.buds.map(b=>b[1]):all,make=v.buds.map(b=>b[0]);
 const total=r.log.slice(0,t).reduce((s,a)=>s+a.buds.length,10);
 const vals=[['累计试探',total],['本轮新生',t===0?0:born.length],['本轮淘汰',dead.length],['保留节点',nodes.length],['下轮新生',v.buds.length]];
 put('counts',vals.map(([s,n])=>'<span><b>'+n+'</b>'+s+'</span>').join(''));
 if(!all.includes(chosen))chosen=make[0]??dead[0]??nodes[0];
 let svg='<svg viewBox="0 0 584 269" width="100%" role="group" aria-label="五个局部区域的节点"><text x="6" y="16" fill="#a5c1ce" font-size="12">区域</text><text x="53" y="16" fill="#a5c1ce" font-size="12">按得分从高到低排列　·　点击编号查看</text>';
 const parent=new Map(r.log.flatMap(l=>l.buds).map(([a,b])=>[b,a]));
 const findLane=j=>{
  let a=j;while(parent.has(a))a=parent.get(a);
  return r.roots.findIndex(c=>c.includes(a));
 };
 for(let lane=0;lane<5;lane++){
  const y=27+lane*47,ids=[...v.colonies[lane],...dead.filter(j=>findLane(j)===lane)];
  svg+='<text x="7" y="'+(y+22)+'" fill="#e4f4f7" font-weight="600" font-size="14">'+axis[r.placement[lane]]+'</text>';
  ids.forEach((j,i)=>{
   const x=51+i*53,c=dead.includes(j)?'#fd9290':make.includes(j)?'#ffd084':'#7fe1bf';
   svg+='<g role="button" tabindex="0" data-j="'+j+'" aria-label="节点 '+j+' '+fullName(j)+'"><title>'+fullName(j)+'</title><rect x="'+x+'" y="'+y+'" width="46" height="35" rx="7" fill="'+c+'" stroke="'+(j===chosen?'white':'none')+'" stroke-width="3"/><text x="'+(x+23)+'" y="'+(y+22)+'" text-anchor="middle" font-weight="650" font-size="13" fill="#152f3b">'+(born.includes(j)&&t?'＋':'')+j+'</text></g>'
  });
 }
 put('graph',svg+'</svg>');
 const child=v.buds.find(b=>b[0]===chosen);
 const status=dead.includes(chosen)?'已淘汰':child?'保留并分裂':'保留';
 const items=[['状态',status],['本轮贡献记忆',Number(v.credit[chosen]).toExponential(3)],['活跃度',pct(v.activity[chosen],1)],['父节点',parent.get(chosen)??'初始节点'],['下轮子节点',child?.[1]??'—']];
 put('detail','<div class="thin">节点 '+chosen+'　·　'+axis[r.placement[findLane(chosen)]]+' 区域</div><h3>'+fullName(chosen)+'</h3><dl>'+items.map(p=>'<dt>'+p[0]+'</dt><dd>'+p[1]+'</dd>').join('')+'</dl><div class="note">A 为加速度，G 为角速度。x、y、z 表示方向。前后轮次可跟踪相同编号。</div>');
 put('lineInfo','这次训练从 <strong>10</strong> 个初始节点开始，累计产生 <strong>'+r.buds+'</strong> 个子节点，淘汰 <strong>'+r.deaths+'</strong> 个节点，冻结时保留 <strong>'+r.idx.length+'</strong> 个节点。共试探 '+r.visited+' 组交汇，占完整 140 组的 '+pct(r.visited/140,1)+'。');
}
function step(d){$('step').value=String(Math.max(0,Math.min(+val('step')+d,current.log.length-1)));draw()}
function nodeAction(e){
 const z=e.target.closest('[data-j]');if(!z)return;
 stop();chosen=+z.dataset.j;draw();
 if(e.type==='keydown')$('graph').querySelector('[data-j="'+chosen+'"]')?.focus();
}
$('graph').onclick=nodeAction;
$('graph').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();nodeAction(e)}};
$('step').oninput=()=>{stop();draw()};$('prev').onclick=()=>{stop();step(-1)};$('next').onclick=()=>{stop();step(1)};
$('play').onclick=()=>{
 if(timer!=null){stop();return}
 if(+val('step')===current.log.length-1){$('step').value='0';draw()}
 $('play').textContent='暂停';timer=setInterval(()=>{step(1);if(+val('step')===current.log.length-1)stop()},1100);
};
const visible=new Set(['foldwide','v10','v9joint','all','v9early']);
const col=k=>colors[main.indexOf(k)];
function plot(){
 put('legend',main.map(k=>'<button data-key="'+k+'" aria-pressed="'+visible.has(k)+'"><i class="dot" style="--c:'+col(k)+'"></i>'+labels[k]+'</button>').join(''));
 const X=i=>58+128*i,Y=f=>22+260*(.91-f)/.21;
 let svg='<svg viewBox="0 0 866 330" role="img" aria-label="训练窗口数与定点平衡准确率"><rect x="'+(X(D.sizes.indexOf(+val('budget')))-14)+'" y="20" width="28" height="263" fill="#e6f3ee"/>';
 for(let g=70;g<=90;g+=5)svg+='<path d="M58 '+Y(g/100)+' H826" stroke="#dfe7e8"/><text x="45" text-anchor="end" y="'+(Y(g/100)+4)+'" font-size="13" fill="#466270">'+g+'%</text>';
 D.sizes.forEach((n,i)=>svg+='<text x="'+X(i)+'" y="304" text-anchor="middle" font-size="13" fill="#466270">'+n+'</text>');
 for(const k of visible){
  const rr=D.sizes.map(n=>map(k,n));
  svg+='<polyline fill="none" stroke-width="2.6" stroke="'+col(k)+'" points="'+rr.map((r,i)=>X(i)+','+Y(r.qba)).join(' ')+'"/>';
  rr.forEach((r,i)=>svg+='<circle cx="'+X(i)+'" cy="'+Y(r.qba)+'" r="4.2" fill="'+col(k)+'" stroke="white"><title>'+labels[k]+' · '+r.n+' 窗口 · '+pct(r.qba)+'</title></circle>');
 }
 put('plot',svg+'<text x="442" y="327" text-anchor="middle" font-size="13" fill="#466270">训练窗口数</text></svg>')
}
$('legend').onclick=e=>{let k=e.target.closest('button')?.dataset.key;if(k){if(visible.has(k)){if(visible.size>1)visible.delete(k)}else visible.add(k);plot()}};
function fixed(){
 const list=val('group')==='main'?main:val('group')==='local'?local:D.methods;
 table('fixed',['模型','平均精度','标准差 / 百分点','训练 ms','预测 μs/窗','动态 nJ/窗','静态 μW','乘法/窗'],list.map(k=>{
  const r=map(k,+val('budget'));return [k==='foldwide',labels[k],pct(r.qba),fmt(r.sd*100),fmt(r.fit),fmt(r.us),fmt(r.nJ),fmt(r.leak),fmt(r.q_mult,0)];
 }));plot()
}
function controls(){
 table('ablation',['模型','主实验','20 次追加','人员复核','试探组数','保留组数','每窗激活组数','动态 nJ/窗'],[...local,'v9joint','v9early','all','allgate'].map(k=>{
  const r=map(k,512);return [k==='foldwide',labels[k],pct(r.qba),pct(r.audit),pct(cv(k).hold),fmt(r.probes,1),fmt(r.slots,1),fmt(r.q_contacts,1),fmt(r.nJ)]
 }));
}
fill('goal',Array.from({length:16},(_,i)=>75+i),x=>x+'%',84);
fill('growth',[...new Set(D.traces.map(t=>t.k))],k=>labels[k],'foldwide');
fill('seed',D.seeds,x=>'种子 '+x,1023);
fill('budget',D.sizes,x=>x+' 个窗口',512);
for(const id of ['protocol','goal','power','rate'])$(id).onchange=match;
for(const id of ['growth','seed'])$(id).onchange=selectTrace;
for(const id of ['budget','group'])$(id).onchange=fixed;
match();selectTrace();fixed();controls();
