/* Class error or margin broadcast, local residual gate and local online updates.
   Inputs contain normalized base statistics, flags, centered active contacts,
   and a constant. Weight layout is feature-major with 6 classes. */
#include <math.h>
#include <stdint.h>
#include <string.h>
#ifdef _WIN32
#define API __declspec(dllexport)
#else
#define API
#endif
API void stream14(int n,int d,const double *x,const double *y,const int32_t *owner,
                   double *w,double *sum,double *mem,double *stats,double *out,
                   int loss,double rate,double skip,double freeze){
 double v[6],e[6],s[5];
 for(int j=0;j<n;j++,x+=d,y+=6){
    for(int c=0;c<6;c++)v[c]=0;
    for(int z=0;z<5;z++)s[z]=0;
    double mass=0;
    for(int l=0;l<d;l++){
      double a=x[l];
      if(a==0)continue;
      for(int c=0;c<6;c++)v[c]+=a*w[6*l+c];
      if(owner[l]>=0)s[owner[l]]+=a*a;
      mass+=a*a;
    }
    int best=0,g=0;
    for(int c=0;c<6;c++){
      if(y[c]>.5)g=c;
      if(v[c]>v[best])best=c;
      e[c]=0;
    }
    int runner=g?0:1;
    for(int c=0;c<6;c++)if(c!=g&&v[c]>v[runner])runner=c;
    double error=0,step=rate;
    if(loss==0){
       double a=0;for(int c=0;c<6;c++){e[c]=exp(v[c]-v[best]);a+=e[c];}
       for(int c=0;c<6;c++)e[c]=y[c]-e[c]/a;
       error=e[g];
    }else if(loss==1){
       error=fmax(0,1+v[runner]-v[g]);e[g]=1;e[runner]=-1;
       step=rate*fmin(.20,error/(2*mass+1));
    }else{
       for(int c=0;c<6;c++){e[c]=y[c]-v[c];error+=e[c]*e[c];}
       error=sqrt(error);step=rate/(mass+1.);
    }
    stats[0]++;stats[1]+=best==g?0:1;stats[2]+=fmin(1,error);
    if(out){out[3*j]=best;out[3*j+1]=error;out[3*j+2]=v[g]-v[runner];}
    int apply=error>skip,any=0,allowed[5];
    if(!apply)stats[3]++;
    for(int z=0;z<5;z++){
       double *m=mem+z*5;
       allowed[z]=0;
       if(s[z]==0)continue;
       stats[4]++;
       double activity=fmin(1.,sqrt(s[z]*.125));
       double demand=activity*fmin(error,1.);
       if(m[0]==0)m[1]=demand;
       m[1]=.935*m[1]+.065*demand;m[0]++;
       if(freeze>0 && m[0]>=32){
          if(m[2]>.5){
              if(m[1]>1.35*freeze || (demand>.58 && error>.65)){m[2]=0;stats[7]++;m[3]=0;}
          }else if(m[1]<freeze){
              m[3]++;if(m[3]>=3){m[2]=1;stats[6]++;m[3]=0;}
          }else m[3]=0;
       }
       if(m[2]>.5)stats[8]++;
       allowed[z]=apply && m[2]<.5;
       if(allowed[z]){any=1;stats[5]++;m[4]++;}
    }
    if(apply&&!any)stats[9]++;
    if(apply){
      for(int l=0;l<d;l++){
         int zone=owner[l];
         if(x[l]==0 || (zone>=0 && !allowed[zone]))continue;
         double tmp=x[l]*step;
         for(int c=0;c<6;c++)w[6*l+c]+=tmp*e[c];
         stats[10]++;
      }
    }
    /* A local time average of each weight, also when the current model is held. */
    for(int l=0;l<d*6;l++)sum[l]+=w[l];
 }
}

