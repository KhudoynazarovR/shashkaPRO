#define NOMAIN
#ifndef ENG
#define ENG "../../engine/dragon2.c"
#endif
#include ENG
typedef struct{u32 w,b,k;signed char s;u8 pc;u16 r;}S;static S*D;static size_t N,CAP=110000000;
static void add(const Pos*p,int r,int wt){if(N>=CAP||cancap(p,p->s))return;D[N++]=(S){p->w,p->b,p->k,p->s,PC(p->w|p->b),r};}
static float LAM=0.7f,SC=130; /* LAM — chuqur qidiruv bahosining ulushi, qolgani o'yin natijasi */
static void loads(const char*fn){char cm[600];if(strstr(fn,"barg")){sprintf(cm,strstr(fn,".gz")?"gzip -dc '%s'":"cat '%s'",fn);FILE*f=popen(cm,"r");size_t k;while(N+4096<CAP&&(k=fread(D+N,16,4096,f))>0)N+=k;pclose(f);printf("%s: jami %zu\n",fn,N);return;}sprintf(cm,strstr(fn,".gz")?"gzip -dc '%s'":"cat '%s'",fn);FILE*f=popen(cm,"r");if(!f)return;static char L[9000];size_t ok=0;while(fgets(L,sizeof L,f)){int r,s,n,o=0;char bd[40];if(sscanf(L,"%d %d %39s %d%n",&r,&s,bd,&n,&o)<4)continue;int B[32];for(int i=0;i<32;i++)B[i]=bd[i]-'0';Pos p=fromarr(B,s),q;char*c=L+o;for(int i=0;i<n;i++){char*e;while(*c==' ')c++;int a=strtol(c,&e,10);if(*e!=':')break;int b=strtol(e+1,&e,10);u32 cp=strtoul(e+1,&e,10);int sv=9999;if(*e==':')sv=strtol(e+1,&e,10);c=e;
  float t=(r+1)*.5f;if(sv!=9999){float z=1/(1+expf(-sv/SC));t=LAM*z+(1-LAM)*t;}if(sv!=9999)add(&p,(int)(t*60000+.5f),1);
  Mv m={a,b,PC(cp),0,cp};u32 u=1u<<b;m.prom=!(p.k>>a&1)&&(u&(s>0?TOP:BOT))!=0;m.prom=!(p.k>>a&1)&&(u&(p.s>0?TOP:BOT))!=0;Mv g[128];int gn=gen(&p,g),h=-1;for(int j=0;j<gn;j++)if(g[j].from==a&&g[j].to==b&&g[j].cap==cp)h=j;if(h<0)break;domove(&p,&g[h],&q);p=q;}ok++;}pclose(f);printf("%s: %zu, pozitsiya %zu\n",fn,ok,N);}

#include <pthread.h>
/* trainnn.c <baho.w> <chiqish.nn> <davr> fayllar... — naqshli baho ustiga tuzatma tarmoq. Maqsad: LAM*chuqur baho + (1-LAM)*natija */
typedef struct{float e[128][NH],b[NH],w2[4][16][NH],b2[4][16],w3[4][16],b3[4];}W;static W P0,MO,VE,GR[8];static int NP_=sizeof(W)/4,NTR=4;static float*BASE;static float LR;static size_t ST,BS=16384;static double LS_[8];static long STEP;
static int feat(const S*s,int*id){u32 a=s->s>0?s->w:s->b,o=s->s>0?s->b:s->w;int f=s->s>0?0:31,n=0;for(u32 x=a;x;x&=x-1){int i=LS(x);id[n++]=(s->k>>i&1)*32+(i^f);}for(u32 x=o;x;x&=x-1){int i=LS(x);id[n++]=64+(s->k>>i&1)*32+(i^f);}return n;}
static float fw(const S*s,int*id,int*n,float*h,float*y,int*q){*n=feat(s,id);memcpy(h,P0.b,sizeof P0.b);for(int i=0;i<*n;i++){float*e=P0.e[id[i]];for(int j=0;j<NH;j++)h[j]+=e[j];}*q=(s->pc-1)/6;if(*q>3)*q=3;float o=P0.b3[*q];for(int i=0;i<16;i++){float t=P0.b2[*q][i],*w=P0.w2[*q][i];for(int j=0;j<NH;j++){float c=h[j]<0?0:h[j]>1?1:h[j];t+=c*w[j];}y[i]=t;t=t<0?0:t>1?1:t;o+=t*P0.w3[*q][i];}return o;}
static void*wk(void*a){long T=(long)a;W*g=&GR[T];memset(g,0,sizeof*g);double l=0;for(size_t i=ST+T;i<ST+BS;i+=NTR){S*s=&D[i];int id[32],n,q;float h[NH],y[16];float o=fw(s,id,&n,h,y,&q)+BASE[i],p=1/(1+expf(-o)),t=s->r/60000.f;if(s->s<0)t=1-t;float d=(p-t);l+=d*d;d*=2*p*(1-p)*4;
  g->b3[q]+=d;float gh[NH]={0};for(int k=0;k<16;k++){float c=y[k]<0?0:y[k]>1?1:y[k];g->w3[q][k]+=d*c;if(y[k]>-.0f&&y[k]<1){float u=d*P0.w3[q][k];g->b2[q][k]+=u;float*w=P0.w2[q][k],*gw=g->w2[q][k];for(int j=0;j<NH;j++){float z=h[j]<0?0:h[j]>1?1:h[j];gw[j]+=u*z;gh[j]+=u*w[j];}}}
  for(int j=0;j<NH;j++)if(!(h[j]>0&&h[j]<1))gh[j]=0;for(int j=0;j<NH;j++)g->b[j]+=gh[j];for(int k=0;k<n;k++){float*e=g->e[id[k]];for(int j=0;j<NH;j++)e[j]+=gh[j];}}LS_[T]=l;return NULL;}
