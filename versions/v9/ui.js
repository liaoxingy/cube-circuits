const $=k=>document.getElementById(k),val=k=>$(k).value,show=(k,t)=>$(k).innerHTML=t;
const names={linear:'线性岭回归',cube:'原网格交汇',perm:'打乱输入孔',v8:'原网格交汇',v8perm:'打乱输入孔',fixed12:'随机近邻 12 条',local12:'仅从近邻选 12 条',blind:'只按收益 · 三轮',cost:'按成本评分 · 三轮',costperm:'成本评分 · 乱序',once:'只在开始选一次',oracle:'预知真实配对',greedy:'只按收益 · 逐条',guard:'保护收益 · 逐条',guardperm:'保护收益 · 乱序',mlp:'普通 MLP',xgb:'XGBoost',static:'固定分支',static_exit:'固定分支＋早停',dynamic:'动态分支',combo:'动态分支＋反馈',feedback:'反馈到输入',early:'动态分支＋早停',frozen:'固定首次选择',eco:'15 项分段读出',full:'30 项分段读出',full_linear:'30 项线性读出',full_mlp:'30 项 MLP',full_xgb:'30 项 XGBoost',joint:'评分选线＋统一读出',joint_random:'随机选线＋统一读出',joint_uncosted:'只按收益＋统一读出',joint_once:'一次选线＋统一读出',joined_mlp:'相同 108 项 MLP',joined_xgb:'相同 108 项 XGBoost',mixed:'仅打乱交汇时序',mixall:'全部打乱时序',all_ridge:'全量岭回归',all_mlp:'全量 MLP',all_xgb:'全量 XGBoost',simple:'单次判断',random:'随机选线',scored:'三层扫描＋成本评分',uncosted:'只按收益选线'};
const num=(x,n=2)=>x==null?'—':Number(x).toFixed(n),pct=(x,n=2)=>x==null?'—':num(100*x,n)+'%',sign=x=>(x>=0?'+':'')+num(100*x);
const table=(id,columns,rows)=>show(id,'<table><thead><tr>'+columns.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([hi,...row])=>'<tr class="'+(hi?'hi':'')+'">'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>');
const bar=x=>'<div class="bar" style="--x:'+pct(x)+'">'+pct(x)+'</div>';
const by=(list,cond)=>Object.fromEntries(list.filter(r=>Object.entries(cond).every(([k,v])=>r[k]===v)).map(r=>[r.model,r]));
const pick=(map,str)=>str.split(' ').map(k=>map[k]).filter(Boolean);
const axis=['加速度 X','加速度 Y','加速度 Z','角速度 X','角速度 Y'],labels=['走路','上楼','下楼','坐姿','站姿','躺卧'];
const letter=['Ax','Ay','Az','Gx','Gy'];
function explain(i){
 const [k,a,b,l]=demo.bank[i],x=letter[a],y=letter[b];
 return k==='lag'?'｜'+x+' − '+y+(l?'(+'+l+')':'')+'｜均值':k==='product'?x+' × '+y+' 均值':x+({min:' 最小值',max:' 最大值',curv:' 二阶变化量'})[k]
}
function live(){
 const c=demo.cases[+val('case')],k=val('variant'),m=demo.models[val('liveWeight')+'_'+k];
 $('gate').disabled=k!=='early';
 const r=runCase(m,c.x,+val('gate')),tr=r.trail;
 let svg='<svg viewBox="0 0 460 194" role="img" aria-label="五条通道的标准化信号">';
 r.z.forEach((a,i)=>{
  const y=20+35*i;
  svg+='<text y="'+(y+4)+'" fill="#d4e5ed" font-size="12">'+axis[i]+'</text><path d="M68 '+y+'H452" stroke="#49636b"/><polyline points="'+a.map((v,j)=>(68+j*20)+','+(y-v*2.7)).join(' ')+'" stroke="'+(i<3?'#83e1c1':'#ffca76')+'" fill="none" stroke-width="2"/>';
 });
 show('signal',svg+'<text x="68" y="189" font-size="11" fill="#bad4da">第 1 个时间点</text><text x="450" y="189" font-size="11" text-anchor="end" fill="#bad4da">第 20 个时间点</text></svg>');
 show('result','<span class="note">受试者 '+c.person+'　·　原始索引 '+c.id+'　·　实际为'+labels[c.truth]+'</span><h3>预测为'+labels[r.label]+'　<b>'+(r.label===c.truth?'正确':'误判')+'</b></h3>执行 '+(tr.length-1)+' / 3 层　·　计入 '+r.mult+' 次乘法<br>新增交汇连接距离 '+r.links+' 格步<p class="note">'+(tr.length<4?'前两名分差已达阈值，余下的层未执行。':k==='joint'?'每层只取特征，最后统一分类。':'已完成全部交汇层。')+'</p>');
 table('traceTable',['扫描点','分支',...labels,'分差','累计乘法'],tr.map((t,i)=>[i===tr.length-1,t.name,t.arm==null?'—':t.arm?'运动':'静态',...labels.map((_,j)=>t.scores?num(t.scores[j],3):'—'),num(t.margin,3),t.mult]));
 show('contacts',tr.slice(1).map(t=>'<div><b>'+t.name+'新增交汇</b>'+t.ids.map((j,i)=>'<div class="line"><span>'+explain(j)+'</span><span>'+num(t.values[i],3)+'</span></div>').join('')+'</div>').join(''));
}
function weights(){
 const q=by(data.weights,{family:val('family'),strength:val('strength'),scheme:val('reliability')});
 const v=pick(q,'linear v8 v8perm fixed12 local12 once blind cost costperm greedy guard guardperm oracle');
 table('weightsTable',['配线规则','测试误差 ↓','误差标准差','配对数','找回率','距离之和'],v.map(r=>[r.model==='guard',names[r.model],num(r.rmse,3),num(r.rmse_sd,3),r.edges,pct(r.recall,1),num(r.length,1)]));
 show('weightNote','固定邻接的误差为 <strong>'+num(q.v8.rmse,3)+'</strong>，打乱后为 <strong>'+num(q.v8perm.rmse,3)+'</strong>。'+({linear:'线性函数不需要交汇，多出来的乘积容易拟合训练噪声。',near:'重要配对恰好相邻，原布局能把这些关系直接交给读出层。',far:'有用的配对跨越多个孔，过高的距离惩罚会让长线得不到选择。'})[val('family')])
}
function real(){
 const t=val('task'),n=val('n'),scheme=val('scheme'),q=by(data.raw,{task:t,n,scheme});
 const v=pick(q,'linear cube perm fixed12 blind cost greedy guard guardperm mlp xgb');
 table('realTable',['模型','平衡准确率','优先指标','优先类召回','其他类召回','配对距离','训练 ms'],v.map(r=>[r.model==='guard',names[r.model],pct(r.ba),bar(r.priority),pct(r.key_recall),pct(r.rest_recall),r.edges?num(r.length,1):'—',num(r.fit_ms)]));
 show('realNote','本组把 '+({har:'上楼和下楼',digit:'数字 3 和 8',gas:'编号 1 和 2 的气体'})[t]+' 设为优先类别。原网格相对打乱孔位的平衡准确率变化为 <strong>'+sign(q.cube.ba-q.perm.ba)+'</strong> 个百分点，优先指标变化为 <strong>'+sign(q.cube.priority-q.perm.priority)+'</strong> 个百分点。');
}
function scans(){
 const group=val('sg'),scheme=val('sw');
 $('sn').disabled=group==='cv';if(group==='cv')$('sn').value='512';
 const n=val('sn'),q=by(data.scan,{group,n,scheme}),keys='eco full_linear full full_mlp full_xgb random once uncosted static mixed mixall dynamic early feedback combo joint all_ridge';
 table('scanTable',['方法','平衡准确率','优先指标','交汇组','乘法','训练 ms','预测 μs/窗口'],pick(q,keys).map(r=>[['early','joint'].includes(r.model),names[r.model],pct(r.ba),pct(r.priority),num(r.contacts,1),r.model.endsWith('xgb')?'—':num(r.products,1),num(r.fit_ms),num(r.us_row)]));
 const a=q.dynamic,b=q.early;
 show('scanNote','动态分支加上提前退出后，'+pct(b.exit_rate,1)+' 的窗口跳过了末层，计入的乘法减少 <strong>'+pct(1-b.products/a.products,1)+'</strong>。平衡准确率变化 '+sign(b.ba-a.ba)+' 个百分点。');
 const valid=n==='512'&&(group==='test'||scheme==='equal');
 show('sameDesc',valid?'前四行检查停止和重新选路，后六行比较最终统一分类。最后三种分类器获得完全相同的 108 项输入。':'额外配对对照采用 512 个窗口，五折只做了等权训练。请切换到相应设置查看。');
 if(!valid){show('ctrlTable','');return}
 const c=by(data.ctrl,{group,n,scheme});
 table('ctrlTable',['方法','平衡准确率','优先指标','交汇距离','乘法','训练 ms','预测 μs/窗口'],pick(c,'static_exit frozen dynamic early joint_random joint_once joint_uncosted joint joined_mlp joined_xgb').map(r=>[r.model==='joint',names[r.model],pct(r.ba),pct(r.priority),num(r.link_units,1),r.model.endsWith('xgb')?'—':num(r.products,1),num(r.fit_ms),num(r.us_row)]));
}
function more(){
 const [group,n,scheme]=val('set').split('-'),margin=val('threshold');
 const q=by(data.cas.filter(r=>r.margin===margin||r.margin==='0.0'),{group,n,scheme});
 table('moreTable',['方法','平衡准确率','优先指标','用到全量','平均交汇组','乘法','训练 ms','预测 μs/窗口'],pick(q,'all_ridge all_mlp all_xgb simple random uncosted scored').map(r=>[r.model==='scored',names[r.model],pct(r.ba),pct(r.priority),pct(r.exit4,1),num(r.contacts,1),r.model==='all_xgb'?'—':num(r.products,1),num(r.fit_ms),num(r.us_row)]));
 const r=q.scored,z=q.all_ridge,d=r.products/z.products-1;
 show('moreNote','相对直接算全部特征的岭回归，三层扫描的平衡准确率变化 <strong>'+sign(r.ba-z.ba)+'</strong> 个百分点，计入的乘法'+(d>0?'增加':'减少')+' <strong>'+pct(Math.abs(d),1)+'</strong>。单次判断也值得对照，它省去了三个中间分类器。');
}
function bind(keys,f){for(const k of keys.split(' '))$(k).onchange=f}
show('case',demo.cases.map((a,j)=>'<option value="'+j+'">'+labels[a.truth]+' · '+(j%10+1)+'</option>').join(''));
$('case').value='10';$('next').onclick=()=>{$('case').value=String((+val('case')+1)%demo.cases.length);live()};
bind('case variant liveWeight gate',live);bind('family strength reliability',weights);bind('task n scheme',real);
bind('sg sn sw',scans);bind('set threshold',more);
live();weights();real();scans();more();
