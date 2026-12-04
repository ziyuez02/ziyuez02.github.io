/* Windtree 0.10.0 · history and challenge primitives. No rendering or random
   alteration of dynamics. Testable with Node; histories are NOT reintegrated. */
(function(global){'use strict';
const E=typeof module!=='undefined'&&module.exports?require('./engine.js'):global.WTEngine;
const VERSION='0.10.0',TOL=1e-9;
function floorIndex(a,value,key){let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m][key]<=value+1e-11)lo=m+1;else hi=m;}return lo-1;}
function earliest(p){return Math.max(p.segments.length?p.segments[0].t0:0,p.events.length&&p.events[0].index>1?p.events[0].t:0);}
function at(p,time){
 const t=Math.max(earliest(p),Math.min(p.t,Number.isFinite(time)?time:0));
 if(t>=p.t-1e-11)return p;
 const q=E.make(p.deg,p.id);q.t=t;q.stop=null;q.hitTime=null;
 const i=floorIndex(p.segments,t,'t0');
 if(i>=0){const s=p.segments[i],span=s.t1-s.t0,part=span>0?Math.max(0,Math.min(1,(t-s.t0)/span)):0;
  Object.assign(q,{x:s.x0+(s.x1-s.x0)*part,y:s.y0+(s.y1-s.y0)*part,sx:s.sx,sy:s.sy,ox:s.ox,oy:s.oy});
  q.vx=s.sx*q.v0x;q.vy=s.sy*q.v0y;
  q.segments=p.segments.slice(0,i);
  if(t>s.t0+1e-11)q.segments.push(t>=s.t1-1e-11?s:{...s,x1:q.x,y1:q.y,t1:t});
 }
 const ei=floorIndex(p.events,t,'t');q.events=p.events.slice(0,ei+1);q.word=q.events.map(e=>e.symbol);
 q.n=ei>=0?p.events[ei].index:i>=0?(p.segments[i].n0||0):0;
 // At an impact whose outgoing segment has not been recorded (e.g. exact
 // paused event), the incoming chart must be reflected once, not teleported.
 const e=ei>=0?p.events[ei]:null,s=i>=0?p.segments[i]:null;
 if(e&&s&&Math.abs(e.t-t)<1e-10&&s.t0<t-1e-10&&Math.abs(s.t1-t)<1e-10){
  if(e.symbol==='V'){q.ox+=2*q.sx*q.x;q.sx=-q.sx;q.vx=-q.vx;}else{q.oy+=2*q.sy*q.y;q.sy=-q.sy;q.vy=-q.vy;}
 }
 q.lastCell=E.cell(q.x)+','+E.cell(q.y);return q;
}
function signature(e){return e?`${e.i},${e.j}:${e.edge}:${e.symbol}`:null;}
function divergence(a,b){
 let full=null,symbol=null;const byIndex=new Map(b.events.map(e=>[e.index,e]));
 for(const ea of a.events){const eb=byIndex.get(ea.index);if(!eb)continue;
  if(!symbol&&ea.symbol!==eb.symbol)symbol={index:ea.index,a:ea,b:eb};
  if(!full&&signature(ea)!==signature(eb))full={index:ea.index,a:ea,b:eb};
  if(full&&symbol)break;
 }
 return{full,symbol};
}
function times(a,b,dual){return [...new Set((dual?[...a.events,...b.events]:a.events).map(e=>e.t))].sort((a,b)=>a-b);}
function simulate(key,angle,options={},timeLimit=60){const p=E.make(angle);while(!p.stop&&p.t<timeLimit-1e-9)E.advance(p,Math.min(.125,timeLimit-p.t),E.packs[key],options);return p;}
function target(key,angle,time,radius=.30,minImpacts=4){const p=simulate(key,angle,{},time);if(p.stop||p.n<minImpacts)throw Error('Invalid target witness');return{x:p.x,y:p.y,radius,minImpacts,witness:angle,timeLimit:60};}
function returnConfig(input){const c=input&&input.config;if(!c||!E.packs[c.shape])throw Error('Unknown obstacle or record format');
 for(const v of [c.angleA,c.angleB])if(!Number.isFinite(v)||v<0||v>=360)throw Error('Angle is outside the valid range');
 if(!['target','escape','impacts','return'].includes(c.rule))throw Error('Unknown race rule');return c;}
