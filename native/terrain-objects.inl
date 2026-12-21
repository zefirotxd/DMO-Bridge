// Included in the isolated terrain worker after terrain creation.
{
 FILE* inputObjects=NULL;
 if(fopen_s(&inputObjects,"objects.bin","rb"))ExitProcess(40);
 unsigned int count=0;
 if(fread(&count,4,1,inputObjects)!=1||count>8192)ExitProcess(41);
 FILE* portalInput=NULL;
 if(_access_s("portals.in",0)==0&&fopen_s(&portalInput,"portals.in","rb"))ExitProcess(55);
 auto trRoot=nsCsGBTerrain::g_pCurRoot;
 auto& resources=nsCsGBTerrain::g_ObjectResMgr;
 for(unsigned int i=0;i<count;i++){
  CsGBObject::sINFO item;
  item.Reset();
  float values[13];
  if(fread(item.s_cObjectPath,1,160,inputObjects)!=160||
     fread(values,4,13,inputObjects)!=13||item.s_cObjectPath[159])ExitProcess(42);
  fprintf(log,"object %u\n",i);fflush(log);
  auto def=resources.GetUserDefine(&item);
  if(!def)ExitProcess(43);
  CsMapPortal::sINFO link={};
  if(portalInput&&fread(&link,sizeof(link),1,portalInput)!=1)ExitProcess(55);
  if(bool(def->s_dwPlag & sUSER_DEFINE::UD_PORTAL)!=bool(link.s_dwPortalID))ExitProcess(44);
  NiNodePtr model=resources.GetNiObject(item.s_cObjectPath,def);
  if(!model)ExitProcess(45);
  CsGBObject::GlobalApplyUserDefine(model,&item,def);
  auto& transform=item.s_trObject;
  for(int r=0;r<3;r++)for(int c=0;c<3;c++)transform.m_Rotate.SetEntry(r,c,values[3*r+c]);
  transform.m_Translate=NiPoint3(values[9],values[10],values[11]);
  transform.m_fScale=values[12];
  item.s_Bound.Reset();
  if(!nsCSGBFUNC::CalMinMaxBound(model,transform,&item.s_Bound))ExitProcess(46);
  auto placed=trRoot->ResistObject(&item);
  if(!placed)ExitProcess(47);
  if(link.s_dwPortalID){
   if(placed->GetType()!=CsGBObject::OT_PORTAL||link.s_dwSrcMapID!=id)ExitProcess(56);
   auto portal=static_cast<CsGBObj_Portal*>(placed);
   portal->SetPortalID(link.s_dwPortalID);
   portal->SetPortalType(link.s_dwPortalType);
   portal->SetTargetMapID(link.s_dwDestMapID);
   portal->GetSrcTarget()->s_ptCenterPos=NiPoint2(float(link.s_nSrcTargetX),float(link.s_nSrcTargetY));
   portal->GetSrcTarget()->s_fRadius=float(link.s_nSrcRadius);
   portal->GetDestTarget()->s_ptCenterPos=NiPoint2(float(link.s_nDestTargetX),float(link.s_nDestTargetY));
   portal->GetDestTarget()->s_fRadius=float(link.s_nDestRadius);
   portal->SetViewTarget(NiPoint2(float(link.s_nViewTargetX),float(link.s_nViewTargetY)));
  }
 }
 fclose(inputObjects);
 if(portalInput)fclose(portalInput);
 FILE* walls=NULL;
 if(!fopen_s(&walls,"blocks.bin","rb")){
  unsigned int n=0;
  if(fread(&n,4,1,walls)!=1||!n||n>8192)ExitProcess(52);
  auto field=trRoot->GetTrPathInfo();
  auto& info=field->s_PathInfo;
  if(info.s_uiPEGroupCount)ExitProcess(53);
  info.s_uiPEGroupCount=n;
  info.s_pptTranse=NiNew NiPoint2[n];
  info.s_pData=csnew long[n*8];
  field->s_pType=csnew char[n];
  field->s_nDataTotalCount=n*8;
  for(unsigned int k=0;k<n;k++){
   long rect[4];
   if(fread(rect,4,4,walls)!=4||rect[2]<=0||rect[3]<=0)ExitProcess(54);
   long a=rect[2]/2,b=rect[3]/2;
   info.s_pptTranse[k]=NiPoint2(float(rect[0]+a),float(rect[1]+b));
   field->s_pType[k]=CsGBTerrainRoot::sTR_PATHINFO::MESH4;
   long corners[8]={-a,b,a,b,a,-b,-a,-b};
   memcpy(info.s_pData+8*k,corners,sizeof(corners));
  }
  fclose(walls);
 }
 note("placed");
 GET_MV_MAINTAB_DLG->_GetDlgPlayer()->OnBnClickedButtonApplyCollision();
 note("collision");
 FILE* mask=NULL;
 if(fopen_s(&mask,"TerrainTest\\Bridge.emr","r+b"))ExitProcess(48);
 int header[4];
 if(fread(header,4,4,mask)!=4||header[0]!=w*g||header[1]!=h*g||header[2]!=100||header[3]!=w*g/100+1)ExitProcess(49);
 const int cols=header[3],rows=h*g/100+1;
 std::vector<unsigned char> bits(cols*rows);
 if(fread(&bits[0],1,bits.size(),mask)!=bits.size())ExitProcess(50);
 auto pe=g_pCsPathEngine;
 auto blocked=[&](long x,long y){
  long point[]={x,y,(long)trRoot->GetHeight(float(x),float(y))+1};
  auto pos=pe->m_iMesh->positionFor3DPoint(point);
  if(pos.cell<0)pos=pe->m_iMesh->positionNear3DPoint(point,0,20000);
  return pos.cell<0||pos.x!=x||pos.y!=y||pe->m_iMesh->testPointCollision(pe->m_iShapeAgent,pe->m_iContext,pos);
 };
 int changed=0;
 for(int row=0;row<rows-1;row++)for(int col=0;col<cols-1;col++){
  int k=row*cols+col;
  if(!bits[k])continue;
  long x=col*100,y=row*100;
  if(blocked(x,y)||blocked(x+100,y)||blocked(x,y+100)||blocked(x+100,y+100)||blocked(x+50,y+50)){
   bits[k]=0;changed++;
  }
 }
 if(fseek(mask,16,SEEK_SET)||fwrite(&bits[0],1,bits.size(),mask)!=bits.size()||fclose(mask))ExitProcess(51);
 fprintf(log,"blocked %d\n",changed);
 note("emr");
}
