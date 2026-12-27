import {REJOIN} from './supersonic/rejoin.js';
/** One button while lost, one large number while the flight waits. Placement only; the flight belongs to main. */
export function createRejoinPanel({root,onRejoin}){
  const button=document.createElement('button'),count=document.createElement('div');
  button.type='button';button.id='rejoin-button';button.hidden=true;button.innerHTML=`<strong>コースに戻る</strong><span>+${REJOIN.penaltySeconds}秒</span>`;
  count.id='rejoin-count';count.hidden=true;count.setAttribute('role','status');count.innerHTML='<strong></strong><span>コースに戻りました</span>';
  button.addEventListener('click',()=>onRejoin());root.append(button,count);
  const rect=id=>{const e=document.getElementById(id);return e&&!e.hidden&&e.getClientRects().length?e.getBoundingClientRect():null;};
  return {
    update({offered,hold}){
      const waiting=hold>0;if(button.hidden!==!(offered&&!waiting))button.hidden=!(offered&&!waiting);if(count.hidden===waiting)count.hidden=!waiting;
      if(waiting){const n=String(Math.ceil(hold)),strong=count.firstElementChild;if(strong.textContent!==n)strong.textContent=n;}
      if(button.hidden)return;
      const width=button.offsetWidth,height=button.offsetHeight,middle=innerWidth/2,panel=rect('bottom-panel'),practice=rect('practice-panel'),legend=rect('cockpit-power');
      let left=0,right=innerWidth,floor=innerHeight-12;
      for(const r of [panel,practice])if(r){if(r.left<middle&&r.right>middle)floor=Math.min(floor,r.top-10);else if(r.left>=middle)right=Math.min(right,r.left);else left=Math.max(left,r.right);}
      const x=(left+right)/2;if(legend&&legend.left<x+width/2&&legend.right>x-width/2)floor=Math.min(floor,legend.top-8);
      button.style.left=`${Math.round(x-width/2)}px`;button.style.top=`${Math.round(floor-height)}px`;
    },
    obstacle:()=>button.hidden?[]:[button.getBoundingClientRect()],
  };
}
