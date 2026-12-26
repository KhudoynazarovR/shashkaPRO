/* tb6.c — 6 donali baza: 4 ta oq (0..2 oddiy, qolgani damka) ga qarshi 2 qora damka. Ranglar almashgani dvigatelda aylantiriladi.
   Kerak: tb5.wld (≤5 dona). Ishga tushirish: ./tb6gen tb5.wld tb6.wld — ~359 MB, 2-3 daqiqa. dragonai.js server yonganda bir marta chaqiradi.
   Bayt: 0 — yutuq yo'q; aks holda oq yutadi, qiymat — urish yoki damkaga chiqishgacha bosqich (orqaga hisoblash). */
#define NOMAIN
#include "dragon2.c"
static u32*ML[2][5];
static void lists(void){for(int t=0;t<2;t++)for(int k=0;k<=4;k++){int n=CB[t?32:28][k];ML[t][k]=malloc(4*(n+1));ML[t][k][0]=0;if(!k)continue;u64 x=(1u<<k)-1;for(int i=0;i<n;i++){ML[t][k][i]=(u32)x;u64 c=x&-x,r=x+c;x=(((r^x)>>2)/c)|r;}}}
static int WM,WK;static u64 N,NK;static u8*W,*B,*PB;
static inline u64 ix(u32 m,u32 k,u32 b){return(rk6(m)*NK+rk6(k))*496+rk6(b);}
static inline void un(u64 i,u32*m,u32*k,u32*b){*b=ML[1][2][i%496];i/=496;*k=ML[1][WK][i%NK];*m=ML[0][WM][i/NK];}
static inline int bad(u32 m,u32 k,u32 b){return(m&k)||((m|k)&b);}
static inline Pos mk(u32 m,u32 k,u32 b,int s){Pos p;memset(&p,0,sizeof p);p.w=m|k;p.b=b;p.k=k|b;p.s=s;return p;}
static int lost(u32 m,u32 k,u32 b){Pos p=mk(m,k,b,-1);Mv v[128];int n=genquiet(&p,v);for(int i=0;i<n;i++)if(!W[ix(m,k,(b&~(1u<<v[i].from))|1u<<v[i].to)])return 0;return 1;}
int main(int c,char**a){
  if(c<3)return 2;init();inittb(a[1]);if(!TB)return 3;u64 tot=size6();lists();
  int fd=open(a[2],O_RDWR|O_CREAT|O_TRUNC,0644);if(fd<0||posix_fallocate(fd,0,tot))return 4;u8*F=mmap(0,tot,PROT_READ|PROT_WRITE,MAP_SHARED,fd,0);if(F==MAP_FAILED)return 5;
  for(int e=0;e<3;e++){
    WM=e;WK=4-e;N=T6N[e];NK=CB[32][WK];W=F+T6O[e];B=W+N;PB=e?F+T6O[e-1]+T6N[e-1]:NULL;u64 PK=e?CB[32][WK+1]:0;
    for(u64 i=0;i<N;i++){u32 m,k,b;un(i,&m,&k,&b);if(bad(m,k,b))continue;Pos p=mk(m,k,b,1),q;Mv v[128];int n=gencap(&p,v),w=0;
      if(n){for(int t=0;t<n&&!w;t++){domove(&p,v+t,&q);if(!q.b||tbprobe(&q)==-1)w=1;}}
      else if(m){n=genquiet(&p,v);for(int t=0;t<n&&!w;t++)if(v[t].prom&&PB[(rk6(m&~(1u<<v[t].from))*PK+rk6(k|1u<<v[t].to))*496+rk6(b)])w=1;}
      if(w)W[i]=1;
      p=mk(m,k,b,-1);n=gencap(&p,v);if(n){w=1;for(int t=0;t<n&&w;t++){domove(&p,v+t,&q);if(!q.w||tbprobe(&q)!=1)w=0;}if(w)B[i]=1;}}
    for(int d=1,ch=1;ch;d++){ch=0;int D=d+1>250?250:d+1;if(d>=250)return 6;
      for(u64 z=0;z<N;z++){u8*h=memchr(B+z,d,N-z);if(!h)break;z=h-B;u32 m,k,b;un(z,&m,&k,&b);u32 o=m|k|b;ch=1;
        for(u32 x=k;x;x&=x-1){int i=LS(x);for(int r=0;r<4;r++)for(int f=0;f<RAYN[i][r];f++){int t=RAY[i][r][f];if(o>>t&1)break;u32 kk=(k&~(1u<<i))|1u<<t;u64 y=ix(m,kk,b);if(W[y])continue;Pos p=mk(m,kk,b,1);if(!cancap(&p,1))W[y]=D;}}
        for(u32 x=m;x;x&=x-1){int i=LS(x);for(u32 g=(DR(1u<<i)|DL(1u<<i))&~o;g;g&=g-1){u32 mm=(m&~(1u<<i))|(g&-g);u64 y=ix(mm,k,b);if(W[y])continue;Pos p=mk(mm,k,b,1);if(!cancap(&p,1))W[y]=D;}}}
      for(u64 z=0;z<N;z++){u8*h=memchr(W+z,d,N-z);if(!h)break;z=h-W;u32 m,k,b;un(z,&m,&k,&b);u32 o=m|k|b;ch=1;
        for(u32 x=b;x;x&=x-1){int i=LS(x);for(int r=0;r<4;r++)for(int f=0;f<RAYN[i][r];f++){int t=RAY[i][r][f];if(o>>t&1)break;u32 bb=(b&~(1u<<i))|1u<<t;u64 y=ix(m,k,bb);if(B[y])continue;Pos p=mk(m,k,bb,-1);if(!cancap(&p,-1)&&lost(m,k,bb))B[y]=D;}}}
    }
    u64 w=0,l=0;for(u64 i=0;i<N;i++){w+=W[i]!=0;l+=B[i]!=0;}printf("%d oddiy + %d damka: %llu %llu\n",e,WK,(unsigned long long)w,(unsigned long long)l);fflush(stdout);
  }
  return msync(F,tot,MS_SYNC)||close(fd)?7:0;
}
