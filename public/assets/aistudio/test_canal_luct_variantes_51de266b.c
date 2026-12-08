/* Arnes T0-T2 con tablas de colision intercambiables. Variantes:
 0 FHP-I escrita en Z7* (quiralidad aleatoria)   1 igual, quiralidad fija (determinista)
 2 solo triples (complemento restringido)        3 solo pares frontales (x3 en Z7*)
 4 complemento literal de bits en choque frontal 5 "sumidero Celda 0": el par frontal se absorbe */
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <math.h>
#define NX 320
#define NY 64
#define STEPS 40000
#define BURN 10000
static uint8_t Ga[NX*NY], Gb[NX*NY], sol[NX*NY], tab[2][64], np_[64];
static int mx2[64], my1[64], lab[6], inv[8];
static uint32_t rs = 2463534242u;
static uint32_t rnd(void){ rs^=rs<<13; rs^=rs>>17; rs^=rs<<5; return rs; }
static int lo(int x){ return x<110?1 : x<150?1+(x-110)*16/40 : x<190?17 : x<230?17-(x-190)*16/40 : 1; }
static int mask_of(int a,int b,int c){ int m=0; if(a)m|=1<<inv[a]; if(b)m|=1<<inv[b]; if(c)m|=1<<inv[c]; return m; }
static void tablas(int v){
  static const int cx2[6]={2,1,-1,-2,-1,1}, cy1[6]={0,1,1,0,-1,-1};
  lab[0]=1; for(int k=1;k<6;k++) lab[k]=(lab[k-1]*3)%7;           /* direccion k  <->  3^k mod 7 (3 es raiz primitiva) */
  for(int k=0;k<6;k++) inv[lab[k]]=k;
  for(int s=0;s<64;s++){ tab[0][s]=tab[1][s]=(uint8_t)s; np_[s]=(uint8_t)__builtin_popcount(s); mx2[s]=my1[s]=0;
    for(int k=0;k<6;k++) if(s>>k&1){ mx2[s]+=cx2[k]; my1[s]+=cy1[k]; } }
  int pares = (v==0||v==1||v==3), triples=(v==0||v==1||v==2);
  if(pares) for(int a=1;a<=3;a++){ int s=mask_of(a,7-a,0), b=(3*a)%7, c=(5*a)%7;   /* par {a,-a} -> {3a,-3a} o {5a,-5a} */
      tab[0][s]=(uint8_t)mask_of(b,7-b,0); tab[1][s]=(uint8_t)(v==1? mask_of(b,7-b,0) : mask_of(c,7-c,0)); }
  if(triples){ int A=mask_of(1,2,4), B=mask_of(3,5,6); tab[0][A]=tab[1][A]=(uint8_t)B; tab[0][B]=tab[1][B]=(uint8_t)A; }
  if(v==4||v==5) for(int a=1;a<=3;a++){ int s=mask_of(a,7-a,0); tab[0][s]=tab[1][s]=(uint8_t)(v==4? (~s)&63 : 0); }
}
static void analiza(void){
  int vn=0,vx=0,vy=0,perm=1;
  for(int c=0;c<2;c++){ int seen[64]={0}; for(int s=0;s<64;s++){ int o=tab[c][s]; vn+=np_[o]!=np_[s]; vx+=mx2[o]!=mx2[s]; vy+=my1[o]!=my1[s]; seen[o]++; }
    for(int s=0;s<64;s++) if(seen[s]!=1) perm=0; }
  printf("  analizador de tabla: estados que violan  masa=%d  momento_x=%d  momento_y=%d (de 128) | tabla biyectiva: %s\n",vn,vx,vy,perm?"si":"NO");
}
static void vecino(int x,int y,int k,int*nx,int*ny){
  int p=y&1; static const int dy[6]={0,1,1,0,-1,-1};
  *ny=y+dy[k]; *nx= k==0?x+1 : k==3?x-1 : (k==1||k==5)?x+p : x+p-1; *nx=(*nx+NX)%NX; }
