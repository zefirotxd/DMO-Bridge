#include "NiMain.h"
#include "NiAnimation.h"
#include "NiParticle.h"
#include "NiStaticDataManager.h"
#include "NiKFMTool.h"
#include <windows.h>
#include <algorithm>
#include <cstdio>
#include <cmath>
#include <process.h>
#include <vector>
using namespace std;
using K=NiKFMTool;
static void hex(const char* p){
 if(!p){printf("-");return;}
 for(;*p;p++)printf("%02x",(unsigned char)*p);
}
static void snapshot(K& tool){
 unsigned *ids=nullptr,n=0,*groups=nullptr,ng=0;
 tool.GetGroupIDs(groups,ng);
 tool.GetSequenceIDs(ids,n);
 if(!n||n>512)_exit(41);
 sort(ids,ids+n);
 printf("H %u %d %d %.9g %.9g ",ng,tool.GetDefaultSyncTransType(),tool.GetDefaultNonSyncTransType(),tool.GetDefaultSyncTransDuration(),tool.GetDefaultNonSyncTransDuration());
 hex(tool.GetModelPath());printf(" ");hex(tool.GetModelRoot());puts("");
 for(unsigned i=0;i<n;i++){
  auto s=tool.GetSequence(ids[i]);if(!s)_exit(41);
  printf("S %u %d ",ids[i],s->GetAnimIndex());hex(s->GetFilename());puts("");
  for(unsigned j=0;j<n;j++){
   auto t=tool.GetTransition(ids[i],ids[j]);if(!t)continue;
   auto& pairs=t->GetBlendPairs();auto& chain=t->GetChainInfo();
   printf("T %u %u %d %d %.9g %u %u",ids[i],ids[j],t->GetStoredType(),t->GetType(),t->GetDuration(),pairs.GetSize(),chain.GetSize());
   for(unsigned k=0;k<pairs.GetSize();k++){
    printf(" ");hex(pairs.GetAt(k)->GetStartKey());printf(":");hex(pairs.GetAt(k)->GetTargetKey());
   }
   for(unsigned k=0;k<chain.GetSize();k++)printf(" %u:%.9g",chain.GetAt(k).GetSequenceID(),chain.GetAt(k).GetDuration());
   puts("");
  }
 }
}
static void run(bool edit){
 K tool;if(tool.LoadFile("original.kfm")!=K::KFM_SUCCESS)_exit(41);
 if(!edit){snapshot(tool);return;}
 unsigned a,b;float seconds;char kind;
 while(scanf(" %c %u %u %f",&kind,&a,&b,&seconds)==4){
  auto s=tool.GetSequence(a),d=tool.GetSequence(b);
  if(!s||!d||a==b)_exit(42);
  if(kind=='T'){
   auto t=tool.GetTransition(a,b);
   if(!t||t->GetType()>K::TYPE_CROSSFADE||t->GetChainInfo().GetSize()||t->GetBlendPairs().GetSize()||!isfinite(seconds)||seconds<0||seconds>10)_exit(43);
   auto type=t->GetType();
   if(t->GetStoredType()==type)t->SetDuration(seconds);
   else if(tool.UpdateTransition(a,b,type,seconds)!=K::KFM_SUCCESS)_exit(43);
  }else if(kind=='X'){
   NiFixedString old=s->GetFilename();int slot=s->GetAnimIndex();
   if(tool.UpdateSequence(a,d->GetFilename(),d->GetAnimIndex())!=K::KFM_SUCCESS||tool.UpdateSequence(b,old,slot)!=K::KFM_SUCCESS)_exit(44);
  }else _exit(42);
 }
 if(tool.SaveFile("candidate.kfm",true,true)!=K::KFM_SUCCESS)_exit(45);
 K verify;if(verify.LoadFile("candidate.kfm")!=K::KFM_SUCCESS)_exit(45);
 snapshot(verify);
}
int main(int argc,char**){
 SetErrorMode(SEM_NOGPFAULTERRORBOX|SEM_FAILCRITICALERRORS);
 NiInit();NiSourceTexture::SetUsePreloading(false);run(argc>1);NiShutdown();
}
