/** Recorded songs (MP3) for flying, starting, a flight that ends in a crash, and clearing.
 * Kinds without a song keep the built-in tunes. Only the next song of each kind is fetched. */
export const SONG_KINDS=Object.freeze(['flight','start','gameover','clear']);
export const SONG_TURNS_KEY='twist.song-turns.v1';
export const DEFAULT_SONG_GAIN=.35;
/** The crash itself is heard first. */
export const GAMEOVER_DELAY_MS=900;

export function readSongList(value){
  const songs={};
  for(const kind of SONG_KINDS)songs[kind]=Object.freeze((Array.isArray(value?.[kind])?value[kind]:[])
    .filter(song=>typeof song?.file==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}\.mp3$/i.test(song.file))
    .map(song=>Object.freeze({file:song.file,title:typeof song.title==='string'&&song.title?song.title:song.file.replace(/\.mp3$/i,''),gain:Number.isFinite(song.gain)?Math.max(0,Math.min(2,song.gain)):DEFAULT_SONG_GAIN})));
  return Object.freeze(songs);
}
/** Songs take turns, also across visits, so the same one never follows itself. */
export function createSongTurns(storage){
  let turns={};try{const value=JSON.parse(storage.getItem(SONG_TURNS_KEY));if(value&&typeof value==='object')turns=value;}catch{/* Start with the first songs. */}
  const index=(kind,count)=>count?(Number.isInteger(turns[kind])&&turns[kind]>=0?turns[kind]:0)%count:-1;
  return {index,advance(kind,count){if(!count)return;turns={...turns,[kind]:(index(kind,count)+1)%count};try{storage.setItem(SONG_TURNS_KEY,JSON.stringify(turns));}catch{/* Turns still hold for this visit. */}}};
}

export function createSongPlayer(audio,{storage=null,fetchFile=(...args)=>fetch(...args),base=new URL('./songs/',document.baseURI),createElement=()=>new Audio(),version=''}={}){
  const turns=createSongTurns(storage),buffers=new Map();
  let songs=readSongList(null),loading=null,settings={},level=1;
  let element=null,elementGain=null,elementSong=null,unlocked=false;   // the long flying song is streamed
  let voice=null,token=0,current=null,title=null;                        // short jingles are decoded whole
  const allowed=()=>Boolean(settings.sound&&settings.bgm&&settings.volume>0);
  const next=kind=>songs[kind][turns.index(kind,songs[kind].length)]??null;
  const gainOf=song=>song.gain*level;
  const hold=value=>audio.holdForSong?.(value);
  function load(){
    return loading??=(async()=>{const url=new URL('songs.json',base);url.searchParams.set('v',version);const response=await fetchFile(url);if(response.ok)songs=readSongList(await response.json());return songs;})()
      .catch(()=>{loading=null;return songs;});
  }
  function decoded(song,context){
    if(!buffers.has(song.file))buffers.set(song.file,(async()=>{const response=await fetchFile(new URL(song.file,base));if(!response.ok)throw Error('No song');return context.decodeAudioData(await response.arrayBuffer());})().catch(()=>{buffers.delete(song.file);return null;}));
    return buffers.get(song.file);
  }
  function stream(context){
    if(element)return element;
    element=createElement();element.preload='auto';elementGain=context.createGain();
    context.createMediaElementSource(element).connect(elementGain).connect(context.destination);
    element.addEventListener('ended',()=>{if(current!=='flight')return;turns.advance('flight',songs.flight.length);void playStream(token);});
    return element;
  }
  function cue(song){if(elementSong?.file===song.file)return;elementSong=song;element.src=new URL(song.file,base).href;}
  /** Called inside a tap: some phones let a page start a song later only after this. */
  function unlock(){
    if(!allowed())return;
    void load().then(()=>warmup());
    const context=audio.songContext?.();if(!context||unlocked||!next('flight'))return;
    unlocked=true;const target=stream(context);cue(next('flight'));target.muted=true;
    Promise.resolve(target.play()).then(()=>{if(current!=='flight'){target.pause();target.currentTime=0;}target.muted=false;},()=>{target.muted=false;unlocked=false;});
  }
  async function warmup(){
    await load();const context=audio.songContext?.();if(!allowed()||!context)return;
    if(next('flight')){stream(context);if(current!=='flight')cue(next('flight'));}
    for(const kind of ['start','gameover','clear'])if(next(kind))await decoded(next(kind),context);
  }
  function stop(){
    token++;const wasPlaying=current!==null;current=null;title=null;
    if(element&&!element.paused)element.pause();
    if(voice){const {source,finish}=voice;voice=null;try{source.stop();}catch{/* It had already ended. */}finish('stopped');}
    if(wasPlaying)hold(false);
  }
  async function playStream(mine){
    const context=audio.songContext?.();if(!context)return 'failed';
    // A song that cannot be read is skipped; when none can, the built-in tune plays.
    for(let tries=songs.flight.length;tries>0;tries--){
      const song=next('flight'),target=stream(context);cue(song);elementGain.gain.value=gainOf(song);target.muted=false;current='flight';title=song.title;hold(true);
      try{await context.resume();if(mine!==token)return 'stopped';await target.play();if(mine!==token)return 'stopped';return 'played';}
      catch{if(mine!==token)return 'stopped';elementSong=null;turns.advance('flight',songs.flight.length);}
    }
    current=null;title=null;hold(false);return 'failed';
  }
  return {
    load,warmup,unlock,stop,has:kind=>allowed()&&songs[kind].length>0,
    setSettings(value){settings={...value};level=Math.max(0,(value.volume??25)/25)*Math.max(0,(value.bgmVolume??50)/50);if(elementSong&&elementGain)elementGain.gain.value=gainOf(elementSong);if(!allowed())stop();},
    /** fresh: a new flight moves on to the next song; after a pause the same song goes on. */
    flight({fresh=false}={}){
      if(!songs.flight.length||!allowed())return Promise.resolve('failed');if(current==='flight')return Promise.resolve('played');
      stop();if(fresh&&elementSong&&element?.currentTime>0){turns.advance('flight',songs.flight.length);elementSong=null;}
      return playStream(token);
    },
    /** Resolves when the jingle has ended, was stopped, or could not play. */
    async jingle(kind,{delayMs=0}={}){
      stop();const mine=token,song=next(kind),context=audio.songContext?.();if(!song||!context||!allowed())return 'failed';
      current=kind;hold(true);turns.advance(kind,songs[kind].length);
      const fail=()=>{if(mine!==token)return 'stopped';current=null;hold(false);return 'failed';};
      try{
        const [buffer]=await Promise.all([decoded(song,context),delayMs?new Promise(resolve=>setTimeout(resolve,delayMs)):null]);
        if(mine!==token)return 'stopped';if(!buffer)return fail();
        await context.resume();if(mine!==token)return 'stopped';
        const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=gainOf(song);source.connect(gain).connect(context.destination);title=song.title;
        return await new Promise(finish=>{voice={source,finish};source.onended=()=>{if(voice?.source!==source)return;voice=null;current=null;title=null;hold(false);finish('ended');};source.start();});
      }catch{return fail();}
    },
    snapshot:()=>({current,title,playing:current!==null,position:current==='flight'?element?.currentTime??0:null,counts:Object.fromEntries(SONG_KINDS.map(kind=>[kind,songs[kind].length]))}),
  };
}
