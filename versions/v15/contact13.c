/* Common C99 kernel for all architectures. z is stored [channel][time][sample].
   Keep operation order identical to the original unit-stride summations.
   Optional 5*n mask. Test a channel before touching any associated raw feature. */
#include <math.h>
#include <stdint.h>
#ifdef _WIN32
#define API __declspec(dllexport)
#else
#define API
#endif
API void evaluate13(const double *restrict z,int n,const int32_t *defs,const int32_t *ids,int m,
                    const uint8_t *mask,double *restrict out){
    for(int i=0;i<m;i++){
        const int32_t *d=defs+ids[i]*5;
        int k=d[0],lag=d[3],w=20-lag;
        const double *x=z+d[1]*20*n,*y=z+(d[2]*20+lag)*n;
        const uint8_t *enable=mask?mask+d[4]*n:0;
        double *v=out+i*n;
        for(int t=0;t<n;t++){
            if(enable && !enable[t]){v[t]=0;continue;}
            const double *a=x+t,*b=y+t;
            double h=0;
            if(k==0){
                for(int j=0;j<w;j++)h+=fabs(a[j*n]-b[j*n]);
                v[t]=h/w;
            }else if(k==1){
                for(int j=0;j<20;j++)h+=a[j*n]*b[j*n];
                v[t]=h*.05;
            }else if(k==2){
                for(int j=2;j<20;j++)h+=fabs(a[j*n]-2*a[(j-1)*n]+a[(j-2)*n]);
                v[t]=h/18;
            }else{
                h=a[0];
                for(int j=1;j<20;j++){
                    double q=a[j*n];
                    if((k==3 && q>h)||(k==4 && q<h))h=q;
                }
                v[t]=h;
            }
        }
    }
}

