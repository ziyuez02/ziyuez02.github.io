/* Reproducible puzzle curation. Every goal comes from a valid engine run.
   Answers below are test witnesses, not a claim of uniqueness. */
const fs=require('fs'),path=require('path'),E=require('./engine.js'),P=require('./play.js');
const goals={};
for(const [key,theta,t]of [['rectangle',31,6.15],['lshape',34,7.2],['cross',28.5,8.4]]){
 let q=P.target(key,theta,t,.36,4),w=P.simulate(key,theta,{target:q},60);if(w.stop!=='target')throw Error('unreachable target');
 const wins=[];for(let k=Math.round((theta-3)*20);k<=Math.round((theta+3)*20);k++){const a=k/20,r=P.simulate(key,a,{target:q},40);if(r.stop==='target')wins.push({angle:a,time:r.t,n:r.n});}
 goals[key]={...q,name:{rectangle:'四次转弯后的灯笼',lshape:'L 形的回廊',cross:'十字岔路'}[key],witnessTime:w.t,verifiedAngleCount:wins.length,window:[theta-3,theta+3]};
 console.log('target',key,q,wins.length);
}
const defs=[['first-song','rectangle',31,4,26,36,'两次横撞，两次竖撞'],['turn-song','rectangle',53.8,6,48,59,'听出一次转折'],['cross-song','cross',31,6,26,36,'十字间的应答'],['l-song','lshape',34,7,29,39,'L 形的七声'],['hidden-song','rectangle',24.5,6,20,30,'只凭耳朵找路']];
const songs=[];
for(const [id,key,theta,n,lo,hi,name]of defs){const w=P.simulate(key,theta,{maxCollisions:n},40);if(w.stop!=='budget')throw Error(id+' no witness');const word=w.word.join('');const valid=[];for(let k=lo*20;k<=hi*20;k++){const a=k/20,q=P.simulate(key,a,{targetWord:word},40);if(q.stop==='word-match')valid.push(a);}if(valid.length<3)throw Error('too narrow '+id);
 songs.push({id,shape:key,witness:theta,name,word,timeLimit:40,window:[lo,hi],start:Math.round((theta-2.3)*20)/20,hidden:id==='hidden-song',witnessTime:w.t,verifiedAngleCount:valid.length});console.log(id,word,valid.length,valid.slice(0,5));}
fs.writeFileSync(path.join(__dirname,'quests.json'),JSON.stringify({schema:1,generatedWith:'0.10.0',goals,songs},null,2));
