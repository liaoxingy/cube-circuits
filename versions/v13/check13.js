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
vm.runInContext(scripts[1],ctx);
function check(...fields){for(const k of fields){const h=el[k].innerHTML;assert(h.length>5&&!/NaN|undefined|Infinity|\[object|__APP__/.test(h),k+' invalid '+h.slice(-100))}}
assert.equal(D.sets.length,108);assert.equal(D.targets.length,17);assert.equal(D.sens.length,720);assert.equal(D.replay.views.length,8);
assert.equal(el.method.value,'share');assert.equal(el.ref.value,'wide');assert(el.top.innerHTML.includes('32.2%')&&el.top.innerHTML.includes('2.68'));
assert(el.slotMsg.innerHTML.includes('1.335'));assert(el.mainSummary.innerHTML.includes('85.03%'));
let count=0,frames=0;
for(const v of D.replay.views){
 el.goal.value=String(v.goal);el.goal.onchange();el.method.value=v.k;el.method.onchange();
 for(const b of D.targets.filter(r=>r.goal===v.goal&&!D.replay.views.some(j=>j.k===r.k))){
  el.ref.value=b.k;el.ref.onchange();
  for(const mode of ['native','ms']){
   el.clock.value=mode;el.clock.onchange();
   for(const n of D.sizes){
    el.size.value=String(n);el.size.onchange();
    check('top','first','interval','slotMsg','slotRows','fixed','training','mainSummary');
    assert.equal((el.first.innerHTML.match(/<tr /g)||[]).length,12);count++;
   }
  }
 }
 for(const q of D.sens.filter(x=>x.goal===v.goal&&x.k===v.k)){
  for(const name of ['rate','order','policy','profile'])el[name].value=String(q[name]);
  el.rate.onchange();check('scenarioName','powerMsg','curve','energy','transition','delays','cycle','ledger','assume');
  assert(el.powerMsg.innerHTML.includes(q.power.toFixed(3)));
  assert.equal(el.curve.innerHTML.match(/<tr /g).length,5);count++;
 }
 for(let p=0;p<D.replay.truth.length;p++){
  el.pos.value=String(p);el.pos.oninput();
  const c=v.counts.reduce((sum,x,j)=>sum+(v.diff[p][j]>=184?x:0),0);
  assert(el.now.innerHTML.includes(c+' / '+v.counts.reduce((a,b)=>a+b,0)+'</strong>'));
  assert.equal(el.matrix.innerHTML.match(/aria-pressed="true"/g).length,5);
  check('matrix','zone','now','replayName');frames++;
 }
 el.revive.onclick();assert(v.lanes.some(q=>q.state[+el.pos.value]==='3'));
 el.peak.onclick();assert.equal(+el.pos.value,v.peak);
 el.matrix.onclick({target:{closest(){return {dataset:{window:0}}}}});el.next.onclick();el.back.onclick();assert.equal(+el.pos.value,0)
}
console.log('V13 OK',count,'comparison and hardware states,',frames,'individual windows');
