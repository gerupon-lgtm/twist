import { loadFeedbackSettings, saveFeedbackSettings, normalizeFeedbackSettings, activeFeedbackFields } from './settings.js';
const FIELDS=activeFeedbackFields();
import { createGameAudio } from './audio.js';
import { flightFeedback } from './model.js';
import { createHaptics } from './haptics.js';
import { createSensorJitter } from './jitter.js';
import { isIPhone } from '../device-platform.js';
import { createRangeEditor } from '../range-editor.js';
import { changedSettings,initialSettingText } from '../setting-differences.js';
import { FEEDBACK_HELP } from '../settings-help.js';
import {createSonicEventConsumer} from './supersonic-model.js';
import {createSongPlayer,GAMEOVER_DELAY_SECONDS,CLEAR_DELAY_SECONDS} from '../music/songs.js';
import {APP_VERSION} from '../version.js';
import {createLaunchMusicGate} from './launch-music.js';
import {createBriefingAudioBridge} from './briefing-audio-bridge.js';

/** simple: on/off choices of the player's settings over the standard sound; the saved adjustments stay untouched. */
export function createFeedbackController({simple=null}={}){
  let storage;try{storage=localStorage;}catch{/* Defaults work without storage. */}
  let settings=simple?normalizeFeedbackSettings(simple):loadFeedbackSettings(storage),active=false,lastAudio=0,lastAfterburner=null,lastModel=null;
  let previewIntent=false,previewMessage='',previewGeneration=0;
  let frames=0,frameSum=0,frameMax=0;
  const audio=createGameAudio(),jitter=createSensorJitter();
  const songs=createSongPlayer(audio,{storage,version:APP_VERSION});songs.setSettings(settings);void songs.load().then(()=>refreshTracks());
  let freshFlight=false;
  function playFlightMusic(){const fresh=freshFlight;freshFlight=false;void songs.launch({fresh});}
  const launchMusic=createLaunchMusicGate({play:playFlightMusic,stop:()=>songs.stop(),
    isAllowed:()=>active&&!document.hidden&&settings.sound&&settings.bgm&&settings.volume>0});
  const briefingAudio=createBriefingAudioBridge({output:audio,readSettings:()=>settings,isVisible:()=>!document.hidden,isInactive:()=>!active});
  const sonicEvents=createSonicEventConsumer();
  const supported=!isIPhone(navigator.userAgent)&&typeof navigator.vibrate==='function';
  const haptics=createHaptics(supported?navigator.vibrate.bind(navigator):null);
  function applyOutput(){
    briefingAudio.settingsChanged();haptics.stop();audio.configure(settings);songs.setSettings(settings);
    if(!settings.sound)audio.stop();else if(active)audio.start();
    if(active)launchMusic.request();
  }
  const fields=document.getElementById('feedback-settings-fields');
  const rangeEditors={};
  for(const [key,field] of Object.entries(FIELDS)){
    const label=document.createElement('label');label.htmlFor=`feedback-${key}`;
    const caption=document.createElement('span');caption.textContent=field.label;
    const input=document.createElement(field.options?'select':'input');input.id=label.htmlFor;
    const output=document.createElement('output');output.htmlFor=input.id;
    if(field.options)for(const [value,text]of Object.entries(field.options))input.add(new Option(text,value));
    else input.type=typeof field.initial==='boolean'?'checkbox':'range';
    if(input.type==='range')Object.assign(input,{min:field.min,max:field.max,step:field.step});
    label.dataset.feedbackSetting=key;label.append(caption,output,input);fields.append(label);
    input.value=settings[key];
    if(input.type==='range')rangeEditors[key]=createRangeEditor(input,{name:field.label,unit:field.unit,initial:field.initial});
    const help=document.createElement('small');help.className='setting-explanation';help.textContent=FEEDBACK_HELP[key];help.id=`feedback-help-${key}`;input.setAttribute('aria-describedby',help.id);
    const initial=document.createElement('small');initial.dataset.feedbackInitial=key;initial.className='setting-initial';label.append(help,initial);
    if(field.group==='vibration')label.hidden=!supported;
    input.addEventListener('input',()=>{
      settings=normalizeFeedbackSettings({...settings,[key]:field.options?input.value:input.type==='checkbox'?input.checked:Number(input.value)});
      if(field.group==='vibration')jitter.reset();
      if(previewIntent&&!settings.sound)stopPreview();
      applyOutput();
      document.getElementById('feedback-save-status').textContent=saveFeedbackSettings(storage,settings)?'このブラウザーに保存しました。':'保存できません。この画面を開いている間だけ使います。';
      refresh();
    });
  }
  document.getElementById('vibration-support').textContent=supported?'振動は端末・ブラウザーの設定によって使えないことがあります。':'この端末ではゲームの振動を利用できません。音と表示でお知らせします。';
  const previewControls=document.createElement('div');previewControls.className='music-preview-controls';
  const previewLabel=document.createElement('label');previewLabel.htmlFor='music-preview-track';
  const previewCaption=document.createElement('span');previewCaption.textContent='個別試聴';
  const previewSelect=document.createElement('select');previewSelect.id='music-preview-track';previewSelect.disabled=true;
  const previewHelp=document.createElement('small');previewHelp.className='setting-explanation';previewHelp.textContent='採用した14曲を、1曲ずつ試聴できます。BGMは止めるまでくり返します。';previewLabel.append(previewCaption,previewSelect,previewHelp);
  const previewStart=document.createElement('button');previewStart.type='button';previewStart.id='music-preview-start';previewStart.textContent='▶ 試聴';
  const previewStop=document.createElement('button');previewStop.type='button';previewStop.id='music-preview-stop';previewStop.textContent='■ 停止';
  const previewTitle=document.createElement('span');previewTitle.id='music-preview-title';
  const previewStatus=document.createElement('small');previewStatus.id='music-preview-status';previewStatus.setAttribute('role','status');
  previewControls.append(previewStart,previewStop,previewTitle,previewStatus);fields.querySelector('[data-feedback-setting="flightSong"]').after(previewLabel);previewLabel.after(previewControls);
  previewSelect.addEventListener('input',()=>{if(previewIntent)void playPreview();else refreshPreview();});
  previewStart.addEventListener('click',()=>{void playPreview();});previewStop.addEventListener('click',stopPreview);
  const adjustments=document.getElementById('flight-adjustments');adjustments.addEventListener('toggle',()=>{if(!adjustments.open)stopPreview();});
  const hidden=()=>{stopPreview();briefingAudio.stop('hidden');launchMusic.stop();audio.cancelCountdown();audio.cancelButtons();};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hidden();});window.addEventListener('pagehide',hidden);
  const buttonPresses=new WeakMap();
  // Allocate the quiet click buffer before the first tap, without resuming audio.
  try{audio.prepareButtons(settings);}catch{/* The trusted tap can try again. */}
  function buttonFor(event){
    const button=event.target.closest?.('button');
    return event.isTrusted&&button&&!button.disabled&&document.getElementById('app').contains(button)?button:null;
  }
  function press(button){
    const at=performance.now();buttonPresses.set(button,at);
    if(!document.hidden)void audio.buttonClick({...settings},()=>active||previewIntent||songs.snapshot().playing,at);
  }
  // Start before a menu rebuild can block the main thread. One pointer/key
  // press gets one cue; its subsequent click never creates a second voice.
  document.addEventListener('pointerdown',event=>{const button=buttonFor(event);if(button&&event.button===0)press(button);},true);
  document.addEventListener('keydown',event=>{const button=buttonFor(event);if(button&&!event.repeat&&['Enter',' '].includes(event.key))press(button);},true);
  document.addEventListener('click',event=>{const button=buttonFor(event);if(!button)return;const at=buttonPresses.get(button);buttonPresses.delete(button);if(at===undefined||performance.now()-at>2000)press(button);},true);
  const ROLES={flight:'BGM',start:'開始',clear:'クリア',gameover:'ゲームオーバー'};
  function refreshTracks(){
    const tracks=songs.tracks();previewSelect.replaceChildren(...tracks.map(song=>new Option(`${ROLES[song.kind]}：${song.title}`,song.id)));previewSelect.disabled=!tracks.length;refreshPreview();
  }
  function refreshPreview(){
    const snapshot=songs.snapshot();
    if(previewIntent&&previewMessage==='試聴中です。'&&!snapshot.playing){previewIntent=false;previewMessage='試聴が終わりました。';}
    previewStart.disabled=!settings.sound||!settings.bgm||active||previewSelect.disabled;previewStop.disabled=!previewIntent;
    previewTitle.textContent=previewIntent&&snapshot.title?`試聴中：${snapshot.title}`:'';
    previewStatus.textContent=!settings.sound||!settings.bgm?'試聴は「音」と「BGM」をオンにすると使えます。':previewMessage||(previewSelect.disabled?'曲の一覧を読み込めません。':'選んだ1曲を先頭から試聴します。');
    previewControls.dataset.playing=String(previewIntent&&snapshot.playing);
  }
  function stopPreview(){previewGeneration++;if(previewIntent)songs.stop();previewIntent=false;previewMessage='';refreshPreview();}
  async function playPreview(){
    if(active||!settings.sound||!settings.bgm||document.hidden||adjustments.hidden||!adjustments.open)return;
    const turn=++previewGeneration;previewIntent=true;previewMessage='曲を準備しています。';refreshPreview();
    void audio.unlock();const result=await songs.preview(previewSelect.value);if(turn!==previewGeneration)return;
    previewIntent=result==='played';previewMessage=result==='played'?'試聴中です。':'曲を試聴できませんでした。';refreshPreview();
  }
  function refresh(){
    for(const [key,field]of Object.entries(FIELDS)){
      const el=document.getElementById(`feedback-${key}`);if(el.type==='checkbox')el.checked=settings[key];else el.value=field.options&&!Object.hasOwn(field.options,settings[key])?field.initial:settings[key];
      el.closest('label').querySelector('output').textContent=field.options||el.type==='checkbox'?'':`${settings[key]}${field.unit||''}`;
      rangeEditors[key]?.sync();
      const initial=fields.querySelector(`[data-feedback-initial="${key}"]`);initial.hidden=settings[key]===field.initial;initial.textContent=`● 初期値 ${initialSettingText(field)}`;
    }
    refreshPreview();
  }
  refresh();
  return {
    vibrationSupported:supported,
    applySimple(value){if(!simple)return;settings=normalizeFeedbackSettings(value);jitter.reset();applyOutput();refresh();},
    unlock(){stopPreview();haptics.arm();if(settings.sound){void audio.unlock();songs.arm();}},
    /** Each course has its own songs; they are fetched once someone is going to play. */
    selectCourse(id){songs.select(id);},
    briefingAudio(signal){if(signal?.type==='arm')return briefingAudio.arm();if(signal?.type==='cancel'){briefingAudio.stop(signal.reason);return;}briefingAudio.signal(signal);},
    countdownAudio(signal){
      if(signal?.type==='cancel'){launchMusic.cancelSession(signal.session);audio.cancelCountdown(signal.session);return;}
      if(signal?.type==='prepare'){briefingAudio.stop('countdown');launchMusic.prepare(signal.session);audio.configure(settings);return audio.prepareCountdown(signal.session,settings);}
      if(signal?.type==='tick')return audio.countdownTone(signal.session,signal.number,settings);
      if(signal?.type==='go'&&active){
        // The start jingle is the GO: the usual GO sound would cover its first notes.
        if(freshFlight&&songs.startReady()){audio.cancelCountdown(signal.session);launchMusic.go(signal.session,{played:false});return true;}
        const played=audio.countdownTone(signal.session,'go',settings);
        launchMusic.go(signal.session,{played,completion:played?audio.waitForCountdownEnd(signal.session):null});return played;}
    },
    start({fresh=false}={}){freshFlight=fresh;stopPreview();briefingAudio.stop('flight');active=true;lastAfterburner=null;lastModel=null;audio.start();audio.configure(settings);launchMusic.start();},
    stop(){stopPreview();briefingAudio.stop('stop');active=false;lastAfterburner=null;lastModel=null;launchMusic.stop();audio.stop();haptics.stop();jitter.clearWindow();},
    /** ends: this crash ends the flight, rather than returning to the course. */
    event(kind,{ends=false}={}){briefingAudio.stop('event');haptics.event(kind,settings,performance.now());
      // Clearing has a jingle of its own; without it the short chime still tells.
      if(kind==='clear'){launchMusic.stop();void songs.jingle('clear',{delaySeconds:CLEAR_DELAY_SECONDS}).then(result=>{if(result==='failed'||result==='blocked')audio.event(kind,settings);});}
      else if(kind==='crash'&&ends){audio.event(kind,settings);void songs.jingle('gameover',{delaySeconds:GAMEOVER_DELAY_SECONDS});}
      else audio.event(kind,settings);
    },
    passBy(payload){if(active&&settings.sound&&settings.sfx&&settings.passbySound!==false&&!['ground','stall','buffet'].includes(lastModel?.cue))audio.passBy(payload,settings);},
    update(state,angles,inputMode,steering,now,navigation=null){
      const crossings=sonicEvents.consume(state);
      if(!active)return;
      if(inputMode==='sensor')jitter.add(now,angles.pitch,state.mode==='flight'&&steering==='wrist'?angles.wrist:steering==='twist'?angles.twist:angles.steer);
      const model=flightFeedback(state,settings),phase=haptics.update(model,settings,now);
      const cueChanged=lastModel?.cue!==model.cue;lastModel=model;
      const afterburnerChanged=lastAfterburner!==model.afterburner.active;lastAfterburner=model.afterburner.active;
      if(now-lastAudio>=40||phase?.restarted||afterburnerChanged||cueChanged||crossings.length){audio.update(model,settings,phase,navigation);lastAudio=now;}
      for(const event of crossings){haptics.sonic(event,settings,now,model);audio.sonicTransition(event,settings);}
    },
    frameTiming(ms){if(active&&Number.isFinite(ms)){frames++;frameSum+=ms;frameMax=Math.max(frameMax,ms);}},
    reset(){briefingAudio.stop('reset');launchMusic.stop();songs.reset();jitter.reset();audio.resetMetrics();sonicEvents.reset();frames=0;frameSum=0;frameMax=0;},
    exitOpened(){if(active)audio.event('exitOpen',settings);},
    report(){return {settings:{...settings},changedSettings:changedSettings(FIELDS,settings),vibrationSupported:supported,sensorJitter:jitter.snapshot(),
      audio:audio.snapshot(),songs:songs.snapshot(),launchMusic:launchMusic.snapshot(),briefingAudio:briefingAudio.snapshot(),sonicTransitions:sonicEvents.snapshot(),frameCpu:{meanMs:frames?frameSum/frames:0,maxMs:frameMax}};},
    updateDiagnostics(){
      if(!adjustments.hidden)refreshPreview();
      const s=audio.snapshot(),j=jitter.snapshot();
      document.getElementById('feedback-diagnostics').textContent=`入力の揺れ幅（操作も含む）1秒：機首 ${j.window.pitch.toFixed(1)}° / 旋回 ${j.window.steer.toFixed(1)}° ｜ 音源 ${(s.load*100).toFixed(1)}%・最大 ${(s.maxLoad*100).toFixed(1)}% ｜ 描画・操作CPU ${frames?(frameSum/frames).toFixed(1):'0.0'}ms ｜ 曲：${songs.snapshot().title||'なし'}`;
      document.getElementById('feedback-diagnostics').dataset.audio=JSON.stringify(s);
      document.getElementById('feedback-diagnostics').dataset.songs=JSON.stringify(songs.snapshot());
      document.getElementById('feedback-audio-status').textContent=!settings.sound?'音はオフです。':s.status==='ready'?'音源の準備完了':s.status==='idle'?'音は開始ボタンを押した後に準備します。':'この環境では音を開始できません。音なしで遊べます。';
    },
  };
}
