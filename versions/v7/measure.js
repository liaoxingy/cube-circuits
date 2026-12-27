'use strict';
const fs=require('node:fs'),{Worker,isMainThread,workerData}=require('node:worker_threads');
const rows=require('./results/candidates.json').filter(r=>r.eligible);
const X=require('./fixed'),G=require('./gates'),Y=require('./switch'),P=require('./ppa'),F=require('./base/fabric');
const pipeline=process.argv.includes('--stage'),suffix=pipeline?'-stage':'';
const E=require('./events'),file=i=>'results/block'+suffix+i+'.json';
async function main(){
 const count=+(process.argv[2]||4);
 await Promise.all(Array.from({length:count},(_,i)=>new Promise((resolve,reject)=>{
  const w=new Worker(__filename,{workerData:{i,count},argv:pipeline?['--stage']:[]});
  w.on('error',reject);w.on('exit',c=>c===0?resolve():reject(Error('job '+i+' failed')))
 })));
 const all=Array.from({length:count},(_,i)=>JSON.parse(fs.readFileSync(file(i),'utf8'))).flat().sort((a,b)=>a.id-b.id);
 const n=all.length,stats={n,screened:rows.length,checked:256*n,waveforms:32*n,maxLatency:0,missing:0,worstSlew:0,peakCapRatio:0};
 if(all.length!==2*rows.length)throw Error('records');
 for(const [i,a] of all.entries()){
  if(a.id!==i)throw Error('order');
  stats.maxLatency=Math.max(stats.maxLatency,a.latency);stats.missing+=+!a.meet;stats.worstSlew=Math.max(stats.worstSlew,a.worstSlew);stats.peakCapRatio=Math.max(stats.peakCapRatio,a.maxLoadRatio)
 }
 console.log(stats);
 fs.writeFileSync('results/ppa'+suffix+'.json',JSON.stringify(all));fs.writeFileSync('results/checks'+suffix+'.json',JSON.stringify(stats,null,2));
 for(let i=0;i<count;i++)fs.unlinkSync(file(i))
}
if(isMainThread)main().catch(e=>{console.error(e);process.exitCode=1});
else{
 const {i,count}=workerData;
 let all=[],last=null,f,x;
 for(let j=i;j<rows.length;j+=count){
  const r=rows[j];
  if(last!==r.trial){last=r.trial;f=F.fabric(r.network);x=Y.stimuli(r.trial)}
  const hw=X.grid(r,f);
  for(let s=0;s<2;s++){
   const net=G.graph().make(hw,!!s,pipeline),activity=Y.switches(net,x,hw.c);
   const delay=new Int32Array(net.nodes.length),quiet=P.costs(net,activity,P.base,true,delay);
   const events=E.inertial(net,delay,x.slice(0,33),activity.ys);
   const v=P.costs(net,events,P.base,true),z={powerStable:quiet.power,peakTime:events.maxTime,pulses:events.total};
   z.peakMid=events.midTime;
   if(v.endWait<=events.maxTime||pipeline&&(v.startWait<=events.midTime||v.stage===0))throw Error('capture timing failed');
   for(const pitch of [75,300]){
    const a=P.costs(net,events,{...P.base,pitch});
    if(!a.meet)throw Error('RC scenario failed '+pitch);
    for(const k of ['power','latency','crit'])z[k+pitch]=a[k]
   }
   all.push({id:2*j+s,mode:s?'reload':'fixed',...r,...v,...z});
  }
  if(i===0&&j%(count*25)===0)console.log('checked',j,'/',rows.length)
 }
 fs.writeFileSync(file(i),JSON.stringify(all))
}
