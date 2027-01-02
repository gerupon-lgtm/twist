import {masterOutput} from '../feedback/master-output.js';
/** Recorded music (MP3): flying, starting, clearing, and a flight that ends in a crash.
 * public/songs/songs.json names the songs and gives each course its own, one by one or taking turns.
 * A song that cannot be read stays silent: the earlier built-in tunes are never played instead. */
export const SONG_KINDS=Object.freeze(['flight','start','clear','gameover']);
export const SONG_TURNS_KEY='twist.song-turns.v1';
export const SONG_CACHE='twist-songs';
/** The start jingle has its own length; this rest follows it before the flying song. */
export const START_REST_SECONDS=.5;
/** The blast fades within this time (measured), so neither sound covers the other. */
export const GAMEOVER_DELAY_SECONDS=.7;
/** A tiny breath between the goal and the clear jingle; the flying song fades within it. */
export const CLEAR_DELAY_SECONDS=.4;
/** Level of every song at the standard volumes. All songs were mastered to the same loudness. */
export const SONG_LEVEL=Object.freeze({flight:.35,start:.35,clear:.35,gameover:.35});
const SOURCE_RATE=44100,MP3_DELAY_FRAMES=1105,FADE=.1;

export function readSongLibrary(value){
  const tracks={};
  for(const [id,song] of Object.entries(value?.tracks??{}))
    if(SONG_KINDS.includes(song?.kind)&&typeof song.file==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}\.mp3$/i.test(song.file))
      tracks[id]=Object.freeze({id,kind:song.kind,file:song.file,title:typeof song.title==='string'&&song.title?song.title:id,loopFrames:Number.isInteger(song.loopFrames)&&song.loopFrames>0?song.loopFrames:null});
  const list=(ids,kind)=>Object.freeze((Array.isArray(ids)?ids:[ids]).filter(id=>tracks[id]?.kind===kind));
  const assignment=source=>Object.freeze(Object.fromEntries(SONG_KINDS.map(kind=>[kind,list(source?.[kind],kind)])));
  return Object.freeze({tracks:Object.freeze(tracks),default:assignment(value?.default),courses:Object.freeze(Object.fromEntries(Object.entries(value?.courses??{}).map(([id,source])=>[id,assignment(source)])))});
}
/** The songs of one kind for a course; a course that leaves a kind out uses the default. */
export function songsFor(library,courseId,kind){const own=Object.hasOwn(library.courses,courseId??'')?library.courses[courseId][kind]:null;return own?.length?own:library.default[kind];}

/** Browsers normally drop the silence an MP3 encoder adds. One that keeps it still loops the music alone. */
export function loopWindow(seconds,loopFrames){
  if(!loopFrames)return {start:0,end:seconds};
  const music=loopFrames/SOURCE_RATE,extra=seconds-music;
  if(extra<.002)return {start:0,end:seconds};
  const start=Math.min(extra,MP3_DELAY_FRAMES/SOURCE_RATE);return {start,end:start+music};
}
/** Songs of a list take turns, also across visits. */
export function createSongTurns(storage){
  let turns={};try{const value=JSON.parse(storage.getItem(SONG_TURNS_KEY));if(value&&typeof value==='object')turns=value;}catch{/* Start with the first songs. */}
  const index=(kind,count)=>count?(Number.isInteger(turns[kind])&&turns[kind]>=0?turns[kind]:0)%count:-1;
  return {index,advance(kind,count){if(count<2)return;turns={...turns,[kind]:(index(kind,count)+1)%count};try{storage.setItem(SONG_TURNS_KEY,JSON.stringify(turns));}catch{/* Turns still hold for this visit. */}}};
}
/** Songs keep their file name for good, so a downloaded one can stay on the device; names no longer listed are removed. */
export function createSongFiles({base,store=globalThis.caches,fetchFile=(...args)=>fetch(...args)}={}){
  return {
    async read(file){
      const url=new URL(file,base).href;let kept=null;
      try{kept=await(await store?.open(SONG_CACHE))?.match(url);}catch{/* Private browsing may refuse storage. */}
      if(kept)return kept.arrayBuffer();
      const response=await fetchFile(url);if(!response.ok)throw Error(`Song ${file} ${response.status}`);
      const copy=response.clone?.(),data=await response.arrayBuffer();
      try{if(copy&&response.status===200)await(await store?.open(SONG_CACHE))?.put(url,copy);}catch{/* It is fetched again next time. */}
      return data;
    },
    async prune(files){
      try{if(!await store?.has(SONG_CACHE))return;const cache=await store.open(SONG_CACHE),keep=new Set(files.map(file=>new URL(file,base).href));for(const request of await cache.keys())if(!keep.has(request.url))await cache.delete(request);}catch{/* Old songs only take space. */}
    },
  };
}

