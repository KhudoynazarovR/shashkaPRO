/* barg.c <baho.w[+tarmoq.nn]> <urug'> <soniya> <belgi tuguni> <idf.txt> > fayl — qidiruvda uchraydigan holatlar: o'yin yo'lidan 0-4 ta tasodifiy yurish, keyin qidiruv bahosi. Chiqish: 16 baytli yozuv (w,b,k,navbat,dona,maqsad u16) */
#ifndef ENG
#define ENG "../../engine/dragon2.c"
#endif
#define NOMAIN
#include ENG
typedef struct{u32 w,b,k;signed char s;u8 pc;u16 r;}S;
int main(int c,char**v){init();inittri();for(int r=0;r<8;r++)road|=1u<<(r*4+(r>>1));char nm[500],*pl=strchr(strcpy(nm,v[1]),'+');if(pl)*pl++=0;if(!loadw(nm))return 1;if(pl&&!loadnn(pl))return 2;inittb("tb5.wld");double lim=atof(v[3]);int LN=atoi(v[4]);
 static int SB[1000][32],SS[1000],NS=0;FILE*f=fopen(v[5],"r");char bd[40];while(NS<1000&&fscanf(f,"%d %39s",&SS[NS],bd)==2){for(int i=0;i<32;i++)SB[NS][i]=bd[i]-'0';NS++;}fclose(f);
 for(int i=0;i<atoi(v[2])*13+7;i++)rnd();TM=(1<<16)-1;TT=aligned_alloc(64,(TM+1)*4*sizeof(TE));memset(TT,0,(TM+1)*4*sizeof(TE));struct timespec A,B;clock_gettime(CLOCK_MONOTONIC,&A);Mv m[128],t;int ev,d;long n=0;
 for(;;){clock_gettime(CLOCK_MONOTONIC,&B);if(B.tv_sec-A.tv_sec>lim)break;int z=rnd()%NS;Pos p=fromarr(SB[z],SS[z]),q;
  for(int k=0;k<90;k++){int g=gen(&p,m);if(!g||PC(p.w|p.b)<=5||p.rev>16)break;if(g==1||rnd()%8==0)t=m[rnd()%g];else{NLIM=2500;t=think(&p,1,40,&ev,&d);if(abs(ev)>900)break;}domove(&p,&t,&q);p=q;
   for(int w=0;w<2;w++){Pos s=p;int ok=1,L=rnd()%5;for(int i=0;i<L;i++){int h=gen(&s,m);if(!h){ok=0;break;}domove(&s,&m[rnd()%h],&q);s=q;}if(!ok||PC(s.w|s.b)<=5||!s.w||!s.b||cancap(&s,s.s)||!gen(&s,m))continue;s.rev=0;NLIM=LN;think(&s,1,40,&ev,&d);if(ev>2000)ev=2000;if(ev<-2000)ev=-2000;S o={s.w,s.b,s.k,s.s,PC(s.w|s.b),(u16)(60000/(1+exp(-ev*s.s/130.))+.5)};fwrite(&o,16,1,stdout);n++;}}}
 fprintf(stderr,"%ld namuna\n",n);return 0;}
