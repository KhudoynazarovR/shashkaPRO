/* dragon2.c — Dragon dvigateli, 2-avlod (rus shashkasi).
   Bitli doska, PVS + LMR + ProbCut, 4-uyali xesh, endshpil bazasi qidiruv ichida, naqshli baho (partiyalardan o'rgatilgan).
   Protokol eski dragon.c bilan bir xil: "7 h" maslahat, "8 d" chuqurlik, "9 0" yangi o'yin, "<rang> <soniya>" + 32 katak.
   "6 <n>" — n ta oqimda hisoblash (1..8, sukut 1). "10 <soniya>" (oq) / "11 <soniya>" (qora) + 32 katak — raqib vaqtida o'ylash:
   javob yozilmaydi, xesh to'ladi, keyingi buyruq kelishi bilan to'xtaydi.
   "12 <k>" — keyingi bitta so'rovga (tahlil taxtasi uchun) javob oxiriga qo'shiladi: ko'rilgan holatlar soni, ildizning baza javobi, davomi oxiridagi baza javobi (2 — noma'lum),
   davomi uzunligi va k tagacha yurish (dan ga urilganlar; 0..31). Shu so'rov yangi buyruq kelishi bilan to'xtab, topganini aytadi.
   Javob: 7-c 7-r (dan) 7-c 7-r (ga) urish baho chuqurlik urilganlar(bit) */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <time.h>
#include <math.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <fcntl.h>
#include <unistd.h>
#include <poll.h>
#include <pthread.h>
#ifdef __AVX2__
#include <immintrin.h>
#endif
typedef uint32_t u32; typedef uint64_t u64; typedef uint16_t u16; typedef int16_t i16; typedef uint8_t u8;
#define PC __builtin_popcount
#define LS __builtin_ctz
#define EVEN 0x0F0F0F0Fu
#define ODD 0xF0F0F0F0u
#define NL 0xEEEEEEEEu
#define NR 0x77777777u
static inline u32 UR(u32 x){return ((x&EVEN)<<4)|((x&ODD&NR)<<5);}
static inline u32 UL(u32 x){return ((x&EVEN&NL)<<3)|((x&ODD)<<4);}
static inline u32 DR(u32 x){return ((x&EVEN)>>4)|((x&ODD&NR)>>3);}
static inline u32 DL(u32 x){return ((x&EVEN&NL)>>5)|((x&ODD)>>4);}
#define TOP 0xF0000000u
#define BOT 0x0000000Fu
typedef struct { u32 w,b,k; int s; int rev; u64 h; } Pos;          /* s: +1 oq, -1 qora */
typedef struct { u8 from,to,n,prom; u32 cap; } Mv;
static int RAY[32][4][8], RAYN[32][4];
static u64 ZM[2][32],ZK[2][32],ZS;
static u64 rnd(void){static u64 s=88172645463325252ULL;s^=s<<13;s^=s>>7;s^=s<<17;return s*2685821657736338717ULL;}
static void init(void){
  static const int dr[4]={1,1,-1,-1},dc[4]={1,-1,1,-1};
  for(int i=0;i<32;i++)for(int d=0;d<4;d++){int r=i>>2,c=(i&3)*2+(r&1),n=0;for(;;){r+=dr[d];c+=dc[d];if(r<0||r>7||c<0||c>7)break;RAY[i][d][n++]=r*4+(c>>1);}RAYN[i][d]=n;}
  for(int a=0;a<2;a++)for(int i=0;i<32;i++){ZM[a][i]=rnd();ZK[a][i]=rnd();}ZS=rnd();
}
static u64 hashp(const Pos*p){u64 h=p->s>0?ZS:0;for(u32 x=p->w;x;x&=x-1){int i=LS(x);h^=(p->k>>i&1)?ZK[0][i]:ZM[0][i];}for(u32 x=p->b;x;x&=x-1){int i=LS(x);h^=(p->k>>i&1)?ZK[1][i]:ZM[1][i];}return h;}
/* ---------- yurishlar ---------- */
static void addcap(Mv*m,int*n,int from,int to,u32 cap,int prom){
  for(int i=0;i<*n;i++)if(m[i].from==from&&m[i].to==to&&m[i].cap==cap&&m[i].prom==prom)return;
  if(*n<120){m[*n].from=from;m[*n].to=to;m[*n].cap=cap;m[*n].n=PC(cap);m[*n].prom=prom;(*n)++;}
}
/* opp — raqib, occ — hamma donalar (yuruvchi olib tashlangan), cap — urilganlar (doskada qoladi) */
static int caprec(int sq,int king,int prom,int s,u32 opp,u32 occ,u32 cap,int from,Mv*m,int*n){
  int found=0;
  for(int d=0;d<4;d++){
    const int*R=RAY[sq][d];int N=RAYN[sq][d];
    if(!king){
      if(N<2)continue;u32 v=1u<<R[0],l=1u<<R[1];
      if(!(opp&~cap&v)||(occ&l))continue;
      int k=(l&(s>0?TOP:BOT))!=0;found=1;
      if(!caprec(R[1],k,k,s,opp,occ,cap|v,from,m,n))addcap(m,n,from,R[1],cap|v,k);
    }else{
      int i=0;while(i<N&&!(occ>>R[i]&1))i++;
      if(i>=N-1)continue;u32 v=1u<<R[i];if(!(opp&~cap&v))continue;
      int j=i+1;if(occ>>R[j]&1)continue;found=1;int any=0;
      for(int q=j;q<N&&!(occ>>R[q]&1);q++)any|=caprec(R[q],1,prom,s,opp,occ,cap|v,from,m,n);
      if(!any)for(int q=j;q<N&&!(occ>>R[q]&1);q++)addcap(m,n,from,R[q],cap|v,prom);
    }
  }
  return found;
}
static u32 menjump(const Pos*p,int s){ /* ura oladigan oddiy donalar */
  u32 me=s>0?p->w:p->b,op=s>0?p->b:p->w,e=~(p->w|p->b);me&=~p->k;
  return me&(DL(op&DL(e))|DR(op&DR(e))|UL(op&UL(e))|UR(op&UR(e)));
}
static int kingcan(const Pos*p,int s,int sq){u32 op=s>0?p->b:p->w,occ=p->w|p->b;
  for(int d=0;d<4;d++){const int*R=RAY[sq][d];int N=RAYN[sq][d],i=0;while(i<N&&!(occ>>R[i]&1))i++;if(i<N-1&&(op>>R[i]&1)&&!(occ>>R[i+1]&1))return 1;}return 0;}
