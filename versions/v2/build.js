'use strict';
const fs=require('node:fs'),path=require('node:path');const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
const dest=process.argv[2]||'立方体线路实验室_v2.html';
const result=read('lab.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*CORE*/',()=>read('cube.js'))
 .replace('/*DATA*/',()=>JSON.stringify(JSON.parse(read('results/summary.json'))))
 .replace('/*UI*/',()=>['view.js','ui.js','control.js'].map(read).join('\n'));
fs.writeFileSync(dest,result);console.log('Built',dest,Buffer.byteLength(result),'bytes');

