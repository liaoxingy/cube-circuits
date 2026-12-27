'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(process.argv[2],'utf8');
const elements={},buttons=['fresh','same'].map(key=>({dataset:{key},addEventListener(k,f){this[k]=f},setAttribute(k,x){this[k]=x}}));
for(const [,id] of html.matchAll(/\bid="(\w+)"/g)){
 assert(!elements[id]);elements[id]={innerHTML:'',textContent:'',addEventListener(k,f){this[k]=f}}
}
for(const [k,v] of Object.entries({focus:'mini3',tim:'stream',hz:'10',cpu:'1',refW:'1'}))elements[k].value=v;
const document={getElementById(id){assert(elements[id],id);return elements[id]},querySelectorAll(){return buttons}};
const state={document},run=src=>vm.runInNewContext(src,state);
run([...html.matchAll(/<script>([\s\S]+?)<\/script>/g)].map(m=>m[1]).join('\n'));
const db=run('db');
assert(db.trace.length==180&&db.ordered.length==12&&db.curve.length==90);
let checked=0;
for(const b of buttons){
 b.click();
 for(const k of ['mini3','mini2','h3'])for(const base of db.main)for(const hz of ['0.78125','1','10','100','1000'])for(const t of ['once','stream']){
    elements.focus.value=k;elements.base.value=base;elements.hz.value=hz;elements.tim.value=t;elements.tim.input();
    assert(elements.table.innerHTML.includes('V15'));assert(elements.scenario.textContent.includes('mJ'));
    for(const id of ['table','delta','scenario','ablation','events','plot','order','replication','limits','bars'])
       assert(!/NaN|undefined|Infinity/.test(elements[id].innerHTML+elements[id].textContent),id);
    checked++;
 }
}
for(const v of db.trace){
 elements.seed.value=v.seed;elements.stage.value=v.n;elements.stage.change();
 assert((elements.trace.innerHTML.match(/class="slot /g)||[]).length===70);
 assert((elements.trace.innerHTML.match(/class="slot new/g)||[]).length===v.idx.length-40);
}
console.log(checked,'combinations, 180 local traces verified')
