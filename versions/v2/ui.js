'use strict';
const C=Cube, $=id=>document.getElementById(id), val=id=>$(id).value,num=id=>+val(id),set=(id,v)=>$(id).textContent=v,
html=(id,s)=>$(id).innerHTML=s,visible=(id,yes)=>$(id).hidden=!yes, act=(id,key)=>$(id).querySelectorAll('button').forEach(b=>{const a=(b.dataset.v||b.dataset.page)===key;b.classList.toggle('active',a);b.setAttribute('aria-pressed',a)}),
on=(id,type,fn)=>$(id).addEventListener(type,fn);
const vecs=a=>a.map(z=>fmt(z,3)).join('，'), port=i=>'孔 '+(i+1), ixs=['₁','₂','₃','₄','₅','₆','₇','₈','₉'], X=i=>'x'+ixs[i], dirs=['东','南','西','北'], walls={turn:'顺时针转向',wrap:'四边相接',down:'碰壁下落'};
const fmt=(n,k=4)=>Math.abs(n)<.5*10**(-k)?(0).toFixed(k):Math.abs(n)>9999?n.toExponential(2):n.toFixed(k);
const err=x=>x===0?'0':x<1e-10?'&lt;10⁻¹⁰':x<.0001||x>9999?x.toExponential(2):fmt(x);
const bar=(a,m)=>'<div class="bar"><b style="width:'+Math.min(100,100*a/(m||1))+'%"></b></div>';
const table=(heads,rows)=>'<table><thead><tr>'+heads.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td'+(typeof v==='object'?' class="'+v.cls+'">'+v.v:'>'+v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const cell=(cls,v)=>({cls,v}), eCell=e=>cell(e<1e-8?'good':'',err(e));
function spark(vs,colors,w=470,h=146,axis=false){
 const x0=axis?48:10,h0=h-(axis?27:12),h1=12;
 let max=Math.max(...vs.flat(),1e-9),min=Math.min(...vs.flat(),0);
 const pos=(v,i,n)=>[(x0+(w-12-x0)*i/(n-1)).toFixed(2),(h1+(h0-h1)*(max-v)/(max-min)).toFixed(2)];
 let out='<svg aria-label="数值随轮次的变化" viewBox="0 0 '+w+' '+h+'">';
 for(let i=0;i<=3;i++){
  const y=h1+(h0-h1)*i/3,z=max-(max-min)*i/3;
  out+='<path d="M'+x0+' '+y+'H'+(w-10)+'" stroke="#d4dfdf" stroke-dasharray="3 3"/>';
  if(axis)out+='<text x="38" y="'+(y+4)+'" text-anchor="end" fill="#5b7380" font-size="11">'+fmt(z,2)+'</text>';
 }
 if(min<0)out+='<path d="M'+x0+' '+pos(0,0,2)[1]+'H'+(w-10)+'" stroke="#8ba0a4"/>';
 for(const [j,v] of vs.entries()){
  const pts=v.map((z,i)=>pos(z,i,v.length));out+='<polyline fill="none" stroke-width="2.2" stroke-linejoin="round" stroke="'+colors[j]+'" points="'+pts.map(p=>p.join(',')).join(' ')+'"/>';
  if(v.length<=24)for(const [a,b] of pts)out+='<circle cx="'+a+'" cy="'+b+'" r="2.6" fill="'+colors[j]+'"/>'
 }
 if(axis)for(let i=0;i<=4;i++)out+='<text x="'+pos(0,i,5)[0]+'" text-anchor="middle" y="'+(h-6)+'" font-size="11" fill="#5b7380">'+i*16+'</text>';
 return out+'</svg>';
}
const samples={product:[.8,-.5,0,0,0,0,0,0,0],signed:[.8,-.5,0,0,.6,0,0,0,0],positive:[.8,-.5,.1,-.2,.6,0,.5,.3,-.1],mix:[.8,-.5,.6,0,.2,0,0,0,0],two:[.8,-.5,.6,.5,0,0,0,0,0]};
let page='feedback',mode='gate',view='focus',t=C.build(),f=C.forward(t),task='product',sampleMode='mix',dataSeed=20261227,data=C.examples(task,sampleMode,dataSeed),x=samples.product.slice(),fit=null,benchmark=null,current=null,lineMessage='';
const canvas=makeView($('cube'));
const rulesHTML=Object.entries(C.rules).map(([k,q])=>'<option value="'+k+'">'+q.label+'　'+q.formula+'</option>').join('');
html('rule',rulesHTML);html('compRule',rulesHTML);html('compData',$('dataMode').innerHTML);
const portOptions=C.arr(9,i=>'<option value="'+i+'">'+port(i)+'</option>').join('');
$('source').insertAdjacentHTML('beforeend',portOptions);for(const id of ['focus','loopPort']){html(id,portOptions);$(id).value=4}
html('inputs',C.arr(9,i=>'<label><em>'+X(i)+'</em><input id="x'+i+'" type="number" min="-100" max="100" step=".1" aria-label="输入孔 '+(i+1)+'"></label>').join(''));
function setX(v){x=v.slice();x.forEach((a,i)=>$('x'+i).value=a)}
function sync(){
 for(const id of ['rule','compRule'])$(id).value=task;
 for(const id of ['dataMode','compData'])$(id).value=sampleMode;
 act('mode',mode);act('wall',t.cfg.wall);act('view',view);act('nav',page);
 for(const id of ['gate','loop','learn'])visible(id+'Controls',mode===id);
 document.querySelector('.forLearning').hidden=mode==='loop';
 for(const el of document.querySelectorAll('input[type=range]')){
  el.style.setProperty('--v',100*(+el.value-Number(el.min))/(+el.max-Number(el.min))+'%');
  const v=+el.value,label=el.id==='prob'?Math.round(v*100)+'%':el.id==='wind'?v===0?'等概率':(v>0?'向东 ':'向西 ')+fmt(Math.abs(v),1):+el.step<1&&el.step!==''?fmt(v,2):v;
  set(el.id+'Out',label);
 }
}
function resetLearn(){fit=null;benchmark=null}
function resetData(){data=C.examples(task,sampleMode,dataSeed);resetLearn()}
function calcGate(){
 if(!fit){const source=val('source');fit=C.gate(t,data.train,['one','two'].includes(source)?'auto':Number(source),source==='two'?2:1)}
 return fit;
}
function graph(sources,targets,feedback,kind){
 const design=page==='design';
 const labels=design?['所选孔','其他支线','交点']:kind==='learn'?['输入增益','其他支线','交点']:['输入支线',kind==='loop'?'回送位置':'增益调制','交点'];
 set('visTitle',design?'支线与交点':kind==='loop'?'闭环信号':kind==='learn'?'输入校准':'信号路径');
 set('visSub','SEED '+t.cfg.seed+'   /   '+walls[t.cfg.wall]);
 html('legend',labels.map((s,i)=>'<span style="--bar:'+['#4ce6d6',design||kind==='learn'?'#8fc4db':'#ffaf6b','#ffe68c'][i]+'">'+s+'</span>').join(''));
 x.forEach((b,i)=>$('x'+i).parentElement.className=targets.includes(i)?'back':sources.includes(i)?'lit':'');
 canvas.update({t,showAll:view==='all',sources,targets,feedback:feedback&&targets.length>0,kind});
}
function strip(...pairs){html('flow',pairs.map(([k,v])=>'<div><small>'+k+'</small><b class="metric">'+v+'</b></div>').join(''))}
function result(a,b,c,d,p,q,warn){
 $('result').classList.toggle('warn',!!warn);
 html('result','<div><div><small>'+a+'</small><b class="metric">'+b+'</b></div><div><small>'+c+'</small><b class="metric">'+d+'</b></div></div><p><span>'+p+'</span><span>'+q+'</span></p>')
}
function showLoop(){
 const r=num('loopPort'),beta=num('beta'),m=C.loop(t,x,r,beta,num('rounds')),last=m.trace.at(-1),stable=m.limit!==null,rho=m.rho;
 current={mode,...m,port:r,beta};graph(x.map((v,i)=>v?i:-1).filter(i=>i>=0),[r],beta!==0,'loop');
 html('trace',spark([m.trace],[stable?'#087d70':'#b8672b'],420,85));
 strip(['原始输出',fmt(m.base)],['环路增益 ρ',fmt(rho,3)],['第 '+m.trace.length+' 轮',fmt(last)]);
 result('本轮输出',fmt(last),'稳态值',stable?fmt(m.limit):'—','ρ = β × '+fmt(f.w[r],3),stable?'|ρ| < 1，收敛':'|ρ| ≥ 1，无稳定保证',!stable);
 set('interpret',stable?'输出每轮加回第 '+(r+1)+' 孔。'+(rho<0?'响应会交替靠近稳态。':'每轮只改变原始输出的整体倍数。'):'反馈过强。将回送系数的绝对值调到 '+fmt(1/f.w[r],4)+' 以下，可以恢复稳定。');
 set('detailTitle','逐轮计算');
 html('details','<div class="lineEq">yₖ₊₁ = '+fmt(m.base)+' + ('+fmt(rho)+') × yₖ</div><p>每轮从同一组 x 开始，只把上次总输出的 β 倍加回'+port(r)+'。收敛时，最终结果等于原始输出除以 1 − ρ。</p><p>前四轮　'+vecs(m.trace.slice(0,4))+'</p>');
}
function feedback(){
 if(mode==='loop'){showLoop();return}
 const gating=mode==='gate',m=gating?calcGate():C.errorFeedback(t,data.train,num('epochs'),num('rate')),alpha=num('alpha');
 const pred=gating?z=>m.predict(z,alpha):m.predict,y=pred(x),target=data.f(x),s=C.score({predict:pred},data);
 current={mode,g:m.g,B:m.B,sources:m.sources,rank:m.rank,alpha,train:s.train,test:s.test,target,y,predict:pred,history:m.history};
 result('当前预测',fmt(y),'目标值',fmt(target),'训练 RMSE　<strong>'+err(s.train)+'</strong>','测试 RMSE　<strong>'+err(s.test)+'</strong>',s.test>.0001);
 const pass=s.test<1e-8;
 if(gating){
  const u=m.first(x),inject=m.inputs(x,alpha),inputs=m.sources;
  const strengths=C.arr(9,i=>C.sum(m.B.map(b=>Math.abs(b[i])))),targets=C.arr(9,i=>i).filter(i=>strengths[i]>1e-7).sort((i,j)=>strengths[j]-strengths[i]),best=targets[0];
  const s0=inputs[0],has=inputs.length>0&&targets.length>0;
  graph(has?inputs:C.arr(9,i=>i).filter(i=>Math.abs(m.g[i])>1e-8),targets.slice(0,2),has&&alpha!==0,'gate');
  strip([inputs.length?'预读 · '+port(s0):'原始总输出',fmt(inputs.length?u[0]:C.dot(f.w,x))],[has?'调制后 '+X(best):'预读孔数',has?fmt(inject[best]):inputs.length],['最终输出',fmt(y)]);
  const detail=has?(inputs.length>1?'分别预读'+inputs.map(port).join('、')+'，用两个读数共同调节输入。':'先单独读出'+port(s0)+'，再用它的输出调节'+port(best)+'的增益。'):'当前拟合只用到了线性项。';
  let why=pass?'256 组测试误差低于 10⁻⁸。':alpha!==1&&has?'强度偏离训练值，预测随之改变。':sampleMode!=='mix'?'训练约束不足，换成 64 组混合输入试试。':task==='two'&&inputs.length<2?'试试预读两个孔。':'改用自动选孔，检查测试误差。';
  set('interpret',detail+why);
  set('detailTitle',has?'反馈如何改变输入':'当前模型');
  let eq='ŷ = wᵀ(g ⊙ x)',body='各孔的输入乘以一个固定增益，再由立方体相加。';
  if(has){
   const k=C.arr(inputs.length,i=>i).sort((a,b)=>Math.abs(m.B[b][best])-Math.abs(m.B[a][best]))[0];
   eq=inputs.map((v,j)=>'u'+(j+1)+' = '+fmt(f.w[v])+' × '+X(v)+' = '+fmt(u[j])).join('<br>')+'<br>'+X(best)+'′ = '+X(best)+' × ('+fmt(m.g[best])+m.B.map((b,j)=>(b[best]<0?' − ':' + ')+fmt(Math.abs(b[best]))+'γu'+(j+1)).join('')+')';
   body='以'+port(best)+'为例，调制后的输入为 <strong>'+fmt(inject[best])+'</strong>。该孔的单位响应为 '+fmt(f.w[best])+'，它对最终输出贡献 '+fmt(inject[best]*f.w[best])+'。';
   if(inputs.length===1&&Math.abs(m.B[k][best])>1e-9)body+='对应乘积 '+X(inputs[k])+X(best)+' 的系数为 '+fmt(f.w[inputs[k]]*f.w[best]*m.B[k][best]*alpha)+'。';
  }
  html('details','<div class="lineEq">'+eq+'</div><p>'+body+'</p><p>训练矩阵的秩为 '+m.rank+'。'+(has?'图中橙色虚线标出最强调制通道的回送方向。':'用单孔输入训练时，两孔相乘的结果始终为零。')+'</p>');
 }else{
  const init=m.history[0],idx=C.arr(9,i=>i).sort((i,j)=>Math.abs(m.g[j]-1)-Math.abs(m.g[i]-1))[0];
  graph([idx],[],false,'learn');strip(['初始训练误差',fmt(init)],['已训练轮数',m.history.length-1],['最终输出',fmt(y)]);
  set('interpret','每个训练样本算完后，用目标减去预测值，修正九个输入增益。'+(pass?'这次校准已能复现目标。':'固定增益只能表示线性关系。'));
  set('detailTitle','误差如何修正增益');
  html('details','<div class="lineEq">Δgᵢ = η (y − ŷ) xᵢ / [ wᵢ (‖x‖² + ε) ]</div><p>'+port(idx)+'的增益变化最大，从 1 调整到 '+fmt(m.g[idx])+'。测试时不再提供答案。</p><p>九孔增益　'+vecs(Array.from(m.g))+'</p>');
 }
}
function design(){
 const i=num('focus'),w=f.w,largest=w.indexOf(Math.max(...w)),group=f.rows.map(z=>C.dot(z,x)),out=C.dot(w,x);
 graph([i],[],false,'design');strip(['交汇次数',t.events.length],['省去的底层步数',t.extra],['原始总输出',fmt(out)]);
 set('wireNote',lineMessage||'共 '+t.sites+' 个交汇格点。'+port(largest)+'的单位响应最高，为 '+fmt(w[largest],3)+'。改变偏向只影响所选孔的四条支线。');
 set('detailTitle','实测孔位响应');set('next','比较各方法 →');
 html('details','<div class="lineEq">w'+ixs[i]+' = '+fmt(w[i])+'　 '+X(i)+' × w'+ixs[i]+' = '+fmt(w[i]*x[i])+'</div><p>'+port(i)+'参与 '+t.contacts[i]+' 次交汇，其中 '+t.sent[i]+' 次向别的支线注入信号。权重取决于注入方向、位置、距离及后续传播。</p><p>直接在最后一次下落时读取，比沿网格走到底面中心少 '+fmt(100*t.extra/(t.extra+t.steps),1)+'% 的线路步数。</p>');
 const each=val('terminalView')==='each';
 const heads=each?['支线','末端坐标 (x, y)','行走步数','省去步数','读数']:['输入孔','交汇次数','作为供体','单位响应','相对强度','输入贡献','末端组读数'];
 const rows=each?t.paths.map(p=>[port(p.port)+' · '+dirs[p.dir],p.points.at(-1).slice(0,2).join(', '),p.points.length-1,p.extra,fmt(C.dot(f.ends[p.id],x))]):C.arr(9,k=>[port(k),t.contacts[k],t.sent[k],fmt(w[k]),cell('barcell',bar(w[k],w[largest])),fmt(w[k]*x[k]),fmt(group[k])]);
 html('terminals',table(heads,rows));set('termNote','36 条支线直接求和 = '+fmt(out)+'。末端组按支线的来源孔分组，组内可混入其他孔的信号。输入贡献单独按 wᵢxᵢ 计算。');
 current={mode:'design',y:out,group,ends:f.ends.map(r=>C.dot(r,x))};
}

