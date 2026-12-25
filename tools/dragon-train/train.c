#define NOMAIN
#include "../../engine/dragon2.c"
typedef struct{u32 w,b,k;signed char s,r;u8 wt,pc;}S;static S*D;static size_t N,CAP=20000000;
static void add(const Pos*p,int r,int wt){if(N>=CAP||cancap(p,p->s))return;D[N++]=(S){p->w,p->b,p->k,p->s,r,wt,PC(p->w|p->b)};}
static void loadg(const char*fn){FILE*f=fopen(fn,"r");if(!f)return;static char L[8192];size_t ok=0,bad=0;
  while(fgets(L,sizeof L,f)){int r,w,s,n,o=0;char bd[40];if(sscanf(L,"%d %d %d %39s %d%n",&r,&w,&s,bd,&n,&o)<5)continue;int B[32];for(int i=0;i<32;i++)B[i]=bd[i]-'0';Pos p=fromarr(B,s),q;char*c=L+o;size_t N0=N;int i;
    for(i=0;i<n;i++){int sq[14],k=0;while(*c==' ')c++;for(;;){sq[k++]=strtol(c,&c,10);if(*c==','&&k<13)c++;else break;}Mv m[128];int mn=gen(&p,m),h=-1;
      for(int j=0;j<mn;j++)if(m[j].from==sq[0]&&m[j].to==sq[k-1]&&(m[j].n?m[j].n>=k-1:1)){h=j;if(m[j].n==k-1||!m[j].n)break;}
      if(h<0)break;domove(&p,&m[h],&q);p=q;if(i>=5)add(&p,r,w);}
    if(i<n){bad++;N=N0;}else ok++;}
  fclose(f);printf("%s: partiya %zu, tashlandi %zu, pozitsiya %zu\n",fn,ok,bad,N);}
