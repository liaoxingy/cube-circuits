// Runs the built file in a Node VM with minimal DOM stubs. No browser or external packages.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||'立方体线路实验室_v5.html','utf8');
const elements=new Map(),blobs=[];
let tick;
for(const m of html.split('<script>')[0].matchAll(/<([a-z0-9]+)[^>]*?\bid="([^"]+)"[^>]*>/g)){
 const id=m[2],attr=k=>m[0].match(new RegExp(k+'="([^"]+)"'))?.[1];
 assert.ok(!elements.has(id),id);
 elements.set(id,{id,min:attr('min')||0,max:attr('max')||100,value:attr('value')||'',style:{setProperty(){}},classList:{toggle(){}},
 querySelectorAll(){return []},querySelector(){return {getBoundingClientRect:()=>({width:710,left:0})}},textContent:'',innerHTML:'',showModal(){},close(){}});
}
const get=id=>{assert.ok(elements.has(id),'missing '+id);return elements.get(id)};
const env=vm.createContext({window:{scrollTo(){}},document:{getElementById:get,body:{appendChild(){}},createElement:()=>({click(){},remove(){}})},console,
 setInterval(fn){tick=fn;return 42},clearInterval(){tick=null},setTimeout(fn){fn()},
 Blob:class{constructor(a){blobs.push(JSON.parse(a[0]))}},URL:{createObjectURL(){return 'local'},revokeObjectURL(){}}});
const run=s=>vm.runInContext(s,env);
function act(id,value,ev='click',extra={}){const el=get(id);if(ev!=='click')el.value=value;el['on'+ev]({target:{closest:()=>({dataset:{v:value,index:1}})},...extra})}
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))run(m[1]);
function check(id){const s=get(id).innerHTML||get(id).textContent;assert.ok(s&&!/NaN|undefined|Infinity/.test(s),id)}
function svg(id,key=id){check(key);const s=get(key).innerHTML;assert.ok(s.startsWith('<svg'));if(process.argv[3])fs.writeFileSync(process.argv[3]+'/'+id+'.svg',s)}
assert.equal(run('Lab.control.tab'),'mix');svg('wires5');svg('slice5');svg('series5');
act('download');assert.deepEqual(blobs.pop(),require('./results/frozen5.json'));
act('jump5',42);act('archive5');assert.deepEqual(blobs.pop(),require('./results/before43.json'));
act('epoch5',43,'input');assert.ok(get('message5').innerHTML.includes('恢复'));act('tones5',5);svg('wires5b','wires5');
act('theta5',-95,'input');act('turn5');act('my5',.6,'input');act('mx5',-.5,'input');
for(const how of ['free','center','degree','random','add','first','polar','route']){
 act('scheme5',how,'change');for(const id of ['wires5','tones5','compare5','detail5','numbers5','weights5','slice5','lookup5'])check(id)
}
for(const k of ['base','pair','outside','both','chain']){act('task5',k,'change');check('weights5')}
act('n5',32);act('rewire5');act('n5',128);act('new5');act('jump5',55);act('reset5');
act('more5');act('reportN5',128);for(const id of ['hidden5','table5','ablate5','save5','online5','scale5'])check(id);
act('nav','memory');
assert.equal(run('Lab.flow.epoch'),81);assert.ok(get('event').innerHTML.includes('0.398'));svg('timeline');svg('cube');check('parts');const value=get('parts').innerHTML;act('routing','raw');assert.equal(value,get('parts').innerHTML);act('angle',-76,'input');act('probe',2);act('px',.15,'input');act('angle0');check('cube');
act('download');assert.equal(blobs[0].epoch,81);
const N=require('./memory'),E=require('./experiments');
const z=blobs[0];for(const row of E.stream().rows.slice(81))N.update(z,row.X,row.y);
assert.deepEqual(z,require('./results/checkpoint.json'));
act('epoch',43,'input');assert.ok(get('event').innerHTML.includes('休眠'));act('epoch',10,'input');assert.ok(get('event').innerHTML.includes('开始学习'));
act('timeline',null,'click',{clientX:49});assert.equal(run('Lab.flow.epoch'),1);
act('branches',1);assert.equal(run('Lab.flow.focus'),1);
act('play');tick();act('play');assert.equal(run('Lab.flow.epoch'),2);
act('reference','dense','change');act('eventLinks',81);act('events',105);
act('forget',.3,'input');act('forget',.3,'change');act('flowTask','off','change');act('flowMap','random','change');act('nextStream');
for(const id of ['timeline','readings','methods','event','events','stats','branches','cellDetail'])check(id);
act('reset');act('nav','spectra');svg('spectrum');svg('signals');
assert.ok(get('single').innerHTML.includes('0.787967'));act('download');assert.deepEqual(blobs[1],require('./results/frozen.json'));
for(const [idx,key] of ['off','fast','noisy','chirp'].entries()){
 act('task',key,'change');act('sizes',[16,32,64,128][idx]);act('cx',-.5,'input');act('cy',.56,'input');
 act('map',['random','polar','radius','polar'][idx],'change');act('sigma',.7,'input');act('sigma',.7,'change');act('nextData');
 for(const id of ['spectrum','specMetrics','specStrip','single','found','freqTable','assignments','signals'])check(id)
}
act('defaultSpec');act('toResults');for(const n of [16,32,64,128]){act('benchN',n);for(const id of ['blind','staticResults','mapResults','dynamicResults','isolate'])check(id)}
act('download');assert.equal(blobs[2].blind.low,32);act('help');act('close');act('nav','memory');assert.equal(run('Lab.flow.epoch'),81);
console.log('PASS | V5 single file, 4 tabs, 8 wiring options, 2 replays and checkpoints, V4 regressions, plots and tables');

