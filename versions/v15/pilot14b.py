from pilot14 import *
configs=[]
for route in ['adj','local','lean','sprout']:
 for rate in [.45,.8]:
    for epochs in [1,3,6]:
        configs.append(Rule(2,rate,.25,.235,3,route,8,False,.65,epochs))
for n in [5,6,7,8]:
 for skip,freeze in [(.15,.20),(.24,.26),(.32,.28)]:
    configs.append(Rule(2,.8,skip,freeze,2,'adj',n,False,.65,3))
if __name__=='__main__':trial(configs,'pilot14b')

