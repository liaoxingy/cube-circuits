/* V15. One sequential microbatch. All matrices here are input samples, two
   banks of 6-component coefficients and per-node observations. No covariance,
   matrix solves, or inverse updates. Eleven or fewer dynamic columns per zone
   are common. Buffers allow 20. Labels are used only in the common first pass. */
#include <stdint.h>
#include <math.h>
#include <string.h>
#ifdef _WIN32
#define EX __declspec(dllexport)
#else
#define EX
#endif
#define L 5
#define M 30
#define K 6
#define D 148
#define C 23
#define R 128
#define LOG 34
#define ZMEM 42
EX void branch15(int n,int m,const double *z,const double *p,double *a){
    /* No reduction across zones here. For a resting zone the live bank
       is wholly zero and its three base statistics use the quiet scale. */
    for(int i=0;i<n;i++,z+=21+5*(m-3),a+=21+5*m){
        for(int j=0;j<5;j++){
            double *r=a+20+j*m;int live=z[15+j]>.5;
            for(int t=0;t<3;t++){
                int k=j+5*t;
                a[k]=live?0:(z[k]-p[k])/p[15+k];
                r[t]=live?(z[k]-p[30+k])/p[45+k]:0;
            }
            a[j+15]=live;memcpy(r+3,z+20+j*(m-3),(m-3)*sizeof(double));
        }
        a[20+5*m]=1;
    }
}
/* Validation-only fast fixed-point readout of cached signal columns.
   Bias plus sum of rounded scalar products, exact in the checked range. */
EX int classify15(int n,int d,const int64_t *x,const int64_t *w,const int64_t *bias,int64_t *y){
    int failures=0;
    for(int i=0;i<n;i++,x+=d,y+=6){
        for(int q=0;q<6;q++)y[q]=bias[q];
        for(int j=0;j<d;j++)if(x[j]){
            for(int q=0;q<6;q++){
                int64_t p=(x[j]*w[j*6+q]+512)>>10;
                y[q]+=p;
                if(p>=131072||p< -131072||y[q]>=131072||y[q]< -131072)failures++;
            }
        }
    }
    return failures;
}
static double mag2(const double *u){double a=0;for(int c=0;c<6;c++)a+=u[c]*u[c];return a;}
static void add6(double *v,double a,const double *w){for(int c=0;c<6;c++)v[c]+=a*w[c];}
static int arg(const double *v){int m=0;for(int c=1;c<6;c++)if(v[c]>v[m])m=c;return m;}
/* An active means node, absmean, speed, signal flag, optional split of
   centered mean, then gated contacts. The final bias is shared. */
