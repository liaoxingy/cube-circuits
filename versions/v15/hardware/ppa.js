'use strict';
const lib=require('./sky130.json'),{labels,arity}=require('./gates');
const cells=lib.cells,outputs=lib.outputs,v2=lib.voltage**2,ck=.122474,ff=cells.dfxtp_1;
const ports=[null,null,'inv_1_Y','nand2_1_Y','fa_1_SUM','fa_1_COUT','dfxtp_1_Q','dfxtp_1_Q','dfxtp_1_Q','inv_4_Y','inv_4_Y'];
ports.push('dfxtp_1_Q');
const pins=ports.map(n=>n&&cells[n.slice(0,n.lastIndexOf('_'))]);
const tables=ports.map(n=>n&&outputs[n]);
const keys=[null,null,['A'],['A','B'],['A','B','CIN'],['A','B','CIN'],['CLK'],['CLK'],['CLK'],['A'],['A']];
keys.push(['CLK']);
function ix(x,v){
 if(v<=x[0])return 0;
 for(let i=1;i<x.length;i++)if(v<x[i])return i-1+(v-x[i-1])/(x[i]-x[i-1]);
 return x.length-1.00000001
}
function bi(t,X,Y){
 const i=X|0,j=Y|0,a=X-i,b=Y-j;
 return (1-a)*(t[i][j]*(1-b)+t[i][j+1]*b)+a*(t[i+1][j]*(1-b)+t[i+1][j+1]*b)
}
function energy(pin,sl){
 const x=ix(pin.edge,sl),i=x|0;return Math.max(0,pin.energy[i]+(x-i)*(pin.energy[i+1]-pin.energy[i]))
}
const memo=ports.map(()=>new Map());
function lookup(t,sl,cap){
 const map=memo[t],v=Math.round(sl*500),w=Math.round(cap*100000),key=v*100000+w;
 let a=map.get(key);if(a)return a;
 const tab=tables[t],X=ix(tab.edge,v/500),Y=ix(tab.cap,w/100000),arcs=tab.arcs,ls=keys[t];
 a={d:bi(arcs[ls[0]],X,Y),e:ls.length>1?bi(arcs[ls[1]],X,Y):0,f:ls.length>2?bi(arcs[ls[2]],X,Y):0,
  s:bi(tab.slew,X,Y),p:Math.max(0,bi(tab.energy,X,Y))};
 map.set(key,a);return a
}
const cellsByType=ports.map(p=>p&&p.slice(0,p.lastIndexOf('_')));
const base={pitch:150,local:8,safety:1.15,tick:10,period:1000};
function costs(net,activity,config=base,breakdown=false,delay=null){
 const {pitch,local,tick,safety,period}=config;
 const {nodes:N,out}=net,n=N.length,{coef,transitions}=activity;
 const len=new Float64Array(n),cap=new Float64Array(n),sl=new Float64Array(n),time=new Float64Array(n);
 const count=new Int32Array(12),byA=new Float64Array(labels.length),byE=new Float64Array(labels.length);
 let first=0,loadPF=0;
 let area=0,leak=0,internal=0,switching=0,wireE=0,clock=0,late=0,clkQ=0,overflow=0,worstSlew=0,maxLoadRatio=0;
 const RC=lib.CpFPerUm,R=lib.RohmPerUm;
 function pin(j,C){if(j>1){cap[j]+=C;len[j]+=local}}
 for(let j=2;j<n;j++){
  const {t,a,b,c}=N[j];
  if(t===9)len[j]+=pitch;
  if(t===8||t===11){pin(a,ff.pins.D.cap);if(t===8)cap[j]+=.01}
  else if(t===4){const k=cells.fa_1.pins;pin(a,k.A.cap);pin(b,k.B.cap);pin(c,k.CIN.cap)}
  else if(t===3){const k=cells.nand2_1.pins;pin(a,k.A.cap);pin(b,k.B.cap)}
  else if(t===2||t===9||t===10)pin(a,pins[t].pins.A.cap)
 }
 const clkEnergy=2*energy(ff.pins.CLK,ck)+ff.pins.CLK.cap*v2;
 const setup=ff.pins.D.setup;
 for(let j=2;j<n;j++){
  const h=N[j],t=h.t,g=h.g,source=t===5?N[h.a]:h,{a,b,c}=source;
  const cell=pins[t];count[t]++;
  if(t!==5){area+=cell.area;leak+=cell.leak;byA[g]+=cell.area}
  const e=coef[j]/transitions;
  const Cw=len[j]*RC,C=cap[j]+Cw;
  loadPF+=C;
  const inv=t===2||t===9||t===10,dff=t>=6&&t<=8||t===11;
  const slew=dff?ck:inv?sl[a]:Math.max(sl[a],sl[b],sl[c]);
  const tab=lookup(t,slew,C);
  let d;
  if(dff){
   d=t===7?-1e5:tab.d;
   if(t===8||t===11){
    const su=bi(setup.t,ix(setup.x,ck),ix(setup.y,sl[a]));
    if(t===11)first=Math.max(first,time[a]+su);
    else {late=Math.max(late,time[a]+su);clkQ=Math.max(clkQ,d)}
   }
  }else if(inv)d=time[a]+tab.d;
  else{
   d=Math.max(a>1?time[a]+tab.d:-1e5,b>1?time[b]+tab.e:-1e5);
   if(t!==3&&c>1)d=Math.max(d,time[c]+tab.f)
  }
  // Lump sink and metal charge at driver. Add distributed wire RC flight time.
  const route=t===9?pitch:local;
  const flight=R*route*(cap[j]+.5*Cw)*.001;
  time[j]=d+flight;
  if(delay)delay[j]=Math.max(1,Math.round(1000*(Math.max(tab.d,tab.e,tab.f)+flight)));
  sl[j]=tab.s;
  maxLoadRatio=Math.max(maxLoadRatio,C/tables[t].maxCap);
  worstSlew=Math.max(worstSlew,sl[j]);
  if(C>tables[t].maxCap||slew>1.5)overflow++;
  let Ein=e*tab.p;
  if(t===6||t===8||t===11){
   const D=t===6?ck:sl[a];
   Ein+=(t===6?e:coef[a]/transitions)*energy(ff.pins.D,D);clock+=clkEnergy;byE[g]+=clkEnergy
  }else if(t===3){
   // NAND inputs can switch without switching the output.
   const p=cell.pins;
   Ein+=Math.max(0,coef[a]/transitions-e/2)*energy(p.A,sl[a])+Math.max(0,coef[b]/transitions-e/2)*energy(p.B,sl[b])
  }
  const Es=.5*C*v2*e;wireE+=.5*Cw*v2*e;
  internal+=Ein;switching+=Es;byE[g]+=Ein+Es
 }
 const dyn=internal+switching+clock,crit=Math.max(first,late),startWait=Math.ceil(safety*first/tick)*tick,endWait=Math.ceil(safety*late/tick)*tick,wait=startWait+endWait,latency=wait+clkQ;
 const result={area:area/1e6,power:dyn*1000/period+leak/1000,latency,crit,wait,clkQ,dyn,leak:leak/1000,wireE,internal,switching,clock,overflow,worstSlew,maxLoadRatio,
  inv:count[2],nand:count[3],fa:count[4],dff:count[6]+count[7]+count[8]+count[11],drive:count[9]+count[10],lanes:count[9],stage:count[11],first,late,startWait,endWait,meet:latency<=period&&overflow===0};
 if(breakdown)result.groups=labels.map((k,i)=>[k,byA[i]/1e6,byE[i]]);
 result.loadPF=loadPF;
 return result
}
module.exports={base,costs,lookup,lib,cellsByType};
