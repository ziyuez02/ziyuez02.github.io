import numpy as np, math, json
from pathlib import Path
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import spsolve
import trimesh
PACKS={
'rectangle':[[-.19,-.25],[.19,-.25],[.19,.25],[-.19,.25]],
'cross':[[-.10,-.31],[.10,-.31],[.10,-.10],[.31,-.10],[.31,.10],[.10,.10],[.10,.31],[-.10,.31],[-.10,.10],[-.31,.10],[-.31,-.10],[-.10,-.10]],
'lshape':[[-.27,-.28],[.27,-.28],[.27,-.08],[-.07,-.08],[-.07,.28],[-.27,.28]]}

def inside(x,y,poly):
    yes=False
    for i,a in enumerate(poly):
        b=poly[(i+1)%len(poly)]
        if ((a[1]>y)!=(b[1]>y)) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:yes=not yes
    return yes

def build(key='rectangle',spacing=.037):
    poly=np.array(PACKS[key]);n=len(poly)
    def coords(k):
        anchors=sorted(set([-.5,.5]+list(poly[:,k])))
        return np.array([x for a,b in zip(anchors[:-1],anchors[1:]) for x in np.linspace(a,b,int(np.ceil((b-a)/spacing))+1)[:-1]]+[.5])
    xs,ys=coords(0),coords(1);nx,ny=len(xs),len(ys)
    locs=[];tri=[];index={};sheets=[];uvs=[]
    def vert(k,i,j):
        key=k,i,j
        if key not in index:
            index[key]=len(locs);locs.append(key);sheets.append(k);uvs.append([xs[i],ys[j]])
        return index[key]
    for k in range(4):
        sign=(-1)**((k&1)+((k>>1)&1))
        for i in range(nx-1):
            for j in range(ny-1):
                if inside((xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2,poly):continue
                a,b,c,d=vert(k,i,j),vert(k,i+1,j),vert(k,i+1,j+1),vert(k,i,j+1)
                tri += [[a,b,c],[a,c,d]] if sign>0 else [[a,c,b],[a,d,c]]
    parent=list(range(len(locs)))
    def root(i):
        while parent[i]!=i:
            parent[i]=parent[parent[i]];i=parent[i]
        return i
    def join(a,b):
        a,b=root(a),root(b)
        if a!=b:parent[max(a,b)]=min(a,b)
    boundary={}
    for v,(k,i,j) in enumerate(locs):
        if i in (0,nx-1):join(v,index[k,nx-1-i,j])
        if j in (0,ny-1):join(v,index[k,i,ny-1-j])
        q=np.array([xs[i],ys[j]])
        for e,a in enumerate(poly):
            b=poly[(e+1)%n];vec=b-a
            t=np.dot(q-a,vec)/np.dot(vec,vec)
            if -1e-7<=t<=1+1e-7 and abs(vec[0]*(q-a)[1]-vec[1]*(q-a)[0])<1e-9:
                flip=1 if abs(vec[0])<1e-9 else 2
                join(v,index[k^flip,i,j]);boundary[v]=(e,np.clip(t,0,1))
    roots={x:i for i,x in enumerate(sorted(set(root(x) for x in range(len(locs)))))}
    remap=np.array([roots[root(i)] for i in range(len(locs))]); faces=remap[np.array(tri)]
    nv=len(roots);positions=np.zeros((nv,3));counts=np.zeros(nv);fixed={}
    R=1.0;r=.46
    # Initial torus bodies arranged in four quadrants, seam ring in the middle.
    phis=[math.pi/4,3*math.pi/4,-math.pi/4,-3*math.pi/4]
    for v,(k,i,j) in enumerate(locs):
        x,y=xs[i],ys[j];u=2*np.pi*x;vv=2*np.pi*y
        phi=phis[k];er=np.array([np.cos(phi),np.sin(phi),0]);et=np.array([-np.sin(phi),np.cos(phi),0]);ez=np.array([0,0,1.])
        sx=1 if k&1==0 else -1;sy=1 if k&2==0 else -1
        p=er*(2.6-(R+r*np.cos(vv))*np.cos(u)) + et*((R+r*np.cos(vv))*np.sin(u)*sx) + ez*(r*np.sin(vv)*sy)
        # fix away from hole to retain toroidal handles
        if abs(x)>.37 or abs(y)>.39:fixed[remap[v]]=p
        if v in boundary:
            e,t=boundary[v];angle=2*np.pi*(e+t)/n
            edge=poly[(e+1)%n]-poly[e];zsign=sy if abs(edge[0])<1e-9 else sx
            p=np.array([.80*np.cos(angle),.80*np.sin(angle),zsign*.45*np.sin(np.pi*t)])
            fixed[remap[v]]=p
        positions[remap[v]]+=p;counts[remap[v]]+=1
    positions/=counts[:,None]
    edges=set()
    for t in faces:
        for a,b in zip(t,np.roll(t,-1)):edges.add(tuple(sorted((a,b))))
    e=np.array(list(edges));row=np.r_[e[:,0],e[:,1]];col=np.r_[e[:,1],e[:,0]]
    adj=coo_matrix((np.ones(len(row)),(row,col)),shape=(nv,nv)).tocsr()
    lap=diags(np.asarray(adj.sum(1)).ravel())-adj
    fixedids=np.array(sorted(fixed));free=np.setdiff1d(np.arange(nv),fixedids)
    positions[fixedids]=[fixed[i] for i in fixedids]
    positions[free]=spsolve(lap[free][:,free],-lap[free][:,fixedids]@positions[fixedids])
    # Taubin fairing acts on the welded quotient, never separately on its charts.
    adj_norm=diags(1/np.asarray(adj.sum(1)).ravel())@adj
    for _ in range(14):
        positions += .40*(adj_norm@positions-positions)
        positions += -.43*(adj_norm@positions-positions)
    # Reverse the global display orientation so the toroidal lobes have outward normals.
    faces=faces[:,[0,2,1]]
    mesh=trimesh.Trimesh(positions,faces,process=False)
    print(key, 'nv',nv,'faces',len(faces),'edges',len(edges),'chi',nv-len(edges)+len(faces),'watertight',mesh.is_watertight,'wind',mesh.is_winding_consistent,'area_min',mesh.area_faces.min())
    nodes=np.full((4,nx,ny),-1,dtype=np.int32)
    for v,(k,i,j) in enumerate(locs):nodes[k,i,j]=remap[v]
    corners=[]
    for e,a in enumerate(poly):
        prev=poly[e-1];b=poly[(e+1)%n]
        z=(a[0]-prev[0])*(b[1]-a[1])-(a[1]-prev[1])*(b[0]-a[0])
        if z>0:
            ii=int(np.argmin(abs(xs-a[0])));jj=int(np.argmin(abs(ys-a[1])))
            corners.append(int(nodes[0,ii,jj]))
    import base64
    enc=lambda a,t:base64.b64encode(np.asarray(a,dtype=t).tobytes()).decode('ascii')
    data={'v':enc(positions,'<f4'),'n':enc(mesh.vertex_normals,'<f4'),'f':enc(faces,'<u2'),
          'nodes':enc(nodes,'<i4'),'free':[0 if inside((xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2,poly) else 1 for i in range(nx-1) for j in range(ny-1)],'x':xs.tolist(),'y':ys.tolist(),'count':int(faces.size),
          'extent':float(np.max(np.linalg.norm(positions,axis=1))*1.35),
          'zeros':corners,'genus':1-(nv-len(edges)+len(faces))//2,
          'mapping':'piecewise-affine quotient realization; not an isometric embedding; global injectivity not certified'}
    # Auditable topology: every edge twice, vertex link a circle, correct Euler characteristic.
    edgeuse={};links=[[] for _ in range(nv)]
    for tri in faces:
        for j in range(3):
            a,b,c=map(int,(tri[j],tri[(j+1)%3],tri[(j+2)%3]))
            edgeuse.setdefault(tuple(sorted((a,b))),[]).append((a,b));links[a].append((b,c))
    link_ok=True
    for link in links:
        graph={}
        for a,b in link:graph.setdefault(a,set()).add(b);graph.setdefault(b,set()).add(a)
        seen=set();todo=[next(iter(graph))]
        while todo:
            v=todo.pop()
            if v in seen:continue
            seen.add(v);todo.extend(graph[v]-seen)
        link_ok &= all(len(s)==2 for s in graph.values()) and len(seen)==len(graph)
    reports[key]={'vertices':nv,'edges':len(edges),'faces':len(faces),'euler':nv-len(edges)+len(faces),
        'genus':data['genus'],'edge_incidence_2':all(len(v)==2 for v in edgeuse.values()),
        'oriented_edges':all(len(v)==2 and v[0]==v[1][::-1] for v in edgeuse.values()),
        'circular_vertex_links':bool(link_ok),'order_2_zeros':len(corners),'minimum_triangle_area':float(mesh.area_faces.min()),
        'globally_injective_3d_realization':'not certified; overlap can occur'}
    assert all([reports[key]['edge_incidence_2'],reports[key]['oriented_edges'],link_ok,mesh.area_faces.min()>1e-10])
    return data
if __name__=='__main__':
    reports={}
    data={key:build(key) for key in PACKS}
    here=Path(__file__).resolve().parent
    (here/'flow_meshes.json').write_text(json.dumps(data,separators=(',',':')))
    (here.parent/'verification'/'flow_mesh_topology_0.7.0.json').write_text(json.dumps(reports,indent=2))

