#define main dragon_program_main
#include "../engine/dragon.c"
#undef main
#include <assert.h>
static int sq(const char *s){return ID[s[1]-'1'][s[0]-'a'];}
int main(void){
 initGeom();initLines();initZobrist();
 int b[32]={0},mirror[32]={0};Move ms[200];
 // Screenshot sacrifice: black must continue from e7 and cannot stop on d8.
 b[sq("f6")]=WK;b[sq("c5")]=WM;b[sq("g1")]=WK;b[sq("a3")]=WM;b[sq("h2")]=BM;b[sq("h4")]=BK;
 int n=genMoves(b,-1,ms);
 assert(n==1&&ms[0].ncap==2&&ms[0].to==sq("b4"));
 int old;doMove(b,&ms[0],&old);n=genMoves(b,1,ms);
 assert(n==1&&ms[0].from==sq("a3")&&ms[0].to==sq("c5")&&ms[0].ncap==1);
 memset(b,0,sizeof(b));b[sq("d4")]=WM;int center=structure(b,12);b[sq("d4")]=0;b[sq("h4")]=WM;
 assert(center>structure(b,12));
 for(int g=0;g<1000;g++){for(int i=0;i<32;i++){b[i]=rand()%5;mirror[31-i]=b[i]==WM?BM:b[i]==BM?WM:b[i]==WK?BK:b[i]==BK?WK:0;}for(int k=0;k<=24;k++)assert(structure(b,k)==-structure(mirror,k));}
 memset(b,0,sizeof(b));b[sq("d4")]=WK;T0=clock();TIME_LIMIT=10;STOP=0;NODES=0;
 assert(quiesce(b,-1,-INF,INF,3)==-INF+3);
 puts("Dragon native tactical/structure/terminal tests passed");
 return 0;
}
