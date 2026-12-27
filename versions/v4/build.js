const fs=require('node:fs'),path=require('node:path'),file=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
const p={CSS:file('theme.css')+'\n'+file('add.css'),GRID:file('routes.js'),LEARN:file('learn.js'),SPECTRAL:file('spectral.js'),NODES:file('memory.js'),TESTS:file('experiments.js'),SUMMARY:JSON.stringify({...JSON.parse(file('results/summary.json')),isolation:JSON.parse(file('results/isolate.json'))}),UI:file('charts.js')+'\n'+file('app.js')};
const html=file('page.html').replace(/\/\*([A-Z]+)\*\//g,(v,k)=>p[k]||v);
const dst=process.argv[2]||'立方体线路实验室_v4.html';fs.writeFileSync(dst,html);console.log('Built',dst,Buffer.byteLength(html),'bytes');