static int cancap(const Pos*p,int s){if(menjump(p,s))return 1;for(u32 x=(s>0?p->w:p->b)&p->k;x;x&=x-1)if(kingcan(p,s,LS(x)))return 1;return 0;}
static int gencap(const Pos*p,Mv*m){int n=0,s=p->s;u32 me=s>0?p->w:p->b,op=s>0?p->b:p->w,occ=p->w|p->b;
  for(u32 x=menjump(p,s);x;x&=x-1){int i=LS(x);caprec(i,0,0,s,op,occ&~(1u<<i),0,i,m,&n);}
  for(u32 x=me&p->k;x;x&=x-1){int i=LS(x);if(kingcan(p,s,i))caprec(i,1,0,s,op,occ&~(1u<<i),0,i,m,&n);}
  return n;}
static int genquiet(const Pos*p,Mv*m){int n=0,s=p->s;u32 me=s>0?p->w:p->b,occ=p->w|p->b,e=~occ,mn=me&~p->k;
  for(int d=0;d<2;d++){u32 t=s>0?(d?UL(mn):UR(mn)):(d?DL(mn):DR(mn));t&=e;
    for(;t;t&=t-1){int to=LS(t);u32 b=1u<<to;int f=LS(s>0?(d?DR(b):DL(b)):(d?UR(b):UL(b)));m[n++]=(Mv){f,to,0,(b&(s>0?TOP:BOT))!=0,0};}}
  for(u32 x=me&p->k;x;x&=x-1){int i=LS(x);for(int d=0;d<4;d++)for(int j=0;j<RAYN[i][d];j++){int t=RAY[i][d][j];if(occ>>t&1)break;m[n++]=(Mv){i,t,0,0,0};}}
  return n;}
static int gen(const Pos*p,Mv*m){int n=gencap(p,m);return n?n:genquiet(p,m);}
static inline void domove(const Pos*p,const Mv*m,Pos*q){
  *q=*p;int a=p->s>0?0:1;u32 f=1u<<m->from,t=1u<<m->to;int k=(p->k&f)!=0;
  q->rev=(k&&!m->cap)?p->rev+1:0;
  u32*me=a?&q->b:&q->w,*op=a?&q->w:&q->b;
  q->h^=k?ZK[a][m->from]:ZM[a][m->from];
  *me&=~f;q->k&=~f;*me|=t;
  if(k||m->prom){q->k|=t;q->h^=ZK[a][m->to];}else q->h^=ZM[a][m->to];
  for(u32 x=m->cap;x;x&=x-1){int i=LS(x);q->h^=(p->k>>i&1)?ZK[1-a][i]:ZM[1-a][i];}
  *op&=~m->cap;q->k&=~m->cap;q->s=-p->s;q->h^=ZS;
}
/* ---------- baho: 15 ta 4x2 naqsh (3^8 holat), ikki bosqich ---------- */
#define NP 15
#define NT 6561
#define NX 16
static float WF[2][NP][NT],XF[2][NX];
static i16 WI[NP][NT][2]; static int XI[NX][2];
static u16 TRI[0x3334];
static void inittri(void){for(int x=0;x<0x3334;x++){int v=0,p=1;for(int i=0;i<4;i++)for(int j=0;j<2;j++){if(x>>(i*4+j)&1)v+=p;p*=3;}TRI[x]=v;}}
static inline int pidx(u32 w,u32 b,int k){int sh=(k/3)*4+k%3;return TRI[(w>>sh)&0x3333]+2*TRI[(b>>sh)&0x3333];}
static u32 rev32(u32 x){x=__builtin_bswap32(x);x=(x>>4&0x0F0F0F0F)|(x&0x0F0F0F0F)<<4;x=(x>>2&0x33333333)|(x&0x33333333)<<2;return (x>>1&0x55555555)|(x&0x55555555)<<1;}
#define ROAD 0x88442211u /* a1-h8: r=c */
static u32 road;
static int feats(const Pos*p,int*x){ /* oq - qora ayirmasi (simmetrik) */
  u32 wk=p->w&p->k,bk=p->b&p->k;int a=PC(wk),b=PC(bk);memset(x,0,NX*sizeof(int));
  x[0]=PC(p->w&~p->k)-PC(p->b&~p->k);
  x[1]=(a>0)-(b>0);x[2]=(a>1?a-1:0)-(b>1?b-1:0);
  x[3]=((wk&road)!=0)-((bk&road)!=0);
  x[4]=p->s;
  if(a|b){u32 occ=p->w|p->b;int mb=0;
    for(u32 y=p->k&occ;y;y&=y-1){int i=LS(y),c=0;for(int d=0;d<4;d++)for(int j=0;j<RAYN[i][d];j++){if(occ>>RAY[i][d][j]&1)break;c++;}mb+=(p->w>>i&1)?c:-c;}
    x[5]=mb;
    x[6]=(a>0&&b==0)?PC(p->b&~p->k):(b>0&&a==0)?-PC(p->w&~p->k):0;
    x[7]=((wk&road)&&!(bk&road)&&b)-((bk&road)&&!(wk&road)&&a);
  }
  if(!cancap(p,-p->s)){}else x[8]=p->s;   /* raqib tahdidi */
  { /* qotgan yurishlar: bo'sh yurishi bor donalar */
    u32 e=~(p->w|p->b),wm=p->w&~p->k,bm=p->b&~p->k;
    x[9]=PC((UR(wm)|UL(wm))&e)-PC((DR(bm)|DL(bm))&e);
    int tw=0;for(int r=1;r<8;r++)tw+=r*(PC(wm>>(r*4)&15)-PC(bm>>((7-r)*4)&15));x[10]=tw;
  }
  return 0;
}
/* ---------- neyron tarmoq: naqshli bahoga tuzatma. Kirish — yuradigan tomon nuqtai nazaridan 32x4 (o'z donasi, o'z damkasi, raqib donasi, raqib damkasi) → NH → 16 → 1, donalar soniga qarab 4 bosqich. Fayl dragon2.nn bo'lmasa ishlatilmaydi */
#ifndef NH
#define NH 64
#endif
typedef float v8 __attribute__((vector_size(32),aligned(32),may_alias));
typedef struct{v8 e[128][NH/8],b[NH/8];float w2[4][16][NH] __attribute__((aligned(32)));float b2[4][16],w3[4][16],b3[4];}Net;
static Net*NN=NULL;
/* DNN2 — katta tarmoq (H = 128..1024): birinchi qatlam butun sonlarda, oxirgi hisoblangan holatdan faqat farqi yangilanadi (har oqimda har rang uchun alohida). Yozuv: "DNN2", H, e[128][H], b[H], w2[4][16][H] (i16), b2[4][16], w3[4][16], b3[4] (float) */
#define QA 1023
#define QB 512
#define HMAX 1024
typedef i16 s16 __attribute__((vector_size(32),aligned(32),may_alias)); typedef int s32 __attribute__((vector_size(32),may_alias));
typedef struct{int H;i16*e,*b,*w2;float b2[4][16],w3[4][16],b3[4];}Net2;
typedef struct{const Net2*n;u32 f[4];i16 h[HMAX] __attribute__((aligned(64)));}Acc;
static Net2*N2N=NULL;static __thread Acc ACC[2];
static int loadnn2(FILE*f){int H;if(fread(&H,4,1,f)!=1||H<32||H>HMAX||H%32)return 0;size_t k=(size_t)(128+1+64)*H;Net2*n=calloc(1,sizeof*n);i16*m=aligned_alloc(64,k*2);n->H=H;n->e=m;n->b=m+128*H;n->w2=m+129*H;
  if(fread(m,2,k,f)!=k||fread(n->b2,sizeof n->b2,1,f)!=1||fread(n->w3,sizeof n->w3,1,f)!=1||fread(n->b3,sizeof n->b3,1,f)!=1){free(m);free(n);return 0;}N2N=n;return 1;}
