'use strict';
// Exercise all report combinations with a minimal DOM harness.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync((process.argv[2]||'release')+'/立方体学习实验室_v8.html','utf8');
const el={};
for(const m of html.matchAll(/id="([^"]+)"/g)){assert(!el[m[1]]);el[m[1]]={value:'',innerHTML:''}}
const scripts=Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),m=>m[1]);
assert.equal(scripts.length,2);el.data.textContent=scripts[0];
const keys={task:'har',dim:'100',powerMode:'75',treeMode:'path',rate:'10'};
for(const [k,v] of Object.entries(keys))el[k].value=v;
const document={getElementById(id){assert(el[id],id);return el[id]}};
vm.runInNewContext(scripts[1],{document},{timeout:5000});
const db=JSON.parse(el.data.textContent);
const check=(...ids)=>ids.forEach(id=>{const h=el[id].innerHTML;assert(h.length>20,id);assert(!/NaN|undefined|Infinity|\[object/.test(h),id)});
check('plot','matrixTab','powerTab','sub','toyTab','complete','tab','legend');
assert(el.tab.innerHTML.includes('625.22')&&el.tab.innerHTML.includes('759.68')&&el.tab.innerHTML.includes('78.31%'));
assert(el.powerTab.innerHTML.includes('5.13'));assert(el.toyTab.innerHTML.includes('0.7009'));
assert(el.matrixTab.innerHTML.includes('1024 / 6.95'));
let count=0;
for(const t of ['har','gas','digit']){
 el.task.value=t;el.task.onchange();
 for(const d of ['10','50','100']){
  el.dim.value=d;
  for(const [_,m] of el.mode.innerHTML.matchAll(/value="([^"]+)"/g)){
   el.mode.value=m;el.mode.onchange();
   for(let g=50;g<=95;g+=5){
    el.target.value=String(g);el.target.onchange();
    check('tab','complete','plot','goalInfo');
    assert(el.plot.innerHTML.includes('>'+g+'%</text>'));
    count++;
   }
   for(const [_,n] of el.budget.innerHTML.matchAll(/value="(\d+)"/g)){
    el.budget.value=n;el.budget.onchange();check('tab','complete','plot');
    assert(el.tab.innerHTML.includes(n+' 个时均值'));count++;
   }
   const btn=el.legend.innerHTML.match(/data-key="([^"]+)"/)[1];
   el.legend.onclick({target:{closest(){return {dataset:{key:btn}}}}});
   assert(el.legend.innerHTML.includes('aria-pressed="false"'));count++;
  }
 }
}
for(const md of ['75','80','128'])for(const path of ['path','all'])for(const f of ['1','10','1000','1000000']){
 el.powerMode.value=md;el.treeMode.value=path;el.rate.value=f;el.rate.onchange();check('powerInfo','powerTab');count++;
 const xv=db.energy.find(v=>v.mode===md&&v.method==='xgb');
 assert(el.powerTab.innerHTML.includes((path==='all'?xv.dyn_nJ:xv.path).toFixed(2)));
}
console.log('OK',count,'interactions, records',db.curves.length,'and',db.energy.length);
