'use strict';
const fs=require('node:fs'),read=f=>fs.readFileSync(f,'utf8');
const cols=['id','mode','key','trial','kind','name','val','test','trig','relu','wire','area','power','powerStable','latency','crit','leak','wireE','dyn','power75','latency75','crit75','power300','latency300','crit300'];
const data=[1,2].map(n=>require('./results/ppa'+(n===1?'':'-stage')+'.json').map(r=>{
 const g=[0,0,0,0,0,0,0,0];
 for(const [k,a,e] of r.groups){
  const i=['coefficient','mix','reduce','add'].includes(k)?0:['trig','relu'].includes(k)?1:['route','fanout'].includes(k)?2:3;
  g[i]+=a;g[i+4]+=e
 }
 return [...cols.map(k=>r[k]),...g.map(x=>+x.toPrecision(6))]
}));
const code='const database='+JSON.stringify({cols,data,same:require('./results/same.json')})+';';
const sections={LOGIC:read('compare.js'),DATA:code,APP:read('ui.js')};
const dst=process.argv[2]||'立方体硬件实验室_v7.html';
fs.writeFileSync(dst,read('layout.html').replace(/\/\*([A-Z]+)\*\//g,(_,k)=>sections[k]));
console.log(dst,fs.statSync(dst).size)
