/* Node CLI for V5. No synthetic functions, case identifiers or truth labels at inference. */
'use strict';
const fs=require('node:fs'),R=require('./wiring'),M=require('./mixer'),N=require('./memory');
const load=path=>JSON.parse(fs.readFileSync(path,'utf8').replace(/^\uFEFF/,''));
const save=(path,z)=>fs.writeFileSync(path,JSON.stringify(z,null,2),{flag:'wx'});
function samples(rows){
 if(!Array.isArray(rows)||rows.length===0||!rows.every(q=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite)))throw Error('样本格式应为 [[x,y,目标值],...]');
 if(rows.some(([x,y])=>Math.max(Math.abs(x),Math.abs(y))>1))throw Error('请先把坐标统一缩放到 [-1,1]');
 return {X:rows.map(r=>r.slice(0,2)),y:rows.map(r=>r[2])}
}
function train(rows,{seed=892,method='route',mode='static'}={}){
 if(!Number.isInteger(seed))throw Error('线路种子应为整数');
 if(!['static','memory','history'].includes(mode))throw Error('模式选 static、memory 或 history');
 const ds=samples(rows),W=M.estimate(ds),hw=N.hardware(seed),plan=R.layout(hw,W,method);
 return mode==='static'?M.fit(ds,plan,W).model:M.start(M.solve(ds,plan,W,[0,1]).model,mode)
}
function prediction(z,x){
 if(!z||z.version!==5)throw Error('请使用第五版模型，旧版导出文件使用 predict.js');
 if(x.length!==2||!x.every(Number.isFinite))throw Error('需要两个输入坐标');
 const m=z.base?M.snapshot(z):z,p=m.plan,hw=p.mode==='free'?null:N.hardware(p.seed,p.size);
 const q=M.evaluate(m,x,hw);
 return {input:x,output:q.value,bias:q.bias,terms:Object.fromEntries(m.ids.map((k,i)=>[R.labels[k],q.parts[i]])),epoch:z.epoch??null}
}
function update(z,rows){
 if(z.version!==5||!z.base||!z.cells)throw Error('请选用在线状态文件');
 return M.update(z,samples(rows))
}
if(require.main===module){
 const [cmd='predict',a,b,c,d,e,f]=process.argv.slice(2);
 if(cmd==='train'){
  const m=train(load(a),{mode:c||'static',method:d||'route',seed:e===undefined?892:Number(e)});
  save(b,m);console.log(JSON.stringify({file:b,frequencies:(m.base||m).W,ports:(m.base||m).plan.ports.map(i=>i+1)}))
 }else if(cmd==='predict'){
  console.log(JSON.stringify(prediction(load(a||'results/frozen5.json'),[Number(b??.42),Number(c??-.30)])))
 }else if(cmd==='update'){
  const z=load(a),ev=update(z,load(b));save(c,z);console.log(JSON.stringify(ev))
 }else throw Error('train | predict | update')
}
module.exports={train,update,prediction,samples};

