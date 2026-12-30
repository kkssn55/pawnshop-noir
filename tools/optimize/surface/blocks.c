// Opaque RGB, native 4x4 blocks. The browser has already decoded an
// ordinary JPEG or PNG to explicit RGBA. No change of dimensions or UVs.
#include <wasm_simd128.h>
typedef unsigned char Byte;
typedef unsigned int Word;
typedef unsigned long long Bits;
typedef float Color __attribute__((vector_size(16)));
static inline Color grey(float v) {return (Color){v,v,v,v};}
static inline Color min4(Color a,Color b){return (Color)wasm_f32x4_pmin((v128_t)a,(v128_t)b);}
static inline Color max4(Color a,Color b){return (Color)wasm_f32x4_pmax((v128_t)a,(v128_t)b);}
static inline Color get(const Byte* p) {
 return (Color)wasm_f32x4_convert_u32x4(wasm_u32x4_extend_low_u16x8(wasm_u16x8_extend_low_u8x16(wasm_v128_load32_zero(p))));
}
static inline float sum(Color a){return a[0]+a[1]+a[2];}
static inline float dot(Color a, Color b){return sum(a*b);}

// BC7 mode 6. The low bits of an RGB endpoint share the same parity.
static inline Word endpoint(Color c){
 v128_t a=wasm_u32x4_trunc_sat_f32x4((v128_t)max4(grey(0),min4(grey(255),c+grey(.5f))));
 v128_t b=wasm_u16x8_narrow_i32x4(a,a);
 return wasm_u32x4_extract_lane(wasm_u8x16_narrow_i16x8(b,b),0);
}
static inline Bits channel(Word lo,Word hi,int n) {
 return ((lo>>(8*n+1))&127ull)|(((hi>>(8*n+1))&127ull)<<7);
}
static inline void writeBC7(Bits* block,Word a,Word b,Bits weights) {
 if(weights&8) { Word c=b;b=a;a=c;weights=~weights; }
 Word x=(a&a>>8)|(a&a>>16)|(a>>8&a>>16);
 Word y=(b&b>>8)|(b&b>>16)|(b>>8&b>>16);
 block[0]=64ull|(channel(a,b,0)<<7)|(channel(a,b,1)<<21)|(channel(a,b,2)<<35)|(16383ull<<49)|((Bits)x<<63);
 block[1]=(y&1ull)|(weights&~15ull)|((weights&7)<<1);
}
static inline Word flip3(Word x){
 return (x&2)|(x&1)<<2|(x&4)>>2;
}
// ASTC LDR, 1 partition, RGB direct, 8-bit endpoints, 8 weights.
static inline void writeASTC(Bits* block,Word a,Word b,Bits weights) {
 Word x=(a&255)+(a>>8&255)+(a>>16&255);
 Word y=(b&255)+(b>>8&255)+(b>>16&255);
 if(x>y){ Word c=b;b=a;a=c; weights=~weights; }
 Bits lo=0x10053ull;
 for (int k=0;k<3;k++) {
  lo|=((Bits)(a>>(8*k)&255))<<(17+16*k);
  lo|=((Bits)(b>>(8*k)&255))<<(25+16*k);
 }
 Bits hi=(b>>23)&1;
 for(int i=0;i<16;i++)hi|=(Bits)flip3(weights>>(i*4))<<(61-3*i);
 block[0]=lo;block[1]=hi;
}