static int loadnn(const char*fn){FILE*f=fopen(fn,"rb");if(!f)return 0;NN=NULL;N2N=NULL;char mg[4];int ok=fread(mg,1,4,f)==4;
  if(ok&&!memcmp(mg,"DNN2",4))ok=loadnn2(f);
  else if(ok&&!memcmp(mg,"DNN1",4)){Net*n=aligned_alloc(64,(sizeof(Net)+63)/64*64);ok=fread(n,sizeof(Net),1,f)==1;if(ok)NN=n;}else ok=0;
  fclose(f);return ok;}
static float nnraw2(const Pos*p){const Net2*n=N2N;int H=n->H,W=H/16,f=p->s>0?0:31;u32 a=p->s>0?p->w:p->b,o=p->s>0?p->b:p->w;u32 F[4]={a&~p->k,a&p->k,o&~p->k,o&p->k};Acc*A=&ACC[p->s>0];s16*h=(s16*)A->h;
  int dn=99;if(A->n==n){dn=0;for(int t=0;t<4;t++)dn+=PC(F[t]^A->f[t]);}
  if(dn>=PC(a|o)){A->n=n;memset(A->f,0,sizeof A->f);memcpy(h,n->b,H*2);}
  const s16*L[32];int nl=0,na=0;{const s16*R[32];int nr=0;for(int t=0;t<4;t++){for(u32 x=F[t]&~A->f[t];x;x&=x-1)L[na++]=(const s16*)(n->e+(size_t)(t*32+(LS(x)^f))*H);for(u32 x=A->f[t]&~F[t];x;x&=x-1)R[nr++]=(const s16*)(n->e+(size_t)(t*32+(LS(x)^f))*H);A->f[t]=F[t];}
    nl=na;for(int i=0;i<nr&&nl<32;i++)L[nl++]=R[i];}
  if(nl)for(int j=0;j<W;j+=8){s16 v[8];for(int t=0;t<8&&j+t<W;t++)v[t]=h[j+t];for(int i=0;i<na;i++)for(int t=0;t<8&&j+t<W;t++)v[t]+=L[i][j+t];for(int i=na;i<nl;i++)for(int t=0;t<8&&j+t<W;t++)v[t]-=L[i][j+t];for(int t=0;t<8&&j+t<W;t++)h[j+t]=v[t];}
  s16 c[HMAX/16];const s16 z={0},M=z+QA;for(int j=0;j<W;j++){s16 v=h[j],g;v&=(s16)(v>z);g=(s16)(v<M);c[j]=(v&g)|(M&~g);}
  int q=(PC(a|o)-1)/6;if(q>3)q=3;float s=n->b3[q];const i16*w=n->w2+(size_t)q*16*H;
  for(int i=0;i<16;i++,w+=H){int S=0;
#ifdef __AVX2__
    __m256i t=_mm256_setzero_si256(),u=t;for(int j=0;j<W;j+=2){t=_mm256_add_epi32(t,_mm256_madd_epi16((__m256i)c[j],((const __m256i*)w)[j]));u=_mm256_add_epi32(u,_mm256_madd_epi16((__m256i)c[j+1],((const __m256i*)w)[j+1]));}
    s32 r=(s32)_mm256_add_epi32(t,u);for(int j=0;j<8;j++)S+=r[j];
#else
    for(int j=0;j<H;j++)S+=(int)((const i16*)c)[j]*w[j];
#endif
    float y=n->b2[q][i]+S*(1.f/(QA*QB));y=y<0?0:y>1?1:y;s+=y*n->w3[q][i];}
  return s;}
static float nnraw(const Pos*p){if(N2N)return nnraw2(p);u32 a=p->s>0?p->w:p->b,o=p->s>0?p->b:p->w,k=p->k;v8 h[NH/8];memcpy(h,NN->b,sizeof h);int f=p->s>0?0:31;
  for(u32 x=a;x;x&=x-1){int i=LS(x);const v8*e=NN->e[(k>>i&1)*32+(i^f)];for(int j=0;j<NH/8;j++)h[j]+=e[j];}
  for(u32 x=o;x;x&=x-1){int i=LS(x);const v8*e=NN->e[64+(k>>i&1)*32+(i^f)];for(int j=0;j<NH/8;j++)h[j]+=e[j];}
  const v8 z={0};{float*g=(float*)h;for(int j=0;j<NH;j++){float t=g[j]>0.f?g[j]:0.f;g[j]=t<1.f?t:1.f;}}
  int q=(PC(a|o)-1)/6;if(q>3)q=3;float s=NN->b3[q];for(int i=0;i<16;i++){const v8*w=(const v8*)NN->w2[q][i];v8 t=z;for(int j=0;j<NH/8;j++)t+=h[j]*w[j];float y=NN->b2[q][i];for(int j=0;j<8;j++)y+=t[j];y=y<0?0:y>1?1:y;s+=y*NN->w3[q][i];}return s;}
