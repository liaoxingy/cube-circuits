'use strict';
const G=require('./routes'),V=require('./cases'),E=require('./experiments');
const keys=['pair','chain','both','outside','smooth','hinge'];
function sample(key='both',trial=0){
 const seed=650301+trial,network=140201+trial;
 const q=V.signals(seed),r=G.rng(seed^0x3ced),phi=2*r()-1;
 const f=key==='smooth'?([x,y])=>.68*Math.cos(2.1*x-1.3*y+phi)+.5*Math.sin(.95*x+2.85*y-phi):key==='hinge'?([x,y])=>Math.abs(x+.65*y-.3*phi)-.6*Math.max(0,.4*x-y-.25)+.2*x-.3:x=>q.target(key,x);
 function draw(n,s,noise){
  const rand=G.rng(s),X=G.array(n,()=>[2*rand()-1,2*rand()-1]);
  return {X,y:X.map(x=>f(x)+noise*E.gaussian(rand))}
 }
 return {key,trial,seed,network,train:draw(64,seed^0x81052,.03),validation:draw(32,seed^0x57401,.03),test:draw(1024,seed^0x45871,0),f}
}
module.exports={keys,sample};
