"""Build a visualization homotopy of the four *labelled* pieces.
No claim of isometry or injective 3D embeddings during the deformation.
The final vertex map is EXACTLY the existing, tested quotient mesh.
"""
import base64,json,math
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix,diags
from scipy.sparse.linalg import spsolve
ROOT=Path(__file__).resolve().parent
flow=json.loads((ROOT/'flow_meshes.json').read_text())
PACKS={'rectangle':[[-.19,-.25],[.19,-.25],[.19,.25],[-.19,.25]],'lshape':[[-.27,-.28],[.27,-.28],[.27,-.08],[-.07,-.08],[-.07,.28],[-.27,.28]],'cross':[[-.10,-.31],[.10,-.31],[.10,-.10],[.31,-.10],[.31,.10],[.10,.10],[.10,.31],[-.10,.31],[-.10,.10],[-.31,.10],[-.31,-.10],[-.10,-.10]]}
def enc(a,t):return base64.b64encode(np.asarray(a,dtype=t).tobytes()).decode()
def torus(k,x,y):
 phi=[math.pi/4,3*math.pi/4,-math.pi/4,-3*math.pi/4][k]
 er=np.array([math.cos(phi),math.sin(phi),0]);et=np.array([-math.sin(phi),math.cos(phi),0]);ez=np.array([0,0,1.])
 sx=-1 if k&1 else 1;sy=-1 if k&2 else 1;u=2*math.pi*x;v=2*math.pi*y
 return er*(2.6-(1+.46*math.cos(v))*math.cos(u))+et*((1+.46*math.cos(v))*math.sin(u)*sx)+ez*(.46*math.sin(v)*sy)
all_data={};report={}
for key,m in flow.items():
 x,y=np.array(m['x']),np.array(m['y']);nx,ny=len(x),len(y)
 nodes=np.frombuffer(base64.b64decode(m['nodes']),dtype='<i4').reshape(4,nx,ny)
 final=np.frombuffer(base64.b64decode(m['v']),dtype='<f4').reshape(-1,3)
 poly=np.array(PACKS[key]);locs=[];rawidx={};faces=[]
 for k in range(4):
  for i in range(nx):
   for j in range(ny):
    if nodes[k,i,j]>=0:rawidx[k,i,j]=len(locs);locs.append((k,i,j))
 for k in range(4):
  for i in range(nx-1):
   for j in range(ny-1):
    if not m['free'][i*(ny-1)+j]:continue
    a,b,c,d=[rawidx[k,ii,jj] for ii,jj in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]]
    faces.extend([[a,c,b],[a,d,c]] if ((k&1)+((k>>1)&1))%2==0 else [[a,b,c],[a,c,d]])
 nr=len(locs);parent=list(range(nr))
 def find(i):
  while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
  return i
 def join(a,b):
  a,b=find(a),find(b)
  if a!=b:parent[max(a,b)]=min(a,b)
 for idx,(k,i,j) in enumerate(locs):
  if i==0:join(idx,rawidx[k,nx-1,j])
  if j==0:join(idx,rawidx[k,i,ny-1])
 roots={r:i for i,r in enumerate(sorted({find(i) for i in range(nr)}))};remap=np.array([roots[find(i)] for i in range(nr)]);n0=len(roots)
 f0=remap[np.array(faces)]
 base=np.array([torus(k,x[i],y[j]) for k,i,j in locs]);b0=np.zeros((n0,3));count=np.zeros(n0)
 for ii,g in enumerate(remap):b0[g]+=base[ii];count[g]+=1
 b0/=count[:,None]
 fixed={};types=[[] for _ in locs];pairsV=[];pairsH=[];outer=[]
 for idx,(k,i,j) in enumerate(locs):
  xx,yy=x[i],y[j];vflag=False
  for e,a in enumerate(poly):
   b=poly[(e+1)%len(poly)];vec=b-a;w=np.array([xx,yy])-a
   u=float(w@vec/(vec@vec))
   if -1e-9<=u<=1+1e-9 and abs(vec[0]*w[1]-vec[1]*w[0])<1e-9:
    vertical=abs(vec[0])<1e-9;types[idx].append([e,1 if vertical else 2,u]);mate=rawidx[k^(1 if vertical else 2),i,j]
    if idx<mate:(pairsV if vertical else pairsH).append([idx,mate,e])
    if vertical:
     vflag=True;fixed[remap[idx]]=(base[idx]+base[mate])/2
  if i==0:outer.append([idx,rawidx[k,nx-1,j],0])
  if j==0:outer.append([idx,rawidx[k,i,ny-1],1])
  if (not vflag) and (types[idx] or abs(xx)>.37 or abs(yy)>.39):fixed[remap[idx]]=base[idx]
 edges=set()
 for a,b,c in f0:
  for p,q in [(a,b),(b,c),(c,a)]:edges.add(tuple(sorted((p,q))))
 edges=np.array(list(edges));rr=np.r_[edges[:,0],edges[:,1]];cc=np.r_[edges[:,1],edges[:,0]]
 adj=coo_matrix((np.ones(len(rr)),(rr,cc)),shape=(n0,n0)).tocsr();L=diags(np.asarray(adj.sum(1)).ravel())-adj
 fix=np.array(sorted(fixed));free=np.setdiff1d(np.arange(n0),fix)
 # Harmonic extension of boundary DISPLACEMENTS, not of the embedding itself.
 delta=np.zeros_like(b0);delta[fix]=np.array([fixed[i] for i in fix])-b0[fix]
 delta[free]=spsolve(L[free][:,free],-L[free][:,fix]@delta[fix])
 vstage=(b0+delta)[remap]
 target=np.array([final[nodes[k,i,j]] for k,i,j in locs])
 # Tests: LR/TB stay glued; V stage glues ONLY the vertical pair partition.
 def gap(pairs,positions):return max([float(np.linalg.norm(positions[a]-positions[b])) for a,b,*_ in pairs] or [0])
 rec={'raw_vertices':nr,'triangles':len(faces),'target_vertex_ids_equal':all(np.array_equal(target[a],target[b]) for a,b,*_ in outer+pairsV+pairsH),'outer_gap_torus':gap(outer,base),'outer_gap_after_vertical':gap(outer,vstage),'vertical_gap':gap(pairsV,vstage),'horizontal_gap_before_horizontal':gap(pairsH,vstage),'final_all_gap':gap(outer+pairsV+pairsH,target),'overlaps':'May occur; visualization homotopy, not isometric deformation or certified embedding.'}
 assert rec['vertical_gap']<1e-10 and rec['final_all_gap']==0 and rec['outer_gap_after_vertical']<1e-10
 report[key]=rec
 all_data[key]={'loc':[[int(k),float(x[i]),float(y[j]),int(nodes[k,i,j])] for k,i,j in locs],'f':enc(faces,'<u2'),'verticalStage':enc(vstage,'<f4'),'outer':outer,'vertical':pairsV,'horizontal':pairsH,'boundary':types,'genus':m['genus']}
 print(key,rec)
(ROOT/'sewing_data.json').write_text(json.dumps(all_data,separators=(',',':')))
(ROOT.parent/'verification'/'sewing_geometry_0.9.0.json').write_text(json.dumps(report,indent=2))
