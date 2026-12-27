/* Standard recursive least squares. The inverse covariance is global and dense. */
#ifdef _WIN32
#define API __declspec(dllexport)
#else
#define API
#endif
API void rls14(int n,int d,const double *x,const double *y,double *p,double *w){
    if(d<=0||d>156)return;
    double gain[156],e[6];
    for(int row=0;row<n;row++,x+=d,y+=6){
        for(int c=0;c<6;c++)e[c]=y[c];
        double den=1.;
        for(int j=0;j<d;j++)gain[j]=0;
        for(int i=0;i<d;i++){
            if(!x[i])continue;
            for(int j=0;j<d;j++)gain[j]+=p[i*d+j]*x[i];
            for(int c=0;c<6;c++)e[c]-=x[i]*w[6*i+c];
        }
        for(int i=0;i<d;i++)den+=x[i]*gain[i];
        for(int i=0;i<d;i++){
            double g=gain[i]/den;
            for(int j=0;j<d;j++)p[i*d+j]-=g*gain[j];
            for(int c=0;c<6;c++)w[6*i+c]+=g*e[c];
        }
    }
}

