#include "NiMain.h"
#include "NiAnimation.h"
#include "NiParticle.h"
#include "NiStaticDataManager.h"
#include "NiControllerSequence.h"
#include "NiTransformInterpolator.h"
#include "NiLinPosKey.h"
#include "NiLinRotKey.h"
#include "NiLinFloatKey.h"
#include "NiTextKeyExtraData.h"
#include <windows.h>
#include <cstdio>
#include <cmath>
#include <process.h>
#include <string>
#include <set>
using namespace std;
static FILE* f;
static unsigned word(){
 unsigned n;if(fread(&n,4,1,f)!=1)_exit(31);return n;
}
static string info(NiControllerSequence* seq,unsigned i){
 const char *name,*prop,*type,*cid,*iid;
 seq->GetInterpInfoAt(i,name,prop,type,cid,iid);
 return string(name?name:"")+"|"+(prop?prop:"")+"|"+(type?type:"")+"|"+(cid?cid:"")+"|"+(iid?iid:"");
}
static void convert(){
 NiStream src;
 if(!src.Load("source.kf")||src.GetObjectCount()!=1)_exit(32);
 auto seq=NiDynamicCast(NiControllerSequence,src.GetObjectAt(0));
 if(!seq||seq->GetFrequency()!=1.0f)_exit(32);
 f=fopen("tracks.bin","rb");if(!f)_exit(31);
 unsigned frames=word(),count=word();
 if(frames<2||frames>121||count>seq->GetArraySize())_exit(31);
 float start=seq->GetBeginKeyTime(),end=seq->GetEndKeyTime();
 if(!(end>start))_exit(32);
 set<unsigned> used;
 for(unsigned k=0;k<count;k++){
  unsigned len=word();if(!len||len>1024)_exit(31);
  string bone(len,0);if(fread(&bone[0],1,len,f)!=len)_exit(31);
  unsigned index=~0u;
  for(unsigned j=0;j<seq->GetArraySize();j++){
   const char *name,*prop,*type,*cid,*iid;
   seq->GetInterpInfoAt(j,name,prop,type,cid,iid);
   if(name&&bone==name&&type&&!strcmp(type,"NiTransformController")){
    if(index!=~0u)_exit(33);
    index=j;
   }
  }
  if(index==~0u||!used.insert(index).second)_exit(33);
  auto pos=NiNew NiLinPosKey[frames+1];
  auto rot=NiNew NiLinRotKey[frames+1];
  auto scale=NiNew NiLinFloatKey[frames+1];
  float first[8];
  for(unsigned j=0;j<=frames;j++){
   float x[8];if(fread(x,4,8,f)!=8)_exit(31);
   if(!j)memcpy(first,x,sizeof(x));
   if(j==frames&&seq->GetCycleType()==NiTimeController::LOOP)memcpy(x,first,sizeof(x));
   for(auto v:x)if(!isfinite(v))_exit(31);
   float t=j==frames?end:start+(end-start)*j/frames;
   NiQuaternion q(x[3],x[4],x[5],x[6]);q.Normalize();
   pos[j]=NiLinPosKey(t,NiPoint3(x[0],x[1],x[2]));
   rot[j]=NiLinRotKey(t,q);
   scale[j]=NiLinFloatKey(t,x[7]);
  }
  NiTransformInterpolatorPtr interp=NiNew NiTransformInterpolator;
  interp->ReplacePosData(pos,frames+1,NiAnimationKey::LINKEY);
  interp->ReplaceRotData(rot,frames+1,NiAnimationKey::LINKEY);
  interp->ReplaceScaleData(scale,frames+1,NiAnimationKey::LINKEY);
  seq->ReplaceInterpolatorAt(interp,index);
 }
 if(fgetc(f)!=EOF)_exit(31);fclose(f);
 if(!src.Save("candidate.kf"))_exit(34);
 NiStream dst;
 if(!dst.Load("candidate.kf")||dst.GetObjectCount()!=1)_exit(34);
 auto check=NiDynamicCast(NiControllerSequence,dst.GetObjectAt(0));
 if(!check||check->GetName()!=seq->GetName()||check->GetArraySize()!=seq->GetArraySize()||check->GetBeginKeyTime()!=start||check->GetEndKeyTime()!=end||check->GetCycleType()!=seq->GetCycleType()||check->GetFrequency()!=seq->GetFrequency())_exit(34);
 for(unsigned j=0;j<seq->GetArraySize();j++)if(info(seq,j)!=info(check,j))_exit(34);
 auto a=seq->GetTextKeys(),b=check->GetTextKeys();
 if((!a)!=(!b)||(a&&!a->IsEqual(b)))_exit(34);
}
int main(){
 SetErrorMode(SEM_NOGPFAULTERRORBOX|SEM_FAILCRITICALERRORS);
 NiInit();NiSourceTexture::SetUsePreloading(false);convert();NiShutdown();
}
