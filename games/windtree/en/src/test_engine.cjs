'use strict';
const fs=require('fs'),E=require('./engine.js');
const checks=[];function test(name,fn){fn();checks.push({name,passed:true});}function assert(b,msg){if(!b)throw new Error(msg);}
for(const [name,pack] of Object.entries(E.packs)){
 test(name+' valid launch point',()=>assert(!E.inside(...E.start,pack),'invalid start'));
 test(name+' direction / no penetration / development',()=>{
  for(let k=0;k<40;k++){let p=E.make((k*137.508+13.21)%360);for(let j=0;j<1800&&!p.stop;j++){
    E.advance(p,.021,pack);assert(Math.abs(Math.hypot(p.vx,p.vy)-1)<1e-12,'speed');if(!p.stop)assert(!E.inside(p.x,p.y,pack),'penetration');assert(E.invariantError(p)<2e-7,'developed coordinates');
  }}
 });
 test(name+' step-size stability',()=>{const a=E.make(31.125),b=E.make(31.125);for(let j=0;j<1500;j++)E.advance(a,.02,pack);for(let j=0;j<600;j++)E.advance(b,.05,pack);assert(a.n===b.n,'collision count');assert(Math.hypot(a.x-b.x,a.y-b.y)<1e-7,'position mismatch');});
 test(name+' exact escape time',()=>{const p=E.make(0);for(let j=0;j<1500&&!p.stop;j++)E.advance(p,.02,pack,{radius:7});assert(p.stop==='escape'&&Math.abs(p.hitTime-7)<1e-8,'escape');});
 test(name+' exact collision budget',()=>{const p=E.make(31);for(let j=0;j<12000&&!p.stop;j++)E.advance(p,.02,pack,{maxCollisions:50});assert(p.n===50&&p.stop==='budget','budget overshoot');});
}
test('corner event stops instead of reflecting',()=>{const theta=Math.atan2(.25-E.start[1],.81-E.start[0])*180/Math.PI,p=E.make(theta);for(let j=0;j<100&&!p.stop;j++)E.advance(p,.02,E.packs.rectangle);assert(p.stop==='corner'&&p.n===0,'corner behaviour');});
fs.writeFileSync(require('path').join(__dirname,'..','verification','engine_report.json'),JSON.stringify({checks,count:checks.length,passed:true},null,2));console.log('PASS',checks.length,'checks');