static inline void tile(Bits* dest, const Byte* p, Word stride, int astc) {
  // The common constant tiles outside UV islands, and on flat data maps,
  // have zero covariance and zero weights. Prove all sixteen RGBA words
  // identical before skipping the fit. Never threshold a colour difference.
  v128_t row=wasm_v128_load(p);
  v128_t ref=wasm_i32x4_shuffle(row,row,0,0,0,0);
  if(!wasm_v128_any_true(wasm_v128_xor(row,ref))) {
    v128_t u=wasm_v128_xor(wasm_v128_load(p+stride),ref);
    v128_t v=wasm_v128_xor(wasm_v128_load(p+2*stride),ref);
    v128_t w=wasm_v128_xor(wasm_v128_load(p+3*stride),ref);
    if(!wasm_v128_any_true(wasm_v128_or(wasm_v128_or(u,v),w))) {
      Word c=wasm_u32x4_extract_lane(row,0);
      if(astc) writeASTC(dest,c,c,0);
      else writeBC7(dest,c,c,0);
      return;
    }
  }
 Color px[16], mean=grey(0), diag=grey(0), off=grey(0);
 for(int i=0;i<16;i++) {
  Color c=get(p+(i>>2)*stride+(i&3)*4);
  px[i]=c;mean+=c;
 }
 mean*=.0625f;
 // Principal axis, seeded by the highest-variance colour channel.
 for(int i=0;i<16;i++){
  Color c=px[i]-mean;
  diag+=c*c;
  off+=c*__builtin_shufflevector(c,c,1,2,0,3);
 }
 Color rowX={diag[0],off[0],off[2],0},rowY={off[0],diag[1],off[1],0},rowZ={off[2],off[1],diag[2],0};
 Color seed=diag[0]>diag[1]?(diag[0]>diag[2]?rowX:rowZ):(diag[1]>diag[2]?rowY:rowZ);
 Color axis=rowX*seed[0]+rowY*seed[1]+rowZ*seed[2];
 axis=axis*(1.f/__builtin_sqrtf(dot(axis,axis)+1e-16f));
 float lo=0,hi=0;
 for(int i=0;i<16;i++) {
  float u=dot(px[i]-mean,axis);lo=u<lo?u:lo;hi=u>hi?u:hi;
 }
 Color a=mean+axis*lo,b=mean+axis*hi;
 Bits weights=0;
 float levels=astc?7.f:15.f;
 float scale=levels/(hi-lo+.00001f);
 for(int i=0;i<16;i++){
  Word w=(Word)((dot(px[i]-a,axis))*scale+.5f);
  weights|=(Bits)w<<(4*i);
 }
 if(astc) writeASTC(dest,endpoint(a),endpoint(b),weights);
 else writeBC7(dest,endpoint(a),endpoint(b),weights);
}

void pack(Bits* out,const Byte* pixels, Word w,Word h, int astc) {
 if (w<4 || h<4) {
  Word small[16];
  for(int i=0;i<16;i++)small[i]=((const Word*)pixels)[((i>>2)%h)*w+((i&3)%w)];
  tile(out,(const Byte*)small,16,astc);
  return;
 }
 for(Word y=0;y<h;y+=4)
  for(Word x=0;x<w;x+=4)
   tile(out,pixels+(y*w+x)*4,w*4,astc),out+=2;
}

static inline Word avg(Word a,Word b,Word c,Word d){
 const Word mask=0xfcfcfcfc;
 const Word m=~mask;
 return ((a&mask)>>2)+((b&mask)>>2)+((c&mask)>>2)+((d&mask)>>2)+
  ((((a&m)+(b&m)+(c&m)+(d&m)+0x02020202)&mask)>>2);
}
void next(Word* rgba, Word w, int gamma) {
 // sRGB surfaces average in linear light. The low cost estimate is
 // the quadratic mean on each channel. Data maps use an integer box.
 Word* dst=rgba;
 for(Word y=0;y<w;y+=2) {
  Word* line=rgba+y*w;
  for(Word x=0;x<w;x+=2) {
   Word a=line[x],b=line[x+1],c=line[w+x],d=line[w+x+1];
   if(!gamma) *dst++=avg(a,b,c,d);
   else {
    const Byte* adr=(const Byte*)(line+x);
    Color u=get(adr),v=get(adr+4),r=get(adr+w*4),s=get(adr+w*4+4);
    *dst++=endpoint((Color)wasm_f32x4_sqrt((v128_t)((u*u+v*v+r*r+s*s)*.25f)));
   }
  }
 }
}
