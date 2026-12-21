#include <windows.h>
#include <cstdio>
#include <vector>
#include "i_pathengine.h"

struct Plane : iFaceVertexMesh {
 long width,height;
 long nx=1,ny=1;
 std::vector<long> heights;
 long faces() const override{return 2*nx*ny;}
 long vertices() const override{return (nx+1)*(ny+1);}
 long vertexIndex(long f,long v) const override{
  const long offsets[]={0,nx+1,nx+2,0,nx+2,1};
  long cell=f/2;
  return cell%nx+(cell/nx)*(nx+1)+offsets[(f%2)*3+v];
 }
 long vertexX(long i) const override{return (i%(nx+1))*(width/nx);}
 long vertexY(long i) const override{return (i/(nx+1))*(height/ny);}
 float vertexZ(long i) const override{return heights.empty()?0.f:float(heights[i]);}
 long heightAt(long x,long y) const{
  if(heights.empty())return 0;
  const long step=width/nx,i=min(nx-1,x/step),j=min(ny-1,y/step),k=j*(nx+1)+i;
  double u=double(x-i*step)/step,v=double(y-j*step)/step;
  return long(heights[k]*(1-max(u,v))+heights[k+nx+2]*min(u,v)+
   (u>=v?heights[k+1]*(u-v):heights[k+nx+1]*(v-u)))+1;
 }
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
long dimension(const char* s,long minimum=400){
 char* end;
 long n=strtol(s,&end,10);
 return *end||n<minimum||n>1280000||n%100?0:n;
}
int main(int argc,char** argv){
 if(argc!=4&&argc!=5&&argc!=7)return 1;
 if(GetFileAttributesA(argv[3])!=INVALID_FILE_ATTRIBUTES)return 7;
 if(argc>=5&&(!_stricmp(argv[3],argv[4])||GetFileAttributesA(argv[4])!=INVALID_FILE_ATTRIBUTES))return 12;
 Plane plane;
 plane.width=dimension(argv[1]);plane.height=dimension(argv[2]);
 if(!plane.width||!plane.height)return 1;
 if(argc==7){
  const long step=dimension(argv[5],100);
  if(!step||plane.width%step||plane.height%step)return 14;
  plane.nx=plane.width/step;plane.ny=plane.height/step;
  if(plane.nx>128||plane.ny>128)return 14;
  FILE* input=NULL;
  if(fopen_s(&input,argv[6],"rb"))return 15;
  plane.heights.resize(plane.vertices());
  const auto count=fread(plane.heights.data(),sizeof(long),plane.vertices(),input);
  bool exact=count==plane.heights.size()&&fgetc(input)==EOF;
  fclose(input);
  if(!exact)return 16;
 }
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
 long a[]={100,100,plane.heightAt(100,100)},b[]={plane.width-100,plane.height-100,plane.heightAt(plane.width-100,plane.height-100)};
 // A rounded sample on a slope can miss the surface. Only search vertically.
 auto locate=[&](const long* point){
  auto pos=loaded->positionFor3DPoint(point);
  if(pos.cell<0)pos=loaded->positionNear3DPoint(point,0,20000);
  if(pos.x!=point[0]||pos.y!=point[1])pos.cell=-1;
  return pos;
 };
 auto start=locate(a),goal=locate(b);
 if(start.cell<0||goal.cell<0)return 6;
 auto route=loaded->findShortestPath(agent,NULL,start,goal);
 if(!route)return 6;
 printf("Path verified: %ld x %ld\n",plane.width,plane.height);
 route->destroy();
 // Test the four corners of each cell on the unobstructed surface.
 if(argc>=5){
  constexpr long step=100;
  const long columns=plane.width/step+1,rows=plane.height/step+1;
  if(columns*rows>4000000)return 10;
  std::vector<unsigned char> cells(columns*rows,0);
  auto clear=[&](long x,long y){
   long point[]={x,y,plane.heightAt(x,y)};
   auto pos=locate(point);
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
