/* Windtree by ziyue · 0.8.0
   A construction explorer, not a surrogate flow.
   All corner counts and pairings are derived from the active obstacle polygon.
   No dynamics or mesh is advanced/mutated by the diagrams below. */
(function(global){
'use strict';
const signs=[[1,1],[-1,1],[1,-1],[-1,-1]], palette=['#386b57','#467e9c','#b18b45','#916184'];
function analyze(poly){
 if(!Array.isArray(poly)||poly.length<4)throw new Error('A simple orthogonal polygon is required');
 const n=poly.length,area2=poly.reduce((a,v,i)=>{const w=poly[(i+1)%n];return a+v[0]*w[1]-v[1]*w[0];},0);
 if(Math.abs(area2)<1e-12)throw new Error('Obstacle area is zero');
 const orientation=Math.sign(area2);
 const corners=poly.map((v,i)=>{
  const p=poly[(i+n-1)%n],q=poly[(i+1)%n],u=[v[0]-p[0],v[1]-p[1]],w=[q[0]-v[0],q[1]-v[1]];
  if(Math.abs(u[0]*u[1])>1e-12||Math.abs(w[0]*w[1])>1e-12)throw new Error('Only axis-aligned edges are supported');
  const turn=orientation*(u[0]*w[1]-u[1]*w[0]);if(Math.abs(turn)<1e-12)throw new Error('Merge collinear edges first');
  const convex=turn>0;return{index:i,p:v,convex,alphaPi:convex?.5:1.5,betaPi:convex?1.5:.5,conePi:convex?6:2,order:convex?2:0};
 });
 const c=corners.filter(v=>v.convex).length,r=n-c;
 if(c-r!==4)throw new Error('A simple orthogonal obstacle must satisfy c − r = 4');
 const edges=poly.map((v,i)=>({index:i,a:v,b:poly[(i+1)%n],vertical:Math.abs(poly[(i+1)%n][0]-v[0])<1e-12}));
 return{n,c,r,genus:c+1,chi:-4-n,area:Math.abs(area2)/2,corners,edges};
}
function mate(sheet,vertical){return sheet^(vertical?1:2);}
function vertexClass(index){return signs.map((s,i)=>({sheet:i,vertex:index}));}
function create(options){
 const {canvas:cv,context:ctx,getPack,getParticle,getStart,invalidate,onShape,onJump,onFlow}=options;
 const $=id=>document.getElementById(id),W=cv.width,H=cv.height;
 const ui={step:0,corner:0,edge:0,progress:0,auto:false,autoStart:0,mergeStart:0,hover:null,shape:null};
 let hitRegions=[];
 const titles=['Choose a corner: the ball moves outside the obstacle','Make four copies: reflect coordinates, retain labels','Change chart across an edge: reflection becomes translation','Merge four sectors: compute the cone angle','Count zeros: derive genus from the obstacle','The same orbit: connect the formulas back to the game'];
 const descriptions=[
  'Red points are convex obstacle corners; blue points are reflex corners. Select one and inspect the accessible exterior angle β. Opposite edges of the large square are periodic seams, not reflecting walls.',
  'The four labels encode the signs of horizontal and vertical reflections. Notice that the L-shape is genuinely mirrored between copies; only corners with the same index are merged.',
  'Choose an obstacle edge. A vertical edge flips only σx; a horizontal edge flips only σy. Entire equally indexed edges in paired copies are glued point by point. Dashed lines show identifications, not the ball’s path.',
  'Select “Merge four corner sectors” or scrub the progress control. The angle ledger adds four copies of β; each row represents 2π, so 6π is not falsely drawn as an ordinary circle.',
  'Each convex corner produces a zero of order two; each reflex corner glues to a regular point. For this game’s one-obstacle, four-copy model, g = c + 1. Guess first, then check.',
  'Select “Run the true orbit” and compare readings in physical, mirrored-atlas and unfolded coordinates. Switching views does not replace this orbit.'
 ];
 function data(){return analyze(getPack().polygon);}
 function txt(s,x,y,size=17,color='#263630',align='left'){ctx.font=size+'px -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans CJK SC",sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(s,x,y);ctx.textAlign='left';}
 function rect(x,y,w,h,fill='#fffdf7',stroke='#d8ddd0',radius=14){ctx.beginPath();ctx.roundRect(x,y,w,h,radius);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
 function dot(x,y,c,r=6){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
 function arrow(a,b,c='#386b57',width=2){ctx.strokeStyle=c;ctx.fillStyle=c;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();const t=Math.atan2(b[1]-a[1],b[0]-a[0]);ctx.beginPath();ctx.moveTo(...b);ctx.lineTo(b[0]-9*Math.cos(t-.45),b[1]-9*Math.sin(t-.45));ctx.lineTo(b[0]-9*Math.cos(t+.45),b[1]-9*Math.sin(t+.45));ctx.closePath();ctx.fill();}
 function sync(){
  const pack=getPack(),d=data();if(ui.shape!==pack.en){ui.shape=pack.en;ui.corner=0;ui.edge=0;ui.progress=0;$('buildQuizResult').textContent='';}
  ui.corner=Math.min(ui.corner,d.n-1);ui.edge=Math.min(ui.edge,d.n-1);
  $('buildTitle').textContent=titles[ui.step];$('buildDescription').textContent=descriptions[ui.step];
  $('buildStepNotation').textContent=["This step: vᵢ is corner i; α is the angle inside the obstacle, while β = 2π − α is the exterior angle available to the ball. π = 180°.", "This step: Dσ is a labeled mirror chart. Each of σx and σy is +1 or −1, recording whether the horizontal and vertical coordinates are reflected. Four copies do not mean genus four.", "This step: eᵢ is obstacle edge i. Qσ is the punctured torus obtained after periodically identifying the outer edges of Dσ. Paired arrows mean that corresponding boundary points become the same point.", "This step: β is the free angle in one copy; after merging, the angle is 4β. A total angle 2π gives a regular point and 6π a zero of order two. A zero is a singularity of the translation coordinate, not a disappearing particle.", "This step: c, r and n are the numbers of convex corners, reflex corners and edges; g is the number of handles; χ = 2 − 2g is the Euler characteristic. H(2, …, 2) records the orders of all zeros.", "This step: p(t) is physical position, m∈ℤ² the cell index, q=p−m the within-cell position, θ the launch direction and t simulation time. U is position continuously unfolded along this run; Sₜ is the diagonal sign matrix and bₜ the accumulated translation."][ui.step];
  $('buildPosition').textContent=(ui.step+1)+' / 6';$('buildPrev').disabled=ui.step===0;$('buildNext').disabled=ui.step===5;
  $('buildAuto').textContent=ui.auto?'Pause guide':'Auto-play';
  document.querySelectorAll('[data-build-step]').forEach(b=>b.classList.toggle('active',+b.dataset.buildStep===ui.step));
  for(const id of ['buildCornerWrap','buildMergeWrap','buildEdgeWrap','buildQuizWrap','buildFlowWrap'])$(id).hidden=true;
  $('buildCornerWrap').hidden=![0,1,3].includes(ui.step);$('buildEdgeWrap').hidden=ui.step!==2;
  $('buildMergeWrap').hidden=ui.step!==3;$('buildQuizWrap').hidden=ui.step!==4;$('buildFlowWrap').hidden=ui.step!==5;
  const sel=$('buildCorner');sel.innerHTML='';d.corners.forEach(c=>{const o=document.createElement('option');o.value=c.index;o.textContent='v'+(c.index+1)+' · '+(c.convex?'convex corner 90°':'reflex corner 270°');sel.appendChild(o);});sel.value=ui.corner;
  const es=$('buildEdge');es.innerHTML='';d.edges.forEach(e=>{const o=document.createElement('option');o.value=e.index;o.textContent='e'+(e.index+1)+' · '+(e.vertical?'vertical edge: flip σx':'horizontal edge: flip σy');es.appendChild(o);});es.value=ui.edge;
  const c=d.corners[ui.corner];$('buildCornerReadout').textContent='α = '+(c.convex?'π/2':'3π/2')+'; β = '+(c.convex?'3π/2':'π/2');
  $('buildFacts').textContent='n = '+d.n+' edges · c = '+d.c+' convex · r = '+d.r+' reflex';
  $('buildProgress').value=Math.round(ui.progress*100);$('buildProgressText').textContent=Math.round(ui.progress*100)+'%';
 }
 function setStep(s){ui.step=Math.max(0,Math.min(5,s));ui.auto=false;ui.mergeStart=0;sync();invalidate();}
 function setCorner(i){ui.corner=Number(i);ui.progress=0;ui.mergeStart=0;sync();invalidate();}
 function background(){ctx.fillStyle='#f8f6ee';ctx.fillRect(0,0,W,H);ctx.lineCap='round';ctx.lineJoin='round';hitRegions=[];txt(String(ui.step+1).padStart(2,'0')+'  /  '+titles[ui.step],36,45,22);txt('WINDTREE · CONSTRUCTION ATLAS',W-36,43,11,'#708174','right');}
 function cell(cx,cy,size,sheet=0,allCorners=true,selectedEdge=-1){
  const [sx,sy]=signs[sheet],d=data(),poly=getPack().polygon,to=p=>[cx+sx*p[0]*size,cy-sy*p[1]*size];
  rect(cx-size/2,cy-size/2,size,size,'#fffdf7','#cbd4c5',0);
  ctx.strokeStyle='#dfe4d8';ctx.lineWidth=.6;for(let t=-.4;t<.5;t+=.1){ctx.beginPath();ctx.moveTo(cx+t*size,cy-size/2);ctx.lineTo(cx+t*size,cy+size/2);ctx.moveTo(cx-size/2,cy+t*size);ctx.lineTo(cx+size/2,cy+t*size);ctx.stroke();}
  ctx.beginPath();poly.forEach((p,i)=>{const z=to(p);i?ctx.lineTo(...z):ctx.moveTo(...z);});ctx.closePath();ctx.fillStyle='#e1e6db';ctx.fill();ctx.strokeStyle='#607265';ctx.lineWidth=2;ctx.stroke();
  if(selectedEdge>=0){const e=d.edges[selectedEdge];ctx.strokeStyle=e.vertical?'#467e9c':'#b18b45';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(...to(e.a));ctx.lineTo(...to(e.b));ctx.stroke();const m=to([(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2]);txt('e'+(e.index+1),m[0]+10,m[1]-9,15,e.vertical?'#467e9c':'#b18b45');}
  if(allCorners)d.corners.forEach(c=>{const p=to(c.p),col=c.convex?'#bb5946':'#467e9c';dot(...p,col,c.index===ui.corner?8:5);if(c.index===ui.corner){ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(...p,13,0,Math.PI*2);ctx.stroke();}txt('v'+(c.index+1),p[0]+9,p[1]-9,size>300?15:12,col);hitRegions.push({x:p[0],y:p[1],r:19,type:'corner',index:c.index});});
  return {to,size,cx,cy,sx,sy};
 }
 function exteriorSector(cx,cy,R,c){
  const beta=c.betaPi*Math.PI,start=-Math.PI/2;
  ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,R,start,start+beta);ctx.closePath();ctx.fillStyle=c.convex?'#f1d6c8':'#dbe9ef';ctx.fill();ctx.strokeStyle=c.convex?'#bb5946':'#467e9c';ctx.lineWidth=2;ctx.stroke();dot(cx,cy,'#263630',4);
 }
 function first(){
  const d=data(),c=d.corners[ui.corner],C=cell(299,350,437,0,true);
  const l=80.5,r=517.5,t=131.5,b=568.5;
  arrow([l-19,355],[l-19,305]);arrow([r+19,355],[r+19,305]);txt('opposite x edges',299,b+34,14,'#386b57','center');
  arrow([270,t-19],[325,t-19],'#b18b45');arrow([270,b+19],[325,b+19],'#b18b45');
  txt('periodic boundary ≠ reflecting wall',299,627,17,'#386b57','center');
  rect(594,117,465,501);txt('selected v'+(ui.corner+1),622,154,18);exteriorSector(740,306,111,c);
  txt('obstacle interior angle  α = '+(c.convex?'π/2':'3π/2'),621,477,23);
  txt('accessible angle for the ball  β = 2π − α',621,519,21);txt('β = '+(c.convex?'3π/2 = 270°':'π/2 = 90°'),621,566,27,c.convex?'#bb5946':'#467e9c');
  txt('The colored sector is free space; the blank sector is the obstacle’s interior angle.',622,189,13,'#708174');
 }
 function sheets(pair=false,now=0){
  const d=data(),e=d.edges[ui.edge],pos=[[206,229],[609,229],[206,502],[609,502]],size=209;
  const cells=pos.map((p,i)=>cell(...p,size,i,!pair,pair?ui.edge:-1));
  for(let i=0;i<4;i++){const s=signs[i],name=(s[0]>0?'+':'−')+(s[1]>0?'+':'−');txt('Q'+name,pos[i][0]-size/2,pos[i][1]-size/2-14,18,palette[i]);
   if(!pair){const th=getParticle().theta,v=[Math.cos(th),-Math.sin(th)],a=[pos[i][0]+56,pos[i][1]-78];arrow(a,[a[0]+v[0]*36,a[1]+v[1]*36],palette[i]);}
  }
  if(pair){
   for(let i=0;i<4;i++){const j=mate(i,e.vertical);if(j<i)continue;const m=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],a=cells[i].to(m),b=cells[j].to(m);ctx.save();ctx.setLineDash([6,7]);ctx.strokeStyle=e.vertical?'#467e9c':'#b18b45';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(...a);ctx.bezierCurveTo(a[0]+60,a[1]-60,b[0]-60,b[1]-60,...b);ctx.stroke();ctx.restore();
    const t=(now/2200)%1,mt=1-t,x=mt**3*a[0]+3*mt*mt*t*(a[0]+60)+3*mt*t*t*(b[0]-60)+t**3*b[0],y=mt**3*a[1]+3*mt*mt*t*(a[1]-60)+3*mt*t*t*(b[1]-60)+t**3*b[1];dot(x,y,'#bb5946',5);
   }
  }
  rect(766,102,297,527);txt(pair?'Edge-identification rule':'Why four copies?',788,141,20);
  if(pair){txt('e'+(ui.edge+1)+': '+(e.vertical?'vertical edge':'horizontal edge'),788,185,19,e.vertical?'#467e9c':'#b18b45');
   const s=e.vertical?'(σx, σy) → (−σx, σy)':'(σx, σy) → (σx, −σy)';txt(s,788,229,17);
   txt('Physical coordinates refer to the same boundary point.',788,278,15);txt('Translation coordinates differ by a constant:',788,309,15);
   txt(e.vertical?'z′ = z − 2σx c':'z′ = z − 2iσy d',788,354,23);
   txt(e.vertical?'Here the vertical edge has x = c.':'Here the horizontal edge has y = d.',788,386,15,'#708174');
   txt('Equally indexed e'+(ui.edge+1)+' edges are paired point by point.',788,451,16);txt('Opposite sides of the large square:',788,505,15);txt('remain identified within each copy.',788,533,15);
   txt('Dashed lines indicate identifications, not motion.',788,591,12,'#708174');
  }else{
   ['σx = +1 or −1','σy = +1 or −1','2 × 2 = 4 copies'].forEach((t,i)=>txt(t,788,190+44*i,22));
   txt('zσ = σx x + iσy y',788,370,21);txt('Arrows in every chart point along θ.',788,410,14,'#708174');
   txt('Selected copies of the same physical corner:',788,470,15);txt('v'+(ui.corner+1)+' in the four mirror charts.',788,502,15);
   txt('The L-shape makes the mirror differences easiest to see.',788,578,12,'#708174');
  }
  txt('Color and index preserve identity; gaps between charts are not part of the surface.',43,663,16,'#708174');
 }
 function merge(){
  const c=data().corners[ui.corner],p=ui.progress,quarter=c.convex?3:1,total=4*quarter;
  txt('Four free sectors at physical corner v'+(ui.corner+1),48,103,17);
  const ps=[[139,218],[343,218],[547,218],[751,218]];
  ps.forEach((v,i)=>{exteriorSector(v[0],v[1],65,c);txt(['++','−+','+−','−−'][i],v[0],v[1]+99,16,palette[i],'center');const dest=[972,233],u=p*p*(3-2*p),xx=v[0]*(1-u)+dest[0]*u,yy=v[1]*(1-u)+dest[1]*u;dot(xx,yy,palette[i],7);});
  if(p>.9){dot(972,233,c.convex?'#bb5946':'#386b57',10);txt('q'+(ui.corner+1),972,279,21,'#263630','center');}
  txt('glue to one point',971,166,15,'#708174','center');
  txt('Angle ledger: each cell is π/2; each row is 2π.',48,363,18);
  for(let k=0;k<total;k++){const row=Math.floor(k/4),col=k%4,sheet=Math.floor(k/quarter),x=60+col*91,y=389+row*59,fill=Math.min(1,Math.max(0,p*total-k));rect(x,y,80,41,'#f1f0e8','#d7d9cf',4);if(fill>0){ctx.fillStyle=palette[sheet];ctx.globalAlpha=.75;ctx.fillRect(x+1,y+1,78*fill,39);ctx.globalAlpha=1;}txt('π/2',x+40,y+27,16,fill>.6?'#fff':'#708174','center');if(col===3)txt((row+1)*2+'π',x+99,y+27,17,'#708174');}
  rect(581,382,463,223);txt('total angle = 4β = '+c.conePi+'π',607,429,28,c.convex?'#bb5946':'#386b57');
  txt(c.convex?'6π = 2π(2 + 1)':'2π = 2π(0 + 1)',607,472,24);
  txt(c.convex?'Zeros of order two: ω = 3w² dw':'regular point: ω = dw',607,514,23);
  txt(c.convex?'Local flattening coordinate: z = w³.':'The original corner remains marked; physical reflection is undefined there.',607,559,c.convex?18:14,'#708174');
  txt('Each sector is rotated for comparison. The ledger records intrinsic angle, not an isometric 3D model.',47,652,15,'#708174');
 }
 function result(){
  const d=data();
  ['rectangle','lshape','cross'].forEach((key,i)=>{const pk=WTEngine.packs[key],dd=analyze(pk.polygon),x=40+i*351;rect(x,105,318,268,pk.en===getPack().en?'#edf2e7':'#fffdf7',pk.en===getPack().en?'#386b57':'#d8ddd0');txt(pk.name+' · g = '+dd.genus,x+20,145,23);ctx.beginPath();pk.polygon.forEach((v,k)=>{const p=[x+157+v[0]*190,230-v[1]*190];k?ctx.lineTo(...p):ctx.moveTo(...p);});ctx.closePath();ctx.fillStyle='#e1e6db';ctx.fill();ctx.strokeStyle='#708174';ctx.lineWidth=2;ctx.stroke();dd.corners.forEach(c=>dot(x+157+c.p[0]*190,230-c.p[1]*190,c.convex?'#bb5946':'#467e9c',5));txt('c = '+dd.c+'   r = '+dd.r+'   n = '+dd.n,x+20,324,18);txt('Select this card to change the obstacle within the same game.',x+20,353,11,'#708174');hitRegions.push({x:x+159,y:239,w:318,h:268,type:'pack',key});});
  txt('Current: '+getPack().name,49,421,20);
  txt('Each convex corner contributes 2:    Σ ord(ω) = 2c = '+(2*d.c),49,466,24);
  txt('Euler check:    χ = −4 − n = '+d.chi,49,509,24);
  txt('g = (2 − χ) / 2 = c + 1 = '+d.genus,49,565,33,'#386b57');
  txt('H('+Array(d.c).fill('2').join(', ')+')',49,613,26,'#386b57');
  txt('Four is the number of reflection states, not the genus. This formula is limited to the one-obstacle model described here.',49,667,15,'#708174');
 }
 function live(){
  const p=getParticle(),d=data(),n=[Math.floor(p.x+.5),Math.floor(p.y+.5)],local=[p.x-n[0],p.y-n[1]],idx=(p.sx<0?1:0)+(p.sy<0?2:0),q=[p.sx*local[0],p.sy*local[1]],start=getStart(),ux=p.sx*p.x+p.ox,uy=p.sy*p.y+p.oy;
  txt('Position in the physical cell',50,102,18);const a=cell(229,313,330,0,false);let point=a.to(local);dot(...point,'#bb5946',7);arrow(point,[point[0]+p.vx*40,point[1]-p.vy*40],'#bb5946');
  txt('Direction components change sign at impacts.',50,521,16,'#708174');
  txt('Current copy Q'+(p.sx>0?'+':'−')+(p.sy>0?'+':'−'),486,102,18);const b=cell(665,313,330,idx,false);point=b.to(local);dot(...point,'#bb5946',7);arrow(point,[point[0]+p.v0x*40,point[1]-p.v0y*40],'#bb5946');txt('In the atlas: dzσ / dt = exp(iθ)',486,521,20,'#386b57');
  rect(864,136,202,386);txt('g = '+d.genus,885,176,27,'#386b57');txt('t = '+p.t.toFixed(2),885,223,17);txt('copy '+(p.sx>0?'+':'−')+(p.sy>0?'+':'−'),885,265,17);txt('cell ('+n.join(', ')+')',885,307,17);txt('impacts '+p.n,885,351,17);txt('U = Sₜ p + bₜ',885,411,17);txt('('+ux.toFixed(2)+', '+uy.toFixed(2)+')',885,446,15);
  txt('p = m + q  ·  cell index m ∈ ℤ²  ·  local coordinates zσ = σx qx + iσy qy',48,583,21);
  txt('Unfolding invariant: U(t) = p(0) + t (cos θ, sin θ)',48,627,21,'#386b57');
  txt('The point comes from the physical engine. Its screen position may jump when charts change; the orbit on the glued surface does not.',48,672,15,'#708174');
 }
 function draw(now=performance.now()){
  if(ui.shape!==getPack().en)sync();
  if(ui.auto){const elapsed=(now-ui.autoStart)/5200,s=Math.min(5,Math.floor(elapsed));if(ui.step!==s){ui.step=s;sync();}if(s===3)ui.progress=elapsed-3;if(elapsed>=6){ui.auto=false;sync();}}
  if(ui.mergeStart){ui.progress=Math.min(1,(now-ui.mergeStart)/2400);if(ui.progress>=1)ui.mergeStart=0;}
  $('buildProgress').value=Math.round(ui.progress*100);$('buildProgressText').textContent=Math.round(ui.progress*100)+'%';
  background();[first,()=>sheets(false,now),()=>sheets(true,now),merge,result,live][ui.step]();
 }
 for(const b of document.querySelectorAll('[data-build-step]'))b.addEventListener('click',()=>setStep(+b.dataset.buildStep));
 $('buildPrev').addEventListener('click',()=>setStep(ui.step-1));$('buildNext').addEventListener('click',()=>setStep(ui.step+1));
 $('buildAuto').addEventListener('click',()=>{ui.auto=!ui.auto;if(ui.auto){ui.autoStart=performance.now();ui.step=0;}sync();invalidate();});
 $('buildCorner').addEventListener('change',()=>setCorner($('buildCorner').value));$('buildEdge').addEventListener('change',()=>{ui.edge=+$('buildEdge').value;sync();invalidate();});
 $('buildMerge').addEventListener('click',()=>{ui.auto=false;ui.mergeStart=performance.now();ui.progress=0;sync();invalidate();});
 $('buildProgress').addEventListener('input',()=>{ui.auto=false;ui.mergeStart=0;ui.progress=+$('buildProgress').value/100;invalidate();});
 $('buildCheck').addEventListener('click',()=>{const g=Number($('buildGuess').value),d=data();$('buildQuizResult').textContent=Number.isFinite(g)&&g===d.genus?'Correct: '+d.c+' zeros of order two, g = '+d.genus+'.':'Count the convex corners c again. The formula is g = c + 1; reflex corners produce no zeros.';});
 $('buildToAtlas').addEventListener('click',()=>onJump('atlas'));$('buildTo3D').addEventListener('click',()=>onJump('flow'));$('buildToUnfold').addEventListener('click',()=>onJump('unfold'));$('buildFlow').addEventListener('click',()=>onFlow());
 cv.addEventListener('click',ev=>{if(!options.isActive())return;const r=cv.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width*W,y=(ev.clientY-r.top)/r.height*H;
  for(const h of hitRegions){if(h.type==='corner'&&Math.hypot(h.x-x,h.y-y)<=h.r){setCorner(h.index);return;}if(h.type==='pack'&&Math.abs(h.x-x)<h.w/2&&Math.abs(h.y-y)<h.h/2){onShape(h.key);sync();invalidate();return;}}
 });
 sync();return{draw,sync,setStep,setCorner,isAnimating:()=>ui.auto||!!ui.mergeStart||ui.step===2,stop:()=>{ui.auto=false;ui.mergeStart=0;sync();},inspect:()=>({step:ui.step,corner:ui.corner,edge:ui.edge,progress:ui.progress,data:data(),shape:ui.shape})};
}
const api={analyze,mate,vertexClass,signs,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.WTConstruction=api;
})(typeof globalThis!=='undefined'?globalThis:this);
