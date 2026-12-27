// 读取拼装后的离线 HTML，用内存中的 DOM 和 canvas 测试替身检查控件、模型和绘图调用。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||'立方体线路实验室_v3.html','utf8');
const elements=new Map(),frames=[];
let strokes=0;
const context=new Proxy({},{get:(t,k)=>(...args)=>{if(k==='stroke')strokes++;for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a))}});
function parse(s){for(const m of s.matchAll(/<([a-z0-9]+)[^>]*?\bid="([^"]+)"[^>]*>/g)){
 const id=m[2];elements.set(id,{style:{setProperty(){}},classList:{toggle(){}},getContext:()=>context,clientWidth:715,clientHeight:405,
  addEventListener(k,f){this['on'+k]=f},querySelectorAll(){return []},value:'',textContent:'',
  get innerHTML(){return this.s||''},set innerHTML(v){this.s=v;if(id==='inputs')parse(v)}});
}}
parse(html);
const get=id=>{assert.ok(elements.has(id),'missing '+id);return elements.get(id)};
const env=vm.createContext({window:{scrollTo(){},devicePixelRatio:1,addEventListener(){}},document:{getElementById:get},console,
 requestAnimationFrame:f=>frames.push(f),ResizeObserver:class {observe(){}}});
const run=s=>vm.runInContext(s,env);
function flush(){while(frames.length)frames.shift()()}
function act(id,value,ev='click'){const el=get(id);if(ev!=='click')el.value=value;el['on'+ev]({target:{closest:()=>({dataset:{v:value}})}});flush()}
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))run(m[1]);
flush();
function svg(id){const s=get(id).innerHTML;assert.ok(s.startsWith('<svg')&&!/NaN|undefined|Infinity/.test(s),id);if(process.argv[3])fs.writeFileSync(process.argv[3]+'/'+id+'.svg',s)}
assert.equal(run('state.model.degree'),7);assert.equal(run('state.packed.after'),36);
assert.ok(get('point').innerHTML.includes('1.355874'));svg('plot');svg('field');
act('nav','route');assert.ok(strokes>100);svg('tree');svg('history');act('routeMode','after');act('wMode','star');
for(const n of [9,21,15]){act('side',n);assert.equal(run('state.t.L'),n);assert.equal(run('state.saved.stats.verified'),true)}
act('seed',103,'change');act('newNet');act('resetRoute');act('nav','bench');assert.ok(get('benchTable').innerHTML.includes('0.00125'));
act('nav','fit');get('plot').clientWidth=372;
for(const task of ['orbit','wave','peak','three','fast','decay','coupled']){
 act('task',task,'change');act('r0',-.77,'input');act('r1',.05,'input');act('r2',.42,'input');
 for(const id of ['plot','field','metrics','point','baseline'])assert.ok(!/NaN|undefined|Infinity/.test(get(id).innerHTML));
}
act('sizes',32);act('sampling','random','change');act('degree','4','change');act('newData');
assert.equal(run('state.ds.n'),32);assert.equal(run('state.model.degree'),4);
act('reset');assert.ok(get('point').innerHTML.includes('1.355874'));
console.log('PASS | packaged scripts and offline control flows, all tasks, 3 sizes, '+strokes+' canvas strokes');

