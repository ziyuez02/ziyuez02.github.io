/* Unit checks for the construction explorer. No browser or packages required. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const E=require('./engine.js'),C=require('./construction.js');
const expected={rectangle:{n:4,c:4,r:0,g:5,area:.19},lshape:{n:6,c:5,r:1,g:6,area:.18},cross:{n:12,c:8,r:4,g:9,area:.208}};
let checks=0;const cases=[];const ok=(condition,msg)=>{assert.ok(condition,msg);checks++;};
for(const [name,p] of Object.entries(E.packs)){
 const d=C.analyze(p.polygon),ex=expected[name];
 for(const k of ['n','c','r'])ok(d[k]===ex[k],name+': '+k);
 ok(d.genus===ex.g,name+': genus');ok(d.chi===2-2*ex.g,name+': Euler');
 ok(Math.abs(d.area-ex.area)<1e-12,name+': area');
 const reverse=C.analyze([...p.polygon].reverse());ok(reverse.c===d.c&&reverse.genus===d.genus,name+': orientation independence');
 for(const corner of d.corners){
  ok(corner.alphaPi+corner.betaPi===2,'free angle');
  ok(corner.conePi===4*corner.betaPi,'four sectors');
  ok(corner.conePi===2*(corner.order+1),'cone/zero relation');
  ok(C.vertexClass(corner.index).length===4,'four lifts of corner');
 }
 for(const edge of d.edges)for(let s=0;s<4;s++){
  const t=C.mate(s,edge.vertical);ok(t!==s&&C.mate(t,edge.vertical)===s,'edge involution');
  for(const lambda of [0,.2,.5,.9,1]){
   const x=edge.a[0]+lambda*(edge.b[0]-edge.a[0]),y=edge.a[1]+lambda*(edge.b[1]-edge.a[1]);
   const [sx,sy]=C.signs[s],[tx,ty]=C.signs[t];
   const dx=tx*x-sx*x,dy=ty*y-sy*y;
   ok(Math.abs(dx-(edge.vertical?-2*sx*edge.a[0]:0))<1e-12&&Math.abs(dy-(edge.vertical?0:-2*sy*edge.a[1]))<1e-12,'translation on identified edge');
  }
 }
 for(let s=0;s<4;s++)ok(new Set([s,C.mate(s,true),C.mate(C.mate(s,true),false),C.mate(s,false)]).size===4,'vertex link cycle');
 cases.push({shape:name,n:d.n,c:d.c,r:d.r,chi:d.chi,genus:d.genus,area:d.area,orders:d.corners.map(v=>v.order)});
}
assert.throws(()=>C.analyze([[0,0],[.2,0],[.3,.2],[0,.2]]));checks++;
const report={version:'0.8.0',checks,passed:true,cases};
const out=path.resolve(__dirname,'../verification/construction_unit_0.8.0.json');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
