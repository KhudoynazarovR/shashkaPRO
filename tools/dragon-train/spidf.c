/* spidf.c <baho.w[+tarmoq.nn]> <urug'> <soniya> <tugun> <idf.txt> — 780 IDF holatidan (0-6 ta aralash yurishdan keyin) Dragon — Dragon o'yinlari; chiqish: natija navbat 32-katak n  dan:ga:urilgan:baho... (baho oq nuqtai nazaridan, 9999 — hisoblanmagan); train2.c o'qiydi */
#define NOMAIN
#include "../../engine/dragon2.c"
static int SB[1000][32],SS[1000],NS;
int main(int c,char**v){init();inittri();for(int r=0;r<8;r++)road|=1u<<(r*4+(r>>1));char nm[500],*pl=strchr(strcpy(nm,v[1]),'+');if(pl)*pl++=0;if(!loadw(nm))return 1;if(pl&&!loadnn(pl))return 2;inittb("tb5.wld");unsigned sd=strtoul(v[2],0,10);double lim=atof(v[3]);NLIM=atoi(v[4]);
 FILE*f=fopen(v[5],"r");char bd[40];while(NS<1000&&fscanf(f,"%d %39s",&SS[NS],bd)==2){for(int i=0;i<32;i++)SB[NS][i]=bd[i]-'0';NS++;}fclose(f);
 for(unsigned i=0;i<sd*997+7;i++)rnd();TM=(1<<16)-1;TT=aligned_alloc(64,(TM+1)*4*sizeof(TE));memset(TT,0,(TM+1)*4*sizeof(TE));u64 N0=NLIM;
 struct timespec A,B;clock_gettime(CLOCK_MONOTONIC,&A);int ng=0,w=0,l=0;
 for(;;){clock_gettime(CLOCK_MONOTONIC,&B);if(B.tv_sec-A.tv_sec>lim)break;int z=rnd()%NS;Pos p=fromarr(SB[z],SS[z]),q;int np=rnd()%7,ok=1,ev,d;Mv m[128],t;
  for(int i=0;i<np;i++){int n=gen(&p,m);if(!n){ok=0;break;}if(n==1||rnd()%2)t=m[rnd()%n];else{NLIM=3000;t=think(&p,1,40,&ev,&d);NLIM=N0;}domove(&p,&t,&q);p=q;}
  if(!ok||!gen(&p,m))continue;p.rev=0;NLIM=20000;t=think(&p,1,40,&ev,&d);NLIM=N0;if(abs(ev)>130)continue;
  Pos st=p;static char L[8192];int o=0,k=0,res=9;static u64 H[300];
  for(;k<240;k++){int n=gen(&p,m);if(!n||!(p.w&&p.b)){res=-p.s;break;}if(PC(p.w|p.b)<=5){int x=tbprobe(&p);if(x<2){res=x*p.s;break;}}if(p.rev>=30){res=0;break;}int rp=0;for(int i=k-2;i>=0&&i>=k-p.rev;i-=2)if(H[i]==p.h)rp++;if(rp>=2){res=0;break;}H[k]=p.h;
   int sv=9999;if(n==1)t=m[0];else{NLIM=N0/2+rnd()%N0;t=think(&p,1,40,&ev,&d);if(abs(ev)>700&&k>10){res=(ev>0?1:-1)*p.s;break;}sv=ev*p.s;}
   o+=sprintf(L+o," %d:%d:%u:%d",t.from,t.to,t.cap,sv);domove(&p,&t,&q);p=q;}
  if(res==9)res=0;w+=res>0;l+=res<0;printf("%d %d ",res,st.s);for(int i=0;i<32;i++)putchar((st.w>>i&1)?((st.k>>i&1)?'2':'1'):(st.b>>i&1)?((st.k>>i&1)?'4':'3'):'0');printf(" %d%s\n",k,L);ng++;}
 fprintf(stderr,"%d oyin, oq %d qora %d\n",ng,w,l);return 0;}
