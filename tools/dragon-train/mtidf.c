/* mtidf.c <A.w[+A.nn]> <B.w[+B.nn]> (oxiriga @LZM=60,PCM=30 kabi sozlama qo'shsa bo'ladi) <urug'> <soniya> <tugun | t<ms> | c<ms>:<qo'shimcha ms>> <idf.txt> — ikki baholashni IDF holatlarida o'ynatadi, har boshlanish ikki rangda; natija A tomonidan: + = - */
#define NOMAIN
#ifndef ENG
#define ENG "../../engine/dragon2.c"
#endif
#include ENG
static int SB[1000][32],SS[1000],NS;static i16 W2[2][NP][NT][2];static int X2[2][NX][2];static TE*T2[2];static int H2[2][2][32][32];
static Net*N2[2];static double SEC=1;static int PR[2][5],DV[2][3]={{32,32,32},{32,32,32}};static double CKB=0,CI=0,CK[2],USED[2];static long NM;
/* soat rejimi: lidraughts.js dagi vaqt taqsimoti (T1 — 16+ dona, T2 — 10-15, T3 — kam) */
static double clk(int k,int pc){double u=CKB/60,my=CK[k],net=.35*u,s=my/DV[k][pc>=16?0:pc>=10?1:2]+(CI-net)*.8,m=(my-net)/6;if(s>m)s=m;return s<.0004?.0004:s;}
static int ON=-1;static void sw(int k){if(ON==k)return;if(ON>=0)memcpy(H2[ON],HI,sizeof HI);memcpy(WI,W2[k],sizeof WI);memcpy(XI,X2[k],sizeof XI);memcpy(HI,H2[k],sizeof HI);TT=T2[k];NN=N2[k];LZM=PR[k][0];PCM=PR[k][1];PCD=PR[k][2];LMRB=PR[k][3];PCR=PR[k][4];ON=k;}
int main(int c,char**v){init();inittri();for(int r=0;r<8;r++)road|=1u<<(r*4+(r>>1));TM=(1<<16)-1;for(int k=0;k<2;k++){char nm[500],*c,*g=strchr(strcpy(nm,v[1+k]),'@'),*g_=g?g+1:NULL;if(g_)for(int i=0;i<3;i++){char K3[4]={'T','1'+i,'=',0},*h=strstr(g_,K3);if(h)DV[k][i]=atoi(h+3);}int df[5]={LZM,PCM,PCD,LMRB,PCR};memcpy(PR[k],df,sizeof df);if(g){*g++=0;const char*K[5]={"LZM","PCM","PCD","LMRB","PCR"};for(int i=0;i<5;i++){char*h=strstr(g,K[i]);if(h)PR[k][i]=atoi(h+strlen(K[i])+1);}}c=strchr(nm,'+');if(c)*c++=0;if(!loadw(nm))return 1;NN=NULL;if(c&&!loadnn(c))return 2;N2[k]=NN;memcpy(W2[k],WI,sizeof WI);memcpy(X2[k],XI,sizeof XI);T2[k]=aligned_alloc(64,(TM+1)*4*sizeof(TE));memset(T2[k],0,(TM+1)*4*sizeof(TE));}
 inittb("tb5.wld");double lim=atof(v[4]);if(v[5][0]=='c'){CKB=atof(v[5]+1)/1000;CI=atof(strchr(v[5],':')+1)/1000;SEC=.01;NLIM=0;}else if(v[5][0]=='t'){SEC=atof(v[5]+1)/1000;NLIM=0;}else NLIM=atoi(v[5]);FILE*f=fopen(v[6],"r");char bd[40];while(NS<1000&&fscanf(f,"%d %39s",&SS[NS],bd)==2){for(int i=0;i<32;i++)SB[NS][i]=bd[i]-'0';NS++;}
 for(int i=0;i<atoi(v[3])*997+7;i++)rnd();struct timespec A,B;clock_gettime(CLOCK_MONOTONIC,&A);int R[3]={0},ev,d;Mv m[128],t;
 for(;;){clock_gettime(CLOCK_MONOTONIC,&B);if(B.tv_sec-A.tv_sec>lim)break;int z=rnd()%NS;Pos s=fromarr(SB[z],SS[z]),q;int ok=1;for(int i=0,np=rnd()%4;i<np;i++){int n=gen(&s,m);if(!n){ok=0;break;}domove(&s,&m[rnd()%n],&q);s=q;}if(!ok||!gen(&s,m))continue;s.rev=0;sw(0);t=think(&s,SEC,40,&ev,&d);if(abs(ev)>90)continue;sw(1);t=think(&s,SEC,40,&ev,&d);if(abs(ev)>90)continue;
  for(int me=1;me>=-1;me-=2){Pos p=s;int res=0;CK[0]=CK[1]=CKB;static u64 H[300];for(int k=0;k<240;k++){int n=gen(&p,m);if(!n||!(p.w&&p.b)){res=-p.s;break;}if(PC(p.w|p.b)<=5){int x=tbprobe(&p);if(x<2){res=x*p.s;break;}}if(p.rev>=30)break;int rp=0;for(int i=k-2;i>=0&&i>=k-p.rev;i-=2)if(H[i]==p.h)rp++;if(rp>=2)break;H[k]=p.h;if(n==1)t=m[0];else{int w=p.s==me?0:1;sw(w);if(CKB>0){t=think(&p,clk(w,PC(p.w|p.b)),40,&ev,&d);double e=el();CK[w]+=CI-e;USED[w]+=e;NM++;if(CK[w]<=0){res=-p.s;break;}}else t=think(&p,SEC,40,&ev,&d);}domove(&p,&t,&q);p=q;}R[res*me>0?0:res?2:1]++;}}
 if(CKB>0)fprintf(stderr,"vaqt: A %.1f B %.1f (jami soniya)\n",USED[0],USED[1]);printf("%d %d %d\n",R[0],R[1],R[2]);return 0;}
