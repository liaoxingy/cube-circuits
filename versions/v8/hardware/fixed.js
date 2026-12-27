'use strict';
const W=18,P=10,U=1<<P,H=1<<(W-1),K=10,M=1<<K;
const q=x=>Math.floor(x*U+.5),wrap=x=>(x+H&2*H-1)-H;
module.exports={W,P,U,H,K,M,q,wrap,sin:[]};
