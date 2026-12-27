'use strict';
const D=require('./base/data'),S=require('./base/score'),fs=require('fs');
const data=JSON.parse(fs.readFileSync(process.argv[2]||'source/reference.json','utf8'));
const out=data.map(z=>{
 const d=D.sample(z.key,z.trial);
 const opts=S.list(z,S.presets[2],2);
 const f=S.best(opts,'cube');
 return {key:z.key,trial:z.trial,train:d.train,validation:d.validation,test:d.test,frequencyError:f.test}
});
fs.writeFileSync('data/toy.json',JSON.stringify(out));
