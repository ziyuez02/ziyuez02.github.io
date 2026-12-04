/* Mathematical and audio-state regression. No audio recordings are included. */
const fs=require('fs'),path=require('path'),assert=require('assert'),s=__dirname;
global.WTEngine=require('./engine.js');global.WT_FLOW_DATA=JSON.parse(fs.readFileSync(path.join(s,'flow_meshes.json')));global.WT_SEW_DATA=JSON.parse(fs.readFileSync(path.join(s,'sewing_data.json')));global.WTFlow=require('./surface.js');const sew=require('./sewing.js'),music=require('./music.js');
let count=0;function ok(v,msg){assert(v,msg);count++;}
const report={version:'0.9.0',seams:[],sound:[],limitations:['display deformation is not metric-preserving or guaranteed injective','real recordings not bundled']};
for(const [key,g] of [['rectangle',5],['lshape',6],['cross',9]]){
 for(let j=0;j<=100;j++){const p=j/100,a=sew.check(key,p);ok(a.genus===g,'genus');const m=sew.positions(key,p);ok(Array.from(m.positions).every(Number.isFinite),'finite');
  if(p>=.4)ok(a.xGap<1e-6,'x remains sewn');if(p>=.6)ok(a.yGap<1e-6,'y remains sewn');if(p>=.8)ok(a.verticalGap<1e-6,'V remains sewn');if(p===1){ok(a.horizontalGap<1e-6,'H closes');ok(a.finalMatchesLive,'same vertices as live surface');}
 }
 for(const p of [.2,.4,.6,.8,1])report.seams.push({key,...sew.check(key,p)});
 // No jump of source coordinates at phase boundaries.
 for(const p of [.2,.4,.6,.8]){const a=Array.from(sew.positions(key,p-1e-6).positions),b=sew.positions(key,p+1e-6).positions;ok(Math.max(...a.map((v,i)=>Math.abs(v-b[i])))<3e-5,'continuous phase boundary');}
}
for(const [word,target]of [['VVV','vertical'],['HHHH','horizontal'],['VHVH','alternate'],['HVHVHV','alternate'],['VHVHVV','plain'],['VVVH','plain']]){let x=null;for(let i=0;i<word.length;i++)x=music.nextPattern(x,{index:i+1,t:i/2,symbol:word[i]});ok(x.pattern===target,word);report.sound.push({word,...x});}
let x=null;for(let i=0;i<5;i++)x=music.nextPattern(x,{index:i+1,t:i,symbol:'V'});const y=music.nextPattern(x,{index:1,t:0,symbol:'H'});ok(y.repeat===1&&y.pattern==='plain','reset event index');
report.assertions=count;fs.mkdirSync(path.join(s,'../verification'),{recursive:true});fs.writeFileSync(path.join(s,'../verification/v090-unit.json'),JSON.stringify(report,null,2));console.log('PASS',count,'assertions');
