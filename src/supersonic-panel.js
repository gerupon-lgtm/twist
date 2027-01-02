import './supersonic-panel.css';
import {SUPERSONIC_SETTING_FIELDS,normalizeSupersonicSettings,loadSupersonicSettings,saveSupersonicSettings} from './supersonic/settings.js';
import {loadGhostEnabled,saveGhostEnabled} from './supersonic/ghost.js';
import {isSierra10Course} from './courses/sierra10.js';
import {createRangeEditor} from './range-editor.js';
import {createSonicEventConsumer} from './feedback/supersonic-model.js';
import {viewportInsets} from './viewport-insets.js';
export {formatSupersonicAltitude} from './supersonic-presentation.js';

const labels={maxG:'最大G',fuelMode:'ABの燃料',pitchGain:'高速空域の機首の効き',radarRange:'高速空域のレーダー範囲',controlMode:'操作'};
const optionLabels={unlimited:'無制限',gauge:'ゲージ制',assist:'アシスト（おすすめ）',expert:'上級（従来の操作）'};
const units={maxG:'G',pitchGain:'倍',radarRange:'m'};
const changeText=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
const visible=el=>el&&!el.hasAttribute('hidden')&&el.getClientRects().length>0;

/** simple: only the control mode and the sideways help are the player's; the rest keeps the standard values. */
export function createSupersonicPanel({storage,onChange=()=>{},settingsHost,simple=false}={}){
  const app=document.getElementById('app');
  if(storage===undefined)try{storage=localStorage;}catch{/* Defaults remain available. */}
  const playerChoices=({controlMode,lineHelp})=>normalizeSupersonicSettings({controlMode,lineHelp});
  let settings=simple?playerChoices(loadSupersonicSettings(storage)):loadSupersonicSettings(storage),active=false,courseOwned=false,effective=null,noticeUntil=0,notice='',lastState=null;
  const events=createSonicEventConsumer(),editors=new Map();
  const fields=document.createElement('fieldset');fields.id='supersonic-settings';fields.className='supersonic-settings';fields.hidden=true;
  const legend=document.createElement('legend');legend.textContent='高速空域（試作）の設定';
  const help=document.createElement('p');help.textContent='操作・最大G・燃料・機首の効きは、次の新しい飛行から適用します。レーダー範囲だけ今の表示に反映します。';
  const effectiveText=document.createElement('p');effectiveText.id='supersonic-effective-settings';
  const saveText=document.createElement('p');saveText.id='supersonic-save-status';saveText.setAttribute('role','status');
  fields.append(legend,help,effectiveText);
  const assistNote=document.createElement('p');assistNote.textContent='アシスト：傾けた分だけ均等に曲がり、門の手前で左右の進路を軽く寄せます。門を外しても戻らず、1つにつき5秒を加えて次へ進みます。自己ベストは操作ごとに別です。';fields.append(assistNote);
  for(const field of SUPERSONIC_SETTING_FIELDS){
    const label=document.createElement('label');label.htmlFor=`supersonic-${field.key}`;
    const caption=document.createElement('span');caption.textContent=labels[field.key];
    const input=document.createElement(field.type==='select'?'select':'input');input.id=label.htmlFor;
    if(field.type==='select')for(const option of field.options)input.add(new Option(optionLabels[option.value]??option.label,option.value));
    else Object.assign(input,{type:'range',min:field.min,max:field.max,step:field.step});
    input.value=String(settings[field.key]);
    const output=document.createElement('output');output.htmlFor=input.id;
    const render=()=>{output.textContent=field.type==='select'?'':`${settings[field.key]}${units[field.key]??''}`;};render();
    label.append(caption,output,input);fields.append(label);
    input.addEventListener('input',()=>{
      const result=saveSupersonicSettings(storage,{...settings,[field.key]:field.type==='select'?input.value:Number(input.value)});
      settings=result.settings;render();saveText.textContent=result.saved?'このブラウザーに保存しました。':'保存できません。この画面を開いている間だけ使います。';
      refreshEffective();onChange({...settings},{key:field.key,saved:result.saved});
    });
    if(field.type!=='select')editors.set(field.key,createRangeEditor(input,{name:labels[field.key],unit:units[field.key],initial:field.defaultValue}));
  }
  fields.append(saveText);(settingsHost??document.getElementById('flight-adjustments')??app).append(fields);
  const courseNote=document.createElement('fieldset');courseNote.id='sierra10-settings';courseNote.hidden=true;courseNote.className='supersonic-settings';
  courseNote.innerHTML='<legend>谷のコース（ステージ1〜5・シエラ）の設定</legend><p>ステージ1〜5：初速300m/s・出力50%で約マッハ1.15・上限マッハ1.5。シエラの1/10と谷：初速150m/s・通常推力の水平終速250m/s・AB上限300m/s。シエラ縦断：初速300m/s・通常推力で約マッハ1・AB上限マッハ1.5。どれも最大9G・燃料はゲージ制です。</p><p>アシスト：傾けた分だけ均等に曲がり、門の手前で左右の進路を軽く寄せます。門を外しても戻らず、1つにつき5秒を加えて次へ進みます。ステージ1〜5とシエラ縦断では、谷の中の高さも軽く助けます（山越えは自分で引き起こします）。操作の選択は高速空域のコースと共通です。次の新しい飛行から反映します。</p>';
  const controlField=SUPERSONIC_SETTING_FIELDS.find(field=>field.key==='controlMode'),controlLabel=document.createElement('label'),controlCaption=document.createElement('span'),sierraControl=document.createElement('select');
  controlLabel.htmlFor=sierraControl.id='sierra10-controlMode';controlCaption.textContent=labels.controlMode;
  for(const option of controlField.options)sierraControl.add(new Option(optionLabels[option.value],option.value));
  controlLabel.append(controlCaption,sierraControl);courseNote.append(controlLabel);
  const lineLabel=document.createElement('label'),lineCaption=document.createElement('span'),lineSelect=document.createElement('select'),lineNote=document.createElement('p');
  lineLabel.htmlFor=lineSelect.id='sierra4-lineHelp';lineCaption.textContent='ステージ1〜5・シエラ縦断の左右の手助け（アシストのみ）';
  for(const [value,text] of [['normal','ふつう'],['light','弱め'],['off','なし']])lineSelect.add(new Option(text,value));lineSelect.value=settings.lineHelp;
  lineNote.textContent='谷の曲がりに沿って、左右を軽く引っ張る強さです。慣れたら弱めて挑戦できます。「なし」でも、門の近くでは他のコースと同じ弱い引き寄せが残ります。自己ベストとゴーストは強さごとに別です。次の新しい飛行から反映します。';
  lineLabel.append(lineCaption,lineSelect);courseNote.append(lineLabel,lineNote);
  const syncLine=()=>{lineSelect.disabled=settings.controlMode!=='assist';};syncLine();
  lineSelect.addEventListener('input',()=>{const result=saveSupersonicSettings(storage,{...settings,lineHelp:lineSelect.value});settings=result.settings;refreshEffective();onChange({...settings},{key:'lineHelp',saved:result.saved});});
  // One saved choice, shown in both course groups. The original control owns saving.
  const sharedControl=fields.querySelector('#supersonic-controlMode'),syncControl=()=>{sierraControl.value=settings.controlMode;syncLine();};syncControl();
  sharedControl.addEventListener('input',syncControl);
  sierraControl.addEventListener('input',()=>{sharedControl.value=sierraControl.value;sharedControl.dispatchEvent(new Event('input'));});
  fields.after(courseNote);
  const ghostFields=document.createElement('fieldset');ghostFields.id='ghost-settings';ghostFields.className='supersonic-settings';ghostFields.hidden=true;
  ghostFields.innerHTML='<legend>ゴースト</legend><p>自己ベストの飛行を、青い半透明の機体で同時に飛ばします。門ごとに、ゴーストとの差も表示します。記録はこの端末の中だけに残ります。</p><label for="ghost-enabled"><span>ゴーストを表示</span><select id="ghost-enabled"><option value="on">表示する</option><option value="off">表示しない</option></select></label><p>再開したとき、または次の飛行から反映します。</p>';
  const ghostSelect=ghostFields.querySelector('select');let ghostEnabled=loadGhostEnabled(storage);ghostSelect.value=ghostEnabled?'on':'off';
  ghostSelect.addEventListener('input',()=>{ghostEnabled=ghostSelect.value==='on';saveGhostEnabled(storage,ghostEnabled);});
  courseNote.after(ghostFields);
  const hud=document.createElement('section');hud.id='supersonic-hud';hud.className='supersonic-hud';hud.hidden=true;hud.setAttribute('aria-label','SUPERSONIC FLIGHT');
  const card=document.createElement('div');card.id='supersonic-mach-g';card.className='supersonic-mach-g';
  const mach=document.createElement('strong');mach.id='supersonic-mach';
  const g=document.createElement('span');g.id='supersonic-g';
  const status=document.createElement('small');status.id='supersonic-transition-notice';status.setAttribute('role','status');
  card.append(mach,g,status);hud.append(card);app.append(hud);
  function refreshEffective(){
    const describe=value=>`${value.maxG}G・${value.fuelMode==='unlimited'?'燃料無制限':'燃料ゲージ'}・機首${value.pitchGain}倍・${value.controlMode==='assist'?'アシスト':'上級'}`;
    changeText(effectiveText,effective?`現在の飛行：${describe(effective)}。次の新しい飛行：${describe(settings)}。`:`次の新しい飛行：${describe(settings)}。`);
  }
  refreshEffective();
  function getObstacleRects(){
    if(!visible(hud)||!visible(card))return [];
    const r=card.getBoundingClientRect();return [{id:card.id,left:r.left,right:r.right,top:r.top,bottom:r.bottom}];
  }
  function observeEvents(state,{phase,now=0}={}){
    const crossings=events.consume(state);
    if(!active||!state?.supersonic||phase!=='running'){noticeUntil=0;notice='';return;}
    for(const event of crossings){notice=event.direction==='up'?'SUPERSONIC':'SUBSONIC';noticeUntil=now+1100;}
  }
  function updateState(state,{phase,camera='overlay',now=0,hudLanguage='en'}={}){
    observeEvents(state,{phase,now});const sonic=state?.supersonic;
    if(sonic?.effectiveSettings){effective={...sonic.effectiveSettings};refreshEffective();}
    const running=active&&Boolean(sonic)&&phase==='running';hud.hidden=!running;
    if(!running){noticeUntil=0;notice='';return;}
    if(now>=noticeUntil){noticeUntil=0;notice='';}
    changeText(mach,Number.isFinite(sonic.mach)?`M ${sonic.mach.toFixed(2)}`:'M —');
    changeText(g,Number.isFinite(sonic.gLoad)?`G ${sonic.gLoad.toFixed(1)}`:'G —');
    const maxG=sonic.effectiveSettings?.maxG??sonic.maxG;
    changeText(status,now<noticeUntil?notice:Number.isFinite(maxG)?`MAX ${maxG.toFixed(1)} G`:'MAX —');
    card.dataset.camera=camera;card.dataset.transition=now<noticeUntil?notice.toLowerCase():'';
    card.setAttribute('aria-label',hudLanguage==='ja'?`マッハ ${Number.isFinite(sonic.mach)?sonic.mach.toFixed(2):'不明'}、現在G ${Number.isFinite(sonic.gLoad)?sonic.gLoad.toFixed(1):'不明'}`:`${mach.textContent}, ${g.textContent}`);
    const safe=viewportInsets(),source=document.getElementById(camera==='cockpit'?'cockpit-speed':'flight-essential-speed');
    const r=source?.getBoundingClientRect(),wide=innerWidth>=600&&innerHeight<=500;
    let left=safe.left+12,top=160;
    if(r&&r.width){
      if(camera==='cockpit'){left=wide?r.right+8:r.left;top=wide?r.top:r.top-66;}
      else {left=r.left;top=r.bottom+6;}
    }
    if(card.dataset.managedHud!=='true')Object.assign(card.style,{left:`${left}px`,top:`${top}px`});
    lastState={mach:sonic.mach,gLoad:sonic.gLoad,maxG,phase,camera};
  }
  return {
    setCourse(course){courseOwned=isSierra10Course(course);hud.setAttribute('aria-label',courseOwned&&!(course.flightProfile?.maxSpeed>340)?'SUBSONIC FLIGHT':'SUPERSONIC FLIGHT');fields.hidden=!active||courseOwned;courseNote.hidden=!active||!courseOwned;},
    setActive(value){active=value===true;ghostFields.hidden=!active;fields.hidden=!active||courseOwned;courseNote.hidden=!active||!courseOwned;if(!active){hud.hidden=true;noticeUntil=0;notice='';}},
    getSettings:()=>({...settings}),getGhostEnabled:()=>ghostEnabled,
    setGhostEnabled(value){ghostEnabled=value===true;ghostSelect.value=ghostEnabled?'on':'off';saveGhostEnabled(storage,ghostEnabled);},
    setChoice(choice){
      if(!simple)return;const next=playerChoices({...settings,...choice});
      const saved=saveSupersonicSettings(storage,{...loadSupersonicSettings(storage),controlMode:next.controlMode,lineHelp:next.lineHelp}).saved;
      settings=next;sharedControl.value=settings.controlMode;lineSelect.value=settings.lineHelp;syncControl();refreshEffective();onChange({...settings},{key:Object.keys(choice)[0],saved});
    },
    observeEvents,updateState,getObstacleRects,
    snapshot:()=>({active,settings:{...settings},effectiveSettings:effective?{...effective}:null,readings:lastState?{...lastState}:null,events:events.snapshot(),notice:noticeUntil?notice:null}),
    dispose(){fields.remove();courseNote.remove();ghostFields.remove();hud.remove();editors.clear();},
  };
}
