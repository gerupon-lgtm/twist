import test from 'node:test';import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {readSongList,createSongTurns,createSongPlayer,SONG_KINDS,DEFAULT_SONG_GAIN} from '../src/music/songs.js';
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function fixture(list,{broken=[]}={}){
  const log=[],values={},storage={getItem:key=>values[key]??null,setItem(key,value){values[key]=value;}},voices=[];
  const node=()=>({gain:{value:1},connect(next){return next;}}),context={destination:{},resume:async()=>{},createGain:node,createMediaElementSource:node,decodeAudioData:async data=>data,
    createBufferSource(){const source={connect(next){return next;},start(){log.push('jingle '+source.buffer);},stop(){}};voices.push(source);return source;}};
  const element={paused:true,currentTime:0,listeners:{},addEventListener(name,listener){this.listeners[name]=listener;},pause(){this.paused=true;log.push('pause');},
    async play(){const name=this.src.split('/').at(-1);if(broken.includes(name))throw Error('broken');this.paused=false;if(!this.muted)log.push('song '+name+' @'+this.currentTime);},
    set src(value){this.value=value;this.currentTime=0;},get src(){return this.value;}};
  const player=()=>{const p=createSongPlayer({songContext:()=>context,holdForSong:value=>log.push(value?'awake':'rest')},{storage,base:new URL('https://game.test/songs/'),createElement:()=>element,
    fetchFile:async url=>{const name=url.pathname.split('/').at(-1);return name==='songs.json'?{ok:true,json:async()=>list}:{ok:!broken.includes(name),arrayBuffer:async()=>name};}});p.setSettings({sound:true,bgm:true,volume:25,bgmVolume:50});return p;};
  return {log,element,voices,player,songs:()=>log.filter(line=>/^(song|jingle)/.test(line))};
}
const mp3=(...names)=>names.map(name=>({file:name+'.mp3'}));
test('the published list names only files that exist, and unsafe entries are dropped',async()=>{
  const list=JSON.parse(await readFile(new URL('../public/songs/songs.json',import.meta.url),'utf8'));assert.deepEqual(Object.keys(list),SONG_KINDS);
  for(const kind of SONG_KINDS){assert.equal(readSongList(list)[kind].length,list[kind].length);for(const {file} of list[kind])assert.ok((await stat(new URL('../public/songs/'+file,import.meta.url))).size>0,file);}
  assert.deepEqual(readSongList({flight:[{file:'../x.mp3'},{file:'https://a/b.mp3'},{file:'a.mid'},{file:'ok.mp3'}]}).flight,[{file:'ok.mp3',title:'ok',gain:DEFAULT_SONG_GAIN}]);
});
test('turns go round and continue on the next visit',()=>{
  const values={},storage={getItem:key=>values[key]??null,setItem(key,value){values[key]=value;}},seen=[];
  for(let i=0;i<7;i++){const turns=createSongTurns(storage);seen.push(turns.index('start',3));turns.advance('start',3);}assert.deepEqual(seen,[0,1,2,0,1,2,0]);
});
test('a pause keeps the song, a new flight takes the next, and an ended song hands over',async()=>{
  const f=fixture({flight:mp3('a','b','c')}),p=f.player();await p.load();
  assert.equal(await p.flight({fresh:true}),'played');f.element.currentTime=40;p.stop();assert.equal(await p.flight(),'played');
  f.element.currentTime=70;p.stop();await p.flight({fresh:true});f.element.currentTime=180;f.element.listeners.ended();await tick();
  assert.deepEqual(f.songs(),['song a.mp3 @0','song a.mp3 @40','song b.mp3 @0','song c.mp3 @0']);p.stop();assert.equal(f.log.at(-1),'rest');
});
test('jingles alternate, and stopping one never starts what follows',async()=>{
  const f=fixture({start:mp3('s1','s2')}),p=f.player();await p.load();
  const first=p.jingle('start');await tick();f.voices[0].onended();assert.equal(await first,'ended');
  const second=p.jingle('start');await tick();p.stop();assert.equal(await second,'stopped');assert.deepEqual(f.songs(),['jingle s1.mp3','jingle s2.mp3']);assert.equal(p.snapshot().playing,false);
});
test('an unreadable song is skipped; with none left the caller is told',async()=>{
  const f=fixture({flight:mp3('bad','good')},{broken:['bad.mp3']}),p=f.player();await p.load();assert.equal(await p.flight({fresh:true}),'played');assert.deepEqual(f.songs(),['song good.mp3 @0']);
  const g=fixture({flight:mp3('bad'),clear:mp3('bad')},{broken:['bad.mp3']}),q=g.player();await q.load();assert.equal(await q.flight({fresh:true}),'failed');assert.equal(await q.jingle('clear'),'failed');assert.equal(g.log.at(-1),'rest');
});
test('BGM off silences every song',async()=>{
  const f=fixture({flight:mp3('a'),clear:mp3('c')}),p=f.player();await p.load();await p.flight({fresh:true});p.setSettings({sound:true,bgm:false,volume:25,bgmVolume:50});
  assert.equal(p.snapshot().playing,false);assert.equal(p.has('clear'),false);assert.equal(await p.flight(),'failed');
});
