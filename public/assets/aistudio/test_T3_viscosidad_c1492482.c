/* T3: viscosidad efectiva por decaimiento de modos. Dominio periodico, sin muros ni fuerza.
   modo 0: cizalla u_x(y)=U sin(ky y)   modo 2: cizalla u_y(x)=U sin(kx x)   modo 1: Taylor-Green
   variante 0: FHP-I en Z7* (quiralidad aleatoria)   variante 1: quiralidad fija (determinista) */
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <math.h>
#define NX 96
#define NY 112
#define NS 91            /* muestras cada 10 ticks (0..900) */
#define H 0.8660254037844386
#define PI_ 3.14159265358979323846
static uint8_t Ga[NX*NY], Gb[NX*NY], tab[2][64], np_[64];
static int mx2[64], my1[64], lab[6], inv[8];
static uint32_t rs=2463534242u;
static uint32_t rnd(void){ rs^=rs<<13; rs^=rs>>17; rs^=rs<<5; return rs; }
static const double CX[6]={1,0.5,-0.5,-1,-0.5,0.5}, CY[6]={0,H,H,0,-H,-H};
static int mask_of(int a,int b,int c){ int m=0; if(a)m|=1<<inv[a]; if(b)m|=1<<inv[b]; if(c)m|=1<<inv[c]; return m; }
static void tablas(int v){
  static const int cx2[6]={2,1,-1,-2,-1,1}, cy1[6]={0,1,1,0,-1,-1};
  lab[0]=1; for(int k=1;k<6;k++) lab[k]=(lab[k-1]*3)%7;
  for(int k=0;k<6;k++) inv[lab[k]]=k;
  for(int s=0;s<64;s++){ tab[0][s]=tab[1][s]=(uint8_t)s; np_[s]=(uint8_t)__builtin_popcount(s); mx2[s]=my1[s]=0;
    for(int k=0;k<6;k++) if(s>>k&1){ mx2[s]+=cx2[k]; my1[s]+=cy1[k]; } }
  for(int a=1;a<=3;a++){ int s=mask_of(a,7-a,0), b=(3*a)%7, c=(5*a)%7;
    tab[0][s]=(uint8_t)mask_of(b,7-b,0); tab[1][s]=(uint8_t)(v==1? mask_of(b,7-b,0) : mask_of(c,7-c,0)); }
  int A=mask_of(1,2,4), B=mask_of(3,5,6); tab[0][A]=tab[1][A]=(uint8_t)B; tab[0][B]=tab[1][B]=(uint8_t)A;
}
static void vecino(int x,int y,int k,int*nx,int*ny){
  int p=y&1; static const int dy[6]={0,1,1,0,-1,-1};
  *ny=(y+dy[k]+NY)%NY; *nx= k==0?x+1 : k==3?x-1 : (k==1||k==5)?x+p : x+p-1; *nx=(*nx+NX)%NX; }
static void campo(int modo,double x,double y,double U,double*ux,double*uy){
  double kx=2*PI_/NX, ky=2*PI_/(NY*H);
  if(modo==0){*ux=U*sin(ky*y);*uy=0;}
  else if(modo==2){*ux=0;*uy=U*sin(kx*x);}
  else {*ux=U*sin(kx*x)*cos(ky*y); *uy=-U*(kx/ky)*cos(kx*x)*sin(ky*y);} }
static double proy(int modo){      /* amplitud del modo: proyeccion del momento sobre su base */
  double kx=2*PI_/NX, ky=2*PI_/(NY*H), num=0,den=0;
  for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ double X=x+0.5*(y&1), Y=y*H, b, m; uint8_t s=Ga[y*NX+x];
    if(modo==0){ b=sin(ky*Y); m=mx2[s]*0.5; }
    else if(modo==2){ b=sin(kx*X); m=my1[s]*H; }
    else { b=sin(kx*X)*cos(ky*Y); m=mx2[s]*0.5; }
    num+=m*b; den+=b*b; }
  return num/den; }
