'use strict';
// Train directly from supplied 2D samples. No dependency on any synthetic task definition.
const N=require('./memory'),S=require('./spectral'),fs=require('node:fs');
function train(rows,{mode='memory',sigma=0,method='polar',seed=892}={}){
 if(!Array.isArray(rows)||rows.length<12||!rows.every(q=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite)))throw Error('至少 12 行数值，每行是 [x, y, 输出]');
 if(!['memory','history','instant','dense','fixed','static'].includes(mode))throw Error('模式无效');
 if(!['polar','radius','random'].includes(method)||!Number.isFinite(sigma)||sigma<0||sigma>1.5)throw Error('检查孔位和 σ');
 const ds={X:rows.map(([x,y])=>[x,y]),y:rows.map(r=>r[2])};
 if(ds.X.some(([a,b])=>Math.max(Math.abs(a),Math.abs(b))>1))throw Error('请先把输入坐标缩放到 [-1,1]');
 const hw=N.hardware(seed),spec=S.estimate(ds,{sigma});
 const base=N.initial(N.build(hw,spec.W,method),ds),model=mode==='static'?base:N.start(base,mode);
 const trainRMSE=Math.sqrt(ds.X.reduce((a,x,j)=>a+(N.predict(model,x,hw)-ds.y[j])**2,0)/ds.y.length);
 return {model,trainRMSE}
}
if(require.main===module){
 const [src,out,mode='memory',method='polar',decay='0']=process.argv.slice(2);
 if(!src||!out)throw Error('node train.js data.json new-model.json [memory|static] [polar|radius|random] [sigma]');
 const rows=JSON.parse(fs.readFileSync(src,'utf8').replace(/^\uFEFF/,''));
 const {model,trainRMSE}=train(rows,{mode,method,sigma:Number(decay)});
 fs.writeFileSync(out,JSON.stringify(model,null,2),{flag:'wx'});
 console.log(JSON.stringify({rows:rows.length,trainRMSE,frequencies:model.layout.W,mode,method,output:out}));
}
module.exports={train};

