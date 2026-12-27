// 仅作同一台设备上的搜索时间对照。共同起点是已构造的首张图，不含页面绘制。
'use strict';
const C=require('./cube.js'),fs=require('node:fs'),path=require('node:path'),{performance}=require('node:perf_hooks');
const out=process.argv[2]||'results';fs.mkdirSync(out,{recursive:true});
const methods={random64:(t,a)=>C.fullSearch(t,a,64),localPositive:(t,a)=>C.local(t,a,64,false),localSigned:(t,a)=>C.local(t,a,64,true),inputNLMS:(t,a)=>C.errorFeedback(t,a),split:(t,a)=>C.split(t,a)};
const records=[],names=Object.keys(methods);let check=0;
for(let k=-15;k<64;k++){
 const seed=20892+k,dataSeed=440001+k,t=C.build({seed}),a=C.examples('positive','mix',dataSeed).train;
 for(let j=0;j<names.length;j++){
  const key=names[(j+k+15)%names.length];const start=performance.now();
  const m=methods[key](t,a),ms=performance.now()-start;check+=m.predict(a.X[0]);
  if(k>=0)records.push({seed,dataSeed,method:key,ms});
 }
}
if(!Number.isFinite(check))throw new Error('invalid result');
fs.writeFileSync(path.join(out,'timings.csv'),'seed,dataSeed,method,ms\n'+records.map(r=>Object.values(r).join(',')).join('\n')+'\n');
const median={};for(const name of names){const times=records.filter(z=>z.method===name).map(z=>z.ms).sort((a,b)=>a-b);median[name]=(times[31]+times[32])/2}
const result={version:process.version,arch:process.arch,platform:process.platform,warmup:15,repeats:64,task:'positive',stat:'median milliseconds',median};
fs.writeFileSync(path.join(out,'timing.json'),JSON.stringify(result,null,2));console.log(result);