export function createSongPlayer(audio,{storage=null,version='',base=new URL('./songs/',document.baseURI),fetchFile=(...args)=>fetch(...args),files=createSongFiles({base,fetchFile}),timers=globalThis}={}){
  const turns=createSongTurns(storage),buffers=new Map(),queued={};
  let library=readSongLibrary(null),loading=null,settings={},level=1,courseId=null,armed=false,preparing=null,restTimer=null;
  let token=0,voices=new Set(),flying=null,current=null,timing=null,failures=[];
  const allowed=()=>Boolean(settings.sound&&settings.bgm&&settings.volume>0);
  const context=()=>audio.songContext?.()??null;
  const gainOf=song=>SONG_LEVEL[song.kind]*level;
  function hold(value){
    timers.clearTimeout(restTimer);
    if(value)audio.holdForSong?.(true);else restTimer=timers.setTimeout(()=>audio.holdForSong?.(false),FADE*1000+40);
  }
  function choose(kind){
    if(kind==='flight'&&library.tracks[settings.flightSong]?.kind==='flight')return library.tracks[settings.flightSong];
    const ids=songsFor(library,courseId,kind);return library.tracks[ids[turns.index(kind,ids.length)]]??null;
  }
  const upcoming=kind=>queued[kind]??=choose(kind);
  function take(kind){const song=upcoming(kind);queued[kind]=null;if(song)turns.advance(kind,songsFor(library,courseId,kind).length);return song;}
  function load(){
    return loading??=(async()=>{const url=new URL('songs.json',base);url.searchParams.set('v',version);const response=await fetchFile(url);if(!response.ok)throw Error('No song list');
      library=readSongLibrary(await response.json());void files.prune(Object.values(library.tracks).map(song=>song.file));return library;})().catch(()=>{loading=null;return library;});
  }
  function decoded(song){
    if(!buffers.has(song.id)){
      const record={buffer:null,ready:null};buffers.set(song.id,record);
      record.ready=(async()=>{const output=context();if(!output)throw Error('No audio');const began=performance.now(),data=await files.read(song.file),got=performance.now();record.buffer=await output.decodeAudioData(data);
        record.fetchMs=Math.round(got-began);record.decodeMs=Math.round(performance.now()-got);return record.buffer;})()
        .catch(()=>{if(buffers.get(song.id)===record)buffers.delete(song.id);failures=[...failures,song.id].slice(-6);return null;});
    }
    return buffers.get(song.id).ready;
  }
  const ready=song=>song?buffers.get(song.id)?.buffer??null:null;
  /** Decoded songs are large (about 39 MB each): only what the next flight needs is kept. */
  function keepOnly(songs){const keep=new Set([...songs,flying?.song,...[...voices].map(voice=>voice.song)].filter(Boolean).map(song=>song.id));for(const id of buffers.keys())if(!keep.has(id))buffers.delete(id);}
  function prepare(){
    timers.clearTimeout(preparing);
    return load().then(async()=>{
      if(!armed||!allowed()||!context())return;
      const songs=[upcoming('start'),flying?.song??upcoming('flight'),upcoming('clear'),upcoming('gameover')].filter(Boolean);keepOnly(songs);
      await Promise.all(songs.map(decoded));
    });
  }
  function play(song,buffer,{at,offset=0,loop=false,ended=()=>{}}){
    const output=context(),source=output.createBufferSource(),gain=output.createGain(),voice={song,source,gain,at,done:false};
    source.buffer=buffer;gain.gain.value=gainOf(song);source.connect(gain).connect(masterOutput(output));
    if(loop){const window=loopWindow(buffer.duration,song.loopFrames);Object.assign(source,{loop:true,loopStart:window.start,loopEnd:window.end});source.start(at,window.start+offset);}else source.start(at);
    source.onended=()=>{voices.delete(voice);source.disconnect();gain.disconnect();if(!voice.done){voice.done=true;ended();}};
    voices.add(voice);return voice;
  }
  function stop(){
    token++;const output=context(),now=output?.currentTime??0;
    if(flying?.voice&&!flying.voice.done){const {at,source}=flying.voice;if(now>at)flying.offset=(flying.offset+now-at)%(source.loopEnd-source.loopStart);flying.voice=null;}
    for(const voice of voices){if(voice.done)continue;voice.done=true;try{if(voice.at<now){voice.gain.gain.setValueAtTime(voice.gain.gain.value,now);voice.gain.gain.linearRampToValueAtTime(0,now+FADE);voice.source.stop(now+FADE);}else voice.source.stop();}catch{/* It had already ended. */}}
    if(current!==null)hold(false);current=null;
  }
  async function running(){const output=context();if(output&&output.state!=='running')await output.resume();return output;}
  /** Starts a flight's music. fresh: jingle, rest, then the song; otherwise the song goes on where it stopped. */
  async function launch({fresh=false}={}){
    stop();const mine=token;if(!allowed()||!context())return 'blocked';
    const jingle=fresh?ready(upcoming('start')):null,jingleSong=jingle?take('start'):null;
    if(fresh||!flying){const song=take('flight');flying=song?{song,offset:0,voice:null}:null;}
    if(!flying&&!jingle)return 'failed';
    current='flight';hold(true);const output=await running();if(mine!==token)return 'stopped';
    const go=output.currentTime;let at=go+.005;timing={go,jingleSeconds:jingle?.duration??0,songAt:null,late:0};
    if(jingle){play(jingleSong,jingle,{at:go});at=go+jingle.duration+START_REST_SECONDS;}else if(fresh)at=go+START_REST_SECONDS;
    if(!flying)return 'played';
    const buffer=ready(flying.song)??await decoded(flying.song);if(mine!==token)return 'stopped';
    if(!buffer){flying=null;if(!jingle)hold(false);current=null;return 'failed';}
    const songAt=Math.max(at,output.currentTime+.005);timing={...timing,songAt,late:songAt-at};
    flying.voice=play(flying.song,buffer,{at:songAt,offset:flying.offset,loop:true});return 'played';
  }
  async function jingle(kind,{delaySeconds=0}={}){
    stop();const mine=token;if(!allowed()||!context())return 'blocked';
    const song=take(kind);if(!song)return 'failed';current=kind;hold(true);
    const fail=()=>{if(mine!==token)return 'stopped';current=null;hold(false);return 'failed';};
    try{
      const output=await running(),at=output.currentTime+delaySeconds,buffer=ready(song)??await decoded(song);if(mine!==token)return 'stopped';if(!buffer)return fail();
      return await new Promise(resolve=>{play(song,buffer,{at:Math.max(at,output.currentTime),ended:()=>{if(mine===token){current=null;hold(false);}resolve('ended');}});});
    }catch{return fail();}
  }
  return {
    load,prepare,launch,jingle,stop,
    /** Called inside a tap; downloads begin only once someone is going to play. */
    arm(){armed=true;void prepare();},
    select(id){if(id===courseId)return;courseId=id;flying=null;for(const kind of SONG_KINDS)queued[kind]=null;timers.clearTimeout(preparing);if(armed)preparing=timers.setTimeout(()=>void prepare(),400);},
    /** A flight is over for good: the next one begins with its own songs. */
    reset(){stop();if(flying){flying=null;if(armed)void prepare();}},
    has:kind=>allowed()&&songsFor(library,courseId,kind).length>0,
    startReady:()=>allowed()&&Boolean(ready(upcoming('start'))),
    setSettings(value){
      const changed=value.flightSong!==settings.flightSong;settings={...value};level=Math.max(0,value.volume??25)/25*Math.max(0,value.bgmVolume??50)/50;
      for(const voice of voices)if(!voice.done)voice.gain.gain.value=gainOf(voice.song);if(changed){queued.flight=null;flying=null;}if(!allowed())stop();else if(armed)void prepare();
    },
    tracks:()=>Object.values(library.tracks),
    async preview(id){
      stop();const mine=token,song=library.tracks[id];if(!song||!context())return 'failed';current='preview';hold(true);
      const output=await running(),buffer=await decoded(song);if(mine!==token)return 'stopped';if(!buffer){current=null;hold(false);return 'failed';}
      play(song,buffer,{at:output.currentTime+.01,loop:song.kind==='flight',ended:()=>{if(mine===token){current=null;hold(false);}}});return 'played';
    },
    snapshot(){
      const output=context(),now=output?.currentTime??0,sounding=[...voices].filter(voice=>!voice.done&&voice.at<=now);
      return {current,playing:current!==null,title:sounding.at(-1)?.song.title??null,id:sounding.at(-1)?.song.id??null,voices:sounding.length,courseId,flight:flying?.song.id??null,
        position:flying?.voice&&now>=flying.voice.at?flying.offset+now-flying.voice.at:flying?.offset??null,timing,failures,
        buffers:[...buffers].map(([id,{buffer,fetchMs,decodeMs}])=>({id,ready:Boolean(buffer),megabytes:buffer?+(buffer.length*buffer.numberOfChannels*4/1048576).toFixed(1):0,fetchMs,decodeMs}))};
    },
  };
}
