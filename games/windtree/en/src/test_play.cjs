'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const E=require('./engine.js'),P=require('./play.js'),Q=require('./quests.json');
global.WT_FLOW_DATA=require('./flow_meshes.json');const F=require('./surface.js');
const report={version:P.VERSION,checks:[],metrics:{snapshots:0,targets:0,songs:0,maxSnapshotError:0,maxSurfaceEndpointError:0}};
function test(name,f){f();report.checks.push({name,passed:true});}
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
for(const key of Object.keys(E.packs)){
 test(key+' replay is immutable, local straight interpolation, no future segments',()=>{
  for(const angle of [0,31,31.5,53.8,95.7,101.05,180,270]){
   const source=P.simulate(key,angle,{},30),before=JSON.stringify(source);
   const ts=[0,.27,1.35,4.271,9.74,20.999,29.91,...source.events.slice(0,7).flatMap(e=>[e.t-1e-7,e.t,e.t+1e-7])].filter(t=>t>=0&&t<=source.t);
   assert(source.segments.length<=source.n+1);
   for(const t of ts){const q=P.at(source,t),r=P.simulate(key,angle,{},t),error=Math.hypot(q.x-r.x,q.y-r.y);assert(error<2e-7,[key,angle,t,error]);assert(Math.abs(q.t-t)<1e-9);assert(E.invariantError(q)<1e-7);assert(q.events.every(e=>e.t<=t+1e-9));assert(q.segments.every(s=>s.t1<=t+1e-9));assert(q.n===r.n,[key,angle,t,'collision',q.n,r.n]);
    const h=F.history(key,q,30),head=F.current(key,q);if(h.length){const gap=distance(h[h.length-1].b.p,head.p);assert(gap<1e-7,[key,angle,t,gap]);report.metrics.maxSurfaceEndpointError=Math.max(report.metrics.maxSurfaceEndpointError,gap);}
    report.metrics.snapshots++;report.metrics.maxSnapshotError=Math.max(report.metrics.maxSnapshotError,error);
   }assert.strictEqual(JSON.stringify(source),before);
  }
 });
 test(key+' target requires impacts and continuous first entry',()=>{
  const goal=Q.goals[key],p=P.simulate(key,goal.witness,{target:goal},60);assert.strictEqual(p.stop,'target');assert(p.n>=goal.minImpacts);assert(Math.hypot(p.x-goal.x,p.y-goal.y)<=goal.radius+1e-9);report.metrics.targets++;
  for(const angle of [0,90,180,270]){const q=P.simulate(key,angle,{target:goal},60);assert(q.stop!=='target');assert(q.n===0);}
  const fine=E.make(goal.witness);while(!fine.stop&&fine.t<60)E.advance(fine,.02,E.packs[key],{target:goal});assert(Math.abs(fine.hitTime-p.hitTime)<1e-7);
 });
 test(key+' new replay files round-trip and malformed record rejection',()=>{
  const p=P.simulate(key,31,{},24),json=JSON.parse(JSON.stringify(P.serialize(p))),q=P.validateParticle(json,'A');assert(E.invariantError(q)<1e-7);assert(Math.hypot(q.x-p.x,q.y-p.y)<1e-12);assert.deepEqual(q.events,p.events);
  const bad=structuredClone(json);bad.segments[0].x1+=.1;assert.throws(()=>P.validateParticle(bad,'A'));
  const future=structuredClone(json);future.events[0].t=100;assert.throws(()=>P.validateParticle(future,'A'));
 });
}
for(const song of Q.songs)test('song '+song.id+' has a reachable witness on the 0.05-degree input grid',()=>{
 assert(Math.abs(song.witness*20-Math.round(song.witness*20))<1e-8);assert(song.witness>=song.window[0]&&song.witness<=song.window[1]);
 const p=P.simulate(song.shape,song.witness,{targetWord:song.word},song.timeLimit);assert.strictEqual(p.stop,'word-match');assert.strictEqual(p.word.join(''),song.word);assert(song.verifiedAngleCount>=3);report.metrics.songs++;
 const flipped=(song.word[0]==='H'?'V':'H')+song.word.slice(1);const q=P.simulate(song.shape,song.witness,{targetWord:flipped},song.timeLimit);assert.strictEqual(q.stop,'word-mismatch');assert.strictEqual(q.n,1);
});
test('a collision exactly at the time-step endpoint is not skipped',()=>{
 const p=E.make(31),h=E.firstHit(p,1,E.packs.rectangle);assert(h);E.advance(p,h.t,E.packs.rectangle);assert(p.n===1&&p.vy<0);E.advance(p,.001,E.packs.rectangle);assert(p.y<.75);assert(E.invariantError(p)<1e-9);
});
test('different physical edges are detected even with the same H/V symbols',()=>{
 const a={events:[{index:1,i:0,j:0,edge:0,symbol:'H',t:1}]},b={events:[{index:1,i:1,j:0,edge:0,symbol:'H',t:2}]};const d=P.divergence(a,b);assert(d.full);assert(!d.symbol);
});
test('comparison matches event index, not mismatched positions in truncated arrays',()=>{
 const e=i=>({index:i,i:0,j:0,edge:0,symbol:'H',t:i});assert(!P.divergence({events:[e(4),e(5)]},{events:[e(3),e(4)]}).full);
});
test('real nearby directions give a data-derived split',()=>{
 const a=P.simulate('rectangle',31,{},25),b=P.simulate('rectangle',31.25,{},25);const d=P.divergence(a,b);assert(d.full);report.realSplit=d;
});
fs.mkdirSync(path.join(__dirname,'../verification/v0100'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../verification/v0100/unit.json'),JSON.stringify(report,null,2));
console.log('PASS',report.checks.length,'suites;',report.metrics);