/* a..b (oq nuqtai nazaridan) — qidiruv oynasi: naqshli baho undan LZM dan ortiq uzoq bo'lsa tarmoq hisoblanmaydi */
static int LZM=90;
static int evalz(const Pos*p,int lo,int hi){ /* oq nuqtai nazaridan, 100 = dona */
  u32 w=p->w&~p->k,b=p->b&~p->k;int mg=0,eg=0,n=PC(p->w|p->b);
  for(int i=0;i<NP;i++){const i16*q=WI[i][pidx(w,b,i)];mg+=q[0];eg+=q[1];}
  int x[NX];feats(p,x);for(int i=0;i<11;i++){mg+=XI[i][0]*x[i];eg+=XI[i][1]*x[i];}
  int v=(mg*n+eg*(24-n))/24;                    /* 1/16 */
  v/=16;
  if((NN||N2N)&&v>lo-LZM&&v<hi+LZM){float d=nnraw(p)*130;v+=(int)(p->s>0?d:-d);}
  int wk=PC(p->w&p->k),bk=PC(p->b&p->k),wn=PC(p->w),bn=PC(p->b);
  if(v>0&&bk&&wn<=3&&(p->b&p->k&road))v/=4;      /* katta yo'ldagi damkaga qarshi 3 ta — durang */
  if(v<0&&wk&&bn<=3&&(p->w&p->k&road))v/=4;
  return v;
}
static int evalw(const Pos*p){return evalz(p,-1000000,1000000);}
static void quantize(void){
  /* oq va qora uchun bitta jadval: V_p[i] = W_p[i] - W_p'[aylantirilgan i] */
  static int rot[NT];for(int i=0;i<NT;i++){int d[8],x=i,v=0;for(int j=0;j<8;j++){d[j]=x%3;x/=3;}for(int j=7;j>=0;j--){int t=d[7-j];v=v*3+(t==1?2:t==2?1:0);}rot[i]=v;}
  for(int f=0;f<2;f++){for(int p=0;p<NP;p++)for(int i=0;i<NT;i++){float v=WF[f][p][i]-WF[f][NP-1-p][rot[i]];v=v>2000?2000:v<-2000?-2000:v;WI[p][i][f]=(i16)lrintf(v*16>32000?32000:v*16<-32000?-32000:v*16);}for(int i=0;i<NX;i++)XI[i][f]=(int)lrintf(XF[f][i]*16);}
}
static int loadw(const char*fn){FILE*f=fopen(fn,"rb");if(!f)return 0;int ok=0;char mg[4];
  if(fread(mg,1,4,f)==4&&!memcmp(mg,"DGN2",4)&&fread(WI,sizeof WI,1,f)==1&&fread(XI,sizeof XI,1,f)==1)ok=1;fclose(f);return ok;}
static void savew(const char*fn){FILE*f=fopen(fn,"wb");fwrite("DGN2",1,4,f);fwrite(WI,sizeof WI,1,f);fwrite(XI,sizeof XI,1,f);fclose(f);}
static void defw(void){memset(WF,0,sizeof WF);memset(XF,0,sizeof XF);for(int f=0;f<2;f++){XF[f][0]=100;XF[f][1]=250;XF[f][2]=250;XF[f][3]=30;XF[f][5]=1;XF[f][4]=3;XF[f][10]=f?3:0;}
  /* markaz */ static const int ct[32]={2,3,3,2, 0,2,2,0, 0,5,5,2, 2,8,8,0, 0,8,8,2, 2,5,5,0, 4,4,4,4, 0,0,0,0};
  for(int i=0;i<32;i++){int cnt=0;for(int p=0;p<NP;p++)for(int j=0;j<8;j++)if((p/3)*4+p%3+(j/2)*4+j%2==i)cnt++;
   for(int p=0;p<NP;p++)for(int j=0;j<8;j++)if((p/3)*4+p%3+(j/2)*4+j%2==i){int pw=1;for(int q=0;q<j;q++)pw*=3;for(int t=0;t<NT;t++)if(t/pw%3==1){WF[0][p][t]+=(float)ct[i]/cnt;WF[1][p][t]+=(float)ct[i]/cnt;}}}
  quantize();}
/* ---------- endshpil bazasi (2 bit: 0 durang, 1 yutuq, 2 mag'lubiyat, 3 yo'q) ---------- */
static const u8*TB=NULL;static u64 TBOFF[6][6][6][6];static int TBMAX=0;static u64 CB[40][8];
static void inittb(const char*fn){
  for(int n=0;n<40;n++){CB[n][0]=1;for(int k=1;k<8;k++)CB[n][k]=n?CB[n-1][k-1]+CB[n-1][k]:0;}
  u64 o=0;for(int t=2;t<=5;t++)for(int a=0;a<=t;a++)for(int b=0;a+b<=t;b++)for(int c=0;a+b+c<=t;c++){int d=t-a-b-c;if(!(a+b)||!(c+d))continue;TBOFF[a][b][c][d]=o;o+=(CB[28][a]*CB[32][b]*CB[28][c]*CB[32][d]*2+3)/4;}
  int fd=open(fn,O_RDONLY);if(fd<0)return;struct stat st;if(!fstat(fd,&st)&&(u64)st.st_size==o){void*m=mmap(0,o,PROT_READ,MAP_SHARED,fd,0);if(m!=MAP_FAILED){TB=m;TBMAX=5;}}close(fd);
}
static int tbprobe(const Pos*p){ /* stm: 1 yutuq,-1 mag'lubiyat,0 durang,2 noma'lum */
  int q[4][5],n[4]={0};
  for(int s=0;s<32;s++){int i=(7-(s>>2))*4+(s&3);u32 b=1u<<i;if(!((p->w|p->b)&b))continue;int t=(p->w&b)?((p->k&b)?1:0):((p->k&b)?3:2);q[t][n[t]++]=t==0?s-4:s;}
  u64 r[4];for(int t=0;t<4;t++){r[t]=0;for(int j=0;j<n[t];j++){if(q[t][j]<0||(t==2&&q[t][j]>=28))return 2;r[t]+=CB[q[t][j]][j+1];}}
  u64 i=r[0];i=i*CB[32][n[1]]+r[1];i=i*CB[28][n[2]]+r[2];i=i*CB[32][n[3]]+r[3];i=i*2+(p->s>0?0:1);
  int v=TB[TBOFF[n[0]][n[1]][n[2]][n[3]]+(i>>2)]>>((i&3)*2)&3;return v==1?1:v==2?-1:v==0?0:2;
}
/* ---------- 6 donali baza: 4 ta (eng ko'pi 2 oddiy) ga qarshi 2 damka; engine/tb6.c hisoblaydi. Bayt: 0 — yutuq yo'q, aks holda urish/damkaga chiqishgacha yarim yurishlar ---------- */
static const u8*T6=NULL;static u64 T6N[3],T6O[3];
static u64 size6(void){u64 o=0;for(int e=0;e<3;e++){T6N[e]=CB[28][e]*CB[32][4-e]*496;T6O[e]=o;o+=2*T6N[e];}return o;}
static void inittb6(const char*fn){u64 o=size6();int fd=open(fn,O_RDONLY);if(fd<0)return;struct stat st;if(!fstat(fd,&st)&&(u64)st.st_size==o){void*m=mmap(0,o,PROT_READ,MAP_SHARED,fd,0);if(m!=MAP_FAILED)T6=m;}close(fd);}
static inline u64 rk6(u32 x){u64 r=0;int j=0;for(;x;x&=x-1)r+=CB[LS(x)][++j];return r;}
static int probe6(const Pos*p,int*strong){ /* -1: bu tur emas; strong — 4 donali tomon */
  u32 w=p->w,b=p->b,k=p->k;int s=p->s;*strong=1;
  if(PC(w)==2){w=rev32(p->b);b=rev32(p->w);k=rev32(k);s=-s;*strong=-1;}
  if(!T6||PC(w)!=4||PC(b)!=2||(b&~k))return -1;int e=PC(w&~k);if(e>2)return -1;
  return T6[T6O[e]+((rk6(w&~k)*CB[32][4-e]+rk6(w&k))*496+rk6(b))+(s>0?0:T6N[e])];
}
/* ---------- to'liq 6 donali baza (engine/tb6t.c): 2 bit, oq yuradi; qora yurganda holat aylantiriladi. Masofa yo'q, shuning uchun qidiruvda faqat ildizda 6 tadan ko'p dona bo'lsa ishlatiladi (P6),
   ildizning o'zi 6 donali bo'lsa — natijani buzadigan yurishlar tashlanadi ---------- */
