'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2],'utf8'),el={};
for(const m of html.matchAll(/id="([^"]+)"/g)){assert(!el[m[1]]);el[m[1]]={value:'',innerHTML:''}}
const scripts=Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),m=>m[1]);
assert.equal(scripts.length,2);el.evidence.textContent=scripts[0];
const opts={};
for(const m of html.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)){
 const v=Array.from(m[2].matchAll(/<option([^>]*)>([^<]*)<\/option>/g),z=>[z[1].includes('selected'),z[1].match(/value="([^"]+)"/)?.[1]||z[2]]);
 if(!v.length)continue;
 el[m[1]].value=(v.find(z=>z[0])||v[0])[1];opts[m[1]]=v.map(z=>z[1]);
}
const ctx=vm.createContext({document:{getElementById(id){assert(el[id],id);return el[id]}}});
vm.runInContext(scripts[1],ctx);
const db=JSON.parse(scripts[0]);
let checks=0;
for(const [k,v] of Object.entries(db.demo.check)){
 const z=vm.runInContext('demo.cases.map(c=>runCase(demo.models["'+k+'"],c.x))',ctx);
 const mu=t=>z.reduce((s,p)=>s+p[t],0)/z.length;
 assert(Math.abs(v.products-mu('mult'))<1e-7&&Math.abs(v.links-mu('links'))<1e-7,k);
 for(let i=0;i<z.length;i++){
   assert.equal(z[i].label,v.y[i],k+' '+i);
   checks++;
 }
}
assert(el.weightsTable.innerHTML.includes('1.710'));assert(el.ctrlTable.innerHTML.includes('85.15%'));assert(el.moreTable.innerHTML.includes('88.26%'));
let n=0;
function exercise(keys,ids){
 const list=keys.split(' '),k=list[0];
 for(const v of opts[k]){
  el[k].value=v;el[k].onchange();
  if(list.length>1)exercise(list.slice(1).join(' '),ids);
  else{
    for(const id of ids.split(' ')){
      const h=el[id].innerHTML;
      assert(h.length>20&&!/NaN|undefined|Infinity|\[object/.test(h),id);
    }
    n++;
  }
 }
}
exercise('variant liveWeight gate','traceTable signal result');
exercise('family strength reliability','weightsTable weightNote');
exercise('task n scheme','realTable realNote');
exercise('sg sn sw','scanTable scanNote');
exercise('set threshold','moreTable moreNote');
console.log(checks,'matches with Python,',n,'UI combinations checked');
