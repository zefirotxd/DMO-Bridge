#include "NiMain.h"
#include "NiAnimation.h"
#include "NiParticle.h"
#include "NiCollision.h"
#include "NiStaticDataManager.h"
#include "NiStream.h"
#include "NiSourceTexture.h"
#include <windows.h>
#include <cstdio>
#include <vector>

int main(int argc,char** argv) {
    if(argc != 2) return 2;
    SetErrorMode(SEM_NOGPFAULTERRORBOX|SEM_FAILCRITICALERRORS);
    FILE* input = std::fopen(argv[1],"rb");
    if(!input) return 3;
    std::fseek(input,0,SEEK_END);
    const long length=std::ftell(input);
    if(length<=0 || length>80*1024*1024){std::fclose(input); return 3;}
    std::rewind(input);
    std::vector<char> bytes(length);
    const auto got=std::fread(bytes.data(),1,bytes.size(),input);
    std::fclose(input);
    if(got!=bytes.size())return 3;
    NiInit();
    // The client subclass adds runtime pointers only; its LoadBinary calls NiNode verbatim.
    NiStream::RegisterLoader("CsNiNode", []()->NiObject* { return NiNew NiNode; });
    NiSourceTexture::SetUsePreloading(false);
    unsigned count=0;
    {
        NiStream stream;
        if(stream.Load(bytes.data(),length)) count=stream.GetObjectCount();
        else std::fprintf(stderr,"%u %s\n",stream.GetLastError(),stream.GetLastErrorMessage());
    }
    NiShutdown();
    if(!count) return 5;
    std::printf("%u\n",count);
    return 0;
}
