#include <windows.h>
#include <cstdio>
#include <vector>
#include "i_pathengine.h"

struct Plane : iFaceVertexMesh {
 long width,height;
 long faces() const override{return 2;}
 long vertices() const override{return 4;}
 long vertexIndex(long f,long v) const override{
  const long indices[]={0,2,3,0,3,1};
  return indices[3*f+v];
 }
 long vertexX(long i) const override{return (i&1)?width:0;}
 long vertexY(long i) const override{return (i&2)?height:0;}
 float vertexZ(long) const override{return 0;}
 long faceAttribute(long,long) const override{return -1;}
};
struct Buffer : iOutputStream {
 std::vector<char> bytes;
 void put(const char* p,unsigned long n) override{bytes.insert(bytes.end(),p,p+n);}
};
struct Errors : iErrorHandler {
 eAction handle(const char* type,const char* text,const char *const*) override{
  fprintf(stderr,"%s: %s\n",type,text);
  ExitProcess(9);
 }
};
long dimension(const char* s){
 char* end;
 long n=strtol(s,&end,10);
 return *end||n<400||n>1280000||n%100?0:n;
}
int main(int argc,char** argv){
 if(argc!=4&&argc!=5)return 1;
 if(GetFileAttributesA(argv[3])!=INVALID_FILE_ATTRIBUTES)return 7;
 if(argc==5&&(!_stricmp(argv[3],argv[4])||GetFileAttributesA(argv[4])!=INVALID_FILE_ATTRIBUTES))return 12;
 Plane plane;
 plane.width=dimension(argv[1]);plane.height=dimension(argv[2]);
 if(!plane.width||!plane.height)return 1;
 auto dll=LoadLibraryExW(L"PathEngine.dll",NULL,LOAD_LIBRARY_SEARCH_APPLICATION_DIR|LOAD_LIBRARY_SEARCH_SYSTEM32);
 if(!dll)return 2;
 using Factory=iPathEngine* (__stdcall*)(iErrorHandler*);
 auto factory=(Factory)GetProcAddress(dll,MAKEINTRESOURCEA(1));
 if(!factory)return 2;
 static Errors errors;
 auto engine=factory(&errors);
 if(!engine||engine->getInterfaceMajorVersion()!=PATHENGINE_INTERFACE_MAJOR_VERSION||
    engine->getInterfaceMinorVersion()<PATHENGINE_INTERFACE_MINOR_VERSION)return 3;
 const iFaceVertexMesh* geometry=&plane;
 auto mesh=engine->buildMeshFromContent(&geometry,1,NULL);
 if(!mesh)return 4;
 Buffer output;
 mesh->saveGround("xml",true,&output);
 mesh->destroy();
 auto loaded=engine->loadMeshFromBuffer("xml",output.bytes.data(),(unsigned long)output.bytes.size(),NULL);
 if(!loaded)return 5;
 const long bounds[]={-60,60,60,60,60,-60,-60,-60};
 auto agent=engine->newShape(4,bounds);
 if(!agent)return 6;
 loaded->generateCollisionPreprocessFor(agent,NULL);
 loaded->generatePathfindPreprocessFor(agent,NULL);
 long a[]={100,100,0},b[]={plane.width-100,plane.height-100,0};
 auto start=loaded->positionFor3DPoint(a),goal=loaded->positionFor3DPoint(b);
 if(start.cell<0||goal.cell<0)return 6;
 auto route=loaded->findShortestPath(agent,NULL,start,goal);
 if(!route)return 6;
 printf("Path verified: %ld x %ld\n",plane.width,plane.height);
 route->destroy();
 // Only for this flat, unobstructed rectangle. Sample all four corners.
 if(argc==5){
  constexpr long step=100;
  const long columns=plane.width/step+1,rows=plane.height/step+1;
  if(columns*rows>4000000)return 10;
  std::vector<unsigned char> cells(columns*rows,0);
  auto clear=[&](long x,long y){
   long point[]={x,y,0};
   auto pos=loaded->positionFor3DPoint(point);
   return pos.cell>=0&&!loaded->testPointCollision(agent,NULL,pos);
  };
  for(long row=0;row<rows-1;row++){
   for(long col=0;col<columns-1;col++){
    long x=col*step,y=row*step;
    cells[row*columns+col]=clear(x,y)&&clear(x+step,y)&&clear(x,y+step)&&clear(x+step,y+step);
   }
  }
  if(!cells[(rows/2)*columns+columns/2]||cells[0])return 11;
  const long header[]={plane.width,plane.height,step,columns};
  FILE* emr=NULL;
  if(fopen_s(&emr,argv[4],"wbx"))return 12;
  bool written=fwrite(header,sizeof(header),1,emr)==1&&
   fwrite(cells.data(),1,cells.size(),emr)==cells.size();
  if(fclose(emr)||!written)return 13;
 }
 loaded->destroy();agent->destroy();
 FILE* file=NULL;
 if(fopen_s(&file,argv[3],"wbx"))return 7;
 bool ok=fwrite(output.bytes.data(),1,output.bytes.size(),file)==output.bytes.size();
 return fclose(file)==0&&ok?0:8;
}
