import {test,expect} from '@playwright/test';
import {waitForCountdownThree} from './helpers/countdown.js';
import {getDailyCourse} from '../src/courses/daily.js';

test('daily course: menu, streak, medal result, and a new course after Japanese midnight',async({page})=>{
  test.setTimeout(600000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // 23:40 in Japan. Yesterday was already played.
  await page.clock.install({time:new Date('2026-12-28T14:40:00Z')});
  await page.addInitScript(()=>{
    localStorage.setItem('twist.start-flow.v1',JSON.stringify({tutorialSeen:true,inputMethod:'practice',camera:'chase'}));
    localStorage.setItem('twist.briefing.v1',JSON.stringify({version:1,mode:'always',seen:[]}));
    localStorage.setItem('twist.feedback-settings.v1',JSON.stringify({sound:false,bgm:false,vibration:false}));
    if(!localStorage.getItem('twist.daily.v1'))localStorage.setItem('twist.daily.v1',JSON.stringify({version:1,days:{'2026-12-27':{medal:'silver',seconds:90}}}));
    Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true});
  });
  const course=getDailyCourse('2026-12-28');
  await page.goto('/?camera=chase');await page.clock.pauseAt(new Date('2026-12-28T14:41:00Z'));await page.locator('#start-flow-start').click();
  const card=page.locator('[data-course-id=daily]');await expect(card).toContainText('今日のコース');await expect(card).toContainText('12/28・連続1日');await card.click();
  await expect(page.locator('#start-flow-selected-course-name')).toHaveText('今日のコース（12/28）');await expect(page.locator('#start-flow-selected-course-detail')).toContainText('完走で銅');await page.screenshot({path:'test-results/daily-menu.png'});
  await page.locator('#start-flow-course-start').click();await expect(page.locator('#briefing-panel')).toBeVisible();await page.clock.runFor(9000);await page.screenshot({path:'test-results/daily-map.png'});await page.locator('#briefing-skip').click();
  await page.locator('#start-flow-hold').click();await waitForCountdownThree(page);await page.clock.runFor(3100);await expect(page.locator('#app')).toHaveAttribute('data-phase','running');
  const read=()=>page.locator('#app').evaluate(el=>({sonic:JSON.parse(el.dataset.supersonic),position:JSON.parse(el.dataset.position)}));
  await page.locator('#throttle-input').press('End');let previous=(await read()).position,state;
  for(let i=0;i<600;i++){
    await page.clock.runFor(200);state=await read();if(state.sonic.complete)break;
    const p=state.position,gate=course.gates[state.sonic.activeGateIndex].center,heading=Math.atan2(p.x-previous.x,previous.z-p.z),error=(Math.atan2(gate.x-p.x,p.z-gate.z)-heading)*180/Math.PI;previous=p;
    const tilt=Math.abs(error)<.3?0:Math.max(-15,Math.min(15,Math.sign(error)*3+error*1.5));
    await page.locator('#practice-steer').evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},Math.round(tilt));
  }
  expect(state.sonic.complete).toBe(true);await expect(page.locator('#start-flow-panel')).toHaveAttribute('data-step','result');
  await expect(page.locator('#start-flow-result-description')).toHaveText(/メダル！.*連続2日。/);await page.screenshot({path:'test-results/daily-result.png'});
  // Past midnight the list offers the next day's course and keeps the streak.
  await page.clock.setSystemTime(new Date('2026-12-28T15:05:00Z'));await page.locator('#start-flow-result-courses, [data-flow-action=courses]:visible').first().click();
  await expect(page.locator('#start-flow-selected-course-name')).toHaveText('今日のコース（12/29）');await expect(page.locator('#start-flow-selected-course-best')).toHaveText(/自己ベスト .*連続2日/);await expect(card).toContainText('12/29・連続2日');
  await page.screenshot({path:'test-results/daily-next.png'});expect(errors).toEqual([]);
});
