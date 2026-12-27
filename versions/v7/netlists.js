'use strict';
const fs=require('node:fs'),X=require('./fixed'),G=require('./gates'),S=require('./compare'),P=require('./ppa'),Y=require('./switch'),E=require('./events'),A=require('node:assert/strict');
const input=(i)=>i<2?"1'b"+i:'w['+i+']';
function exportNet(r,net,pipe){
 const {nodes,out,nwt}=net;
 const lines=['// SKY130 HD, structural gate netlist. Positive-edge strobes. Words are signed with 12 fractional bits.',
  'module infer(input launch, input capture, input mid, input load, input [35:0] xy, input ['+(Math.max(nwt,1)-1)+':0] param_bits, output [17:0] y);',
  'wire ['+(nodes.length-1)+':2] w;'];
 const param=Array(Math.max(nwt,1)).fill(0);
 for(let i=2;i<nodes.length;i++){
  const n=nodes[i],{t,a,b,c}=n;if(t===5)continue;
  const I=input(i),u=input(a),v=input(b),m=input(c);
  const row='sky130_fd_sc_hd__'+P.cellsByType[t]+' g'+i+' (';
  let pin='';
  if(t===3)pin='.A('+u+'),.B('+v+'),.Y('+I+')';
  else if(t===4)pin='.A('+u+'),.B('+v+'),.CIN('+m+'),.SUM('+I+'),.COUT('+input(i+1)+')';
  else if(t===2||t===9||t===10)pin='.A('+u+'),.Y('+I+')';
  else{
   const clk=t===6?'launch':t===7?'load':t===11?'mid':'capture';
   const D=t===6?'xy['+a+']':t===7?'param_bits['+a+']':u;
   if(t===7)param[a]=b;
   pin='.D('+D+'),.CLK('+clk+'),.Q('+I+')'
  }
  lines.push(row+pin+');')
 }
 out.forEach((i,j)=>lines.push('assign y['+j+']='+input(i)+';'));lines.push('endmodule');
 const vectors=Y.stimuli(r.trial,32),mask=2*X.H-1,hex=v=>"18'h"+(v&mask).toString(16);
 const bench=['\x60timescale 1ns/1ps','module tb;','reg launch=0,capture=0,mid=0,load=0; reg [35:0] xy; wire [17:0] y;',
  'wire ['+(param.length-1)+':0] p='+param.length+"'b"+param.slice().reverse().join('')+';',
  'infer dut(launch,capture,mid,load,xy,p,y);','initial begin','#5 load=1; #1 load=0; #4;'];
 const c=X.circuit(r);
 for(const [i,[a,b]] of vectors.entries()){
  bench.push('xy={'+hex(b)+','+hex(a)+'}; #5 launch=1; #1 launch=0;');
  if(pipe)bench.push('#'+(r.startWait-1)+' mid=1; #1 mid=0;');
  bench.push('#'+((r.endWait||r.wait)-1)+' capture=1; #1 capture=0; #5;');
  bench.push('if (y !== '+hex(X.evalInt(c,a,b))+') $fatal(1,"vector '+i+'"); #'+(1000-r.wait-11)+';')
 }
 bench.push('$display("PASS 32 vectors"); $finish; end','endmodule');
 return {rtl:lines.join('\n')+'\n',tb:bench.join('\n')+'\n'}
}
const models=`// Logic-only stand-ins. Omit this file when using the foundry simulation models.
module sky130_fd_sc_hd__nand2_1(input A, input B, output Y); assign Y=~(A&B); endmodule
module sky130_fd_sc_hd__inv_1(input A, output Y); assign Y=~A; endmodule
module sky130_fd_sc_hd__inv_4(input A, output Y); assign Y=~A; endmodule
module sky130_fd_sc_hd__fa_1(input A,input B,input CIN,output SUM,output COUT);
 assign SUM=A^B^CIN; assign COUT=(A&B)|(A&CIN)|(B&CIN);
endmodule
module sky130_fd_sc_hd__dfxtp_1(input D,input CLK,output reg Q); always @(posedge CLK) Q<=D; endmodule
`;
function write(r,pipe){
 const hw=X.grid(r),net=G.graph().make(hw,r.mode==='reload',pipe);
 const x=Y.stimuli(r.trial),stable=Y.switches(net,x,hw.c),del=new Int32Array(net.nodes.length);
 const test=P.costs(net,stable,P.base,true,del);
 const wave=E.inertial(net,del,x.slice(0,33),stable.ys);
 const actual=P.costs(net,wave,P.base,true);
 for(const k of ['area','power','latency','crit','wireE','dff','fa','drive'])A.ok(Math.abs(actual[k]-r[k])<1e-7,k);
 const more=E.inertial(net,del,x,stable.ys);
 const longer=P.costs(net,more);
 const dir='examples/'+r.key+'_'+r.trial+'_'+r.mode+'_'+r.kind+(pipe?'_stage':'');
 fs.mkdirSync(dir,{recursive:true});
 const {rtl,tb}=exportNet(r,net,pipe);
 A.equal(rtl.split('\n').filter(s=>s.startsWith('sky130')).length,r.dff+r.inv+r.drive+r.fa+r.nand);
 fs.writeFileSync(dir+'/infer.v',rtl);fs.writeFileSync(dir+'/tb.v',tb);
 fs.writeFileSync(dir+'/details.json',JSON.stringify({record:r,power255:longer.power,source:hw.c,layout:hw.layout},null,1));
 console.log(dir,r.name,r.power.toFixed(1),longer.power.toFixed(1))
}
if(require.main===module){
 fs.mkdirSync('examples',{recursive:true});fs.writeFileSync('examples/cells.v',models);
 for(const pipe of [false,true]){
  const data=require('./results/ppa'+(pipe?'-stage':'')+'.json');
  const group=(task,trial,mode,kind)=>S.select(data,{task,mode}).rows.find(q=>q.kind===kind).good.find(q=>q.trial===trial);
  for(const kind of ['cube','naive','fourier','direct'])write(group('both',0,'fixed',kind),pipe);
  if(!pipe){
   for(const kind of S.models.slice(0,6))write(group('hinge',1,'fixed',kind),pipe);
   write(group('both',0,'reload','cube'),pipe)
  }
 }
}
module.exports={exportNet};
