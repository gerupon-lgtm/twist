import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {FEEDBACK_SETTINGS_KEY} from '../src/feedback/settings.js';

// Public controller/DOM interaction with audio and range I/O replaced. Native
// permission, real samples and context counts are covered by browser cases.
const controllerUrl=new URL('../src/feedback/controller.js',import.meta.url);
let source=await readFile(controllerUrl,'utf8');
for(const name of ['createGameAudio','createRangeEditor'])source=source.replace(new RegExp('^import[^\\n]*\\b'+name+'\\b[^\\n]*$','m'),`const ${name}=(...args)=>globalThis.__feedbackUnit.${name}(...args);`);
source=source.replace(/^import \{createSongPlayer,GAMEOVER_DELAY_SECONDS[^\n]*$/m,'const GAMEOVER_DELAY_SECONDS=.9,CLEAR_DELAY_SECONDS=.2,createSongPlayer=(...args)=>globalThis.__feedbackUnit.createSongPlayer(...args);');
source=source.replace(/from\s+(['"])(\.[^'"]+)\1/g,(_all,_quote,relative)=>`from '${new URL(relative,controllerUrl).href}'`);
const {createFeedbackController}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const library=JSON.parse(await readFile(new URL('../public/songs/songs.json',import.meta.url),'utf8')),TRACKS=Object.entries(library.tracks).map(([id,track])=>({id,...track}));
const settle=async()=>{for(let i=0;i<15;i++)await Promise.resolve();};
const deferred=()=>{let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};};
const camel=name=>name.replace(/-([a-z])/g,(_m,letter)=>letter.toUpperCase());
class Target{
  constructor(){this.listeners={};}
  addEventListener(name,callback){(this.listeners[name]??=[]).push(callback);}
  emit(name){for(const callback of this.listeners[name]??[])callback({type:name,target:this});}
}
class Element extends Target{
  constructor(tag,map){super();this.tagName=tag.toUpperCase();this.map=map;this.children=[];this.dataset={};this.attributes={};this.type=tag==='select'?'select-one':'';this.value='';this.hidden=false;this.open=false;this.textContent='';}
  set id(value){this.name=value;if(value)this.map.set(value,this);}get id(){return this.name;}
  append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);}}
  add(node){this.append(node);}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  after(node){const siblings=this.parentElement.children;node.parentElement=this.parentElement;siblings.splice(siblings.indexOf(this)+1,0,node);}
  setAttribute(name,value){this.attributes[name]=String(value);}
  closest(selector){for(let node=this;node;node=node.parentElement)if(node.tagName.toLowerCase()===selector)return node;return null;}
  querySelector(selector){
    const matches=node=>selector.startsWith('[')?(()=>{const [,key,value]=/^\[data-([^=]+)="([^"]+)"\]$/.exec(selector)??[];return key&&node.dataset[camel(key)]===value;})():node.tagName.toLowerCase()===selector;
    for(const child of this.children){if(matches(child))return child;const found=child.querySelector(selector);if(found)return found;}return null;
  }
}
function environment({query=null,musicSet='proposals',unlockGate=null,savedSettings=true,feedbackSettings={},startReady=false,jingleResult='ended',goEnd=null,countdownReady=true}={}){
  const globals=['document','window','localStorage','navigator','location','history','Option','__feedbackUnit'],saved=new Map(globals.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const map=new Map(),document=new Target();document.hidden=false;document.createElement=tag=>new Element(tag,map);document.getElementById=id=>map.get(id)??null;
  for(const id of ['feedback-settings-fields','vibration-support','feedback-save-status','feedback-diagnostics','feedback-audio-status','flight-adjustments','home-link']){const e=document.createElement(id==='flight-adjustments'?'details':'div');e.id=id;}
  map.get('flight-adjustments').open=true;map.get('home-link').href='https://example.test/?music=proposals';
  const raw=JSON.stringify({musicSet,bgm:false,sfx:false,sound:true,volume:37,bgmVolume:35,...feedbackSettings}),storageData=new Map(savedSettings?[[FEEDBACK_SETTINGS_KEY,raw]]:[]),writes=[],vibrations=[],plays=[],audios=[],players=[];
  const storage={getItem:key=>storageData.get(key)??null,setItem:(key,value)=>{writes.push({key,value});storageData.set(key,value);}};
  const unit={createRangeEditor:()=>({sync(){}}),createGameAudio:()=>{
    // Native UI sound/lifecycle is covered by button-sound.spec.js.
    const audio={state:'none',ready:false,unlocks:0,resumes:0,configure(){},start(){this.state='running';},stop(){if(this.state!=='none')this.state='suspended';},musicReady(){return this.ready;},
      intro:[],introSession:null,warmBriefing(){this.ready=true;this.state='suspended';},beginBriefing(session){this.introSession=session;this.ready=true;this.state='running';return Promise.resolve(true);},briefingReady(session){return this.introSession===session&&this.ready;},
      briefingCue(session,cue){this.intro.push({session,...cue});return true;},finishBriefing(){},cancelBriefing(session){if(this.introSession===session){this.introSession=null;this.state='suspended';}},
      buttonClick:()=>Promise.resolve(false),cancelButtons(){},suspendIfIdle:()=>Promise.resolve(),prepareCountdown:session=>({session,ready:countdownReady}),countdownTone:(_session,_cue,value)=>Boolean(countdownReady&&value.sound&&value.sfx&&value.volume>0),cancelCountdown(session){this.cancelled=session;},event(kind){this.events=[...(this.events??[]),kind];},waitForCountdownEnd:()=>goEnd??Promise.resolve({reason:'finished'}),
      unlock(){this.unlocks++;this.ready=true;this.state='running';return unlockGate??Promise.resolve();},resume(){this.resumes++;this.state='running';return Promise.resolve();},dispose(){return (Promise.resolve()).then(()=>{this.state='closed';});},snapshot(){return {contextState:this.state,workletReady:this.ready};},resetMetrics(){}};audios.push(audio);return audio;
  },createSongPlayer:()=>{
    let settings={},playing=false;const player={load:async()=>{},prepare:async()=>{},arm(){player.armed=true;},select(id){player.course=id;},reset(){playing=false;},stop(){playing=false;},has:()=>true,startReady:()=>startReady,
      setSettings:value=>{settings={...value};},tracks:()=>TRACKS,launch:async options=>{playing=true;plays.push({kind:'flight',...options,settings:{...settings}});return 'played';},
      jingle:async(kind,options)=>{plays.push({kind,...options});return jingleResult;},preview:async id=>{playing=true;plays.push({kind:'preview',id});return 'played';},finish(){playing=false;},snapshot:()=>({playing,title:null})};players.push(player);return player;
  }};
  const values={document,window:new Target(),localStorage:storage,navigator:{userAgent:'unit desktop',vibrate:pattern=>vibrations.push(pattern)},location:{href:'https://example.test/'+(query===null?'':'?music='+query)},history:{replaceState(){throw Error('Sound settings must not change the URL');}},Option:class extends Element{constructor(text,value){super('option',map);this.textContent=text;this.value=value;}},__feedbackUnit:unit};
  for(const [key,value]of Object.entries(values))Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
  const controller=createFeedbackController();
  return {controller,map,writes,plays,audios,players,raw,storageData,vibrations,document,window:values.window,cleanup(){controller.stop();for(const [key,descriptor]of saved){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}}};
}

test('exploration with remembered wrist keeps the real pitch and body-steering jitter without a wrist reading',async()=>{
  const f=environment({query:null,feedbackSettings:{bgm:false,sfx:false,vibration:false}});try{
    await settle();f.audios[0].update=()=>{};
    const state={mode:'explore',speed:10,throttle:.5,groundClearance:100,verticalSpeed:0,angleOfAttack:0,afterburner:{active:false}};
    for(const staleWrist of [undefined,90]){
      f.controller.reset();f.controller.start();
      for(const [now,pitch,steer]of [[0,2,-5],[500,5,9],[1000,8,10]])f.controller.update(state,{pitch,steer,twist:120,...(staleWrist===undefined?{}:{wrist:staleWrist})},'sensor','wrist',now);
      const jitter=f.controller.report().sensorJitter;
      assert.equal(jitter.windows,1);assert.ok(Math.abs(jitter.window.pitch-6)<1e-9);assert.ok(Math.abs(jitter.window.steer-15)<1e-9);
      assert.ok(Math.abs(jitter.maxPitchRange-6)<1e-9);assert.ok(Math.abs(jitter.maxSteerRange-15)<1e-9);
    }
  }finally{f.cleanup();}
});

test('normal and Sonic flights record the selected wrist angle rather than legacy decoy axes',async()=>{
  const f=environment({query:null,feedbackSettings:{bgm:false,sfx:false,vibration:false}});try{
    await settle();f.audios[0].update=()=>{};
    for(const sonic of [false,true]){
      f.controller.reset();f.controller.start();
      const state={mode:'flight',speed:sonic?200:10,throttle:.5,groundClearance:100,verticalSpeed:0,angleOfAttack:0,afterburner:{active:false},...(sonic?{supersonic:{attemptId:1,mach:200/340,events:[]}}:{})};
      for(const [now,pitch,wrist,steer,twist]of [[0,2,-10,-120,110],[500,5,0,120,-110],[1000,8,15,0,0]])f.controller.update(state,{pitch,wrist,steer,twist},'sensor','wrist',now);
      const jitter=f.controller.report().sensorJitter;
      assert.equal(jitter.windows,1);assert.ok(Math.abs(jitter.window.pitch-6)<1e-9);assert.ok(Math.abs(jitter.window.steer-25)<1e-9);assert.ok(Math.abs(jitter.maxSteerRange-25)<1e-9);
    }
  }finally{f.cleanup();}
});

test('map cues use the main audio owner without music, haptics or saved-setting writes',async()=>{
  const f=environment({query:null,feedbackSettings:{sfx:true,bgm:false}});try{
    await settle();f.controller.briefingAudio({type:'arm'});
    const open={type:'open',session:1,origin:'start',courseId:'fixture',visibleSeconds:0,progress:0,drawSeconds:3.6,reducedMotion:false,visible:true,
      points:[{id:'tgt-1',kind:'target',progress:.5},{id:'exit',kind:'exit',progress:1}]};
    f.controller.briefingAudio(open);f.controller.briefingAudio({...open,type:'progress',visibleSeconds:1.8,progress:.5});
    f.controller.briefingAudio({...open,type:'progress',visibleSeconds:3.6,progress:1});
    assert.deepEqual(f.audios[0].intro.map(cue=>cue.kind),['opening','point','complete']);assert.equal(f.audios.length,1);
    assert.deepEqual(f.plays,[]);assert.deepEqual(f.writes,[]);assert.deepEqual(f.vibrations,[]);
    f.controller.briefingAudio({...open,type:'close'});
  }finally{f.cleanup();}
});
test('a setting input cancels the current map and re-enabling SFX cannot replay its next point',async()=>{
  const f=environment({query:null,feedbackSettings:{sfx:true,bgm:true}});try{
    await settle();const open={type:'open',session:1,origin:'start',courseId:'fixture',visibleSeconds:0,progress:0,drawSeconds:3.6,reducedMotion:false,visible:true,
      points:[{id:'tgt-1',kind:'target',progress:.5},{id:'exit',kind:'exit',progress:1}]};
    f.controller.briefingAudio(open);const input=f.map.get('feedback-sfx');input.checked=false;input.emit('input');input.checked=true;input.emit('input');
    f.controller.briefingAudio({...open,type:'progress',visibleSeconds:1.8,progress:.5});assert.equal(f.audios[0].intro.length,1);assert.equal(f.audios[0].introSession,null);assert.deepEqual(f.plays,[]);
  }finally{f.cleanup();}
});

test('fresh flight starts immediately while BGM waits for the actual GO completion',async()=>{
  const end=deferred(),f=environment({query:null,feedbackSettings:{sfx:true,bgm:true},goEnd:end.promise});try{
    await settle();await f.controller.countdownAudio({type:'prepare',session:1});f.controller.start({flightNumber:1});
    assert.equal(f.audios[0].state,'running');assert.equal(f.plays.length,0,'GO has not yet reached its audio bus');
    f.controller.countdownAudio({type:'go',session:1});await settle();assert.equal(f.plays.length,0,'GO is still audible');
    end.resolve({reason:'finished'});await settle();assert.equal(f.plays.length,1);assert.equal(f.plays[0].kind,'flight');
  }finally{end.resolve();f.cleanup();}
});

test('muted SFX and unavailable countdowns do not add a GO-tail delay to BGM',async()=>{
  for(const config of [{feedbackSettings:{sfx:false,bgm:true}},{countdownReady:false,feedbackSettings:{sfx:true,bgm:true}}]){
    const end=deferred(),f=environment({query:null,...config,goEnd:end.promise});try{
      await settle();await f.controller.countdownAudio({type:'prepare',session:1});f.controller.start();f.controller.countdownAudio({type:'go',session:1});
      await settle();assert.equal(f.plays.length,1,'No audible GO means no tail to await');
    }finally{end.resolve();f.cleanup();}
  }
});

test('stop, hidden and sound/BGM-off cancel pending GO music without a stale restart',async()=>{
  for(const cause of ['stop','hidden','sound','bgm']){
    const end=deferred(),f=environment({query:null,feedbackSettings:{sfx:true,bgm:true},goEnd:end.promise});try{
      await settle();await f.controller.countdownAudio({type:'prepare',session:1});f.controller.start();f.controller.countdownAudio({type:'go',session:1});
      if(cause==='stop')f.controller.stop();else if(cause==='hidden'){f.document.hidden=true;f.document.emit('visibilitychange');}
      else {const input=f.map.get('feedback-'+cause);input.checked=false;input.emit('input');}
      end.resolve({reason:'finished'});await settle();assert.equal(f.plays.length,0,cause);
    }finally{end.resolve();f.cleanup();}
  }
});


test('the start jingle replaces the GO sound, only when a new flight has one ready',async()=>{
  for(const [fresh,startReady,replaced] of [[true,true,true],[true,false,false],[false,true,false]]){
    const end=deferred(),f=environment({feedbackSettings:{sfx:true,bgm:true},goEnd:end.promise,startReady});try{
      await f.controller.countdownAudio({type:'prepare',session:1});f.controller.start({fresh});f.controller.countdownAudio({type:'go',session:1});await settle();
      assert.equal(f.audios[0].cancelled===1,replaced);assert.equal(f.plays.length,replaced?1:0);end.resolve();await settle();assert.deepEqual(f.plays.map(play=>[play.kind,play.fresh]),[['flight',fresh]]);
    }finally{end.resolve();f.cleanup();}
  }
});
test('clearing and a final crash have their own jingle; a crash that flies on has none',async()=>{
  const f=environment({feedbackSettings:{sfx:true,bgm:true}});try{
    f.controller.event('clear');f.controller.event('crash');f.controller.event('crash',{ends:true});await settle();
    assert.deepEqual(f.plays.map(play=>[play.kind,play.delaySeconds]),[['clear',.2],['gameover',.9]]);assert.deepEqual(f.audios[0].events,['crash','crash']);
  }finally{f.cleanup();}
  const g=environment({feedbackSettings:{sfx:true,bgm:false},jingleResult:'blocked'});try{g.controller.event('clear');await settle();assert.deepEqual(g.audios[0].events,['clear']);}finally{g.cleanup();}
});
test('development settings offer the fourteen songs and no control of the earlier tunes',async()=>{
  const f=environment({feedbackSettings:{sfx:true,bgm:true}});try{
    await settle();const select=f.map.get('music-preview-track');assert.deepEqual(select.children.map(option=>option.value),TRACKS.map(track=>track.id));
    for(const key of ['musicSet','musicEngine','clearTrackId','abMusic'])assert.equal(f.map.has('feedback-'+key),false,key);
    for(const key of ['volume','sfxVolume','bgmVolume','flightSong'])assert.ok(f.map.has('feedback-'+key),key);
    select.value='bgm03';f.map.get('music-preview-start').emit('click');await settle();assert.deepEqual(f.plays,[{kind:'preview',id:'bgm03'}]);assert.match(f.map.get('music-preview-status').textContent,/試聴中/);
    f.players[0].finish();f.controller.updateDiagnostics();assert.match(f.map.get('music-preview-status').textContent,/終わりました/);assert.deepEqual(f.writes,[]);
  }finally{f.cleanup();}
});
