#include "NiMain.h"
#include "NiAnimation.h"
#include "NiParticle.h"
#include "NiStaticDataManager.h"
#include "NiTriBasedGeom.h"
#include "NiSourceTexture.h"
#include "NiCollision.h"
#include "NiCollisionData.h"
#include <windows.h>
#include <cstdio>
#include <process.h>
#include <cmath>
#include <vector>
using namespace std;

static vector<NiTriBasedGeom*> meshes;
static int collisions;
static void walk(NiAVObject* o){
 if(!o)return;
 o->UpdateWorldData();
 if(o->GetControllers()||o->GetAppCulled())_exit(21);
 if(NiDynamicCast(NiCollisionData,o->GetCollisionObject()))collisions++;
 if(auto g=NiDynamicCast(NiTriBasedGeom,o)){
  if(g->GetSkinInstance())_exit(10);
  if(meshes.size()>=128)_exit(22);
  if(g->GetVertexCount()<3||g->GetTextureSets()>8||!g->GetVertices())_exit(12);
  meshes.push_back(g);
 }
 if(auto n=NiDynamicCast(NiNode,o))for(unsigned i=0;i<n->GetArrayCount();i++)walk(n->GetAt(i));
}
static void load(NiStream& stream,const char* path){
 meshes.clear();collisions=0;
 if(!stream.Load(path))_exit(11);
 if(stream.GetObjectCount()!=1)_exit(23);
 walk(NiDynamicCast(NiAVObject,stream.GetObjectAt(0)));
 if(meshes.empty())_exit(12);
}
static void processMesh(NiTriBasedGeom* g,FILE* f,bool edit){
 const unsigned n=g->GetVertexCount();auto xyz=g->GetVertices();
 const auto& bound=g->GetModelBound();auto c=bound.GetCenter();float r=bound.GetRadius();
 if(!isfinite(r)||r<=0||!isfinite(c.x)||!isfinite(c.y)||!isfinite(c.z))_exit(12);
 if(!edit){

  fwrite(xyz,12,n,f);
  for(int k=0;k<g->GetTextureSets();k++)fwrite(g->GetTextureSet(k),8,n,f);
  unsigned count=0;
  for(unsigned i=0;i<g->GetTriangleCount();i++){
   unsigned short t[3];g->GetTriangleIndices(i,t[0],t[1],t[2]);
   if(t[0]>=n||t[1]>=n||t[2]>=n)_exit(14);
   if(t[0]==t[1]||t[1]==t[2]||t[0]==t[2])continue;
   fwrite(t,2,3,f);count++;
  }
  if(!count)_exit(14);
  const auto& t=g->GetWorldTransform();
  if(!isfinite(t.m_fScale)||fabs(t.m_fScale)<1e-8f)_exit(12);
  printf("[%u,%u,%u,%.9g,%.9g,%.9g,%.9g",n,count,g->GetTextureSets(),r,c.x,c.y,c.z);
  for(int row=0;row<3;row++){
   for(int col=0;col<3;col++)printf(",%.9g",t.m_Rotate.GetEntry(row,col)*t.m_fScale);
   printf(",%.9g",t.m_Translate[row]);
  }
  printf("]");return;
 }
 vector<NiPoint3> positions(n);
 if(fread(positions.data(),12,n,f)!=n)_exit(15);
 unsigned changed=0;
 for(unsigned i=0;i<n;i++){
  const auto& p=positions[i];float d=(p-xyz[i]).Length();
  if(!isfinite(d)||d>r*.15f)_exit(16);
  if(d>0&&(p-c).Length()>r*1.00001f)_exit(17);
  if(d>0)changed++;
 }
 for(unsigned i=0;i<g->GetTriangleCount();i++){
  unsigned short a,b,d;g->GetTriangleIndices(i,a,b,d);
  if(a==b||a==d||b==d)continue;
  if(a>=n||b>=n||d>=n)_exit(14);
  auto old=(xyz[b]-xyz[a]).Cross(xyz[d]-xyz[a]);
  auto now=(positions[b]-positions[a]).Cross(positions[d]-positions[a]);
  if(old.SqrLength()>1e-10f&&old.Dot(now)<=0)_exit(18);
 }
 memcpy(xyz,positions.data(),12*n);
 printf("%u",changed);
}
static void run(bool edit){
 NiStream original;load(original,"original.nif");
 FILE* f=edit?fopen("positions.bin","rb"):fopen("mesh.bin","wb");
 if(!f)_exit(13);
 printf("[%d,[",collisions);
 for(size_t i=0;i<meshes.size();i++){
  if(i)printf(",");
  processMesh(meshes[i],f,edit);
 }
 printf("]]");
 if(edit&&fgetc(f)!=EOF)_exit(15);
 if(fclose(f))_exit(13);
 if(!original.Save(edit?"candidate.nif":"control.nif"))_exit(19);
 if(!edit)return;
 auto before=meshes;
 NiStream verify;load(verify,"candidate.nif");
 if(before.size()!=meshes.size())_exit(20);
 for(size_t i=0;i<before.size();i++){
  auto n=before[i]->GetVertexCount();
  if(meshes[i]->GetVertexCount()!=n||memcmp(meshes[i]->GetVertices(),before[i]->GetVertices(),12*n))_exit(20);
 }
}
int main(int argc,char**){
 SetErrorMode(SEM_NOGPFAULTERRORBOX|SEM_FAILCRITICALERRORS);
 NiInit();NiSourceTexture::SetUsePreloading(false);run(argc>1);NiShutdown();
}