EX void batch15(int n, int menu, int seen, const double *data, const double *Y,
 const int32_t *parents,const double *cfg,const double *fold,
 double *w,double *slow,double *life,double *zone,double *stats){
 const int base=8+(int)cfg[14], extra=cfg[0]>0, budget=(int)cfg[1]+(int)cfg[14], predictor=cfg[2]>0, memory=cfg[3]>0, grow=(int)cfg[4], mode=(int)cfg[5];
 const int rounds=(int)cfg[6], ncol=21+5*menu, bias=ncol-1, offset=bias+1;
 const double lr=cfg[7], skip=cfg[8], gate=cfg[9], relax=cfg[10], rebalance=cfg[11];
 const int bootstrap=seen==0;
 int idx[L][M],len[L],fix[R][L]; double target[R][L][K],aux[R][L],step2[R][L];
 double g[C*L][K]={{0}},hits[C*L]={0},rms[C*L]={0};
 int active[L]={0};double errors[L]={0};
 for(int j=0;j<5;j++){
    int *id=idx[j];id[0]=j;id[1]=j+5;id[2]=j+10;id[3]=15+j;int count=4;
    if(extra)id[count++]=offset+j;
    for(int t=0;t<menu;t++){
        int b=j*menu+t;double *p=life+5*b;
        if(bootstrap && (t<base || grow==2 || (grow==3&&t<budget))){p[0]=1;p[4]=0;}
        if(p[0])id[count++]=20+b;
    }
    len[j]=count;
 }
 int passes=mode==2?rounds+1:(mode>=3?mode-1:1),avg=memory&&cfg[13]>.5;
 double sums[D*K]={0};
 for(int pass=0;pass<passes;pass++){
  for(int a=0;a<n;a++){
    const double *x=data+a*ncol; const double *y=Y+a*K;
    double v[K],e[K],pred[L][K]={{0}},s[L]={0},mass=1;
    int bins[L],ask[L];
    memcpy(v,w+K*bias,sizeof(v));
    for(int j=0;j<5;j++){
       double *m=zone+j*ZMEM;
       int on=x[15+j]>.5;
       if(extra)aux[a][j]=(fabs(x[j])-fold[j])*fold[5+j];
       if(!on)stats[2]++;
       const int use=on?len[j]:(4+extra);
       for(int i=0;i<use;i++){
          int l=idx[j][i];if(i==3&&!on)continue;
          double z=l>=offset?aux[a][j]:x[l];s[j]+=z*z;
          add6(pred[j],z,w+K*l);
       }
       stats[3]+=use-(!on);
       for(int c=0;c<K;c++)v[c]+=pred[j][c];
       mass+=s[j];
       /* Request before reading label and before seeing any common error.
          Bin by local class winner and awake bit. State is owned by this region. */
       if(predictor){
          int bin=arg(pred[j])+6*on;bins[j]=bin;
          double u=m[bin];int probe=((seen+a+3*j+pass)&7)==0;
          ask[j]=m[12+bin]<6 || u>=gate || probe;
          if(!ask[j]){stats[4]++;m[28]++;}
       }else ask[j]=1;
    }
    for(int c=0;c<K;c++)e[c]=y[c]-v[c];
    double diff=mag2(e);int needed=diff>skip*skip;
    int touch=needed&&diff>.16;
    stats[0]++;stats[1]+=arg(v)!=arg(y);stats[5]+=needed;
    if(needed){add6(w+K*bias,lr/(1+mass),e);stats[6]++;}
    for(int j=0;j<L;j++){
       double *m=zone+j*ZMEM;
       int on=x[15+j]>.5;
       int use=on?len[j]:(4+extra);fix[a][j]=0;
       if(on&&!pass){active[j]++;stats[7]++;m[24]++;}
       if(!ask[j])continue;
       stats[8]++;m[25]++;
       if(predictor){
          int b=bins[j];if(m[b+12]==0)m[b]=.7;
          m[b]+=.095*(touch-m[b]);m[12+b]++;
       }
       if(!needed)continue;
       stats[9]++;m[26]++;
       if(on&&!pass&&grow==1){
           errors[j]+=1.;
           /* Score even inactive candidates. A candidate can only join a live
              parent. A separate service penalty discourages weak children. */
           for(int t=base;t<menu;t++){
              int k=j*menu+t;
              double h=x[20+k];add6(g[k],h,e);rms[k]+=h*h;hits[k]++;stats[10]++;
           }
       }
       for(int i=0;i<use;i++){
          int l=idx[j][i]; if(i==3&&!on)continue;
          double xx=l>=offset?aux[a][j]:x[l];
          add6(w+K*l,lr*xx/(1+mass),e);
       }
       stats[6]+=use-(!on);
       if((mode==1||mode>=3)&&pass==passes-1&&touch){
          /* A one-shot, local target. On later sweeps even the label and the
             other zones' predictions are unnecessary. */
          double share=(s[j]+.2)/(mass+.0);
          for(int c=0;c<K;c++)target[a][j][c]=pred[j][c]+share*e[c];
          step2[a][j]=relax/(1.+s[j]);fix[a][j]=use;stats[11]++;
       }
    }
    if(avg)for(int l=0;l<(ncol+5*extra)*K;l++)sums[l]+=w[l];
  }
 }
 if(avg)stats[23]+=(ncol+5*extra)*n*passes;
 if(mode==1||mode>=3){
   for(int j=0;j<L;j++)for(int k=0;k<rounds;k++)for(int i=0;i<n;i++){
      int a=(k&1)?i:n-1-i;int use=fix[a][j];if(!use)continue;
      const double *x=data+a*ncol;
      double r[K];memcpy(r,target[a][j],sizeof(r));
      for(int h=0;h<use;h++){
         int l=idx[j][h];double z=l>=offset?aux[a][j]:x[l];add6(r,-z,w+K*l);
      }
      stats[12]++;stats[13]+=use;
      if(mag2(r)<.0016)continue;
      for(int h=0;h<use;h++){
         int l=idx[j][h];double z=l>=offset?aux[a][j]:x[l];add6(w+K*l,z*step2[a][j],r);
      }
      stats[14]+=use;stats[15]++;zone[j*ZMEM+27]++;
   }
 }
 /* Time-integrate fast weights into the durable bank. A small pull toward
    that bank protects old responses. Newly born contacts use local age. */
 if(memory){
    double keep=(double)n/(n+seen);
    for(int j=0;j<=L;j++)for(int h=0;h<(j<L?len[j]:1);h++){
        int l=j==L?bias:idx[j][h];
        double b=keep;
        if(l>=20&&l<bias)b=(double)n/(n+seen-life[5*(l-20)+4]);
        for(int c=0;c<K;c++){
           int t=K*l+c;double now=avg?sums[t]/(n*passes):w[t];
           if(avg&&(mode==1||mode>=3))now=.7*now+.3*w[t];
           slow[t]+=b*(now-slow[t]);w[t]+=rebalance*(slow[t]-w[t]);
        }
        stats[16]++;
    }
 }
 /* Look only at local candidate scores, parent flags and residual demand.
    Prune weak leaf nodes, split eligible parents for the next arrival. */
 if(grow==1)for(int j=0;j<L;j++){
    double *m=zone+j*ZMEM;
    if(!active[j])continue;
    double need=errors[j]/active[j];m[29]=bootstrap?need:.7*m[29]+.3*need;
    int live=len[j]-4-extra;
    for(int t=base;t<menu;t++){
        int k=j*menu+t; double *p=life+5*k;
        if(hits[k]){
           double benefit=mag2(g[k])/((1.+rms[k])*(hits[k]+1.));
           p[1]=p[3]>.5?.70*p[1]+.30*benefit:benefit;p[3]++;
        }
        if(p[0])p[2]++;
        stats[17]++;
    }
    int num=bootstrap?3:1;
    for(int u=0;u<num;u++){
        int win=-1,lose=-1;double hi=0,lo=1e10;
        for(int t=base;t<menu;t++){
           int k=j*menu+t;double *p=life+k*5;int parent=parents[k];
           if(!p[0] && life[parent*5] && p[1]>hi){win=k;hi=p[1];}
           if(p[0]&&p[2]>=3){
              int leaf=1;
              for(int a=base;a<menu;a++)if(parents[j*menu+a]==k&&life[(j*menu+a)*5])leaf=0;
              double val=p[1]+.12*mag2((memory?slow:w)+K*(20+k));
              if(leaf&&val<lo){lo=val;lose=k;}
           }
           stats[18]++;
        }
        int birth=win>=0&&hi>cfg[12]&&m[29]>.20;
        if(lose>=0 && (lo<cfg[12]*.64||(birth&&live>=budget&&hi>lo*1.20 && parents[win]!=lose))){
           double *p=life+lose*5;p[0]=p[2]=0;
           memset(w+K*(20+lose),0,6*sizeof(double));memset(slow+K*(20+lose),0,6*sizeof(double));
           live--;stats[19]++;m[30]++;
        }
        if(birth&&live<budget&&life[parents[win]*5]){
           double *p=life+win*5;p[0]=1;p[2]=0;p[4]=seen+n;live++;stats[20]++;m[31]++;
        }else break;
    }
 }
 stats[21]+=n;stats[22]++;
}
