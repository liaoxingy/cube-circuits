const fs=require('node:fs'),path=require('node:path'),file=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
const p={CSS:file('theme.css')+'\n'+file('add.css'),GRID:file('routes.js'),LEARN:file('learn.js'),SPECTRAL:file('spectral.js'),NODES:file('memory.js'),TESTS:file('experiments.js'),SUMMARY:JSON.stringify({...JSON.parse(file('results/summary.json')),isolation:JSON.parse(file('results/isolate.json'))}),UI:file('charts.js')+'\n'+file('app.js')};
const report=JSON.parse(p.SUMMARY);report.mix=JSON.parse(file('results/report5.json'));report.spatial=JSON.parse(file('results/spatial.json'));
Object.assign(p,{MIX:file('mix.html'),TABLES:file('mixReport.html'),CSS:p.CSS+'\n'+file('mix.css'),WIRING:file('wiring.js'),MIXER:file('mixer.js'),CASES:file('cases.js'),SUMMARY:JSON.stringify(report),
 UI:p.UI.replace('/*MIXPLOTS*/',()=>file('mixPlots.js')).replace('/*MIXAPP*/',()=>file('mixApp.js'))});
const html=file('page.html').replace('<small>4.0</small>','<small>5.0</small>').replace(/\/\*([A-Z]+)\*\//g,(v,k)=>p[k]||v);
if(/\/\*[A-Z]+\*\//.test(html))throw Error('unresolved build tag');
const dst=process.argv[2]||'立方体线路实验室_v5.html';fs.writeFileSync(dst,html);console.log('Built',dst,Buffer.byteLength(html),'bytes');
