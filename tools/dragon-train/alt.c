#define NOMAIN
#include "../../engine/dragon2.c"
/* alt <baho.w> <asosiy tugun> <boshqa yurish tuguni> <chegara>: har qatorda "rang 32katak"; javob: eng yaxshi yurishga chegara ichida yaqin yurishlar "dan:ga:urilgan:baho" */
int main(int c,char**v){init();inittri();for(int r=0;r<8;r++)road|=1u<<(r*4+(r>>1));if(!loadw(v[1]))return 1;inittb("tb5.wld");u64 A=atoll(v[2]),B=atoll(v[3]);int M=atoi(v[4]);TM=(1<<18)-1;TT=aligned_alloc(64,(TM+1)*4*sizeof(TE));memset(TT,0,(TM+1)*4*sizeof(TE));
 int s;char t[40];while(scanf("%d %39s",&s,t)==2){int b[32];for(int i=0;i<32;i++)b[i]=t[i]-'0';Pos p=fromarr(b,s),q;Mv m[128];int n=gen(&p,m),ev,d;NLIM=A;Mv k=think(&p,1,60,&ev,&d);printf("%d %d:%d:%u:%d",d,k.from,k.to,k.cap,ev);
  if(B)for(int i=0;i<n;i++){if(m[i].from==k.from&&m[i].to==k.to&&m[i].cap==k.cap)continue;domove(&p,&m[i],&q);STOP=0;NODES=0;NLIM=B;HS[0]=p.h;int x=0;for(int D=d>10?d-6:d;D<=d;D+=2){x=-search(&q,-(ev+40),-(ev-M-1),D-1,1,1);if(STOP||x<ev-M)break;}if(!STOP&&x>=ev-M)printf(" %d:%d:%u:%d",m[i].from,m[i].to,m[i].cap,x);}
  printf("\n");fflush(stdout);}}
