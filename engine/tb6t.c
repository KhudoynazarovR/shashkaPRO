/* tb6t.c — to'liq 6 donali endshpil bazasi (yutuq/durang/mag'lubiyat, 2 bit, faqat oq yuradigan holat; qora yuradigani — aylantirilgani). dragon2.c qoidalari va tb5.wld ustiga quriladi.
   gcc -O3 -march=native -pthread -o tb6t.bin tb6t.c -lm ; ./tb6t.bin <oqim> <chiqish>   (engine papkasida)
   ./tb6t.bin <oqim> sinov5 — xuddi shu usulda 5 donali bazani yasab, tb5.wld bilan to'liq solishtiradi */
#define NOMAIN
#include "dragon2.c"
static int TN=6,NT_;static u32*CM[33][7];static u64 cmb(int n,int k){return CB[n][k];}
static void combs(int n,int k){u64 N=cmb(n,k),j=0;u32*a=malloc((N?N:1)*4);if(!k){a[0]=0;CM[n][k]=a;return;}u64 m=(1ull<<k)-1,L=1ull<<n;while(m<L){a[j++]=(u32)m;u64 c=m&-m,r=m+c;m=(((r^m)>>2)/c)|r;}CM[n][k]=a;}
typedef struct{int a,b,c,d;u64 n,o;u8*v;u64*q,*z;}SL;static SL S[200];static int NS_;static int ID[7][7][7][7];static u8*PK;static u64 TOT;
static inline u64 ix(const SL*s,u32 w,u32 b,u32 k){return ((rk6(w&~k)*CB[32][s->b]+rk6(w&k))*CB[28][s->c]+rk6((b&~k)>>4))*CB[32][s->d]+rk6(b&k);}
static inline SL*of(u32 w,u32 b,u32 k){return &S[ID[PC(w&~k)][PC(w&k)][PC(b&~k)][PC(b&k)]];}
static inline int pos(const SL*s,u64 i,Pos*p){u64 D=CB[32][s->d],C=CB[28][s->c],B=CB[32][s->b];u32 bk=CM[32][s->d][i%D];i/=D;u32 bm=CM[28][s->c][i%C]<<4;i/=C;u32 wk=CM[32][s->b][i%B],wm=CM[28][s->a][i/B];if((bk&bm)|(wk&wm)|((bk|bm)&(wk|wm)))return 0;p->w=wk|wm;p->b=bk|bm;p->k=wk|bk;p->s=1;p->rev=0;p->h=0;return 1;}
/* q — navbati qora; natija yuradigan (qora) tomonga: 1 yutuq 2 mag'lubiyat 0 noma'lum/durang */
static inline int look(const Pos*q){if(!q->b)return 2;if(PC(q->w|q->b)<TN){int t=tbprobe(q);return t==1?1:t==-1?2:0;}u32 w=rev32(q->b),b=rev32(q->w),k=rev32(q->k);SL*s=of(w,b,k);u64 i=ix(s,w,b,k);if(s->v)return s->v[i];i+=s->o;return PK[i>>2]>>((i&3)*2)&3;}
static int eval1(const Pos*p){Mv m[128];Pos q;int n=gen(p,m),all=1;if(!n)return 2;for(int i=0;i<n;i++){domove(p,&m[i],&q);int v=look(&q);if(v==2)return 1;if(v!=1)all=0;}return all?2:0;}
static void mark(SL*f,u32 w,u32 b,u32 k){u32 W=rev32(b),B=rev32(w),K=rev32(k);u64 i=ix(f,W,B,K);if(!f->v[i])__atomic_fetch_or(&f->z[i>>6],1ull<<(i&63),__ATOMIC_RELAXED);}
/* p (oq yuradi) hal bo'ldi: undan oldin qora tinch yurgan holatlar qayta ko'riladi */
static void preds(SL*f,const Pos*p){u32 occ=p->w|p->b;for(u32 x=p->b;x;x&=x-1){int t=LS(x);u32 T=1u<<t;if(p->k&T){for(int d=0;d<4;d++)for(int j=0;j<RAYN[t][d];j++){int g=RAY[t][d][j];if(occ>>g&1)break;mark(f,p->w,(p->b^T)|1u<<g,(p->k^T)|1u<<g);}}
  else for(u32 y=(UR(T)|UL(T))&~occ;y;y&=y-1)mark(f,p->w,(p->b^T)|(y&-y),p->k);}}
