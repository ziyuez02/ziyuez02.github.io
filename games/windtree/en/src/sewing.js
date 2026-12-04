/* Windtree 0.9 · a labelled gluing theatre.
   This is a continuous visualization of the gluing maps, NOT an isometric
   deformation, physical thin-film solver, or certified embedded surface.
   Each final vertex is read from the same quotient mesh as the live flow. */
(function(global){'use strict';
const COLORS=[[.32,.57,.45],[.40,.58,.70],[.72,.58,.31],[.61,.43,.63]];
const PHASES=[
 ['Separate four charts','These are four mirror copies Dσ of the same planar region D. Colored areas are free space; the central gap is the obstacle. The four colors only distinguish copies.'],
 ['First join left and right edges in each copy','Green edges are periodic left/right edges of one cell, not walls. Each copy first joins only its own pair to form a cylinder.'],
 ['Then join top and bottom edges in each copy','Golden outer edges are paired within each copy, forming four tori Qσ, each with one obstacle boundary. The inner boundaries are not yet joined.'],
 ['Join the obstacle’s vertical edges','Vertical walls with the same index and physical position are paired point by point: ++ ↔ −+ and +− ↔ −−. Flip the first sign; do not choose an arbitrary vertical edge.'],
 ['Join the obstacle’s horizontal edges','Horizontal walls pair as ++ ↔ +− and −+ ↔ −−. Previously joined vertical edges remain joined; finally every inner boundary is glued away.'],
 ['Gluing complete: enter X(P)','Final endpoint coordinates use the same quotient mesh as “True orbit in 3D.” Interior points of the four copies remain distinct; only prescribed boundary points are identified.']
];
function decode(s,T){const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new T(a.buffer);}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=t=>t*t*(3-2*t),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const caches={};
function model(key){
 if(caches[key])return caches[key];
 const d=WT_SEW_DATA[key],m=WTFlow.mesh(key),faces=decode(d.f,Uint16Array),verts=d.loc,n=verts.length;
 const targets=new Float32Array(n*3),cyl=new Float32Array(n*3),tor=new Float32Array(n*3),flat=new Float32Array(n*3),centers=[],color=new Float32Array(n*3),ver=decode(d.verticalStage,Float32Array);
 for(let k=0;k<4;k++){const phi=[Math.PI/4,3*Math.PI/4,-Math.PI/4,-3*Math.PI/4][k];centers[k]=[Math.cos(phi)*2.6,Math.sin(phi)*2.6,0];}
 for(let i=0;i<n;i++){
  const [k,x,y,g]=verts[i],sx=k&1?-1:1,sy=k&2?-1:1,phi=[Math.PI/4,3*Math.PI/4,-Math.PI/4,-3*Math.PI/4][k],c=Math.cos(phi),s=Math.sin(phi),u=2*Math.PI*x,v=2*Math.PI*y;
  flat.set([(k&1?-1:1)*1.55+1.6*sx*x,(k&2?-1:1)*1.32+1.6*sy*y,0],i*3);
  cyl.set([flat[i*3]-1.6*sx*x+.70*Math.sin(sx*u),flat[i*3+1],.70*Math.cos(sx*u)],i*3);
  const radial=2.6-(1+.46*Math.cos(v))*Math.cos(u),tangent=(1+.46*Math.cos(v))*Math.sin(u)*sx;
  tor.set([c*radial-s*tangent,s*radial+c*tangent,.46*Math.sin(v)*sy],i*3);
  targets.set(m.v.subarray(g*3,g*3+3),i*3);color.set(COLORS[k].map(a=>a*.55+.43),i*3);
 }
 return caches[key]={...d,key,faces,verts,flat,cyl,tor,ver,targets,color,positions:new Float32Array(n*3),normals:new Float32Array(n*3),centers,geometryVersion:0,progress:-1};
}
function positions(key,progress){
 const m=model(key);progress=clamp(progress,0,1);if(Math.abs(m.progress-progress)<1e-10)return m;
 const u=progress*5,k=Math.min(4,Math.floor(u)),t=smooth(u-k);let a,b;
 if(k===0){a=m.flat;b=m.flat;for(let i=0;i<m.verts.length;i++){const sheet=m.verts[i][0],x=m.flat[i*3]-(sheet&1?-1:1)*1.55,y=m.flat[i*3+1]-(sheet&2?-1:1)*1.32;m.positions[i*3]=x+(sheet&1?-1:1)*1.55*t;m.positions[i*3+1]=y+(sheet&2?-1:1)*1.32*t;m.positions[i*3+2]=(sheet-1.5)*.08*(1-t);}}
 else{[a,b]=k===1?[m.flat,m.cyl]:k===2?[m.cyl,m.tor]:k===3?[m.tor,m.ver]:[m.ver,m.targets];for(let i=0;i<a.length;i++)m.positions[i]=a[i]+(b[i]-a[i])*t;}
 if(progress===1)m.positions.set(m.targets);
 m.normals.fill(0);const p=m.positions,f=m.faces,n=m.normals;
 for(let j=0;j<f.length;j+=3){const a=f[j]*3,b=f[j+1]*3,c=f[j+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nn=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];for(const q of [a,b,c])for(let r=0;r<3;r++)n[q+r]+=nn[r];}
 for(let i=0;i<n.length;i+=3){const len=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=len;n[i+1]/=len;n[i+2]/=len;}
 m.progress=progress;m.geometryVersion++;return m;
}
function check(key,p){const m=positions(key,p),v=m.positions;function gap(pairs){let d=0;for(const [a,b]of pairs)d=Math.max(d,Math.hypot(v[a*3]-v[b*3],v[a*3+1]-v[b*3+1],v[a*3+2]-v[b*3+2]));return d;}return{progress:p,genus:m.genus,xGap:gap(m.outer.filter(x=>x[2]===0)),yGap:gap(m.outer.filter(x=>x[2]===1)),verticalGap:gap(m.vertical),horizontalGap:gap(m.horizontal),vertices:m.verts.length,triangles:m.faces.length/3,finalMatchesLive:p===1?Array.from(m.positions).every((x,i)=>x===m.targets[i]):null};}
function create(opts){
 const $=id=>document.getElementById(id),cv=$('sewGL'),cpu=$('sewCPU'),hud=$('sewHUD'),ctx=hud.getContext('2d');
 const st={progress:0,playing:false,last:0,yaw:-.12,pitch:.42,zoom:1,active:false,drag:false,dragStart:null,key:null,edge:'auto',renderer:null,gl:null};
 const W=cv.width,H=cv.height,aspect=W/H;
 function rot(p){const c=Math.cos(st.yaw),s=Math.sin(st.yaw),cp=Math.cos(st.pitch),sp=Math.sin(st.pitch),x=c*p[0]+s*p[2],z=-s*p[0]+c*p[2];return[x,cp*p[1]-sp*z,sp*p[1]+cp*z];}
 function proj(p){const [x,y,z]=rot(p),scale=H/2/4.05*st.zoom;return[W/2+x*scale,H/2-y*scale,z];}
 function init(){if(st.renderer)return;try{
  const gl=cv.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:true});if(!gl)throw Error('WebGL unavailable');
  const vs='precision mediump float; attribute vec3 aPosition; attribute vec3 aNormal; attribute vec3 aColor; uniform float uYaw,uPitch,uScale,uAspect,uPoint; varying vec3 vNormal; varying vec3 vColor; vec3 rotate(vec3 p){float c=cos(uYaw),s=sin(uYaw),cp=cos(uPitch),sp=sin(uPitch);vec3 q=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);return vec3(q.x,cp*q.y-sp*q.z,sp*q.y+cp*q.z);} void main(){vec3 q=rotate(aPosition);gl_Position=vec4(q.x*uScale/uAspect,q.y*uScale,-q.z/20.0,1.0);gl_PointSize=uPoint;vNormal=rotate(aNormal);vColor=aColor;}';
  const fs='precision mediump float; varying vec3 vNormal; varying vec3 vColor; uniform float uUnlit,uPoint; void main(){if(uPoint>1.5 && length(gl_PointCoord-vec2(.5))>.5) discard;if(uUnlit>.5){gl_FragColor=vec4(vColor,1.0);return;}vec3 N=normalize(vNormal);if(!gl_FrontFacing)N=-N;float shade=.38+.53*max(dot(N,normalize(vec3(-.4,.55,1.0))),0.0);float shine=.12*pow(max(dot(reflect(-normalize(vec3(-.4,.55,1.0)),N),vec3(0,0,1)),0.0),24.0);gl_FragColor=vec4(mix(vColor*shade+shine,vColor,uUnlit),1.0);}';
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vs));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
  const attrs={},uniforms={};for(const n of ['aPosition','aNormal','aColor']){attrs[n]={loc:gl.getAttribLocation(prog,n),buf:gl.createBuffer()};}
  for(const n of ['uYaw','uPitch','uScale','uAspect','uUnlit','uPoint'])uniforms[n]=gl.getUniformLocation(prog,n);
  st.gl={gl,prog,attrs,uniforms,index:gl.createBuffer(),key:null,version:-1};st.renderer='webgl';
 }catch(e){st.renderer='cpu';st.reason=e.message;}}
 function buffers(pos,norm,col){const s=st.gl,gl=s.gl;for(const [name,a]of [['aPosition',pos],['aNormal',norm],['aColor',col]]){const x=s.attrs[name];gl.bindBuffer(gl.ARRAY_BUFFER,x.buf);gl.bufferData(gl.ARRAY_BUFFER,a,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(x.loc);gl.vertexAttribPointer(x.loc,3,gl.FLOAT,false,0,0);}}
 function lineSet(m){const p=m.positions,phase=Math.min(5,Math.floor(st.progress*5+1e-7));let pairs;
  if(phase<2)pairs=m.outer.filter(p=>p[2]===0);else if(phase===2)pairs=m.outer.filter(p=>p[2]===1);else{pairs=phase===3?m.vertical:m.horizontal;if(st.edge!=='auto')pairs=m.vertical.concat(m.horizontal).filter(p=>p[2]===+st.edge);}
  const vertices=[],colors=[],points=[],pointcols=[];const color=phase<2?[.20,.50,.36]:phase===2?[.75,.52,.16]:phase===3?[.23,.54,.74]:[.78,.53,.17];
  // Thin tethers connect sampled pairs of *corresponding* boundary points.
  const stride=Math.max(1,Math.floor(pairs.length/14));for(let i=0;i<pairs.length;i+=stride){const [a,b]=pairs[i];vertices.push(...p.subarray(a*3,a*3+3),...p.subarray(b*3,b*3+3));colors.push(...color,...color);points.push(...p.subarray(a*3,a*3+3),...p.subarray(b*3,b*3+3));pointcols.push(...color,...color);}
  return{v:new Float32Array(vertices),c:new Float32Array(colors),p:new Float32Array(points),pc:new Float32Array(pointcols)};
 }
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();st.renderer='cpu';st.reason='WebGL context lost';opts.invalidate();});
 function drawGL(m){const s=st.gl,gl=s.gl,u=s.uniforms;gl.viewport(0,0,W,H);gl.clearColor(.975,.965,.936,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(s.prog);gl.uniform1f(u.uYaw,st.yaw);gl.uniform1f(u.uPitch,st.pitch);gl.uniform1f(u.uScale,st.zoom/4.05);gl.uniform1f(u.uAspect,aspect);gl.uniform1f(u.uUnlit,0);gl.uniform1f(u.uPoint,1);buffers(m.positions,m.normals,m.color);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,s.index);if(s.key!==m.key){gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.faces,gl.STATIC_DRAW);s.key=m.key;}gl.drawElements(gl.TRIANGLES,m.faces.length,gl.UNSIGNED_SHORT,0);
  const lines=lineSet(m);gl.uniform1f(u.uUnlit,1);gl.disable(gl.DEPTH_TEST);buffers(lines.v,new Float32Array(lines.v.length),lines.c);gl.drawArrays(gl.LINES,0,lines.v.length/3);gl.uniform1f(u.uPoint,5);buffers(lines.p,new Float32Array(lines.p.length),lines.pc);gl.drawArrays(gl.POINTS,0,lines.p.length/3);
 }
 function drawCPU(m){const c=cpu.getContext('2d',{alpha:false});c.fillStyle='#f8f6ef';c.fillRect(0,0,W,H);const p=m.positions,pp=[];for(let i=0;i<p.length;i+=3)pp.push(proj(p.subarray(i,i+3)));const f=m.faces,tri=[];for(let i=0;i<f.length;i+=3)tri.push({a:f[i],b:f[i+1],c:f[i+2],z:pp[f[i]][2]+pp[f[i+1]][2]+pp[f[i+2]][2]});tri.sort((a,b)=>a.z-b.z);for(const t of tri){const a=pp[t.a],b=pp[t.b],d=pp[t.c],idx=t.a*3,n=rot(m.normals.subarray(idx,idx+3)),shade=.43+.45*Math.abs(n[2]),col=COLORS[m.verts[t.a][0]].map(v=>Math.round((v*.55+.43)*shade*255));c.fillStyle=`rgb(${col.join(',')})`;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(d[0],d[1]);c.closePath();c.fill();}
 const l=lineSet(m);c.strokeStyle='#b78b46';c.lineWidth=1;for(let i=0;i<l.v.length;i+=6){const a=proj(l.v.subarray(i,i+3)),b=proj(l.v.subarray(i+3,i+6));c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();}}
 function text(s,x,y,size=15,color='#263630'){ctx.fillStyle=color;ctx.font=size+'px "Noto Sans CJK SC",system-ui,sans-serif';ctx.fillText(s,x,y);}
 function overlay(m){ctx.clearRect(0,0,W,H);const ph=Math.min(5,Math.floor(st.progress*5+1e-7));ctx.fillStyle='#fffcf4ed';ctx.fillRect(14,12,W-28,72);text('Gluing theatre  '+(ph+1)+' / 6  ·  '+PHASES[ph][0],30,42,21);text('Drag to rotate / scroll to zoom    Thin colored lines join corresponding points awaiting identification; they are not ball trajectories.',30,67,13,'#69766d');
 for(let k=0;k<4;k++){const label=['++','−+','+−','−−'][k],col=COLORS[k].map(v=>Math.round(v*255));ctx.fillStyle=`rgb(${col})`;ctx.fillRect(25+k*126,H-58,12,12);text('copy '+label,45+k*126,H-47,14);}
 const ck=check(m.key,st.progress);text('g = '+m.genus+'   ·   '+(st.progress===1?'seams joined: one quotient mesh':'illustrative deformation; flat lengths are not preserved'),25,H-19,14,'#386b57');
 $('sewPhase').textContent=PHASES[ph][0];$('sewExplanation').textContent=PHASES[ph][1];$('sewProgress').value=Math.round(st.progress*1000);$('sewPercent').textContent=Math.round(st.progress*100)+'%';$('sewPlay').textContent=st.playing?'Pause gluing':'Play gluing';
 const fmt=x=>x<1e-6?'joined':x.toFixed(2)+' display units';$('sewGaps').textContent='left/right: '+fmt(ck.xGap)+'; top/bottom: '+fmt(ck.yGap)+'; vertical walls: '+fmt(ck.verticalGap)+'; horizontal walls: '+fmt(ck.horizontalGap)+'.';$('sewToFlow').disabled=st.progress<.999;
 }
 function sync(){const key=opts.getKey();if(key!==st.key){st.key=key;st.progress=0;st.playing=false;st.last=0;st.edge='auto';const s=$('sewEdge');s.innerHTML='<option value="auto">Follow the seam in the current step</option>';WTEngine.packs[key].edges.forEach((e,i)=>{const o=document.createElement('option');o.value=i;o.textContent='e'+(i+1)+' · '+(e.vertical?'vertical wall':'horizontal wall');s.appendChild(o);});}return key;}
 function draw(now=performance.now()){if(!st.active)return;const key=sync();if(st.playing){if(st.last)st.progress=Math.min(1,st.progress+(now-st.last)/1000/38*+$('sewSpeed').value);st.last=now;if(st.progress>=1){st.playing=false;st.last=0;}}else st.last=0;init();cv.hidden=st.renderer!=='webgl';cpu.hidden=st.renderer==='webgl';hud.hidden=false;const m=positions(key,st.progress);if(st.renderer==='webgl')try{drawGL(m);}catch(e){st.renderer='cpu';st.reason=e.message;cv.hidden=true;cpu.hidden=false;drawCPU(m);}else drawCPU(m);overlay(m);}
 function active(v){st.active=v;if(!v){st.playing=false;st.last=0;}cv.hidden=cpu.hidden=hud.hidden=!v;opts.invalidate();}
 function progress(p){sync();st.progress=clamp(p,0,1);st.playing=false;st.last=0;opts.invalidate();}
 $('sewPlay').addEventListener('click',()=>{sync();if(st.progress>=1)st.progress=0;st.playing=!st.playing;st.last=0;opts.invalidate();});$('sewProgress').addEventListener('input',()=>progress(+$('sewProgress').value/1000));$('sewPrevious').addEventListener('click',()=>progress(Math.max(0,(Math.ceil(st.progress*5-1e-6)-1)/5)));$('sewNext').addEventListener('click',()=>progress(Math.min(1,(Math.floor(st.progress*5+1e-6)+1)/5)));$('sewReset').addEventListener('click',()=>progress(0));$('sewHome').addEventListener('click',()=>{st.yaw=-.12;st.pitch=.42;st.zoom=1;opts.invalidate();});$('sewEdge').addEventListener('change',()=>{st.edge=$('sewEdge').value;opts.invalidate();});$('sewToFlow').addEventListener('click',()=>opts.onFlow());
 $('sewSoftware').addEventListener('click',()=>{if(st.renderer==='cpu'){st.renderer=null;st.gl=null;init();}else{st.renderer='cpu';st.reason='manual fallback';}opts.invalidate();});
 $('sewRotateL').addEventListener('click',()=>{st.yaw-=.20;opts.invalidate();});$('sewRotateR').addEventListener('click',()=>{st.yaw+=.20;opts.invalidate();});$('sewTilt').addEventListener('click',()=>{st.pitch=st.pitch>.9?.42:1.25;opts.invalidate();});
 for(const el of [cv,cpu]){el.addEventListener('pointerdown',e=>{st.drag=true;st.dragStart=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId);});el.addEventListener('pointermove',e=>{if(!st.drag)return;st.yaw+=(e.clientX-st.dragStart[0])*.007;st.pitch=clamp(st.pitch+(e.clientY-st.dragStart[1])*.007,-1.5,1.5);st.dragStart=[e.clientX,e.clientY];opts.invalidate();});for(const type of ['pointerup','pointercancel'])el.addEventListener(type,()=>st.drag=false);el.addEventListener('wheel',e=>{e.preventDefault();st.zoom=clamp(st.zoom*Math.exp(-e.deltaY*.001),.5,2.8);opts.invalidate();},{passive:false});}
 return{draw,active,setProgress:progress,sync,pause:()=>{st.playing=false;st.last=0;},isAnimating:()=>st.active&&st.playing,inspect:()=>({...check(sync(),st.progress),active:st.active,playing:st.playing,renderer:st.renderer,reason:st.reason||'',phase:PHASES[Math.min(5,Math.floor(st.progress*5+1e-7))][0]})};
}
const api={create,model,positions,check};if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.WTSewing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
