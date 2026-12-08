/* T4: caida de presion en un estrechamiento suave (NX=640), prediccion de lubricacion con nu(d) MEDIDA (T3) y flujo medido.
   uso: ./t4 variante semilla p0 denomFuerza    (variante 0 = estocastica, 1 = determinista) */
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <math.h>
#define NX 640
#define NY 64
#define BURN 15000
#define NBLK 5
#define BLKLEN 12000
#define H 0.8660254037844386
static uint8_t Ga[NX*NY], Gb[NX*NY], sol[NX*NY], tab[2][64], np_[64];
static int mx2[64], lab[6], inv[8];
static uint32_t rs=2463534242u;
static uint32_t rnd(void){ rs^=rs<<13; rs^=rs>>17; rs^=rs<<5; return rs; }
static int lo(int x){ return x<200?1 : x<360?1+(x-200)*16/160 : x<440?17 : x<600?17-(x-440)*16/160 : 1; }
static int mask_of(int a,int b){ int m=0; if(a)m|=1<<inv[a]; if(b)m|=1<<inv[b]; return m; }
static void tablas(int det){
  static const int cx2[6]={2,1,-1,-2,-1,1};
  lab[0]=1; for(int k=1;k<6;k++) lab[k]=(lab[k-1]*3)%7; for(int k=0;k<6;k++) inv[lab[k]]=k;
  for(int s=0;s<64;s++){ tab[0][s]=tab[1][s]=(uint8_t)s; np_[s]=(uint8_t)__builtin_popcount(s); mx2[s]=0; for(int k=0;k<6;k++) if(s>>k&1) mx2[s]+=cx2[k]; }
  for(int a=1;a<=3;a++){ int s=mask_of(a,7-a), b=(3*a)%7, c=(5*a)%7; tab[0][s]=(uint8_t)mask_of(b,7-b); tab[1][s]=(uint8_t)(det? mask_of(b,7-b):mask_of(c,7-c)); }
  int A=mask_of(1,2)|(1<<inv[4]), B=mask_of(3,5)|(1<<inv[6]); tab[0][A]=tab[1][A]=(uint8_t)B; tab[0][B]=tab[1][B]=(uint8_t)A; }
static void vecino(int x,int y,int k,int*nx,int*ny){ int p=y&1; static const int dy[6]={0,1,1,0,-1,-1};
  *ny=y+dy[k]; *nx= k==0?x+1 : k==3?x-1 : (k==1||k==5)?x+p : x+p-1; *nx=(*nx+NX)%NX; }
/* viscosidad medida en T3 (media de las dos orientaciones), por regla: d = 0.20, 0.25, 0.30 */
static double nu_d(int det,double d){ static const double dd[3]={0.20,0.25,0.30}, nv[2][3]={{0.7377,0.6873,0.7102},{0.5269,0.4981,0.4950}};
  if(d<=dd[0]) return nv[det][0];
  if(d>=dd[2]) return nv[det][2];
  int i=d<dd[1]?0:1; double t=(d-dd[i])/(dd[i+1]-dd[i]); return nv[det][i]*(1-t)+nv[det][i+1]*t; }
static int ajuste(double*PN,double*PM,int ya,int yb,double*heff,double*ymed){   /* parabola u(y); raices -> altura efectiva */
  double S[5]={0},B3[3]={0}; for(int y=ya;y<=yb;y++){ double u=PN[y]>0?PM[y]/PN[y]:0,w=y; for(int p=0;p<5;p++)S[p]+=pow(w,p); B3[0]+=u;B3[1]+=u*w;B3[2]+=u*w*w; }
  double M[3][4]={{S[0],S[1],S[2],B3[0]},{S[1],S[2],S[3],B3[1]},{S[2],S[3],S[4],B3[2]}};
  for(int i=0;i<3;i++) for(int j=i+1;j<3;j++){ double f=M[j][i]/M[i][i]; for(int k=i;k<4;k++)M[j][k]-=f*M[i][k]; }
  double c2=M[2][3]/M[2][2], b2=(M[1][3]-M[1][2]*c2)/M[1][1], a2=(M[0][3]-M[0][1]*b2-M[0][2]*c2)/M[0][0];
  double disc=b2*b2-4*c2*a2; *heff=sqrt(disc)/fabs(c2); *ymed=-b2/(2*c2); return 0; }
