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
assert.equal(D.rows.length,144);assert.equal(D.adjusted.length,63);assert.equal(D.matched.length,11);
assert.equal(D.trace.cut,184);assert.equal(D.trace.views.length,30);assert.equal(D.trace.truth.length,2947);
assert.equal(el.track.value,'alt');
assert(el.targetRows.innerHTML.includes('85.03%')&&el.targetRows.innerHTML.includes('6.56'));
assert(el.verdict.innerHTML.includes('17.12')&&el.verdict.innerHTML.includes('24.07'));
assert(el.bars.innerHTML.includes('30.6%'));assert(el.timing.innerHTML.includes('11'));
let cases=0;
for(const track of ['orig','alt']){
 el.track.value=track;el.track.onchange();
 const data=track==='orig'?D.rows:D.adjusted,kinds=[...new Set(data.map(v=>v.k))];
 const vars=kinds.filter(u=>['wide','local','lean','widex','expert','leanx','trim'].includes(u));
 for(const r of data){
  const cost=r.work+r.detect+r.select+r.join+r.flag+r.enable;
  assert(Math.abs(cost-r.nJ)<1e-9);
  assert(r.avg<=r.installed+1e-10&&r.avg>=0);
  assert.equal(r.scores.length,20);
 }
 for(const pass of [12,16,18,20])for(let goal=78;goal<=89;goal++)for(const methodA of vars)for(const methodB of kinds){
  const rate=[.78125,10,100,1000,10000][cases%5],extra=[0,.1,1,5,10,50][cases%6];
  for(const [k,v] of Object.entries({pass,goal,methodA,methodB,rate,extra}))el[k].value=String(v);
  el.methodB.onchange();check('verdict','targetRows','expense','costs','idle','distribution','standby','diff','compare','timing');
  check('lowest','trackLabel','fixedLabel');
  if(el.bars.innerHTML)check('bars','legend');
  assert.equal(el.targetRows.innerHTML.match(/<tr /g).length,kinds.length);cases++;
 }
 for(const n of D.levels){
  el.n.value=el.fixedSize.value=String(n);
  for(const u of ['wide','local','lean','widex','expert','leanx'].filter(k=>vars.includes(k))){
   el.detailKind.value=u;el.detailKind.onchange();check('expense','standby','idle','distribution','costs');
   assert(el.expense.innerHTML.includes(track==='alt'&&vars.includes(u)?'0.01':'0.03'));cases++;
  }
  for(const i of (track==='alt'?D.altpairs:D.pairs).filter(v=>v.n===n).keys()){
   el.pair.value=String(i);el.pair.onchange();check('compare','diff');cases++;
  }
 }
}
let count=0;
for(const v of D.trace.views){
 el.track.value=v.track;el.track.onchange();el.traceKind.value=v.k;el.traceN.value=String(v.n);el.traceKind.onchange();
 el.action.value='-1';el.action.onchange();
 const C=v.counts.reduce((s,b)=>s+b,0);
 for(let j=0;j<D.trace.truth.length;j++){
  const a=v.d[j].reduce((t,b,i)=>t+(b>=D.trace.cut?v.counts[i]:0),0);
  el.index.value=String(j);el.index.oninput();check('channels','frames','state','scene');
  assert(el.scene.innerHTML.includes(a+' / '+C+'</strong>'));assert(el.scene.innerHTML.includes('窗口 '+(j+1)+' / 2947'));
  assert.equal(el.frames.innerHTML.match(/aria-pressed="true"/g).length,1);count++;
 }
 for(let z=0;z<6;z++){
  el.action.value=String(z);el.action.onchange();
  assert.equal(+el.index.max,D.trace.truth.filter(x=>x===z).length-1);
  el.forward.onclick();el.back.onclick();el.mixed.onclick();
  el.frames.onclick({target:{closest(){return {dataset:{place:'2'}}}}});
  check('frames','scene','state','channels');assert.equal(+el.index.value,2);cases++;
 }
}
console.log('V12 passed',cases,'UI states and',count,'test-window replays');

