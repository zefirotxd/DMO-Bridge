static void matrix(const NiTransform& t){
 for(int r=0;r<3;r++){
  for(int c=0;c<3;c++)scalar(t.m_Rotate.GetEntry(r,c)*t.m_fScale);
  scalar(t.m_Translate[r]);
 }
}
static vector<NiAVObject*> joints;
static map<NiAVObject*,unsigned> jointId;
static unsigned registerBone(NiAVObject* b){
 if(!b)return 0xffffffff;
 if(jointId.count(b))return jointId[b];
 registerBone(b->GetParent());
 if(joints.size()>2048)exit(9);
 unsigned id=joints.size();joints.push_back(b);jointId[b]=id;return id;
}
static void rig(NiAVObject* root,NiActorManager* actor,float duration,unsigned frames){
 if(!actor||!root)exit(5);
 for(auto&s:surfaces){
  auto skin=s.mesh->GetSkinInstance();
  if(!skin)registerBone(s.mesh);
  else for(unsigned j=0;j<skin->GetSkinData()->GetBoneCount();j++)registerBone(skin->GetBones()[j]);
 }
 put(0x31474952);put(joints.size());put(surfaces.size());
 for(auto b:joints){label(b->GetName());put(registerBone(b->GetParent()));}
 for(auto&s:surfaces){
  auto g=s.mesh;auto skin=g->GetSkinInstance();
  label(g->GetName());put(s.world.size());put(s.indices.size());
  fwrite(g->GetVertices(),12,s.world.size(),stdout);
  fwrite(s.indices.data(),4,s.indices.size(),stdout);
  unsigned layers=g->GetTextureSets();if(layers>8)exit(11);
  put(layers);
  for(unsigned i=0;i<layers;i++)fwrite(g->GetTextureSet(i),8,s.world.size(),stdout);
  if(!skin){put(0);put(jointId.at(g));continue;}
  auto data=skin->GetSkinData();auto parts=skin->GetSkinPartition();
  if(!data||!parts||!data->GetBoneCount())exit(11);
  put(data->GetBoneCount());matrix(data->GetRootParentToSkin());
  for(unsigned i=0;i<data->GetBoneCount();i++){
   put(jointId.at(skin->GetBones()[i]));matrix(data->GetBoneData()[i].m_kSkinToBone);
  }
  vector<map<unsigned,float>> weights(s.world.size());
  for(unsigned k=0;k<parts->GetPartitionCount();k++){
   auto&q=parts->GetPartitions()[k];
   if(!q.m_pfWeights||!q.m_pusBones)exit(11);
   for(unsigned i=0;i<q.m_usVertices;i++){
    unsigned v=q.m_pusVertexMap?q.m_pusVertexMap[i]:i;if(v>=weights.size())exit(11);
    map<unsigned,float> row;
    for(unsigned j=0;j<q.m_usBonesPerVertex;j++){
     unsigned x=i*q.m_usBonesPerVertex+j;float w=q.m_pfWeights[x];if(!w)continue;
     unsigned slot=q.m_pucBonePalette?q.m_pucBonePalette[x]:j;
     if(!isfinite(w)||w<0||slot>=q.m_usBones||q.m_pusBones[slot]>=data->GetBoneCount())exit(11);
     row[jointId.at(skin->GetBones()[q.m_pusBones[slot]])]+=w;
    }
    if(!row.empty())weights[v]=row;
   }
  }
  for(auto& row:weights){put(row.size());for(auto& pair:row){put(pair.first);scalar(pair.second);}}
 }
 put(frames);
 for(unsigned i=0;i<frames;i++){
  float t=duration*i/frames;actor->Update(t);pose(root,t);
  for(auto b:joints)matrix(b->GetWorldTransform());
  for(auto&s:surfaces){s.sample();fwrite(s.world.data(),12,s.world.size(),stdout);}
 }
}