static const u8*T7=NULL;static u64 T7O[7][7][7][7];static int P6=0;
static void inittb7(const char*fn){u64 o=0;for(int a=0;a<=6;a++)for(int b=0;a+b<=6;b++)for(int e=0;a+b+e<=6;e++){int d=6-a-b-e;if(!(a+b)||!(e+d))continue;T7O[a][b][e][d]=o;o+=(CB[28][a]*CB[32][b]*CB[28][e]*CB[32][d]+3)/4*4;}
  int fd=open(fn,O_RDONLY);if(fd<0)return;struct stat st;if(!fstat(fd,&st)&&(u64)st.st_size==o/4){void*m=mmap(0,o/4,PROT_READ,MAP_SHARED,fd,0);if(m!=MAP_FAILED)T7=m;}close(fd);}
static int probe7(const Pos*p){u32 w=p->w,b=p->b,k=p->k;if(p->s<0){w=rev32(p->b);b=rev32(p->w);k=rev32(k);}
  u64 i=((rk6(w&~k)*CB[32][PC(w&k)]+rk6(w&k))*CB[28][PC(b&~k)]+rk6((b&~k)>>4))*CB[32][PC(b&k)]+rk6(b&k);i+=T7O[PC(w&~k)][PC(w&k)][PC(b&~k)][PC(b&k)];int v=T7[i>>2]>>((i&3)*2)&3;return v==1?1:v==2?-1:0;}
