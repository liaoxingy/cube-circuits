'use strict';
const fs=require('node:fs'),vm=require('node:vm'),A=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||'立方体硬件实验室_v7.html','utf8'),els=new Map();
const files=[];
function scan(s){
 for(const m of s.matchAll(/\bid="([a-zA-Z]+)"/g)){
  const key=m[1],e={value:'',s:'',set innerHTML(v){this.s=String(v);if(key==='controls')scan(this.s)},get innerHTML(){return this.s}};
  els.set(key,e)
 }
}
scan(html.split('<script>')[0]);
const get=k=>{A.ok(els.has(k),'Missing id '+k);return els.get(k)};
const env=vm.createContext({document:{getElementById:get,body:{appendChild(){}},createElement(){return {click(){},remove(){}}}},URL:{createObjectURL(){return 'x'},revokeObjectURL(){}},Blob:class{constructor(q){files.push(q[0])}},setTimeout(fn){fn()}});
const run=s=>vm.runInContext(s,env);
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))run(m[1]);
function set(k,v){const e=get(k);e.value=String(v);e.onchange();check()}
function check(){
 for(const k of ['cards','savings','absolute','pipe','effect','match','wires','cover','strict','bit','caption','counts','policy']){
  const s=get(k).s;A.ok(s&&!/NaN|undefined|Infinity/.test(s),k+' '+s.slice(0,50))
 }
}
check();A.equal(run('Lab.result.rows[0].hits'),158);A.ok(get('cards').s.includes('25.6%'));
get('save').onclick();A.ok(files.pop().split('\n').length>600);
set('opp','fourier');A.ok(get('cards').s.includes('213.6%'));
set('base','auto');A.ok(get('match').s.includes('154'));
set('stage',2);set('act',4);set('goal','.05');set('task','mixed');A.ok(get('match').s.includes('63'));
set('priority','power');set('mode','reload');set('common',true);A.ok(get('save').disabled);
set('priority','latency');set('pitch',75);set('pitch',300);set('act',6);
set('common',false);for(const k of ['pair','chain','both','smooth','hinge','outside'])set('task',k);
A.ok(get('save').disabled);get('reset').onclick();check();
A.equal(run('Lab.result.rows[0].hits'),158);console.log('PASS | interactive report, defaults, paired rows, empty subsets, selectors, CSV and restore');
