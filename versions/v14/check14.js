'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2],'utf8'),el={};
for(const x of html.matchAll(/id="([^"]+)"/g)){assert(!el[x[1]]);el[x[1]]={value:'',innerHTML:''}}
const scripts=Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),x=>x[1]);
assert.equal(scripts.length,2);el.data.textContent=scripts[0];
const D=JSON.parse(scripts[0]);
for(const m of html.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)){
 const v=Array.from(m[2].matchAll(/<option([^>]*)>([^<]*)<\/option>/g),z=>[z[1].includes('selected'),z[1].match(/value="([^"]+)"/)?.[1]||z[2]]);
 if(v.length)el[m[1]].value=(v.find(z=>z[0])||v[0])[1];
}
const ctx=vm.createContext({document:{getElementById(id){assert(el[id],id);return el[id]}}});
el.step.value='6';vm.runInContext(scripts[1],ctx);
function check(...fields){for(const k of fields){const h=el[k].innerHTML;assert(h.length>5&&!/NaN|undefined|Infinity|\[object|__APP__/.test(h),k+' invalid '+h.slice(-100))}}
assert.equal(D.rows.length,243);assert.equal(D.snapshots.length,720);assert.equal(D.cadence.length,25);
assert.equal(el.chosen.value,'compact');assert.equal(el.ref.value,'share');assert(el.metrics.innerHTML.includes('88.2%')&&el.metrics.innerHTML.includes('3.29'));
assert(el.verdict.innerHTML.includes('84.51%'));assert(el.frequency.innerHTML.includes('6.65 ms'));
check('moves','shiftNote');
let count=0;
for(const group of ['main','second']){
 el.batch.value=group;el.batch.onchange();
 const picks=D[group].filter(k=>!['share','shareS','grow','wide','moments','all','ridge7'].includes(k)),refs=D[group].filter(k=>!picks.includes(k));
 for(const chosen of picks)for(const ref of refs)for(const mode of ['stream','cold'])for(const goal of [83,84,85])for(const rate of [.78125,10,100,1000]){
  for(const [k,v] of Object.entries({chosen,ref,mode,goal,rate}))el[k].value=String(v);
  el.ref.onchange();check('results','verdict');
  assert.equal(el.results.innerHTML.match(/<tr /g).length,D[group].length);
  if(el.metrics.innerHTML)check('metrics','range');
  count++;
 }
}
for(const a of D.tests){
 el.budget.value=a.n;el.test.value=a.k+'~'+a.ref;el.test.onchange();
 check('conclusion','accuracies','durations','solveRows','solverNote');count++;
}
for(const v of D.snapshots){
 el.seed.value=v.seed;el.traceK.value=v.k;el.step.value=D.levels.indexOf(v.n);el.step.oninput();
 check('record','regions');assert(el.record.innerHTML.includes('<strong>'+v.n+'</strong>'));
 assert(el.record.innerHTML.includes('全局求解 '+v.globalFits+' 次'));
 el.next.onclick();el.back.onclick();check('regions');count++;
}
for(const c of D.cadence){
 el.pubs.onclick({target:{closest(){return {dataset:{pub:c.mode}}}}});check('frequency','pubTable','pubBars');
 assert(el.frequency.innerHTML.includes('发布 '+c.pubs+' 次'));count++;
}
console.log('V14:',count,'control settings including 720 model snapshots passed');

