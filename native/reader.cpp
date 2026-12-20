// Lector local x86. Solo abre entradas de Pack01 indicadas por el catálogo.
#include "NiMain.h"
#include "NiAnimation.h"
#include "NiParticle.h"
#include "NiStaticDataManager.h"
#include "NiActorManager.h"
#include "NiSkinInstance.h"
#include "NiSkinData.h"
#include "NiSkinPartition.h"
#include "NiSourceTexture.h"
#include "NiTriBasedGeom.h"
#include "NiCollision.h"
#include "NiCollisionData.h"
#include <windows.h>
#include <cstdio>
#include <vector>
#include <map>
#include <set>
#include <string>
#include <cmath>
#include <algorithm>
#include <io.h>
#include <fcntl.h>
#include "NiFile_Mem.h"
using namespace std;
static FILE *pack;
static const char* localDir;
struct Entry { long long pos; unsigned size; };
static map<string,Entry> entries;
static string canonical(const char* s){
 string k;
 for(;s&&*s;s++)if(*s!='.'&&*s!='/'&&*s!='\\')k+=tolower((unsigned char)*s);
 return k;
}
static bool exists(const char* s,NiFile::OpenMode){return entries.count(canonical(s))!=0;}
static NiFile* openEntry(const char* s,NiFile::OpenMode mode,unsigned){
 auto it=entries.find(canonical(s));
 if(it==entries.end()||mode!=NiFile::READ_ONLY)return nullptr;
 const auto& e=it->second;
 char* bytes=NiAlloc(char,e.size);
 if(!bytes)exit(3);
 if(e.pos<0){
  if(!localDir||e.pos < -8)exit(3);
  string file=string(localDir)+(e.pos==-8?string("/candidate.kfm"):e.pos==-7?string("/candidate.kf"):"/part"+to_string(-e.pos-1)+".nif");
  FILE* local=fopen(file.c_str(),"rb");
  if(!local||fread(bytes,1,e.size,local)!=e.size||fgetc(local)!=EOF)exit(3);
  fclose(local);
 }else if(_fseeki64(pack,e.pos,SEEK_SET)||fread(bytes,1,e.size,pack)!=e.size)exit(3);
 return NiNew NiMemFile(bytes,NiFile::READ_ONLY,e.size);
}
static void put(unsigned v){fwrite(&v,4,1,stdout);}
static void scalar(float v){if(!isfinite(v))exit(15);fwrite(&v,4,1,stdout);}
static void point(const NiPoint3&p){scalar(p.x);scalar(p.z);scalar(-p.y);}
static void label(const char* name){
 string s=name?name:"Mesh";s.resize((s.size()+3)/4*4,0);put(s.size());fwrite(s.data(),1,s.size(),stdout);
}
#include "material.h"
struct Surface {
 NiTriBasedGeom* mesh;
 vector<unsigned> indices;
 vector<NiPoint3> world;
 void sample(){
  auto src=mesh->GetVertices();auto skin=mesh->GetSkinInstance();
  for(unsigned i=0;i<world.size();i++)world[i]=mesh->GetWorldTransform()*src[i];
  if(!skin)return;
  auto data=skin->GetSkinData();auto partitions=skin->GetSkinPartition();
  if(!partitions||!data)exit(11);
  vector<NiTransform> matrices(data->GetBoneCount());
  for(unsigned i=0;i<matrices.size();++i){
   if(!skin->GetBones()[i])exit(11);
   matrices[i]=skin->GetBones()[i]->GetWorldTransform()*data->GetBoneData()[i].m_kSkinToBone;
  }
  for(unsigned h=0;h<partitions->GetPartitionCount();h++){
   auto&q=partitions->GetPartitions()[h];
   if(!q.m_pfWeights||!q.m_pusBones)exit(11);
   for(unsigned i=0;i<q.m_usVertices;i++){
    unsigned vi=q.m_pusVertexMap?q.m_pusVertexMap[i]:i;
    if(vi>=world.size())exit(11);
    NiPoint3 p(0,0,0);float sum=0;
    for(unsigned j=0;j<q.m_usBonesPerVertex;j++){
     unsigned k=i*q.m_usBonesPerVertex+j;float w=q.m_pfWeights[k];if(!w)continue;
     unsigned slot=q.m_pucBonePalette?q.m_pucBonePalette[k]:j;
     if(slot>=q.m_usBones||q.m_pusBones[slot]>=matrices.size())exit(11);
     p+=(matrices[q.m_pusBones[slot]]*src[vi])*w;sum+=w;
    }
    if(sum>0)world[vi]=p;
   }
  }
  }
};
static vector<Surface> surfaces;
static set<NiAVObject*> bones;
static void collect(NiAVObject*o,NiAVObject*root,bool part,bool baseOnly){
 if(!o||o->GetAppCulled())return;
 if(auto n=NiDynamicCast(NiNode,o)){
  for(unsigned i=0;i<n->GetArrayCount();i++)collect(n->GetAt(i),root,part,baseOnly);
 }
 auto g=NiDynamicCast(NiTriBasedGeom,o);
 if(!g||!g->GetVertices()||!g->GetVertexCount())return;
 auto skin=g->GetSkinInstance();
 if(part&&!skin)return;
 if(baseOnly&&!skin&&!g->GetTextureSets())return;
 if(skin){
  for(unsigned j=0;j<skin->GetSkinData()->GetBoneCount();j++){
   auto b=skin->GetBones()[j];if(!b)exit(11);
   if(part&&b->GetName()){auto dest=root->GetObjectByName(b->GetName());if(dest){skin->SetBone(j,dest);b=dest;}}
   for(auto p=b;p&&p!=root;p=p->GetParent())bones.insert(p);
  }
 }
 Surface s;s.mesh=g;s.world.resize(g->GetVertexCount());
 for(unsigned i=0;i<g->GetTriangleCount();i++){
  unsigned short x,y,z;g->GetTriangleIndices(i,x,y,z);
  if(x==y||y==z||x==z)continue;
  if(x>=s.world.size()||y>=s.world.size()||z>=s.world.size())exit(11);
  s.indices.insert(s.indices.end(),{x,y,z});
 }
 if(!s.indices.empty())surfaces.push_back(std::move(s));
}
static void pose(NiAVObject*o,float t){
 if(!o)return;
 for(auto c=o->GetControllers();c;c=c->GetNext())
  if(strstr(c->GetRTTI()->GetName(),"Transform")||NiDynamicCast(NiControllerManager,c))c->Update(t);
 o->UpdateWorldData();
 if(auto n=NiDynamicCast(NiNode,o))for(unsigned j=0;j<n->GetArrayCount();j++)pose(n->GetAt(j),t);
}
#include "rig.h"
static void run(int argc,char**argv){
 bool layout=argc>3&&!strcmp(argv[argc-1],"--layout");if(layout)--argc;
 bool clipMode=argc>3&&!strcmp(argv[argc-1],"--clip");
 bool makeRig=clipMode||(argc>3&&!strcmp(argv[argc-1],"--rig"));if(makeRig)--argc;
 unsigned id=strtoul(argv[2],nullptr,10);
 NiStream object;NiActorManager* actor=nullptr;NiAVObject* root=nullptr;
 float duration=0;
 if(id){
  actor=NiActorManager::Create(argv[1]);if(!actor||!actor->GetNIFRoot())exit(5);
  if(auto ids=getenv("BRIDGE_PROJECT_IDS")){
   char* end=nullptr;
   while(*ids){
    auto code=strtoul(ids,&end,10);
    if(end==ids||!code||!actor->GetSequence(code))exit(25);
    ids=*end?end+1:end;
   }
  }
  root=actor->GetNIFRoot();auto q=actor->GetSequence(id);if(!q)exit(6);
  duration=q->GetEndKeyTime()-q->GetBeginKeyTime();
  if(!isfinite(duration)||duration<0||duration>600||!actor->SetTargetAnimation(id))exit(6);
 }else{
  if(!object.Load(argv[1])||!object.GetObjectCount())exit(5);
  root=NiDynamicCast(NiAVObject,object.GetObjectAt(0));if(!root)exit(5);
 }
 collect(root,root,false,argc>3);
 vector<unsigned> origins(surfaces.size(),0);
 NiStream pieces[5];
 for(int i=3;i<argc&&i<8;i++){
  auto&st=pieces[i-3];if(!st.Load(argv[i]))exit(7);
  for(unsigned j=0;j<st.GetObjectCount();j++)collect(NiDynamicCast(NiAVObject,st.GetObjectAt(j)),root,true,false);
  origins.resize(surfaces.size(),i-2);
 }
 if(surfaces.empty())exit(8);
 const char* value=getenv("BRIDGE_TARGET");
 unsigned target=value&&*value?strtoul(value,nullptr,10):0;
 bool switched=false;
 if(target){
  if(!actor||!actor->GetSequence(target))exit(24);
  duration=1.5f+(float)atof(getenv("BRIDGE_LENGTH"));
 }
 unsigned n=duration>0?min(121u,1u+(unsigned)ceil(duration*24)):1;
 size_t points=bones.size()*2;
 for(auto&s:surfaces)points+=s.world.size();
 if(points*n>6000000)exit(9);
 if(layout){
  put(0x3159414c);put(surfaces.size());
  for(size_t i=0;i<surfaces.size();i++){
   auto g=surfaces[i].mesh;auto& b=g->GetModelBound();auto c=b.GetCenter();
   put(origins[i]);put(g->GetVertexCount());scalar(c.x);scalar(c.y);scalar(c.z);scalar(b.GetRadius());
   fwrite(g->GetVertices(),12,g->GetVertexCount(),stdout);
  }
  NiDelete actor;return;
 }
 if(makeRig){rig(root,actor,duration,clipMode?n:3);NiDelete actor;return;}
 put(0x324f4d44);put(surfaces.size());put(n);put(bones.size());scalar(duration);
 for(auto&s:surfaces){
  label(s.mesh->GetName());put(s.world.size());put(s.indices.size());
  fwrite(s.indices.data(),4,s.indices.size(),stdout);material(s.mesh);
 }
 for(unsigned j=0;j<n;j++){
  float t=n==1?0:duration*j/n;
  if(target&&!switched&&t>=0.5f){
   if(actor->GetCurAnimation()!=id||!actor->SetTargetAnimation(target))exit(24);
   switched=true;
  }
  if(actor)actor->Update(t);
  pose(root,t);
  for(auto&s:surfaces){s.sample();for(auto&p:s.world)point(p);}
  for(auto b:bones){point(b->GetWorldTranslate());point(b->GetParent()?b->GetParent()->GetWorldTranslate():b->GetWorldTranslate());}
 }
 if(target&&(!switched||actor->GetCurAnimation()!=target))exit(24);
 if(actor)NiDelete actor;
}
int main(int argc,char**argv){
 if(argc<3)return 2;
 SetErrorMode(SEM_NOGPFAULTERRORBOX|SEM_FAILCRITICALERRORS);
 _setmode(_fileno(stdout),_O_BINARY);
 if(argc>3&&!strcmp(argv[argc-1],"--folder")){
  NiInit();NiSourceTexture::SetUsePreloading(false);
  run(argc-1,argv);NiShutdown();return 0;
 }
 if(argc==3&&!strcmp(argv[1],"candidate.nif")&&!strcmp(argv[2],"0")){
  NiInit();NiSourceTexture::SetUsePreloading(false);
  run(argc,argv);NiShutdown();return 0;
 }
 localDir=getenv("BRIDGE_COPIES");
 const wchar_t* packPath=_wgetenv(L"BRIDGE_PACK");
 pack=_wfopen(packPath?packPath:L"../client/Data/pack01.pf",L"rb");if(!pack)return 3;
 char name[1024];Entry e;
 while(scanf("%lld %u %1023[^\n]",&e.pos,&e.size,name)==3){
  if(!e.size||e.size>134217728)return 3;
  entries[canonical(name)]=e;
 }
 NiInit();NiSourceTexture::SetUsePreloading(false);
 NiFile::SetFileCreateFunc(openEntry);NiFile::SetFileAccessFunc(exists);
 run(argc,argv);NiShutdown();fclose(pack);
}
