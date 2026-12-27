// Node.js only. Check each bilingual view against the numbers shipped with the lab.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const read = f=>fs.readFileSync(path.join(root,f),'utf8');
const el = {};
for (const [,id] of read('index.html').matchAll(/\bid="([^"]+)"/g)) {
  el[id]={value:id==='rate'?'10':'',replaceChildren(...opts){this.options=opts},
    addEventListener(kind,fn){this[kind]=fn}};
}
const context = {window:{},document:{documentElement:{},getElementById:id=>el[id]},
  URLSearchParams,location:{search:'?lang=en'},Option:function(text,value){this.value=value}};
vm.createContext(context);
for(const name of ['assets/results.js','assets/lab.js']) vm.runInContext(read(name),context);
const data=context.window.cubeData;
let checked=0;
for(const language of ['en','zh-CN']){
  assert.equal(language,context.document.documentElement.lang);
  const links=Array.from(el.labs.innerHTML.matchAll(/href="([^"]+)"/g),m=>m[1]);
  assert.equal(links.length,14);
  for(const link of links) assert.ok(fs.existsSync(path.join(root,link)),link);
  for(const {value:k} of el.ref.options){
    for(const group of ['target','fixed']){
      for(const hz of ['0.78125','1','10','100','1000']){
        el.ref.value=k; el.rate.value=hz; el.group.value=group; el.ref.change();
        for(const id of ['stats','legend','plot']) assert.doesNotMatch(el[id].innerHTML,/undefined|NaN|Infinity/);
        const ref=data.records.find(r=>r.k===k&&(group==='target'?r.target:r.n===768));
        for(const v of [ref.ba.toFixed(2),ref.ms.toFixed(2),ref.power[hz].toFixed(3)]) {
          assert.ok(el.stats.innerHTML.includes(v),k+': '+v);
        }
        assert.equal(el.plot.innerHTML.match(/<circle /g).length,18);
        checked++;
      }
    }
  }
  el.language.click();
}
assert.equal(checked,180);
console.log(checked,'bilingual comparisons and 14 lab links checked');

