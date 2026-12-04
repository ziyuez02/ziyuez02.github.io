/* Windtree by ziyue · 0.7.0
 * A static piecewise-affine realization of the actual four-copy quotient.
 * No time-, angle-, collision-count-, or aesthetic path formula is used here.
 * Coordinates locate a triangle in the flat atlas; barycentric weights place
 * the same point on its sewn 3D triangle. Geometry is not the flat metric.
 * Distinct triangles may overlap in R3: global injectivity is not claimed.
 */
(function(global){
'use strict';
const cache={};
function decode(base,Type){const b=atob(base),bytes=new Uint8Array(b.length);for(let i=0;i<b.length;i++)bytes[i]=b.charCodeAt(i);return new Type(bytes.buffer);}
function mesh(key){if(cache[key])return cache[key];const data=WT_FLOW_DATA[key];if(!data)throw Error('Missing flow mesh '+key);return cache[key]={...data,key,v:decode(data.v,Float32Array),n:decode(data.n,Float32Array),f:decode(data.f,Uint16Array),nodes:decode(data.nodes,Int32Array),nx:data.x.length,ny:data.y.length};}
function interval(a,x){let lo=0,hi=a.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(a[mid]<=x)lo=mid;else hi=mid;}return Math.max(0,Math.min(a.length-2,lo));}
function gridcell(m,x,y){const ii=interval(m.x,x),jj=interval(m.y,y);for(const i of [ii,ii-1,ii+1])for(const j of [jj,jj-1,jj+1]){if(i<0||j<0||i>=m.nx-1||j>=m.ny-1)continue;if(x<m.x[i]-1e-8||x>m.x[i+1]+1e-8||y<m.y[j]-1e-8||y>m.y[j+1]+1e-8)continue;if(m.free[i*(m.ny-1)+j])return[i,j];}throw Error('Atlas point is not in the free domain: '+[m.key,x,y].join(','));}
function evalTriangle(m,k,x,y,i,j,triangle){
 const u=(x-m.x[i])/(m.x[i+1]-m.x[i]),v=(y-m.y[j])/(m.y[j+1]-m.y[j]);
 if(triangle===undefined)triangle=v<=u?0:1;
 const id=(a,b)=>m.nodes[(k*m.nx+a)*m.ny+b];
 const ids=triangle===0?[id(i,j),id(i+1,j),id(i+1,j+1)]:[id(i,j),id(i+1,j+1),id(i,j+1)];
 const weights=triangle===0?[1-u,u-v,v]:[1-v,u,v-u];
 if(ids.some(n=>n<0))throw Error('Invalid chart triangle');
 const p=[0,0,0],n=[0,0,0];for(let a=0;a<3;a++)for(let b=0;b<3;b++){p[b]+=weights[a]*m.v[ids[a]*3+b];n[b]+=weights[a]*m.n[ids[a]*3+b];}
 return{p,n,ids,weights,sheet:k,cell:[i,j],triangle,local:[x,y]};
}
function local(key,k,x,y){const m=mesh(key);x=Math.max(-.5,Math.min(.5,x));y=Math.max(-.5,Math.min(.5,y));const [i,j]=gridcell(m,x,y);return evalTriangle(m,k,x,y,i,j);}
function current(key,particle){const k=(particle.sx<0?1:0)+(particle.sy<0?2:0),x=particle.x-Math.floor(particle.x+.5),y=particle.y-Math.floor(particle.y+.5);return local(key,k,x,y);}
function unique(a){a.sort((x,y)=>x-y);return a.filter((v,i)=>!i||v-a[i-1]>1e-11);}
function segment(key,s){
 const m=mesh(key),k=(s.sx<0?1:0)+(s.sy<0?2:0),dx=s.x1-s.x0,dy=s.y1-s.y0,dtime=s.t1-s.t0;
 if(dtime<=1e-12)return[];
 const ts=[0,1];
 // Cell boundaries, then every chart grid line. Segment length is bounded by
 // the integrator, but this routine also handles long exported segments.
 for(const [a,b,d,grid] of [[s.x0,s.x1,dx,m.x],[s.y0,s.y1,dy,m.y]]){
  if(Math.abs(d)<1e-14)continue;const lo=Math.min(a,b),hi=Math.max(a,b);
  for(let c=Math.floor(lo+.5)-1;c<=Math.floor(hi+.5)+1;c++)for(const q of grid){const t=(c+q-a)/d;if(t>1e-11&&t<1-1e-11)ts.push(t);}
 }
 const stops=unique(ts),pieces=[];
 for(let r=0;r<stops.length-1;r++){
  const ta=stops[r],tb=stops[r+1],mid=(ta+tb)/2,cx=Math.floor(s.x0+dx*mid+.5),cy=Math.floor(s.y0+dy*mid+.5);
  const x=t=>s.x0+dx*t-cx,y=t=>s.y0+dy*t-cy;
  const [i,j]=gridcell(m,x(mid),y(mid)),wx=m.x[i+1]-m.x[i],wy=m.y[j+1]-m.y[j];
  const det=(s.x0-cx-m.x[i])/wx-(s.y0-cy-m.y[j])/wy,vel=dx/wx-dy/wy;
  const parts=[ta,tb];if(Math.abs(vel)>1e-14){const tt=-det/vel;if(tt>ta+1e-11&&tt<tb-1e-11)parts.push(tt);}parts.sort((a,b)=>a-b);
  for(let q=0;q<parts.length-1;q++){
   const a=parts[q],b=parts[q+1],mm=(a+b)/2,triangle=(y(mm)-m.y[j])/wy<=(x(mm)-m.x[i])/wx?0:1;
   pieces.push({a:evalTriangle(m,k,x(a),y(a),i,j,triangle),b:evalTriangle(m,k,x(b),y(b),i,j,triangle),t0:s.t0+a*dtime,t1:s.t0+b*dtime,sheet:k});
  }
 }
 return pieces;
}
let caches=new WeakMap();
function history(key,p,seconds=30){
 const out=[],after=p.t-seconds;
 for(const s of p.segments){
  if(s.t1<after-1e-10)continue;
  let c=caches.get(s);
  if(!c||c.key!==key||c.t!==s.t1){c={key,t:s.t1,pieces:segment(key,s)};caches.set(s,c);}
  for(const piece of c.pieces)if(piece.t1>=after-1e-10)out.push(piece);
 }
 return out;
}
const api={mesh,local,current,segment,history,clearCache:()=>{caches=new WeakMap();}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.WTFlow=api;
})(typeof globalThis!=='undefined'?globalThis:this);
