/** One screen of choices in words. Every choice takes effect and is kept at once. */
const GROUPS=[
  ['操縦',[
    ['steering','曲がり方',[['wrist','手首','手首を回した方へ曲がる（おすすめ）'],['tilt','ひねる','スマホの左右の端を上げ下げして曲がる'],['twist','回す','ハンドルのように回して曲がる']]],
    ['sensitivity','傾きの効き方',[['calm','おだやか','大きく傾けるまで、ゆっくり効く'],['normal','ふつう','迷ったらこれ'],['agile','機敏','少し傾けるだけで、よく効く']]],
    ['controlMode','飛び方',[['assist','アシスト','門を外しても、+5秒で先へ進める'],['expert','上級','手助けなし。外した門へは戻る']]],
    ['lineHelp','谷での手助け',[['normal','ふつう','谷の曲がりに沿って軽く引っ張る'],['light','弱め','慣れてきた人向け'],['off','なし','自分の操縦だけで谷を抜ける']]],
  ]],
  ['音と振動',[['bgm','BGM'],['effects','効果音と声'],['vibration','振動']]],
  ['飛行画面',[
    ['ghost','ゴースト（自己ベスト）'],
    ['map','飛ぶ前の地図',[['every','毎回'],['first','初回だけ'],['off','なし']]],
    ['input','操縦のしかた',[['sensor','スマホの傾き'],['practice','画面を触る']]],
  ]],
];
export function createSimpleSettingsPanel({host,read,change,reset}){
  const rows=new Map(),make=(tag,className,text)=>{const element=document.createElement(tag);if(className)element.className=className;if(text)element.textContent=text;return element;};
  const button=(text,className)=>{const element=make('button',className,text);element.type='button';return element;};
  host.classList.add('simple-settings');
  for(const [title,items] of GROUPS){
    const section=make('section','simple-settings-group'),card=make('div','simple-settings-card');section.append(make('h3','',title),card);host.append(section);
    for(const [key,name,options] of items){
      const row=make('div','simple-setting'),label=make('span','simple-setting-name',name);label.id=`simple-${key}-label`;row.dataset.simpleSetting=key;row.append(label);card.append(row);
      if(!options){
        row.classList.add('simple-setting-switch');const element=button('','simple-switch');element.id=`simple-${key}`;element.setAttribute('role','switch');element.setAttribute('aria-labelledby',label.id);
        element.addEventListener('click',()=>{change(key,!read()[key]);refresh();});row.append(element);rows.set(key,{row,element});continue;
      }
      const group=make('div','simple-options'),note=options[0][2]?make('p','simple-setting-note'):null;group.setAttribute('role','group');group.setAttribute('aria-labelledby',label.id);
      for(const [value,text] of options){const element=button(text);element.dataset.value=value;element.addEventListener('click',()=>{change(key,value);refresh();});group.append(element);}
      row.append(group);if(note){note.id=`simple-${key}-note`;note.setAttribute('aria-live','polite');row.append(note);}
      rows.set(key,{row,options,group,note});
    }
  }
  const later=make('p','simple-setting-later','「飛び方」と「谷での手助け」は、次の飛行から変わります。');later.id='simple-settings-later';later.hidden=true;host.children[0].append(later);
  const again=button('設定を最初に戻す','simple-reset');again.id='simple-settings-reset';let armed=false;
  const disarm=()=>{armed=false;again.textContent='設定を最初に戻す';};
  again.addEventListener('click',()=>{if(!armed){armed=true;again.textContent='もう一度押すと戻します（記録は消えません）';return;}disarm();reset();refresh();});
  again.addEventListener('blur',disarm);host.append(again);
  function refresh({flying=false}={}){
    const value=read();
    for(const [key,{row,element,options,group,note}] of rows){
      if(element){element.setAttribute('aria-checked',String(value[key]));element.textContent=value[key]?'オン':'オフ';continue;}
      for(const item of group.children)item.setAttribute('aria-pressed',String(item.dataset.value===value[key]));
      if(note){const text=options.find(option=>option[0]===value[key])?.[2]??'';if(note.textContent!==text)note.textContent=text;}
      if(key==='lineHelp')row.hidden=value.controlMode!=='assist';
    }
    rows.get('vibration').row.hidden=value.vibrationSupported===false;
    if(arguments.length)later.hidden=!flying;
  }
  refresh();
  return {refresh,disarm};
}
