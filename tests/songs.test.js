import test from 'node:test';import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {readSongLibrary,songsFor,loopWindow,createSongTurns,createSongPlayer,createSongFiles,SONG_KINDS,START_REST_SECONDS,SONG_CACHE} from '../src/music/songs.js';
import {PLAYABLE_COURSE_IDS} from '../src/course-catalog.js';
const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve();},near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} ${b}`);
const song=(id,kind,loopFrames)=>({[id]:{kind,title:id.toUpperCase(),file:id+'.mp3',loopFrames}});
const LIST={tracks:{...song('a','flight',441000),...song('b','flight',441000),...song('s1','start'),...song('s2','start'),...song('c1','clear'),...song('g1','gameover')},
  default:{flight:['a','b'],start:['s1','s2'],clear:['c1'],gameover:['g1']},courses:{own:{flight:'b',start:'s2'}}};
function fixture({list=LIST,broken=[],slow=null}={}){
  const values={},log=[],context={currentTime:100,state:'running',destination:{},resume:async()=>{},decodeAudioData:async name=>({name,duration:name.startsWith('s')?1.5:10,length:441000,numberOfChannels:2}),
    createGain:()=>({gain:{value:1,setValueAtTime(){},linearRampToValueAtTime(){}},connect:x=>x,disconnect(){}}),
    createBufferSource(){const s={connect:x=>x,disconnect(){},start(at,offset=0){Object.assign(s,{at,offset});log.push(s);},stop(at){s.stopped=at??'now';}};return s;}};
  const p=createSongPlayer({songContext:()=>context,holdForSong:value=>{context.held=value;}},{base:new URL('https://game.test/songs/'),timers:{setTimeout:f=>{f();return 0;},clearTimeout(){}},
    storage:{getItem:key=>values[key]??null,setItem(key,value){values[key]=value;}},fetchFile:async()=>({ok:true,json:async()=>list}),
    files:{prune:async()=>{},read:async file=>{const name=file.replace('.mp3','');if(name===slow?.name)await slow.promise;if(broken.includes(name))throw Error('broken');return name;}}});
  p.setSettings({sound:true,bgm:true,volume:25,bgmVolume:50});
  return {p,log,context,values,names:()=>log.map(s=>s.buffer.name)};
}
const ready=async(f,course='x')=>{f.p.select(course);f.p.arm();await f.p.prepare();await tick();};
test('the published list: 14 songs that exist, every assigned song of the right kind, every course covered',async()=>{
  const raw=JSON.parse(await readFile(new URL('../public/songs/songs.json',import.meta.url),'utf8')),library=readSongLibrary(raw),count=kind=>Object.values(library.tracks).filter(t=>t.kind===kind).length;
  assert.deepEqual(SONG_KINDS.map(count),[5,3,3,3]);for(const track of Object.values(library.tracks)){assert.ok((await stat(new URL('../public/songs/'+track.file,import.meta.url))).size>1000);assert.equal(Boolean(track.loopFrames),track.kind==='flight');}
  for(const [id,own] of Object.entries(raw.courses)){assert.ok(PLAYABLE_COURSE_IDS.includes(id),id);for(const kind of SONG_KINDS)assert.equal(library.courses[id][kind][0],own[kind]);}
  for(const id of PLAYABLE_COURSE_IDS)for(const kind of SONG_KINDS)assert.ok(songsFor(library,id,kind).length>0);
  assert.deepEqual(readSongLibrary({tracks:{x:{kind:'flight',file:'../x.mp3'},y:{kind:'flight',file:'y.mid'}},default:{flight:['x','y']}}).default.flight,[]);
});
test('the jingle sounds at GO and the song follows exactly half a second after it ends',async()=>{
  const f=fixture();await ready(f);assert.equal(f.p.startReady(),true);assert.equal(await f.p.launch({fresh:true}),'played');
  assert.deepEqual(f.names(),['s1','a']);assert.equal(f.log[0].at,100);near(f.log[1].at,100+1.5+START_REST_SECONDS);assert.equal(f.log[1].loop,true);assert.equal(f.p.snapshot().timing.late,0);
});
test('a slow song never lengthens the rest when it is ready in time, and starts at once when it is late',async()=>{
  for(const [arrives,expected] of [[101,102],[105,105.005]]){let done;const f=fixture({slow:{name:'a',promise:new Promise(r=>{done=r;})}});f.p.select('x');f.p.arm();await tick();
    const launched=f.p.launch({fresh:true});await tick();f.context.currentTime=arrives;done();assert.equal(await launched,'played');near(f.log.at(-1).at,expected);}
});
test('without a jingle the rest still separates GO and the song; after a pause it goes on where it stopped',async()=>{
  const f=fixture({broken:['s1','s2']});await ready(f);assert.equal(f.p.startReady(),false);await f.p.launch({fresh:true});assert.deepEqual(f.names(),['a']);near(f.log[0].at,100.5);
  f.context.currentTime=123.5;f.p.stop();assert.ok(f.log[0].stopped);f.context.currentTime=130;await f.p.launch();assert.equal(f.names().at(-1),'a');near(f.log[1].offset,3);near(f.log[1].at,130.005);
});
test('a pause during the jingle or the rest cancels the song that was waiting',async()=>{
  const f=fixture();await ready(f);await f.p.launch({fresh:true});f.context.currentTime=101.7;f.p.stop();assert.equal(f.log[1].stopped,'now');await f.p.launch();assert.deepEqual(f.names(),['s1','a','a']);near(f.log[2].offset,0);
});
test('songs take turns by default; a course with its own keeps them',async()=>{
  const f=fixture();await ready(f);for(let i=0;i<3;i++){await f.p.launch({fresh:true});f.p.reset();await f.p.prepare();}assert.deepEqual(f.names(),['s1','a','s2','b','s1','a']);
  const g=fixture();await ready(g,'own');for(let i=0;i<2;i++){await g.p.launch({fresh:true});g.p.reset();await g.p.prepare();}assert.deepEqual(g.names(),['s2','b','s2','b']);
  const values={},storage={getItem:k=>values[k]??null,setItem(k,v){values[k]=v;}};createSongTurns(storage).advance('start',3);assert.equal(createSongTurns(storage).index('start',3),1);
});
test('a retry never leaves two songs sounding',async()=>{
  const f=fixture();await ready(f);for(let i=0;i<5;i++){void f.p.launch({fresh:true});f.p.reset();}await tick();await f.p.launch({fresh:true});
  assert.equal(f.log.filter(s=>!s.stopped&&s.loop).length,1);
});
test('a flying song that cannot be read stays silent instead of bringing back an old tune',async()=>{
  const f=fixture({broken:['a','b','c1']});await ready(f);assert.equal(await f.p.launch({fresh:true}),'failed');assert.deepEqual(f.names(),['s1']);assert.equal(await f.p.jingle('clear'),'failed');assert.equal(f.context.held,false);
  const source=await readFile(new URL('../src/feedback/controller.js',import.meta.url),'utf8');assert.doesNotMatch(source,/music\/player|createMusicPlayer|tracks\.json/);
});
test('only the next flight is kept in memory',async()=>{
  const f=fixture();await ready(f);assert.deepEqual(f.p.snapshot().buffers.map(b=>b.id).sort(),['a','c1','g1','s1']);f.p.select('own');await f.p.prepare();assert.deepEqual(f.p.snapshot().buffers.map(b=>b.id).sort(),['b','c1','g1','s2']);
});
test('BGM off silences every song, and a chosen song overrides the course',async()=>{
  const f=fixture();await ready(f);await f.p.launch({fresh:true});f.p.setSettings({sound:true,bgm:false,volume:25,bgmVolume:50});assert.ok(f.log.every(s=>s.stopped));assert.equal(await f.p.launch({fresh:true}),'blocked');
  f.p.setSettings({sound:true,bgm:true,volume:25,bgmVolume:50,flightSong:'b'});await f.p.launch({fresh:true});assert.equal(f.names().at(-1),'b');
});
test('a browser that keeps the encoder silence still loops only the music',()=>{
  assert.deepEqual(loopWindow(10,441000),{start:0,end:10});assert.deepEqual(loopWindow(10.00001,441000),{start:0,end:10.00001});
  const w=loopWindow(10+2257/44100,441000);near(w.start,1105/44100);near(w.end-w.start,10);assert.deepEqual(loopWindow(1.5,null),{start:0,end:1.5});
});
test('a downloaded song is read again from the device; names no longer listed are removed',async()=>{
  const kept=new Map(),cache={match:async u=>kept.get(u),put:async(u,r)=>kept.set(u,r),keys:async()=>[...kept.keys()].map(url=>({url})),delete:async r=>kept.delete(r.url)},response=()=>({ok:true,status:200,arrayBuffer:async()=>'data',clone(){return response();}});
  let fetched=0;const files=createSongFiles({base:new URL('https://game.test/songs/'),store:{open:async name=>{assert.equal(name,SONG_CACHE);return cache;},has:async()=>true},fetchFile:async()=>{fetched++;return response();}});
  await files.read('a.mp3');await files.read('a.mp3');await files.read('old.mp3');assert.equal(fetched,2);await files.prune(['a.mp3']);assert.deepEqual([...kept.keys()],['https://game.test/songs/a.mp3']);
});
test('at the goal the song fades first and the clear jingle follows after a tiny breath',async()=>{
  const f=fixture();await ready(f);await f.p.launch({fresh:true});f.context.currentTime=120;f.p.stop();f.p.stop();void f.p.jingle('clear',{delaySeconds:.2});await tick();
  near(f.log[1].stopped,120.1);assert.equal(f.names().at(-1),'c1');near(f.log.at(-1).at,120.2);
});
