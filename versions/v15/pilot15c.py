from online15 import *
phase3=[Options(code=k,budget=b,mode=1,rounds=it,rate=lr,average=avg,extra=0,relax=rel,gate=.34,pull=.12,branch=3,floor=fl,amp=amp)
   for k,b in [(1,11),(12,13),(13,16),(16,12)] for fl,amp in [(.06,1.),(.15,1.),(.35,1.),(.22,1.65)]
   for lr,rel,it,avg in [(.65,.45,1,0),(.90,.4,1,1),(.9,.85,2,1),(.9,.6,2,0)]]
if __name__=='__main__':testcv(phase3,'pilot15c')