int main(int argc,char**argv){
  int v= argc>1?atoi(argv[1]):0; if(argc>2) rs=(uint32_t)atoi(argv[2])*2654435761u+12345u;
  tablas(v); printf("VARIANTE %d\n",v); analiza();
  if(v==0){ /* verificar que la tabla en Z7* coincide con la FHP-I escrita a mano */
    int ok=1; int h0[64],h1[64]; for(int s=0;s<64;s++){h0[s]=h1[s]=s;} h0[9]=18;h1[9]=36;h0[18]=36;h1[18]=9;h0[36]=9;h1[36]=18;h0[21]=h1[21]=42;h0[42]=h1[42]=21;
    for(int s=0;s<64;s++){ if(tab[0][s]!=h0[s]||tab[1][s]!=h1[s]) ok=0; }
    printf("  tabla Z7* == FHP-I manual: %s\n",ok?"IDENTICA":"distinta"); }
  for(int y=0;y<NY;y++)for(int x=0;x<NX;x++) sol[y*NX+x]=(y<lo(x)||y>63-lo(x));
  long N0=0; for(int i=0;i<NX*NY;i++){ uint8_t s=0; if(!sol[i]) for(int k=0;k<6;k++) s|=(uint8_t)(((rnd()&1023)<280)<<k); Ga[i]=s; N0+=np_[s]; }
  static double SN[NX],SM[NX],PN[NY],PM[NY]; double MY=0,MX=0; long T=0;
  for(int t=0;t<STEPS;t++){
    for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ int i=y*NX+x; uint8_t s=Ga[i]; uint32_t r=rnd();
      if(sol[i]) s=(uint8_t)(((s&7)<<3)|(s>>3));
      else { s=tab[r&1][s]; uint8_t f=(uint8_t)(((s>>3)&1)&(~s&1)&(x<8)&(((r>>1)&15)==0)); s^=(uint8_t)(f*9); }
      Ga[i]=s; }
    memset(Gb,0,sizeof Gb);
    for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ uint8_t s=Ga[y*NX+x];
      for(int k=0;k<6;k++){ int nx,ny; vecino(x,y,k,&nx,&ny); if(ny>=0&&ny<NY) Gb[ny*NX+nx]|=(uint8_t)(((s>>k)&1)<<k); } }
    memcpy(Ga,Gb,sizeof Ga);
    if(t>=BURN){ T++; for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){ uint8_t s=Ga[y*NX+x];
        SN[x]+=np_[s]; SM[x]+=mx2[s]*0.5; MX+=mx2[s]*0.5*(!sol[y*NX+x]); MY+=my1[s]*0.866*(!sol[y*NX+x]); if(x>=60&&x<100){PN[y]+=np_[s];PM[y]+=mx2[s]*0.5;} } }
  }
  long N1=0; for(int i=0;i<NX*NY;i++) N1+=np_[Ga[i]];
  printf("  T0 conservacion de particulas: inicial=%ld final=%ld  (%s, deriva %+.1f%%)\n",N0,N1,N0==N1?"EXACTA":"VIOLADA",100.0*(N1-N0)/N0);
  double Qa=SM[70]/T, Qg=SM[170]/T, ua=SM[70]/SN[70], ug=SM[170]/SN[170];
  printf("  T1 flujo garganta/ancho=%.3f | razon velocidades=%.3f (geometrica 2.067) | flujo medio Q=%.3f\n",Qg/Qa,ug/ua,Qa);
  double S[5]={0},B3[3]={0},um=0,nm=0; for(int y=2;y<NY-2;y++){ double u=PN[y]>0?PM[y]/PN[y]:0,w=y; for(int p=0;p<5;p++)S[p]+=pow(w,p); B3[0]+=u;B3[1]+=u*w;B3[2]+=u*w*w; um+=PM[y]; nm+=PN[y]; }
  double M[3][4]={{S[0],S[1],S[2],B3[0]},{S[1],S[2],S[3],B3[1]},{S[2],S[3],S[4],B3[2]}};
  for(int i=0;i<3;i++) for(int j=i+1;j<3;j++){ double f=M[j][i]/M[i][i]; for(int k=i;k<4;k++)M[j][k]-=f*M[i][k]; }
  double c2=M[2][3]/M[2][2], b2=(M[1][3]-M[1][2]*c2)/M[1][1], a2=(M[0][3]-M[0][1]*b2-M[0][2]*c2)/M[0][0];
  double ss=0,st=0,mean=0; int n=0; for(int y=2;y<NY-2;y++){ mean+=PN[y]>0?PM[y]/PN[y]:0; n++; } mean/=n;
  for(int y=2;y<NY-2;y++){ double u=PN[y]>0?PM[y]/PN[y]:0,f=a2+b2*y+c2*y*y; ss+=(u-f)*(u-f); st+=(u-mean)*(u-mean); }
  double ym=-b2/(2*c2), umax=a2+b2*ym+c2*ym*ym;
  printf("  T2 perfil: R2 parabola=%.4f | u_max/u_medio=%.3f (Poiseuille 1.5) | momento transversal medio/momento longitudinal=%+.4f\n",1-ss/st,umax/(um/(nm>0?nm:1)),MY/(MX!=0?MX:1));
  return 0; }