function validateParticle(raw,id){
 if(!raw||raw.id!==id||!Number.isFinite(raw.deg)||raw.deg<0||raw.deg>=360||!Number.isFinite(raw.t)||raw.t<0||raw.t>1e7)throw Error('Invalid orbit identifier or time');
 if(!Array.isArray(raw.segments)||raw.segments.length>10000||!Array.isArray(raw.events)||raw.events.length>6000)throw Error('Record exceeds capacity');
 const p=E.make(raw.deg,id);let end=null;
 for(const s of raw.segments){
  for(const k of ['x0','y0','x1','y1','t0','t1','sx','sy','ox','oy'])if(!Number.isFinite(s[k]))throw Error('Orbit segment contains invalid values');
  if(![1,-1].includes(s.sx)||![1,-1].includes(s.sy)||!(s.t1>s.t0)||s.t0<0||s.t1>raw.t+1e-7)throw Error('Invalid orbit-segment order');
  if(end&&(Math.abs(s.t0-end.t1)>1e-7||Math.hypot(s.x0-end.x1,s.y0-end.y1)>1e-7))throw Error('Replay trajectory is discontinuous');
  if(Math.abs(Math.hypot(s.x1-s.x0,s.y1-s.y0)-(s.t1-s.t0))>1e-6)throw Error('Orbit speed verification failed');
  for(const [x,y,t]of [[s.x0,s.y0,s.t0],[s.x1,s.y1,s.t1]])if(Math.hypot(s.sx*x+s.ox-E.start[0]-p.v0x*t,s.sy*y+s.oy-E.start[1]-p.v0y*t)>1e-5)throw Error('Unfolding-invariant verification failed');
  end=s;
 }
 let prev=-1,index=0;
 for(const e of raw.events){if(e.type!=='impact'||!['H','V'].includes(e.symbol)||!Number.isFinite(e.t)||e.t<=prev||e.t>raw.t+1e-7||!Number.isInteger(e.index)||e.index<=index)throw Error('Invalid impact-event order');
  for(const k of ['x','y','i','j','edge'])if(!Number.isFinite(e[k]))throw Error('Invalid impact-event data');prev=e.t;index=e.index;
 }
 for(const k of ['x','y','vx','vy','sx','sy','ox','oy','n'])if(!Number.isFinite(raw[k]))throw Error('Final state is incomplete');
 if(![1,-1].includes(raw.sx)||![1,-1].includes(raw.sy)||!Number.isInteger(raw.n)||raw.n<0||Math.hypot(raw.vx-raw.sx*p.v0x,raw.vy-raw.sy*p.v0y)>1e-7)throw Error('Invalid final-state direction');
 if(end&&(Math.abs(end.t1-raw.t)>1e-6||Math.hypot(end.x1-raw.x,end.y1-raw.y)>1e-6))throw Error('Final state does not match history');
 if(index!==raw.n)throw Error('Impact count does not match the record');
 if(raw.hitTime!==null&&raw.hitTime!==undefined&&(!Number.isFinite(raw.hitTime)||raw.hitTime<0||raw.hitTime>raw.t+1e-7))throw Error('Invalid end time');
 Object.assign(p,{x:raw.x,y:raw.y,vx:raw.vx,vy:raw.vy,sx:raw.sx,sy:raw.sy,ox:raw.ox,oy:raw.oy,n:raw.n,t:raw.t,segments:raw.segments.map(s=>({...s})),events:raw.events.map(e=>({...e})),word:raw.events.map(e=>e.symbol),stop:raw.stop||null,hitTime:raw.hitTime??null});
 if(E.invariantError(p)>1e-5)throw Error('Final-state unfolding verification failed');return p;
}
function serialize(p){return{id:p.id,deg:p.deg,t:p.t,x:p.x,y:p.y,vx:p.vx,vy:p.vy,sx:p.sx,sy:p.sy,ox:p.ox,oy:p.oy,n:p.n,stop:p.stop,hitTime:p.hitTime,segments:p.segments,events:p.events};}
const api={VERSION,at,earliest,signature,divergence,times,simulate,target,returnConfig,validateParticle,serialize};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.WTPlay=api;
})(typeof globalThis!=='undefined'?globalThis:this);
