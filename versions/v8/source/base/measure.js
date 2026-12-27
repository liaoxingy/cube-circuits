'use strict';
const D=require('./data'),T=require('./training'),F=require('./fabric'),C=require('./circuit');
const caps=[1,2,4],tries=3;
function wireCache(fabric){
 const memo=new Map();
 return c=>{
  const id=F.signature(c);
  if(memo.has(id))return memo.get(id);
  let best=null;
  const plans=caps.map(k=>{
   const p=F.compile(fabric,c,k,tries);
   if(p&&(!best||p.wire<best.wire||p.wire===best.wire&&p.unique<best.unique))best=p;
   if(!best)return null;
   const {wire,unique,peak,added,cap,attempt}=best;
   return {wire,unique,peak,added,cap,attempt}
  });
  memo.set(id,plans);return plans
 }
}
function generate(d,router){
 const models=T.fitAll(d.train,d.validation,d.seed);
 const results=models.map(({model:candidate,name,c,val,train})=>{
  const plans=router(c);
  const test=T.rmse(c,d.test);
  const {kind}=candidate;
  const {mul,add,words,trig,relu,params,regs,sites,ops}=c.counts;
  if(![train,val,test].every(Number.isFinite))throw Error('nonfinite prediction');
  return {kind,name,train,val,test,mul,add,ops,words,trig,relu,params,regs,sites,plans}
 });
 return {models,results}
}
module.exports={wireCache,generate,caps,tries};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),out=process.argv[2]||'results',trials=+(process.argv[3]||32);
 fs.mkdirSync(out,{recursive:true});
 let data=[],n=0;
 const csv=fs.createWriteStream(path.join(out,'all.csv'));
 csv.write('task,trial,seed,network,method,model,train,validation,test,mul,add,trig,relu,words,params,regs,sites,cap,routable,wire,unique,extraHorizontal,peak,solverCap,attempt\n');
 for(let j=0;j<trials;j++){
  const net=F.fabric(D.sample('pair',j).network),router=wireCache(net);
  const saved={};
  for(const key of D.keys){
   const d=D.sample(key,j),{models,results}=generate(d,router);
   saved[key]=Object.fromEntries(models.map(v=>[v.name,v.model]));
   data.push({key,trial:j,network:d.network,seed:d.seed,rows:results});
   for(const row of results){
    const r=row;
    for(const [i,p] of r.plans.entries()){
     csv.write([key,j,d.seed,d.network,r.kind,r.name,r.train,r.val,r.test,r.mul,r.add,r.trig,r.relu,r.words,r.params,r.regs,r.sites,caps[i],Number(!!p),p?.wire,p?.unique,p?.added,p?.peak,p?.cap,p?.attempt].join(',')+'\n');n++
    }
   }
  }
  fs.writeFileSync(path.join(out,'models-'+j+'.json'),JSON.stringify(saved));
  if(j%3===0)console.log('trial',j,'records',n);
 }
 csv.end();fs.writeFileSync(path.join(out,'raw.json'),JSON.stringify(data));
 console.log('Completed',data.length,'paired tasks,',n,'resource rows.')
}