static void loads(const char*fn){FILE*f=fopen(fn,"r");if(!f)return;static char L[9000];size_t ok=0;while(fgets(L,sizeof L,f)){int r,s,n,o=0;char bd[40];if(sscanf(L,"%d %d %39s %d%n",&r,&s,bd,&n,&o)<4)continue;int B[32];for(int i=0;i<32;i++)B[i]=bd[i]-'0';Pos p=fromarr(B,s),q;char*c=L+o;for(int i=0;i<n;i++){int a,b,u=0;unsigned cp;if(sscanf(c," %d:%d:%u%n",&a,&b,&cp,&u)<3)break;c+=u;add(&p,r,3);Mv m={a,b,PC(cp),0,cp};u32 t=1u<<b;m.prom=!(p.k>>a&1)&&(t&(s>0?TOP:BOT))!=0;Mv g[128];int gn=gen(&p,g),h=-1;for(int j=0;j<gn;j++)if(g[j].from==a&&g[j].to==b&&g[j].cap==cp)h=j;if(h<0)break;domove(&p,&g[h],&q);p=q;}ok++;}fclose(f);printf("%s: %zu, pozitsiya %zu\n",fn,ok,N);}
static float mF[2][NP][NT],vF[2][NP][NT],mX[2][NX],vX[2][NX];
static float SC=130;
static int ROT[NT];
static float fwd(const S*s,int*id,int*ir,int*x,float*pm){Pos p={s->w,s->b,s->k,s->s,0,0};u32 w=s->w&~s->k,b=s->b&~s->k;float m=0,e=0;for(int i=0;i<NP;i++){id[i]=pidx(w,b,i);ir[i]=ROT[id[i]];m+=WF[0][i][id[i]]-WF[0][NP-1-i][ir[i]];e+=WF[1][i][id[i]]-WF[1][NP-1-i][ir[i]];}feats(&p,x);for(int i=0;i<11;i++){m+=XF[0][i]*x[i];e+=XF[1][i]*x[i];}*pm=s->pc/24.f;return m**pm+e*(1-*pm);}
int main(int c,char**v){ /* train out epochs files... */
  init();inittri();for(int r=0;r<8;r++)road|=1u<<(r*4+(r>>1));D=malloc(CAP*sizeof(S));defw();
  for(int i=0;i<NT;i++){int d[8],x=i,t=0;for(int j=0;j<8;j++){d[j]=x%3;x/=3;}for(int j=7;j>=0;j--){int q=d[7-j];t=t*3+(q==1?2:q==2?1:0);}ROT[i]=t;}
  for(int i=3;i<c;i++)if(strstr(v[i],"sp"))loads(v[i]);else loadg(v[i]);
  size_t nv=N/50;for(size_t i=0;i<N;i++){size_t j=i+rnd()%(N-i);S t=D[i];D[i]=D[j];D[j]=t;}
  int ep=atoi(v[2]);const int BS=4096;static float gF[2][NP][NT],gX[2][NX];double T=0;size_t tot=0;
  static int touched[4096*NP*2];
  for(int E=0;E<ep;E++){double ls=0,lw=0;float lr=(E<ep*0.5?1.0f:E<ep*0.8?0.3f:0.1f);
    for(size_t st=nv;st+BS<=N;st+=BS){int nt=0;memset(gX,0,sizeof gX);double sw=0;T++;
      for(int q=0;q<BS;q++){S*s=&D[st+q];int id[NP],ir[NP],x[NX];float pm,y=fwd(s,id,ir,x,&pm);float pr=1/(1+expf(-y/SC)),t=(s->r+1)*.5f,g=(pr-t)*s->wt;sw+=s->wt;ls+=(pr-t)*(pr-t)*s->wt;lw+=s->wt;
        for(int i=0;i<NP;i++){int a=i*NT+id[i],b=(NP-1-i)*NT+ir[i];gF[0][0][a]+=g*pm;gF[1][0][a]+=g*(1-pm);gF[0][0][b]-=g*pm;gF[1][0][b]-=g*(1-pm);touched[nt++]=a;touched[nt++]=b;}
        for(int i=0;i<11;i++){gX[0][i]+=g*pm*x[i];gX[1][i]+=g*(1-pm)*x[i];}}
      float k=1/sw;
      for(int i=0;i<nt;i++){int a=touched[i];for(int f=0;f<2;f++){float g=gF[f][0][a];if(g==0)continue;gF[f][0][a]=0;g=g*k+WF[f][0][a]*2e-7f;float*m=&mF[f][0][a],*u=&vF[f][0][a];*m=.9f**m+.1f*g;*u=.999f**u+.001f*g*g;WF[f][0][a]-=lr*0.5f**m/(sqrtf(*u)+1e-5f)*0.1f;}}
      for(int f=0;f<2;f++)for(int i=0;i<11;i++){float g=gX[f][i]*k;float*m=&mX[f][i],*u=&vX[f][i];*m=.9f**m+.1f*g;*u=.999f**u+.001f*g*g;XF[f][i]-=lr*0.5f**m/(sqrtf(*u)+1e-8f)*0.4f;}
    }
    double vl=0;for(size_t i=0;i<nv;i++){int id[NP],ir[NP],x[NX];float pm,y=fwd(&D[i],id,ir,x,&pm),pr=1/(1+expf(-y/SC)),t=(D[i].r+1)*.5f;vl+=(pr-t)*(pr-t);}
    printf("davr %d: o'rgatish %.5f tekshiruv %.5f\n",E+1,ls/lw,vl/nv);fflush(stdout);}
  /* dona qiymatini 100 ga keltirish */
  double sm=0;int sn=0;for(int q=0;q<200000&&q<(int)N;q++){S s=D[q];u32 mw=s.w&~s.k;if(!mw||s.pc<8)continue;int id[NP],ir[NP],x[NX];float pm;float a=fwd(&s,id,ir,x,&pm);int j=rnd()%PC(mw);while(j--)mw&=mw-1;s.w&=~(mw&-mw);a-=fwd(&s,id,ir,x,&pm);sm+=a;sn++;}
  double mv=sm/sn;printf("dona %.1f, damka %.0f/%.0f, 2-damka %.0f/%.0f, yo'l %.0f/%.0f temp %.1f/%.1f tahdid %.0f/%.0f\n",mv,XF[0][1],XF[1][1],XF[0][2],XF[1][2],XF[0][3],XF[1][3],XF[0][4],XF[1][4],XF[0][8],XF[1][8]);
  float k=100/mv;for(int f=0;f<2;f++){for(int i=0;i<NP*NT;i++)WF[f][0][i]*=k;for(int i=0;i<NX;i++)XF[f][i]*=k;}quantize();savew(v[1]);return 0;}