int main(int argc,char**argv){ if(argc<5){ fprintf(stderr,"uso: ./t4 variante semilla p0 denomFuerza\n"); return 1; }
  int det=atoi(argv[1]); rs=(uint32_t)atoi(argv[2])*2654435761u+12345u; double p0=atof(argv[3]); int fden=atoi(argv[4]);
  tablas(det);
  for(int y=0;y<NY;y++)for(int x=0;x<NX;x++) sol[y*NX+x]=(y<lo(x)||y>63-lo(x));
  long N0=0; for(int i=0;i<NX*NY;i++){ uint8_t s=0; if(!sol[i]) for(int k=0;k<6;k++) s|=(uint8_t)(((rnd()&0xFFFFF)<(uint32_t)(p0*1048576.0))<<k); Ga[i]=s; N0+=np_[s]; }
  static double SN[NBLK][NX], SM[NBLK][NX], Hc[NX]; static double PW[2][NY], PT[2][NY];
  for(int x=0;x<NX;x++){ int h=0; for(int y=0;y<NY;y++) h+=!sol[y*NX+x]; Hc[x]=h; }
  for(int t=0;t<BURN+NBLK*BLKLEN;t++){
    for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ int i=y*NX+x; uint8_t s=Ga[i]; uint32_t r=rnd();
      if(sol[i]) s=(uint8_t)(((s&7)<<3)|(s>>3));
      else { s=tab[r&1][s]; uint8_t f=(uint8_t)(((s>>3)&1)&(~s&1)&(x<8)&(((r>>1)%fden)==0)); s^=(uint8_t)(f*9); }
      Ga[i]=s; }
    memset(Gb,0,sizeof Gb);
    for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ uint8_t s=Ga[y*NX+x];
      for(int k=0;k<6;k++){ int nx,ny; vecino(x,y,k,&nx,&ny); if(ny>=0&&ny<NY) Gb[ny*NX+nx]|=(uint8_t)(((s>>k)&1)<<k); } }
    memcpy(Ga,Gb,sizeof Ga);
    if(t>=BURN){ int b=(t-BURN)/BLKLEN; 
      for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ uint8_t s=Ga[y*NX+x]; SN[b][x]+=np_[s]; SM[b][x]+=mx2[s]*0.5;
        if(x>=120&&x<180){PW[0][y]+=np_[s];PW[1][y]+=mx2[s]*0.5;} if(x>=370&&x<430){PT[0][y]+=np_[s];PT[1][y]+=mx2[s]*0.5;} } } }
  long N1=0; for(int i=0;i<NX*NY;i++) N1+=np_[Ga[i]];
  printf("[var=%d p0=%.2f F=1/%d] T0: N0=%ld N1=%ld (%s)\n",det,p0,fden,N0,N1,N0==N1?"EXACTA":"VIOLADA");
  /* geometria efectiva desde perfiles (observable independiente de DeltaP) */
  double hw,yw,ht,yt; ajuste(PW[0],PW[1],2,61,&hw,&yw); ajuste(PT[0],PT[1],18,45,&ht,&yt);
  double nw=62, nt=30; double dw=hw-nw, dt=ht-nt;
  printf("  perfil: sec.ancha h_efectiva=%.2f filas (nominal %.0f, delta=%+.2f) | garganta h_efectiva=%.2f (nominal %.0f, delta=%+.2f)\n",hw,nw,dw,ht,nt,dt);
  /* por bloque: rho(x), Q, DeltaP medido y predicho */
  int x1a=90,x1b=110,x2a=610,x2b=630; double rat[3][NBLK], meas[NBLK], ratg[NBLK]; double Qm=0,uw=0,ut=0,rho1m=0,rho2m=0;
  for(int b=0;b<NBLK;b++){
    double rho[NX]; for(int x=0;x<NX;x++) rho[x]=SN[b][x]/BLKLEN/Hc[x];
    double r1=0,r2=0; for(int x=x1a;x<x1b;x++)r1+=rho[x]/(x1b-x1a); for(int x=x2a;x<x2b;x++)r2+=rho[x]/(x2b-x2a);
    double Q=0; int nq=0; for(int x=20;x<NX-20;x++){ Q+=SM[b][x]/BLKLEN; nq++; } Q/=nq; Qm+=Q/NBLK; rho1m+=r1/NBLK; rho2m+=r2/NBLK;
    meas[b]=(r1-r2);
    for(int mode=0;mode<3;mode++){ double acc=0;                 /* mode0: delta=0 nominal; 1: delta=+1; 2: delta por perfil */
      for(int x=(x1a+x1b)/2;x<(x2a+x2b)/2;x++){ double h=Hc[x]; double del= mode==0?0 : mode==1?1 : dt+(dw-dt)*(h-nt)/(nw-nt);
        double Hh=(h+del)*H; double d=rho[x]/6.0; acc+= 12.0*nu_d(det,d)*Q/(Hh*Hh*Hh); }
      rat[mode][b]= (2*H*acc)/meas[b]; }                         /* Delta rho_n predicho = 2*H*(Delta p_a) */
    /* gradiente local en la garganta: regresion lineal de rho(x) en x in [380,420] */
    double Sx=0,Sy=0,Sxx=0,Sxy=0; int n=0; for(int x=380;x<420;x++){ Sx+=x;Sy+=rho[x];Sxx+=(double)x*x;Sxy+=x*rho[x];n++; }
    double slope=-(n*Sxy-Sx*Sy)/(n*Sxx-Sx*Sx); double hh=Hc[400]; double del=dt; double Hh=(hh+del)*H; double d=rho[400]/6.0;
    double pred=2*H*12.0*nu_d(det,d)*Q/(Hh*Hh*Hh); ratg[b]=pred/slope;
    uw+=(SM[b][50]/SN[b][50])/NBLK; ut+=(SM[b][400]/SN[b][400])/NBLK; }
  double m=0,s=0; for(int b=0;b<NBLK;b++)m+=meas[b]/NBLK; for(int b=0;b<NBLK;b++)s+=(meas[b]-m)*(meas[b]-m); s=sqrt(s/(NBLK-1)/NBLK);
  printf("  rho(x=100)=%.4f rho(x=620)=%.4f  DeltaRho medido=%.4f +- %.4f | flujo Q=%.4f | u_ancho=%.4f u_garganta=%.4f | d medio~%.3f\n",rho1m,rho2m,m,s,Qm,uw,ut,0.5*(rho1m+rho2m)/6);
  const char*nm[3]={"h nominal (delta=0)","h nominal+1 fila","h efectiva (perfil)"};
  for(int k=0;k<3;k++){ double mr=0,sr=0; for(int b=0;b<NBLK;b++)mr+=rat[k][b]/NBLK; for(int b=0;b<NBLK;b++)sr+=(rat[k][b]-mr)*(rat[k][b]-mr); sr=sqrt(sr/(NBLK-1)/NBLK);
    printf("  T4-A  pred/medido [%s] = %.3f +- %.3f\n",nm[k],mr,sr); }
  double mg=0,sg=0; for(int b=0;b<NBLK;b++)mg+=ratg[b]/NBLK; for(int b=0;b<NBLK;b++)sg+=(ratg[b]-mg)*(ratg[b]-mg); sg=sqrt(sg/(NBLK-1)/NBLK);
  printf("  T4-B  gradiente local garganta pred/medido = %.3f +- %.3f\n",mg,sg);
  /* diagnostico de simetria transversal: densidad vs y en seccion ancha, pendiente lineal normalizada */
  { double Sx=0,Sy=0,Sxx=0,Sxy=0; int n=0; for(int y=3;y<=60;y++){ double r=PW[0][y]/60.0/(BURN*0+NBLK*BLKLEN); Sx+=y;Sy+=r;Sxx+=(double)y*y;Sxy+=y*r;n++; }
    double sl=(n*Sxy-Sx*Sy)/(n*Sxx-Sx*Sx), mean=Sy/n; printf("  diag. transversal: variacion lineal de rho entre muros = %+.4f (relativa a rho medio) | u_max/u_medio perfil ancho: ver h_efectiva arriba\n",sl*57/mean); }
  return 0; }
