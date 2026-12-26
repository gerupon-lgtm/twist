import {test,expect} from '@playwright/test';
import {waitForCountdownThree} from './helpers/countdown.js';
import {SONIC_WAVE_COURSE as course} from '../src/courses/sonic-wave.js';

test('the wave course is chosen from the menu and flown to a clean M2 result',async({page})=>{
  test.setTimeout(600000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install();
  await page.addInitScript(()=>{
    localStorage.setItem('twist.start-flow.v1',JSON.stringify({tutorialSeen:true,inputMethod:'practice',camera:'chase'}));
    localStorage.setItem('twist.briefing.v1',JSON.stringify({version:1,mode:'always',seen:[]}));
    localStorage.setItem('twist.feedback-settings.v1',JSON.stringify({sound:false,bgm:false,vibration:false}));
    Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true});
  });
  await page.goto('/?course=sonic-wave&camera=chase');await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1000));await page.locator('#start-flow-start').click();
  await expect(page.locator('#start-flow-selected-course-detail')).toContainText('門7枚＋出口 · 左右の切り返し · アシスト');await page.screenshot({path:'test-results/wave-menu.png'});
  await page.locator('#start-flow-course-start').click();
  await expect(page.locator('#briefing-panel')).toBeVisible();await page.clock.runFor(9000);await page.screenshot({path:'test-results/wave-map.png'});await page.locator('#briefing-skip').click();
  await page.locator('#start-flow-hold').click();await waitForCountdownThree(page);await page.clock.runFor(3100);await expect(page.locator('#app')).toHaveAttribute('data-phase','running');
  const read=()=>page.locator('#app').evaluate(el=>({sonic:JSON.parse(el.dataset.supersonic),position:JSON.parse(el.dataset.position)}));
  await page.locator('#throttle-input').press('End');let previous=(await read()).position,shot=0,state;
  for(let i=0;i<600;i++){
    await page.clock.runFor(200);state=await read();if(state.sonic.complete)break;
    const p=state.position,gate=course.gates[state.sonic.activeGateIndex].center,heading=Math.atan2(p.x-previous.x,previous.z-p.z),error=(Math.atan2(gate.x-p.x,p.z-gate.z)-heading)*180/Math.PI;previous=p;
    const tilt=Math.abs(error)<.3?0:Math.max(-15,Math.min(15,Math.sign(error)*3+error*1.5));
    await page.locator('#practice-steer').evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},Math.round(tilt));
    if(state.sonic.activeGateIndex===3&&!shot){shot=1;await page.clock.runFor(600);await page.screenshot({path:'test-results/wave-flight.png'});}
  }
  expect(state.sonic.complete).toBe(true);expect(state.sonic.missedGates??0).toBe(0);
  await expect(page.locator('#start-flow-panel')).toHaveAttribute('data-step','result');await page.screenshot({path:'test-results/wave-result.png'});expect(errors).toEqual([]);
});
