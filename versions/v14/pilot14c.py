from pilot14 import *
configs=[Rule(2,.6,.28,fr,4,route,cap,backup,.5,epochs)
 for route,cap in [('local',8),('lean',6),('sprout',7)]
 for epochs in (2,4)
 for fr in (.32,.39,.45) for backup in [False,True]]
if __name__=='__main__':trial(configs,'pilot14c')

