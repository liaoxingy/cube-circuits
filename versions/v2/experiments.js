/* 复现实验。运行 node experiments.js [目录]。只用 Node 标准库。 */
'use strict';
const C=require('./cube.js'),fs=require('node:fs'),path=require('node:path');
const {arr,sum,dot,build,forward,rng,score,examples}=C;
const out=process.argv[2]||'results';
fs.mkdirSync(out,{recursive:true});
const save=(file,s)=>fs.writeFileSync(path.join(out,file),s,'utf8');
function csv(file,rows){const cols=Object.keys(rows[0]);save(file,[cols.join(','),...rows.map(r=>cols.map(k=>r[k]).join(','))].join('\n')+'\n')}
const mean=a=>sum(a)/a.length,median=a=>{const v=[...a].sort((a,b)=>a-b);return (v[Math.floor(v.length/2)]+v[Math.floor((v.length-1)/2)])/2};
const pick=(rows,k)=>rows.map(r=>r[k]);
const groups=[[4],[1,3,5,7],[0,2,6,8]],groupAvg=(v,k)=>mean(groups[k].map(i=>v[i]));
const grouped=arr(3,i=>['Center','Side','Corner'][i]);
function stat(t,h){
 const high=Math.max(...h),top=arr(9,i=>+(Math.abs(h[i]-high)<1e-12));
 const line={wall:t.cfg.wall,seed:t.cfg.seed,events:t.events.length,sites:t.sites,wallHits:t.walls,steps:t.steps,extra:t.extra,centerWins:top[4]/sum(top)};
 for(let j=0;j<3;j++)for(const [name,vs] of [['contacts',t.contacts],['w',h],['sent',t.sent]])line[name+grouped[j]]=groupAvg(vs,j);
 return line;
}
const report={samples:{geometriesPerWall:2000,firstGeometrySeed:1,pairedTrials:32,firstNetworkSeed:20892,firstDataSeed:440001,nTrain:64,nTest:256},geometry:{},position:{},kernel:{},trials:{},single:{},probes:{},loop:{}};
const rawGeom=[],positionRows=[],kernelRows=[];
const posD=examples('positive','unit');
for(const wall of ['turn','down','wrap']){
 const lines=[];
 for(let seed=1;seed<=report.samples.geometriesPerWall;seed++){
  const t=build({seed,wall}),f=forward(t),s=stat(t,f.w);
  lines.push(s);rawGeom.push(s);
  if(seed<=256)positionRows.push({wall,seed,original:score(C.linear(f.w),posD).test,forcedCenter:score(C.geometry(t,posD.train,'center'),posD).test,measured:score(C.geometry(t,posD.train),posD).test});
  if(wall==='wrap'&&seed<=256){
   for(const cfg of [{kernel:'power',p:1},{kernel:'power',p:2},{kernel:'exp',q:.72}]){
    const key=cfg.kernel+(cfg.p??cfg.q),nw=cfg.p===1?f.w:forward(build({seed,wall,...cfg})).w;
    kernelRows.push({seed,kernel:key,meanGain:mean(nw),maxGain:Math.max(...nw),positiveRMSE:score(C.linear(nw),posD).test});
   }
  }
 }
 const z={};
 for(const k of Object.keys(lines[0]).slice(2))z[k]=mean(pick(lines,k));
 z.removedFraction=z.extra/(z.steps+z.extra);report.geometry[wall]=z;
 const group=positionRows.filter(i=>i.wall===wall);
 report.position[wall]=Object.fromEntries(['original','forcedCenter','measured'].map(k=>[k,mean(pick(group,k))]));
}
for(const kernel of new Set(pick(kernelRows,'kernel'))){
 const group=kernelRows.filter(i=>i.kernel===kernel);
 report.kernel[kernel]=Object.fromEntries(['meanGain','maxGain','positiveRMSE'].map(k=>[k,mean(pick(group,k))]));
}
csv('geometry.csv',rawGeom);csv('placement.csv',positionRows);csv('kernel.csv',kernelRows);
const rows=[],history=[];
function compare(task,trial){
 const seed=trial<0?892:report.samples.firstNetworkSeed+trial,dataSeed=trial<0?20261227:report.samples.firstDataSeed+trial,t=build({seed}),d=examples(task,'mix',dataSeed),a=d.train;
 const methods={
  raw:()=>C.raw(t),
  random64:()=>C.fullSearch(t,a,64),
  localPositive:()=>C.local(t,a,64,false),
  localSigned:()=>C.local(t,a,64,true),
  inputNLMS:()=>C.errorFeedback(t,a),
  split:()=>C.split(t,a),
  noCubeLinear:()=>C.plain(a),
  gate1:()=>C.gate(t,a),
  greedy2:()=>C.gate(t,a,'auto',2,true),
  gate2:()=>C.gate(t,a,'auto',2),
  noCubeGate2:()=>C.gate(null,a,'auto',2)
 };
 const output={};
 for(const [key,fn] of Object.entries(methods)){
  const model=fn(),s=score(model,d);
  const row={task,trial,seed,dataSeed,method:key,trainRMSE:s.train,testRMSE:s.test,extraLayouts:key==='random64'?63:0,changedGains:model.gains?model.gains.filter(v=>v!==1).length:'',sources:model.sources?.map(s=>s+1).join('+')||'',bestSeed:model.t?.cfg.seed??'',rank:model.rank??''};
  output[key]=s.test;
  rows.push(row);
  if(trial<0&&model.history)model.history.forEach((rmse,k)=>history.push({task,method:key,step:k,trainRMSE:rmse}));
 }
 return output
}
for(const task of Object.keys(C.rules)){
 const trials=arr(report.samples.pairedTrials,i=>compare(task,i));report.single[task]=compare(task,-1);
 report.trials[task]={};
 for(const key of Object.keys(trials[0])){
  const vals=pick(trials,key);
  report.trials[task][key]={mean:mean(vals),median:median(vals),max:Math.max(...vals),below1e8:vals.filter(x=>x<1e-8).length};
 }
}
csv('trials.csv',rows);csv('histories.csv',history);
const t=build(),ref=forward(t);
for(const mode of ['rows','unit','mixed9','mix']){
 const d=examples('product',mode),g=C.gate(t,d.train);
 report.probes[mode]={n:d.train.X.length,rank:g.rank,sources:g.sources.map(i=>i+1),...score(g,d)};
}
const x=[.8,-.5,0,0,0,0,0,0,0];
for(const rho of [.5,-.8,1.1])report.loop[rho]=C.loop(t,x,4,rho/ref.w[4],12);
const gd=C.gate(t,examples('product').train);
report.demo={seed:t.cfg.seed,steps:t.steps,extra:t.extra,w:Array.from(ref.w),x,u:gd.first(x),sources:gd.sources.map(s=>s+1),gain:Array.from(gd.g),feedback:gd.B.map(row=>Array.from(row)),result:gd.predict(x)};
save('summary.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({geometry:report.geometry,position:report.position,kernel:report.kernel,single:report.single,probes:report.probes,demo:report.demo},null,2));

