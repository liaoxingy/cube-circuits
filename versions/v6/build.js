'use strict';
const fs=require('node:fs'),path=require('node:path'),read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const dir=process.argv[3]||'results',input=f=>JSON.parse(fs.readFileSync(path.resolve(__dirname,dir,f),'utf8'));
const R=require('./wiring'),data=input('raw.json');
if(data.length!==192)throw Error('This page requires all six tasks and 32 trials.');
let idx=-1,bank;
const frames=data.map(d=>{
 if(idx!==d.trial){idx=d.trial;bank=input('models-'+idx+'.json')}
 const models=bank[d.key],rows=d.rows.map(r=>{
  const m=models[r.name],encoded=m.ids?[m.W,m.w,m.ids,m.impl||null]:[m.bias,m.hidden.map(h=>[...h.w,h.b,h.v,h.axis??-1])];
  return [r.kind,r.name,r.val,r.test,r.mul,r.add,r.words,r.trig,r.relu,r.plans.map(p=>p?[p.wire,p.unique,p.cap,p.attempt,p.peak,p.added]:null),encoded]
 });
 return [d.key,d.trial,d.network,rows]
});
const pieces={STYLE:read('screen.css'),DATA:'const Benchmarks='+JSON.stringify(frames)+';',CORE:'const Wiring={pairs:'+JSON.stringify(R.pairs)+'};\n'+['routes.js','circuit.js','fabric.js','score.js','figures.js'].map(read).join('\n'),APP:read('app.js')};
pieces.CORE=pieces.CORE.replace('const Wiring=', 'globalThis.Wiring=');
pieces.APP+='\n'+read('detail.js');
const html=read('page.html').replace(/\/\*([A-Z]+)\*\//g,(v,k)=>pieces[k]||v);
if(/\/\*[A-Z]+\*\//.test(html))throw Error('unresolved placeholder');
const dst=process.argv[2]||'立方体线路实验室_v6.html';fs.writeFileSync(dst,html);console.log(dst,Buffer.byteLength(html),'bytes')

