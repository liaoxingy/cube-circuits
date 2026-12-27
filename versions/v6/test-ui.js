// Offline DOM and event smoke test for the actual built artifact
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),A=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||'立方体线路实验室_v6.html','utf8');
const els=new Map(),files=[];
function parse(s){
 for(const m of s.matchAll(/<([a-z0-9]+)[^>]*?\bid="([^"]+)"[^>]*>/g)){
  const id=m[2];
  const el={id,hidden:/ hidden/.test(m[0]),value:m[0].match(/value="([^"]+)"/)?.[1]||'',querySelectorAll(){return []},textContent:'',s:'',
    get innerHTML(){return this.s},set innerHTML(v){this.s=v;if(id==='budgets')parse(v)}};
  A.ok(!els.has(id),id);els.set(id,el)
 }
}
parse(html.split('<script>')[0]);
const get=id=>{A.ok(els.has(id),'No id '+id);return els.get(id)};
const env=vm.createContext({document:{getElementById:get,createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}},window:{scrollTo(){}},console,
 Blob:class{constructor(a){files.push(a[0])}},setTimeout(fn){fn()},URL:{createObjectURL(){return 'x'},revokeObjectURL(){}}});
const run=s=>vm.runInContext(s,env);
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))run(m[1]);
function act(id,value,ev='click'){
 const el=get(id);if(ev!=='click')el.value=value;
 el['on'+ev]({target:{closest:()=>({dataset:{k:value}})}})
}
function check(id){const s=get(id).innerHTML||get(id).textContent;A.ok(s&&!/NaN|Infinity|undefined/.test(s),id)}
function svg(id,name=id){check(id);if(process.argv[3])fs.writeFileSync(process.argv[3]+'/'+name+'.svg',get(id).innerHTML)}
for(const id of ['budgetTable','barChart','gauges','channelTable','rejectTable','allTable'])check(id);
svg('barChart');act('scale','log');svg('barChart','barLog');act('export');A.ok(files.pop().includes('maxWire'));
A.ok(get('channelPaired').textContent.includes('83'));A.ok(get('channelTable').innerHTML.includes('83/96'));
A.equal(run('Lab.data.length'),192);A.equal(run('Lab.state.budget.rows[0].picked'),96);
act('costLink');check('exactCards');check('exactTable');check('exactNote');check('goalTable');check('hitTable');
check('actTable');for(const n of [95,64,63])A.ok(get('actTable').innerHTML.includes(n+'/96'));
check('autoTable');A.ok(get('autoTable').innerHTML.includes('33.9%'));act('autoMap');A.equal(run('Lab.state.b.act'),4);
A.equal(run('Lab.state.network.r.kind'),'cube');act('inspectTask','pair','change');A.equal(run('Lab.state.network.r.kind'),'direct');act('reset');act('menu','goal');
A.ok(get('exactCards').innerHTML.includes('16.3%'));act('costSlider',32,'input');check('costLine');
for(const obj of ['ops','mul','wire']){act('objective',obj,'change');act('target',.1,'change');check('goalTable')}
act('menu','map');svg('network');act('wireMode','node');svg('network','nodeView');act('x',.76,'input');act('y',-.5,'input');act('az',-115,'input');act('straight');check('nodeTable');check('prediction');act('saveModel');
const {layout,circuit,seed,model}=JSON.parse(files.pop()),V=require('./verify'),F=require('./fabric').fabric(seed);
V.audit(F,circuit,layout);V.near(V.propagate(F,circuit,layout,[.76,-.5]),V.reference(model,[.76,-.5]));
for(const method of ['mlp','naive','fourier','random','cube','direct']){
 act('method',method,'change');act('trial',14,'change');check('prediction');check('network');act('inspectTask','smooth','change');check('nodeTable')
}
act('menu','budget');act('preset',0);act('limit',1);act('custom');act('b_wire',1,'change');check('barChart');act('menu','goal');check('goalTable');act('menu','map');A.ok(get('saveModel').disabled);act('reset');check('prediction');act('menu','budget');
for(const k of ['pair','chain','both','outside','smooth','hinge','all']){
 act('task',k,'change');check('allTable');act('menu','goal');check('exactCards');act('menu','budget')
}
act('limit',4);act('budgetTable','random');check('mapInfo');act('export');A.ok(files.pop().includes('z2'));act('menu','rules');A.ok(get('controls').hidden);
console.log('PASS | offline scripts, all tasks, controls, resource tables, empty cases, SVG, netlist export and numerical prediction');

