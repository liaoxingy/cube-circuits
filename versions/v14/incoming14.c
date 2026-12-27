/* Common sample-major feature extraction for streamed updates. */
#include <math.h>
#include <stdint.h>
#ifdef _WIN32
#define API __declspec(dllexport)
#else
#define API
#endif
API void incoming14(const double *x,int n,const double *loc,const double *width,
    const int32_t *defs,int m,const double *hmean,const double *hsd,
    const double *mu,const double *sd,double *out) {
  int d=m+(hmean?21:16);
  for(int i=0;i<n;i++,x+=100,out+=d){
    double z[100],h[15];int active[5];
    for(int l=0;l<5;l++){
      double a=0,b=0,c=0;
      for(int j=0;j<20;j++){
        int k=l*20+j;double v=(x[k]-loc[k])/width[k];
        v=v>6.?6.:(v< -6.?-6.:v);z[k]=v;
        a+=v;b+=fabs(v);if(j)c+=fabs(v-z[k-1]);
      }
      h[l]=a/20;h[l+5]=b/20;h[l+10]=c/19;
      active[l]=c/19>=.18;
      if(hmean)out[15+l]=active[l];
    }
    for(int j=0;j<15;j++)out[j]=hmean?(h[j]-hmean[j])/hsd[j]:h[j];
    double *dest=out+(hmean?20:15);
    for(int j=0;j<m;j++){
      const int32_t *k=defs+j*5;
      if(hmean&&!active[k[4]]){dest[j]=0;continue;}
      const double *a=z+k[1]*20,*b=z+k[2]*20+k[3];
      int w=20-k[3];double u=0;
      if(k[0]==0){for(int g=0;g<w;g++)u+=fabs(a[g]-b[g]);u/=w;}
      else if(k[0]==1){for(int g=0;g<20;g++)u+=a[g]*b[g];u*=.05;}
      else if(k[0]==2){for(int g=2;g<20;g++)u+=fabs(a[g]-2*a[g-1]+a[g-2]);u/=18;}
      else{u=a[0];for(int g=1;g<20;g++)if((k[0]==3&&a[g]>u)||(k[0]==4&&a[g]<u))u=a[g];}
      dest[j]=hmean?(u-mu[j])/sd[j]:u;
    }
    out[d-1]=1;
  }
}

