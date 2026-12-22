#include "NiTexturingProperty.h"
#include "NiAlphaProperty.h"
#include "NiPersistentSrcTextureRendererData.h"
#include "NiPixelData.h"
static NiProperty* inherited(NiAVObject* mesh,int type){
 for(auto p=mesh;p;p=p->GetParent())if(auto prop=p->GetProperty(type))return prop;
 return nullptr;
}
template<class D> static bool pixels(D* data){
 if(!data||!data->GetNumMipmapLevels()||!data->GetNumFaces())return false;
 const auto& pf=data->GetPixelFormat();
 unsigned w=data->GetWidth(),h=data->GetHeight(),size=data->GetSizeInBytes();
 if(!w||!h||w>4096||h>4096||!size||size>16777216||!data->GetPixels())return false;
 put(pf.GetFormat());put(w);put(h);put(pf.GetBitsPerPixel());
 for(int i=0;i<4;i++)put(pf.GetCompressed()?0:pf.GetMask((NiPixelFormat::Component)i));
 put(size);fwrite(data->GetPixels(),1,size,stdout);
 for(unsigned i=size;i%4;i++)fputc(0,stdout);
 return true;
}
static void material(NiTriBasedGeom* g){
 auto prop=NiDynamicCast(NiTexturingProperty,inherited(g,NiTexturingProperty::GetType()));
 auto alpha=NiDynamicCast(NiAlphaProperty,inherited(g,NiAlphaProperty::GetType()));
 auto base=prop?prop->GetBaseMap():nullptr;
 auto tex=base?NiDynamicCast(NiSourceTexture,base->GetTexture()):nullptr;
 const char* name=tex?tex->GetFilename():nullptr;
 label(name?name:"");
 const bool blend=alpha&&alpha->GetAlphaBlending();
 put(blend?(1U|((static_cast<unsigned>(alpha->GetSrcBlendMode())+1)<<8)|((static_cast<unsigned>(alpha->GetDestBlendMode())+1)<<16)):0U);
 put(alpha&&alpha->GetAlphaTesting()?alpha->GetTestRef()+1:0);
 unsigned set=base?base->GetTextureIndex():0;
 auto uv=set<g->GetTextureSets()?g->GetTextureSet(set):nullptr;
 put(uv?1:0);
 if(uv)for(unsigned i=0;i<g->GetVertexCount();i++){scalar(uv[i].x);scalar(uv[i].y);}
 if(tex&&(pixels(tex->GetPersistentSourceRendererData())||pixels(tex->GetSourcePixelData())))return;
 put(0xffffffff);
}
