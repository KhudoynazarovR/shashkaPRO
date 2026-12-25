#define NOMAIN
#include "../../engine/dragon2.c"
int main(int c,char**v){init();inittri();for(int r=0;r<8;r++)road|=1u<<(r*4+(r>>1));if(!loadw(v[1]))return 1;inittb("tb5.wld");int seed=atoi(v[2]);double lim=atof(v[3]);NLIM=atoi(v[4]);for(int i=0;i<seed*1000+7;i++)rnd();TM=(1<<15)-1;TT=aligned_alloc(64,(TM+1)*4*sizeof(TE));memset(TT,0,(TM+1)*4*sizeof(TE));
 struct timespec A,B;clock_gettime(CLOCK_MONOTONIC,&A);int ng=0;
 for(;;){clock_gettime(CLOCK_MONOTONIC,&B);if(B.tv_sec-A.tv_sec>lim)break;int b[32];for(int i=0;i<32;i++)b[i]=i<12?1:i>=20?3:0;Pos p=fromarr(b,1),q;int np=6+rnd()%7,ok=1;Mv m[128];for(int i=0;i<np;i++){int n=gen(&p,m);if(!n){ok=0;break;}domove(&p,&m[rnd()%n],&q);p=q;}if(!ok||!gen(&p,m))continue;p.rev=0;
  int ev,d;Mv t=think(&p,1,12,&ev,&d);if(abs(ev)>120)continue;
  Pos st=p;static char L[8192];int o=0,k=0,res=9;u64 H[300];
  for(;k<240;k++){int n=gen(&p,m);if(!n){res=-p.s;break;}if(!(p.w&&p.b)){res=-p.s;break;}if(PC(p.w|p.b)<=5){int z=tbprobe(&p);if(z<2){res=z*p.s;break;}}if(p.rev>=30){res=0;break;}int rp=0;for(int i=k-2;i>=0&&i>=k-p.rev;i-=2)if(H[i]==p.h)rp++;if(rp>=2){res=0;break;}H[k]=p.h;
   if(n==1)t=m[0];else t=think(&p,1,40,&ev,&d);
   /* yo'lni tiklash shart emas: dan,ga va urilganlar soni bilan yoziladi */
   o+=sprintf(L+o," %d:%d:%u",t.from,t.to,t.cap);domove(&p,&t,&q);p=q;}
  if(res==9)res=0;printf("%d %d ",res,st.s);for(int i=0;i<32;i++)putchar((st.w>>i&1)?((st.k>>i&1)?'2':'1'):(st.b>>i&1)?((st.k>>i&1)?'4':'3'):'0');printf(" %d%s\n",k,L);ng++;}
 fprintf(stderr,"%d oyin\n",ng);}