static SL*CA,*CF;static int FIRST;static u64 CUR;static long NEWC;
static void*wk_(void*x){long nw=0;for(;;){u64 a=__atomic_fetch_add(&CUR,1<<16,__ATOMIC_RELAXED);if(a>=CA->n)break;u64 e=a+(1<<16);if(e>CA->n)e=CA->n;Pos p;
  if(FIRST){for(u64 i=a;i<e;i++){if(!pos(CA,i,&p)){CA->v[i]=3;continue;}int v=eval1(&p);if(v){CA->v[i]=v;nw++;preds(CF,&p);}}}
  else for(u64 j=a>>6;j<(e+63)>>6;j++){u64 m=CA->q[j];CA->q[j]=0;for(;m;m&=m-1){u64 i=j*64+__builtin_ctzll(m);if(CA->v[i]||!pos(CA,i,&p))continue;int v=eval1(&p);if(v){CA->v[i]=v;nw++;preds(CF,&p);}}}}
  __atomic_fetch_add(&NEWC,nw,__ATOMIC_RELAXED);return NULL;}
static void par(void){pthread_t t[64];CUR=0;for(int i=0;i<NT_;i++)pthread_create(&t[i],0,wk_,0);for(int i=0;i<NT_;i++)pthread_join(t[i],0);}
static void solve(SL*a,SL*b){SL*L[2]={a,b};int nn=a==b?1:2;for(int i=0;i<nn;i++){SL*s=L[i];s->v=calloc(s->n,1);s->q=calloc(s->n/64+1,8);s->z=calloc(s->n/64+1,8);if(!s->v||!s->q||!s->z){puts("xotira");exit(3);}}
  for(int r=0;;r++){NEWC=0;for(int i=0;i<nn;i++){CA=L[i];CF=L[nn-1-i];FIRST=!r;if(r){/* navbatni almashtirish */u64*t=CA->q;CA->q=CA->z;CA->z=t;}par();}if(!NEWC&&r>1)break;}
  for(int i=0;i<nn;i++){SL*s=L[i];for(u64 j=0;j<s->n;j++){u64 k=s->o+j;PK[k>>2]|=s->v[j]<<((k&3)*2);}free(s->v);free(s->q);free(s->z);s->v=NULL;}}
int main(int c,char**v){init();inittri();inittb("tb5.wld");if(!TB){puts("tb5.wld yo'q");return 1;}NT_=atoi(v[1]);int t5=!strcmp(v[2],"sinov5");if(t5)TN=5;for(int k=0;k<7;k++){combs(28,k);combs(32,k);}
 for(int a=0;a<=TN;a++)for(int b=0;a+b<=TN;b++)for(int e=0;a+b+e<=TN;e++){int d=TN-a-b-e;if(!(a+b)||!(e+d))continue;SL*s=&S[NS_];ID[a][b][e][d]=NS_++;s->a=a;s->b=b;s->c=e;s->d=d;s->n=CB[28][a]*CB[32][b]*CB[28][e]*CB[32][d];s->o=TOT;TOT+=(s->n+3)/4*4;}
 PK=calloc(TOT/4,1);if(!PK)return 3;printf("%d bo'lak, %.0f MB\n",NS_,TOT/4e6);struct timespec A,B;clock_gettime(CLOCK_MONOTONIC,&A);
 for(int men=0;men<=TN;men++)for(int i=0;i<NS_;i++){SL*s=&S[i];if(s->a+s->c!=men)continue;int j=ID[s->c][s->d][s->a][s->b];if(j<i)continue;solve(s,&S[j]);clock_gettime(CLOCK_MONOTONIC,&B);printf("W%d%dB%d%d %.0fs\n",s->a,s->b,s->c,s->d,(double)(B.tv_sec-A.tv_sec));fflush(stdout);}
 if(t5){u64 n=0,x=0;for(int i=0;i<NS_;i++)for(u64 j=0;j<S[i].n;j++){Pos p;if(!pos(&S[i],j,&p))continue;u64 k=S[i].o+j;int a=PK[k>>2]>>((k&3)*2)&3,t=tbprobe(&p);if(a!=(t==1?1:t==-1?2:0))x++;n++;}printf("SINOV: %llu holat, farq %llu\n",(unsigned long long)n,(unsigned long long)x);return x?2:0;}
 FILE*f=fopen(v[2],"wb");if(!f||fwrite(PK,1,TOT/4,f)!=TOT/4||fclose(f))return 4;printf("yozildi %s\n",v[2]);return 0;}
