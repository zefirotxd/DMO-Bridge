#include "NiMain.h"
#include "NiStaticDataManager.h"
#include <cmath>
#include <cstdio>
#include <direct.h>
#include <io.h>

// Original editor geometry. Each paired vertex traces one edge of a strip.
enum Form { Ring, Shaft, Cylinder, Disk };
static void strip(NiNode* root,int axis,Form form,float radius){
 constexpr int n=64;
 auto v=NiNew NiPoint3[2*n];
 auto t=NiAlloc(unsigned short,12*n);
 for(int i=0;i<n;i++){
  const float angle=6.283185307f*i/n;
  for(int j=0;j<2;j++){
   float r=radius,z=0;
   if(form==Ring)r-=j*4;
   if(form==Disk)r=j?radius:0.1f;
   if(form==Cylinder)z=j*1000.f;
   if(form==Shaft)z=j*100.f;
   float a=r*cosf(angle),b=r*sinf(angle);
   v[2*i+j]=axis==0?NiPoint3(z,a,b):axis==1?NiPoint3(b,z,a):NiPoint3(a,b,z);
  }
  int a=i*2,b=(a+2)%(2*n);
  int indices[]={a,b,a+1,b,b+1,a+1};
  for(int k=0;k<6;k++){
   t[i*12+k]=indices[k];
   t[i*12+6+k]=indices[5-k];
  }
 }
 auto mesh=NiNew NiTriShape(2*n,v,NULL,NULL,NULL,0,NiGeometryData::NBT_METHOD_NONE,4*n,t);
 auto mat=NiNew NiMaterialProperty;
 mat->SetEmittance(NiColor(axis==0,axis==1,axis==2));
 mesh->AttachProperty(mat);
 mesh->SetName(axis==0?"X_axis":axis==1?"Y_axis":"Z_axis");
 root->AttachChild(mesh);
}
static bool generate(const char* name,Form form,int count,float radius,bool nested=false){
 char path[128];
 sprintf_s(path,"ToolData/%s.nif",name);
 if(_access(path,0)==0)return false;
 NiNodePtr root=NiNew NiNode;
 root->SetName(name);
 NiNodePtr parent=root;
 if(nested){
  parent=NiNew NiNode;
  root->AttachChild(parent);
 }
 for(int i=0;i<count;i++){
  int axis=count==1?2:i%3;
  if(count==6&&axis!=2)axis=1-axis;
  strip(parent,axis,form,radius+(i>=3?4:0));
 }
 root->UpdateProperties();
 root->Update(0);
 NiStream out;
 out.InsertObject(root);
 NiStream in;
 if(!out.Save(path)||!in.Load(path))return false;
 auto node=NiDynamicCast(NiNode,in.GetObjectAt(0));
 if(nested&&node)node=NiDynamicCast(NiNode,node->GetAt(0));
 if(!node||node->GetArrayCount()!=count)return false;
 for(int i=0;i<count;i++){
  auto shape=NiDynamicCast(NiTriShape,node->GetAt(i));
  if(!shape||!shape->GetProperty(NiMaterialProperty::GetType()))return false;
 }
 puts(path);
 return true;
}
int main(){
 if(_mkdir("ToolData")!=0)return 1;
 NiInit();
 bool ok=generate("axis",Ring,6,96)&&generate("axisPlane",Disk,1,100)
  &&generate("rotation",Ring,3,100)&&generate("RegionCylinder",Cylinder,1,100)
  &&generate("translate",Shaft,3,3)&&generate("scale",Shaft,3,5)
  &&generate("snap",Ring,3,10)
  &&generate("DirectionLight",Shaft,1,5)&&generate("DirectionLight2",Ring,3,12)
  &&generate("PointLight",Ring,3,100)&&generate("PointLight2",Ring,3,100)
  &&generate("PointLight3",Ring,3,12,true);
 NiShutdown();
 return ok?0:2;
}
