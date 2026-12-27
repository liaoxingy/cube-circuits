'use strict';
const fs=require('node:fs'),S=require('./compare'),X=require('./fixed'),D=require('./base/data'),A=require('node:assert/strict');
const dimensions=['area','power','latency','crit','powerStable'];
function write(name,rows){
 const cols=Object.keys(rows[0]);const line=o=>cols.map(k=>o[k]??'').join(',');
 fs.writeFileSync('results/'+name+'.csv',[cols.join(','),...rows.map(line)].join('\n')+'\n');
 console.log(name,rows.length)
}
const dashboard=[],summary=[],pairs=[],identical=[],records=[],choices=[],groups=[],stageEffect=[],checks=[];
const M=require('./results/ppa.json'),R=require('./results/ppa-stage.json');
for(const stages of [1,2]){
 const d=stages===1?M:R;
 for(const r of d){
  const {groups:g,...v}=r;
  records.push({stages,...v,stage:r.stage||0,first:r.first||0,late:r.late??r.crit,startWait:r.startWait||0,endWait:r.endWait??r.wait,peakMid:r.peakMid||0});
  groups.push({stages,id:r.id,...Object.fromEntries(g.flatMap(([name,a,p])=>[[name+'_mm2',a],[name+'_pJ',p]])),stage_mm2:g[10]?.[1]||0,stage_pJ:g[10]?.[2]||0});
 }
 for(let mode of ['fixed','reload'])for(let goal of [.10,.05])for(let task of Object.keys(S.tasks))for(let base of ['cube','auto'])for(let act of [20,4])for(let priority of ['area','power','latency']){
  const settings={mode,goal,task,base,act,priority},res=S.select(d,settings);
  const flag=task==='all'&&base==='cube'&&act===20&&priority==='area';
  for(const r of res.rows){
   const rec={stages,...settings,method:r.kind,total:r.count,validation:r.selected,passed:r.hits,paired:r.matched,allCommon:res.shared};
   for(const k of ['area','power','latency','crit','powerStable','test','wire']){
    rec['own_'+k]=r.avg[k];rec['base_'+k]=r.a[k];rec['other_'+k]=r.b[k];
    if(dimensions.includes(k))rec['saved_'+k]=r.saving[k]
   }
   summary.push(rec);
   if(flag){
    for(let j=0;j<r.base.length;j++){
     const a=r.base[j],b=r.others[j];
     pairs.push({stages,mode,goal,key:a.key,trial:a.trial,method:r.kind,id_cube:a.id,id_other:b.id,cube:a.name,other:b.name,rmse_cube:a.test,rmse_other:b.test,area_cube:a.area,area_other:b.area,power_cube:a.power,power_other:b.power,latency_cube:a.latency,latency_other:b.latency})
    }
   }
  }
  if(flag)for(const item of res.selected)for(const [tag,v] of Object.entries(item.choices)){
   choices.push({stages,mode,goal,key:item.key,trial:item.trial,method:tag,id:v.id,model:v.name,val:v.val,test:v.test,pass:+(v.test<=goal),area:v.area,power:v.power,latency:v.latency});
  }
 }
 const compare=S.select(d,{task:'mixed',goal:.05}).rows[1],p=[],q=[];
 let tot=0;
 for(const b of compare.others){
  const a=d.find(v=>v.key===b.key&&v.trial===b.trial&&v.mode===b.mode&&v.name==='cube4-'+b.name.split('-')[1]);
  A.ok(a&&a.test<=.05&&a.val<=.05);
  const u=X.circuit(a),v=X.circuit(b),sample=D.sample(b.key,b.trial);
  for(const [x,y] of sample.test.X){A.equal(X.evalInt(u,X.q(x),X.q(y)),X.evalInt(v,X.q(x),X.q(y)));tot++}
  p.push(a);q.push(b);
  identical.push({stages,key:b.key,trial:b.trial,id_v6:a.id,id_v5:b.id,outputs:1024,rmse:a.test,area_v6:a.area,area_v5:b.area,power_v6:a.power,power_v5:b.power,latency_v6:a.latency,latency_v5:b.latency})
 }
 const exact={stages,n:p.length,samples:tot,saving:Object.fromEntries(dimensions.map(k=>[k,1-S.mean(p,k)/S.mean(q,k)]))};
 checks.push(exact);console.log(exact)
}
for(let mode of ['fixed','reload'])for(let goal of [.1,.05]){
 const rows=S.select(M,{mode,goal}).rows;
 for(const r of rows)for(const a of r.good){
  const b=R[a.id];A.equal(a.name,b.name);A.equal(b.test,a.test);
  stageEffect.push({id:a.id,mode,goal,key:a.key,trial:a.trial,method:r.kind,name:a.name,rmse:a.test,area1:a.area,area2:b.area,power1:a.power,power2:b.power,latency1:a.latency,latency2:b.latency,crit1:a.crit,crit2:b.crit})
 }
}
for(const [key,arr] of Object.entries({summary,pairs,chosen:choices,identical,hardware:records,components:groups,register:stageEffect}))write(key,arr);
write('validation',require('./results/candidates.json'));
fs.writeFileSync('results/same.json',JSON.stringify(checks,null,2))
