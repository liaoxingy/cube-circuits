/* Independent geometry-only test. Never samples a training function. */
'use strict';
const N=require('./memory'),R=require('./wiring'),fs=require('node:fs'),path=require('node:path');
const out=process.argv[2]||'results',rows=[],report={};fs.mkdirSync(out,{recursive:true});
const average=(a,k)=>a.reduce((s,x)=>s+x[k],0)/a.length;
for(const size of [9,15,21]){
 for(let i=0;i<64;i++){
  const seed=470100+size*100+i;
  const hw=N.hardware(seed,size),g=R.graph(hw),list=R.pool(g),route=R.choose(g,list,null,'route'),center=R.choose(g,list,null,'center');
  const maxHits=Math.max(...list.map(x=>x.hits));
  // Give the strongest contact count baseline the benefit of our tie breakers too.
  const degree=R.choose(g,list.filter(r=>r.hits===maxHits),null,'route');
  rows.push({size,seed,assignments:list.length,center:center.reach,degree:degree.reach,route:route.reach,degreeCost:degree.cost,routeCost:route.cost,degreeHits:degree.hits,routeHits:route.hits});
 }
 const a=rows.filter(v=>v.size===size),b=a.filter(v=>v.degree===6&&v.route===6);
 report[size]={n:a.length,assignments:a[0].assignments,fullCenter:a.filter(v=>v.center===6).length,fullDegree:a.filter(v=>v.degree===6).length,fullRoute:a.filter(v=>v.route===6).length,matched:b.length,degreeCost:average(b,'degreeCost'),routeCost:average(b,'routeCost'),saved:1-average(b,'routeCost')/average(b,'degreeCost')};
}
const keys=Object.keys(rows[0]);
fs.writeFileSync(path.join(out,'spatial.csv'),[keys.join(','),...rows.map(v=>keys.map(k=>v[k]).join(','))].join('\n')+'\n');
fs.writeFileSync(path.join(out,'spatial.json'),JSON.stringify(report,null,2));console.log(report);
