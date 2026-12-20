import struct
import numpy as np

def read_rig(path):
    with open(path,'rb') as f:
        def array(fmt,n):
            return np.frombuffer(f.read(4*n),dtype=fmt,count=n)
        def u():
            return int(struct.unpack('<I',f.read(4))[0])
        def label():
            return f.read(u()).rstrip(b'\0').decode('cp949','replace')
        def matrix():
            return np.vstack((array('<f4',12).reshape(3,4),[0,0,0,1]))
        assert u()==0x31474952
        count,ns=u(),u()
        joints=[(label(),u()) for i in range(count)]
        parts=[]
        for index in range(ns):
            name,n,k=label(),u(),u()
            vertices=array('<f4',n*3).reshape(n,3)
            faces=array('<u4',k).reshape(-1,3)
            layers=[array('<f4',2*n).reshape(n,2) for i in range(u())]
            nb=u()
            if nb:
                model=np.linalg.inv(matrix())
                links={u():matrix() for i in range(nb)}
                weights=[{u():struct.unpack('<f',f.read(4))[0] for j in range(u())} for v in range(n)]
                rigid=None
            else:
                rigid=u()
                model=None
                links={}
                weights=[{rigid:1.} for v in range(n)]
            parts.append(dict(name=name,n=n,vertices=vertices,faces=faces,layers=layers,model=model,links=links,weights=weights,rigid=rigid))
        samples=[]
        for i in range(u()):
            samples.append(([matrix() for b in joints],[array('<f4',p['n']*3).reshape(-1,3) for p in parts]))
        assert f.read()==b''
    return joints,parts,samples