/* ---------- xesh ---------- */
typedef struct{u32 k;u16 mv;i16 v;u8 d,f;u16 pad;}TE; /* f: gen<<2|bound(1 past,2 yuqori,3 aniq) */
static TE*TT;static u64 TM;static int GEN;
#define INF 32000
#define WIN 30000
#define TBW 20000
#define MAXP 100
/* har oqimning o'zi: NODES, STOP, HS, KL, HI. Umumiy: xesh. QUIT — yordamchi oqimlarni to'xtatadi, PND — raqib vaqtida o'ylash */
#define TLS static __thread
TLS u64 NODES;TLS int STOP,HLP;static double TL;static struct timespec T0;static volatile int QUIT;static int PND=0,XPV=0,NTH=1;
static int kel(void){struct pollfd f={0,POLLIN,0};return poll(&f,1,0)>0;}
static u64 NLIM=0;static double el(void){struct timespec t;clock_gettime(CLOCK_MONOTONIC,&t);return t.tv_sec-T0.tv_sec+(t.tv_nsec-T0.tv_nsec)*1e-9;}
static inline int tick(void){if(!(++NODES&1023)){if(HLP){if(QUIT)STOP=1;}else if((NLIM?NODES>=NLIM:el()>TL)||((PND||XPV)&&kel()))STOP=1;}return STOP;}
TLS u64 HS[MAXP+8];TLS u16 KL[MAXP+8][2];TLS int HI[2][32][32];
static inline u16 chk(const TE*e){return e->mv^(u16)(e->v*31)^(u16)(e->d<<8|e->f);}   /* boshqa oqim yarim yozgan katak ishlatilmaydi */
static u16 HF,HT;static int HON;
static int LMRB=1,PCM=45,PCD=4,PCR=3;
static inline u16 mid(const Mv*m){return m->from|m->to<<5|(u16)((m->cap*2654435761u)>>26)<<10;}
static inline int tov(int v,int ply){return v>TBW-500?v+ply:v<-TBW+500?v-ply:v;}
static inline int frv(int v,int ply){return v>TBW-500?v-ply:v<-TBW+500?v+ply:v;}
static int qs(const Pos*p,int a,int b,int ply,int qd){
  if(tick())return 0;Mv m[128];Pos q;int n=gencap(p,m);
  if(T6&&ply>0&&PC(p->w|p->b)==6){int st,v=probe6(p,&st);if(v>=0)return !v?0:st==p->s?TBW-200-ply:-TBW+200+ply;}
  if(TB&&ply>0&&PC(p->w|p->b)<=TBMAX&&(p->w&&p->b)){int t=tbprobe(p);if(t<2)return t==0?0:t>0?TBW-ply:-TBW+ply;}
  if(P6&&PC(p->w|p->b)==6&&p->w&&p->b){int t=probe7(p);return t==0?0:t>0?TBW-ply:-TBW+ply;}
  if(ply>=MAXP-2){int e=evalw(p);return p->s>0?e:-e;}
  int best=-INF;
  if(!n){
    if(qd<3&&cancap(p,-p->s)){n=genquiet(p,m);if(!n)return -WIN+ply;qd++;}
    else{ /* yurishi bormi */
      u32 me=p->s>0?p->w:p->b,mn=me&~p->k,e=~(p->w|p->b);u32 mb=(p->s>0?(UR(mn)|UL(mn)):(DR(mn)|DL(mn)))&e;u32 kk=me&p->k;mb|=(UR(kk)|UL(kk)|DR(kk)|DL(kk))&e;
      if(!mb)return -WIN+ply;int v=p->s>0?evalz(p,a,b):evalz(p,-b,-a);return p->s>0?v:-v;}
  }
  for(int i=1;i<n;i++){Mv x=m[i];int j=i;while(j&&m[j-1].n<x.n){m[j]=m[j-1];j--;}m[j]=x;}
  for(int i=0;i<n;i++){domove(p,&m[i],&q);__builtin_prefetch(&TT[(q.h&TM)*4]);int v=-qs(&q,-b,-(a>best?a:best),ply+1,qd);if(STOP)return 0;if(v>best){best=v;if(v>=b)return v;}}
  return best;
}
static int search(const Pos*p,int a,int b,int dep,int ply,int pc){
  if(dep<=0)return qs(p,a,b,ply,0);
  if(tick())return 0;
  HS[ply]=p->h;
  if(ply){
    if(p->rev>=30)return 0;
    for(int i=ply-4;i>=0&&i>=ply-p->rev;i-=2)if(HS[i]==p->h)return 0;
    if(T6&&ply>0&&PC(p->w|p->b)==6){int st,v=probe6(p,&st);if(v>=0)return !v?0:st==p->s?TBW-200-ply:-TBW+200+ply;}
    if(TB&&PC(p->w|p->b)<=TBMAX&&p->w&&p->b){int t=tbprobe(p);if(t<2)return t==0?0:t>0?TBW-ply:-TBW+ply;}
    if(P6&&PC(p->w|p->b)==6&&p->w&&p->b){int t=probe7(p);return t==0?0:t>0?TBW-ply:-TBW+ply;}
    if(WIN-ply<=a)return a; 
  }
  if(ply>=MAXP-2)return qs(p,a,b,ply,3);
  int pv=b-a>1,a0=a;TE*e=&TT[(p->h&TM)*4],*hit=NULL,hc;u32 ky=p->h>>32;u16 tm=0;
  for(int i=0;i<4;i++)if(e[i].k==ky&&e[i].f){hit=&e[i];break;}
  if(hit)hc=*hit;
  if(hit&&hc.k==ky&&hc.pad==chk(&hc)){tm=hc.mv;int v=frv(hc.v,ply),bd=hc.f&3;
    if(!pv&&hc.d>=dep&&ply&&((bd==3)||(bd==1&&v>=b)||(bd==2&&v<=a)))return v;}
  Mv m[128];int n=gen(p,m);if(!n)return -WIN+ply;
  int iscap=m[0].n>0;
  if(!pv&&!iscap&&pc&&dep>=PCD&&b<TBW-500&&b>-TBW+500&&n>1){
    int bb=b+PCM,rd=dep-PCR-dep/4;int v=search(p,bb-1,bb,rd,ply,0);if(STOP)return 0;if(v>=bb)return v-PCM;HS[ply]=p->h;
  }
  if(dep>=6&&!tm&&pv){search(p,a,b,dep-3,ply,0);if(STOP)return 0;for(int i=0;i<4;i++)if(e[i].k==ky&&e[i].f)tm=e[i].mv;HS[ply]=p->h;}
  int sc[128],si=p->s>0?0:1;
  for(int i=0;i<n;i++){u16 id=mid(&m[i]);int s=m[i].n*2000000+m[i].prom*1500000+HI[si][m[i].from][m[i].to];
    if(id==tm)s=1<<30;else if(id==KL[ply][0])s+=1000000;else if(id==KL[ply][1])s+=900000;
    if(!ply&&HON&&m[i].from==HF&&m[i].to==HT&&!tm)s=1<<29;sc[i]=s;}
  int best=-INF;u16 bm=0;Pos q;
  for(int i=0;i<n;i++){
    int k=i;for(int j=i+1;j<n;j++)if(sc[j]>sc[k])k=j;if(k!=i){Mv t=m[i];m[i]=m[k];m[k]=t;int u=sc[i];sc[i]=sc[k];sc[k]=u;}
    domove(p,&m[i],&q);__builtin_prefetch(&TT[(q.h&TM)*4]);
    int nd=dep-1;if(n==1)nd=dep-(dep>1&&ply>40);
    int v;
    if(!i)v=-search(&q,-b,-a,nd,ply+1,1);
    else{
      int r=0;if(!iscap&&!m[i].prom&&dep>=2&&i>=(pv?3:LMRB)){r=1;if(i>=(pv?6:4))r=2;if(dep>=9&&i>=3)r++;if(HI[si][m[i].from][m[i].to]>60000&&r)r--;}
      if(r>nd)r=nd;
      v=-search(&q,-a-1,-a,nd-r,ply+1,1);
      if(!STOP&&v>a&&r)v=-search(&q,-a-1,-a,nd,ply+1,1);
      if(!STOP&&v>a&&v<b)v=-search(&q,-b,-a,nd,ply+1,1);
    }
    if(STOP)return 0;
    if(v>best){best=v;bm=mid(&m[i]);if(v>a){a=v;if(a>=b){
      if(!iscap){if(KL[ply][0]!=bm){KL[ply][1]=KL[ply][0];KL[ply][0]=bm;}int*h=&HI[si][m[i].from][m[i].to];*h+=dep*dep*32-*h*dep*dep/8192;
        for(int j=0;j<i;j++){int*g=&HI[si][m[j].from][m[j].to];*g-=dep*dep*16;if(*g<-200000)*g=-200000;}}
      break;}}}
  }
  TE*r=hit;if(!r){int w=1<<30;for(int i=0;i<4;i++){int s=e[i].f?e[i].d+((e[i].f>>2)==(GEN&63)?64:0):-1;if(s<w){w=s;r=&e[i];}}}
  r->k=ky;r->mv=bm;r->v=tov(best,ply);r->d=dep>250?250:dep;r->f=(GEN&63)<<2|(best>=b?1:best<=a0?2:3);r->pad=chk(r);
  return best;
}
/* 6 donali yutuq holatda ildiz: kuchli tomon eng qisqa, kuchsiz tomon eng uzun yo'l */
static int root6(const Pos*p,Mv*out,int*ev){int st,v;if(!T6||!TB||PC(p->w|p->b)!=6||(v=probe6(p,&st))<=0)return 0;
  Mv m[128];Pos q;int n=gen(p,m),bi=-1,bs=0,me=st==p->s;
  for(int i=0;i<n;i++){domove(p,&m[i],&q);int d,x;
    if(!q.w||!q.b)d=1;
    else if(PC(q.w|q.b)<=5){int t=tbprobe(&q);d=t==(me?-1:1)?2:0;}
    else{d=probe6(&q,&x);if(d<0)return 0;if(d&&me&&(m[i].prom))d=3;else if(d)d+=3;}
    if(!d){if(!me)return 0;continue;}
    if(bi<0||(me?d<bs:d>bs)){bi=i;bs=d;}}
  if(bi<0)return 0;*out=m[bi];*ev=me?TBW-200-bs:-TBW+200+bs;return 1;}
