// 离线集成测试：在 Node 的 DOM 替身上执行成品的三段脚本，不依赖系统浏览器。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(process.argv[2]||'立方体线路实验室_v2.html','utf8');
const elements=new Map(), frames=[];
let strokes=0;
const draw=new Proxy({},{get:(target,k)=>(...args)=>{if(k==='stroke')strokes++;for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a))}});
function scan(s){
 for(const m of s.matchAll(/<([a-z0-9]+)[^>]*?\bid="([^"]+)"[^>]*>/g)){
  const id=m[2],attrs=Object.fromEntries([...m[0].matchAll(/([a-z]+)="([^"]*)"/g)].map(a=>[a[1],a[2]]));
  const elem={style:{setProperty(){}},parentElement:{},classList:{toggle(){}},getContext:()=>draw,clientWidth:730,clientHeight:450,
   addEventListener(k,f){this['on'+k]=f},querySelectorAll(){return []},insertAdjacentHTML(){},value:'',min:'',max:'',step:'',...attrs,
   set innerHTML(v){this.markup=v;if(id==='inputs')scan(v)},get innerHTML(){return this.markup||''}};
  elements.set(id,elem);
 }
}
scan(src);const el=k=>{assert.ok(elements.has(k),'no element '+k);return elements.get(k)};
el('source').value='one';el('terminalView').value='summary';el('kernel').value='power';el('direction').value='0';
const sandbox=vm.createContext({console,window:{scrollTo(){},devicePixelRatio:1},document:{getElementById:el,querySelectorAll:()=>[...elements.values()].filter(i=>i.type==='range'),querySelector:()=>({})},requestAnimationFrame:f=>frames.push(f),ResizeObserver:class{observe(){}}});
const run=s=>vm.runInContext(s,sandbox);const flush=()=>{while(frames.length)frames.shift()()};
const event=(id,v,type='click')=>{const node=el(id);if(type!=='click')node.value=String(v);node['on'+type]({target:{closest:()=>({dataset:{v}})}});flush()};
for(const m of src.matchAll(/<script>([\s\S]*?)<\/script>/g))run(m[1]);
flush();assert.ok(strokes>100);assert.ok(el('result').innerHTML.includes('-0.4000'));
assert.ok(Math.abs(run('current.y')+.4)<1e-10);
event('alpha',.5,'input');assert.ok(Math.abs(run('current.y')+.2)<1e-10);
event('alpha',0,'input');assert.ok(Math.abs(run('current.y'))<1e-10);
event('restore');event('dataMode','unit','change');assert.ok(run('current.train===0&&current.test>.2'));
event('dataMode','mix','change');event('rule','two','change');event('source','two','change');assert.ok(run('current.test<1e-9'));
event('mode','loop');event('beta',1,'input');assert.equal(run('current.limit'),null);
event('beta',.2,'input');assert.ok(Number.isFinite(run('current.limit')));
event('mode','learn');event('rule','signed','change');assert.ok(run('current.test<1e-9'));
event('nav','design');event('wall','turn');event('wall','down');event('kernel','exp','change');event('param',.6,'input');event('wind',.3,'input');event('oneLine');assert.equal(run('t.cfg.kernel'),'exp');
event('terminalView','each','input');assert.equal((el('terminals').innerHTML.match(/<tr>/g)||[]).length,37);
event('defaults');event('nav','compare');assert.equal(run('current.results.length'),12);assert.ok(!el('compTable').innerHTML.includes('NaN'));
event('compRule','two','change');event('changeData');event('compData','rows','change');event('nav','feedback');event('restore');event('mode','gate');event('view','all');
el('cube').clientWidth=337;el('cube').clientHeight=345;
event('roll');event('zero');event('example');event('x1',-1,'input');assert.ok(Math.abs(run('current.y')+.8)<1e-10);
console.log('PASS | offline document, tested 3 panels, feedback sliders, boundary, rewiring, 36 outputs, 12 controls, '+strokes+' stroke calls');