int main(int argc,char**argv){
  int v=atoi(argv[1]), modo=atoi(argv[2]), R= argc>3?atoi(argv[3]):64; double d= argc>4?atof(argv[4]):0.30, U=0.10;
  tablas(v); static double Am[NS], A2[NS]; static double AR[512][NS]; double rho_sum=0;
  for(int r=0;r<R;r++){
    rs=(uint32_t)(r+1)*2654435761u+977u*(uint32_t)(modo+1);
    for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ double ux,uy; campo(modo,x+0.5*(y&1),y*H,U,&ux,&uy); uint8_t s=0;
      for(int k=0;k<6;k++){ double p=d*(1+2*(CX[k]*ux+CY[k]*uy)); if(p<0)p=0; if(p>1)p=1; s|=(uint8_t)(((rnd()&0xFFFFF)<(uint32_t)(p*1048576.0))<<k); }
      Ga[y*NX+x]=s; rho_sum+=np_[s]; }
    for(int t=0;t<=900;t++){
      if(t%10==0){ double a=proy(modo); Am[t/10]+=a; A2[t/10]+=a*a; AR[r][t/10]=a; }
      if(t==900)break;
      for(int i=0;i<NX*NY;i++){ uint32_t q=rnd(); Ga[i]=tab[q&1][Ga[i]]; }
      memset(Gb,0,sizeof Gb);
      for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ uint8_t s=Ga[y*NX+x];
        for(int k=0;k<6;k++){ int nx,ny; vecino(x,y,k,&nx,&ny); Gb[ny*NX+nx]|=(uint8_t)(((s>>k)&1)<<k); } }
      memcpy(Ga,Gb,sizeof Ga); } }
  double rho=rho_sum/R/(NX*NY), dd=rho/6;
  double kx=2*PI_/NX, ky=2*PI_/(NY*H), k2 = modo==0? ky*ky : modo==2? kx*kx : kx*kx+ky*ky;
  double mean[NS], sig[NS]; for(int j=0;j<NS;j++){ mean[j]=Am[j]/R; double var=A2[j]/R-mean[j]*mean[j]; sig[j]=sqrt(var>0?var:0)/sqrt((double)R); }
  int jb=30; for(int j=5;j<NS;j++) if(mean[j]>5*sig[j]) jb=j;
  int Wa[3]={5,5,(5+jb)/2}, Wb[3]={jb,(5+jb)/2,jb};
  #define AJUSTE(MN,SG,out) for(int w=0;w<3;w++){ double S=0,Sx=0,Sy=0,Sxx=0,Sxy=0; \
    for(int j=Wa[w];j<=Wb[w];j++){ if(MN[j]<=0||SG[j]<=0)continue; double t=10.0*j,y=log(MN[j]),e=SG[j]/MN[j],wt=1/(e*e); S+=wt;Sx+=wt*t;Sy+=wt*y;Sxx+=wt*t*t;Sxy+=wt*t*y; } \
    out[w]=-((S*Sxy-Sx*Sy)/(S*Sxx-Sx*Sx))/k2; }
  double nu[3]; AJUSTE(mean,sig,nu);
  int B=400; double sn[3]={0},sn2[3]={0},sd=0,sd2=0; srand(12345);
  for(int b=0;b<B;b++){ double bm[NS],bs[NS],b1[NS],b2[NS]; for(int j=0;j<NS;j++){b1[j]=b2[j]=0;}
    for(int r=0;r<R;r++){ int q=rand()%R; for(int j=0;j<NS;j++){ b1[j]+=AR[q][j]; b2[j]+=AR[q][j]*AR[q][j]; } }
    for(int j=0;j<NS;j++){ bm[j]=b1[j]/R; double var=b2[j]/R-bm[j]*bm[j]; bs[j]=sqrt(var>0?var:0)/sqrt((double)R); }
    double nb[3]; AJUSTE(bm,bs,nb); for(int w=0;w<3;w++){sn[w]+=nb[w];sn2[w]+=nb[w]*nb[w];} double dlt=nb[1]-nb[2]; sd+=dlt; sd2+=dlt*dlt; }
  double e[3]; for(int w=0;w<3;w++){ double m=sn[w]/B; e[w]=sqrt(sn2[w]/B-m*m); }
  double md=sd/B, ed=sqrt(sd2/B-md*md);
  double nth = 1.0/(12*dd*pow(1-dd,3)) - 0.125;
  printf("var=%d modo=%d R=%d rho=%.4f | nu=%.4f +- %.4f (bootstrap) | temprana=%.4f tardia=%.4f | dif(temp-tard)=%+.4f +- %.4f (%.1f sigma) | teoria=%.4f\n",
         v,modo,R,rho,nu[0],e[0],nu[1],nu[2],nu[1]-nu[2],ed,fabs(nu[1]-nu[2])/ed,nth);
  return 0; }
