'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2],'utf8'),el={};
for(const m of html.matchAll(/id="([^"]+)"/g)){assert(!el[m[1]]);el[m[1]]={value:'',innerHTML:''}}
const scripts=Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),m=>m[1]);
assert.equal(scripts.length,2);el.data.textContent=scripts[0];
const D=JSON.parse(scripts[0]);
Object.assign(el.step,{value:'2'});
for(const m of html.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)){
 const v=Array.from(m[2].matchAll(/<option([^>]*)>([^<]*)<\/option>/g),z=>[z[1].includes('selected'),z[1].match(/value="([^"]+)"/)?.[1]||z[2]]);
 if(v.length)el[m[1]].value=(v.find(z=>z[0])||v[0])[1];
}
const ctx=vm.createContext({document:{getElementById(id){assert(el[id],id);return el[id]}},setInterval(){return 1},clearInterval(){}});
vm.runInContext(scripts[1],ctx);
function check(...fields){for(const k of fields){const h=el[k].innerHTML;assert(h.length>15&&!/NaN|undefined|Infinity|\[object|__APP__/.test(h),k+' invalid: '+h.slice(-120))}}
assert.equal(D.rows.length,119);
assert(el.match.innerHTML.includes('7.53')&&el.match.innerHTML.includes('17.54')&&el.match.innerHTML.includes('4.39'));
assert(el.verdict.innerHTML.includes('62.3%'));
let count=0;
for(const m of ['audit','mean','main'])for(let g=75;g<=90;g++)for(const mode of ['on','dyn'])for(const rate of ['1','10','1000','1000000']){
 el.protocol.value=m;el.goal.value=String(g);el.power.value=mode;el.rate.value=rate;el.rate.onchange();check('match','rangeNote','verdict');count++;
}
for(const trial of D.traces){
 el.growth.value=trial.k;el.seed.value=String(trial.seed);el.growth.onchange();
 for(const st of trial.log){
  el.step.value=String(st.t);el.step.oninput();
  const ids=[...el.graph.innerHTML.matchAll(/data-j="(\d+)"/g)].map(m=>+m[1]);
  assert.deepEqual(ids.sort((a,b)=>a-b),[...st.colonies.flat(),...st.eliminated].sort((a,b)=>a-b));
  for(const j of ids){el.graph.onclick({target:{closest(){return {dataset:{j}}}}});check('detail','graph','lineInfo','counts');count++}
 }
}
for(const g of ['main','local','all'])for(const n of D.sizes){
 el.group.value=g;el.budget.value=String(n);el.budget.onchange();check('plot','fixed','legend','ablation');count++;
}
console.log('OK',count,'states,',D.traces.length,'growth histories');
