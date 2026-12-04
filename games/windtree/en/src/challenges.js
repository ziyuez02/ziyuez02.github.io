/* Windtree by ziyue · 0.11.0. Portable challenges; no server, no hidden solution
   in a public card. Numerical feasibility is checked by the unchanged 0.10
   engine; this module never claims an exact mathematical certificate. */
(function(global){'use strict';
const node=typeof module!=='undefined'&&module.exports;
const E=node?require('./engine.js'):global.WTEngine,P=node?require('./play.js'):global.WTPlay;
const ENGINE='0.10.0',FORMAT='windtree-challenge-1';
function finite(v,lo,hi,label){if(typeof v!=='number'||!Number.isFinite(v)||v<lo||v>hi)throw Error(label+' is out of range');return v;}
function integer(v,lo,hi,label){finite(v,lo,hi,label);if(!Number.isInteger(v))throw Error(label+' must be an integer');return v;}
function text(s,n,label,empty=false){if(typeof s!=='string'||s.length>n||(!empty&&!s.trim()))throw Error(label+' is invalid');return s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();}
function grid(v){return Math.abs(v*20-Math.round(v*20))<1e-7;}
// An identifier for grouping, NOT a signature or an anti-cheat guarantee.
function hash(s){let h=2166136261;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return(h>>>0).toString(16).padStart(8,'0');}
function normalize(raw){
 if(!raw||raw.format!==FORMAT||raw.engineVersion!==ENGINE)throw Error('Challenge-card format or engine version mismatch');
 if(!Object.hasOwn(E.packs,raw.shape))throw Error('Unknown obstacle');
 if(!['song','target'].includes(raw.kind))throw Error('Unknown challenge type');
 if(!Array.isArray(raw.window)||raw.window.length!==2)throw Error('Missing angle range');
 const window=raw.window.map(v=>finite(v,0,359.95,'Angle'));if(window[0]>=window[1]||!window.every(grid))throw Error('Angle range must increase and lie on the 0.05° grid');
 const c={format:FORMAT,engineVersion:ENGINE,title:text(raw.title,60,'Title'),author:text(raw.author||'A friend',40,'Author'),note:text(raw.note||'',220,'Message',true),shape:raw.shape,kind:raw.kind,window,timeLimit:finite(raw.timeLimit,2,120,'Time limit')};
 if(c.kind==='song'){if(typeof raw.word!=='string'||!/^[HV]{3,24}$/.test(raw.word))throw Error('Melody must contain 3–24 H/V symbols');c.word=raw.word;c.hidden=!!raw.hidden;}
 else{const g=raw.goal;if(!g)throw Error('Lantern goal missing');c.goal={x:finite(g.x,-250,250,'Target x'),y:finite(g.y,-250,250,'Target y'),radius:finite(g.radius,.08,.8,'Target radius'),minImpacts:integer(g.minImpacts,1,100,'Minimum impact count')};if(E.inside(g.x,g.y,E.packs[c.shape]))throw Error('Lantern center lies inside an obstacle');}
 const id='WT-'+hash(JSON.stringify(c));if(raw.id&&raw.id!==id)throw Error('Challenge contents changed; identifier mismatch');c.id=id;return c;
}
function options(c){return c.kind==='song'?{targetWord:c.word}:{target:c.goal};}
function evaluate(raw,angle){const c=normalize(raw);finite(angle,c.window[0],c.window[1],'Solution angle');if(!grid(angle))throw Error('Solution must lie on the 0.05° control grid');
 const p=E.make(angle);while(!p.stop&&p.t<c.timeLimit-1e-9)E.advance(p,Math.min(.125,c.timeLimit-p.t),E.packs[c.shape],options(c));
 const ok=p.stop===(c.kind==='song'?'word-match':'target');return{ok,particle:p,time:p.t,collisions:p.n,stop:p.stop||'timeout',word:p.word.join('')};}
function make(raw,witness){const c=normalize({...raw,format:FORMAT,engineVersion:ENGINE,id:undefined}),v=evaluate(c,witness);if(!v.ok)throw Error('The source orbit does not complete these conditions. Increase the time/angle range or shorten the goal, then retry.');return{card:c,verification:{angle:witness,time:v.time,collisions:v.collisions,kind:'numerical-witness'}};}
function receipt(card,angle,player,hints=0){const c=normalize(card),r=evaluate(c,angle);if(!r.ok)throw Error('This challenge is not complete, so it cannot be exported as a successful solution');return{format:'windtree-solution-1',engineVersion:ENGINE,card:c,angle,player:text(player||'A friend',40,'Solver'),hintsReported:integer(hints,0,100,'Hint count'),time:r.time,collisions:r.collisions};}
function verifyReceipt(r){if(!r||r.format!=='windtree-solution-1'||r.engineVersion!==ENGINE)throw Error('Solution format mismatch');const c=normalize(r.card),player=text(r.player,40,'Solver'),hints=integer(r.hintsReported||0,0,100,'Hint count'),result=evaluate(c,r.angle);if(!result.ok)throw Error('Recomputation failed: this direction does not complete the attached challenge');return{card:c,player,hintsReported:hints,angle:r.angle,time:result.time,collisions:result.collisions,particle:result.particle,claimedMetricsMatch:Math.abs(result.time-r.time)<1e-6&&result.collisions===r.collisions};}
function prefix(actual,word){let i=0;while(i<word.length&&actual[i]===word[i])i++;return i;}
function nearest(p,g){let best=Math.hypot(E.start[0]-g.x,E.start[1]-g.y);for(const s of p.segments){const dx=s.x1-s.x0,dy=s.y1-s.y0,d=dx*dx+dy*dy,u=d?Math.max(0,Math.min(1,((g.x-s.x0)*dx+(g.y-s.y0)*dy)/d)):0;best=Math.min(best,Math.hypot(s.x0+u*dx-g.x,s.y0+u*dy-g.y));}return Math.max(0,best-g.radius);}
function encode(c){const s=JSON.stringify(normalize(c));if(node)return Buffer.from(s).toString('base64url');let bin='';for(const b of new TextEncoder().encode(s))bin+=String.fromCharCode(b);return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function decode(s){if(typeof s!=='string'||s.length>16000||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Challenge code is invalid or too long');let json;if(node)json=Buffer.from(s,'base64url').toString('utf8');else{const bin=atob(s.replace(/-/g,'+').replace(/_/g,'/'));json=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(bin,c=>c.charCodeAt(0)));}return normalize(JSON.parse(json));}
const api={ENGINE,FORMAT,normalize,make,evaluate,options,receipt,verifyReceipt,prefix,nearest,hash,encode,decode};if(node)module.exports=api;else global.WTChallenges=api;
})(typeof globalThis!=='undefined'?globalThis:this);
