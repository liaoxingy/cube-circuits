'use strict';
// No training labels, signal generator, or task functions are imported here.
const fs=require('node:fs');
const G=require('./routes'),N=require('./memory');
const xy=(a,b)=>{const pair=[a,b].map(Number);if(!pair.every(Number.isFinite))throw Error('需要两个有效数值');return pair};
function fromFile(file){
 const model=JSON.parse(fs.readFileSync(file,'utf8')),hw=N.hardware(model.layout.seed,model.layout.size);
 const predict=x=>N.predict(model,xy(...x),hw);
 const update=rows=>{
  if(!model.mode)throw Error('需要带节点记忆的 checkpoint.json');
  if(!Array.isArray(rows)||rows.length<1||rows.some(r=>!Array.isArray(r)||r.length!==3||!r.every(Number.isFinite)))throw Error('格式为 [[x,y,输出],…]');
  return N.update(model,rows.map(r=>r.slice(0,2)),rows.map(r=>r[2]));
 };
 const save=path=>fs.writeFileSync(path,JSON.stringify(model,null,2),{flag:'wx'});
 return {model,hw,predict,update,save};
}
if(require.main===module){
 const [a='.42',b='-.3',file='results/frozen.json',batch,out]=process.argv.slice(2),net=fromFile(file),input=xy(a,b);
 const before=net.predict(input);
 if(batch){if(!out)throw Error('请给出新的状态文件名');net.update(JSON.parse(fs.readFileSync(batch,'utf8')));net.save(out)}
 console.log(JSON.stringify({input,before,prediction:net.predict(input),epoch:net.model.epoch||0}));
}
module.exports={fromFile};
