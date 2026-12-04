(()=>{
'use strict';
const E=WTEngine,P=WTPlay,$=id=>document.getElementById(id),cv=$('board'),ctx=cv.getContext('2d'),W=cv.width,H=cv.height;
const WT_ORIGINAL_DOCUMENT='<!doctype html>\n'+document.documentElement.outerHTML;
let cabinet=null,runMeta=null,friendCard=null,runSequence=0;
const C={paper:'#fbf9f2',ink:'#263630',line:'#dfe4d8',muted:'#708174',red:'#bb5946',blue:'#467e9c',gold:'#b18b45',jade:'#386b57'};
const state={view:'billiard',constructionMode:'guide',duel:false,running:false,clock:0,last:0,dirty:true,result:null,ghost:null,solid:false,surfaceKind:'flow',forceSoftware:false,yaw:-.24,pitch:.80,zoom:1,drag:false,pointer:[0,0],sound:false};
let A=E.make(31),B=E.make(31.5,'B'),pack=E.packs.rectangle;
const play={mode:'free',songIndex:0,attempts:0,won:false,hint:0,revealed:false,completed:new Set(),imported:false,inspect:false,replay:{active:false,t:0,playing:false,until:null}};
const construction=WTConstruction.create({canvas:cv,context:ctx,getPack:()=>pack,getParticle:()=>shown('A'),getStart:()=>E.start,
 invalidate:()=>{state.dirty=true;},isActive:()=>state.view==='construction'&&state.constructionMode==='guide',
 onShape:key=>{$('shape').value=key;state.ghost=null;reset('Obstacle changed; construction data updated.');},
 onJump:kind=>{if(kind==='unfold')setView('unfold');else setSolid(kind==='flow','flow');},
 onFlow:()=>setRun(!state.running)});
const sewing=WTSewing.create({getKey:()=>$('shape').value,invalidate:()=>{state.dirty=true;},onFlow:()=>setSolid(true,'flow')});
function setBuildMode(kind){state.constructionMode=kind;construction.stop();sewing.pause();if(kind==='movie')setRun(false);refreshConstruction();state.dirty=true;draw();}
function refreshConstruction(){const isBuild=state.view==='construction',movie=isBuild&&state.constructionMode==='movie';
 $('buildSetting').hidden=!isBuild;$('guideTransport').hidden=movie;$('constructionPanel').hidden=!isBuild||movie;$('sewingPanel').hidden=!movie;
 $('buildGuide').classList.toggle('active',!movie);$('buildMovie').classList.toggle('active',movie);sewing.active(movie);
 if(isBuild){cv.style.visibility=movie?'hidden':'visible';$('viewtitle').textContent=movie?'Gluing theatre / Matched-edge deformation':'From reflections to a surface / Construction';}
}
const ruleDescriptions={target:'The first orbit to enter the golden lantern after at least four true impacts wins. Arrival time is solved analytically; equal times give a draw.',escape:'The orbit that first reaches R(t) = 7 wins. R is Euclidean distance from the start.',impacts:'The earlier 40th impact wins. Results are resolved event by event, not by frame order.',return:'Stop each orbit at its 50th impact and compare distance from the start. This is not a periodicity test.'};
function status(t){$('status').textContent=t;}
function setRun(v){
 if(play.replay.active){if(v)playReplay();else{play.replay.playing=false;state.last=0;music.silence();$('run').textContent='Play replay';update();}return;}
 if(v&&play.imported){seekReplay(firstTime(),true);playReplay();return;}
 if(v&&state.result){status('This run is over. Scrub the timeline, or change direction/reset to try again.');return;}
 if(v&&(A.stop==='corner'||(state.duel&&B.stop==='corner'))){status('The orbit reached a corner. Change the angle or reset.');return;}
 if(v&&!state.running&&A.t===0&&play.mode!=='free')play.attempts++;
 state.running=v;state.last=0;$('run').textContent=v?'Pause':'Start';
 if(v)status(state.duel?'Orbit duel in progress…':play.mode==='song'?'Searching the forest for a melody…':'Orbit running…');else{music.silence();if(!state.result)status('Paused. Scrub the timeline to revisit the path.');}
 if(!v)archiveRun();state.dirty=true;update();
}
function reset(message='Choose a direction and begin exploring.'){
 archiveRun();runMeta=null;
 play.replay={active:false,t:0,playing:false,until:null};play.inspect=false;play.imported=false;play.won=false;shownCache={};music.silence();WTFlow.clearCache();
 A=E.make(+$('angleAN').value);B=E.make(+$('angleBN').value,'B');pack=E.packs[$('shape').value];
 music.reset();sewing.sync();construction.sync();state.running=false;state.clock=0;state.last=0;state.result=null;state.dirty=true;$('run').textContent='Start';$('winner').textContent='Not started';status(message);update();draw();
}
function setAngle(which,value){if(!Number.isFinite(value))return;archiveRun();value=((value%360)+360)%360;value=Math.round(value*20)/20;if(value>=360)value=0;if(which==='A'&&play.mode!=='free')value=Math.max(+$('angleA').min,Math.min(+$('angleA').max,value));$('angle'+which).value=String(value);$('angle'+which+'N').value=String(value);reset('Direction changed; this run restarts from the origin.');}
function setView(view){
 if(play.inspect&&!['duel','billiard'].includes(view)){play.inspect=false;shownCache={};}
 if(view==='construction'&&state.view!=='construction')setRun(false);
 if(view!=='construction')construction.stop();
 $('constructionToolbar').hidden=view!=='construction';$('constructionPanel').hidden=view!=='construction';
 for(const id of ['launchPanel','orbitPanel','soundPanel'])$(id).hidden=view==='construction';
 if(view==='construction')construction.sync();
 if(view==='duel'&&!state.duel){exitPlay(true);state.duel=true;reset('Orbit duel: choose a rule and two directions.');}
 // Returning to the billiard is a view change, not a new simulation.
 // Only the explicit 'Return to one-orbit exploration' control changes the number of orbits.
 state.view=view;state.dirty=true;
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 for(const id of ['blueAngles','duelPanel','statB1','statB2','wordB','divWord'])$(id).hidden=!state.duel;
 $('surfaceTools').hidden=view!=='surface';$('cameraTools').hidden=view!=='duel';
 $('solidPanel').hidden=!(view==='surface'&&state.solid);
 $('gl').hidden=true;$('softGL').hidden=true;$('surfaceHUD').hidden=!(view==='surface'&&state.solid);cv.style.visibility=(view==='surface'&&state.solid)?'hidden':'visible';
 $('viewtitle').textContent={billiard:'Periodic forest / Billiard',duel:'One forest, two directions / Duel',unfold:'Unfold the reflections / Developing one orbit',surface:state.solid?(state.surfaceKind==='flow'?'True orbit · glued 3D mesh / Live quotient':'Topological model / Topology only'):'Four planar charts / Flat atlas'}[view];
 const notices={billiard:'',duel:'Red A and blue B share a starting point and unit speed. When they separate too far, automatic split screen keeps both visible.',unfold:'Left: the same orbit is straight in unfolded coordinates, with impact markers. Right: the live billiard. This is not a global planar embedding of the whole surface.',surface:state.solid?(state.surfaceKind==='flow'?'The red trace is the true orbit from this run, mapped triangle by triangle to the glued mesh. This is not an isometric embedding; the 3D representation may overlap, so a crossing on screen need not be an intersection on the surface.':'This view shows only the handles and topological type, with neither a sample path nor your orbit. Choose “True orbit in 3D” to see the actual motion.'):'The gaps between charts come from cutting the atlas open. Orbit segments are drawn only within each chart, without false lines across the gaps; after gluing, the orbit is continuous.'};
 $('viewNotice').textContent=notices[view];$('viewNotice').hidden=!notices[view];
 $('playHint').textContent={billiard:'Run for 15 time units, keep a ghost, then add 0.25°. Watch for the moment the paths part.',duel:'Guess who will win. Set equal angles to test a draw, or compare 31° with 31.5°—only half a degree apart.',unfold:'Use impact markers to align both viewpoints: the path bends at right but stays straight at left. Changing direction begins a new orbit.',surface:'Run first, then switch between “Planar atlas” and “True orbit in 3D.” Both read the same instant, copy and local coordinates. Changing angle recomputes the orbit. The topological model shows no orbit.'}[view];
 if(view==='construction'){
 $('viewtitle').textContent='From reflections to a surface / Construction';
 $('viewNotice').hidden=false;$('viewNotice').textContent='Red = convex obstacle corner; blue = reflex corner. Physical corners bearing the same index are identified across four copies. A 6π angle is displayed as a ledger, not disguised as an ordinary planar circle.';
 $('playHint').textContent='Switch to the L-shape and select a blue reflex corner. You will find that a reflex obstacle corner unfolds to a regular point. Press 5 to return to Construction at any time.';
 }
 refreshConstruction();update();if(view==='surface'&&state.solid)renderSolid();else draw();
}
function setSolid(v,kind='flow'){state.solid=v;state.surfaceKind=kind;$('atlasButton').classList.toggle('active',!v);$('solidButton').classList.toggle('active',v&&kind==='flow');$('topologyButton').classList.toggle('active',v&&kind==='topology');$('liveSurfaceOptions').hidden=kind!=='flow';$('surfaceInfo').textContent=kind==='flow'?'Mesh built from the actual four-copy gluing; the red trace is mapped segment by segment from local coordinates, not from a preset animation. The 3D representation may overlap.':'The smooth handled model expresses topological type only and carries no substitute orbit.';setView('surface');}
function fmt(x){return x.toFixed(2);}
function update(){const A=shown('A'),B=shown('B');
 $('nA').textContent=A.n;$('dA').textContent=fmt(E.distance(A));$('nB').textContent=B.n;$('dB').textContent=fmt(E.distance(B));
 $('clock').textContent=play.inspect?'tA = '+fmt(A.t)+' · tB = '+fmt(B.t):'t = '+fmt(play.replay.active?play.replay.t:state.duel?Math.max(A.t,B.t):A.t)+' · '+(state.duel?'dual orbit':'single orbit');
 $('wordA').textContent='A  '+(A.word.slice(-26).join(' · ')||'—');$('wordB').textContent='B  '+(B.word.slice(-26).join(' · ')||'—');
 let diff=-1;for(let i=0;i<Math.min(A.word.length,B.word.length);i++)if(A.word[i]!==B.word[i]){diff=i+1;break;}
 $('divWord').textContent=diff>0?'First different symbol: impact '+diff:'The compared collision words have not diverged (this does not mean the orbits are identical).';
 $('packInfo').textContent='Four unfolded copies · g = '+pack.genus+' · '+pack.zeros+' zeros of order two';
 $('ruleInfo').textContent=ruleDescriptions[$('rule').value];$('mobileAngle').textContent=A.deg.toFixed(2)+'°';$('mobileRun').textContent=play.replay.active?(play.replay.playing?'Stop replay':'Replay'):state.running?'Pause':'Start';$('mobileDock').hidden=state.view==='construction';updatePlay();
}
function finish(text){state.result=text;state.running=false;state.last=0;state.clock=Math.max(A.t,B.t);$('winner').textContent=text;$('run').textContent='Start';status(text+' · Select Reset to begin the next run.');if(state.sound)music.phrase();archiveRun();}
function raceStep(h){
 const rule=$('rule').value,opts=rule==='target'?{target:activeGoal()}:rule==='escape'?{radius:7}:rule==='impacts'?{maxCollisions:40}:{maxCollisions:50};
 const evA=E.advance(A,h,pack,opts),evB=E.advance(B,h,pack,opts);state.clock+=h;
 const cornerTime=Math.min(A.stop==='corner'?A.t:Infinity,B.stop==='corner'?B.t:Infinity);
 let end=Infinity,message=null;
 if(rule==='return'){
  if(Number.isFinite(cornerTime)){end=cornerTime;message='Corner event: run stopped with no winner';}
  else if(A.stop==='budget'&&B.stop==='budget'){const da=E.distance(A),db=E.distance(B);message=Math.abs(da-db)<1e-7?'Draw':(da<db?'Red A wins':'Blue B wins');}
 }else{
  const ta=A.hitTime===null?Infinity:A.hitTime,tb=B.hitTime===null?Infinity:B.hitTime,goalTime=Math.min(ta,tb);
  if(cornerTime<=goalTime&&Number.isFinite(cornerTime)){end=cornerTime;message='Corner event: run stopped with no winner';}
  else if(Number.isFinite(goalTime)){end=goalTime;message=Math.abs(ta-tb)<1e-8?'Draw':(ta<tb?'Red A wins':'Blue B wins');}
 }
 // Both are displayed at the first terminal time (except the explicitly
 // different-time 50-impact return rule). No extra frame is awarded to A.
 if(Number.isFinite(end)){
  if(A.t>end+1e-10){A=P.at(A,end);A.stop='race-finished';}
  if(B.t>end+1e-10){B=P.at(B,end);B.stop='race-finished';}
 }
 music.events(evA.filter(e=>e.t<=end+1e-10),A);music.events(evB.filter(e=>e.t<=end+1e-10),B);
 if(message)finish(message);
 if(!state.result&&state.clock>=(rule==='target'?60:180)-1e-9)finish('Time limit reached; condition not met');
}
function tick(dt){
 if(state.running)ensureRunMeta();
 let rem=dt;while(rem>1e-9&&state.running){
  const limit=play.mode==='song'?activeSong().timeLimit:play.mode==='tutorial'?(friendCard?friendCard.timeLimit:45):Infinity;
  let h=Math.min(.025,rem);
  if(state.duel){h=Math.min(h,Math.max(0,($('rule').value==='target'?60:180)-state.clock));if(h<1e-10){finish('Time limit reached; condition not met');break;}raceStep(h);}
  else{
   h=Math.min(h,Math.max(0,limit-A.t));
   if(h<1e-10){A.stop='timeout';questEnded();break;}
   const events=E.advance(A,h,pack,activeOptions());music.events(events,A);
   if(play.mode!=='free'&&A.stop)questEnded();
   else if(A.stop==='corner'){state.running=false;$('run').textContent='Start';status('Near-corner event: the orbit has stopped. Review it on the timeline; no artificial corner-reflection rule is imposed.');}
  }
  rem-=h;
 }
 state.dirty=true;
}
// One event-word automaton per trajectory, including while muted.
const music=WTMusic.create({status,onEnabled:v=>{state.sound=v;},isDuel:()=>state.duel,download});
// 2D rendering, always with an isotropic scale.
function clear(){ctx.fillStyle=C.paper;ctx.fillRect(0,0,W,H);ctx.lineCap='round';ctx.lineJoin='round';}
function label(text,x,y,color=C.muted,size=13){ctx.fillStyle=color;ctx.font=size+'px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';ctx.fillText(text,x,y);}
function viewRect(x,y,w,h){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();return()=>ctx.restore();}
function conv(cx,cy,hw,r){const scale=r.w/(2*hw),hh=r.h/(2*scale);return{scale,hh,to:(x,y)=>[r.x+r.w/2+(x-cx)*scale,r.y+r.h/2-(y-cy)*scale],cx,cy,hw};}
function polygonPath(vertices,to,i=0,j=0,sx=1,sy=1){ctx.beginPath();vertices.forEach((v,k)=>{const q=to(sx*(i+v[0]),sy*(j+v[1]));if(k)ctx.lineTo(q[0],q[1]);else ctx.moveTo(q[0],q[1]);});ctx.closePath();}
function world(r,particles,opts={}){const A=shown('A'),B=shown('B');
 const restore=viewRect(r.x,r.y,r.w,r.h);ctx.fillStyle=C.paper;ctx.fillRect(r.x,r.y,r.w,r.h);
 let cx=particles.reduce((s,p)=>s+p.x,0)/particles.length,cy=particles.reduce((s,p)=>s+p.y,0)/particles.length;
 let hw=opts.hw||3.5;const initialGoal=activeGoal();if(initialGoal&&!state.duel&&A.t===0)hw=Math.max(hw,Math.abs(initialGoal.x-cx)+.7,(Math.abs(initialGoal.y-cy)+.7)*r.w/r.h);
 if(particles.length>1){const sx=Math.abs(particles[0].x-particles[1].x),sy=Math.abs(particles[0].y-particles[1].y);hw=Math.max(hw,sx*.63+1, (sy*.63+1)*r.w/r.h);}
 const p=conv(cx,cy,hw,r),minX=Math.floor(cx-hw)-1,maxX=Math.ceil(cx+hw)+1,minY=Math.floor(cy-p.hh)-1,maxY=Math.ceil(cy+p.hh)+1;
 ctx.lineWidth=1;ctx.strokeStyle=C.line;
 for(let i=minX;i<=maxX;i++){const a=p.to(i+.5,cy-p.hh),b=p.to(i+.5,cy+p.hh);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
 for(let j=minY;j<=maxY;j++){const a=p.to(cx-hw,j+.5),b=p.to(cx+hw,j+.5);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
 if(state.duel&&$('rule').value==='escape'){
  const s=p.to(...E.start);ctx.beginPath();ctx.arc(...s,7*p.scale,0,Math.PI*2);ctx.strokeStyle='#c8ae7b';ctx.setLineDash([7,7]);ctx.stroke();ctx.setLineDash([]);
 }
 ctx.fillStyle=C.ink;
 for(let i=minX;i<=maxX;i++)for(let j=minY;j<=maxY;j++){polygonPath(pack.polygon,p.to,i,j);ctx.fill();}
 drawGoals(p,r);
 if(state.ghost&&state.ghost.shape===$('shape').value){ctx.strokeStyle='#b18b4570';ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.beginPath();for(const s of state.ghost.segments){ctx.moveTo(...p.to(s.x0,s.y0));ctx.lineTo(...p.to(s.x1,s.y1));}ctx.stroke();ctx.setLineDash([]);}
 for(const particle of particles){const color=particle.id==='A'?C.red:C.blue;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.globalAlpha=.84;ctx.beginPath();for(const s of particle.segments){ctx.moveTo(...p.to(s.x0,s.y0));ctx.lineTo(...p.to(s.x1,s.y1));}ctx.stroke();ctx.globalAlpha=1;
  const origin=p.to(...E.start);ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(...origin,6,0,Math.PI*2);ctx.stroke();
  const head=p.to(particle.x,particle.y);ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=8;ctx.beginPath();ctx.arc(...head,6.5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(...head);ctx.lineTo(head[0]+22*particle.vx,head[1]-22*particle.vy);ctx.stroke();
 }
 if(A.t===0&&!state.duel&&state.view==='billiard'){const s=p.to(A.x,A.y);ctx.setLineDash([6,7]);ctx.strokeStyle=C.red;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(...s);ctx.lineTo(s[0]+100*A.vx,s[1]-100*A.vy);ctx.stroke();ctx.setLineDash([]);label('Drag outward from the start to aim',s[0]-65,s[1]+38,C.red,12);}
 ctx.fillStyle='#fbf9f2dc';ctx.fillRect(r.x+12,r.y+10,Math.min(300,r.w-24),31);
 label(opts.label||particles.map(v=>v.id+' · '+v.deg.toFixed(2)+'°').join('   /   '),r.x+22,r.y+31,C.ink,13);
 restore();return p;
}
function minimap(){const A=shown('A'),B=shown('B');const r={x:W-204,y:H-138,w:184,h:114};ctx.fillStyle='#fffcf6ee';ctx.fillRect(r.x,r.y,r.w,r.h);ctx.strokeStyle=C.line;ctx.lineWidth=1;ctx.strokeRect(r.x,r.y,r.w,r.h);let ps=state.duel?[A,B]:[A];const goal=activeGoal();if(goal)ps=[...ps,{x:goal.x,y:goal.y,id:'goal'}];const xs=[E.start[0],...ps.map(p=>p.x)],ys=[E.start[1],...ps.map(p=>p.y)],cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2,hw=Math.max(3,(Math.max(...xs)-Math.min(...xs))*.65+1,(Math.max(...ys)-Math.min(...ys))*.65*r.w/r.h+1),c=conv(cx,cy,hw,r);const restore=viewRect(r.x,r.y,r.w,r.h);const s=c.to(...E.start);ctx.fillStyle=C.ink;ctx.beginPath();ctx.arc(...s,3,0,Math.PI*2);ctx.fill();for(const p of ps){ctx.strokeStyle=p.id==='goal'?C.gold:p.id==='A'?C.red:C.blue;const z=c.to(p.x,p.y);ctx.beginPath();ctx.moveTo(...s);ctx.lineTo(...z);ctx.stroke();ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.arc(...z,4,0,Math.PI*2);ctx.fill();}label('Start and current position',r.x+9,r.y+r.h-8,C.muted,10);restore();}
function drawBilliard(){const A=shown('A'),B=shown('B');clear();const separation=Math.hypot(A.x-B.x,A.y-B.y),split=state.duel&&(play.inspect||$('cameraMode').value==='split'||separation>10);
 if(split&&matchMedia('(max-width:600px)').matches){world({x:0,y:0,w:W,h:H/2-1},[A],{hw:2.4,label:'A · '+A.deg.toFixed(2)+'° · t = '+A.t.toFixed(3)});world({x:0,y:H/2+1,w:W,h:H/2-1},[B],{hw:2.4,label:'B · '+B.deg.toFixed(2)+'° · t = '+B.t.toFixed(3)});ctx.fillStyle=C.line;ctx.fillRect(0,H/2-1,W,2);label('Shared timeline · A above / B below',W-240,H-16,C.muted,12);return;}
 if(split){world({x:0,y:0,w:W/2-1,h:H},[A],{hw:2.55,label:'A · '+A.deg.toFixed(2)+'° · t = '+A.t.toFixed(3)+(play.inspect?' · by impact index':'')});world({x:W/2+1,y:0,w:W/2-1,h:H},[B],{hw:2.55,label:'B · '+B.deg.toFixed(2)+'° · t = '+B.t.toFixed(3)+(play.inspect?' · by impact index':'')});ctx.fillStyle=C.line;ctx.fillRect(W/2-1,0,2,H);}else world({x:0,y:0,w:W,h:H},state.duel?[A,B]:[A]);minimap();label('ziyue',20,H-20,C.muted,13);}
function drawUnfold(){const A=shown('A'),B=shown('B');clear();const rw=360,gap=16,main={x:0,y:0,w:W-rw-gap,h:H},cur=[E.start[0]+A.v0x*A.t,E.start[1]+A.v0y*A.t],c=conv(cur[0],cur[1],3.3,main);
 const restore=viewRect(0,0,main.w,H);ctx.strokeStyle=C.line;ctx.lineWidth=1;
 for(let i=Math.floor(cur[0]-3.3);i<=Math.ceil(cur[0]+3.3);i++){const a=c.to(i,cur[1]-c.hh),b=c.to(i,cur[1]+c.hh);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();label(String(i),a[0]+4,H-13,C.muted,10);}
 for(let j=Math.floor(cur[1]-c.hh);j<=Math.ceil(cur[1]+c.hh);j++){const a=c.to(cur[0]-3.3,j),b=c.to(cur[0]+3.3,j);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
 ctx.strokeStyle=C.red;ctx.lineWidth=2.8;ctx.beginPath();ctx.moveTo(...c.to(...E.start));ctx.lineTo(...c.to(...cur));ctx.stroke();
 for(const event of A.events.slice(-180)){const p=c.to(E.start[0]+A.v0x*event.t,E.start[1]+A.v0y*event.t);ctx.fillStyle=event.symbol==='H'?C.gold:C.jade;ctx.beginPath();ctx.arc(...p,3,0,Math.PI*2);ctx.fill();if(event.index%2===0)label(event.symbol,p[0]+6,p[1]-8,C.muted,10);}
 const head=c.to(...cur);ctx.fillStyle=C.red;ctx.beginPath();ctx.arc(...head,7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fbf9f2e8';ctx.fillRect(14,12,main.w-28,56);label('u(t) = p₀ + t (cos θ, sin θ)',27,37,C.ink,17);label('Unfolded straight line · markers are impact times on the same orbit',27,58,C.muted,12);restore();
 world({x:main.w+gap,y:0,w:rw,h:H*.68},[A],{hw:1.65,label:'Billiard at the same instant'});
 ctx.fillStyle='#eff2e8';ctx.fillRect(main.w+gap,H*.68,rw,H*.32);const xx=main.w+gap+20;
 label('Current unfolded coordinates',xx,H*.68+34,C.ink,14);label('u = ('+fmt(cur[0])+', '+fmt(cur[1])+')',xx,H*.68+61,C.red,16);label('Physical position p = ('+fmt(A.x)+', '+fmt(A.y)+')',xx,H*.68+91,C.muted,12);label('Transformation signs '+(A.sx>0?'+':'−')+(A.sy>0?'+':'−'),xx,H*.68+119,C.muted,12);label('Changing view does not reset this orbit.',xx,H*.68+153,C.muted,12);
 label('ziyue',20,H-20,C.muted,13);
}
function splitAtCells(s,callback){const ts=[0,1];for(const axis of ['x','y']){const a=s[axis+'0'],b=s[axis+'1'];if(Math.abs(b-a)<1e-12)continue;const lo=Math.min(a,b),hi=Math.max(a,b);for(let k=Math.floor(lo+.5);k+.5<hi-1e-11;k++){const t=(k+.5-a)/(b-a);if(t>1e-10&&t<1-1e-10)ts.push(t);}}ts.sort((a,b)=>a-b);for(let k=0;k<ts.length-1;k++){const ta=ts[k],tb=ts[k+1],mid=(ta+tb)/2,dx=s.x1-s.x0,dy=s.y1-s.y0,i=E.cell(s.x0+mid*dx),j=E.cell(s.y0+mid*dy);callback([s.sx*(s.x0+ta*dx-i),s.sy*(s.y0+ta*dy-j)],[s.sx*(s.x0+tb*dx-i),s.sy*(s.y0+tb*dy-j)],s.sx,s.sy);}}
function drawAtlas(){const A=shown('A'),B=shown('B');clear();const side=253,gap=54,x0=44,y0=63,signs=[[1,1],[-1,1],[1,-1],[-1,-1]],positions=[];
 for(let k=0;k<4;k++){const sx=signs[k][0],sy=signs[k][1],x=x0+(k%2)*(side+gap),y=y0+Math.floor(k/2)*(side+gap);positions.push([x,y]);const to=(u,v)=>[x+(u+.5)*side,y+(.5-v)*side];ctx.fillStyle='#f2f3e9';ctx.fillRect(x,y,side,side);ctx.lineWidth=2;ctx.strokeStyle=C.jade;ctx.strokeRect(x,y,side,side);polygonPath(pack.polygon,to,0,0,sx,sy);ctx.fillStyle='#fbf9f2';ctx.fill();ctx.strokeStyle=C.ink;ctx.lineWidth=2;ctx.stroke();
 label((sx>0?'+':'−')+(sy>0?'+':'−'),x+8,y-13,C.ink,18);ctx.strokeStyle=C.gold;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+side,y);ctx.moveTo(x,y+side);ctx.lineTo(x+side,y+side);ctx.stroke();const ax=x+side-35,ay=y+30;ctx.strokeStyle='#7b9b8c';ctx.beginPath();ctx.moveTo(ax-12*A.v0x,ay+12*A.v0y);ctx.lineTo(ax+12*A.v0x,ay-12*A.v0y);ctx.stroke();}
 for(const p of (state.duel?[A,B]:[A])){ctx.strokeStyle=p.id==='A'?C.red:C.blue;ctx.lineWidth=1.45;ctx.globalAlpha=.77;ctx.beginPath();for(const s of p.segments.slice(-3800))splitAtCells(s,(a,b,sx,sy)=>{const k=(sx<0?1:0)+(sy<0?2:0),[x,y]=positions[k];ctx.moveTo(x+(a[0]+.5)*side,y+(.5-a[1])*side);ctx.lineTo(x+(b[0]+.5)*side,y+(.5-b[1])*side);});ctx.stroke();ctx.globalAlpha=1;const k=(p.sx<0?1:0)+(p.sy<0?2:0),[x,y]=positions[k],ux=p.sx*(p.x-E.cell(p.x)),uy=p.sy*(p.y-E.cell(p.y));ctx.fillStyle=p.id==='A'?C.red:C.blue;ctx.beginPath();ctx.arc(x+(ux+.5)*side,y+(.5-uy)*side,6,0,Math.PI*2);ctx.fill();}
 const tx=700;label('Four copies, one direction',tx,94,C.ink,22);label('Horizontal impact: flip the second sign',tx,137,C.muted,14);label('Vertical impact: flip the first sign',tx,164,C.muted,14);label('Outer edge: periodic identification within one copy',tx,191,C.muted,14);
 label('Current copy',tx,254,C.muted,12);label((A.sx>0?'+':'−')+(A.sy>0?'+':'−'),tx,297,C.red,33);label('g = '+pack.genus+'    H(2^'+pack.zeros+')',tx,362,C.ink,22);label('Zeros of order two: '+pack.zeros+' ',tx,399,C.muted,14);label('Cone angle: 6π at each zero',tx,425,C.muted,14);label('These are true orbit segments computed numerically.',tx,492,C.muted,13);label('No false lines are drawn across gaps between charts.',tx,518,C.muted,13);label('The 3D view reveals topology; it does not establish periodicity.',tx,562,C.muted,12);label('ziyue',44,H-22,C.muted,13);
}
// Live mode realizes the actual quotient triangulation; trajectory coordinates
// are mapped with barycentric weights. The old smooth model is topology only.
// A WebGL canvas cannot later acquire a 2D context. The CPU renderer uses
// its own canvas, preserving pointer controls even after shader compilation fails.
let glState=null,softwareState=null;
function decode(base,Type){const b=atob(base),bytes=new Uint8Array(b.length);for(let i=0;i<b.length;i++)bytes[i]=b.charCodeAt(i);return new Type(bytes.buffer);}
function softwareRenderer(reason){
 if(!softwareState){
  const context=$('softGL').getContext('2d',{alpha:false});
  if(!context)throw new Error('The browser could not create a compatibility-rendering canvas.');
  softwareState={software:true,context,cache:{},reason:''};
 }
 softwareState.reason=reason||'Compatibility mode selected manually';return softwareState;
}
function showRenderer(s){
 const active=state.view==='surface'&&state.solid;
 $('gl').hidden=!active||!!s.software;$('softGL').hidden=!active||!s.software;
 cv.style.visibility=active?'hidden':'visible';
 $('rendererInfo').textContent=s.software?'Compatibility renderer · drag and zoom remain available':'WebGL renderer · 3D ready';
 $('rendererInfo').title=s.reason||'';
 $('softwareButton').classList.toggle('active',!!s.software);
 $('softwareButton').setAttribute('aria-pressed',String(!!s.software));
 $('softwareButton').textContent=s.software?'Try WebGL':'Compatibility mode';
}
function initGL(){
 if(glState)return glState;
 let gl=null,pr=null;const shaders=[];
 try{
  gl=$('gl').getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true});
  if(!gl)return glState=softwareRenderer('WebGL is unavailable; the compatibility renderer started automatically.');
  if(gl.isContextLost())return glState=softwareRenderer('The WebGL context is unavailable; the compatibility renderer started automatically.');
  const vs=`
attribute vec3 position;
attribute vec3 normal;
uniform float yaw;
uniform float pitch;
uniform float extent;
uniform float aspect;
uniform float zoom;
uniform float lift;
uniform float pointSize;
varying vec3 N;
varying vec3 P;
vec3 rot(vec3 p){
 float cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
 vec3 a=vec3(cy*p.x-sy*p.y,sy*p.x+cy*p.y,p.z);
 return vec3(a.x,cp*a.y-sp*a.z,sp*a.y+cp*a.z);
}
void main(){
 vec3 p=rot(position+normal*lift);N=rot(normal);P=p;
 float scale=.86*zoom/extent;
 gl_Position=vec4(p.x*scale,p.y*scale*aspect,-p.z*scale*.45,1.);
 gl_PointSize=pointSize;
}`;
  // "flat" is reserved in GLSL ES. uUnlit is deliberately not a keyword.
  const fs=`
precision mediump float;
varying vec3 N;
varying vec3 P;
uniform vec3 base;
uniform float uUnlit;
uniform float alpha;
uniform float isPoint;
void main(){
 vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
 if(isPoint>.5&&distance(gl_PointCoord,vec2(.5))>.5)discard;
 vec3 light=normalize(vec3(-.35,.65,1.));
 float d=max(dot(n,light),0.);
 float spec=pow(max(dot(reflect(-light,n),vec3(0.,0.,1.)),0.),34.);
 float tex=.985+.015*sin(P.x*28.)*sin(P.y*31.);
 vec3 col=base*(.43+.62*d)*tex+vec3(.48,.43,.31)*spec*.6;
 if(uUnlit>.5)col=base;
 gl_FragColor=vec4(col,alpha);
}`;
  function shader(type,source){
   const s=gl.createShader(type);if(!s)throw new Error('Could not create shader');shaders.push(s);
   gl.shaderSource(s,source);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error((gl.getShaderInfoLog(s)||'Shader compilation failed').replace(/\u0000/g,''));
   return s;
  }
  pr=gl.createProgram();if(!pr)throw new Error('Could not create rendering program');
  gl.attachShader(pr,shader(gl.VERTEX_SHADER,vs));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr)||'Rendering program failed to link');
  gl.useProgram(pr);
  const u={};for(const k of ['yaw','pitch','extent','aspect','zoom','lift','base','uUnlit','alpha','isPoint','pointSize'])u[k]=gl.getUniformLocation(pr,k);
  const at={position:gl.getAttribLocation(pr,'position'),normal:gl.getAttribLocation(pr,'normal')};
  glState={gl,pr,u,at,cache:{}};
  for(const s of shaders){gl.detachShader(pr,s);gl.deleteShader(s);}
  return glState;
 }catch(err){
  if(gl){for(const s of shaders)gl.deleteShader(s);if(pr)gl.deleteProgram(pr);}
  const reason=String(err&&err.message||err);
  console.warn('Windtree: WebGL initialization failed; using compatibility renderer.',reason);
  return glState=softwareRenderer(reason);
 }
}
function solidData(){
 if(state.surfaceKind==='flow')return WTFlow.mesh($('shape').value);
 const d=WT_MESH_DATA[pack.genus];return{v:decode(d.v,Float32Array),n:decode(d.n,Float32Array),f:decode(d.f,Uint16Array),count:d.count,extent:d.extent};
}
function meshBuffers(){
 const s=initGL(),key=state.surfaceKind+':'+$('shape').value;
 if(s.cache[key])return s.cache[key];const data=solidData(),gl=s.gl;
 function buffer(type,array){const b=gl.createBuffer();gl.bindBuffer(type,b);gl.bufferData(type,array,gl.STATIC_DRAW);return b;}
 return s.cache[key]={p:buffer(gl.ARRAY_BUFFER,data.v),n:buffer(gl.ARRAY_BUFFER,data.n),f:buffer(gl.ELEMENT_ARRAY_BUFFER,data.f),count:data.count,extent:data.extent,data};
}
function getLivePaths(){const A=shown('A'),B=shown('B');
 if(state.surfaceKind!=='flow'||!$('showTrace').checked)return[];
 const key=$('shape').value,seconds=+$('traceWindow').value;
 return(state.duel?[A,B]:[A]).map(p=>({particle:p,pieces:WTFlow.history(key,p,seconds),head:WTFlow.current(key,p),color:p.id==='A'?[.79,.25,.13]:[.13,.40,.70]}));
}
function drawSurfaceHUD(){const A=shown('A'),B=shown('B');
 const canvas=$('surfaceHUD'),c=canvas.getContext('2d');canvas.hidden=!(state.view==='surface'&&state.solid);if(canvas.hidden)return;
 c.clearRect(0,0,W,H);const live=state.surfaceKind==='flow';
 c.fillStyle='#fffdf2eb';c.fillRect(18,15,live?440:384,live?82:57);
 c.fillStyle=C.ink;c.font='18px Georgia';c.fillText(live?'LIVE · same point, actual glued mesh':'TOPOLOGY · no simulated orbit',32,43);
 c.font='13px sans-serif';c.fillStyle=C.muted;
 if(live){const h=WTFlow.current($('shape').value,A),sig=(A.sx>0?'+':'−')+(A.sy>0?'+':'−');c.fillText('θ = '+A.deg.toFixed(2)+'°   ·   copy '+sig+'   ·   t = '+A.t.toFixed(2),32,66);c.fillText('local coordinates ('+h.local.map(x=>x.toFixed(4)).join(', ')+')',32,85);
  c.fillStyle='#fff8e0e8';c.fillRect(18,H-55,550,33);c.fillStyle='#816324';c.font='12px sans-serif';c.fillText('Non-isometric 3D representation; spatial overlaps may occur. Chart and triangle data preserve orbit identity.',29,H-33);
 }else c.fillText('Shows only the handles for g = '+pack.genus+'; this view plays no orbit.',32,66);
 c.fillStyle=C.muted;c.font='14px Georgia';c.fillText('ziyue',W-72,H-27);
 $('mappingReadout').textContent=live?'Source: current A (x, y, copy) → triangle barycentric coordinates. Latest '+$('traceWindow').value+' simulation time units.':'This model carries no orbit.';
}
function renderSolid(){
 let s;
 try{
  s=state.forceSoftware?softwareRenderer('Compatibility mode selected manually'):initGL();
  if(s.software){showRenderer(s);renderSoftware(s);drawSurfaceHUD();return;}
  if(s.gl.isContextLost())throw new Error('WebGL context was lost');
  const m=meshBuffers(),{gl,u,at}=s;
  showRenderer(s);gl.viewport(0,0,W,H);gl.clearColor(.952,.949,.918,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.useProgram(s.pr);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  for(const [k,v] of Object.entries({yaw:state.yaw,pitch:state.pitch,extent:m.extent,aspect:W/H,zoom:state.zoom,lift:0,uUnlit:0,alpha:1,isPoint:0,pointSize:12}))gl.uniform1f(u[k],v);
  gl.uniform3f(u.base,.56,.70,.58);
  function attributes(p,n){gl.bindBuffer(gl.ARRAY_BUFFER,p);gl.vertexAttribPointer(at.position,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(at.position);gl.bindBuffer(gl.ARRAY_BUFFER,n);gl.vertexAttribPointer(at.normal,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(at.normal);}
  attributes(m.p,m.n);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.f);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);
  if(!s.dynamic)s.dynamic={p:gl.createBuffer(),n:gl.createBuffer()};
  function stream(v,n){gl.bindBuffer(gl.ARRAY_BUFFER,s.dynamic.p);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,s.dynamic.n);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(n),gl.DYNAMIC_DRAW);attributes(s.dynamic.p,s.dynamic.n);}
  gl.uniform1f(u.uUnlit,1);gl.uniform1f(u.lift,.005);
  for(const trace of getLivePaths()){
   const v=[],n=[];for(const p of trace.pieces){v.push(...p.a.p,...p.b.p);n.push(...p.a.n,...p.b.n);}stream(v,n);gl.uniform3fv(u.base,trace.color);gl.uniform1f(u.isPoint,0);
   if($('traceThrough').checked){gl.disable(gl.DEPTH_TEST);gl.uniform1f(u.alpha,.20);gl.drawArrays(gl.LINES,0,v.length/3);}
   gl.enable(gl.DEPTH_TEST);gl.uniform1f(u.alpha,1);gl.lineWidth(2);gl.drawArrays(gl.LINES,0,v.length/3);
   stream(trace.head.p,trace.head.n);gl.uniform1f(u.isPoint,1);gl.uniform1f(u.pointSize,13);
   if($('traceThrough').checked){gl.disable(gl.DEPTH_TEST);gl.uniform1f(u.alpha,.65);gl.uniform1f(u.pointSize,19);gl.drawArrays(gl.POINTS,0,1);}
   gl.enable(gl.DEPTH_TEST);gl.uniform1f(u.alpha,1);gl.uniform1f(u.pointSize,13);gl.drawArrays(gl.POINTS,0,1);gl.uniform1f(u.isPoint,0);
  }
  gl.disable(gl.BLEND);drawSurfaceHUD();
 }catch(err){
  const reason=String(err&&err.message||err);console.warn('Windtree: 3D rendering switched to compatibility mode.',reason);glState=softwareRenderer(reason);showRenderer(glState);renderSoftware(glState);drawSurfaceHUD();
 }
}
function draw(){if(state.view==='construction'){if(state.constructionMode==='movie'){sewing.draw();$('launchPanel').hidden=true;}else{construction.draw();$('launchPanel').hidden=construction.inspect().step!==5;}}else if(state.view==='surface'){if(state.solid)renderSolid();else drawAtlas();}else if(state.view==='unfold')drawUnfold();else drawBilliard();state.dirty=false;}
function renderSoftware(s){
 const key=state.surfaceKind+':'+$('shape').value;let m=s.cache[key];if(!m)m=s.cache[key]=solidData();
 const c=s.context;c.fillStyle='#f3f2e9';c.fillRect(0,0,W,H);const cy=Math.cos(state.yaw),sy=Math.sin(state.yaw),cp=Math.cos(state.pitch),sp=Math.sin(state.pitch),scale=W*.43*state.zoom/m.extent;
 const rot=(x,y,z)=>{const xx=cy*x-sy*y,yy=sy*x+cy*y;return[xx,cp*yy-sp*z,sp*yy+cp*z];},project=p=>{const q=rot(...p);return[W/2+q[0]*scale,H/2-q[1]*scale,q[2]];};
 const points=[],normals=[];for(let k=0;k<m.v.length;k+=3){points.push(project([m.v[k],m.v[k+1],m.v[k+2]]));normals.push(rot(m.n[k],m.n[k+1],m.n[k+2]));}
 const polys=[];for(let k=0;k<m.f.length;k+=3){const ia=m.f[k],ib=m.f[k+1],ic=m.f[k+2],na=normals[ia],nb=normals[ib],nc=normals[ic];let nx=(na[0]+nb[0]+nc[0])/3,ny=(na[1]+nb[1]+nc[1])/3,nz=(na[2]+nb[2]+nc[2])/3;if(nz<0){nx=-nx;ny=-ny;nz=-nz;}const d=Math.max(0,(-.28*nx+.52*ny+.80*nz)/Math.max(1e-9,Math.hypot(nx,ny,nz))),bright=.44+.60*d;
  polys.push({a:points[ia],b:points[ib],c:points[ic],z:(points[ia][2]+points[ib][2]+points[ic][2])/3,color:'rgb('+Math.round(148*bright)+','+Math.round(182*bright)+','+Math.round(153*bright)+')'});
 }
 const traces=getLivePaths(),ghosts=[];
 for(const trace of traces){const color=trace.particle.id==='A'?C.red:C.blue;
  for(const p of trace.pieces){const aa=project(p.a.p.map((x,i)=>x+.006*p.a.n[i])),bb=project(p.b.p.map((x,i)=>x+.006*p.b.n[i]));const e={line:true,a:aa,b:bb,z:(aa[2]+bb[2])/2,color};polys.push(e);ghosts.push(e);}
  const p=project(trace.head.p.map((x,i)=>x+.010*trace.head.n[i]));const e={dot:true,a:p,z:p[2],color};polys.push(e);ghosts.push(e);
 }
 polys.sort((a,b)=>a.z-b.z);c.lineJoin='round';
 function line(p){c.strokeStyle=p.color;c.lineWidth=1.8;c.beginPath();c.moveTo(p.a[0],p.a[1]);c.lineTo(p.b[0],p.b[1]);c.stroke();}
 function dot(p){c.fillStyle=p.color;c.beginPath();c.arc(p.a[0],p.a[1],6,0,2*Math.PI);c.fill();}
 for(const p of polys){if(p.dot){dot(p);continue;}if(p.line){line(p);continue;}c.beginPath();c.moveTo(p.a[0],p.a[1]);c.lineTo(p.b[0],p.b[1]);c.lineTo(p.c[0],p.c[1]);c.closePath();c.fillStyle=p.color;c.fill();c.strokeStyle=p.color;c.lineWidth=.5;c.stroke();}
 if($('traceThrough').checked){c.globalAlpha=.24;for(const p of ghosts)p.dot?dot(p):line(p);c.globalAlpha=1;}
}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function config(){return{shape:$('shape').value,angleA:A.deg,angleB:B.deg,duel:state.duel,rule:$('rule').value};}
function exportData(){
 const data={format:'windtree-replay-1',engineVersion:P.VERSION,config:config(),clock:latestTime(),cursor:play.replay.active?play.replay.t:latestTime(),result:state.result,
 challenge:play.mode==='free'?null:{mode:play.mode,songIndex:play.songIndex,card:friendCard},note:'Event history, not reintegration. Geometry is floating-point; this is not a periodicity certificate.',A:P.serialize(A),B:state.duel?P.serialize(B):null};
 download('windtree-ziyue-replay-'+Date.now()+'.json',JSON.stringify(data),'application/json');status('Exported parameters, engine version and true event replay. A friend can import and play the recording.');
}
function importConfig(data){
 const importedCard=data.challenge?.card?WTChallenges.normalize(data.challenge.card):null;
 const c=P.returnConfig(data);if(importedCard&&importedCard.shape!==c.shape)throw Error('Replay and challenge use different obstacle models');let pa=null,pb=null;
 if(data.format==='windtree-replay-1'){
  if(data.engineVersion!==P.VERSION)throw Error('This replay comes from another engine version. To avoid misinterpretation, open it with the version that created it.');
  pa=P.validateParticle(data.A,'A');if(c.duel)pb=P.validateParticle(data.B,'B');
  if(pa.deg!==c.angleA||pb&&pb.deg!==c.angleB)throw Error('Parameters and replay angles do not match');
 }
 exitPlay(true);$('shape').value=c.shape;$('rule').value=c.rule;setLaunchFields(c.angleA,c.angleB);state.duel=!!c.duel;state.ghost=null;reset();
 if(pa){A=pa;B=pb||E.make(c.angleB,'B');state.clock=Math.max(A.t,state.duel?B.t:0);state.result=typeof data.result==='string'?data.result.slice(0,250):null;play.imported=true;
  const q=data.challenge;
  if(q&&q.mode==='tutorial'&&c.shape==='rectangle'){play.mode='tutorial';play.won=pa.stop==='target';}
  if(q&&q.mode==='song'&&Number.isInteger(q.songIndex)&&WT_QUESTS.songs[q.songIndex]&&WT_QUESTS.songs[q.songIndex].shape===c.shape){play.mode='song';play.songIndex=q.songIndex;play.won=pa.stop==='word-match';$('songLevel').value=String(q.songIndex);}
  if(q?.card){friendCard=WTChallenges.normalize(q.card);if(friendCard.shape!==c.shape)throw Error('Replay and challenge use different obstacle models');play.mode=friendCard.kind==='song'?'song':'tutorial';play.won=pa.stop===(friendCard.kind==='song'?'word-match':'target');}
  if(play.mode!=='free'){const range=friendCard?friendCard.window:play.mode==='song'?activeSong().window:WT_QUESTS.goals.rectangle.window;$('shape').disabled=true;for(const id of ['angleA','angleAN']){$(id).min=range[0];$(id).max=range[1];}}
 }
 setView(state.duel?'duel':'billiard');
 if(pa){seekReplay(0,true);status('Record verified and loaded as a read-only replay. Select “Play replay”; changing angle or resetting starts a new calculation.');}
 else status('Legacy parameters loaded. The orbit will be recomputed from t = 0; the old file is not a replay in this version’s format.');
}
// 0.10 · a history is a source of truth, never a second simulation.
function latestTime(){return state.duel?Math.max(A.t,B.t):A.t;}
function firstTime(){return Math.max(P.earliest(A),state.duel?P.earliest(B):0);}
let shownCache={};
function shown(id){
 const source=id==='A'?A:B;if(!play.replay.active&&!play.inspect)return source;
 let t=play.replay.t;if(play.inspect){const d=P.divergence(A,B).full;if(d)t=id==='A'?d.a.t:d.b.t;}
 const key=id+':'+t+':'+source.t+':'+source.n;let c=shownCache[id];
 if(!c||c.key!==key||c.source!==source){c={key,source,p:P.at(source,t)};shownCache[id]=c;}
 return c.p;
}
function syncReplaySound(){music.seek(state.duel?[shown('A'),shown('B')]:[shown('A')]);}
function refreshAll(){state.dirty=true;update();draw();}
function seekReplay(time,quiet=false){
 archiveRun();
 state.running=false;state.last=0;play.replay.playing=false;play.replay.active=true;play.replay.until=null;play.replay.t=Math.max(firstTime(),Math.min(latestTime(),Number.isFinite(time)?time:0));play.inspect=false;shownCache={};
 music.silence();syncReplaySound();$('run').textContent='Play replay';
 if(!quiet)status('Historical replay: recorded orbit is read-only, with no reintegration or new result.');refreshAll();
}
function endReplay(){play.inspect=false;play.replay.active=false;play.replay.playing=false;play.replay.until=null;state.running=false;state.last=0;shownCache={};music.silence();music.seek(state.duel?[A,B]:[A]);$('run').textContent='Start';status(play.imported?'Reached the end of the imported replay. It is read-only; change angle or reset to recompute.':state.result?state.result+' · You may replay or reset.':'Returned to the live edge. Select Start to continue this run.');refreshAll();}
function playReplay(){
 if(latestTime()<=firstTime()+1e-10){status('Run an orbit before replaying it.');return;}
 if(play.replay.playing){play.replay.playing=false;state.last=0;music.silence();$('run').textContent='Play replay';refreshAll();return;}
 if(!play.replay.active||play.inspect||play.replay.t>=latestTime()-1e-9)seekReplay(firstTime(),true);
 play.replay.playing=true;state.running=false;state.last=0;$('run').textContent='Pause replay';status('Playing replay · sound follows recorded events and the result remains unchanged.');refreshAll();
}
function replayTick(dt){
 const from=play.replay.t,limit=play.replay.until??latestTime(),to=Math.min(limit,from+dt);
 play.replay.t=to;shownCache={};
 for(const p of(state.duel?[A,B]:[A]))music.events(p.events.filter(e=>e.t>from+1e-10&&e.t<=to+1e-10),p);
 if(to>=limit-1e-10){play.replay.playing=false;play.replay.until=null;$('run').textContent='Play replay';status('Paused at the end of the replay. Run state and race result are unchanged.');}
 state.dirty=true;
}
function jumpImpact(direction){
 const p=$('replaySource').value==='B'&&state.duel?B:A,t=play.replay.active?play.replay.t:latestTime();
 const events=p.events.filter(e=>e.t>=firstTime()-1e-9);
 const event=direction<0?[...events].reverse().find(e=>e.t<t-1e-7):events.find(e=>e.t>t+1e-7);
 if(event)seekReplay(event.t);else status(direction<0?'Now before the first recorded impact.':'There is no next impact in this record.');
}
function slowSplit(){
 const d=P.divergence(A,B).full;if(!d)return;
 const lo=Math.max(firstTime(),Math.min(d.a.t,d.b.t)-.85),hi=Math.min(latestTime(),Math.max(d.a.t,d.b.t)+.45);
 setView('duel');seekReplay(lo,true);play.replay.until=hi;play.replay.playing=true;state.last=0;$('speed').value='.25';$('speedVal').textContent='0.25×';status('Slow replay near divergence: red and blue remain aligned at the same simulation time.');refreshAll();
}
function pairSplit(){
 const d=P.divergence(A,B).full;if(!d)return;
 setView('duel');seekReplay(Math.min(d.a.t,d.b.t),true);play.inspect=true;shownCache={};music.silence();status('Comparing by impact index, not by a shared instant. Each side shows impact '+d.index+'.');refreshAll();
}
function activeGoal(){if(friendCard&&friendCard.kind==='target'&&!state.duel)return friendCard.goal;if(play.mode==='tutorial')return WT_QUESTS.goals.rectangle;if(state.duel&&$('rule').value==='target')return WT_QUESTS.goals[$('shape').value];return null;}
function activeSong(){if(friendCard&&friendCard.kind==='song')return{...friendCard,name:friendCard.title,window:friendCard.window,verifiedAngleCount:0};return WT_QUESTS.songs[play.songIndex];}
function activeOptions(){return play.mode==='tutorial'?{target:activeGoal()}:play.mode==='song'?{targetWord:activeSong().word}:{};}
function exitPlay(keep=false){
 archiveRun();runMeta=null;friendCard=null;
 play.mode='free';play.won=false;play.hint=0;play.revealed=false;
 $('shape').disabled=false;for(const id of ['angleA','angleAN']){$(id).min='0';$(id).max='359.95';}
 $('questBar').hidden=true;$('welcomePlay').hidden=true;
 if(!keep)reset('Full laboratory · free exploration, with no challenge condition.');updatePlay();
}
function setLaunchFields(a,b){$('angleAN').value=$('angleA').value=String(a);if(b!==undefined)$('angleBN').value=$('angleB').value=String(b);}
function startTutorial(){
 archiveRun();runMeta=null;friendCard=null;
 state.duel=false;play.mode='tutorial';play.attempts=0;play.hint=0;play.revealed=false;play.imported=false;
 $('shape').value='rectangle';$('shape').disabled=true;const g=WT_QUESTS.goals.rectangle;
 for(const id of ['angleA','angleAN']){$(id).min=g.window[0];$(id).max=g.window[1];}
 setLaunchFields(29.5);$('speed').value='2';$('speedVal').textContent='2×';reset('FIRST GAME: after four turns, guide the red point into the golden lantern.');setView('billiard');$('welcomePlay').hidden=true;refreshAll();
}
function startSong(index=0){
 archiveRun();runMeta=null;friendCard=null;
 play.songIndex=Math.max(0,Math.min(WT_QUESTS.songs.length-1,Math.floor(index)));play.mode='song';play.attempts=0;play.hint=0;play.revealed=false;state.duel=false;play.imported=false;
 const song=activeSong();$('shape').value=song.shape;$('shape').disabled=true;
 for(const id of ['angleA','angleAN']){$(id).min=song.window[0];$(id).max=song.window[1];}
 setLaunchFields(song.start);$('songLevel').value=String(play.songIndex);reset('FIND THE MELODY: play the target, then adjust the angle. Match only the sequence, not exact impact times.');setView('billiard');$('welcomePlay').hidden=true;refreshAll();
}
function questEnded(){
 if(play.mode==='free')return;const success=A.stop==='target'||A.stop==='word-match';play.won=success;state.running=false;state.last=0;
 const message=success?(play.mode==='tutorial'?'The lantern caught this gust':'You found the melody'):A.stop==='word-mismatch'?'Impact '+A.n+' begins differently':A.stop==='corner'?'This path approaches a corner and stops here':'Time is up; try another angle';
 state.result=message;$('run').textContent='Start';status(message+'. Replay this attempt, or adjust the direction and try again.');
 if(success){if(friendCard)play.completed.add(friendCard.id);else if(play.mode==='song')play.completed.add(activeSong().id);else play.completed.add('first-target');try{localStorage.setItem('windtree-progress-010',JSON.stringify([...play.completed]));}catch(e){}if(state.sound)music.phrase();}
 archiveRun();
}
function updatePlay(){
 const doing=play.mode!=='free';$('questBar').hidden=!doing;$('welcomePlay').hidden=$('welcomePlay').hidden||doing;
 $('exitDuel').hidden=!state.duel;$('journeyLabel').textContent=play.imported?'Imported replay data · read-only':doing?(play.mode==='song'?'FIND THE MELODY · change only the initial direction, not the reflection law':'First game · turn four times and reach a lantern'):state.duel?'Orbit duel · inspect this run across views':'Free exploration · one path, several viewpoints';
 if(state.duel)$('winner').textContent=state.result||(latestTime()>0?'In progress':'Not started');
 $('duelGoalInfo').textContent=state.duel&&$('rule').value==='target'?'Lantern center ('+WT_QUESTS.goals[$('shape').value].x.toFixed(2)+', '+WT_QUESTS.goals[$('shape').value].y.toFixed(2)+'). Use the minimap at lower right; no winner is forced if it is not reached within 60 time units.':'';
 if(doing){
  if(state.view!=='construction')$('playHint').textContent=play.mode==='song'?'Play target → adjust direction → Play mine. Both sequences replay at equal intervals; there is no unique angle to guess.':'Adjust the angle, then set off. After success or a miss, review the timeline; leaving the challenge restores every direction.';
  const song=activeSong(),p=shown('A'),isSong=play.mode==='song';
  $('questEy').textContent=isSong?'FIND THE MELODY · '+(play.songIndex+1)+' / '+WT_QUESTS.songs.length:'FIRST GAME · THE LANTERN AWAITS THE WIND';
  $('questTitle').textContent=isSong?song.name:'Turn four times and carry the wind to the lantern.';
  $('questInstructions').textContent=isSong?'Adjust the angle so the red orbit’s first '+song.word.length+' impacts play the target sequence. H means horizontal and V vertical; every direction realizing the sequence succeeds.':'The golden circle is a target, not a wall. Enter it after at least four obstacle impacts to succeed. Change the angle at right, then select Start.';
  $('listenAttempt').disabled=p.word.length===0;$('songChooser').hidden=!isSong;$('songWord').hidden=!isSong;$('revealGoal').hidden=!isSong||!song.hidden||play.revealed;
  if(isSong){const fragment=document.createDocumentFragment();for(let i=0;i<song.word.length;i++){const beat=document.createElement('span'),observed=p.word[i],good=observed===song.word[i];beat.className='songBeat'+(observed?(good?' good':' bad'):i===p.n?' pending':'');beat.textContent=song.hidden&&!play.revealed?(observed?(good?'✓':'×'):'♪'):song.word[i];beat.title='Impact '+(i+1)+(song.hidden&&!play.revealed?'':song.word[i]==='H'?' · horizontal edge':' · vertical edge');fragment.appendChild(beat);} $('songWord').replaceChildren(fragment);}
  $('questProgress').textContent='Impacts this attempt: '+p.n+' · launches: '+play.attempts+' · '+(isSong?'This target has '+song.verifiedAngleCount+' directions on the 0.05° grid verified offline.':'A straight horizontal corridor does not meet the four-impact condition.');
  $('questFeedback').textContent=play.replay.active?'Reviewing; the attempt is not rescored.':play.won?'Success. Hear it? This is the path you found.':state.result|| (play.hint&&!friendCard?play.hint>=2?'One verified direction is '+(isSong?song.witness:WT_QUESTS.goals.rectangle.witness).toFixed(2)+'°. Try it, or keep searching on your own.':'Hint: fine-tune between '+((isSong?song.witness:WT_QUESTS.goals.rectangle.witness)-.35).toFixed(2)+'° and '+((isSong?song.witness:WT_QUESTS.goals.rectangle.witness)+.35).toFixed(2)+'°.':'Try once. Each angle change restarts from the origin.');
  if(play.hint&&!friendCard&&!play.replay.active){const theta=isSong?song.witness:WT_QUESTS.goals.rectangle.witness;$('questFeedback').textContent=play.hint>=2?'One verified direction is '+theta.toFixed(2)+'°. It is not the only answer.':'Hint: fine-tune between '+(theta-.35).toFixed(2)+'° and '+(theta+.35).toFixed(2)+'°.';}
  $('questSolution').hidden=play.hint<1;$('questReplay').hidden=A.events.length<2;$('questUnfold').hidden=A.t<=0;$('questNext').hidden=!play.won;
  $('questNext').textContent=isSong&&play.songIndex===WT_QUESTS.songs.length-1?'Return to the first melody':'Next melody';
  $('questNote').textContent=isSong?'The target comes from an actual engine orbit. Preview notes are evenly spaced to communicate collision order; timing need not be reproduced. The default is pentatonic synthesis, and imported recordings may also be used.':'The angle range begins at 28°–34° for an approachable first attempt. Reset as often as you like; leaving the challenge restores every angle and obstacle.';
 }
 updateFriendUI();if(cabinet)cabinet.poll();
 $('divergencePanel').hidden=!state.duel||state.view==='construction';
 const difference=P.divergence(A,B),d=difference.full,s=difference.symbol;
 $('watchSplit').disabled=!d;$('compareImpacts').disabled=!d;
 $('divergenceText').textContent=d?'Impact '+d.index+' differs: A hits edge '+(d.a.edge+1)+' in cell ('+d.a.i+', '+d.a.j+'); B hits edge '+(d.b.edge+1)+' in cell ('+d.b.i+', '+d.b.j+').':'The collision objects in the shared record have not yet diverged. Equal angles follow the same path.';
 $('symbolicDifference').textContent=s?'Comparing V/H only: Impact '+s.index+' differs.':d?'V/H may still agree here even though the orbits hit different walls.':'Run for a while, then inspect this passage.';
 $('sameTime').hidden=!play.inspect;
 $('alignmentNote').textContent=play.inspect&&d?'By impact index: A at t = '+d.a.t.toFixed(4)+'; B at t = '+d.b.t.toFixed(4)+'. These are not the same instant.':'Slow replay is aligned by simulation time. This compares recorded collision objects; it is neither an asserted earliest geometric separation nor a proof of chaos.';
 const r=play.replay,total=latestTime(),first=firstTime(),cursor=r.active?r.t:total;
 $('replayBar').hidden=state.view==='construction';$('replayBar').classList.toggle('reviewing',r.active);
 $('replayTitle').textContent=play.inspect?'Same impact index (different times)':r.active?'Historical replay · no recomputation':'Orbit timeline · scrub to review';
 $('replayTime').textContent=cursor.toFixed(2)+' / '+total.toFixed(2);$('replaySlider').min=String(first);$('replaySlider').max=String(total);$('replaySlider').value=String(cursor);$('replaySlider').disabled=play.inspect||total<=first;
 for(const id of ['rewindFive','prevImpact','nextImpact','playReplay','backLive'])$(id).disabled=total<=first+1e-10;
 $('playReplay').textContent=r.playing?'Pause replay':'Play replay';$('replaySource').options[1].disabled=!state.duel;
 if(!state.duel&&$('replaySource').value==='B')$('replaySource').value='A';
 $('replayNote').textContent=play.inspect?'This is a side-by-side comparison of the kth impacts. Select “Return to the same instant” to resume the synchronized timeline.':first>0?'Only recent history is retained; replay starts at t = '+first.toFixed(2)+'.':'Scrubbing, changing views and replaying do not change the race result. Speed scales simulation-time playback; a stopped orbit stays at its final state. Calculation resumes only at the live edge.';
 const stamps=document.createDocumentFragment();if(total>0)for(const p of(state.duel?[A,B]:[A]))for(const e of p.events.slice(-180)){if(e.t<first)continue;const i=document.createElement('i');i.className=p.id==='B'?'blue':'';i.style.left=((e.t-first)/(total-first)*100)+'%';stamps.appendChild(i);}$('replayTicks').replaceChildren(stamps);
}
function drawGoals(camera,r){
 const goal=activeGoal();if(goal){const target=camera.to(goal.x,goal.y),radius=goal.radius*camera.scale;
  ctx.save();ctx.setLineDash([7,5]);ctx.strokeStyle=C.gold;ctx.lineWidth=2.6;ctx.fillStyle='#ceb06b33';ctx.beginPath();ctx.arc(...target,radius,0,2*Math.PI);ctx.fill();ctx.stroke();ctx.setLineDash([]);
  label('Lantern · ≥'+goal.minImpacts+' impacts',target[0]-38,target[1]-radius-10,'#8a6427',12);
  // An offscreen goal still has a bounded on-screen compass marker.
  const inside=target[0]>=r.x+35&&target[0]<=r.x+r.w-35&&target[1]>=r.y+45&&target[1]<=r.y+r.h-35;
  if(!inside){const x=r.x+r.w/2,y=r.y+r.h/2,dx=target[0]-x,dy=target[1]-y,f=Math.min((r.w/2-50)/Math.max(Math.abs(dx),1e-9),(r.h/2-55)/Math.max(Math.abs(dy),1e-9)),tx=x+dx*f,ty=y+dy*f,ang=Math.atan2(dy,dx);ctx.translate(tx,ty);ctx.rotate(ang);ctx.fillStyle=C.gold;ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(-8,-7);ctx.lineTo(-8,7);ctx.closePath();ctx.fill();ctx.rotate(-ang);label('Lantern',-12,21,'#8a6427',11);}
  ctx.restore();
 }
 if(!state.duel)return;
 const d=P.divergence(A,B).full;if(!d||(!play.replay.active&&!play.inspect))return;
 for(const [id,event,col]of [['A',d.a,C.red],['B',d.b,C.blue]]){
  if(Math.abs(shown(id).t-event.t)>2&&!play.inspect)continue;const edge=pack.edges[event.edge];if(!edge)continue;
  const u=camera.to(event.i+edge.a[0],event.j+edge.a[1]),v=camera.to(event.i+edge.b[0],event.j+edge.b[1]);ctx.strokeStyle=col;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(...u);ctx.lineTo(...v);ctx.stroke();const z=camera.to(event.x,event.y);ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(...z,12,0,2*Math.PI);ctx.stroke();label(id+' · impact '+event.index,z[0]+15,z[1]-10,col,12);
 }
}
// Bind new affordances once. No background task or network is involved.
for(const id of ['firstGame','openFirst'])$(id).addEventListener('click',startTutorial);
for(const id of ['songGame','openSong'])$(id).addEventListener('click',()=>startSong(0));
$('freeGame').addEventListener('click',()=>{exitPlay();setView('billiard');});
$('exitQuest').addEventListener('click',()=>{exitPlay();setView('billiard');});
$('exitDuel').addEventListener('click',()=>{state.duel=false;exitPlay();setView('billiard');});
$('songLevel').replaceChildren();
WT_QUESTS.songs.forEach((s,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=(i+1)+' · '+s.name;$('songLevel').appendChild(o);});
$('songLevel').addEventListener('change',()=>startSong(+$('songLevel').value));
$('listenGoal').addEventListener('click',async()=>{setRun(false);music.silence();await music.audition(activeSong().word);status('The target communicates only collision order; note spacing need not match the ball exactly.');});
$('listenAttempt').addEventListener('click',async()=>{setRun(false);music.silence();await music.audition(shown('A').word.slice(0,activeSong().word.length).join(''));status('Replaying this attempt’s recorded collision order at equal intervals for comparison.');});
$('revealGoal').addEventListener('click',()=>{play.revealed=true;refreshAll();});
$('questHint').addEventListener('click',()=>{if(friendCard)return;play.hint=Math.min(1,play.hint+1);refreshAll();});
$('questSolution').addEventListener('click',()=>{if(friendCard)return;play.hint=2;const theta=play.mode==='song'?activeSong().witness:WT_QUESTS.goals.rectangle.witness;setAngle('A',theta);refreshAll();});
$('questReplay').addEventListener('click',()=>{const e=A.events[Math.max(0,A.events.length-2)];seekReplay(Math.max(0,e.t-.6));});
$('questUnfold').addEventListener('click',()=>setView('unfold'));
$('questNext').addEventListener('click',()=>startSong(play.mode==='song'?(play.songIndex+1)%WT_QUESTS.songs.length:0));
$('replaySlider').addEventListener('input',()=>seekReplay(+$('replaySlider').value,true));
$('rewindFive').addEventListener('click',()=>seekReplay((play.replay.active?play.replay.t:latestTime())-5));
$('prevImpact').addEventListener('click',()=>jumpImpact(-1));$('nextImpact').addEventListener('click',()=>jumpImpact(1));
$('playReplay').addEventListener('click',playReplay);$('backLive').addEventListener('click',endReplay);
$('watchSplit').addEventListener('click',slowSplit);$('compareImpacts').addEventListener('click',pairSplit);$('sameTime').addEventListener('click',()=>seekReplay(play.replay.t));
try{const done=JSON.parse(localStorage.getItem('windtree-progress-010')||'[]');if(Array.isArray(done))for(const id of done)if(typeof id==='string')play.completed.add(id);}catch(e){}


// 0.11 · original snapshots and public challenges. Engine identity stays 0.10.0.
function taskSnapshot(){
 if(friendCard)return{kind:friendCard.kind,goal:friendCard.goal||null,word:friendCard.word||null,card:friendCard};
 if(play.mode==='song'){const s=activeSong();return{kind:'song',word:s.word,songIndex:play.songIndex,timeLimit:s.timeLimit};}
 if(play.mode==='tutorial')return{kind:'target',goal:WT_QUESTS.goals.rectangle,tutorial:true};
 if(state.duel&&$('rule').value==='target')return{kind:'target',goal:activeGoal(),duel:true};
 return{kind:'free'};
}
function prospectiveMeta(){const task=taskSnapshot(),cfg=config();let title=pack.name+' · '+(state.duel?'duel / '+$('rule').selectedOptions[0].textContent:task.kind==='song'?'Find the melody / '+activeSong().name:task.kind==='target'?'Lantern challenge':'Free exploration');if(friendCard)title=pack.name+' · friend challenge / '+friendCard.title;return{id:'run-'+Date.now()+'-'+runSequence,config:{...cfg},task:JSON.parse(JSON.stringify(task)),title,challenge:play.mode==='free'?null:{mode:play.mode,songIndex:play.songIndex,card:friendCard}};}
function ensureRunMeta(){if(!runMeta){runSequence++;runMeta=prospectiveMeta();}}
function archiveRun(){if(!cabinet||!runMeta||play.imported||A.t<1e-8)return;cabinet.capture(runMeta,A,B,state.result,play.hint);}
function snapshotRecord(meta,p,b,result){return JSON.parse(JSON.stringify({format:'windtree-replay-1',engineVersion:P.VERSION,config:meta.config,challenge:meta.challenge,clock:Math.max(p.t,meta.config.duel?b.t:0),result,A:P.serialize(p),B:meta.config.duel?P.serialize(b):null}));}
function startFriend(raw){
 const card=WTChallenges.normalize(raw);archiveRun();runMeta=null;exitPlay(true);friendCard=card;state.duel=false;play.mode=card.kind==='song'?'song':'tutorial';play.attempts=0;play.hint=0;play.revealed=false;
 $('shape').value=card.shape;$('shape').disabled=true;for(const id of ['angleA','angleAN']){$(id).min=String(card.window[0]);$(id).max=String(card.window[1]);}
 // A neutral grid direction in the allowed range, not an embedded witness.
 const base=Number.parseInt(card.id.slice(3),16)%17,angle=Math.min(card.window[1],Math.round((card.window[0]+(card.window[1]-card.window[0])*(.23+base*.028))*20)/20);
 setLaunchFields(angle);state.ghost=null;reset('Friend challenge · '+card.title);$('welcomePlay').hidden=true;setView('billiard');refreshAll();
}
function updateFriendUI(){
 const on=!!friendCard;$('friendBanner').hidden=!on;$('questHint').hidden=on;$('sendSolution').hidden=!on;
 if(!on){$('songLevel').hidden=false;$('songChooser').querySelector('label').hidden=false;return;}
 $('friendName').textContent=friendCard.author+' sent you a challenge · '+friendCard.id;$('friendNote').textContent=friendCard.note;
 $('sendSolution').disabled=!play.won||play.imported;
 $('questEy').textContent='FRIEND CHALLENGE · '+(friendCard.kind==='song'?'Find the melody':'Lantern');$('questTitle').textContent=friendCard.title;
 $('songLevel').hidden=true;$('songChooser').querySelector('label').hidden=true;
 $('questNext').hidden=true;$('questSolution').hidden=true;
 $('questInstructions').textContent=friendCard.kind==='song'?'Find a direction whose first '+friendCard.word.length+' impacts match the sequence. Any direction meeting the goal succeeds; the author’s original answer is not required.':'Make at least '+friendCard.goal.minImpacts+' impacts, then enter the golden lantern. The target is not a wall.';
 $('questProgress').textContent='Launches: '+play.attempts+' · t limit: '+friendCard.timeLimit+' · change only launch angle, not the reflection law.';
 $('questFeedback').textContent=play.replay.active?'Reviewing; the attempt is not rescored.':state.result||'This card contains no author solution. Try once and leave a clue on the angle map.';
 $('questNote').textContent='The shared object is a problem, not its answer. After succeeding you may return a solution, which is recomputed locally. This floating-point engine is not a rigorous proof of periodicity.';
}
function validateMeta(m){if(!m||typeof m.title!=='string'||m.title.length>180||!m.task)throw Error('Invalid notebook task');P.returnConfig({config:m.config});if(m.challenge?.card){const c=WTChallenges.normalize(m.challenge.card);if(c.shape!==m.config.shape)throw Error('Challenge obstacle mismatch');}if(m.task.kind==='song'&&!/^[HV]{3,24}$/.test(m.task.word))throw Error('Invalid notebook melody');if(m.task.kind==='target'&&!m.task.goal)throw Error('Notebook target missing');if(m.task.tutorial&&m.config.shape!=='rectangle')throw Error('First-game obstacle mismatch');return true;}
function validateRecord(r){const c=P.returnConfig(r);if(r.engineVersion!==P.VERSION||r.format!=='windtree-replay-1')throw Error('Incompatible replay version');const p=P.validateParticle(r.A,'A');if(p.deg!==c.angleA)throw Error('Replay angle mismatch');if(c.duel)P.validateParticle(r.B,'B');if(r.challenge?.card)WTChallenges.normalize(r.challenge.card);return true;}
function retryMeta(m,theta){validateMeta(m);if(m.challenge?.card)startFriend(m.challenge.card);else if(m.challenge?.mode==='song')startSong(m.challenge.songIndex);else if(m.challenge?.mode==='tutorial')startTutorial();else{exitPlay(true);$('shape').value=m.config.shape;$('rule').value=m.config.rule;state.duel=m.config.duel;setLaunchFields(theta,m.config.angleB);reset();setView(state.duel?'duel':'billiard');}setAngle('A',theta);status('Restored this task and direction. Select Start to retry; the original snapshot remains on the angle map.');}
function loadVerifiedReceipt(r){startFriend(r.card);setLaunchFields(r.angle);reset();A=r.particle;play.won=true;state.result='Friend solution · verified by local recomputation';state.running=false;play.imported=true;runMeta=null;seekReplay(0,true);}
function challengeHTML(card){const data=JSON.stringify(WTChallenges.normalize(card)).replace(/</g,'\\u003c');return WT_ORIGINAL_DOCUMENT.replace(/<script id="wt-start-challenge" type="application\/json">[\s\S]*?<\/script>/,()=>'<script id="wt-start-challenge" type="application/json">'+data+'<\/script>');}
function initCabinet(){cabinet=WTCabinet.create({status,download,meta:()=>runMeta||prospectiveMeta(),archive:archiveRun,pause:()=>{if(state.running||play.replay.playing)setRun(false);},record:snapshotRecord,shape:()=>$('shape').value,loadRecord:importConfig,seek:t=>seekReplay(t),retry:retryMeta,ghost:(p,shape)=>{state.ghost={shape,angle:p.deg,segments:p.segments.map(s=>({...s}))};refreshAll();},source:()=>({p:JSON.parse(JSON.stringify({...P.serialize(shown('A')),word:shown('A').word})),shape:$('shape').value,name:pack.name}),startCard:startFriend,challengeHTML,card:()=>friendCard,angle:()=>A.deg,hints:()=>play.hint+(play.revealed?1:0),loadVerified:loadVerifiedReceipt,validateRecord,validateMeta});window.WTTest.cabinet=cabinet;window.WTTest.startFriend=startFriend;window.WTTest.friendCard=()=>friendCard;cabinet.ready();}

// Bindings
$('buildGuide').addEventListener('click',()=>setBuildMode('guide'));$('buildMovie').addEventListener('click',()=>setBuildMode('movie'));
$('buildExplain').addEventListener('click',()=>$('explainDialog').showModal());$('closeExplain').addEventListener('click',()=>$('explainDialog').close());

for(const button of document.querySelectorAll('[data-view]'))button.addEventListener('click',()=>setView(button.dataset.view));
$('mobileMinus').addEventListener('click',()=>setAngle('A',A.deg-.25));$('mobilePlus').addEventListener('click',()=>setAngle('A',A.deg+.25));$('mobileRun').addEventListener('click',()=>$('run').click());
$('run').addEventListener('click',()=>setRun(play.replay.active?!play.replay.playing:!state.running));$('reset').addEventListener('click',()=>reset());
for(const who of ['A','B']){$('angle'+who).addEventListener('input',()=>setAngle(who,+$('angle'+who).value));$('angle'+who+'N').addEventListener('change',()=>setAngle(who,+$('angle'+who+'N').value));}
$('shape').addEventListener('change',()=>{state.ghost=null;if(play.mode!=='free')exitPlay(true);reset('Obstacle changed.');});$('rule').addEventListener('change',()=>reset('Race rule changed; select Start again.'));
$('minus').addEventListener('click',()=>setAngle('A',A.deg-.25));$('plus').addEventListener('click',()=>setAngle('A',A.deg+.25));$('preset').addEventListener('click',()=>setAngle('A',45));
$('speed').addEventListener('input',()=>{$('speedVal').textContent=$('speed').value+'×';});$('cameraMode').addEventListener('change',()=>{state.dirty=true;});
$('atlasButton').addEventListener('click',()=>setSolid(false));$('solidButton').addEventListener('click',()=>setSolid(true));$('homeCamera').addEventListener('click',()=>{state.yaw=-.24;state.pitch=.80;state.zoom=1;state.dirty=true;});for(const id of ['showTrace','traceThrough','traceWindow'])$(id).addEventListener('change',()=>{state.dirty=true;});$('topologyButton').addEventListener('click',()=>setSolid(true,'topology'));
$('sound').addEventListener('click',()=>music.toggle());$('volume').addEventListener('input',()=>{if(music.ac&&state.sound)music.master.gain.setTargetAtTime(+$('volume').value,music.ac.currentTime,.03);});
$('saveGhost').addEventListener('click',()=>{if(A.segments.length<2){status('Run a short orbit before keeping a ghost.');return;}state.ghost={shape:$('shape').value,angle:A.deg,segments:A.segments.map(s=>({...s}))};status('Kept a ghost at '+A.deg.toFixed(2)+'°. Change the angle to compare.');state.dirty=true;});
$('exportData').addEventListener('click',exportData);$('importData').addEventListener('click',()=>$('fileInput').click());$('fileInput').addEventListener('change',async()=>{const f=$('fileInput').files[0];if(!f)return;try{if(f.size>16000000)throw new Error('File exceeds 16 MB');importConfig(JSON.parse(await f.text()));}catch(e){status('Could not read file: '+e.message);}finally{$('fileInput').value='';}});
$('help').addEventListener('click',()=>{setRun(false);$('helpDialog').showModal();});$('closeHelp').addEventListener('click',()=>$('helpDialog').close());
function bindSurfaceControls(canvas){
 canvas.addEventListener('pointerdown',e=>{if(state.view!=='surface'||!state.solid)return;state.drag=true;state.pointer=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!state.drag||state.view!=='surface'||!state.solid)return;const dx=e.clientX-state.pointer[0],dy=e.clientY-state.pointer[1];state.pointer=[e.clientX,e.clientY];state.yaw+=dx*.006;state.pitch=Math.max(-1.4,Math.min(1.4,state.pitch-dy*.006));state.dirty=true;});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>{state.drag=false;});
 canvas.addEventListener('wheel',e=>{if(state.view!=='surface'||!state.solid)return;e.preventDefault();state.zoom=Math.max(.5,Math.min(2.6,state.zoom*Math.exp(-e.deltaY*.001)));state.dirty=true;},{passive:false});
}
bindSurfaceControls($('gl'));bindSurfaceControls($('softGL'));
$('softwareButton').addEventListener('click',()=>{
 const softwareActive=state.forceSoftware||!!(glState&&glState.software);
 state.forceSoftware=!softwareActive;if(softwareActive)glState=null;
 setSolid(true,state.surfaceKind);
});
$('gl').addEventListener('webglcontextlost',e=>{e.preventDefault();glState=softwareRenderer('WebGL context lost; switched to compatibility rendering.');state.drag=false;state.dirty=true;});
$('gl').addEventListener('webglcontextrestored',()=>{glState=null;state.dirty=true;});
let aiming=false;cv.addEventListener('pointerdown',e=>{if(state.view==='billiard'&&!state.duel&&!state.running&&!play.replay.active&&A.t===0){aiming=true;cv.setPointerCapture(e.pointerId);}});cv.addEventListener('pointermove',e=>{if(!aiming)return;const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W-W/2,y=H/2-(e.clientY-r.top)/r.height*H;if(Math.hypot(x,y)>10)setAngle('A',Math.atan2(y,x)*180/Math.PI);});for(const n of ['pointerup','pointercancel'])cv.addEventListener(n,()=>{aiming=false;});
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)||$('helpDialog').open||$('explainDialog').open||$('audioDialog').open)return;if(e.code==='Space'){e.preventDefault();if(state.view==='construction'&&state.constructionMode==='movie')$('sewPlay').click();else setRun(play.replay.active?!play.replay.playing:!state.running);}else if(e.key.toLowerCase()==='r')reset();else if('12345'.includes(e.key))setView(['billiard','duel','unfold','surface','construction'][+e.key-1]);else if(state.view!=='construction'&&e.key==='ArrowRight'){e.preventDefault();jumpImpact(1);}else if(state.view!=='construction'&&e.key==='ArrowLeft'){e.preventDefault();jumpImpact(-1);}else if(state.view==='construction'&&e.key==='ArrowRight'){if(state.constructionMode==='movie')$('sewNext').click();else construction.setStep(construction.inspect().step+1);}else if(state.view==='construction'&&e.key==='ArrowLeft'){if(state.constructionMode==='movie')$('sewPrevious').click();else construction.setStep(construction.inspect().step-1);}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(state.running||play.replay.playing)setRun(false);sewing.pause();construction.stop();}});
window.addEventListener('error',event=>{$('error').hidden=false;$('error').textContent='A runtime error occurred: '+event.message+'\nRefresh the page or select Reset.';state.running=false;});
function frame(ts){
 if(play.replay.playing){if(state.last)replayTick(Math.min(.05,(ts-state.last)/1000)*+$('speed').value);state.last=ts;update();}
 else if(state.running){if(state.last){const dt=Math.min(.05,(ts-state.last)/1000)*+$('speed').value;tick(dt);}state.last=ts;update();}else state.last=0;
 if(state.view==='construction'&&(sewing.isAnimating()||(state.constructionMode==='guide'&&construction.isAnimating())))state.dirty=true;
 if(state.dirty)draw();requestAnimationFrame(frame);
}
// Stable test hooks, intentionally read-only except for documented test helpers.
window.WTTest={startTutorial,startSong,exitPlay,seekReplay,endReplay,playReplay,replayTick,slowSplit,pairSplit,shown:id=>shown(id),playState:()=>({...play,completed:[...play.completed]}),divergence:()=>P.divergence(A,B),setBuildMode,sewing:()=>sewing.inspect(),sewProgress:p=>{sewing.setProgress(p);draw();},sound:()=>music.inspect(),construction:()=>construction.inspect(),constructionStep:s=>construction.setStep(s),constructionCorner:i=>construction.setCorner(i),getState:()=>({A,B,state,pack,config:config()}),advance:(dt)=>{state.running=true;tick(dt);state.running=false;update();draw();},reset,setView,setSolid,importConfig,meshReport:()=>Object.keys(WT_MESH_DATA),flowPoint:()=>WTFlow.current($('shape').value,shown('A')),flowHistory:(seconds=30)=>WTFlow.history($('shape').value,shown('A'),seconds),rendererInfo:()=>({surfaceKind:state.surfaceKind,mode:state.forceSoftware||glState&&glState.software?'software':glState?'webgl':'not-initialized',reason:(glState&&glState.reason)||'',genus:pack.genus,version:glState&&glState.gl?glState.gl.getParameter(glState.gl.VERSION):null})};
$('shape').disabled=false;for(const id of ['angleA','angleAN']){$(id).min='0';$(id).max='359.95';}$('welcomePlay').hidden=false;$('questBar').hidden=true;
reset();setView('billiard');initCabinet();window.addEventListener('pagehide',archiveRun);requestAnimationFrame(frame);
})();
