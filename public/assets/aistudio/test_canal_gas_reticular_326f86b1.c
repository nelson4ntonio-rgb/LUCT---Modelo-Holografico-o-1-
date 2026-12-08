/* Canal con estrechamiento: gas reticular FHP-I (6 canales/nodo, 1 bit por direccion).
   Colision = tabla de 64 entradas (LUT); muros = rebote (inversion de bits); fuerza solo en zona de bomba. */
#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include <math.h>
#define NX 320
#define NY 64
#define STEPS 40000
#define BURN 10000
static uint8_t Ga[NX*NY], Gb[NX*NY], sol[NX*NY], tab[2][64], np_[64];
static int mx2[64];                       /* 2 * momento_x de cada configuracion */
static uint32_t rs = 2463534242u;
static uint32_t rnd(void){ rs^=rs<<13; rs^=rs>>17; rs^=rs<<5; return rs; }
static int lo(int x){ return x<110?1 : x<150?1+(x-110)*16/40 : x<190?17 : x<230?17-(x-190)*16/40 : 1; }
static void tablas(void){
  static const int cx2[6]={2,1,-1,-2,-1,1};
  for(int s=0;s<64;s++){ tab[0][s]=tab[1][s]=(uint8_t)s; np_[s]=(uint8_t)__builtin_popcount(s); mx2[s]=0;
    for(int k=0;k<6;k++) if(s>>k&1) mx2[s]+=cx2[k]; }
  tab[0][9]=18; tab[1][9]=36; tab[0][18]=36; tab[1][18]=9; tab[0][36]=9; tab[1][36]=18;   /* choques frontales +-60 grados */
  tab[0][21]=tab[1][21]=42; tab[0][42]=tab[1][42]=21;                                    /* triple simetrico */
}
static void vecino(int x,int y,int k,int*nx,int*ny){
  int p=y&1; static const int dy[6]={0,1,1,0,-1,-1};
  *ny=y+dy[k]; *nx= k==0?x+1 : k==3?x-1 : (k==1||k==5)?x+p : x+p-1;
  *nx=(*nx+NX)%NX;
}
int main(void){
  tablas();
  for(int y=0;y<NY;y++)for(int x=0;x<NX;x++) sol[y*NX+x]= (y<lo(x)||y>63-lo(x));
  long N0=0; for(int i=0;i<NX*NY;i++){ uint8_t s=0; if(!sol[i]) for(int k=0;k<6;k++) s|=(uint8_t)(((rnd()&1023)<280)<<k); Ga[i]=s; N0+=np_[s]; }
  static double SN[NX], SM[NX], PN[NY], PM[NY]; long T=0;
  for(int t=0;t<STEPS;t++){
    for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ int i=y*NX+x; uint8_t s=Ga[i]; uint32_t r=rnd();
      if(sol[i]) s=(uint8_t)(((s&7)<<3)|(s>>3));                       /* rebote: no deslizamiento */
      else { s=tab[r&1][s];
             uint8_t f=(uint8_t)(((s>>3)&1)&(~s&1)&(x<8)&(((r>>1)&15)==0)); s^=(uint8_t)(f*9); }  /* bomba */
      Ga[i]=s; }
    memset(Gb,0,sizeof Gb);
    for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ uint8_t s=Ga[y*NX+x];
      for(int k=0;k<6;k++){ int nx,ny; vecino(x,y,k,&nx,&ny); if(ny>=0&&ny<NY) Gb[ny*NX+nx]|=(uint8_t)(((s>>k)&1)<<k); } }
    memcpy(Ga,Gb,sizeof Ga);
    if(t>=BURN){ T++; for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ uint8_t s=Ga[y*NX+x];
        SN[x]+=np_[s]; SM[x]+=mx2[s]*0.5; if(x>=60&&x<100){PN[y]+=np_[s];PM[y]+=mx2[s]*0.5;} } }
  }
  long N1=0; for(int i=0;i<NX*NY;i++) N1+=np_[Ga[i]];
  printf("Conservacion de particulas: inicial=%ld final=%ld (%s)\n",N0,N1,N0==N1?"EXACTA":"VIOLADA");
  int cols[]={30,70,100,170,210,270}; double Q0=0,u0=0,r0=0,h0=0;
  printf("  x    h(filas)  rho/nodo   u_medio   Q=flujo_masa\n");
  for(int c=0;c<6;c++){ int x=cols[c],h=63-2*lo(x)+1; double rho=SN[x]/T/h, u=SM[x]/SN[x], Q=SM[x]/T;
    printf("%4d  %5d    %.4f   %.5f   %.4f\n",x,h,rho,u,Q); if(c==1){Q0=Q;u0=u;r0=rho;h0=h;} 
    if(c==3){ printf("  -> razon velocidades garganta/ancho = %.3f | razon geometrica h_ancho/h_garganta = %.3f | razon rho_ancho/rho_garganta = %.4f\n",u/u0,h0/h,r0/rho);
              printf("  -> flujo Q garganta/ancho = %.3f (continuidad => 1)\n",Q/Q0); } }
  /* perfil en seccion ancha: ajuste cuadratico u(y)=a+by+cy^2 y cociente u_max/u_medio */
  double S[5]={0},B3[3]={0}; double um=0,nm=0; for(int y=2;y<NY-2;y++){ double u=PM[y]/PN[y],w=y; for(int p=0;p<5;p++)S[p]+=pow(w,p); B3[0]+=u;B3[1]+=u*w;B3[2]+=u*w*w; um+=PM[y]; nm+=PN[y]; }
  double M[3][4]={{S[0],S[1],S[2],B3[0]},{S[1],S[2],S[3],B3[1]},{S[2],S[3],S[4],B3[2]}};
  for(int i=0;i<3;i++){ for(int j=i+1;j<3;j++){ double f=M[j][i]/M[i][i]; for(int k=i;k<4;k++)M[j][k]-=f*M[i][k]; } }
  double c2=M[2][3]/M[2][2], b2=(M[1][3]-M[1][2]*c2)/M[1][1], a2=(M[0][3]-M[0][1]*b2-M[0][2]*c2)/M[0][0];
  double ss=0,st=0,mean=0; int n=0; for(int y=2;y<NY-2;y++){mean+=PM[y]/PN[y];n++;} mean/=n;
  for(int y=2;y<NY-2;y++){ double u=PM[y]/PN[y],f=a2+b2*y+c2*y*y; ss+=(u-f)*(u-f); st+=(u-mean)*(u-mean); }
  double ymax=-b2/(2*c2), umax=a2+b2*ymax+c2*ymax*ymax;
  printf("Perfil seccion ancha: R2 ajuste parabolico=%.4f | u_max/u_medio(masa)=%.3f (Poiseuille entre placas = 1.5)\n",1-ss/st,umax/(um/nm));
  return 0; }
