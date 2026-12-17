// Offline vertex ambient occlusion. Input is a packed triangle mesh, unit = metre.
#include <cstdio>
#include <vector>
#include <algorithm>
#include <cmath>
#include <numeric>
using namespace std;
struct V {
 float x,y,z;
 float &operator[](int k){return (&x)[k];}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(float b)const{return {x*b,y*b,z*b};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{return (*this)*(1.f/sqrtf(max(1e-12f,dot(*this))));}
};
struct Tri{V a,b,c,m;};
struct Box{V lo{1e9,1e9,1e9}, hi{-1e9,-1e9,-1e9}; int a,b,l=-1,r=-1;
 void grow(V v){for(int i=0;i<3;i++){lo[i]=min(lo[i],v[i]);hi[i]=max(hi[i],v[i]);}}
};
vector<Tri> tri; vector<Box> tree;
int build(int a,int b){
 int n=tree.size(); tree.emplace_back(); Box box;box.a=a;box.b=b;
 for(int i=a;i<b;i++){auto t=tri[i];box.grow(t.a);box.grow(t.a+t.b);box.grow(t.a+t.c);}
 if(b-a>7){V ext=box.hi-box.lo;int k=ext.y>ext.x?1:0;if(ext.z>ext[k])k=2;
 int m=(a+b)/2;
 nth_element(tri.begin()+a,tri.begin()+m,tri.begin()+b,[k](Tri t,Tri u){return t.m[k]<u.m[k];});
 box.l=build(a,m);box.r=build(m,b);}
 tree[n]=box;return n;
}
float hit(int n,V o,V d,V inv,float best){
 const Box &b=tree[n];float near=0,far=best;V u=b.lo-o,v=b.hi-o;
 for(int k=0;k<3;k++){float s=u[k]*inv[k],t=v[k]*inv[k];near=max(near,min(s,t));far=min(far,max(s,t));}
 if(far<near)return best;
 if(b.l>=0)return hit(b.r,o,d,inv,hit(b.l,o,d,inv,best));
 for(int i=b.a;i<b.b;i++){
 const Tri &t=tri[i];V p=d.cross(t.c);float det=t.b.dot(p);if(fabsf(det)<1e-10)continue;
 float a=1.f/det;V s=o-t.a;float x=s.dot(p)*a;if(x<0||x>1)continue;
 V q=s.cross(t.b);float y=d.dot(q)*a;if(y<0||y+x>1)continue;float z=t.c.dot(q)*a;
 if(z>.00025f&&z<best)best=z;}
 return best;
}
int main(){
 int n,f;if(!fread(&n,4,1,stdin)||!fread(&f,4,1,stdin))return 1;
 vector<V> v(n),norm(n);vector<unsigned> ix(3*f);vector<float> ao(n);
 if(fread(v.data(),12,n,stdin)!=n||fread(norm.data(),12,n,stdin)!=n||fread(ix.data(),4,f*3,stdin)!=f*3)return 1;
 for(int i=0;i<f*3;i+=3){V a=v[ix[i]],b=v[ix[i+1]],c=v[ix[i+2]];tri.push_back({a,b-a,c-a,(a+b+c)*(1.f/3)});}
 build(0,f);
 #pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<n;i++){
 V z=norm[i].unit(),x=z.cross(fabsf(z.y)>.9?V{1,0,0}:V{0,1,0}).unit(),y=z.cross(x);
 V o=v[i]+z*.0012; float a=0;
 constexpr int samples=40;
 for(int k=0;k<samples;k++){
 float p=(k+.5f)/samples,r=sqrtf(p),t=k*2.399963f;
 V d=x*(cosf(t)*r)+y*(sinf(t)*r)+z*sqrtf(1-p);V inv={1/d.x,1/d.y,1/d.z};
 float h=hit(0,o,d,inv,.44f);
 a+=max(0.f,1-h/.44f)/(1+h*9);}
 ao[i]=powf(1-.86f*a/samples,1.75f);
 }
 fwrite(ao.data(),4,n,stdout);
 const int size=512;
 vector<unsigned char> shadow(size*size);
 #pragma omp parallel for schedule(dynamic,128)
 for(int i=0;i<size*size;i++){
 V o{((i%size+.5f)/size-.5f)*6,-.012f,((i/size+.5f)/size-.5f)*6};
 float a=0;
 for(int k=0;k<96;k++){
 float u=(k+.5f)/96,t=2.399963f*k,r=sqrtf(u);
 V d={r*cosf(t)-.15f,sqrtf(1-u),r*sinf(t)+.23f};
 V inv={1/d.x,1/d.y,1/d.z};
 float h=hit(0,o,d,inv,2.9f);
 a+=max(0.f,(1-h/2.9f))/(1+h*.25f);}
 shadow[i]=(unsigned char)(255*min(.976f,a/96*1.76f)*min(1.f,(3.f-max(fabsf(o.x),fabsf(o.z)))*1.4f));
 }
 FILE *out=fopen(".build/ground.bin","wb");fwrite(shadow.data(),1,size*size,out);fclose(out);
}
