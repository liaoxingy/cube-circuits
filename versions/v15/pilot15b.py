from online15 import *
phase2=[Options(code=k,budget=b,mode=1,rounds=it,rate=lr,average=1,extra=u,relax=rel,gate=.37,pull=.16)
   for k,b in [(1,11),(12,13),(13,16),(14,14),(15,15),(16,12)] for u in [1,0]
   for lr,rel,it in [(.60,.5,1),(.9,.4,1),(.6,.22,2),(.95,.8,2),(.78,.6,2)]]
if __name__=='__main__':testcv(phase2,'pilot15b')