/* yordamchi oqim: o'sha holatni mustaqil chuqurlashtirib qidiradi, topganini umumiy xeshga yozadi */
typedef struct{Pos p;int id,maxd;}HA;
static void*helper(void*x){HA*h=x;HLP=1;STOP=0;NODES=0;memset(KL,0,sizeof KL);memset(HI,0,sizeof HI);int v=0;
  for(int d=1+(h->id&1);d<=h->maxd&&!STOP;d++){int dl=d<5?INF:24+8*h->id,a=v-dl,b=v+dl;if(a<-INF)a=-INF;if(b>INF)b=INF;
    for(;;){int x=search(&h->p,a,b,d,0,1);if(STOP)break;if(x<=a&&a>-INF){a=-INF;continue;}if(x>=b&&b<INF){b=INF;continue;}v=x;break;}}
  return NULL;}
static Mv think1(Pos*p,double secs,int maxd,int*ev,int*dp);
static Mv think(Pos*p,double secs,int maxd,int*ev,int*dp){
  {int on=T7&&PC(p->w|p->b)>6;if(P6&&!on)memset(TT,0,(TM+1)*4*sizeof(TE));P6=on;}
  if(NTH<2||secs<0.04)return think1(p,secs,maxd,ev,dp);
  Mv m[128];if(gen(p,m)<2)return think1(p,secs,maxd,ev,dp);
  static HA ha[8];pthread_t th[8];pthread_attr_t at;pthread_attr_init(&at);pthread_attr_setstacksize(&at,8<<20);int k=0;QUIT=0;
  for(int i=1;i<NTH;i++){ha[k].p=*p;ha[k].id=i;ha[k].maxd=maxd;if(pthread_create(&th[k],&at,helper,&ha[k]))break;k++;}
  Mv r=think1(p,secs,maxd,ev,dp);QUIT=1;for(int i=0;i<k;i++)pthread_join(th[i],NULL);pthread_attr_destroy(&at);return r;}
static Mv think1(Pos*p,double secs,int maxd,int*ev,int*dp){
  clock_gettime(CLOCK_MONOTONIC,&T0);TL=secs;STOP=0;NODES=0;GEN++;memset(KL,0,sizeof KL);for(int i=0;i<2*32*32;i++)((int*)HI)[i]/=8;
  Mv m[128],best={0};int n=gen(p,m);*dp=0;*ev=0;if(!n){*ev=-WIN;return best;}
  if(T7&&n>1&&PC(p->w|p->b)==6&&p->w&&p->b){int v=probe7(p),k=0;Pos q;for(int i=0;i<n;i++){domove(p,&m[i],&q);int c=PC(q.w|q.b),x=!(q.w&&q.b)?1:c==6?-probe7(&q):c<=5&&TB?-tbprobe(&q):v;if(x>=v||x<-1)m[k++]=m[i];}if(k)n=k;}
  best=m[0];if(HON){for(int i=0;i<n;i++)if(m[i].from==HF&&m[i].to==HT)best=m[i];}
  if(n==1&&maxd>12){maxd=12;TL=secs/6;}
  int v=0,st=0;
  /* ildiz: yurishlar ro'yxati saqlanadi, tugamagan iteratsiyadan ham yaxshisi olinadi */
  int ord[128];for(int i=0;i<n;i++)ord[i]=i;{int k=0;for(int i=0;i<n;i++)if(m[i].from==best.from&&m[i].to==best.to){k=i;break;}int t=ord[k];for(;k>0;k--)ord[k]=ord[k-1];ord[0]=t;}
  HS[0]=p->h;
  for(int d=1;d<=maxd;d++){
    int dl=d<5?INF:18,a=v-dl,b=v+dl;if(a<-INF)a=-INF;if(b>INF)b=INF;Mv last=best;
    for(;;){
      int al=a,bs=-INF,bi=-1;Pos q;
      for(int i=0;i<n;i++){domove(p,&m[ord[i]],&q);int x,nd=d-1;
        if(!i)x=-search(&q,-b,-al,nd,1,1);
        else{int r=(d>=4&&i>=3&&!m[0].n)?1:0;x=-search(&q,-al-1,-al,nd-r,1,1);if(!STOP&&x>al&&r)x=-search(&q,-al-1,-al,nd,1,1);if(!STOP&&x>al&&x<b)x=-search(&q,-b,-al,nd,1,1);}
        if(STOP)break;
        if(x>bs){bs=x;if(x>al||!i){bi=i;if(x>al){al=x;if(i||x>a){best=m[ord[i]];v=x;}int t=ord[i];for(int k=i;k>0;k--)ord[k]=ord[k-1];ord[0]=t;}}}
        if(al>=b)break;}
      if(STOP)break;(void)bi;
      if(bs<=a&&a>-INF){a=a-dl*3;dl*=4;if(a<-INF||dl>1000)a=-INF;continue;}
      if(bs>=b&&b<INF){b=b+dl*3;dl*=4;if(b>INF||dl>1000)b=INF;v=bs;continue;}
      v=bs;break;
    }
    if(STOP)break;*dp=d;
    if(last.from==best.from&&last.to==best.to&&last.cap==best.cap)st++;else st=0;
    if(v>TBW-500&&d>=6&&v>WIN-500)break;if(v<-WIN+500)break;
    double t=el();if(t>TL*0.6||(st>=8&&t>TL*0.4))break;
  }
  *ev=v;return best;
}
/* davomi: eng yaxshi yurish, keyin xeshdagi yurishlar (faqat aniq yoki pastki chegara), majburiy yurishlar; bazaga yetsa to'xtaydi. *res — yuradigan tomonga qarab emas, oqqa qarab: 1/0/-1, 2 noma'lum */
static int tbw(const Pos*p){if(!TB||!p->w||!p->b||PC(p->w|p->b)>TBMAX)return 2;int t=tbprobe(p);return t>1?2:t*p->s;}
static int pvwalk(const Pos*r,Mv m,Mv*o,int k,int*res){Pos p=*r,q;int n=0;u64 H[70];*res=2;if(k>60)k=60;
  for(;;){H[n]=p.h;o[n++]=m;domove(&p,&m,&q);p=q;if((*res=tbw(&p))!=2||n>=k)break;for(int i=0;i<n;i++)if(H[i]==p.h)return n;
    Mv g[128];int c=gen(&p,g),f=-1;if(!c){*res=-p.s;break;}if(c==1)f=0;else{TE*e=&TT[(p.h&TM)*4];u32 ky=p.h>>32;for(int i=0;i<4&&f<0;i++)if(e[i].k==ky&&(e[i].f&3)&&(e[i].f&3)!=2&&e[i].pad==chk(&e[i]))for(int j=0;j<c;j++)if(mid(&g[j])==e[i].mv){f=j;break;}}
    if(f<0)break;m=g[f];}
  return n;}
