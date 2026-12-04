/* Windtree by ziyue · portable edition 0.10.0
   Unit-speed billiards on periodic orthogonal polygonal obstacles.
   All paths are computed here; renderers never advance the dynamics. */
(function(global){
'use strict';
const EPS=1e-10, CORNER_EPS=2e-8;
const packs={
 rectangle:{name:'Rectangle',en:'Rectangle',genus:5,zeros:4,polygon:[[-.19,-.25],[.19,-.25],[.19,.25],[-.19,.25]]},
 cross:{name:'Cross',en:'Cross',genus:9,zeros:8,polygon:[[-.10,-.31],[.10,-.31],[.10,-.10],[.31,-.10],[.31,.10],[.10,.10],[.10,.31],[-.10,.31],[-.10,.10],[-.31,.10],[-.31,-.10],[-.10,-.10]]},
 lshape:{name:'L-shape',en:'L-shape',genus:6,zeros:5,polygon:[[-.27,-.28],[.27,-.28],[.27,-.08],[-.07,-.08],[-.07,.28],[-.27,.28]]}
};
for(const pack of Object.values(packs))pack.edges=pack.polygon.map((a,i)=>{const b=pack.polygon[(i+1)%pack.polygon.length],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);return{a,b,nx:dy/d,ny:-dx/d,vertical:Math.abs(dx)<EPS,id:i};});
const start=[.41,.37];
function cell(x){return Math.floor(x+.5);}
function inside(x,y,pack){x-=cell(x);y-=cell(y);const v=pack.polygon;let yes=false;for(let i=0,j=v.length-1;i<v.length;j=i++){const a=v[i],b=v[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
function make(deg,id='A'){if(!Number.isFinite(deg))throw new Error('Angle must be finite');const theta=deg*Math.PI/180;return{id,x:start[0],y:start[1],vx:Math.cos(theta),vy:Math.sin(theta),v0x:Math.cos(theta),v0y:Math.sin(theta),theta,deg,t:0,n:0,sx:1,sy:1,ox:0,oy:0,word:[],events:[],segments:[],stop:null,hitTime:null,lastCell:'0,0'};}
function distance(p){return Math.hypot(p.x-start[0],p.y-start[1]);}
function firstHit(p,limit,pack){
 let best=limit+EPS,hit=null;
 const x1=p.x+p.vx*limit,y1=p.y+p.vy*limit;
 const loX=cell(Math.min(p.x,x1)) -1,hiX=cell(Math.max(p.x,x1))+1,loY=cell(Math.min(p.y,y1))-1,hiY=cell(Math.max(p.y,y1))+1;
 for(let i=loX;i<=hiX;i++)for(let j=loY;j<=hiY;j++)for(const e of pack.edges){
   if(p.vx*e.nx+p.vy*e.ny>=-EPS)continue;
   let t,along,lo,hi;
   if(e.vertical){if(Math.abs(p.vx)<EPS)continue;t=(i+e.a[0]-p.x)/p.vx;along=p.y+p.vy*t;lo=j+Math.min(e.a[1],e.b[1]);hi=j+Math.max(e.a[1],e.b[1]);}
   else{if(Math.abs(p.vy)<EPS)continue;t=(j+e.a[1]-p.y)/p.vy;along=p.x+p.vx*t;lo=i+Math.min(e.a[0],e.b[0]);hi=i+Math.max(e.a[0],e.b[0]);}
   if(t<=EPS||t>best+EPS||t>limit+EPS||along<lo-EPS||along>hi+EPS)continue;
   const corner=Math.abs(along-lo)<CORNER_EPS||Math.abs(along-hi)<CORNER_EPS;
   if(!hit||t<best-EPS){best=t;hit={t,vertical:e.vertical,i,j,edge:e.id,corner};}
   else if(hit&&corner)hit.corner=true;
 }
 return hit;
}
function advance(p,dt,pack,options={}){
 if(p.stop||dt<=0)return[];if(!Number.isFinite(dt)||dt>2)throw new Error('Invalid integration time step');
 let left=dt,guard=0;const emitted=[];
 while(left>EPS&&!p.stop){
  if(++guard>256)throw new Error('Impact-event guard exceeded');
  const hit=firstHit(p,left,pack);let travel=hit?Math.min(left,hit.t):left,escape=false,targetHit=false;
  // A target is eligible only after its prescribed number of physical impacts.
  // Resolve the ray/disk entry analytically, including entry within a frame.
  if(options.target&&p.n>=(options.target.minImpacts||0)){
   const q=options.target,wx=p.x-q.x,wy=p.y-q.y,d2=wx*wx+wy*wy,rr=q.radius*q.radius;
   const dot=wx*p.vx+wy*p.vy,disc=dot*dot+rr-d2;
   const entry=d2<=rr+EPS?0:(disc>=0?-dot-Math.sqrt(disc):Infinity);
   if(entry>=-EPS&&entry<=travel+EPS){travel=Math.max(0,entry);targetHit=true;}
  }
  if(options.radius){const wx=p.x-start[0],wy=p.y-start[1],dot=wx*p.vx+wy*p.vy;const disc=dot*dot+options.radius*options.radius-wx*wx-wy*wy;if(disc>=0){const e=-dot+Math.sqrt(disc);if(e>=-EPS&&e<=travel+EPS){travel=Math.max(0,e);escape=true;}}}
  const seg={x0:p.x,y0:p.y,x1:p.x+p.vx*travel,y1:p.y+p.vy*travel,t0:p.t,t1:p.t+travel,n0:p.n,sx:p.sx,sy:p.sy,ox:p.ox,oy:p.oy};
  if(travel>EPS){
   // Coalesce only consecutive flights in the same chart. This stores geometry,
   // not a frame-rate-dependent point cloud, and keeps early replay available.
   const prev=p.segments[p.segments.length-1];
   if(prev&&prev.n0===seg.n0&&prev.sx===seg.sx&&prev.sy===seg.sy&&prev.ox===seg.ox&&prev.oy===seg.oy&&Math.abs(prev.t1-seg.t0)<EPS){
    prev.x1=seg.x1;prev.y1=seg.y1;prev.t1=seg.t1;
   }else p.segments.push(seg);
  }
  p.x=seg.x1;p.y=seg.y1;p.t+=travel;left-=travel;
  if(targetHit){p.stop='target';p.hitTime=p.t;emitted.push({type:'target',t:p.t});break;}
  if(escape){p.stop='escape';p.hitTime=p.t;emitted.push({type:'escape',t:p.t});break;}
  if(hit&&Math.abs(travel-hit.t)<2*EPS){
   if(hit.corner){p.stop='corner';emitted.push({type:'corner',t:p.t,x:p.x,y:p.y});break;}
   const sym=hit.vertical?'V':'H';
   if(hit.vertical){p.ox+=2*p.sx*p.x;p.sx=-p.sx;p.vx=-p.vx;}else{p.oy+=2*p.sy*p.y;p.sy=-p.sy;p.vy=-p.vy;}
   p.n++;p.word.push(sym);
   const event={type:'impact',symbol:sym,t:p.t,x:p.x,y:p.y,index:p.n,i:hit.i,j:hit.j,edge:hit.edge};p.events.push(event);emitted.push(event);
   if(options.targetWord){
    const word=options.targetWord;
    if(sym!==word[p.n-1]){p.stop='word-mismatch';p.hitTime=p.t;break;}
    if(p.n===word.length){p.stop='word-match';p.hitTime=p.t;break;}
   }
   if(p.n>=(options.maxCollisions||Infinity)){p.stop='budget';p.hitTime=p.t;}
  }
 }
 if(p.segments.length>10000)p.segments.splice(0,p.segments.length-10000);
 if(p.events.length>6000)p.events.splice(0,p.events.length-6000);
 if(p.word.length>24000)p.word.splice(0,p.word.length-24000);
 const c=cell(p.x)+','+cell(p.y);if(c!==p.lastCell){p.lastCell=c;emitted.push({type:'cell',t:p.t});}
 return emitted;
}
function invariantError(p){return Math.hypot(p.sx*p.x+p.ox-(start[0]+p.v0x*p.t),p.sy*p.y+p.oy-(start[1]+p.v0y*p.t));}
const api={packs,start,cell,inside,make,distance,firstHit,advance,invariantError};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.WTEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
