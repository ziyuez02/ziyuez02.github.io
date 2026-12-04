const fs=require('fs'),path=require('path'),assert=require('assert');
const E=require('./engine.js');global.WT_FLOW_DATA=JSON.parse(fs.readFileSync(path.join(__dirname,'flow_meshes.json'),'utf8'));const F=require('./surface.js');
const report={version:'0.10.0',seams:{},orbits:[],notes:['3D geometry is a continuous piecewise-affine realization, not a certified embedding.','Topology validation is recorded separately.']};
const d=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
for(const key of Object.keys(E.packs)){
 const pack=E.packs[key];let max=0,tested=0;
 for(let k=0;k<4;k++){
  for(let j=0;j<=100;j++){
   const q=-.5+j/100;
   max=Math.max(max,d(F.local(key,k,-.5,q).p,F.local(key,k,.5,q).p),d(F.local(key,k,q,-.5).p,F.local(key,k,q,.5).p));tested+=2;
  }
  for(const e of pack.edges)for(let j=0;j<=30;j++){
   const x=e.a[0]+(e.b[0]-e.a[0])*j/30,y=e.a[1]+(e.b[1]-e.a[1])*j/30;
   const kk=k^(e.vertical?1:2);
   max=Math.max(max,d(F.local(key,k,x,y).p,F.local(key,kk,x,y).p));tested++;
  }
 }
 assert(max<1e-6,`${key}: seam discontinuity ${max}`);report.seams[key]={pairs:tested,maximum_position_error:max};
 for(const deg of [0,31,45,53.8,95.7,101.05,137.3,270]){
  const p=E.make(deg);let last=null,maxGap=0,maxEndError=0,pieces=0,triangles=new Set();
  for(let step=0;step<1600&&!p.stop;step++){
   E.advance(p,.025,pack);
   const history=F.history(key,p,3);last=null;
   for(const part of history){
    if(last)maxGap=Math.max(maxGap,d(last,part.a.p));last=part.b.p;pieces++;triangles.add([part.sheet,...part.a.cell,part.a.triangle].join('/'));
   }
   if(last)maxEndError=Math.max(maxEndError,d(last,F.current(key,p).p));
  }
  assert(maxGap<1e-6,`${key} ${deg} discontinuity ${maxGap}`);assert(maxEndError<1e-6,`${key} ${deg} endpoint mismatch ${maxEndError}`);
  report.orbits.push({shape:key,angle:deg,t:p.t,collisions:p.n,stopped:p.stop,pieces,triangles:triangles.size,maxGap,maxEndError,position:F.current(key,p).p});
 }
}
for(const key of Object.keys(E.packs)){
 const rows=report.orbits.filter(r=>r.shape===key);assert(d(rows.find(r=>r.angle===53.8).position,rows.find(r=>r.angle===95.7).position)>.001);
}
fs.writeFileSync(path.join(__dirname,'../verification/surface_mapping_0.10.0.json'),JSON.stringify(report,null,2));
console.log('PASS: seams, real angle-dependent trajectories, endpoint identity, all shapes.');console.log(report.seams);
