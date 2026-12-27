'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2],'utf8'),el={};
for(const m of html.matchAll(/id="([^"]+)"/g)){assert(!el[m[1]]);el[m[1]]={value:'',innerHTML:''}}
const scripts=Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),m=>m[1]);
assert.equal(scripts.length,2);el.data.textContent=scripts[0];
const D=JSON.parse(scripts[0]);
for(const m of html.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)){
 const v=Array.from(m[2].matchAll(/<option([^>]*)>([^<]*)<\/option>/g),z=>[z[1].includes('selected'),z[1].match(/value="([^"]+)"/)?.[1]||z[2]]);
 if(v.length)el[m[1]].value=(v.find(z=>z[0])||v[0])[1];
}
const ctx=vm.createContext({document:{getElementById(id){assert(el[id],id);return el[id]}}});
vm.runInContext(scripts[1],ctx);
function check(...fields){for(const k of fields){const h=el[k].innerHTML;assert(h.length>5&&!/NaN|undefined|Infinity|\[object|__APP__/.test(h),k+' invalid: '+h.slice(-100))}}
assert.equal(D.rows.length,52);assert.equal(D.plots.length,200);
assert.equal(D.fine.length,12);check('near','fine');assert.equal(el.fine.innerHTML.match(/<tr /g).length,4);
assert(el.targets.innerHTML.includes('84.88%')&&el.targets.innerHTML.includes('4.35')&&el.bars.innerHTML.includes('11.6%'));
let count=0;
for(const n of [12,16,18,20])for(let g=78;g<=89;g++)for(const opt of ['opt','fit'])for(const freq of ['0.78125','10','10000']){
 for(const w of ['light','v11','eco','single'])for(const ref of ['foldwide','v10','all','v9joint','fixed','awake']){
  Object.entries({passes:n,goal:g,optim:opt,freq,which:w,ref}).forEach(([k,v])=>el[k].value=String(v));
  el.ref.onchange();check('targets','explain','fixed','paired');count++;
  if(el.bars.innerHTML)check('bars','legend');
  assert.equal(el.targets.innerHTML.match(/<tr /g).length,13)
 }
}
for(let p=0;p<7;p++)for(const n of D.levels){el.budget.value=n;el.pair.value=p;el.pair.onchange();check('fixed','paired');count++}
for(const r of D.plots){
 el.kind.value=r.k;el.amount.value=String(r.n);el.seed.value=String(r.seed);el.seed.onchange();
 for(const s of r.log)for(let j=0;j<5;j++){
  const slot=j+'-'+s.t;el.heat.onclick({target:{closest(){return {dataset:{slot}}}}});
  check('round','heat','traceSummary','zone','detail','hist');
  const ids=Array.from(el.tiles.innerHTML.matchAll(/data-node="(\d+)"/g),v=>+v[1]);
  assert.deepEqual(ids,[...s.colonies[j],...s.eliminated.filter(i=>D.lanes[i]===j)]);
  for(const id of ids){
   el.tiles.onclick({target:{closest(){return {dataset:{node:String(id)}}}}});
   check('detail');assert(el.detail.innerHTML.includes('节点 '+id+'</small>'));count++;
  }
 }
 el.prev.onclick();el.next.onclick();el.case.onclick();check('round','detail');
}
console.log('V11 OK',count,'UI states and',D.plots.length,'empirical growth histories');