static float ur(void){return (rnd()>>40)/(float)(1<<24)*2-1;}
int main(int c,char**v){init();inittri();for(int r=0;r<8;r++)road|=1u<<(r*4+(r>>1));if(!loadw(v[1]))return 1;if(getenv("CAP"))CAP=atol(getenv("CAP"));D=malloc(CAP*sizeof(S));if(getenv("BS"))BS=atol(getenv("BS"));if(getenv("NTR"))NTR=atoi(getenv("NTR"));if(getenv("LAM"))LAM=atof(getenv("LAM"));for(int i=4;i<c;i++)loads(v[i]);
  size_t nv=N/40;if(nv>200000)nv=200000;for(size_t i=0;i<N;i++){size_t j=i+rnd()%(N-i);S t=D[i];D[i]=D[j];D[j]=t;}
  BASE=malloc(N*4);for(size_t i=0;i<N;i++){Pos p={D[i].w,D[i].b,D[i].k,D[i].s,0,0};BASE[i]=evalw(&p)*D[i].s/130.f;}
  for(int i=0;i<128;i++)for(int j=0;j<NH;j++)P0.e[i][j]=ur()*.12f;for(int j=0;j<NH;j++)P0.b[j]=.3f+ur()*.1f;for(int q=0;q<4;q++)for(int i=0;i<16;i++){for(int j=0;j<NH;j++)P0.w2[q][i][j]=ur()*.1f*sqrtf(64.f/NH);P0.b2[q][i]=.3f;P0.w3[q][i]=ur()*.02f;}
  int ep=atoi(v[3]);float*p=(float*)&P0,*m=(float*)&MO,*u=(float*)&VE;long tot=ep*((N-nv)/BS);double v0=0;for(size_t i=0;i<nv;i++){float t=D[i].r/60000.f,q=1/(1+expf(-BASE[i]));if(D[i].s<0)t=1-t;v0+=(q-t)*(q-t);}printf("boshida (tarmoqsiz) %.6f, namuna %zu\n",v0/nv,N);fflush(stdout);
  for(int E=0;E<ep;E++){double l=0;long nb=0;for(ST=nv;ST+BS<=N;ST+=BS){STEP++;LR=.0015f*(.02f+.98f*.5f*(1+cosf(3.14159f*STEP/tot)));if(STEP<200)LR*=STEP/200.f;pthread_t th[8];for(long T=0;T<NTR;T++)pthread_create(&th[T],0,wk,(void*)T);for(int T=0;T<NTR;T++){pthread_join(th[T],0);l+=LS_[T];}nb+=BS;
    float c1=1-powf(.9f,STEP),c2=1-powf(.999f,STEP);for(int i=0;i<NP_;i++){float g=0;for(int T=0;T<NTR;T++)g+=((float*)&GR[T])[i];g/=BS;m[i]=.9f*m[i]+.1f*g;u[i]=.999f*u[i]+.001f*g*g;p[i]-=LR*(m[i]/c1/(sqrtf(u[i]/c2)+1e-8f));}}
   double vl=0;for(size_t i=0;i<nv;i++){int id[32],n,q;float h[NH],y[16],o=fw(&D[i],id,&n,h,y,&q)+BASE[i],pr=1/(1+expf(-o)),t=D[i].r/60000.f;if(D[i].s<0)t=1-t;vl+=(pr-t)*(pr-t);}printf("davr %d: o'rgatish %.6f tekshiruv %.6f\n",E+1,l/nb,vl/nv);fflush(stdout);}
  FILE*f=fopen(v[2],"wb");
#if NH!=64
  /* DNN2: butun sonlarda (dragon2.c dagi QA, QB) */
  {int H=NH;double mx=0;fwrite("DNN2",1,4,f);fwrite(&H,4,1,f);static i16 O[(128+1+64)*NH];
#define Q16(x,k) ({double z_=(x)*(double)(k);if(fabs(z_)>mx)mx=fabs(z_);(i16)lrint(z_>32767?32767:z_<-32767?-32767:z_);})
  for(int i=0;i<128;i++)for(int j=0;j<NH;j++)O[i*NH+j]=Q16(P0.e[i][j],QA);for(int j=0;j<NH;j++)O[128*NH+j]=Q16(P0.b[j],QA);for(int q=0;q<4;q++)for(int i=0;i<16;i++)for(int j=0;j<NH;j++)O[(129+q*16+i)*NH+j]=Q16(P0.w2[q][i][j],QB);
  fwrite(O,sizeof O,1,f);fwrite(P0.b2,sizeof P0.b2,1,f);fwrite(P0.w3,sizeof P0.w3,1,f);fwrite(P0.b3,sizeof P0.b3,1,f);fclose(f);printf("eng katta son %.0f / 32767\n",mx);return 0;}
#endif
fwrite("DNN1",1,4,f);static Net O;memcpy(O.e,P0.e,sizeof P0.e);memcpy(O.b,P0.b,sizeof P0.b);memcpy(O.w2,P0.w2,sizeof P0.w2);memcpy(O.b2,P0.b2,sizeof P0.b2);memcpy(O.w3,P0.w3,sizeof P0.w3);memcpy(O.b3,P0.b3,sizeof P0.b3);fwrite(&O,sizeof O,1,f);fclose(f);return 0;}
