const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const includes={STYLE:read('theme.css'),GRID:read('routes.js'),FIT:read('learn.js'),REDUCE:read('reduce.js'),SUMMARY:JSON.stringify(JSON.parse(read('results/summary.json'))),VIEW:['draw.js','space.js','app.js'].map(read).join('\n')};
const s=read('page.html').replace(/\/\*([A-Z]+)\*\//g,(v,k)=>includes[k]||v);
const out=process.argv[2]||'立方体线路实验室_v3.html';fs.writeFileSync(out,s);
console.log('Built',out,Buffer.byteLength(s),'bytes');

