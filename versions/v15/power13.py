"""Stateful local sleep and its explicit engineering assumptions.
The schedule is evaluated by run length, exactly equivalent to a causal counter.
Units: pF, V, mA, us, nJ, uW. No labels or confidences here."""
import numpy as np
import math
from functools import lru_cache
from dataclasses import dataclass,asdict,replace
@dataclass(frozen=True)
class Power:
    rate:float=10.0
    rail:float=.5        # ratio of effective rail capacitance to summed logic load capacitance
    v:float=1.8
    eff:float=.8
    current:float=2.0    # mA, domains are serialized
    setup:float=.5       # switch, isolation release, bus setup in us
    pjbit:float=20.0     # packed read, transfer, write into working registers
    bus:float=20.0       # MHz x 32-bit words
    entry:float=.5       # nJ per shut-down, no dirty writeback in inference
    residual:float=.05
    static:float=.005    # uW per local FSM
    keep:float=2.0       # pW per bit of backup
    check:float=.02      # nJ per zone per window
    policy:str='history'
base=Power()
def domains(r):
    parts=[]
    for i,d in enumerate(r['zonemap']):
        if not r['counts'][i]:continue
        # 18-bit stored reciprocal, classifier coefficient, or flag offset.
        params=sum(d.get(f,0) for f in ('weight','flag.offset'))
        words=(params*18+31)//32
        leak=sum(v*r['costs'][k]['uWstatic'] for k,v in d.items())
        pf=sum(v*r['costs'][k]['pF'] for k,v in d.items())
        assert sum(d.values())==r['controls'][i]['words'] and params>=6*(1+r['counts'][i])
        parts.append(dict(j=i,params=params,words=words,leak=leak,pf=pf))
    assert sum(x['leak'] for x in parts)<=r['leak']+1e-9
    return parts
def price(d,c):
    cap=d['pf']*c.rail
    rise=cap*c.v**2/(1000*c.eff)
    reload=d['words']*32*c.pjbit/1000
    delay=c.setup+cap*c.v/(1000*c.current)+d['words']/c.bus
    cut=d['leak']*(1-c.residual)
    horizon=max(1,math.ceil((c.entry+rise+reload)*c.rate/(1000*cut)))
    hold=c.static+d['words']*32*c.keep/1e6
    return rise,reload,delay,cut,horizon,hold
def guard(h,history,policy):
    if policy=='direct':return 0
    if policy=='timeout':return 2
    if policy!='history':raise KeyError(policy)
    # Previous completed idle spans only. First idle slot always uses light sleep.
    return h if history>=2*h+2 else 2*h
class Counter:
    def __init__(self,h,policy='history'):
        self.h=h;self.policy=policy
        self.idle=0;self.hist=0.;self.deep=False
    def step(self,active):
        if active:
            pay=self.deep
            if self.idle:self.hist=.75*self.hist+.25*self.idle
            self.deep=False;self.idle=0
            return 0,pay
        self.idle+=1
        self.deep=self.idle>guard(self.h,self.hist,self.policy)
        return (2 if self.deep else 1),False
def spans(on,starts):
    # (first idle, first non-idle or boundary, real wake, prior EWMA)
    ans=[]
    for lo,hi in zip(np.flatnonzero(starts),list(np.flatnonzero(starts))[1:]+[len(starts)]):
        z=np.diff(np.r_[0,(~on[lo:hi]).astype('int8'),0])
        hist=0.
        for left,right in zip(np.flatnonzero(z==1),np.flatnonzero(z==-1)):
            ans.append((int(lo+left),int(lo+right),bool(lo+right<hi),hist))
            hist=.75*hist+.25*int(right-left)
    return ans
class Sequence:
    def __init__(self,mask,starts):
        self.N=len(mask);self.mask=mask;self.starts=starts
        self.idle=[spans((mask&(1<<j))!=0,starts) for j in range(5)]
        self.memory={}
    def state(self,j,h,policy):
        key=j,h,policy
        if key not in self.memory:
            count=entries=0;restarts=[]
            for left,right,wake,prior in self.idle[j]:
                charge=right-left-guard(h,prior,policy)
                if charge<=0:continue
                count+=charge;entries+=1
                if wake:restarts.append(right)
            self.memory[key]=count,entries,np.array(restarts,dtype=int)
        return self.memory[key]
def replay(r,seq,c=base,details=False):
    N=seq.N
    delay=np.zeros(N)
    deep=rise=reload=saved=retain=entries=ups=words=0
    parts=r['domains']
    for d in parts:
        a,b,t,p,h,ret=price(d,c)
        idle,n,ix=seq.state(d['j'],h,c.policy)
        deep+=idle;entries+=n;ups+=len(ix)
        rise+=a*len(ix);reload+=b*len(ix);saved+=p*idle
        retain+=ret;delay[ix]+=t;words+=d['words']*len(ix)
    # Each subject starts with the same preloaded light state as V12.
    # No implicit next inference after the last window of a subject.
    dyn=r['nJ']+(rise+reload+entries*c.entry)/N+c.check*len(parts)
    leak=r['leak']-saved/N+retain
    total=leak+dyn*c.rate/1000
    assert leak>=0 and total>=0
    out=dict(power=total,leak=leak,energy=dyn,deep=deep/N,deepFrac=deep/(max(1,len(parts))*N),
       rise=rise/N,restore=reload/N,entry=entries*c.entry/N,controller=c.check*len(parts),
       backup=retain,gross=saved/N,ups=ups/N,woken=int(np.count_nonzero(delay)),lat=delay.mean(),
       maxDelay=float(delay.max()),bits=words*32/N,over=int(np.sum(delay>1e6/c.rate)),events=ups,
       basePower=r['leak']+r['nJ']*c.rate/1000)
    if details:return out,delay
    return out