/* ---------- */
static Pos fromarr(const int*B,int side){Pos p;memset(&p,0,sizeof p);p.s=side;for(int i=0;i<32;i++){if(B[i]==1||B[i]==2)p.w|=1u<<i;if(B[i]==3||B[i]==4)p.b|=1u<<i;if(B[i]==2||B[i]==4)p.k|=1u<<i;}p.h=hashp(&p);return p;}
static u64 perft(const Pos*p,int d){Mv m[128];int n=gen(p,m);if(d<=1)return n;u64 s=0;Pos q;for(int i=0;i<n;i++){domove(p,&m[i],&q);if(q.h!=hashp(&q)){fprintf(stderr,"xesh xato\n");exit(1);}s+=perft(&q,d-1);}return s;}
static void readwire(int*B){int k=0;memset(B,0,32*sizeof(int));for(int y=0;y<8;y++)for(int x=(y%2==0?7:6);x>=0;x-=2){int v;if(scanf("%d",&v)!=1)exit(0);k++;int r=7-y,i=r*4+(x>>1);B[i]=v==5?1:v==9?2:v==6?3:v==10?4:0;}}
#ifndef NOMAIN
int main(int argc,char**argv){
  init();inittri();for(int r=0;r<8;r++)road|=1u<<(r*4+(r>>1));
  setvbuf(stdout,NULL,_IOLBF,0);setvbuf(stdin,NULL,_IONBF,0);
  if(argc>1&&!strcmp(argv[1],"perft")){int s;while(scanf("%d",&s)==1){int B[32];readwire(B);Pos p=fromarr(B,s==1?1:-1);int d=argc>2?atoi(argv[2]):6;for(int i=1;i<=d;i++)printf("%llu ",(unsigned long long)perft(&p,i));printf("\n");}return 0;}
  if(argc>1&&!strcmp(argv[1],"tb")){inittb("tb5.wld");int s;while(scanf("%d",&s)==1){int B[32];readwire(B);Pos p=fromarr(B,s==1?1:-1);printf("%d\n",tbprobe(&p));}return 0;}
  const char*wf=getenv("DRAGON_W");if(!loadw(wf?wf:"dragon2.w"))defw();
  const char*tf=getenv("DRAGON_TBF");inittb(tf?tf:"tb5.wld");const char*t6=getenv("DRAGON_TB6F");inittb6(t6?t6:"tb6.wld");const char*t7=getenv("DRAGON_TB7F");inittb7(t7?t7:"tb6t.wld");const char*nf=getenv("DRAGON_NN");loadnn(nf?nf:"dragon2.nn");
  int bits=18;{const char*hb=getenv("DRAGON_HASH");if(hb&&atoi(hb)>=16&&atoi(hb)<=22)bits=atoi(hb);}TM=(1ull<<bits)-1;TT=aligned_alloc(64,(TM+1)*4*sizeof(TE));memset(TT,0,(TM+1)*4*sizeof(TE));
  int c,md=40;double t;
  while(scanf("%d %lf",&c,&t)==2){
    if(c==7){int h=(int)t;HON=h>=0&&h<1024;HF=h/32;HT=h%32;continue;}
    if(c==8){md=t>=1&&t<=60?(int)t:40;continue;}
    if(c==9){memset(TT,0,(TM+1)*4*sizeof(TE));memset(HI,0,sizeof HI);continue;}
    if(c==6){NTH=t<1?1:t>8?8:(int)t;continue;}
    if(c==10||c==11){int B[32];readwire(B);Pos p=fromarr(B,c==10?1:-1);int ev,d,z;while((z=getchar())!='\n'&&z!=EOF);PND=1;think(&p,t,60,&ev,&d);PND=0;continue;}
    if(c==12){XPV=t<0?0:t>60?60:(int)t;continue;}
    int B[32];readwire(B);Pos p=fromarr(B,c==1?1:-1);int ev,d=1,z;Mv m;if(XPV)while((z=getchar())!='\n'&&z!=EOF);NODES=0;if(!root6(&p,&m,&ev))m=think(&p,t,md,&ev,&d);
    int fr=m.from>>2,fc=(m.from&3)*2+(fr&1),tr=m.to>>2,tc=(m.to&3)*2+(tr&1);
    int out=ev>WIN-500?1000000-(WIN-ev):ev<-WIN+500?-1000000+(WIN+ev):ev*2;
    printf("%d %d %d %d %d %d %d %u",7-fc,7-fr,7-tc,7-tr,m.n,p.s>0?out:-out,d,m.cap);
    if(XPV){Mv g[128],o[64];int r=2,n=gen(&p,g)?pvwalk(&p,m,o,XPV,&r):0;printf(" %llu %d %d %d",(unsigned long long)NODES,tbw(&p),r,n);for(int i=0;i<n;i++)printf(" %d %d %u",o[i].from,o[i].to,o[i].cap);XPV=0;}
    putchar('\n');
    fprintf(stderr,"d%d n%llu v%d %.2fs\n",d,(unsigned long long)NODES,ev,el());HON=0;
  }
  return 0;
}
#endif
