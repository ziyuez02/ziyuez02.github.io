/* Windtree · sound follows collision words, not the frame counter.
   Default voices are synthetic. User-imported recordings are decoded locally.
   No recording is claimed to be included in the distribution when banks={}.
   The state machine updates even when muted; A and B are independent. */
(function(global){'use strict';
const notes=[261.625565,293.664768,329.627557,391.995436,440];
const pitchNames=['gōng','shāng','jué','zhǐ','yǔ'];
function nextPattern(previous,event){
 const x=previous&&event.index>previous.index&&event.t>=previous.t?{...previous}:{index:0,t:-1,last:'',repeat:0,alternate:0,degree:0,pattern:'plain'};
 if(event.symbol!=='H'&&event.symbol!=='V')return x;
 x.repeat=x.last===event.symbol?x.repeat+1:1;x.alternate=x.last&&x.last!==event.symbol?x.alternate+1:1;
 x.last=event.symbol;x.index=event.index;x.t=event.t;
 x.degree=(x.degree+(event.symbol==='V'?1:2))%5;
 x.pattern=x.alternate>=4?'alternate':x.repeat>=3?(event.symbol==='V'?'vertical':'horizontal'):'plain';return x;
}
function create(opts){
 const $=id=>document.getElementById(id),st={enabled:false,ac:null,master:null,voices:0,sources:new Set(),patterns:new Map(),banks:{},buffers:{},last:new Map(),log:[]};
 const stored=JSON.parse($('wt-samples').textContent||'{}');st.banks=stored;
 const profile={plain:{name:'Single impact · pine strings',voice:'qin',oct:0},vertical:{name:'Repeated vertical walls · short low-string plucks',voice:'qin',oct:-1},horizontal:{name:'Repeated horizontal walls · long bamboo tones',voice:'bamboo',oct:0},alternate:{name:'Alternating walls · answering mountain bells',voice:'bell',oct:1}};
 const api={get ac(){return st.ac;},get master(){return st.master;}};
 function binary(s){const q=atob(s),a=new Uint8Array(q.length);for(let i=0;i<q.length;i++)a[i]=q.charCodeAt(i);return a.buffer;}
 function b64(buf){const a=new Uint8Array(buf);let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s);}
 async function ensure(){if(st.ac){await st.ac.resume();return;}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('This browser does not provide Web Audio');st.ac=new AC();st.master=st.ac.createGain();st.master.gain.value=0;const comp=st.ac.createDynamicsCompressor();comp.threshold.value=-18;comp.knee.value=12;comp.ratio.value=5;st.master.connect(comp);comp.connect(st.ac.destination);
  for(const [slot,bank]of Object.entries(st.banks)){try{st.buffers[slot]=await st.ac.decodeAudioData(binary(bank.data));}catch(e){delete st.banks[slot];}}
  await st.ac.resume();
 }
 function setEnabled(v){st.enabled=v;opts.onEnabled(v);$('sound').textContent=v?'Disable sound':'Enable sound';if(st.ac)st.master.gain.setTargetAtTime(v?+$('volume').value:0,st.ac.currentTime,.035);}
 api.toggle=async()=>{try{await ensure();setEnabled(!st.enabled);if(st.enabled)[0,1,2,3,4].forEach((d,i)=>play(d,0,0,i*.10,.55,'plain'));renderSource();}catch(e){opts.status('Could not enable sound: '+e.message);}};
 function sourceSlot(pattern){const slot=pattern==='vertical'?'V':pattern==='horizontal'?'H':pattern==='alternate'?'alternate':'default';return st.buffers[slot]?slot:st.buffers.default?'default':null;}
 function shapeSound(pattern){return $('instrument').value==='linked'?profile[pattern].voice:$('instrument').value;}
 function attach(out,pan){const p=st.ac.createStereoPanner?st.ac.createStereoPanner():null;if(p){p.pan.value=pan;out.connect(p);p.connect(st.master);}else out.connect(st.master);return()=>{out.disconnect();if(p)p.disconnect();};}
 function play(degree,oct=0,pan=0,delay=0,strength=1,pattern='plain'){
  if(!st.enabled||!st.ac||st.voices>=48)return;degree=(degree%5+5)%5;const freq=notes[degree]*2**oct,t=st.ac.currentTime+Math.max(0,delay),slot=$('sampleMode').checked?sourceSlot(pattern):null;
  const out=st.ac.createGain();out.gain.value=.25*strength;const release=attach(out,pan);
  if(slot){const bank=st.banks[slot],src=st.ac.createBufferSource(),env=st.ac.createGain(),filter=st.ac.createBiquadFilter();src.buffer=st.buffers[slot];const rate=freq/(bank.root||261.625565);src.playbackRate.value=rate;
   const offset=Math.max(0,Math.min(src.buffer.duration-.05,bank.offset||0)),sourceDuration=Math.min(src.buffer.duration-offset,bank.duration||2.5),dur=Math.min(3,sourceDuration/rate);
   // These are edits of a real sample, not claims of separate recorded articulations.
   filter.type='lowpass';filter.frequency.value=pattern==='vertical'?1900:pattern==='horizontal'?4300:10000;
   env.gain.setValueAtTime(.00001,t);env.gain.exponentialRampToValueAtTime(.9,t+(pattern==='horizontal'?.028:.006));env.gain.exponentialRampToValueAtTime(.00001,t+Math.max(.06,pattern==='vertical'?Math.min(.65,dur):dur));src.connect(filter);filter.connect(env);env.connect(out);src.start(t,offset,sourceDuration);src.stop(t+dur+.06);st.voices++;st.sources.add(src);src.onended=()=>{st.voices--;st.sources.delete(src);src.disconnect();filter.disconnect();env.disconnect();release();};log({type:'sample',pattern,slot,freq,duration:dur});return;
  }
  const kind=shapeSound(pattern),dur=kind==='bell'?1.05:kind==='bamboo'?.80:pattern==='vertical'?.32:.65;
  const ratios=kind==='bell'?[1,2.01,3.9]:kind==='bamboo'?[1,2,3]:[1,2,3,4],amps=kind==='bell'?[.51,.14,.06]:kind==='bamboo'?[.5,.09,.026]:[.55,.15,.055,.02];let remain=ratios.length;
  ratios.forEach((ratio,i)=>{const osc=st.ac.createOscillator(),env=st.ac.createGain();osc.type='sine';osc.frequency.value=freq*ratio;env.gain.setValueAtTime(.00001,t);env.gain.exponentialRampToValueAtTime(amps[i],t+(kind==='bamboo'?.045:.005));env.gain.exponentialRampToValueAtTime(.00001,t+dur/(1+i*.32));osc.connect(env);env.connect(out);osc.start(t);osc.stop(t+dur+.03);st.voices++;st.sources.add(osc);osc.onended=()=>{st.voices--;st.sources.delete(osc);osc.disconnect();env.disconnect();if(--remain===0)release();};});log({type:'synthetic',pattern,kind,freq,duration:dur});
 }
 function log(e){st.log.push(e);if(st.log.length>180)st.log.shift();}
 function renderPattern(id,x){if(id==='A'){$('note').textContent=pitchNames[x.degree];$('patternReadout').textContent=profile[x.pattern].name+' · '+(x.alternate>=4?'alternating '+x.alternate+' times':x.last+' repeated '+x.repeat+' times');}else $('patternB').textContent='B · '+profile[x.pattern].name;}
 api.events=(events,p)=>{for(const e of events){if(e.type!=='impact')continue;const x=nextPattern(st.patterns.get(p.id),e);st.patterns.set(p.id,x);renderPattern(p.id,x);
  if(!st.enabled||!st.ac)continue;const now=st.ac.currentTime,last=st.last.get(p.id)||-10;if(now-last<.045)continue;st.last.set(p.id,now);const pan=opts.isDuel()?(p.id==='A'?-.65:.65):0;
  const z=profile[x.pattern];play(x.degree,z.oct,pan,0,1,x.pattern);
  if(x.pattern==='alternate'&&x.alternate%2===0)play((x.degree+2)%5,0,-pan,.11,.30,'alternate');
  else if(x.repeat===3)play((x.degree+4)%5,0,pan,.14,.25,x.pattern);
 }renderSource();};
 // Scrubbing is silent; reconstruct the automaton without pretending the
 // old events are new impacts. Stop pending audition notes on reset/seek.
 api.silence=()=>{for(const src of st.sources){try{src.stop();}catch(e){}}};
 api.seek=particles=>{st.patterns.clear();st.last.clear();for(const p of particles){let x=null;for(const e of p.events)x=nextPattern(x,e);if(x){st.patterns.set(p.id,x);renderPattern(p.id,x);}}};
 api.audition=async word=>{try{await ensure();if(!st.enabled)setEnabled(true);api.silence();let x=null;for(let i=0;i<word.length;i++){x=nextPattern(x,{symbol:word[i],index:i+1,t:i*.34});play(x.degree,profile[x.pattern].oct,0,i*.34,.85,x.pattern);if(x.pattern==='alternate'&&x.alternate%2===0)play((x.degree+2)%5,0,0,i*.34+.11,.30,'alternate');else if(x.repeat===3)play((x.degree+4)%5,0,0,i*.34+.14,.25,x.pattern);}return true;}catch(e){opts.status('Could not play preview: '+e.message);return false;}};
 api.phrase=()=>[3,2,1,0].forEach((d,i)=>play(d,0,0,i*.15,.55,'plain'));
 api.reset=()=>{st.patterns.clear();st.last.clear();$('patternReadout').textContent='Waiting for a collision word: VVV / HHH / VHVH';$('patternB').textContent='';};
 api.inspect=()=>({enabled:st.enabled,voices:st.voices,patterns:Object.fromEntries(st.patterns),banks:Object.fromEntries(Object.entries(st.banks).map(([k,v])=>[k,{name:v.name,root:v.root,duration:v.duration,offset:v.offset}])),audioState:st.ac?st.ac.state:null,log:st.log.slice(-15)});
 function renderSource(){const present=Object.keys(st.banks);$('sampleReadout').textContent=present.length?'Imported '+present.map(k=>({default:'default',V:'vertical',H:'horizontal',alternate:'alternating'}[k])+': '+st.banks[k].name).join('; '):'No real instrument recording is bundled. Current audio is synthesized; you may import a single-note recording you have the right to use.';$('exportSampleGame').disabled=!present.length;}
 async function loadFile(file){if(!file)return;if(file.size>8*1024*1024)throw Error('Use a single-note file under 8 MB, not a complete song.');await ensure();const buf=await file.arrayBuffer(),decoded=await st.ac.decodeAudioData(buf.slice(0)),slot=$('sampleSlot').value,root=+$('sampleRoot').value,offset=+$('sampleOffset').value,duration=+$('sampleDuration').value;if(!(root>=30&&root<=4000))throw Error('The source fundamental must be between 30 and 4000 Hz');if(!Number.isFinite(offset)||offset<0||offset>=decoded.duration)throw Error('The clip start lies outside the recording');if(!Number.isFinite(duration)||duration<.05||duration>20)throw Error('Clip duration must be between 0.05 and 20 seconds');
 st.banks[slot]={name:file.name.slice(0,100),root,offset,duration:Math.min(duration,decoded.duration-offset),data:b64(buf),mime:file.type,source:$('sampleCredit').value.slice(0,500)};st.buffers[slot]=decoded;$('sampleMode').checked=true;renderSource();opts.status('Recording loaded locally and not uploaded. After previewing it, you may export a game containing the sample.');}
 api.loadFile=loadFile;
 $('sampleFile').addEventListener('change',async e=>{try{await loadFile(e.target.files[0]);}catch(err){opts.status('Audio sample was not loaded: '+err.message);}e.target.value='';});
 $('loadSample').addEventListener('click',()=>$('sampleFile').click());$('sampleRemove').addEventListener('click',()=>{const slot=$('sampleSlot').value;delete st.banks[slot];delete st.buffers[slot];renderSource();});
 $('samplePreview').addEventListener('click',async()=>{try{await ensure();if(!st.enabled)setEnabled(true);[0,1,2,3,4].forEach((d,i)=>play(d,0,0,i*.28,.7,({V:'vertical',H:'horizontal',alternate:'alternate'}[$('sampleSlot').value]||'plain')));}catch(e){opts.status(e.message);}});
 for(const [id,word]of [['listenV','VVVVV'],['listenH','HHHHH'],['listenAlt','VHVHVH']])$(id).addEventListener('click',async()=>{try{await ensure();if(!st.enabled)setEnabled(true);let x=null;const sequence=[];for(let i=0;i<word.length;i++){x=nextPattern(x,{symbol:word[i],index:i+1,t:i*.25});sequence.push({...x});play(x.degree,profile[x.pattern].oct,0,i*.28,.75,x.pattern);if(x.pattern==='alternate')play((x.degree+2)%5,0,0,i*.28+.1,.25,x.pattern);}renderPattern('A',sequence[sequence.length-1]);opts.status('Previewed '+word+'. This is an independent timbre test and does not alter the current impact record.');}catch(e){opts.status(e.message);}});
 $('sampleSlot').addEventListener('change',()=>{const a=st.banks[$('sampleSlot').value];if(a){$('sampleRoot').value=a.root;$('sampleOffset').value=a.offset;$('sampleDuration').value=a.duration;$('sampleCredit').value=a.source||'';}});
 $('sampleApply').addEventListener('click',()=>{const k=$('sampleSlot').value,a=st.banks[k];if(!a){opts.status('No recording has been imported for this voice.');return;}const root=+$('sampleRoot').value,offset=+$('sampleOffset').value,duration=+$('sampleDuration').value;if(!(root>=30&&root<=4000&&offset>=0&&offset<st.buffers[k].duration&&duration>.03)){opts.status('Check the fundamental frequency and trim range.');return;}Object.assign(a,{root,offset,duration:Math.min(duration,st.buffers[k].duration-offset),source:$('sampleCredit').value});opts.status('Recording settings updated; transposition changes duration and some aspects of timbre.');});
 $('exportSampleGame').addEventListener('click',()=>{if(!$('samplePermission').checked){opts.status('Before sharing, confirm that the audio license permits redistribution with the game.');return;}const doc=document.documentElement.cloneNode(true);doc.querySelector('#wt-samples').textContent=JSON.stringify(st.banks).replace(/</g,'\\u003c');const html='<!doctype html>\n'+doc.outerHTML;opts.download('Windtree_ziyue_0.11.0_with_samples.html',html,'text/html');opts.status('Exported HTML with embedded audio. Your friend need not import it again; keep the source credit with the file.');});
 $('audioSources').addEventListener('click',()=>$('audioDialog').showModal());$('closeAudioSources').addEventListener('click',()=>$('audioDialog').close());renderSource();
 return api;
}
const api={create,nextPattern};if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.WTMusic=api;
})(typeof globalThis!=='undefined'?globalThis:this);
